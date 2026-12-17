/**
 * Turn away scanners and scripted scrapers at the edge (jyt bot traffic,
 * 2026-12-17), before they reach the origin and make it call the API.
 *
 * Measured on sf-origin over 24 h: vulnerability scanners probing for secret
 * files (/_netrc, /.claude.json, /render.yaml, /actuator/heapdump; some got a
 * 500, so the origin did real work for each), `curl` sweeping odd paths, and a
 * truncated fake-browser user agent. Every page the origin renders costs API
 * calls, so each one turned away here also spares the API.
 *
 * 🔴 Deliberately narrow. No shopper ever asks for these paths or sends these
 * user agents. Search engines, AI search, and link previews (Facebook,
 * WhatsApp) are NOT matched: they send their own user agents. A blanket
 * "looks automated" block took the store down for 1 h 36 m on 2026-11-27.
 *
 * Kept cheap: the Workers free plan allows 10 ms CPU per request.
 */

/** Paths only a scanner asks for. Tested on the lower-cased path. */
const SCANNER_PATH =
  /(?:^|\/)(?:\.(?!well-known(?:\/|$))[^/]*|_netrc|wp-[^/]*|wordpress|phpmyadmin|cgi-bin|actuator|solr|vendor\/phpunit)(?:\/|$)|\.(?:php\d?|aspx?|jsp|cgi|env|ya?ml|ini|sql|bak|old|log|swp|git|config|conf|pem|key|tar|gz|zip|rar|7z)$/

/** User agents only a script sends. */
const SCRIPT_UA =
  /^(?:curl|wget|python-requests|python-urllib|python-httpx|aiohttp|go-http-client|libwww-perl|lwp-|java\/|scrapy|httpclient|masscan|zgrab|nuclei|nikto|sqlmap|fuzz)/i

/**
 * A browser user agent cut off right after the engine, e.g.
 * "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36". Real
 * browsers always go on ("(KHTML, like Gecko) Chrome/..."). 2,372 requests in
 * 24 h, all of them probing secret files.
 */
const TRUNCATED_UA = /AppleWebKit\/[\d.]+$/

export type Verdict = { block: false } | { block: true; status: 403 | 404; reason: string }

export function screen(pathname: string, userAgent: string | null): Verdict {
  if (SCANNER_PATH.test(pathname.toLowerCase())) {
    return { block: true, status: 404, reason: "scanner-path" }
  }
  // The store's own endpoints (/api/health, /api/revalidate) are called by
  // our backend and health checks, which are scripts. Only paths are screened.
  if (pathname.startsWith("/api/")) return { block: false }
  const ua = (userAgent || "").trim()
  if (!ua) return { block: true, status: 403, reason: "no-user-agent" }
  if (SCRIPT_UA.test(ua)) return { block: true, status: 403, reason: "script-user-agent" }
  if (TRUNCATED_UA.test(ua)) return { block: true, status: 403, reason: "truncated-user-agent" }
  return { block: false }
}
