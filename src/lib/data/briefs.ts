"use server"

import { isRefusal, type SaveResult } from "@lib/util/brief-save"
import { jytFetch } from "@lib/util/jyt-main"

/**
 * A quote brief (#2608): options, the workshops per step, live ESTIMATES and
 * the buyer's questions. Every figure is an estimate; the backend decides
 * which steps are estimated, "we'll confirm" (ask) or "exploring partners".
 */
export type BriefChoiceEstimate = {
  low: number
  high: number
  currency_code: string
  unit: string
  qty_per_piece: number
  setup_fee: number | null
  lead_days: number | null
  rate_confirmed: boolean
  stale: boolean
}

/** Public profile facts (#2444); empty unless the workshop made its profile public. */
export type BriefWorkshop = {
  id: string
  name: string
  handle: string | null
  /** Their page on our main storefront. */
  profile_url: string | null
  /** Their own shop, when they have one. */
  store_url: string | null
  /** Town and state of their workshop, when we know it. */
  place?: string | null
  tagline?: string | null
  about?: string | null
  cover_image?: string | null
  logo?: string | null
  team_size?: number | null
  roles: { role: string; count: number }[]
  pieces_made?: number
  making_since?: string | null
  photos: string[]
}

export type BriefChoice = {
  id: string
  partner: BriefWorkshop
  note: string | null
  estimate: BriefChoiceEstimate | null
  samples: { id: string; title: string; material: string | null; photos: string[] }[]
}

export type BriefFibre = {
  material_id: string
  name: string
  composition: string | null
  per_kg: number | null
  currency_code: string | null
  grams: number
  cost: number | null
  as_of: string | null
  source: string | null
}

export type BriefStep = {
  id: string
  label: string
  kind: "fabric" | "process"
  technique: string | null
  technique_label: string | null
  qty_per_piece: number | null
  lead_days: number | null
  note: string | null
  selected_choice_id: string | null
  /** An extra the buyer can add or leave out (colour, a certificate). Missing = a normal step. */
  optional?: boolean
  /** She added this extra; only then does it count in the estimate. */
  included?: boolean
  /** Charged once for the whole order, not per piece (one dye lot per colour). */
  per_order?: boolean
  /** The part of the order this step belongs to; null = the whole order. */
  part_id?: string | null
  /** The fibre inside this step's price (pashmina yarn): a share of it, never added to it. */
  fibre?: BriefFibre | null
  /** The hand work inside this step's price (days × day rate, one piece): a share, never added. */
  work?: { label: string; days: number; per_day: number; cost: number; currency_code: string } | null
  state: "estimated" | "ask" | "exploring"
  choices: BriefChoice[]
}

export type BriefOptionEstimate = {
  currency_code: string
  per_piece_low: number
  per_piece_high: number
  setup_total: number
  /** Extras charged once for the order (her colour), already inside total_low/high. */
  once_low?: number
  once_high?: number
  once_steps?: string[]
  total_low: number | null
  total_high: number | null
  quantity: number | null
  pending_steps: string[]
  complete: boolean
  has_unconfirmed: boolean
  skipped_currency: string[]
}

export type BriefOptionStory = {
  /** Written by us for this style; may be null. */
  headline: string | null
  /** One factual line per craft step, and who makes it. */
  points: { label: string; text: string; by: string[] | null }[]
}

/** One kind of piece in an order made of several (12 stoles, and 4 in another size). */
export type BriefPart = {
  id: string
  title: string
  quantity: number
  /** She may change the quantity, down to this. Null = fixed. */
  min_quantity: number | null
  size: string | null
}

export type BriefOrderLine = {
  step_id: string
  label: string
  charge: "piece" | "once"
  quantity: number
  /** pending = "we'll confirm", never zero. */
  state: "priced" | "included" | "pending" | "left_out"
  unit_low: number | null
  unit_high: number | null
  setup: number
  total_low: number | null
  total_high: number | null
  /** What each maker costs over the cheapest one, for one piece. */
  choices: { choice_id: string; extra: number | null }[]
}

export type BriefOrder = {
  currency_code: string
  quantity: number
  parts: { part_id: string; quantity: number; lines: BriefOrderLine[]; total_low: number; total_high: number; complete: boolean }[]
  /** What belongs to no part. */
  lines: BriefOrderLine[]
  subtotal_low: number
  subtotal_high: number
  gst_rate: number | null
  gst_low: number | null
  gst_high: number | null
  total_low: number
  total_high: number
  /** False = a price is still to confirm, so the totals are "so far". */
  complete: boolean
  pending: string[]
}

export type BriefOption = {
  id: string
  title: string
  description: string | null
  buyer_selected: boolean
  steps: BriefStep[]
  estimate: BriefOptionEstimate
  story: BriefOptionStory
  timeline: BriefTimeline
  /** Only on a style made of parts. */
  parts?: BriefPart[]
  order?: BriefOrder
}

export type BriefTimeline = {
  sample_days: number | null
  production_low: number | null
  production_high: number | null
  unknown_steps: string[]
  ready_low: string | null
  ready_high: string | null
  deadline: string | null
  verdict: "on_track" | "tight" | "too_soon" | "unknown" | null
}

export type BriefFile = { url: string; name: string; type: string; size: number; uploaded_at: string }

export type BriefFx = {
  base_currency: string
  display_currency: string
  rate: number | null
  converted: boolean
  reason: string | null
}

export type BriefQuestion = {
  id: string
  key: string
  label: string
  help: string | null
  kind: "text" | "long_text" | "number" | "choice" | "multi_choice" | "colours" | "date" | "boolean" | "link" | "file"
  options: string[] | null
  /** choice / multi_choice: a note per pick, and an "Other" of her own. */
  allow_custom?: boolean
  required: boolean
  /** Only these styles ask it; null = every style (#2608: a ready style asks only quantity). */
  option_ids?: string[] | null
  /** Asked for one part of the order; null = for all of it. */
  part_id?: string | null
  /** colours: only the listed ones. */
  only_listed?: boolean
  /** colours: the pieces must add up to the part's quantity. */
  must_add_up?: boolean
  /** The saved colours against the part's quantity. */
  pieces?: { given: number; needed: number; ok: boolean } | null
  answer: unknown
}

export type BriefUpdate = {
  id: string
  kind: "note" | "sample" | "price"
  message: string
  media_urls: string[]
  created_at: string
}

export type BriefView = {
  id: string
  title: string
  intro: string | null
  status: "draft" | "open" | "submitted" | "sampling" | "quoted" | "closed"
  lead: { id: string; name: string | null }
  recipient_name: string | null
  recipient_company: string | null
  destination_country_code: string
  currency_code: string
  fx: BriefFx
  sample_quantity: number | null
  sample_days: number | null
  /** The prices include delivery. Absent on an older backend. */
  delivery_included?: boolean
  submitted_at: string | null
  expires_at: string | null
  estimate_disclaimer: string
  /** Which prices this is. Sent back with the brief. Absent on an older backend. */
  price_version?: string
  options: BriefOption[]
  questions: BriefQuestion[]
  updates: BriefUpdate[]
  link_state: "live" | "expired" | "closed"
  editable: boolean
}

/** `country` is the page's /<country>/ segment: it picks the estimate currency. */
export const retrieveBrief = async (token: string, country: string): Promise<BriefView | null> => {
  try {
    const { brief } = await jytFetch<{ brief: BriefView }>(
      `/store/b2b/briefs/${encodeURIComponent(token)}`,
      { method: "GET", query: { country }, cache: "no-store" }
    )
    return brief ?? null
  } catch (e: any) {
    // The token length only — never the token, which is the credential.
    console.error(
      `[briefs] retrieveBrief failed: token_len=${token?.length ?? 0} status=${e?.status ?? "n/a"} message=${e?.message ?? String(e)}`
    )
    return null
  }
}

export type SaveBriefInput = {
  answers?: Record<string, unknown>
  selected_option_ids?: string[]
  step_choices?: Record<string, string | null>
  /** step id → true to add an optional extra, false to leave it out. */
  step_included?: Record<string, boolean>
  /** part id → pieces, where she may change it. */
  part_quantities?: Record<string, number>
  submit?: boolean
  /** With `submit`: the `price_version` that was on the screen when the button was pressed. */
  price_version?: string
}

export const saveBrief = async (
  token: string,
  country: string,
  input: SaveBriefInput
): Promise<SaveResult<BriefView>> => {
  try {
    const { brief } = await jytFetch<{ brief: BriefView }>(
      `/store/b2b/briefs/${encodeURIComponent(token)}`,
      { method: "POST", body: input, query: { country }, cache: "no-store" }
    )
    return { brief, error: null, refused: false }
  } catch (e: any) {
    const refused = isRefusal(e?.status)
    return { brief: null, error: (refused && e?.message) || "Could not save. Please try again.", refused }
  }
}
