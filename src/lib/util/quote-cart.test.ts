import assert from "node:assert/strict"
import { test } from "node:test"

import { deliveryName, isQuoteCart } from "./quote-cart.ts"

test("a delivery name never shows the quote's id", () => {
  assert.equal(deliveryName("Quoted freight — 01ABC"), "Delivery")
  assert.equal(deliveryName("Delivery included"), "Delivery included")
  assert.equal(deliveryName("Express"), "Express")
  assert.equal(deliveryName(null), "Delivery")
})

test("only a cart made from a quote is one", () => {
  assert.equal(isQuoteCart({ metadata: { quote_id: "q" } }), true)
  assert.equal(isQuoteCart({ metadata: null }), false)
  assert.equal(isQuoteCart(null), false)
})
