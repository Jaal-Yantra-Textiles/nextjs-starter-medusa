// Run with: node --test src/lib/util/store-backend.test.ts
// (the same runner the router's bot-filter tests use; no test framework here)
import assert from "node:assert/strict"
import { describe, it } from "node:test"

// JYT's backend for this run; read once when the module loads.
const env = process.env as Record<string, string | undefined>
env.MEDUSA_BACKEND_URL = "https://v3.example.com/"
env.STORE_BACKEND_ALLOWLIST =
  " https://sila-api.example.com , http://plain.example.com, not a url"

const { DEFAULT_BACKEND_URL, safeBackendUrl, isDefaultBackend } = await import(
  "./store-backend.ts"
)

describe("which backend a store uses (#343)", () => {
  it("defaults to JYT's backend, without a trailing slash", () => {
    assert.equal(DEFAULT_BACKEND_URL, "https://v3.example.com")
    assert.equal(safeBackendUrl(undefined), DEFAULT_BACKEND_URL)
    assert.equal(safeBackendUrl(""), DEFAULT_BACKEND_URL)
  })

  it("uses a store's own backend when it is on the list, as a bare origin", () => {
    assert.equal(safeBackendUrl("https://sila-api.example.com"), "https://sila-api.example.com")
    assert.equal(safeBackendUrl("https://sila-api.example.com/store?x=1"), "https://sila-api.example.com")
    assert.equal(isDefaultBackend("https://sila-api.example.com"), false)
  })

  it("never sends a shopper to a backend that is not on the list", () => {
    for (const bad of [
      "https://evil.example.net",
      "https://sila-api.example.com.evil.net",
      "http://sila-api.example.com", // right host, plain http
      "http://plain.example.com", // listed, but a store backend must be https
      "javascript:alert(1)",
      "not a url",
    ]) {
      assert.equal(safeBackendUrl(bad), DEFAULT_BACKEND_URL, bad)
    }
  })

  it("JYT's own backend is always allowed", () => {
    assert.equal(safeBackendUrl("https://v3.example.com/anything"), DEFAULT_BACKEND_URL)
    assert.equal(isDefaultBackend("https://v3.example.com"), true)
  })

  it("an allowlist changed at runtime is honoured", () => {
    assert.equal(safeBackendUrl("https://new-store.example.com"), DEFAULT_BACKEND_URL)
    env.STORE_BACKEND_ALLOWLIST = "https://new-store.example.com"
    assert.equal(safeBackendUrl("https://new-store.example.com"), "https://new-store.example.com")
  })
})
