/**
 * Which Medusa backend serves THIS store (JYT #343, dedicated instances).
 *
 * Every store used to be served by one backend, `MEDUSA_BACKEND_URL` (JYT).
 * A partner on the dedicated plan has their own backend; JYT's host lookup
 * (`/web/storefront/resolve`, still asked of JYT, the directory) then answers
 * with that store's `backend_url` next to its publishable key.
 *
 * 🔴 Safety: a backend is used ONLY if it is JYT's own or listed in
 * `STORE_BACKEND_ALLOWLIST` (comma-separated origins). Anything else falls
 * back to JYT, so a bad lookup answer, a forged header or a tampered cookie
 * can never send a shopper's cart, login or payment somewhere unknown.
 *
 * The middleware passes the chosen backend to server code in the
 * `x-medusa-backend` request header, and to the browser in the `_medusa_be`
 * cookie, exactly as it already does for the publishable key.
 */

export const TENANT_BACKEND_HEADER = "x-medusa-backend"
export const TENANT_BACKEND_COOKIE = "_medusa_be"

export const DEFAULT_BACKEND_URL = (
  process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
).replace(/\/+$/, "")

const originOf = (url: string): string | null => {
  try {
    const u = new URL(url)
    if (u.protocol !== "https:" && u.protocol !== "http:") return null
    return u.origin
  } catch {
    return null
  }
}

/** Read per call, so a test (or a config change) needs no reload. */
export function allowedBackends(): Set<string> {
  const set = new Set<string>()
  const own = originOf(DEFAULT_BACKEND_URL)
  if (own) set.add(own)
  for (const raw of (process.env.STORE_BACKEND_ALLOWLIST || "").split(",")) {
    const o = originOf(raw.trim())
    // Never plain http for a store's own backend, only for JYT's local default.
    if (o && o.startsWith("https://")) set.add(o)
  }
  return set
}

/**
 * The backend to use for a candidate value: its origin when allowed, else
 * JYT's default. Paths and query strings are dropped on purpose.
 */
export function safeBackendUrl(candidate: string | null | undefined): string {
  if (!candidate) return DEFAULT_BACKEND_URL
  const o = originOf(candidate)
  if (!o) return DEFAULT_BACKEND_URL
  if (o === originOf(DEFAULT_BACKEND_URL)) return DEFAULT_BACKEND_URL
  return allowedBackends().has(o) ? o : DEFAULT_BACKEND_URL
}

export const isDefaultBackend = (url: string) => safeBackendUrl(url) === DEFAULT_BACKEND_URL
