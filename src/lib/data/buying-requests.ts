"use server"

import { jytFetch } from "@lib/util/jyt-main"

/**
 * Buying requests to this shop (#2984): what the shop allows, sending one, and
 * its status. Always on JYT's main server, also for a shop on its own server.
 */
export type RequestDeposit = { amount: number; currency_code: string; refund_days: number }

export type RequestSettings = {
  enabled: boolean
  shop_name?: string | null
  /** Null = the deposit cannot be paid from this country, so nothing can be sent. */
  deposit: RequestDeposit | null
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
  deposit: { amount: number; currency_code: string; status: string; refund_due_at: string | null }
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
}

/** A shop that cannot be asked takes no requests: a product page never fails over this. */
export const getRequestSettings = async (country?: string): Promise<RequestSettings> => {
  try {
    return await jytFetch<RequestSettings>("/store/b2b/buying-requests/settings", {
      query: country ? { country } : undefined,
      next: { revalidate: 300 },
      cache: "force-cache",
    })
  } catch {
    return { enabled: false, deposit: null }
  }
}

export const sendBuyingRequest = async (
  body: SendBuyingRequest
): Promise<{ request: BuyingRequestView; token: string; error: null } | { request: null; token: null; error: string }> => {
  try {
    const res = await jytFetch<{ request: BuyingRequestView; token: string }>("/store/b2b/buying-requests", {
      method: "POST",
      body,
      cache: "no-store",
    })
    return { ...res, error: null }
  } catch (e: any) {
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
