// Run with: node --test src/lib/util/request-list.test.ts
import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { MAX_LINES, addLine, readList, toSend, wholeQuantity } from "./request-list.ts"

const line = (over: object = {}) => ({
  variant_id: "variant_1",
  handle: "shawl",
  title: "Shawl",
  variant_title: null,
  thumbnail: null,
  quantity: 2,
  note: "",
  color: null,
  choices: {},
  extras: [],
  ...over,
})

describe("the request list", () => {
  it("adds up the same piece, and keeps another colour apart", () => {
    let list = addLine([], line({ note: "soft" }))
    list = addLine(list, line({ quantity: 3, note: "long fringe" }))
    list = addLine(list, line({ color: "Saffron" }))
    assert.deepEqual(list.map((l) => [l.quantity, l.color, l.note]), [
      [5, null, "soft\nlong fringe"],
      [2, "Saffron", ""],
    ])
  })

  it("survives a reload, and whatever else is in the browser's storage", () => {
    const list = addLine([], line({ choices: { edge: "Fringe" } }))
    assert.deepEqual(readList(JSON.stringify(list)), list)
    for (const bad of [null, "", "{", "5", "{}", "[1,null,{}]"]) assert.deepEqual(readList(bad), [])
    const [odd] = readList(JSON.stringify([{ variant_id: "v", quantity: -4, thumbnail: "javascript:alert(1)", choices: { a: 1 } }]))
    assert.equal(odd.quantity, 1)
    assert.equal(odd.thumbnail, null)
    assert.deepEqual(odd.choices, {})
  })

  it("stops at the most a request can hold", () => {
    let list = [] as ReturnType<typeof readList>
    for (let i = 0; i < MAX_LINES + 5; i++) list = addLine(list, line({ variant_id: `v${i}` }))
    assert.equal(list.length, MAX_LINES)
    assert.equal(wholeQuantity("abc"), 1)
    assert.equal(wholeQuantity(2.9), 2)
  })

  it("sends only what may be sent", () => {
    assert.deepEqual(toSend(addLine([], line({ color: "Saffron" }))), [
      { variant_id: "variant_1", quantity: 2, note: null, color: "Saffron", choices: null },
    ])
  })
})
