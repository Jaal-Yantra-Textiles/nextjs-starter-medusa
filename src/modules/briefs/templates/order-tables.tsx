"use client"

import { Heading, Text } from "@medusajs/ui"

import type { BriefOption, BriefOrder, BriefOrderLine, BriefView } from "@lib/data/briefs"
import { countColours, readColours } from "@lib/util/brief-answers"
import { isAnswered, partHeading } from "@lib/util/brief-order"
import { AnswerValue } from "./answer-fields"
import { money, range } from "./format"

/** What the money columns of an order say (#2608). A price we do not have yet is said in words, never as zero. */

export const TO_CONFIRM = "we'll confirm"

const Row = ({
  label,
  sub,
  value,
  strong,
  testId,
}: {
  label: React.ReactNode
  sub?: React.ReactNode
  value: React.ReactNode
  strong?: boolean
  testId?: string
}) => (
  <div className="flex items-start justify-between gap-4 border-b border-ui-border-base py-2 last:border-b-0" data-testid={testId}>
    <dt className={`min-w-0 break-words ${strong ? "text-base-semi" : "text-base-regular"}`}>
      {label}
      {sub ? <span className="block text-small-regular font-normal text-ui-fg-subtle">{sub}</span> : null}
    </dt>
    <dd className={`shrink-0 max-w-[55%] text-right tabular-nums ${strong ? "text-base-semi" : "text-base-regular"}`}>{value}</dd>
  </div>
)

/** While she has not picked a maker, a line that may be free reads "up to", not "₹0 to". */
const span = (low: number, high: number, currency: string) =>
  low === 0 && high > 0 ? `up to ${money(high, currency)}` : range(low, high, currency)

const lineTotal = (l: BriefOrderLine, currency: string) =>
  l.state === "included" ? "Included" : l.state === "pending" ? TO_CONFIRM : span(l.total_low ?? 0, l.total_high ?? 0, currency)

const lineSum = (l: BriefOrderLine, currency: string): string | null => {
  if (l.state !== "priced") return l.charge === "once" ? "once" : null
  const setup = l.setup ? ` + ${money(l.setup, currency)} to set up` : ""
  if (l.charge === "once") return `once${setup}`
  return `${l.quantity} × ${span(l.unit_low ?? 0, l.unit_high ?? 0, currency)}${setup}`
}

const Lines = ({ lines, currency, notes }: { lines: BriefOrderLine[]; currency: string; notes?: Record<string, string | null> }) => (
  <>
    {lines
      .filter((l) => l.state !== "left_out")
      .map((l) => (
        <Row
          key={l.step_id}
          label={l.label}
          sub={[lineSum(l, currency), notes?.[l.step_id]].filter(Boolean).join(" · ")}
          value={lineTotal(l, currency)}
          testId="order-line"
        />
      ))}
  </>
)

/** A total: "so far" while a price is still to come, and words when there is none at all. */
const totalText = (low: number, high: number, complete: boolean, currency: string) =>
  !complete && high === 0 ? TO_CONFIRM : `${range(low, high, currency)}${complete ? "" : " so far"}`

/** One part's lines and its total. `notes`: a few words per step ("Choose who makes it"). */
export function PartLines({
  option,
  partId,
  heading,
  notes,
  stale,
}: {
  option: BriefOption
  partId: string
  heading: string
  notes?: Record<string, string | null>
  stale?: boolean
}) {
  const order = option.order
  const part = order?.parts.find((p) => p.part_id === partId)
  if (!order || !part) return null
  return (
    <dl className={stale ? "animate-pulse" : undefined} data-testid="part-lines">
      <Lines lines={part.lines} currency={order.currency_code} notes={notes} />
      <Row strong label={heading} value={totalText(part.total_low, part.total_high, part.complete, order.currency_code)} testId="part-total" />
    </dl>
  )
}

/** Every part, what is charged for the whole order, delivery, GST and the total. */
export function OrderTotal({
  brief,
  option,
  headings,
  notes,
  stale,
}: {
  brief: BriefView
  option: BriefOption
  headings: Record<string, string>
  notes?: Record<string, string | null>
  stale?: boolean
}) {
  const order = option.order as BriefOrder
  const cur = order.currency_code
  const gst = order.gst_rate != null
  return (
    <dl className={stale ? "animate-pulse" : undefined} data-testid="order-total">
      {order.parts.map((p) => (
        <Row key={p.part_id} label={headings[p.part_id]} value={totalText(p.total_low, p.total_high, p.complete, cur)} />
      ))}
      <Lines lines={order.lines} currency={cur} notes={notes} />
      {gst && order.subtotal_high > 0 && <Row label="Subtotal" value={range(order.subtotal_low, order.subtotal_high, cur)} />}
      <Row label="Delivery" value={brief.delivery_included ? "Included" : "Not included"} />
      {gst ? (
        <Row
          label={`GST ${order.gst_rate}%`}
          value={order.subtotal_high > 0 ? range(order.gst_low ?? 0, order.gst_high ?? 0, cur) : TO_CONFIRM}
        />
      ) : (
        <Row label="Tax" value="Added when we confirm" />
      )}
      <Row strong label="Total" value={<span className="text-large-semi">{totalText(order.total_low, order.total_high, order.complete, cur)}</span>} testId="order-grand-total" />
    </dl>
  )
}

/** The total in one short line, for the bar that stays in sight. */
export function TotalInBrief({ brief, option, stale }: { brief: BriefView; option: BriefOption; stale?: boolean }) {
  const order = option.order as BriefOrder
  const tax = order.gst_rate != null ? `with ${order.gst_rate}% GST` : "before tax"
  return (
    <div className={`min-w-0 ${stale ? "animate-pulse" : ""}`} aria-live="polite">
      <span className="block text-base-semi tabular-nums small:text-large-semi" data-testid="bar-total">
        {totalText(order.total_low, order.total_high, order.complete, order.currency_code)}
      </span>
      <span className="block text-small-regular text-ui-fg-subtle">
        {[`${order.quantity} pieces`, tax, brief.delivery_included ? "delivery included" : null].filter(Boolean).join(", ")}
      </span>
    </div>
  )
}

export const partHeadings = (option: BriefOption): Record<string, string> =>
  Object.fromEntries((option.parts ?? []).map((p) => [p.id, partHeading(p.title, p.quantity)]))

/** Who makes a step, in a few words. The shop itself is not repeated on every line. */
export const byMaker = (brief: BriefView, name: string, id: string): string | null => (id === brief.lead.id ? null : `by ${name}`)

const makerNotes = (brief: BriefView, option: BriefOption): Record<string, string | null> =>
  Object.fromEntries(
    option.steps.map((s) => {
      const maker = s.choices.find((c) => c.id === s.selected_choice_id) ?? (s.choices.length === 1 ? s.choices[0] : null)
      return [s.id, maker ? byMaker(brief, maker.partner.name, maker.partner.id) : s.choices.length > 1 ? "we'll recommend who makes it" : null]
    })
  )

/** What she sent, read-only: each part with its answers and lines, then the total. */
export function OrderSummary({ brief, option, fxLine }: { brief: BriefView; option: BriefOption; fxLine?: string | null }) {
  const headings = partHeadings(option)
  const notes = makerNotes(brief, option)
  return (
    <div className="flex flex-col gap-6" data-testid="order-summary">
      {(option.parts ?? []).map((p) => {
        const asked = brief.questions.filter((q) => q.part_id === p.id && isAnswered(q.answer))
        // Staff can change a part after she sent it; her colours are kept and may no longer fit.
        const off = asked.filter((q) => q.pieces && !q.pieces.ok)
        return (
          <section key={p.id} className="flex flex-col gap-3">
            <div>
              <Heading level="h3" className="text-large-semi">
                {headings[p.id]}
              </Heading>
              {p.size && <Text className="text-small-regular text-ui-fg-subtle">{p.size}</Text>}
            </div>
            {asked.length > 0 && (
              <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[12rem_1fr]">
                {asked.map((q) => (
                  <div key={q.id} className="contents">
                    <dt className="text-ui-fg-subtle">{q.label}</dt>
                    <dd className="min-w-0 break-words text-ui-fg-base">
                      <AnswerValue q={q} />
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {off.map((q) => (
              <Text key={q.id} role="status" className="rounded-md border border-ui-tag-orange-border bg-ui-tag-orange-bg px-3 py-2 text-small-regular" data-testid="colours-off">
                {q.label}: the colours no longer add up. {countColours(readColours(q.answer), p.quantity).text}.
              </Text>
            ))}
            <PartLines option={option} partId={p.id} heading={`Total for ${headings[p.id]}`} notes={notes} />
          </section>
        )
      })}
      <section className="flex flex-col gap-2">
        <Heading level="h3" className="text-large-semi">
          Total
        </Heading>
        <OrderTotal brief={brief} option={option} headings={headings} notes={notes} />
        <Text className="text-small-regular text-ui-fg-muted">{brief.estimate_disclaimer}</Text>
        {fxLine && <Text className="text-small-regular text-ui-fg-muted">{fxLine}</Text>}
      </section>
    </div>
  )
}
