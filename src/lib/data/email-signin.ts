"use server"

import {
  backendJson,
  bearer,
  bringCartAlong,
  normalizeEmail,
  openSession,
  proveEmail,
  rateLimited,
  shopperIpHeaders,
  type SignInCodeResult,
} from "@lib/data/store-session"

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

export async function verifySignInCode(rawEmail: string, rawCode: string): Promise<SignInCodeResult> {
  try {
    const proved = await proveEmail(rawEmail, rawCode)
    if (!proved.ok) return proved

    const completed = await backendJson("/store/custom/auth/email-otp/complete", { headers: bearer(proved.token) })
    if (completed.status !== 200) return { ok: false, code: "unknown" }

    const refreshed = await backendJson("/auth/token/refresh", { headers: bearer(proved.token) })
    const token = refreshed.data?.token as string | undefined
    if (refreshed.status !== 200 || !token) return { ok: false, code: "unknown" }

    await openSession(token)
  } catch {
    return { ok: false, code: "unknown" }
  }
  await bringCartAlong()
  return { ok: true }
}
