/**
 * The words under a brief's price: is delivery in it? Staff say so on the
 * brief (`delivery_included`). Off, or an older backend that does not send it,
 * keeps "Freight and taxes not included". The tax rate is not known here, so
 * no number is ever named.
 */
export type PriceNote = {
  /** Under an estimate. */
  short: string
  /** Mid-sentence, before "; making time starts…". */
  clause: string
  /** Under "Is this the final price?". */
  final: string
}

export const priceNote = (brief: { delivery_included?: boolean | null }): PriceNote =>
  brief.delivery_included === true
    ? {
        short: "Delivery is included. Tax is added.",
        clause: "Delivery is included, tax is added",
        final: "Delivery is included. Tax is added when we confirm.",
      }
    : {
        short: "Freight and taxes not included.",
        clause: "Freight and taxes not included",
        final: "Freight and taxes are added when we confirm.",
      }
