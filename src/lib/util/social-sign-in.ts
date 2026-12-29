/**
 * Sign in with Google or Facebook: the pure half. The network half is the
 * server actions in lib/data/social-sign-in.ts.
 */
import { safeReturnPath } from "./store-credit.ts"

export const SOCIAL_PROVIDERS = ["google", "facebook"] as const
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number]

export const SOCIAL_NAMES: Record<SocialProvider, string> = { google: "Google", facebook: "Facebook" }

/** httpOnly. Ties the way back from Google or Facebook to the browser that left. */
export const SOCIAL_BROWSER_COOKIE = "_jyt_social"

export const isSocialProvider = (v: unknown): v is SocialProvider =>
  (SOCIAL_PROVIDERS as readonly unknown[]).includes(v)

/** Which buttons to draw, from the backend's answer. Anything unexpected: none. */
export const readProviders = (answer: any): SocialProvider[] =>
  Array.isArray(answer?.providers) ? SOCIAL_PROVIDERS.filter((p) => answer.providers.includes(p)) : []

/** The only two places a sign-in may send the shopper. */
export const isProviderUrl = (raw: unknown): raw is string => {
  try {
    const url = new URL(String(raw))
    return url.protocol === "https:" && ["accounts.google.com", "www.facebook.com"].includes(url.host)
  } catch {
    return false
  }
}

/** A path in this shop, or the account page. A tab or newline would be dropped by the browser: refuse it. */
export const returnPathOr = (raw: unknown, fallback = "/account"): string => {
  const path = typeof raw === "string" && !/[\x00-\x20\\]/.test(raw) ? safeReturnPath(raw) : null
  return path ?? fallback
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

export type SocialReturn = {
  code: string | null
  error: string | null
  provider: SocialProvider | null
  returnTo: string
}

/** What the backend's redirect put in the address. */
export const readSocialReturn = (q: Record<string, string | string[] | undefined>): SocialReturn => {
  const code = first(q.code)
  const provider = first(q.provider)
  return {
    code: code && /^[A-Za-z0-9_-]{20,100}$/.test(code) ? code : null,
    error: first(q.error) ?? null,
    provider: isSocialProvider(provider) ? provider : null,
    returnTo: returnPathOr(first(q.return_to)),
  }
}

/** What the shopper reads. One short sentence each. */
export const describeSocialError = (error: string | null | undefined, provider?: SocialProvider | null): string => {
  const name = provider ? SOCIAL_NAMES[provider] : null
  switch (error) {
    case "cancelled":
      return `You stopped the ${name ? `${name} ` : ""}sign-in. Nothing was shared with this shop.`
    case "not_available":
      return `Signing in with ${name ?? "this account"} isn't working here right now. Use a code by email instead.`
    case "failed":
      return `${name ?? "The sign-in"} didn't complete. Please try again, or use a code by email.`
    default:
      return "This sign-in took too long or was already used. Please try again."
  }
}

/**
 * Google refuses to sign anybody in inside another app's built-in browser
 * (Instagram, Facebook and the like), so its button is not drawn there.
 */
export const isInAppBrowser = (userAgent: string | null | undefined): boolean =>
  /\b(FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Snapchat|Pinterest\/|BytedanceWebview|musical_ly)|; wv\)/i.test(userAgent ?? "")
