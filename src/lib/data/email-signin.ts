"use server"

import { headers as nextHeaders } from "next/headers"
import { updateTag } from "next/cache"

import { getAuthHeaders, getCacheTag, getCartId, setAuthToken } from "@lib/data/cookies"
import { sdk } from "@lib/config"
import { getRequestBackendUrl, getRequestPublishableKey } from "@lib/util/get-request-pubkey"

/**
 * Sign in with a code sent to the buyer's email (no password).
 *
 * The backend's `email-otp` auth provider issues and checks the code:
 *
 *   1. `POST /auth/customer/email-otp { email }` emails a 6-digit code. It
 *      answers `401 code_sent` by design (Medusa's auth route has no
 *      "pending" state), and gives the same answer for known and unknown
 *      emails;
 *   2. `POST /auth/customer/email-otp { email, code }` checks it (10 minutes,
 *      5 tries, single use) and issues a token;
 *   3. `POST /store/custom/auth/email-otp/complete` attaches or creates the
 *      customer for the VERIFIED email;
 *   4. `POST /auth/token/refresh` gives a token that carries the customer,
 *      stored in the same httpOnly cookie the password sign-in uses.
 *
 * Server actions, not route handlers: on the shared multi-tenant deploy the
 * store's key is resolved per request, and `/api/*` is outside the
 * middleware that resolves it.
 */


export type SignInCodeResult =
  | { ok: true }
  | { ok: false; code: string; retry_after_seconds?: number | null }

/** The shopper's IP, so the backend's per-IP send cap counts shoppers, not this server. */
const shopperIpHeaders = async (): Promise<Record<string, string>> => {
  try {
    const h = await nextHeaders()
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || ""
    return ip ? { "x-forwarded-for": ip } : {}
  } catch {
    return {}
  }
}

const backendJson = async (
  path: string,
  init: { body?: unknown; headers?: Record<string, string> } = {}
): Promise<{ status: number; data: any; headers: Headers }> => {
  const pk = await getRequestPublishableKey().catch(() => undefined)
  // #343: the store's own backend when it has one.
  const backend = await getRequestBackendUrl().catch(() => undefined)
  const res = await fetch(`${backend ?? process.env.MEDUSA_BACKEND_URL ?? "http://localhost:9000"}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(pk ? { "x-publishable-api-key": pk } : {}),
      ...(init.headers ?? {}),
    },
    body: JSON.stringify(init.body ?? {}),
    cache: "no-store",
  })
  const data = await res.json().catch(() => ({}))
  return { status: res.status, data, headers: res.headers }
}

const rateLimited = (headers: Headers, data: any): SignInCodeResult => ({
  ok: false,
  code: "rate_limited",
  retry_after_seconds: Number(headers.get("retry-after") ?? data?.retry_after_seconds ?? 0) || null,
})

const normalizeEmail = (raw: unknown) => (typeof raw === "string" ? raw.trim().toLowerCase() : "")

export async function sendSignInCode(rawEmail: string): Promise<SignInCodeResult> {
  const email = normalizeEmail(rawEmail)
  if (!email) return { ok: false, code: "invalid_email" }
  try {
    const upstream = await backendJson("/auth/customer/email-otp", {
      body: { email },
      headers: await shopperIpHeaders(),
    })
    if (upstream.status === 429) return rateLimited(upstream.headers, upstream.data)
    const message = upstream.data?.message
    if (message === "code_sent") return { ok: true }
    return { ok: false, code: message === "invalid_email" ? "invalid_email" : "send_failed" }
  } catch {
    return { ok: false, code: "send_failed" }
  }
}

const CODE_ERRORS = new Set(["invalid_code", "code_expired", "too_many_attempts", "invalid_email"])

export async function verifySignInCode(rawEmail: string, rawCode: string): Promise<SignInCodeResult> {
  const email = normalizeEmail(rawEmail)
  const code = typeof rawCode === "string" ? rawCode.replace(/\D/g, "") : ""
  if (!email) return { ok: false, code: "invalid_email" }
  if (code.length !== 6) return { ok: false, code: "invalid_code" }

  try {
    const verified = await backendJson("/auth/customer/email-otp", {
      body: { email, code },
      headers: await shopperIpHeaders(),
    })
    if (verified.status === 429) return rateLimited(verified.headers, verified.data)
    const first = verified.data?.token as string | undefined
    if (verified.status !== 200 || !first) {
      const reason = verified.data?.message
      return { ok: false, code: CODE_ERRORS.has(reason) ? reason : "invalid_code" }
    }

    const bearer = (t: string) => ({ authorization: `Bearer ${t}` })
    const completed = await backendJson("/store/custom/auth/email-otp/complete", { headers: bearer(first) })
    if (completed.status !== 200) return { ok: false, code: "unknown" }

    const refreshed = await backendJson("/auth/token/refresh", { headers: bearer(first) })
    const token = refreshed.data?.token as string | undefined
    if (refreshed.status !== 200 || !token) return { ok: false, code: "unknown" }

    await setAuthToken(token)
    updateTag(await getCacheTag("customers"))
  } catch {
    return { ok: false, code: "unknown" }
  }

  // Signed in. Move the guest cart over, as the password sign-in does; a cart
  // that cannot move must not undo a good sign-in.
  try {
    const cartId = await getCartId()
    if (cartId) {
      await sdk.store.cart.transferCart(cartId, {}, await getAuthHeaders())
      updateTag(await getCacheTag("carts"))
    }
  } catch (e) {
    console.error("Cart transfer error:", e)
  }
  return { ok: true }
}
