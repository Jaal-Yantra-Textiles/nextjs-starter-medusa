import { NextRequest } from "next/server"

import {
  ENV_PUBLISHABLE_KEY,
  IS_MULTI_TENANT,
  TENANT_PUBKEY_COOKIE,
  TENANT_PUBKEY_HEADER,
} from "@lib/util/get-request-pubkey"
import { requestHost } from "@lib/util/request-host"

/**
 * The store's publishable key for a route handler under `/api/*`.
 *
 * Why this exists (2026-12-03): the edge middleware that injects the tenant
 * key skips every `/api` path (see the matcher in proxy.ts), and its cookie
 * fallback is `SameSite=lax`, which a browser does NOT send on a cross-site
 * POST. PayU returns the buyer to `/api/payu/success` with exactly such a
 * POST, so the backend's `/store/payu/complete` got no key, answered 400, and
 * a captured ₹6,574.44 payment made no order (sila.you, order #182, completed
 * by hand).
 *
 * Order: build-time key (single-tenant) → middleware header → cookie →
 * resolve the buyer's Host through the backend, exactly as the middleware
 * does. Returns undefined only when every route fails.
 */
export async function publishableKeyForRequest(
  request: NextRequest
): Promise<string | undefined> {
  if (!IS_MULTI_TENANT) return ENV_PUBLISHABLE_KEY

  const fromHeader = request.headers.get(TENANT_PUBKEY_HEADER)
  if (fromHeader) return fromHeader

  const fromCookie = request.cookies.get(TENANT_PUBKEY_COOKIE)?.value
  if (fromCookie) return fromCookie

  const host = requestHost(request.headers).split(":")[0]
  const backend = process.env.MEDUSA_BACKEND_URL
  if (!host || !backend) return undefined
  try {
    const res = await fetch(
      `${backend}/web/storefront/resolve?host=${encodeURIComponent(host)}`,
      // Same cache key the middleware uses, so this is usually a warm hit.
      { next: { revalidate: 300, tags: [`tenant-${host}`] }, cache: "force-cache" }
    )
    if (!res.ok) return undefined
    const json = await res.json()
    return typeof json?.publishable_key === "string" ? json.publishable_key : undefined
  } catch {
    return undefined
  }
}
