// Run with: node --test src/lib/util/social-sign-in.test.ts
import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { describeSocialError, isInAppBrowser, isProviderUrl, readProviders, readSocialReturn, returnPathOr } from "./social-sign-in.ts"

const CODE = "a".repeat(43)

describe("Google and Facebook sign-in helpers", () => {
  it("draws only buttons it knows, and none for an older backend", () => {
    assert.deepEqual(readProviders({ providers: ["facebook", "google", "x"] }), ["google", "facebook"])
    for (const old of [null, {}, { message: "Not found" }, { providers: "google" }]) assert.deepEqual(readProviders(old), [])
  })

  it("leaves the shop for Google or Facebook only", () => {
    assert.ok(isProviderUrl("https://accounts.google.com/o/oauth2/v2/auth?x=1"))
    assert.ok(isProviderUrl("https://www.facebook.com/v27.0/dialog/oauth"))
    for (const bad of ["http://accounts.google.com/", "https://accounts.google.com.evil.test/", "https://evil.test/?accounts.google.com", "javascript:alert(1)", "", null]) {
      assert.equal(isProviderUrl(bad), false)
    }
  })

  it("comes back to a page of this shop only", () => {
    assert.equal(returnPathOr("/in/checkout?step=address"), "/in/checkout?step=address")
    for (const bad of ["//evil.test", "/\\evil.test", "/\t/evil.test", "https://evil.test", "/a b", undefined, 4]) {
      assert.equal(returnPathOr(bad), "/account")
    }
  })

  it("reads the address it lands on", () => {
    assert.deepEqual(readSocialReturn({ code: CODE }), { code: CODE, error: null, provider: null, returnTo: "/account" })
    assert.deepEqual(readSocialReturn({ error: ["cancelled", "x"], provider: "google", return_to: "/in/checkout" }), {
      code: null, error: "cancelled", provider: "google", returnTo: "/in/checkout",
    })
    assert.equal(readSocialReturn({ code: "<script>", provider: "evil" }).code, null)
  })

  it("says each problem plainly, never the raw word", () => {
    const said = ["cancelled", "not_available", "failed", "expired", "<b>x</b>"].map((e) => describeSocialError(e, "facebook"))
    assert.match(said[0], /stopped the Facebook sign-in/)
    assert.equal(said[3], said[4])
    assert.equal(new Set(said).size, 4)
    for (const s of said) assert.doesNotMatch(s, /_|<|undefined|null/)
  })

  it("knows an app's built-in browser from a real one", () => {
    assert.ok(isInAppBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 400.0.0"))
    assert.ok(isInAppBrowser("Mozilla/5.0 (Linux; Android 16; Pixel 9; wv) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36"))
    for (const ua of [null, "", "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Version/19.0 Mobile/15E148 Safari/604.1", "Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36 OnlineShop"]) {
      assert.equal(isInAppBrowser(ua), false)
    }
  })
})
