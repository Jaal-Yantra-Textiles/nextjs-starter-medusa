// Run with: node --test src/lib/util/brief-price-note.test.ts
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { describe, it } from "node:test"

import { priceNote } from "./brief-price-note.ts"

const OLD = {
  short: "Freight and taxes not included.",
  clause: "Freight and taxes not included",
  final: "Freight and taxes are added when we confirm.",
}

describe("words under a brief's price", () => {
  it("off, or an older backend that does not send it: the words stay as they were", () => {
    assert.deepEqual(priceNote({ delivery_included: false }), OLD)
    assert.deepEqual(priceNote({}), OLD)
    assert.deepEqual(priceNote({ delivery_included: null }), OLD)
    assert.deepEqual(priceNote({ delivery_included: "true" } as any), OLD)
  })
  it("on: every line says delivery is included and tax is added, and names no rate", () => {
    for (const line of Object.values(priceNote({ delivery_included: true }))) {
      assert.match(line, /^Delivery is included/)
      assert.match(line, /tax is added/i)
      assert.doesNotMatch(line, /freight|not included|\d|%/i)
    }
  })
  it("no brief page writes these words by hand", () => {
    for (const f of ["index.tsx", "product-layout.tsx"]) {
      const page = readFileSync(new URL(`../../modules/briefs/templates/${f}`, import.meta.url), "utf8")
      assert.doesNotMatch(page, /freight/i, f)
      assert.match(page, /priceNote\(brief\)/, f)
    }
  })
})
