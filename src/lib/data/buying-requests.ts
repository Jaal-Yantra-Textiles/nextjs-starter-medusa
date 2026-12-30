"use server"

import type { AskBasis, PriceAsk } from "@lib/data/price-ask"
import { jytFetch } from "@lib/util/jyt-main"

/**
 * Buying requests to this shop (#2984): what the shop allows, sending one, and
 * its status. Always on JYT's main server, also for a shop on its own server.
 */
export type RequestDeposit = {
  amount: number
  currency_code: string
  refund_days: number
  /** How `amount` was reached. */
  basis: "percent" | "minimum" | "maximum" | "no_price"
  percent: number
  min_amount: number
  max_amount: number
}

export type RequestSettings = {
  enabled: boolean
  shop_name?: string | null
  /** Null = the deposit cannot be paid from this country, so nothing can be sent. */
  deposit: RequestDeposit | null
  /**
   * May this shop's pages ask for a private price? Only when JYT says so: a
   * shop that runs scripts of its own could read what is typed.
   */
  price_box?: boolean
  /** Where to write to JYT instead. */
  price_contact?: string | null
}

export type BuyingRequestView = {
  id: string
  title: string
  message: string | null
  name: string | null
  email: string | null
  status: "awaiting_deposit" | "replaced" | "sent"
  lines: {
    title: string
    variant_title: string | null
    options: { label: string; value: string }[]
    thumbnail: string | null
    quantity: number
    note: string | null
  }[]
  files: { url: string; name: string; type: string }[]
  deposit: {
    amount: number
    currency_code: string
    status: string
    refund_due_at: string | null
    /** A quote is on offer: the date follows it. */
    quoted?: boolean
  }
  /** The price they had in mind. JYT only; this page is behind the buyer's own token. */
  price_ask?: PriceAsk | null
  pay_url: string | null
}

export type SendBuyingRequest = {
  lines: { variant_id: string; quantity: number; note: string | null; color: string | null; choices: Record<string, string> | null }[]
  message: string | null
  name: string
  email: string
  phone: string
  company: string | null
  tax_id: string | null
  address: {
    address_1: string
    address_2: string | null
    city: string
    province: string | null
    postal_code: string | null
    country_code: string
  }
  country_code: string
  wants_jyt_help: boolean
  replaces: string | null
  /** What the page showed. Another amount is never charged: the answer is then the new one. */
  shown_deposit: number
  price_in_mind: { amount: number; basis: AskBasis; note: string | null } | null
}

type SentRequest =
  | { request: BuyingRequestView; token: string; error: null; changed?: undefined }
  | { request: null; token: null; error: string; changed?: undefined }
  /** Prices moved while the page was open. Nothing is saved; the buyer looks again. */
  | { request: null; token: null; error: null; changed: RequestDeposit | null }

/** A shop that cannot be asked takes no requests: a product page never fails over this. */
export const getRequestSettings = async (country?: string, fresh = false): Promise<RequestSettings> => {
  try {
    return await jytFetch<RequestSettings>("/store/b2b/buying-requests/settings", {
      query: country ? { country } : undefined,
      ...(fresh ? { cache: "no-store" as const } : { next: { revalidate: 300 }, cache: "force-cache" as const }),
    })
  } catch {
    return { enabled: false, deposit: null }
  }
}

/** The deposit for this list, worked out by JYT from its own prices. Saves nothing. */
export const getRequestDeposit = async (
  lines: SendBuyingRequest["lines"],
  country_code: string
): Promise<{ ok: true; deposit: RequestDeposit | null } | { ok: false }> => {
  try {
    const { deposit } = await jytFetch<{ deposit: RequestDeposit | null }>("/store/b2b/buying-requests/deposit", {
      method: "POST",
      body: { lines, country_code },
      cache: "no-store",
    })
    return { ok: true, deposit }
  } catch {
    return { ok: false }
  }
}

export const sendBuyingRequest = async (
  body: SendBuyingRequest
): Promise<SentRequest> => {
  try {
    const res = await jytFetch<{ request: BuyingRequestView; token: string }>("/store/b2b/buying-requests", {
      method: "POST",
      body,
      cache: "no-store",
    })
    return { ...res, error: null }
  } catch (e: any) {
    if (e?.status === 409) {
      const now = await getRequestDeposit(body.lines, body.country_code)
      if (now.ok) return { request: null, token: null, error: null, changed: now.deposit }
    }
    return { request: null, token: null, error: e?.message || "Could not send your request. Please try again." }
  }
}

export const getBuyingRequest = async (token: string): Promise<BuyingRequestView | null> => {
  try {
    const { request } = await jytFetch<{ request: BuyingRequestView }>(
      `/store/b2b/buying-requests/${encodeURIComponent(token)}`,
      { cache: "no-store" }
    )
    return request
  } catch {
    return null
  }
}
