import React from "react"
import { CreditCard } from "@medusajs/icons"
import type { HttpTypes } from "@medusajs/types"

import Ideal from "@modules/common/icons/ideal"
import Bancontact from "@modules/common/icons/bancontact"
import PayPal from "@modules/common/icons/paypal"

export const STORE_NAME =
  process.env.NEXT_PUBLIC_STORE_NAME || "Store"

/* Map of payment provider_id to their title and icon. Add in any payment providers you want to use. */
export const paymentInfoMap: Record<
  string,
  { title: string; icon: React.JSX.Element }
> = {
  // Named for what the shopper does, not for who processes it. "Stripe" told
  // a buyer nothing about how they were paying, and sat above a card field.
  pp_stripe_stripe: {
    title: "Card & more",
    icon: <CreditCard />,
  },
  // Single buyer-facing "Stripe" — Connect (merchant-direct) + platform
  // fallback resolve at runtime; the buyer never sees the split (#985).
  // JYT's Australian Stripe account (pp_stripe_stripe-au).
  "pp_stripe_stripe-au": {
    title: "Card & more",
    icon: <CreditCard />,
  },
  "pp_stripe-connect_stripe-connect": {
    title: "Card & more",
    icon: <CreditCard />,
  },
  "pp_medusa-payments_default": {
    title: "Credit card",
    icon: <CreditCard />,
  },
  "pp_stripe-ideal_stripe": {
    title: "iDeal",
    icon: <Ideal />,
  },
  "pp_stripe-bancontact_stripe": {
    title: "Bancontact",
    icon: <Bancontact />,
  },
  pp_paypal_paypal: {
    title: "PayPal",
    icon: <PayPal />,
  },
  pp_system_default: {
    // Only ever offered on an in-person pickup (see checkout-summary).
    title: "Cash on delivery",
    icon: <CreditCard />,
  },
  "pp_jyt-link-payu_jyt-link-payu": {
    title: "PayU",
    icon: <CreditCard />,
  },
  pp_payu_payu: {
    title: "PayU",
    icon: <CreditCard />,
  },
}

// This checks if it is native stripe, medusa payments, or the Stripe Connect
// provider (the single buyer-facing "Stripe" — #985). It ignores the
// method-specific stripe-based providers (ideal/bancontact), which are handled
// separately.
export const isStripeLike = (providerId?: string) => {
  return (
    providerId?.startsWith("pp_stripe_") ||
    providerId?.startsWith("pp_medusa-") ||
    providerId === "pp_stripe-connect_stripe-connect"
  )
}

export const isPaypal = (providerId?: string) => {
  return providerId?.startsWith("pp_paypal")
}
export const isManual = (providerId?: string) => {
  return providerId?.startsWith("pp_system_default")
}
// PayU in both forms: own/JYT keys (`pp_payu_payu`) and, on a dedicated
// instance, PayU done by JYT over the JYT link (`pp_jyt-link-payu_jyt-link-payu`,
// JYT #343). Matching only `pp_payu` left the link form with no PayU button.
export const isPayU = (providerId?: string) => {
  return !!(
    providerId?.startsWith("pp_payu") ||
    providerId?.startsWith("pp_jyt-link-payu")
  )
}

const paymentSessionDataBuilders: Array<{
  test: (providerId?: string) => boolean | undefined
  isReady?: (cart: HttpTypes.StoreCart) => boolean
  build: (cart: HttpTypes.StoreCart) => Record<string, unknown>
}> = []

export const buildPaymentSessionData = (
  providerId: string | undefined,
  cart: HttpTypes.StoreCart
) => {
  return paymentSessionDataBuilders.find((b) => b.test(providerId))?.build(cart)
}

export const isPaymentSessionReady = (
  providerId: string | undefined,
  cart: HttpTypes.StoreCart
) => {
  const entry = paymentSessionDataBuilders.find((b) => b.test(providerId))
  return entry?.isReady ? entry.isReady(cart) : true
}

// Add currencies that don't need to be divided by 100
export const noDivisionCurrencies = [
  "krw",
  "jpy",
  "vnd",
  "clp",
  "pyg",
  "xaf",
  "xof",
  "bif",
  "djf",
  "gnf",
  "kmf",
  "mga",
  "rwf",
  "xpf",
  "htg",
  "vuv",
  "xag",
  "xdr",
  "xau",
]
