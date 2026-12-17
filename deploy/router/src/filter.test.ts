// Run: node --test deploy/router/src/filter.test.ts  (Node 22.18+/24 strips types)
import { test } from "node:test"
import assert from "node:assert/strict"
import { screen } from "./filter.ts"

const CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/154.0.0.0 Safari/537.36"
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"

test("shoppers' pages pass", () => {
  for (const p of [
    "/",
    "/in",
    "/in/products/pashmina-shawl",
    "/in/collections/winter",
    "/in/store",
    "/_next/static/chunks/app-123.js",
    "/_next/image",
    "/robots.txt",
    "/sitemap.xml",
    "/favicon.ico",
    "/api/revalidate",
    "/.well-known/apple-developer-merchantid-domain-association",
    "/.well-known/acme-challenge/abc",
    "/in/products/warp-scarf",
  ]) {
    assert.deepEqual(screen(p, CHROME), { block: false }, p)
    assert.deepEqual(screen(p, IPHONE), { block: false }, p)
  }
})

test("crawlers and link previews pass", () => {
  for (const ua of [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    "WhatsApp/2.23.20.0",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0 Safari/537.36",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot",
    "node",
  ]) {
    assert.deepEqual(screen("/in/products/x", ua), { block: false }, ua)
  }
})

test("secret-file and scanner paths seen on 2026-12-17 are 404s", () => {
  for (const p of [
    "/_netrc",
    "/render.yaml",
    "/errors.log",
    "/.claude/settings.local.json",
    "/.claude.json",
    "/actuator/heapdump",
    "/fr/solr",
    "/.env",
    "/.git/config",
    "/wp-login.php",
    "/wp-admin/",
    "/index.php",
    "/backup.sql",
    "/cgi-bin/luci",
    "/phpmyadmin/",
    "/vendor/phpunit/phpunit/src/Util/PHP/eval-stdin.php",
  ]) {
    const v = screen(p, CHROME)
    assert.equal(v.block, true, p)
    assert.equal(v.block && v.status, 404, p)
  }
})

test("script user agents are 403s", () => {
  for (const ua of ["curl/8.7.1", "Wget/1.21", "python-requests/2.31", "Go-http-client/1.1", "", "   "]) {
    const v = screen("/", ua)
    assert.equal(v.block, true, JSON.stringify(ua))
    assert.equal(v.block && v.status, 403)
  }
  assert.equal(screen("/", null).block, true)
})

test("our own scripts may still call the store's /api/ endpoints", () => {
  for (const ua of ["curl/8.7.1", "node", "Go-http-client/1.1", ""]) {
    assert.deepEqual(screen("/api/health", ua), { block: false }, ua)
    assert.deepEqual(screen("/api/revalidate", ua), { block: false }, ua)
  }
  // ...but a scanner path under /api/ is still a 404.
  assert.equal(screen("/api/.env", "curl/8.7.1").block, true)
})

test("a browser user agent cut off after AppleWebKit is a 403", () => {
  const v = screen("/", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36")
  assert.deepEqual(v, { block: true, status: 403, reason: "truncated-user-agent" })
})
