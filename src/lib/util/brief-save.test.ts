// Run with: node --test src/lib/util/brief-save.test.ts
import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { isRefusal, mergePatches, savePatch, splitPatch, type BriefPatch } from "./brief-save.ts"

const patch: BriefPatch = { answers: { logo: "bad", note: "fine" }, part_quantities: { p1: 4 } }
const ok = { brief: "saved", error: null, refused: false }

describe("saving a brief", () => {
  it("keeps everything when the server cannot be reached or breaks", async () => {
    for (const save of [async () => ({ brief: null, error: "down", refused: false }), async () => Promise.reject(new Error("offline"))]) {
      const res = await savePatch(patch, save)
      assert.deepEqual([res.lost, res.refused, res.brief], [patch, [], null])
    }
  })

  it("drops only the change that is refused, and saves the others", async () => {
    const saved: BriefPatch[] = []
    const res = await savePatch(patch, async (p) => {
      if (p.answers?.logo === "bad") return { brief: null, error: "Not a logo", refused: true }
      saved.push(p)
      return ok
    })
    assert.deepEqual(saved, [{ answers: { note: "fine" } }, { part_quantities: { p1: 4 } }])
    assert.deepEqual(res, { brief: "saved", error: "Not a logo", refused: [{ answers: { logo: "bad" } }], lost: null })
  })

  it("keeps what did not arrive while the changes were saved one by one", async () => {
    let n = 0
    const res = await savePatch(patch, async (p) => (n++ === 0 ? { brief: null, error: "no", refused: true } : p.part_quantities ? { brief: null, error: "down", refused: false } : ok))
    assert.deepEqual(res.lost?.part_quantities, { p1: 4 })
    assert.deepEqual(splitPatch(res.lost!), [{ part_quantities: { p1: 4 } }])
  })

  it("a refusal is a 4xx, not a time-out, a limit, a 5xx or no status", () => {
    assert.deepEqual([400, 404, 422, 408, 429, 500, 502, undefined, null].map(isRefusal), [true, true, true, false, false, false, false, false, false])
  })

  it("the newer change wins", () => {
    assert.equal(mergePatches({ answers: { a: 1 } }, { answers: { a: 2 } }).answers?.a, 2)
  })
})
