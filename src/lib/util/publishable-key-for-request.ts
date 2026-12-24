import { NextRequest } from "next/server"

import {
  ENV_PUBLISHABLE_KEY,
  IS_MULTI_TENANT,
  TENANT_PUBKEY_COOKIE,
  TENANT_PUBKEY_HEADER,
} from "@lib/util/get-request-pubkey"
import { requestHost } from "@lib/util/request-host"
import {
  DEFAULT_BACKEND_URL,
  TENANT_BACKEND_COOKIE,
  TENANT_BACKEND_HEADER,
  safeBackendUrl,
} from "@lib/util/store-backend"

export type RequestTenant = {
  publishableKey: string | undefined
  /** #343: the store's backend (allowlisted), JYT's by default. */
  backendUrl: string
}

/**
 * The store's publishable key AND backend for a route handler under `/api/*`.
 *
 * The key keeps its old order (build-time → header → cookie → resolve). The
 * backend comes from the same resolve answer; only when the key came from a
 * header or cookie without a lookup is the backend taken from its own header
 * or cookie. Either way it passes the allowlist.
 */
export async function tenantForRequest(request: NextRequest): Promise<RequestTenant> {
  if (!IS_MULTI_TENANT) {
    return { publishableKey: ENV_PUBLISHABLE_KEY, backendUrl: DEFAULT_BACKEND_URL }
  }

  const known =
    request.headers.get(TENANT_PUBKEY_HEADER) ||
    request.cookies.get(TENANT_PUBKEY_COOKIE)?.value
  const knownBackend =
    request.headers.get(TENANT_BACKEND_HEADER) ||
    request.cookies.get(TENANT_BACKEND_COOKIE)?.value
  // Key and backend are set together; a key cookie from before #343 has no
  // backend beside it, so look the store up rather than pair them blindly.
  if (known && knownBackend) {
    return { publishableKey: known, backendUrl: safeBackendUrl(knownBackend) }
  }

  const host = requestHost(request.headers).split(":")[0]
  if (!host) return { publishableKey: known, backendUrl: DEFAULT_BACKEND_URL }
  try {
    const res = await fetch(
      `${DEFAULT_BACKEND_URL}/web/storefront/resolve?host=${encodeURIComponent(host)}`,
      // Same cache key the middleware uses, so this is usually a warm hit.
      { next: { revalidate: 300, tags: [`tenant-${host}`] }, cache: "force-cache" }
    )
    if (!res.ok) return { publishableKey: known, backendUrl: DEFAULT_BACKEND_URL }
    const json = await res.json()
    return {
      publishableKey: typeof json?.publishable_key === "string" ? json.publishable_key : undefined,
      backendUrl: safeBackendUrl(json?.backend_url),
    }
  } catch {
    return { publishableKey: known, backendUrl: DEFAULT_BACKEND_URL }
  }
}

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
  return (await tenantForRequest(request)).publishableKey
}
