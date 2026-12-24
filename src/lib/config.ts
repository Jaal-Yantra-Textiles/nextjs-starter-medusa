import { getLocaleHeader } from "@lib/util/get-locale-header"
import {
  ENV_PUBLISHABLE_KEY,
  IS_MULTI_TENANT,
  getRequestBackendUrl,
  getRequestPublishableKey,
} from "@lib/util/get-request-pubkey"
import {
  DEFAULT_BACKEND_URL,
  TENANT_BACKEND_HEADER,
  safeBackendUrl,
} from "@lib/util/store-backend"
import Medusa, { FetchArgs, FetchInput } from "@medusajs/js-sdk"

// Defaults to standard port for Medusa server
let MEDUSA_BACKEND_URL = "http://localhost:9000"

if (process.env.MEDUSA_BACKEND_URL) {
  MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL
}

// Single-tenant: `publishableKey` is baked in and the SDK sends it on every
// request. Multi-tenant (shared Worker, no env key): left undefined here and
// attached per-request in the fetch wrapper below from the Host-resolved key.
export const sdk = new Medusa({
  baseUrl: MEDUSA_BACKEND_URL,
  debug: process.env.NODE_ENV === "development",
  // Multi-tenant: never bake a key into the SDK (it would set a default header
  // the per-request wrapper below couldn't override). Single-tenant: use env.
  publishableKey: IS_MULTI_TENANT ? undefined : ENV_PUBLISHABLE_KEY,
})

const originalFetch = sdk.client.fetch.bind(sdk.client)

/**
 * #343: a store on a dedicated backend. The SDK joins every path to its ONE
 * baseUrl (an absolute URL is not honoured), so a store whose backend is not
 * JYT's gets its own client, one per allowed backend, kept for the process.
 * Those clients never carry a baked-in key: the wrapper below attaches it.
 */
const otherBackends = new Map<string, Medusa>()
const fetchOn = (backend: string) => {
  if (backend === DEFAULT_BACKEND_URL) return originalFetch
  let client = otherBackends.get(backend)
  if (!client) {
    client = new Medusa({
      baseUrl: backend,
      debug: process.env.NODE_ENV === "development",
      publishableKey: undefined,
    })
    otherBackends.set(backend, client)
  }
  return client.client.fetch.bind(client.client)
}

sdk.client.fetch = async <T>(
  input: FetchInput,
  init?: FetchArgs
): Promise<T> => {
  const headers = init?.headers ?? {}
  let localeHeader: Record<string, string | null> | undefined
  try {
    localeHeader = await getLocaleHeader()
    headers["x-medusa-locale"] ??= localeHeader["x-medusa-locale"]
  } catch {}

  // Multi-tenant: the SDK has no baked-in key, so attach the Host-resolved
  // publishable key for this request. No-op on single-tenant deploys.
  if (IS_MULTI_TENANT) {
    try {
      const pk = await getRequestPublishableKey()
      if (pk) {
        headers["x-publishable-api-key"] ??= pk
      }
    } catch {}
  }

  // Which backend serves this store. A caller outside the middleware (the
  // PayU return routes under /api) names it explicitly with the header; the
  // header is ours, never sent on. Everything else: the request's store.
  let backend = DEFAULT_BACKEND_URL
  const explicit = headers[TENANT_BACKEND_HEADER]
  delete headers[TENANT_BACKEND_HEADER]
  if (IS_MULTI_TENANT) {
    try {
      backend =
        typeof explicit === "string" && explicit
          ? safeBackendUrl(explicit)
          : await getRequestBackendUrl()
    } catch {}
  }

  const newHeaders = {
    ...localeHeader,
    ...headers,
  }
  init = {
    ...init,
    headers: newHeaders,
  }
  return fetchOn(backend)(input, init)
}
