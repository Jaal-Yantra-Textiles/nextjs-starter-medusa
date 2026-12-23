// Run with: node --test src/lib/util/password-reset.test.ts
// (the same runner the router's bot-filter tests use; no test framework here)
import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  MIN_PASSWORD_LENGTH,
  RESET_REQUEST_SENT_MESSAGE,
  checkNewPassword,
  describeResetError,
  needsNewLink,
  readResetLink,
  storeHostForReset,
} from "./password-reset.ts"

describe("forgotten password helpers", () => {
  it("reads the token and email from the emailed link", () => {
    assert.deepEqual(readResetLink({ token: " tok.en ", email: " Buyer@Example.com " }), {
      token: "tok.en",
      email: "buyer@example.com",
    })
    // A repeated query key arrives as a list: the first value is the link's.
    assert.deepEqual(readResetLink({ token: ["a", "b"], email: ["x@y.co"] }), {
      token: "a",
      email: "x@y.co",
    })
  })

  it("treats a link with no token or no email as incomplete", () => {
    assert.equal(readResetLink({}), null)
    assert.equal(readResetLink({ token: "tok" }), null)
    assert.equal(readResetLink({ email: "x@y.co" }), null)
    assert.equal(readResetLink({ token: "  ", email: "x@y.co" }), null)
  })

  it("wants the new password long enough and typed the same twice", () => {
    const ok = "a".repeat(MIN_PASSWORD_LENGTH)
    assert.equal(checkNewPassword(ok, ok), null)
    assert.equal(checkNewPassword("short", "short"), "password_too_short")
    assert.equal(checkNewPassword(ok, ok + "x"), "passwords_differ")
  })

  it("says plainly when a link is expired or used, and that a new one is needed", () => {
    assert.match(describeResetError("link_expired"), /expired or was already used/)
    assert.match(describeResetError("link_missing"), /incomplete/)
    assert.equal(needsNewLink("link_expired"), true)
    assert.equal(needsNewLink("link_missing"), true)
    assert.equal(needsNewLink("passwords_differ"), false)
    assert.equal(describeResetError("nonsense"), "Something went wrong. Try again.")
  })

  it("answers a request the same way for every email", () => {
    assert.match(RESET_REQUEST_SENT_MESSAGE, /^If that email has an account/)
  })

  it("names this store to the backend by bare host", () => {
    assert.equal(storeHostForReset("Shop.Example.com:8000"), "shop.example.com")
    assert.equal(storeHostForReset(" shop.example.com "), "shop.example.com")
    assert.equal(storeHostForReset(null), "")
  })
})
