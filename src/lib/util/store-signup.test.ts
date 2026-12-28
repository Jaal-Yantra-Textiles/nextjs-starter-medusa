// Run with: node --test src/lib/util/store-signup.test.ts
import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  SIGNUP_DEFAULT_SUCCESS,
  SIGNUP_FAILURE_TEXT,
  interestTag,
  looksLikeEmail,
  pagePath,
  signupBody,
  signupResultOf,
  successText,
} from "./store-signup.ts"

describe("store sign-up box", () => {
  it("only a 2xx from the backend counts as saved", () => {
    assert.deepEqual(signupResultOf(200), { ok: true })
    assert.deepEqual(signupResultOf(201), { ok: true })
    for (const status of [0, 301, 302, 400, 401, 403, 404, 422, 429, 500, 502, 503, NaN]) {
      assert.equal(signupResultOf(status).ok, false, `status ${status} must not read as saved`)
    }
  })

  it("tells a typo, a flood and an outage apart", () => {
    assert.deepEqual(signupResultOf(400), { ok: false, reason: "invalid" })
    assert.deepEqual(signupResultOf(429), { ok: false, reason: "busy" })
    assert.deepEqual(signupResultOf(404), { ok: false, reason: "failed" })
    assert.deepEqual(signupResultOf(500), { ok: false, reason: "failed" })
    for (const text of Object.values(SIGNUP_FAILURE_TEXT)) {
      assert.ok(!/thank/i.test(text), "a failure must never read as a thank-you")
    }
  })

  it("sends exactly the fields the backend accepts", () => {
    assert.deepEqual(
      signupBody({ email: "  Asha@Example.com ", source: "home_signup", interest: "Pre Order", page: "/in?token=abc#x" }),
      { email: "asha@example.com", source: "home_signup", interest: "pre_order", page_url: "/in" }
    )
    assert.deepEqual(signupBody({ email: "a@b.co", source: "footer_signup" }), {
      email: "a@b.co",
      source: "footer_signup",
    })
  })

  it("a made-up source falls back to the home box", () => {
    assert.equal(signupBody({ email: "a@b.co", source: "admin" as any }).source, "home_signup")
  })

  it("passes a filled hidden field on, so the backend can drop the bot", () => {
    assert.equal(signupBody({ email: "a@b.co", source: "home_signup", trap: "Acme" }).company, "Acme")
    assert.equal("company" in signupBody({ email: "a@b.co", source: "home_signup", trap: "  " }), false)
    assert.equal("company" in signupBody({ email: "a@b.co", source: "home_signup" }), false)
  })

  it("turns a label into a tag, or into nothing", () => {
    assert.equal(interestTag("pre_order"), "pre_order")
    assert.equal(interestTag(" Pre-Order! "), "pre-order")
    assert.equal(interestTag("New   Arrivals 2027"), "new_arrivals_2027")
    assert.equal(interestTag("<script>alert(1)</script>"), "script_alert_1_script")
    assert.equal(interestTag("!!!"), undefined)
    assert.equal(interestTag(""), undefined)
    assert.equal(interestTag(undefined), undefined)
    assert.equal(interestTag({ a: 1 }), undefined)
    const long = interestTag("x".repeat(39) + " y z")
    assert.ok(long && long.length <= 40 && /^[a-z0-9]+(?:[_-][a-z0-9]+)*$/.test(long), String(long))
  })

  it("every tag it makes is one the backend takes", () => {
    for (const raw of ["a--b", "_a_", "a__b", "A B  C", "-", "été 2027", "a-_-b"]) {
      const tag = interestTag(raw)
      if (tag !== undefined) assert.match(tag, /^[a-z0-9]+(?:[_-][a-z0-9]+)*$/, `${raw} → ${tag}`)
    }
  })

  it("keeps only the path of the page", () => {
    assert.equal(pagePath("/in/products/x?ref=jyt-1#top"), "/in/products/x")
    assert.equal(pagePath("https://evil.example/x"), undefined)
    assert.equal(pagePath(undefined), undefined)
  })

  it("catches a typo before the round trip", () => {
    assert.equal(looksLikeEmail("a@b.co"), true)
    for (const bad of ["", "asha", "a@b", "a b@c.co", "a@b.co\nBcc: x@y.co", null, 5]) {
      assert.equal(looksLikeEmail(bad), false, String(bad))
    }
  })

  it("uses the store's thank-you line when there is one", () => {
    assert.equal(successText("We'll write when pre-orders open."), "We'll write when pre-orders open.")
    assert.equal(successText("   "), SIGNUP_DEFAULT_SUCCESS)
    assert.equal(successText(undefined), SIGNUP_DEFAULT_SUCCESS)
  })
})
