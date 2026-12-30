import { headers as nextHeaders } from "next/headers"

import { sdk } from "@lib/config"
import { IS_MULTI_TENANT, getRequestBackendUrl } from "@lib/util/get-request-pubkey"
import { requestHost } from "@lib/util/request-host"
import { DEFAULT_BACKEND_URL, TENANT_BACKEND_HEADER } from "@lib/util/store-backend"
import type { FetchArgs } from "@medusajs/js-sdk"

/**
 * Calls that belong to JYT, whichever backend serves the shop (#2984).
 *
 * Briefs and buying requests live on the main JYT server only: a partner's own
 * server (#343) has neither the tables nor the makers. So a shop that moved
 * must keep asking JYT, and with the key JYT knows it by, because the key of
 * its own server means nothing there. JYT's host lookup gives that key as
 * `jyt_publishable_key`.
 *
 * For a shop that has not moved this is an ordinary `sdk.client.fetch`.
 */
async function jytKey(): Promise<string | undefined> {
  if (!IS_MULTI_TENANT || (await getRequestBackendUrl()) === DEFAULT_BACKEND_URL) return undefined
  try {
    const host = requestHost(await nextHeaders()).split(":")[0]
    if (!host) return undefined
    const res = await fetch(
      `${DEFAULT_BACKEND_URL}/web/storefront/resolve?host=${encodeURIComponent(host)}`,
      // The same cached answer the middleware uses.
      { next: { revalidate: 300, tags: [`tenant-${host}`] }, cache: "force-cache" }
    )
    const json: any = res.ok ? await res.json() : null
    return typeof json?.jyt_publishable_key === "string" ? json.jyt_publishable_key : undefined
  } catch {
    return undefined
  }
}

/** The buyer's own address, so a limit per address does not count the whole shop as one buyer. */
async function buyerIp(): Promise<Record<string, string>> {
  try {
    const h = await nextHeaders()
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim()
    return ip ? { "x-forwarded-for": ip } : {}
  } catch {
    return {}
  }
}

export async function jytFetch<T>(path: string, init: FetchArgs = {}): Promise<T> {
  const key = await jytKey()
  return sdk.client.fetch<T>(path, {
    ...init,
    headers: {
      // A cached read must not be cached once per buyer.
      ...(init.cache === "no-store" ? await buyerIp() : {}),
      ...init.headers,
      ...(key ? { "x-publishable-api-key": key } : {}),
      [TENANT_BACKEND_HEADER]: DEFAULT_BACKEND_URL,
    },
  })
}
