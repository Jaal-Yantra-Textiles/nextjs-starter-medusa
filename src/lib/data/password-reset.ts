"use server"

import { headers as nextHeaders } from "next/headers"
import { updateTag } from "next/cache"

import { getAuthHeaders, getCacheTag, getCartId, setAuthToken } from "@lib/data/cookies"
import { sdk } from "@lib/config"
import { isValidEmail, normalizeEmailInput } from "@lib/util/email-otp"
import { getRequestBackendUrl, getRequestPublishableKey } from "@lib/util/get-request-pubkey"
import {
  checkNewPassword,
  storeHostForReset,
  type ResetErrorCode,
} from "@lib/util/password-reset"
import { requestHost } from "@lib/util/request-host"

/**
 * Forgotten password, for a buyer who set one.
 *
 *   1. `POST /auth/customer/emailpass/reset-password { identifier, metadata }`
 *      emails a link. It answers 201 for known and unknown emails alike.
 *      `metadata.store_host` is the address the buyer is on: the backend looks
 *      up the store that owns it and builds the link on that store's
 *      `<handle>.<our domain>` address: never on the host we send, and never
 *      on a partner's own custom domain (whoever holds that domain's DNS
 *      could read the token). So a buyer on a custom domain sets the new
 *      password on the store's address under our domain: same store, same
 *      account.
 *   2. `POST /auth/customer/emailpass/update { email, password }` with the
 *      link's token as the bearer sets the new password. The token works once
 *      and for 15 minutes; a dead one answers 401.
 *   3. A normal password sign-in, so the buyer lands in their account.
 *
 * Server actions, not route handlers, for the same reason as the sign-in code
 * (lib/data/email-signin.ts): the store's key is resolved per request and
 * `/api/*` is outside the middleware that resolves it.
 */


export type ResetRequestResult = { ok: true } | { ok: false; code: ResetErrorCode }

export type ResetPasswordResult =
  | { ok: true; signedIn: boolean }
  | { ok: false; code: ResetErrorCode }

const backendPost = async (
  path: string,
  body: unknown,
  headers: Record<string, string> = {}
): Promise<{ status: number; data: any }> => {
  const pk = await getRequestPublishableKey().catch(() => undefined)
  // #343: the store's own backend when it has one.
  const backend = await getRequestBackendUrl().catch(() => undefined)
  const res = await fetch(`${backend ?? process.env.MEDUSA_BACKEND_URL ?? "http://localhost:9000"}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(pk ? { "x-publishable-api-key": pk } : {}),
      ...headers,
    },
    body: JSON.stringify(body ?? {}),
    cache: "no-store",
  })
  // The reset-password route answers 201 with a plain "Created" body.
  const data = await res.json().catch(() => ({}))
  return { status: res.status, data }
}

/** The address the buyer is on, as the middleware sees it. "" if unknown. */
const currentStoreHost = async (): Promise<string> => {
  try {
    return storeHostForReset(requestHost(await nextHeaders()))
  } catch {
    return ""
  }
}

export async function requestPasswordReset(rawEmail: string): Promise<ResetRequestResult> {
  const email = normalizeEmailInput(rawEmail)
  if (!isValidEmail(email)) return { ok: false, code: "invalid_email" }

  try {
    const storeHost = await currentStoreHost()
    const res = await backendPost("/auth/customer/emailpass/reset-password", {
      identifier: email,
      metadata: storeHost ? { store_host: storeHost } : {},
    })
    if (res.status === 429) return { ok: false, code: "rate_limited" }
    // 2xx for every email, with or without an account. Anything else is the
    // backend being unwell, which says nothing about the email either.
    if (res.status >= 200 && res.status < 300) return { ok: true }
    return { ok: false, code: "send_failed" }
  } catch {
    return { ok: false, code: "send_failed" }
  }
}

export async function resetPassword(
  rawToken: string,
  rawEmail: string,
  password: string,
  confirm: string
): Promise<ResetPasswordResult> {
  const token = typeof rawToken === "string" ? rawToken.trim() : ""
  const email = normalizeEmailInput(rawEmail)
  if (!token || !email) return { ok: false, code: "link_missing" }
  const bad = checkNewPassword(password, confirm)
  if (bad) return { ok: false, code: bad }

  try {
    const res = await backendPost(
      "/auth/customer/emailpass/update",
      { email, password },
      { authorization: `Bearer ${token}` }
    )
    if (res.status === 401 || res.status === 403) return { ok: false, code: "link_expired" }
    if (res.status === 429) return { ok: false, code: "rate_limited" }
    if (res.status !== 200 || res.data?.success !== true) return { ok: false, code: "unknown" }
  } catch {
    return { ok: false, code: "unknown" }
  }

  // The password is changed. Sign in with it; if that does not work the buyer
  // is sent to the sign-in form instead, the new password still stands.
  try {
    const login = await backendPost("/auth/customer/emailpass", { email, password })
    const sessionToken = login.data?.token as string | undefined
    if (login.status !== 200 || !sessionToken) return { ok: true, signedIn: false }
    await setAuthToken(sessionToken)
    updateTag(await getCacheTag("customers"))
  } catch {
    return { ok: true, signedIn: false }
  }

  // Move the guest cart over, as every other sign-in does; a cart that cannot
  // move must not undo a good sign-in.
  try {
    const cartId = await getCartId()
    if (cartId) {
      await sdk.store.cart.transferCart(cartId, {}, await getAuthHeaders())
      updateTag(await getCacheTag("carts"))
    }
  } catch (e) {
    console.error("Cart transfer error:", e)
  }
  return { ok: true, signedIn: true }
}
