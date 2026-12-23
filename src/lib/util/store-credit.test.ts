// Run with: node --test src/lib/util/store-credit.test.ts
// (the same runner the router's bot-filter tests use; no test framework here)
import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  accountCreditRows,
  accountCreditTotals,
  coveredByCredit,
  creditBlockState,
  creditExpiryText,
  creditOnTotals,
  creditWhere,
  parseCreditAmount,
} from "./store-credit.ts"
import type { AccountCredit, CartCredit, CartCreditView } from "./store-credit.ts"

const credit = (over: Partial<CartCredit> = {}): CartCredit => ({
  id: "scg_1",
  scope: "network",
  store_name: null,
  currency_code: "inr",
  amount: 500,
  remaining: 500,
  expires_at: null,
  status: "active",
  usable: true,
  reason: null,
  message: null,
  ...over,
})

const view = (over: Partial<CartCreditView> = {}): CartCreditView => ({
  cart_id: "cart_1",
  currency_code: "inr",
  cart_is_yours: true,
  store: { partner_id: "p_1", name: "Hill Weaves", accepts_network_credit: true },
  to_pay: 1200,
  applied_total: 0,
  applied: [],
  total_after_credit: 1200,
  available_total: 500,
  max_applicable: 500,
  credits: [credit()],
  ...over,
})

/** The block state, asserted to be the visible kind. */
const shown = (v: CartCreditView) => {
  const s = creditBlockState(v, true)
  assert.equal(s.kind, "credit")
  if (s.kind !== "credit") throw new Error("unreachable")
  return s
}

describe("store credit at checkout", () => {
  it("shows the sign-in line to a guest, whatever the answer", () => {
    assert.deepEqual(creditBlockState(null, false), { kind: "sign_in" })
    assert.deepEqual(creditBlockState(view(), false), { kind: "sign_in" })
  })

  it("shows nothing when the lookup failed or there is no credit at all", () => {
    assert.deepEqual(creditBlockState(null, true), { kind: "hidden" })
    assert.deepEqual(
      creditBlockState(view({ credits: [], available_total: 0, max_applicable: 0 }), true),
      { kind: "hidden" }
    )
  })

  it("offers usable credit, up to what the order allows", () => {
    assert.deepEqual(creditBlockState(view(), true), {
      kind: "credit",
      currency_code: "inr",
      available: 500,
      max: 500,
      applied: 0,
      left_to_pay: 1200,
      can_apply: true,
      unusable: [],
    })
    const capped = shown(
      view({ to_pay: 300, total_after_credit: 300, available_total: 500, max_applicable: 300 })
    )
    assert.equal(capped.available, 500)
    assert.equal(capped.max, 300)
  })

  it("shows what is applied and what is left to pay", () => {
    const part = shown(view({ applied_total: 500, total_after_credit: 700 }))
    assert.equal(part.applied, 500)
    assert.equal(part.left_to_pay, 700)

    const covered = shown(
      view({ to_pay: 400, applied_total: 400, total_after_credit: 0, max_applicable: 400 })
    )
    assert.equal(covered.applied, 400)
    assert.equal(covered.left_to_pay, 0)
  })

  it("lists credit that does not work here with the backend's own message", () => {
    const s = shown(
      view({
        available_total: 0,
        max_applicable: 0,
        credits: [
          credit({
            id: "scg_2",
            usable: false,
            remaining: 250,
            reason: "store_opted_out",
            message: "This store does not accept JYT credit.",
          }),
        ],
      })
    )
    assert.equal(s.can_apply, false)
    assert.deepEqual(s.unusable, [
      {
        id: "scg_2",
        where: "Any JYT store",
        remaining: 250,
        message: "This store does not accept JYT credit.",
      },
    ])
  })

  it("keeps the block when credit is applied but the list is empty", () => {
    assert.equal(
      creditBlockState(view({ credits: [], applied_total: 100, total_after_credit: 1100 }), true).kind,
      "credit"
    )
  })

  it("cannot apply when there is nothing to pay", () => {
    const s = shown(view({ to_pay: 0, total_after_credit: 0, max_applicable: 0 }))
    assert.equal(s.can_apply, false)
    assert.equal(s.available, 500)
  })
})

describe("the smaller amount field", () => {
  it("treats blank as 'as much as possible'", () => {
    assert.deepEqual(parseCreditAmount("", 500), { ok: true, amount: null })
    assert.deepEqual(parseCreditAmount("   ", 500), { ok: true, amount: null })
  })

  it("accepts an amount up to the most that can be used", () => {
    assert.deepEqual(parseCreditAmount("250", 500), { ok: true, amount: 250 })
    assert.deepEqual(parseCreditAmount("250.50", 500), { ok: true, amount: 250.5 })
    assert.deepEqual(parseCreditAmount("1,000", 1000), { ok: true, amount: 1000 })
    assert.deepEqual(parseCreditAmount("500", 500), { ok: true, amount: 500 })
  })

  it("refuses too much, zero, negatives and words", () => {
    for (const bad of ["500.01", "0", "-5", "all", "1.234"]) {
      assert.equal(parseCreditAmount(bad, 500).ok, false, bad)
    }
  })
})

describe("totals", () => {
  it("reads the credit off Medusa's own total", () => {
    assert.equal(creditOnTotals({ credit_line_total: 500 }), 500)
    assert.equal(creditOnTotals({ credit_line_total: null }), 0)
    assert.equal(creditOnTotals({}), 0)
    assert.equal(creditOnTotals(null), 0)
  })

  it("is covered by credit only when credit brought the total to zero", () => {
    assert.equal(coveredByCredit({ total: 0, credit_line_total: 400 }), true)
    // Partly covered: normal payment for the rest.
    assert.equal(coveredByCredit({ total: 700, credit_line_total: 500 }), false)
    // Free for another reason: not ours to short-circuit.
    assert.equal(coveredByCredit({ total: 0, credit_line_total: 0 }), false)
    assert.equal(coveredByCredit({ total: 0 }), false)
    assert.equal(coveredByCredit(null), false)
  })
})

describe("the account page", () => {
  const row = (over: Partial<AccountCredit> = {}): AccountCredit => ({
    id: "scg_1",
    scope: "network",
    store_name: null,
    store_url: null,
    currency_code: "inr",
    amount: 500,
    remaining: 350,
    status: "active",
    note: null,
    expires_at: null,
    created_at: "2026-12-20T10:00:00.000Z",
    ...over,
  })

  it("says where a credit can be spent", () => {
    assert.equal(creditWhere({ scope: "network" }), "Any JYT store")
    assert.equal(creditWhere({ scope: "partner", store_name: "Hill Weaves" }), "Hill Weaves")
    assert.equal(creditWhere({ scope: "partner", store_name: null }), "One partner store")
  })

  it("links a partner credit to its store and never links network credit", () => {
    const rows = accountCreditRows([
      row({ id: "a", scope: "partner", store_name: "Hill Weaves", store_url: "https://hillweaves.example" }),
      row({ id: "b", store_url: "https://ignored.example" }),
      row({ id: "c", scope: "partner", store_url: "javascript:alert(1)" }),
    ])
    assert.equal(rows.find((r) => r.id === "a")?.url, "https://hillweaves.example")
    assert.equal(rows.find((r) => r.id === "b")?.url, null)
    assert.equal(rows.find((r) => r.id === "c")?.url, null)
  })

  it("puts usable credit first and names the state of the rest", () => {
    const rows = accountCreditRows([
      row({ id: "old", status: "spent", remaining: 0, created_at: "2026-12-22T00:00:00.000Z" }),
      row({ id: "exp", status: "expired", remaining: 80, created_at: "2026-12-21T00:00:00.000Z" }),
      row({ id: "live", created_at: "2026-12-01T00:00:00.000Z" }),
      row({ id: "void", status: "voided", created_at: "2026-11-01T00:00:00.000Z" }),
    ])
    assert.deepEqual(rows.map((r) => r.id), ["live", "old", "exp", "void"])
    assert.deepEqual(rows.map((r) => r.state), [null, "Used up", "Expired", "Cancelled"])
    // Nothing is left to spend on a credit that is no longer active.
    assert.equal(rows.find((r) => r.id === "exp")?.remaining, 0)
    assert.equal(rows[0].remaining, 350)
  })

  it("adds up balances and drops empty ones", () => {
    assert.deepEqual(
      accountCreditTotals([
        { currency_code: "inr", network: 350, partner_stores: 250.5 },
        { currency_code: "aud", network: 0, partner_stores: 0 },
      ]),
      [{ currency_code: "inr", network: 350, partner_stores: 250.5, total: 600.5 }]
    )
    assert.deepEqual(accountCreditTotals(null), [])
  })

  it("writes an expiry date, or nothing", () => {
    assert.equal(creditExpiryText("2027-03-31T23:59:59.000Z"), "31 Mar 2027")
    assert.equal(creditExpiryText(null), null)
    assert.equal(creditExpiryText("not a date"), null)
  })
})
