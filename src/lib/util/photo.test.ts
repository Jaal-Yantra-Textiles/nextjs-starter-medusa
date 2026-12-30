// Run with: node --test src/lib/util/photo.test.ts
import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { MAX_UPLOAD_BYTES, PhotoProblem, copyPicked, fileKind, fitWithin, jpegName, readyToSend, sendAsIs } from "./photo.ts"

const file = (size: number, type: string, name = "a.jpg") => new File([new Uint8Array(size)], name, { type })

describe("a buyer's photo", () => {
  it("fits a phone photo into the longest side and never enlarges", () => {
    assert.deepEqual(fitWithin(4032, 3024, 2400), { width: 2400, height: 1800 })
    assert.deepEqual(fitWithin(3024, 4032, 2400), { width: 1800, height: 2400 })
    assert.deepEqual(fitWithin(800, 600, 2400), { width: 800, height: 600 })
    assert.deepEqual(fitWithin(10000, 1, 2400), { width: 2400, height: 1 })
  })

  it("knows a photo without a type, and refuses svg and others", () => {
    assert.equal(fileKind({ type: "", name: "IMG_1.HEIC" }), "image")
    assert.equal(fileKind({ type: "", name: "x.pdf" }), "pdf")
    assert.equal(fileKind({ type: "image/svg+xml", name: "x.svg" }), "other")
    assert.equal(fileKind({ type: "text/html", name: "x.jpg" }), "other")
  })

  it("leaves a small ordinary photo alone, but not HEIC or a big one", () => {
    assert.equal(sendAsIs({ type: "image/jpeg", size: 200_000 }), true)
    assert.equal(sendAsIs({ type: "image/heic", size: 200_000 }), false)
    assert.equal(sendAsIs({ type: "image/jpeg", size: 6_000_000 }), false)
    assert.equal(jpegName("IMG_1.HEIC"), "IMG_1.jpg")
  })

  it("copies the bytes, so clearing the input afterwards does no harm", async () => {
    const picked = [file(10, "image/jpeg")]
    const [copy] = await copyPicked(picked)
    assert.notEqual(copy, picked[0])
    assert.equal(copy.size, 10)
    // What Safari does to a file it already let go.
    const gone = { name: "gone.jpg", type: "image/jpeg", arrayBuffer: () => Promise.reject(new Error("NotFoundError")) } as unknown as File
    assert.equal((await copyPicked([gone]))[0].size, 0)
  })

  it("takes an SVG drawing only where it is asked for", async () => {
    const svg = file(50, "image/svg+xml", "logo.svg")
    await assert.rejects(readyToSend(svg), PhotoProblem)
    assert.equal(await readyToSend(svg, { svg: true }), svg)
  })

  it("says in words why a file cannot go", async () => {
    await assert.rejects(readyToSend(file(0, "image/jpeg")), (e) => e instanceof PhotoProblem && /empty/.test(e.message))
    await assert.rejects(readyToSend(file(10, "text/plain", "a.txt")), /not a photo or a PDF/)
    await assert.rejects(readyToSend(file(MAX_UPLOAD_BYTES + 1, "application/pdf", "a.pdf")), /PDFs can be up to 4 MB/)
    const ok = file(100, "image/png", "a.png")
    assert.equal(await readyToSend(ok), ok)
  })
})
