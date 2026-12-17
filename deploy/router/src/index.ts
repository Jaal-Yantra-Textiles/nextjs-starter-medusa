/**
 * Partner-store router on Cloudflare (jyt#2636). Does what the Vercel router
 * (src/proxy.ts + src/lib/util/origin-router.ts) does, at the edge:
 *
 *  - forwards every request for a partner host to the self-hosted origin;
 *  - adds the origin's trust secret, the shop's host and the buyer's country
 *    (the origin refuses page requests without the secret: originLocked());
 *  - on a network error or 502/503/504 from the primary, retries an idempotent
 *    request once on the Cloudflare standby.
 *
 *  - turns away scanners and scripted scrapers before they reach the origin
 *    (./filter.ts): each page the origin renders also calls the API.
 *
 * Kept tiny on purpose: the Workers free plan allows 10 ms CPU per request.
 */
import { screen } from "./filter"

type Env = {
  /** host -> canonical host, e.g. {"www.sila.you":"sila.you"} (308, path kept). */
  REDIRECT_HOSTS?: Record<string, string>
  ORIGIN_URL: string
  STANDBY_URL?: string
  ORIGIN_PROXY_SECRET: string
}

const SECRET_HEADER = "x-origin-proxy-secret"
const COUNTRY_HEADER = "x-buyer-country"

export function upstreamRequest(
  request: Request,
  base: string,
  secret: string,
  country: string | undefined
): Request {
  const inUrl = new URL(request.url)
  const url = `${base.replace(/\/+$/, "")}${inUrl.pathname}${inUrl.search}`
  const headers = new Headers(request.headers)
  headers.set(SECRET_HEADER, secret)
  headers.set("x-forwarded-host", inUrl.hostname.toLowerCase())
  headers.set("x-forwarded-proto", "https")
  // Never trust a country (or secret) the buyer sent; only Cloudflare's.
  if (country && country !== "XX" && country !== "T1") headers.set(COUNTRY_HEADER, country.toLowerCase())
  else headers.delete(COUNTRY_HEADER)
  return new Request(url, {
    method: request.method,
    headers,
    body: request.body,
    redirect: "manual",
  })
}

const RETRYABLE = new Set([502, 503, 504])

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (!env.ORIGIN_PROXY_SECRET) return new Response("Router not configured", { status: 500 })
    const inUrl = new URL(request.url)
    const canonical = env.REDIRECT_HOSTS?.[inUrl.hostname.toLowerCase()]
    if (canonical) {
      inUrl.hostname = canonical
      return Response.redirect(inUrl.toString(), 308)
    }
    const verdict = screen(inUrl.pathname, request.headers.get("user-agent"))
    if (verdict.block) {
      return new Response(verdict.status === 404 ? "Not found" : "Forbidden", {
        status: verdict.status,
        headers: { "x-jyt-blocked": verdict.reason, "cache-control": "public, max-age=3600" },
      })
    }
    const country = (request as any).cf?.country as string | undefined
    const idempotent = request.method === "GET" || request.method === "HEAD"
    try {
      const res = await fetch(upstreamRequest(request, env.ORIGIN_URL, env.ORIGIN_PROXY_SECRET, country))
      if (!(idempotent && env.STANDBY_URL && RETRYABLE.has(res.status))) return res
    } catch (e) {
      if (!(idempotent && env.STANDBY_URL)) throw e
    }
    return fetch(upstreamRequest(request, env.STANDBY_URL!, env.ORIGIN_PROXY_SECRET, country))
  },
}
