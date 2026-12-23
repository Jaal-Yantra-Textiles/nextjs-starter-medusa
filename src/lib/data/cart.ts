"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import {
  designOrderRegionLockMessage,
  isDesignOrderCart,
} from "@lib/util/design-order-cart"
import { HttpTypes } from "@medusajs/types"
import { updateTag } from "next/cache"
import { redirect } from "next/navigation"
import {
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  removeCartId,
  setCartId,
} from "./cookies"
import { getRegion } from "./regions"
import { getLocale } from "@lib/data/locale-actions"
import type { QuoteCartTerms } from "types/quote-terms"

/**
 * Retrieves a cart by its ID. If no ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to retrieve.
 * @returns The cart object if found, or null if not found.
 */
export async function retrieveCart(cartId?: string, fields?: string) {
  const id = cartId || (await getCartId())
  fields ??=
    "*items, *region, *items.product, *items.variant, *items.thumbnail, *items.metadata, +items.total, *promotions, +shipping_methods.name, +payment_collection.amount"

  if (!id) {
    return null
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const next = {
    ...(await getCacheOptions("carts")),
  }

  return await sdk.client
    .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${id}`, {
      method: "GET",
      query: {
        // `+`, not a plain field: a plain name would replace the defaults.
        fields: `${fields},+completed_at`,
      },
      headers,
      next,
      cache: "force-cache",
    })
    /**
     * 🔴 A completed cart is an ORDER now, not a cart — report "no cart".
     *
     * The store API still returns a cart after checkout, and the cookie can
     * outlive it: the abandoned-cart link (`/checkout/cart/[cartId]`) writes the
     * cookie for 7 days, and a cart the ADMIN completes never runs this
     * browser's `placeOrder` → `removeCartId()`. On the main store (order #149,
     * 2026-10-28) the buyer came back to the paid item still in the bag, and
     * every remove 500'd with "Cart … is already completed".
     *
     * Null shows an empty bag; the next add-to-cart creates a new cart and
     * overwrites the stale cookie (`getOrSetCart`). Same fix as the main
     * storefront's fork (apps/storefront, v2 #2489).
     */
    .then(({ cart }: { cart: HttpTypes.StoreCart }) =>
      cart?.completed_at ? null : cart
    )
    .catch(() => null)
}

/**
 * Is this cart bound to a quote, and therefore NOT free to be re-regioned?
 *
 * 🔴 #1787. A browsing cart should follow the URL prefix — that is what the
 * locale switcher is for. A quote cart must not: `acceptQuoteWorkflow` mints it
 * against frozen prices, a fixed currency and a freight option rated in one
 * specific lane, and stamps `metadata.quote_id` on it. Moving that cart to the
 * region of whatever prefix the buyer happens to be under is not a locale
 * preference, it is a silent re-pricing of an agreement they already accepted.
 *
 * A live example: an AUD quote opened under `/in/` was dragged into the
 * India/INR region, which offered PayU instead of Stripe and scoped the
 * checkout's country select to `in` — a required select with no option matching
 * her `au` address, so the form refused to submit with nothing in any log.
 *
 * Not exported: this file is `"use server"`, where every export must be an
 * async server action.
 */
const isQuoteBoundCart = (cart?: { metadata?: Record<string, unknown> | null } | null) =>
  Boolean(cart?.metadata?.quote_id)

/**
 * Carts that must stay in the region they were made in: quote carts (above)
 * and design orders (v2 #2646 — a region change deletes every custom-priced
 * line, which on a design order is every line).
 */
const isRegionLockedCart = (
  cart?: { metadata?: Record<string, unknown> | null } | null
) => isQuoteBoundCart(cart) || isDesignOrderCart(cart)

/**
 * The quote terms behind a cart, or null (#1787).
 *
 * 🔴 Never computes a deposit here. The backend derives it with the same
 * function that creates the payment collection, so what the page promises and
 * what the gateway charges cannot drift apart.
 *
 * Swallows failures on purpose: this decorates a cart page, and a cart must
 * still render — at its plain total, which is always correct — if the lookup
 * fails.
 */
export async function retrieveQuoteTerms(
  cartId?: string
): Promise<QuoteCartTerms | null> {
  const id = cartId || (await getCartId())

  if (!id) {
    return null
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const next = {
    ...(await getCacheOptions("carts")),
  }

  return sdk.client
    .fetch<{ quote_terms: QuoteCartTerms }>(`/store/carts/${id}/quote-terms`, {
      method: "GET",
      headers,
      // Tagged with the cart, so paying the deposit revalidates it. NOT
      // force-cached: `deposit_status` flips from `pending` to `paid` and a
      // stale copy would keep asking a buyer for money she has already sent.
      next,
    })
    .then(({ quote_terms }) => quote_terms ?? null)
    .catch(() => null)
}

export async function getOrSetCart(countryCode: string) {
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  // `metadata` is fetched for the region-lock guard below — without it the
  // markers read `undefined` on every cart and the guard is dead code.
  let cart = await retrieveCart(undefined, "id,region_id,metadata")

  const headers = {
    ...(await getAuthHeaders()),
  }

  if (!cart) {
    const locale = await getLocale()
    const cartResp = await sdk.store.cart.create(
      { region_id: region.id, locale: locale || undefined },
      {},
      headers
    )
    cart = cartResp.cart

    await setCartId(cart.id)

    const cartCacheTag = await getCacheTag("carts")
    updateTag(cartCacheTag)
  }

  if (cart && cart?.region_id !== region.id && !isRegionLockedCart(cart)) {
    await sdk.store.cart.update(cart.id, { region_id: region.id }, {}, headers)
    const cartCacheTag = await getCacheTag("carts")
    updateTag(cartCacheTag)
  }

  return cart
}

export async function updateCart(data: HttpTypes.StoreUpdateCart) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found, please create one before updating")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, data, {}, headers)
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      const cartCacheTag = await getCacheTag("carts")
      updateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      updateTag(fulfillmentCacheTag)

      return cart
    })
    .catch(medusaError)
}

export async function addToCart({
  variantId,
  quantity,
  countryCode,
}: {
  variantId: string
  quantity: number
  countryCode: string
}) {
  if (!variantId) {
    throw new Error("Missing variant ID when adding to cart")
  }

  const cart = await getOrSetCart(countryCode)

  if (!cart) {
    throw new Error("Error retrieving or creating cart")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart
    .createLineItem(
      cart.id,
      {
        variant_id: variantId,
        quantity,
      },
      {},
      headers
    )
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      updateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      updateTag(fulfillmentCacheTag)
    })
    .catch(medusaError)
}

export async function updateLineItem({
  lineId,
  quantity,
}: {
  lineId: string
  quantity: number
}) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when updating line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when updating line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart
    .updateLineItem(cartId, lineId, { quantity }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      updateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      updateTag(fulfillmentCacheTag)
    })
    .catch(medusaError)
}

export async function deleteLineItem(lineId: string) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when deleting line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when deleting line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart
    .deleteLineItem(cartId, lineId, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      updateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      updateTag(fulfillmentCacheTag)
    })
    .catch(medusaError)
}

export async function setShippingMethod({
  cartId,
  shippingMethodId,
}: {
  cartId: string
  shippingMethodId: string
}) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .addShippingMethod(cartId, { option_id: shippingMethodId }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      updateTag(cartCacheTag)
    })
    .catch(medusaError)
}

export async function initiatePaymentSession(
  cart: HttpTypes.StoreCart,
  data: HttpTypes.StoreInitializePaymentSession
) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.payment
    .initiatePaymentSession(cart, data, {}, headers)
    .then(async (resp) => {
      const cartCacheTag = await getCacheTag("carts")
      updateTag(cartCacheTag)
      return resp
    })
    .catch(medusaError)
}

export async function applyPromotions(codes: string[]) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, { promo_codes: codes }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      updateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      updateTag(fulfillmentCacheTag)
    })
    .catch(medusaError)
}

export async function applyGiftCard(code: string) {
  //   const cartId = getCartId()
  //   if (!cartId) return "No cartId cookie found"
  //   try {
  //     await updateCart(cartId, { gift_cards: [{ code }] }).then(() => {
  //       updateTag("cart")
  //     })
  //   } catch (error: any) {
  //     throw error
  //   }
}

export async function removeDiscount(code: string) {
  // const cartId = getCartId()
  // if (!cartId) return "No cartId cookie found"
  // try {
  //   await deleteDiscount(cartId, code)
  //   updateTag("cart")
  // } catch (error: any) {
  //   throw error
  // }
}

export async function removeGiftCard(
  codeToRemove: string,
  giftCards: any[]
  // giftCards: GiftCard[]
) {
  //   const cartId = getCartId()
  //   if (!cartId) return "No cartId cookie found"
  //   try {
  //     await updateCart(cartId, {
  //       gift_cards: [...giftCards]
  //         .filter((gc) => gc.code !== codeToRemove)
  //         .map((gc) => ({ code: gc.code })),
  //     }).then(() => {
  //       updateTag("cart")
  //     })
  //   } catch (error: any) {
  //     throw error
  //   }
}

export async function submitPromotionForm(
  currentState: unknown,
  formData: FormData
) {
  const code = formData.get("code") as string
  try {
    await applyPromotions([code])
  } catch (e: any) {
    return e.message
  }
}

// TODO: Pass a POJO instead of a form entity here
export async function setAddresses(currentState: unknown, formData: FormData) {
  try {
    if (!formData) {
      throw new Error("No form data found when setting addresses")
    }
    const cartId = getCartId()
    if (!cartId) {
      throw new Error("No existing cart found when setting addresses")
    }

    const data = {
      shipping_address: {
        first_name: formData.get("shipping_address.first_name"),
        last_name: formData.get("shipping_address.last_name"),
        address_1: formData.get("shipping_address.address_1"),
        address_2: "",
        company: formData.get("shipping_address.company"),
        postal_code: formData.get("shipping_address.postal_code"),
        city: formData.get("shipping_address.city"),
        country_code: formData.get("shipping_address.country_code"),
        province: formData.get("shipping_address.province"),
        phone: formData.get("shipping_address.phone"),
      },
      email: formData.get("email"),
    } as any

    const sameAsBilling = formData.get("same_as_billing")
    if (sameAsBilling === "on") data.billing_address = data.shipping_address

    if (sameAsBilling !== "on")
      data.billing_address = {
        first_name: formData.get("billing_address.first_name"),
        last_name: formData.get("billing_address.last_name"),
        address_1: formData.get("billing_address.address_1"),
        address_2: "",
        company: formData.get("billing_address.company"),
        postal_code: formData.get("billing_address.postal_code"),
        city: formData.get("billing_address.city"),
        country_code: formData.get("billing_address.country_code"),
        province: formData.get("billing_address.province"),
        phone: formData.get("billing_address.phone"),
      }
    await updateCart(data)
  } catch (e: any) {
    return e.message
  }

  redirect(
    `/${formData.get("shipping_address.country_code")}/checkout?step=delivery`
  )
}

type AddressPayload = Partial<{
  first_name: string
  last_name: string
  address_1: string
  address_2: string
  company: string
  postal_code: string
  city: string
  country_code: string
  province: string
  phone: string
}>

export type SetCheckoutAddressesInput = {
  shipping_address?: AddressPayload
  email?: string
  same_as_billing?: boolean
}

const ADDRESS_FIELDS = [
  "first_name",
  "last_name",
  "address_1",
  "address_2",
  "company",
  "postal_code",
  "city",
  "country_code",
  "province",
  "phone",
] as const

const mergeAddress = (
  current: AddressPayload,
  patch: AddressPayload = {}
): AddressPayload =>
  ADDRESS_FIELDS.reduce<AddressPayload>((address, field) => {
    const value = patch[field] ?? current[field]
    if (value != null) {
      address[field] = value
    }
    return address
  }, {})

const isSameAddress = (a: AddressPayload, b: AddressPayload) =>
  Boolean(a.address_1) &&
  a.address_1 === b.address_1 &&
  a.postal_code === b.postal_code &&
  a.city === b.city &&
  a.country_code === b.country_code

/**
 * Merge-and-save shipping/billing addresses without the redirect of the legacy
 * `setAddresses` form action. Returns an error message on failure, or
 * `undefined` on success. Used by the single-page checkout sheets.
 */
export async function setCheckoutAddresses(input: SetCheckoutAddressesInput) {
  try {
    const cartId = await getCartId()
    if (!cartId) {
      throw new Error("No existing cart found when setting addresses")
    }

    const cart = await retrieveCart(cartId, "*shipping_address, *billing_address")
    const currentShipping = (cart?.shipping_address ?? {}) as AddressPayload
    const currentBilling = (cart?.billing_address ?? {}) as AddressPayload

    const shippingAddress = mergeAddress(currentShipping, input.shipping_address)

    const data: HttpTypes.StoreUpdateCart = { shipping_address: shippingAddress }

    if (input.email?.trim()) {
      data.email = input.email
    }

    if (input.same_as_billing || isSameAddress(currentShipping, currentBilling)) {
      data.billing_address = shippingAddress
    }

    await updateCart(data)
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}

/**
 * Places an order for a cart. If no cart ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to place an order for.
 * @returns The cart object if the order was successful, or null if not.
 */
export async function placeOrder(cartId?: string) {
  const id = cartId || (await getCartId())

  if (!id) {
    throw new Error("No existing cart found when placing an order")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const cartRes = await sdk.store.cart
    .complete(id, {}, headers)
    .then(async (cartRes) => {
      const cartCacheTag = await getCacheTag("carts")
      updateTag(cartCacheTag)
      return cartRes
    })
    .catch(medusaError)

  if (cartRes?.type === "order") {
    const countryCode =
      cartRes.order.shipping_address?.country_code?.toLowerCase()

    const orderCacheTag = await getCacheTag("orders")
    updateTag(orderCacheTag)

    removeCartId()
    redirect(`/${countryCode}/order/${cartRes?.order.id}/confirmed`)
  }

  return cartRes.cart
}

/**
 * Place the order, and say why not when the backend refuses.
 *
 * `placeOrder` throws on a refusal, and an error thrown by a server action
 * reaches the browser with its message removed in production. The message is
 * the point here: the backend refuses, in plain words, an order whose store
 * credit expired, was cancelled, belongs to someone else, or is above what
 * this store allows ("... Take the store credit off your order and try
 * again."). So the refusal is RETURNED.
 *
 * A placed order redirects to its confirmation page and never returns.
 * `{ ok: true }` means the cart is still a cart and no reason was given, which
 * is what `placeOrder` returning quietly meant before.
 */
export async function placeOrderOrExplain(
  cartId?: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await placeOrder(cartId)
  } catch (err: any) {
    // The redirect to the confirmation page is thrown, too. Let it through.
    if (typeof err?.digest === "string" && err.digest.startsWith("NEXT_REDIRECT")) {
      throw err
    }
    const message = typeof err?.message === "string" ? err.message.trim() : ""
    return {
      ok: false,
      error: message || "We could not place your order. Please try again.",
    }
  }
  return { ok: true }
}

/**
 * Updates the countrycode param and revalidates the regions cache
 * @param regionId
 * @param countryCode
 *
 * Returns `{ error }` and does NOT redirect when the cart is a design order
 * and the country belongs to another region (v2 #2646): the buyer stays on the
 * country they are on and is shown the message.
 */
export async function updateRegion(
  countryCode: string,
  currentPath: string
): Promise<{ error: string } | void> {
  const cartId = await getCartId()
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  if (cartId) {
    // #1787 — the locale switcher moves the STOREFRONT, and normally the cart
    // with it. It must not move a quote cart: the prices, currency and freight
    // on that cart were agreed, not browsed. The buyer still gets the locale
    // they asked for; the quote they accepted simply does not follow them into
    // it. See `isQuoteBoundCart`.
    const cart = await retrieveCart(cartId, "id,region_id,currency_code,metadata")

    // v2 #2646 — unlike a quote cart, a design order does not let the
    // storefront move either: it is priced in one currency, and another
    // country's checkout around it would offer delivery we have not priced.
    // Refuse and say why; the backend refuses the region change as well.
    if (cart && cart.region_id !== region.id && isDesignOrderCart(cart)) {
      return { error: designOrderRegionLockMessage(cart.currency_code) }
    }

    if (!isQuoteBoundCart(cart)) {
      await updateCart({ region_id: region.id })
      const cartCacheTag = await getCacheTag("carts")
      updateTag(cartCacheTag)
    }
  }

  const regionCacheTag = await getCacheTag("regions")
  updateTag(regionCacheTag)

  const productsCacheTag = await getCacheTag("products")
  updateTag(productsCacheTag)

  redirect(`/${countryCode}${currentPath}`)
}

export async function listCartOptions() {
  const cartId = await getCartId()
  const headers = {
    ...(await getAuthHeaders()),
  }
  const next = {
    ...(await getCacheOptions("shippingOptions")),
  }

  return await sdk.client.fetch<{
    shipping_options: HttpTypes.StoreCartShippingOption[]
  }>("/store/shipping-options", {
    query: { cart_id: cartId },
    next,
    headers,
    cache: "force-cache",
  })
}

export type CheckoutAddressInput = {
  first_name: string
  last_name: string
  phone: string
  address_1?: string
  city?: string
  postal_code?: string
  province?: string
  company?: string
  country_code: string
}

export type SaveCheckoutDetailsInput = {
  email: string
  shipping_address: CheckoutAddressInput
  /** `null` = same as shipping. */
  billing_address: CheckoutAddressInput | null
  /** Region the chosen country belongs to; changed first when it differs. */
  region_id?: string
}

/**
 * Single-page checkout (#2636 follow-up): everything the buyer typed goes to
 * the cart in ONE address write, instead of one modal per field group.
 *
 * A region change is sent on its own first: Medusa replaces the shipping
 * address with just the country when the region changes in the same update
 * (core-flows update-cart), which would drop the address the buyer typed.
 * No redirect here; the caller moves the URL to the new country.
 */
export async function saveCheckoutDetails(
  input: SaveCheckoutDetailsInput
): Promise<
  | { ok: true; total: number; currency_code: string; region_changed: boolean }
  | { ok: false; error: string }
> {
  try {
    const cartId = await getCartId()
    if (!cartId) throw new Error("No cart found")
    const current = await retrieveCart(cartId, "id,region_id,metadata,total,currency_code")
    if (!current) throw new Error("No cart found")

    const regionChanged =
      !!input.region_id && input.region_id !== current.region_id
    // v2 #2646: a region change deletes every line of a design order.
    if (regionChanged && isDesignOrderCart(current)) {
      return {
        ok: false,
        error: designOrderRegionLockMessage(current.currency_code),
      }
    }
    if (regionChanged) {
      const moved = await updateCart({ region_id: input.region_id })
      // A 200 that kept the old region (an item with no price there).
      if (moved?.region_id !== input.region_id) {
        return {
          ok: false,
          error:
            "Some items in your bag can't be sent to that country. Choose another country, or remove them.",
        }
      }
    }

    const shipping = clean(input.shipping_address)
    const billing = input.billing_address
      ? clean({ ...input.billing_address, country_code: shipping.country_code })
      : shipping

    const cart = await updateCart({
      email: input.email.trim(),
      shipping_address: shipping,
      billing_address: billing,
      metadata: {
        ...((current.metadata as Record<string, unknown>) ?? {}),
        contact_first_name: shipping.first_name,
        contact_last_name: shipping.last_name,
        contact_phone: shipping.phone,
        has_different_recipient: false,
        // Which checkout placed this order, to compare the two (A/B split).
        checkout_variant: "single",
      },
    })

    return {
      ok: true,
      total: cart.total,
      currency_code: cart.currency_code,
      region_changed: regionChanged,
    }
  } catch (e: any) {
    return { ok: false, error: e?.message ?? "Could not save your details" }
  }
}

function clean(a: CheckoutAddressInput) {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(a)) {
    const t = typeof v === "string" ? v.trim() : v
    if (t) out[k] = t as string
  }
  return out as unknown as CheckoutAddressInput
}
