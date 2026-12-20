import { convertToLocale } from "@lib/util/money"

import type { BriefOption, BriefQuestion, BriefStep } from "@lib/data/briefs"

export const money = (amount: number, currency: string) => convertToLocale({ amount, currency_code: currency })

export const range = (low: number, high: number, currency: string) =>
  low === high ? money(low, currency) : `${money(low, currency)} – ${money(high, currency)}`

/** How a step's figure is charged: once for her order, or for each piece. */
export const chargeUnit = (s: BriefStep) => (s.per_order ? "for the order" : "per piece")

/** The extras charged once for her order, as one line, or null. */
export const onceLine = (e: BriefOption["estimate"]): string | null =>
  (e.once_high ?? 0) > 0
    ? `${range(e.once_low ?? 0, e.once_high ?? 0, e.currency_code)} once for the order${e.once_steps?.length ? ` (${e.once_steps.join(", ")})` : ""}`
    : null

/** An optional extra the buyer has not added: shown, but not part of her piece. */
export const isLeftOut = (s: BriefStep) => !!s.optional && !s.included

/**
 * Every photo for a style: each workshop's sample photos, then their public
 * profile photos, in step order, without repeats.
 */
export const optionPhotos = (o: BriefOption): string[] =>
  o.steps
    .flatMap((s) => s.choices.flatMap((c) => [...c.samples.flatMap((x) => x.photos), ...(c.partner.photos ?? [])]))
    .filter((v, i, a) => !!v && a.indexOf(v) === i)

/** The workshops shown for a step: her pick, else everyone offered. */
export const stepMakers = (s: BriefStep) => {
  const picked = s.choices.find((c) => c.id === s.selected_choice_id)
  return picked ? [picked] : s.choices
}

/** The names behind a style's own steps (extras left out). */
export const optionMakers = (o: BriefOption): string[] =>
  o.steps
    .filter((s) => !s.optional)
    .flatMap((s) => stepMakers(s).map((c) => c.partner.name))
    .filter((v, i, a) => a.indexOf(v) === i)

/** A step's per-piece figure as the backend estimated it, or null. */
export const stepRange = (s: BriefStep): { low: number; high: number; currency: string } | null => {
  const est = stepMakers(s)
    .map((c) => c.estimate)
    .filter((e): e is NonNullable<typeof e> => !!e)
  if (!est.length) return null
  return {
    low: Math.min(...est.map((e) => e.low)),
    high: Math.max(...est.map((e) => e.high)),
    currency: est[0].currency_code,
  }
}

/** A step's days: the picked/only workshop's rate, else our estimate on the step. */
export const stepDays = (s: BriefStep): number | null => {
  const days = stepMakers(s)
    .map((c) => c.estimate?.lead_days)
    .filter((d): d is number => d != null)
  return days.length ? Math.max(...days) : s.lead_days
}

/** Does this question belong on the style(s) she picked? No picks = show it. */
export const questionForStyles = (q: BriefQuestion, styleIds: Iterable<string>): boolean => {
  const only = q.option_ids ?? []
  const picked = Array.from(styleIds)
  if (!only.length || !picked.length) return true
  return only.some((id) => picked.includes(id))
}
