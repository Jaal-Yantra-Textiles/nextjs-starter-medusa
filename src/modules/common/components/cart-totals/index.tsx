"use client"

import { convertToLocale } from "@lib/util/money"
import { creditOnTotals, requestDepositOn } from "@lib/util/store-credit"
import React from "react"

type CartTotalsProps = {
  totals: {
    total?: number | null
    subtotal?: number | null
    tax_total?: number | null
    currency_code: string
    item_subtotal?: number | null
    shipping_subtotal?: number | null
    discount_subtotal?: number | null
    /** Store credit on the cart or order. `total` already has it taken off. */
    credit_line_total?: number | null
    credit_lines?: { reference?: string | null; amount?: unknown }[] | null
  }
  /** What to call the last line once store credit is on it. */
  afterCreditLabel?: string
}

const CartTotals: React.FC<CartTotalsProps> = ({
  totals,
  afterCreditLabel = "To pay",
}) => {
  const {
    currency_code,
    total,
    tax_total,
    item_subtotal,
    shipping_subtotal,
    discount_subtotal,
  } = totals
  // `total` already has the credit taken off; this is only the line for it.
  const credit = creditOnTotals(totals)
  // Part of it can be a buying request's deposit (#2984): money already paid.
  const deposit = Math.min(credit, requestDepositOn(totals))
  const storeCredit = Math.round((credit - deposit) * 100) / 100

  return (
    <div>
      <div className="flex flex-col gap-y-2 txt-medium text-ui-fg-subtle ">
        <div className="flex items-center justify-between">
          <span>Subtotal (excl. shipping and taxes)</span>
          <span data-testid="cart-subtotal" data-value={item_subtotal || 0}>
            {convertToLocale({ amount: item_subtotal ?? 0, currency_code })}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span>Shipping</span>
          <span data-testid="cart-shipping" data-value={shipping_subtotal || 0}>
            {convertToLocale({ amount: shipping_subtotal ?? 0, currency_code })}
          </span>
        </div>
        {!!discount_subtotal && (
          <div className="flex items-center justify-between">
            <span>Discount</span>
            <span
              className="text-ui-fg-interactive"
              data-testid="cart-discount"
              data-value={discount_subtotal || 0}
            >
              -{" "}
              {convertToLocale({
                amount: discount_subtotal ?? 0,
                currency_code,
              })}
            </span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="flex gap-x-1 items-center ">Taxes</span>
          <span data-testid="cart-taxes" data-value={tax_total || 0}>
            {convertToLocale({ amount: tax_total ?? 0, currency_code })}
          </span>
        </div>
        {deposit > 0 && (
          <div className="flex items-center justify-between">
            <span>Deposit already paid</span>
            <span className="text-ui-fg-interactive" data-testid="cart-request-deposit" data-value={deposit}>
              - {convertToLocale({ amount: deposit, currency_code })}
            </span>
          </div>
        )}
        {storeCredit > 0 && (
          <div className="flex items-center justify-between">
            <span>Store credit</span>
            <span
              className="text-ui-fg-interactive"
              data-testid="cart-store-credit"
              data-value={storeCredit}
            >
              - {convertToLocale({ amount: storeCredit, currency_code })}
            </span>
          </div>
        )}
      </div>
      <div className="h-px w-full border-b border-gray-200 my-4" />
      <div className="flex items-center justify-between text-ui-fg-base mb-2 txt-medium ">
        <span>{credit > 0 ? afterCreditLabel : "Total"}</span>
        <span
          className="txt-xlarge-plus"
          data-testid="cart-total"
          data-value={total || 0}
        >
          {convertToLocale({ amount: total ?? 0, currency_code })}
        </span>
      </div>
      <div className="h-px w-full border-b border-gray-200 mt-4" />
    </div>
  )
}

export default CartTotals
