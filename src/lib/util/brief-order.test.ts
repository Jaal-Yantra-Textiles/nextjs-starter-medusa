// Run with: node --test src/lib/util/brief-order.test.ts
import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { countColours, readyColours } from "./brief-answers.ts"
import { cornersIn, isAnswered, needsMaker, partHeading, sizeIn } from "./brief-order.ts"

const c = (hex: string | null, name: string | null, quantity: number | null) => ({ hex, name, quantity })

describe("colours of a part", () => {
  it("counts what is left, all chosen, and too many", () => {
    assert.deepEqual(countColours([], 12), { given: 0, needed: 12, ok: false, text: "12 still to choose" })
    assert.equal(countColours([c("#a4502c", "Rust", 7)], 12).text, "5 still to choose")
    assert.deepEqual(countColours([c("#a4502c", "Rust", 7), c(null, "Slate", 5)], 12), { given: 12, needed: 12, ok: true, text: "All 12 chosen" })
    assert.equal(countColours([c("#a4502c", "Rust", 14)], 12).text, "2 too many")
  })
  it("the right sum is not enough: each colour needs a number and a shade or name", () => {
    assert.equal(countColours([c("#a4502c", "Rust", 12), c(null, "Slate", null)], 12).ok, false)
    assert.equal(countColours([c("#a4502c", "Rust", 7), c(null, null, 5)], 12).ok, false)
    assert.equal(countColours([c("#a4502c", "Rust", 7), c("#a45", "  ", 5)], 12).ok, true)
    assert.equal(countColours([c("#a4502", "Rust", 12)], 12).ok, false)
  })
  it("saves only colours that are colours, with a full code", () => {
    assert.deepEqual(readyColours([c("ABC", "", 1), c(null, null, 3), c("#12", "Navy", 2), c(null, " Slate ", 4)]), [
      c("#aabbcc", null, 1),
      c(null, "Slate", 4),
    ])
  })
})

describe("the words on a card", () => {
  it("says the number once", () => {
    assert.equal(partHeading("Stoles", 12), "12 stoles")
    assert.equal(partHeading("12 stoles", 14), "14 stoles")
    assert.equal(partHeading("4 x scarves", 5), "5 scarves")
    assert.equal(partHeading("GI shawls", 4), "4 GI shawls")
    assert.equal(partHeading("3D shawls", 4), "4 3D shawls")
  })
  it("reads corners, and draws none for the centre", () => {
    assert.deepEqual(cornersIn("Bottom right corner"), ["bottom-right"])
    assert.deepEqual(cornersIn("Upper left"), ["top-left"])
    assert.deepEqual(cornersIn("6 cm wide, in a bottom corner"), ["bottom-left", "bottom-right"])
    for (const none of ["Centre", "Middle of the bottom right", "Right away please", "", null, 4]) assert.deepEqual(cornersIn(none), [])
  })
  it("reads a size", () => {
    assert.deepEqual(sizeIn("60 × 190 cm"), { w: 60, h: 190 })
    assert.deepEqual(sizeIn("190cm x 60cm"), { w: 60, h: 190 })
    for (const none of ["Large", "0 x 20", null, undefined]) assert.equal(sizeIn(none), null)
  })
})

describe("what is still missing", () => {
  const line = (...extras: (number | null)[]) => ({ state: "priced", choices: extras.map((extra, i) => ({ choice_id: `c${i}`, extra })) })
  it("asks for a maker only where it changes the price", () => {
    assert.equal(needsMaker(line(0, 150), null), true)
    assert.equal(needsMaker(line(0, null), null), true)
    assert.equal(needsMaker(line(0, 150), "c1"), false)
    assert.equal(needsMaker(line(0, 0), null), false)
    assert.equal(needsMaker(line(0), null), false)
    assert.equal(needsMaker({ ...line(0, 150), state: "left_out" }, null), false)
    assert.equal(needsMaker(undefined, null), false)
  })
  it("no is an answer; an empty box is not", () => {
    assert.deepEqual([false, 0, "x", ["a"]].map(isAnswered), [true, true, true, true])
    assert.deepEqual([null, undefined, "", []].map(isAnswered), [false, false, false, false])
  })
})
