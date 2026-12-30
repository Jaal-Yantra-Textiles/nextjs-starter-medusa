import { retrieveCart, retrieveQuoteTerms } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import { DeliveryCheckProvider } from "@modules/checkout/components/delivery-check"
import PaymentWrapper from "@modules/checkout/components/payment-wrapper"
import { CartUpdateProvider } from "@modules/checkout/context/cart-update-context"
import CheckoutForm from "@modules/checkout/templates/checkout-form"
import CheckoutSummary from "@modules/checkout/templates/checkout-summary"
import { Metadata } from "next"

import { checkoutVariant } from "@lib/util/checkout-variant"
import SinglePageCheckout from "@modules/checkout/single-page/single-page-checkout"

import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
}

export default async function Checkout(props: {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { countryCode } = await props.params
  const variant = await checkoutVariant(await props.searchParams)
  const cart = await retrieveCart()

  if (!cart) {
    return notFound()
  }

  // #1787 — the deposit must be visible here, not first met at Review.
  const [customer, quoteTerms] = await Promise.all([
    retrieveCustomer(),
    retrieveQuoteTerms(cart.id),
  ])

  if (quoteTerms?.replaced) {
    return (
      <div className="content-container py-16" data-testid="quote-replaced">
        <h1 className="h2-docs">You accepted a newer quote</h1>
        <p className="txt-medium text-ui-fg-subtle mt-2 max-w-md">
          This order came from an earlier quote, so it can no longer be paid. Open the newer quote from your email to
          pay for it.
        </p>
      </div>
    )
  }

  if (variant === "single") {
    return (
      <PaymentWrapper cart={cart}>
        <CartUpdateProvider>
          <SinglePageCheckout
            cart={cart}
            customer={customer}
            countryCode={countryCode}
            quoteTerms={quoteTerms}
          />
        </CartUpdateProvider>
      </PaymentWrapper>
    )
  }

  return (
    <PaymentWrapper cart={cart}>
      <CartUpdateProvider>
        <DeliveryCheckProvider>
        <div className="overflow-x-hidden">
          <div className="lg:content-container flex flex-col lg:grid lg:grid-cols-[7fr_5fr] min-h-screen">
            <CheckoutForm
              cart={cart}
              customer={customer}
              countryCode={countryCode}
            />
            <CheckoutSummary cart={cart} quoteTerms={quoteTerms} signedIn={!!customer} customerEmail={customer?.email} />
          </div>
        </div>
        </DeliveryCheckProvider>
      </CartUpdateProvider>
    </PaymentWrapper>
  )
}