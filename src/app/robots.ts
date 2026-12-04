
import { MetadataRoute } from "next"
import { getRequestBaseURL } from "@lib/util/base-url"

// AI-training and AI-search crawlers. Google, Bing, Apple and Meta's link
// preview bot (facebookexternalhit) stay allowed under "*". Keep in sync with
// the main storefront's robots.ts (jyt apps/storefront).
const BLOCKED_CRAWLERS = [
  "meta-webindexer",
  "meta-externalagent",
  "GPTBot",
  "ClaudeBot",
  "Amazonbot",
  "CCBot",
  "Bytespider",
  "ReflectionBot",
  "ElevenLabsCrawler",
]

// No `dynamic` config export — Next requires a static literal there and rejects
// a `process.env` ternary at build. Instead, multi-tenant reads the request
// Host via getRequestBaseURL() (→ `headers()`), which makes this route render
// per-request so a tenant's robots isn't cached and served to another domain.
// Single-tenant never reads headers → stays statically cacheable.
export default async function robots(): Promise<MetadataRoute.Robots> {
  const baseUrl = await getRequestBaseURL()

  return {
    rules: [
      // Crawlers that read every product page but send no shoppers. Over the
      // 30 days to 2026-12-04 they were ~79% of storefront-shared's 10.9 GB of
      // Vercel origin transfer. The Vercel firewall also denies these; this
      // rule asks well-behaved ones to stop before they get there.
      {
        userAgent: BLOCKED_CRAWLERS,
        disallow: "/",
      },
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/*/checkout",
          "/*/checkout/*",
          "/*/cart",
          "/*/account",
          "/*/account/*",
          "/*/order/*",
          // #859 — private artisan product review links. Unpublished and
          // noindex'd, but this file is what advertises where they are, so
          // omitting the rule publishes the location of every unlisted preview.
          // The main storefront has had this since #859; this copy drifted and
          // every partner domain runs THIS one (shared `storefront-shared`
          // deployment), so the gap applied to all of them. See #1335.
          "/*/products/preview/*",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}
