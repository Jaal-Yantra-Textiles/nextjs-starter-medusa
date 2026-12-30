// Run with: node --test src/lib/util/brief-answers.test.ts
import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  answerText, piecesHint, presetColour, readColours, readPicks, setNote, setOther, toHex, toggleOther, togglePick,
} from "./brief-answers.ts"

describe("colours", () => {
  it("reads the ways people type a colour code, and nothing else", () => {
    assert.equal(toHex("6B1F2A"), "#6b1f2a")
    assert.equal(toHex(" #abc "), "#aabbcc")
    for (const x of ["", "maroon", "#6b1f", "#6b1f2a;x", "##6b1f2a"]) assert.equal(toHex(x), null, x)
  })
  it("reads presets with a name, a shade, or both", () => {
    assert.deepEqual(presetColour("Deep maroon #6B1F2A"), { hex: "#6b1f2a", name: "Deep maroon", quantity: null })
    assert.deepEqual(presetColour("#6b1f2a"), { hex: "#6b1f2a", name: null, quantity: null })
    assert.deepEqual(presetColour("Undyed"), { hex: null, name: "Undyed", quantity: null })
  })
  it("survives an older text answer or a broken list", () => {
    assert.deepEqual(readColours("maroon"), [{ hex: null, name: "maroon", quantity: null }])
    assert.deepEqual(readColours("  "), [])
    assert.deepEqual(readColours([null, "x", { hex: 3, quantity: "2" }]), [{ hex: null, name: null, quantity: null }])
  })
  it("counts pieces against the order quietly", () => {
    const c = (quantity: number | null) => ({ hex: null, name: "Ink", quantity })
    assert.equal(piecesHint([c(null)], 23), null)
    assert.equal(piecesHint([c(8), c(4)], 23), "12 of 23 pieces given a colour")
    assert.equal(piecesHint([c(25)], 23), "25 pieces given a colour; your order says 23")
    assert.equal(piecesHint([c(1)], ""), "1 piece given a colour")
  })
})

describe("picks with her own words", () => {
  it("adds, notes and removes an option", () => {
    let p = togglePick([], "Front", true)
    p = togglePick(p, "Back", true)
    p = setNote(p, "Front", "small")
    assert.deepEqual(p, [{ value: "Front", note: "small" }, "Back"])
    assert.deepEqual(setNote(p, "Front", ""), ["Front", "Back"])
    assert.deepEqual(togglePick(p, "Front", true), ["Back"])
  })
  it("a single choice holds one pick, Other included", () => {
    assert.deepEqual(togglePick(["Front"], "Back", false), ["Back"])
    const other = setOther(toggleOther(["Front"], false), "Hem")
    assert.deepEqual(other, [{ other: "Hem" }])
    assert.deepEqual(togglePick(other, "Back", false), ["Back"])
    assert.deepEqual(toggleOther(other, false), [])
  })
  it("reads older plain answers", () => {
    assert.deepEqual(readPicks("Leather"), ["Leather"])
    assert.deepEqual(readPicks(["Front", "Back"]), ["Front", "Back"])
    assert.deepEqual(readPicks(""), [])
    assert.deepEqual(readPicks(null), [])
  })
})

describe("answerText", () => {
  it("reads every kind as words", () => {
    assert.equal(answerText("choice", "Leather"), "Leather")
    assert.equal(answerText("multi_choice", [{ value: "Front", note: "small" }, { other: "Hem" }]), "Front (small), Other: Hem")
    assert.equal(answerText("colours", [{ hex: "#6b1f2a", name: "Maroon", quantity: 8 }]), "Maroon (#6b1f2a) × 8")
    assert.equal(answerText("boolean", false), "No")
    assert.equal(answerText("number", 0), "0")
    assert.equal(answerText("file", [{ name: "a.png" }]), "a.png")
    assert.equal(answerText("multi_choice", []), null)
  })
  it("never shows an object as [object Object]", () => {
    for (const kind of ["text", "choice", "colours", "file", "later"]) {
      for (const a of [{ a: { b: 1 } }, [{}], [{ x: "y" }], { value: 3 }, { value: "x", note: { y: 1 } }, [[{ x: 1 }]], [{ hex: {}, name: {} }]]) {
        assert.ok(!String(answerText(kind, a)).includes("[object"), kind)
      }
    }
  })
})
