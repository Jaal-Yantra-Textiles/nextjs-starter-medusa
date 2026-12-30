/**
 * A cart that came from an accepted quote. Its pieces, prices and delivery are
 * the quote's: the server refuses any change, so the page offers none.
 */
export const isQuoteCart = (cart?: { metadata?: Record<string, unknown> | null } | null): boolean => !!cart?.metadata?.quote_id

/** Delivery on carts and orders from before the server named it "Delivery" carries the quote's long id. */
export const deliveryName = (name?: string | null): string =>
  !name || name.startsWith("Quoted freight") ? "Delivery" : name

export const DELIVERY_INCLUDED = "Delivery included"
