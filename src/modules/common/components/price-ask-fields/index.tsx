"use client"

import type { AskBasis } from "@lib/data/price-ask"

export type AskFields = { amount: string; basis: AskBasis; note: string }
export const EMPTY_ASK: AskFields = { amount: "", basis: "piece", note: "" }

export const onlyJyt = (shopName: string | null) => `Only JYT sees this. ${shopName || "The shop"} does not.`

/** What to send, or null when there is no usable amount. */
export const askFrom = (f: AskFields): { amount: number; basis: AskBasis; note: string | null } | null => {
  const amount = Number(f.amount)
  return f.amount.trim() && Number.isFinite(amount) && amount > 0 ? { amount, basis: f.basis, note: f.note.trim() || null } : null
}

const box = "w-full rounded-md border border-ui-border-base bg-ui-bg-field px-3 py-2 text-base-regular focus:outline-none focus:border-ui-border-interactive"

/** A price a buyer would like to pay: a figure, what it is for, and a note (#2984). */
export default function PriceAskFields({
  value,
  onChange,
  currency,
  disabled,
  note = false,
  autoFocus = false,
}: {
  value: AskFields
  onChange: (next: AskFields) => void
  currency: string
  disabled?: boolean
  note?: boolean
  autoFocus?: boolean
}) {
  return (
    <>
      <div className="grid grid-cols-2 gap-x-3">
        <input
          className={box}
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          autoFocus={autoFocus}
          disabled={disabled}
          aria-label={`Your price in ${currency.toUpperCase()}`}
          placeholder={currency.toUpperCase()}
          value={value.amount}
          onChange={(e) => onChange({ ...value, amount: e.target.value })}
          data-testid="price-ask-amount"
        />
        <select
          className={box}
          disabled={disabled}
          aria-label="What the price is for"
          value={value.basis}
          onChange={(e) => onChange({ ...value, basis: e.target.value as AskBasis })}
          data-testid="price-ask-basis"
        >
          <option value="piece">a piece</option>
          <option value="total">in all</option>
        </select>
      </div>
      {note && (
        <textarea
          className={box}
          rows={3}
          maxLength={1000}
          disabled={disabled}
          aria-label="Note for JYT"
          placeholder="Anything JYT should know (optional)"
          value={value.note}
          onChange={(e) => onChange({ ...value, note: e.target.value })}
          data-testid="price-ask-note"
        />
      )}
    </>
  )
}
