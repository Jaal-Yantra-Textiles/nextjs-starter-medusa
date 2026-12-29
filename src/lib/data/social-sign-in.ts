"use server"

import { cookies as nextCookies, headers as nextHeaders } from "next/headers"

import {
  backendJson,
  bearer,
  bringCartAlong,
  openSession,
  proveEmail,
  shopperIpHeaders,
  type SignInCodeResult,
} from "@lib/data/store-session"
import { requestHost } from "@lib/util/request-host"
import {
  SOCIAL_BROWSER_COOKIE,
  isProviderUrl,
  isSocialProvider,
  returnPathOr,
  type SocialProvider,
} from "@lib/util/social-sign-in"

/**
 * Sign in with Google or Facebook.
 *
 *   1. startSocialSignIn    asks the backend where to send the shopper, and
 *      keeps the browser key it gives in an httpOnly cookie;
 *   2. Google or Facebook, then the backend's own callback, then our page
 *      /social-sign-in with a one-time code;
 *   3. finishSocialSignIn   trades the code and the cookie for the session.
 *      The session itself is never in an address;
 *   4. confirmSocialSignIn  when the email is not proven yet: the shopper
 *      types the code we emailed (the same one as the emailed sign-in).
 *
 * Server actions, not route handlers, for the reason in email-signin.ts.
 */

const COOKIE_SECONDS = 30 * 60

export type StartResult = { ok: true; url: string } | { ok: false; error: string }

export async function startSocialSignIn(input: {
  provider: SocialProvider
  countryCode: string
  returnTo: string
}): Promise<StartResult> {
  if (!isSocialProvider(input?.provider)) return { ok: false, error: "not_available" }
  try {
    const res = await backendJson("/store/custom/auth/social/start", {
      headers: await shopperIpHeaders(),
      body: {
        provider: input.provider,
        host: requestHost(await nextHeaders()),
        country_code: String(input.countryCode ?? ""),
        return_to: returnPathOr(input.returnTo),
      },
    })
    if (res.status !== 200 || !isProviderUrl(res.data?.url) || !res.data?.browser_key) {
      return { ok: false, error: res.status === 400 ? "not_available" : "failed" }
    }
    ;(await nextCookies()).set(SOCIAL_BROWSER_COOKIE, String(res.data.browser_key), {
      maxAge: COOKIE_SECONDS,
      httpOnly: true,
      // Read only by our own page's action, so it never has to cross sites.
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    })
    return { ok: true, url: res.data.url }
  } catch {
    return { ok: false, error: "failed" }
  }
}

export type FinishResult =
  | { status: "signed_in"; returnTo: string }
  | { status: "confirm_email"; provider: SocialProvider; code: string; email: string | null; returnTo: string }
  | { status: "error"; error: string }

const answer = async (data: any): Promise<FinishResult> => {
  const returnTo = returnPathOr(data?.return_to)
  if (data?.status === "signed_in" && data.token) {
    await openSession(String(data.token))
    ;(await nextCookies()).set(SOCIAL_BROWSER_COOKIE, "", { maxAge: -1, path: "/" })
    await bringCartAlong()
    return { status: "signed_in", returnTo }
  }
  if (data?.status === "confirm_email" && data.code && isSocialProvider(data.provider)) {
    return { status: "confirm_email", provider: data.provider, code: String(data.code), email: data.email ?? null, returnTo }
  }
  return { status: "error", error: String(data?.error ?? "failed") }
}

const browserKey = async () => (await nextCookies()).get(SOCIAL_BROWSER_COOKIE)?.value ?? ""

export async function finishSocialSignIn(code: string): Promise<FinishResult> {
  const browser_key = await browserKey()
  if (!browser_key) return { status: "error", error: "expired" }
  try {
    const res = await backendJson("/store/custom/auth/social/exchange", { body: { code: String(code), browser_key } })
    return await answer(res.data)
  } catch {
    return { status: "error", error: "failed" }
  }
}

export type ConfirmResult =
  | { ok: true; returnTo: string }
  | Extract<SignInCodeResult, { ok: false }>
  /** The Google or Facebook half is over: start again. */
  | { ok: false; code: "restart"; error: string }

export async function confirmSocialSignIn(code: string, email: string, emailCode: string): Promise<ConfirmResult> {
  const browser_key = await browserKey()
  if (!browser_key) return { ok: false, code: "restart", error: "expired" }
  try {
    const proved = await proveEmail(email, emailCode)
    if (!proved.ok) return proved
    const res = await backendJson("/store/custom/auth/social/confirm", {
      body: { code: String(code), browser_key },
      headers: bearer(proved.token),
    })
    const done = await answer(res.data)
    return done.status === "signed_in"
      ? { ok: true, returnTo: done.returnTo }
      : { ok: false, code: "restart", error: done.status === "error" ? done.error : "failed" }
  } catch {
    return { ok: false, code: "unknown" }
  }
}
