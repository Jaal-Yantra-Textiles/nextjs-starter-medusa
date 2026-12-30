// Run with: node --test src/lib/util/brief-date.test.ts
// @ts-nocheck
import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { dayText, readDay } from "./brief-date.ts"

describe("a day of the brief", () => {
  it("is the same day after a round trip, in a zone ahead of UTC and one behind", () => {
    for (const tz of ["Asia/Kolkata", "America/Los_Angeles", "Pacific/Auckland"]) {
      process.env.TZ = tz
      for (const d of ["2027-01-01", "2028-02-29", "2027-12-31"]) assert.equal(dayText(readDay(d)!), d, `${tz} ${d}`)
    }
  })
  it("reads nothing from what is no day", () => {
    for (const v of [null, "", "soon", "2027-02-30", 5]) assert.equal(readDay(v), null)
  })
})
