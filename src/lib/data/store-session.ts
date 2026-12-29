import "server-only"

import { updateTag } from "next/cache"
import { headers as nextHeaders } from "next/headers"

import { sdk } from "@lib/config"
import { getAuthHeaders, getCacheTag, getCartId, setAuthToken } from "@lib/data/cookies"
import { getRequestBackendUrl, getRequestPublishableKey } from "@lib/util/get-request-pubkey"

/** Shared by the sign-in server actions (an emailed code, Google, Facebook). */

/** The shopper's IP, so the backend's per-IP caps count shoppers, not this server. */
export const shopperIpHeaders = async (): Promise<Record<string, string>> => {
  try {
    const h = await nextHeaders()
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || ""
    return ip ? { "x-forwarded-for": ip } : {}
  } catch {
    return {}
  }
}

export const bearer = (token: string) => ({ authorization: `Bearer ${token}` })

export const backendJson = async (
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

/** Keep the session in its httpOnly cookie, as the password sign-in does. */
export const openSession = async (token: string) => {
  await setAuthToken(token)
  updateTag(await getCacheTag("customers"))
}

/** Move the guest cart over. A cart that cannot move must not undo a good sign-in. */
export const bringCartAlong = async () => {
  try {
    const cartId = await getCartId()
    if (cartId) {
      await sdk.store.cart.transferCart(cartId, {}, await getAuthHeaders())
      updateTag(await getCacheTag("carts"))
    }
  } catch (e) {
    console.error("Cart transfer error:", e)
  }
}

export type SignInCodeResult =
  | { ok: true }
  | { ok: false; code: string; retry_after_seconds?: number | null }

export const normalizeEmail = (raw: unknown) => (typeof raw === "string" ? raw.trim().toLowerCase() : "")

export const rateLimited = (headers: Headers, data: any) => ({
  ok: false as const,
  code: "rate_limited",
  retry_after_seconds: Number(headers.get("retry-after") ?? data?.retry_after_seconds ?? 0) || null,
})

const CODE_ERRORS = new Set(["invalid_code", "code_expired", "too_many_attempts", "invalid_email"])

/**
 * Check the code emailed to `rawEmail`. The token it gives proves the address
 * and is for the backend only: never return it to the browser.
 */
export const proveEmail = async (
  rawEmail: string,
  rawCode: string
): Promise<{ ok: true; token: string } | Extract<SignInCodeResult, { ok: false }>> => {
  const email = normalizeEmail(rawEmail)
  const code = typeof rawCode === "string" ? rawCode.replace(/\D/g, "") : ""
  if (!email) return { ok: false, code: "invalid_email" }
  if (code.length !== 6) return { ok: false, code: "invalid_code" }

  const verified = await backendJson("/auth/customer/email-otp", {
    body: { email, code },
    headers: await shopperIpHeaders(),
  })
  if (verified.status === 429) return rateLimited(verified.headers, verified.data)
  const token = verified.data?.token as string | undefined
  if (verified.status !== 200 || !token) {
    const reason = verified.data?.message
    return { ok: false, code: CODE_ERRORS.has(reason) ? reason : "invalid_code" }
  }
  return { ok: true, token }
}
