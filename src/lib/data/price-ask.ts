"use server"

import { jytFetch } from "@lib/util/jyt-main"

/**
 * The price a buyer would like to pay (#2984). It goes to JYT only: always to
 * JYT's main server, never to a partner's own, which that partner can read.
 *
 * The shop has the quote link too, so the link alone reads nothing back. The
 * browser that asked gets a token of its own for that.
 */
export type AskBasis = "piece" | "total"

export type PriceAsk = {
  amount: number
  basis: AskBasis
  currency_code: string
  note: string | null
  status: "open" | "replaced" | "revised" | "declined"
  reply_note: string | null
  created_at: string
}

export type PriceAskState = {
  can_ask: boolean
  currency_code: string
  ask: PriceAsk | null
  /** This shop runs scripts of its own, so nothing private is typed or shown here: the buyer writes to JYT. */
  write_to?: string
}

const path = (token: string) => `/store/b2b/quotes/${encodeURIComponent(token)}/price-ask`

/** Null = JYT does not know this quote, or cannot be reached: the box is not shown. */
export const getPriceAsk = async (token: string, askToken: string | null): Promise<PriceAskState | null> => {
  try {
    return await jytFetch<PriceAskState>(path(token), {
      cache: "no-store",
      headers: askToken ? { "x-price-ask-token": askToken } : {},
    })
  } catch {
    return null
  }
}

export const sendPriceAsk = async (
  token: string,
  body: { amount: number; basis: AskBasis; note: string | null },
  /** What this browser got last time: with it the new price takes the place of the old one. */
  askToken: string | null
): Promise<{ sent: PriceAskState & { ask_token: string }; error: null } | { sent: null; error: string }> => {
  try {
    const sent = await jytFetch<PriceAskState & { ask_token: string }>(path(token), {
      method: "POST",
      body,
      cache: "no-store",
      headers: askToken ? { "x-price-ask-token": askToken } : {},
    })
    return { sent, error: null }
  } catch (e: any) {
    return { sent: null, error: e?.message || "Could not send your price. Please try again." }
  }
}
