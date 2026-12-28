import { HttpTypes } from "@medusajs/types"
import { NextRequest, NextResponse } from "next/server"
import { SHELL_GALLERY_PATH, shellGalleryAllowed } from "@modules/shell/gallery/allowed"

import {
  buyerCountry,
  fromTrustedProxy,
  originLocked,
  requestHost,
  requestOrigin,
} from "@lib/util/request-host"
import {
  activeOriginConfig,
  chooseOrigin,
  ORIGIN_COOKIE,
  ORIGIN_COOKIE_MAX_AGE,
  originRoute,
} from "@lib/util/origin-router"
import {
  CHECKOUT_VARIANT_COOKIE,
  isCheckoutPath,
  pickVariant,
} from "@lib/util/checkout-split"
import {
  ENV_PUBLISHABLE_KEY,
  IS_MULTI_TENANT,
  TENANT_PUBKEY_COOKIE,
  TENANT_PUBKEY_HEADER,
} from "@lib/util/get-request-pubkey"
import {
  DEFAULT_BACKEND_URL,
  TENANT_BACKEND_COOKIE,
  TENANT_BACKEND_HEADER,
  safeBackendUrl,
} from "@lib/util/store-backend"

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL
const DEFAULT_REGION = process.env.NEXT_PUBLIC_DEFAULT_REGION || "us"

// The marketplace home a visitor is sent to when they land on the shared Worker
// via a host that maps to NO storefront (e.g. the raw workers.dev URL, or a
// domain that isn't wired up). Overridable per-deploy.
const MARKETPLACE_URL =
  process.env.NEXT_PUBLIC_MARKETPLACE_URL || "https://cicilabel.com"

// Friendly "no storefront at this domain" page for the shared multi-tenant
// Worker — instead of a bare 404, point the visitor at the marketplace. Served
// with a 404 status (this host genuinely hosts no storefront) but a real HTML
// body so browsers render it. Self-contained (no assets) since it must work
// before any tenant/region resolution.
const NO_TENANT_HTML = (host: string) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>No storefront here</title>
<style>
:root{color-scheme:light dark}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;
font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
background:#fafaf9;color:#1c1917;padding:24px}
@media(prefers-color-scheme:dark){body{background:#0c0a09;color:#fafaf9}}
.card{max-width:32rem;text-align:center}
h1{font-size:1.5rem;line-height:1.2;margin:0 0 .75rem;font-weight:600}
p{font-size:1rem;line-height:1.6;margin:0 0 1.5rem;opacity:.7}
code{font-size:.85em;padding:.1em .4em;border-radius:.3em;background:rgba(120,113,108,.18)}
a.cta{display:inline-block;padding:.75rem 1.5rem;border-radius:.6rem;background:#1c1917;
color:#fafaf9;text-decoration:none;font-weight:600;font-size:.95rem}
@media(prefers-color-scheme:dark){a.cta{background:#fafaf9;color:#0c0a09}}
</style></head>
<body><div class="card">
<h1>Nothing to shop at this address</h1>
<p>There's no storefront wired up for <code>${host}</code> yet. Discover our
makers and shop handcrafted textiles on the marketplace.</p>
<a class="cta" href="${MARKETPLACE_URL}">Shop on CiciLabel &rarr;</a>
</div></body></html>`

// Region maps are cached PER TENANT (keyed by publishable key). A shared
// multi-tenant Worker serves many stores from one isolate, so a single global
// region map would leak one tenant's regions to another. Single-tenant deploys
// simply have a one-entry map keyed by the env key — identical behaviour.
const regionMapCache = new Map<
  string,
  { regionMap: Map<string, HttpTypes.StoreRegion>; updated: number }
>()

// `backendUrl` (#343): the store's own backend when it has a dedicated one,
// already checked against the allowlist; JYT's otherwise.
type Tenant = { publishableKey: string; backendUrl: string }

// Host → tenant, keyed by host. A short in-isolate cache sits on top of the
// edge fetch cache so a warm isolate doesn't re-resolve on every request.
const tenantCache = new Map<
  string,
  { tenant: Tenant | null; updated: number }
>()

function getHost(request: NextRequest): string {
  // The buyer's domain, not the upstream's — see request-host.ts (#2636).
  return requestHost(request.headers).split(":")[0]
}

// Geo country from either platform: Vercel (`x-vercel-ip-country`) or
// Cloudflare Workers (`cf-ipcountry`).
function geoCountry(request: NextRequest): string | undefined {
  return (
    // Self-hosted origin: the country our Vercel router passed on (#2636).
    buyerCountry(request.headers) ||
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    undefined
  )?.toLowerCase()
}

/**
 * Resolve the incoming Host to its tenant (publishable key) via the backend
 * resolver. Only used in multi-tenant mode; single-tenant deploys use the env
 * key directly and never call this.
 */
async function resolveTenant(host: string): Promise<Tenant | null> {
  const cached = tenantCache.get(host)
  if (cached && cached.updated > Date.now() - 60 * 1000) {
    return cached.tenant
  }

  let tenant: Tenant | null = null
  try {
    const res = await fetch(
      `${BACKEND_URL}/web/storefront/resolve?host=${encodeURIComponent(host)}`,
      {
        // Keyed by host in the URL, so no cross-tenant collision.
        next: { revalidate: 300, tags: [`tenant-${host}`] },
        cache: "force-cache",
      }
    )
    if (res.ok) {
      const json = await res.json()
      if (json?.publishable_key) {
        tenant = {
          publishableKey: json.publishable_key,
          backendUrl: safeBackendUrl(json.backend_url),
        }
      }
    }
  } catch {
    // Backend unreachable — treat as unresolved; caller returns 404.
  }

  tenantCache.set(host, { tenant, updated: Date.now() })
  return tenant
}

/**
 * Fetch the region map for a given tenant publishable key. `cacheScope` keys
 * the Next data-cache tag; in multi-tenant mode we also vary the fetch URL by
 * key so two tenants never share the same `/store/regions` cache entry.
 */
async function getRegionMap(
  pubkey: string,
  cacheScope: string,
  backendUrl: string = BACKEND_URL || DEFAULT_BACKEND_URL
) {
  if (!BACKEND_URL) {
    throw new Error(
      "Middleware.ts: Error fetching regions. Did you set up regions in your Medusa Admin and define a MEDUSA_BACKEND_URL environment variable? Note that the variable is no longer named NEXT_PUBLIC_MEDUSA_BACKEND_URL."
    )
  }

  // Keyed by backend too: a key is only unique within one backend.
  const cacheKey = `${backendUrl}|${pubkey}`
  const entry = regionMapCache.get(cacheKey) ?? {
    regionMap: new Map<string, HttpTypes.StoreRegion>(),
    updated: 0,
  }

  if (
    !entry.regionMap.keys().next().value ||
    entry.updated < Date.now() - 3600 * 1000
  ) {
    // Fetch regions from Medusa. We can't use the JS client here because
    // middleware runs on the Edge and the client needs a Node environment.
    //
    // Multi-tenant caching is the subtle part. A shared Worker serves many
    // stores, and Next's fetch cache keys by URL (NOT by the
    // x-publishable-api-key header), so a single cached `/store/regions`
    // entry would leak one tenant's regions to another. We can't disambiguate
    // by URL either — Medusa's Store API rejects unknown query params, so a
    // cache-busting `?_pk=<key>` returns 400 (which used to throw below → 500
    // on every page). So in multi-tenant mode we bypass Next's fetch cache
    // entirely (`no-store`) and rely on the in-isolate `regionMapCache` above
    // (keyed by pubkey, 1h TTL) for performance — this fetch only runs on a
    // cold/stale key. Single-tenant keeps the shared, tagged fetch cache
    // (one tenant, no cross-tenant leak).
    const regionsUrl = `${backendUrl}/store/regions`
    const fetchInit: RequestInit & {
      next?: { revalidate: number; tags: string[] }
    } = IS_MULTI_TENANT
      ? {
          headers: { "x-publishable-api-key": pubkey },
          cache: "no-store",
        }
      : {
          headers: { "x-publishable-api-key": pubkey },
          next: { revalidate: 3600, tags: [`regions-${cacheScope}`] },
          cache: "force-cache",
        }

    const { regions } = await fetch(regionsUrl, fetchInit).then(async (response) => {
      const json = await response.json()

      if (!response.ok) {
        throw new Error(json.message)
      }

      return json
    })

    if (!regions?.length) {
      throw new Error(
        "No regions found. Please set up regions in your Medusa Admin."
      )
    }

    const regionMap = new Map<string, HttpTypes.StoreRegion>()
    regions.forEach((region: HttpTypes.StoreRegion) => {
      region.countries?.forEach((c) => {
        regionMap.set(c.iso_2 ?? "", region)
      })
    })

    entry.regionMap = regionMap
    entry.updated = Date.now()
    regionMapCache.set(cacheKey, entry)
  }

  return entry.regionMap
}

/**
 * Fetches regions from Medusa and sets the region cookie.
 * @param request
 * @param response
 */
async function getCountryCode(
  request: NextRequest,
  regionMap: Map<string, HttpTypes.StoreRegion | number>
) {
  try {
    let countryCode

    const vercelCountryCode = geoCountry(request)

    const urlCountryCode = request.nextUrl.pathname.split("/")[1]?.toLowerCase()

    if (urlCountryCode && regionMap.has(urlCountryCode)) {
      countryCode = urlCountryCode
    } else if (vercelCountryCode && regionMap.has(vercelCountryCode)) {
      countryCode = vercelCountryCode
    } else if (regionMap.has(DEFAULT_REGION)) {
      countryCode = DEFAULT_REGION
    } else if (regionMap.keys().next().value) {
      countryCode = regionMap.keys().next().value
    }

    return countryCode
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error(
        "Middleware.ts: Error getting the country code. Did you set up regions in your Medusa Admin and define a MEDUSA_BACKEND_URL environment variable? Note that the variable is no longer named NEXT_PUBLIC_MEDUSA_BACKEND_URL."
      )
    }
  }
}

/**
 * Middleware to handle region selection and (multi-tenant) Host resolution.
 */
export async function proxy(request: NextRequest) {
  // The shell component gallery (jyt#3033) is a preview-only page with sample
  // content: on a preview build it needs no store, so it skips tenant lookup.
  // In production shellGalleryAllowed() is false and nothing changes here.
  if (shellGalleryAllowed() && SHELL_GALLERY_PATH.test(request.nextUrl.pathname)) {
    return NextResponse.next()
  }
  // Self-hosted origin (#2636): pages are served only through our Vercel
  // router. A direct hit on the origin's own address could name any tenant
  // in `x-forwarded-host`, so it gets a plain refusal instead of a store.
  if (originLocked() && !fromTrustedProxy(request.headers)) {
    return new NextResponse("Please visit the store at its own address.", {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8" },
    })
  }

  // Router side (Vercel, #2636): pages for routed hosts are rendered by the
  // self-hosted origin. This deployment never routes once it IS the origin.
  if (!originLocked() && process.env.ORIGIN_ROUTER_SECRET) {
    // Global Config: `origin_url` (failover) + `standby_percent` (sticky
    // split between the AWS primary and the Cloudflare standby).
    const cfg = await activeOriginConfig()
    const choice = chooseOrigin({
      originUrl: cfg.url,
      standbyUrl: process.env.ORIGIN_STANDBY_URL,
      standbyPercent: cfg.standbyPercent,
      cookie: request.cookies.get(ORIGIN_COOKIE)?.value,
    })
    const route = originRoute({
      host: getHost(request),
      pathname: request.nextUrl.pathname,
      search: request.nextUrl.search,
      requestHeaders: request.headers,
      country: geoCountry(request),
      env: { ...process.env, ORIGIN_URL: choice.url },
    })
    if (route) {
      const res = NextResponse.rewrite(new URL(route.url), {
        request: { headers: route.headers },
      })
      if (choice.setCookie) {
        res.cookies.set(ORIGIN_COOKIE, choice.setCookie, {
          maxAge: ORIGIN_COOKIE_MAX_AGE,
          path: "/",
          sameSite: "lax",
          secure: true,
          httpOnly: true,
        })
      }
      return res
    }
  }

  // Skip redirect loop for visual/theme editor iframes (cross-origin cookie issue)
  const isEditorMode =
    request.nextUrl.searchParams.get("visual_editor") === "true" ||
    request.nextUrl.searchParams.get("theme_editor") === "true"

  // Resolve the publishable key for this request. Single-tenant: the baked-in
  // env key. Multi-tenant (shared Worker): resolve the Host → tenant key; an
  // unknown host is not one of our storefronts → 404.
  let pubkey = ENV_PUBLISHABLE_KEY
  let backendUrl = DEFAULT_BACKEND_URL
  let cacheScope: string | undefined
  const host = getHost(request)

  if (IS_MULTI_TENANT) {
    const tenant = await resolveTenant(host)
    if (!tenant) {
      // Unknown host → not one of our storefronts. Show a friendly page that
      // points the visitor at the marketplace instead of a bare 404.
      return new NextResponse(NO_TENANT_HTML(host), {
        status: 404,
        headers: { "content-type": "text/html; charset=utf-8" },
      })
    }
    pubkey = tenant.publishableKey
    backendUrl = tenant.backendUrl
    cacheScope = pubkey
  }

  let redirectUrl = request.nextUrl.href

  let response = NextResponse.redirect(redirectUrl, 307)

  let cacheIdCookie = request.cookies.get("_medusa_cache_id")

  let cacheId = cacheIdCookie?.value || crypto.randomUUID()

  // Single-tenant keeps the original per-visitor cache scope; multi-tenant
  // scopes by tenant key (set above).
  cacheScope ??= cacheId

  const regionMap = await getRegionMap(pubkey!, cacheScope, backendUrl)

  const countryCode = regionMap && (await getCountryCode(request, regionMap))

  // Detect visitors whose real (geo-IP) country isn't covered by ANY of the
  // store's regions. getCountryCode() silently coerces them into a fallback
  // region so the site still works, which erases the fact that we don't
  // actually ship there. We persist that fact in a cookie so product pages
  // can show a "we don't ship here yet" message (CASE A) instead of the
  // "prices coming soon" message used when a served region simply has no
  // price yet (CASE B). When the visitor IS served, the cookie is cleared.
  const geoCountryCode = geoCountry(request)
  const geoUnserved =
    geoCountryCode && !regionMap.has(geoCountryCode) ? geoCountryCode : ""

  // In multi-tenant mode, expose the resolved key to browser code (one client
  // component talks to the Store API directly) via a non-httpOnly cookie.
  const applyTenantCookie = (res: NextResponse) => {
    if (IS_MULTI_TENANT && pubkey) {
      res.cookies.set(TENANT_PUBKEY_COOKIE, pubkey, {
        maxAge: 60 * 60 * 24,
        sameSite: "lax",
      })
      res.cookies.set(TENANT_BACKEND_COOKIE, backendUrl, {
        maxAge: 60 * 60 * 24,
        sameSite: "lax",
      })
    }
    return res
  }

  const applyGeoCookie = (res: NextResponse) => {
    if (geoUnserved) {
      res.cookies.set("_medusa_geo_unserved", geoUnserved, {
        maxAge: 60 * 60 * 24,
        sameSite: "lax",
      })
    } else if (geoCountryCode) {
      // We know the visitor's country and it IS served — drop any stale flag.
      res.cookies.set("_medusa_geo_unserved", "", { maxAge: 0 })
    }
    return applyTenantCookie(res)
  }

  const urlHasCountryCode =
    countryCode && request.nextUrl.pathname.split("/")[1].includes(countryCode)

  // If the URL already has a valid country code, serve the page directly.
  // Set the cache-id cookie on the SAME response (via NextResponse.next) —
  // never redirect to the same URL, or clients without persistent cookies
  // (social preview bots, monitoring agents, some crawlers) get stuck in a
  // 307 loop. The existing editor-mode branch already did this; we now
  // apply the same behaviour universally.
  // `isEditorMode` is kept for call-site symmetry; both branches behave
  // the same now.
  void isEditorMode
  if (urlHasCountryCode) {
    // Forward the unserved flag onto the request cookies too, so the RSC that
    // renders THIS request (via getGeoUnservedCountry) sees it immediately —
    // a cookie set only on the response wouldn't be readable until the next
    // request, flashing the wrong message on a direct deep-link.
    const requestHeaders = new Headers(request.headers)
    // Multi-tenant: propagate the resolved key to RSC/server actions via a
    // request header (read in src/lib/config.ts through next/headers).
    if (IS_MULTI_TENANT && pubkey) {
      requestHeaders.set(TENANT_PUBKEY_HEADER, pubkey)
    }
    // Always overwritten from the lookup, never taken from the visitor.
    if (IS_MULTI_TENANT) {
      requestHeaders.set(TENANT_BACKEND_HEADER, backendUrl)
    }
    if (geoUnserved && !/(^|;\s*)_medusa_geo_unserved=/.test(requestHeaders.get("cookie") || "")) {
      const existing = requestHeaders.get("cookie")
      requestHeaders.set(
        "cookie",
        `${existing ? existing + "; " : ""}_medusa_geo_unserved=${geoUnserved}`
      )
    }
    // Checkout A/B: assign (or remember) classic vs single-page, and pass it
    // to THIS render through the request cookie too.
    let checkoutVariantToSet: string | null = null
    if (isCheckoutPath(request.nextUrl.pathname)) {
      const pick = pickVariant({
        query: request.nextUrl.searchParams.get("checkout"),
        cookie: request.cookies.get(CHECKOUT_VARIANT_COOKIE)?.value,
        percent: Number(process.env.SINGLE_PAGE_CHECKOUT_PERCENT ?? 0),
      })
      if (pick.variant && pick.remember) {
        checkoutVariantToSet = pick.variant
        const existing = requestHeaders.get("cookie")
        requestHeaders.set(
          "cookie",
          `${existing ? existing + "; " : ""}${CHECKOUT_VARIANT_COOKIE}=${pick.variant}`
        )
      }
    }
    const nextResponse = NextResponse.next({ request: { headers: requestHeaders } })
    if (checkoutVariantToSet) {
      nextResponse.cookies.set(CHECKOUT_VARIANT_COOKIE, checkoutVariantToSet, {
        maxAge: 60 * 60 * 24 * 30,
        sameSite: "lax",
        path: "/",
      })
    }
    if (!cacheIdCookie) {
      nextResponse.cookies.set("_medusa_cache_id", cacheId, {
        maxAge: 60 * 60 * 24,
      })
    }
    return applyGeoCookie(nextResponse)
  }

  // check if the url is a static asset
  if (request.nextUrl.pathname.includes(".")) {
    return NextResponse.next()
  }

  const redirectPath =
    request.nextUrl.pathname === "/" ? "" : request.nextUrl.pathname

  const queryString = request.nextUrl.search ? request.nextUrl.search : ""

  // If no country code is set, we redirect to the relevant region.
  if (!urlHasCountryCode && countryCode) {
    redirectUrl = `${requestOrigin(request.headers, request.url)}/${countryCode}${redirectPath}${queryString}`
    response = NextResponse.redirect(`${redirectUrl}`, 307)
  } else if (!urlHasCountryCode && !countryCode) {
    // Handle case where no valid country code exists (empty regions)
    return new NextResponse(
      "No valid regions configured. Please set up regions with countries in your Medusa Admin.",
      { status: 500 }
    )
  }

  return applyGeoCookie(response)
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|images|assets|png|svg|jpg|jpeg|gif|webp).*)",
  ],
}
