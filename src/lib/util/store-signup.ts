/**
 * The store's sign-up box (home page and footer) — the parts that need no
 * network: what is sent, and what the visitor is told afterwards.
 *
 * The email goes to the backend's POST /web/website/:domain/signup, which
 * saves it on THIS store's own list.
 */

/**
 * A field no person sees. It arrives empty from a person; a script that fills
 * every field fills this one too, and the backend then saves nothing.
 * Named like a real field on purpose.
 */
export const SIGNUP_HONEYPOT_FIELD = "company"

export type SignupSource = "home_signup" | "footer_signup"

export type SignupResult =
  | { ok: true }
  | { ok: false; reason: "invalid" | "busy" | "failed" }

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/** Good enough to stop a typo before the round trip; the backend decides. */
export const looksLikeEmail = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length <= 254 && EMAIL.test(value.trim())

/**
 * "Pre Order", "pre-order " → "pre_order". The backend only takes a tag
 * (lower-case words joined by _ or -), and a store owner may have typed a
 * label. Nothing usable → no tag, and the sign-up still goes through.
 */
export const interestTag = (raw: unknown): string | undefined => {
  if (typeof raw !== "string") return undefined
  const tag = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^[_-]+|[_-]+$/g, "")
    .replace(/[_-]{2,}/g, "_")
    .slice(0, 40)
    .replace(/[_-]+$/g, "")
  return tag || undefined
}

/** The page the box was on: path only, never the query (it can carry tokens). */
export const pagePath = (raw: unknown): string | undefined => {
  if (typeof raw !== "string" || !raw.startsWith("/")) return undefined
  return raw.split(/[?#]/)[0].slice(0, 300) || undefined
}

/**
 * Exactly the fields the backend accepts — it refuses the whole request if
 * there is one it does not know.
 */
export const signupBody = (input: {
  email: string
  source: SignupSource
  interest?: unknown
  page?: unknown
  trap?: unknown
}): Record<string, string> => {
  const body: Record<string, string> = {
    email: input.email.trim().toLowerCase(),
    source: input.source === "footer_signup" ? "footer_signup" : "home_signup",
  }
  const interest = interestTag(input.interest)
  if (interest) body.interest = interest
  const page = pagePath(input.page)
  if (page) body.page_url = page
  if (typeof input.trap === "string" && input.trap.trim()) {
    body[SIGNUP_HONEYPOT_FIELD] = input.trap.slice(0, 200)
  }
  return body
}

/** What the backend's answer means. Only a 2xx is a saved email. */
export const signupResultOf = (status: number): SignupResult => {
  if (status >= 200 && status < 300) return { ok: true }
  if (status === 400 || status === 422) return { ok: false, reason: "invalid" }
  if (status === 429) return { ok: false, reason: "busy" }
  return { ok: false, reason: "failed" }
}

export const SIGNUP_DEFAULT_SUCCESS = "Thanks — you're on the list."

export const SIGNUP_FAILURE_TEXT: Record<"invalid" | "busy" | "failed", string> = {
  invalid: "That email address doesn't look right. Please check it and try again.",
  busy: "Too many tries just now. Please wait a few minutes and try again.",
  failed: "We couldn't save your email. Please try again in a moment.",
}

/** The store's own thank-you line when it set one; ours otherwise. */
export const successText = (custom: unknown): string =>
  typeof custom === "string" && custom.trim() ? custom.trim().slice(0, 200) : SIGNUP_DEFAULT_SUCCESS
