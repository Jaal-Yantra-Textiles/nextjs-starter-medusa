"use client"

import { Button, Heading, Switch, Text } from "@medusajs/ui"
import { useRef, useState } from "react"

import type { BriefOption, BriefPart, BriefQuestion, BriefStep, BriefView, SaveBriefInput } from "@lib/data/briefs"
import { answerText, countColours, readColours, readyColours } from "@lib/util/brief-answers"
import { cornersIn, isAnswered, needsMaker, partHeading, sizeIn, type Corner } from "@lib/util/brief-order"
import { money, questionForStyles } from "./format"
import { useLightbox } from "./lightbox"
import { byMaker, OrderTotal, PartLines, TO_CONFIRM, TotalInBrief } from "./order-tables"
import PartColours, { Stepper } from "./part-colours"
import Placement from "./placement"
import { QuestionField } from "./question-field"
import { useBriefAutosave } from "./use-brief-autosave"

const card = "flex min-w-0 flex-col gap-6 rounded-lg border border-ui-border-base bg-ui-bg-base p-4 small:p-6"

/** Typed answers are saved when she leaves the box, so half a link is never sent. */
const TYPED = new Set(["text", "long_text", "number", "link"])

const cornersOffered = (q: BriefQuestion): Corner[] => (q.options ?? []).flatMap(cornersIn).filter((c, i, a) => a.indexOf(c) === i)

/** What she has changed and the backend has not answered yet. */
type Unsaved = { makers: Record<string, string | null>; extras: Record<string, boolean>; pieces: Record<string, number | null> }

const without = <T,>(now: Record<string, T>, sent: Record<string, T> | undefined): Record<string, T> =>
  Object.fromEntries(Object.entries(now).filter(([k, v]) => !(sent && k in sent && sent[k] === v)))

/**
 * An order made of several parts (#2608), on one page: a card for each part
 * with its own size, colours, maker, logo and prices, and a card with the
 * total. On a phone the cards stack.
 */
export default function PartsPage({
  brief,
  option,
  answers,
  onAnswer,
  onSelect,
  onBrief,
  onUploaded,
  onSent,
  token,
  countryCode,
  fxLine,
}: {
  brief: BriefView
  option: BriefOption
  answers: Record<string, unknown>
  onAnswer: (q: BriefQuestion, v: unknown) => void
  onSelect: (id: string) => void
  onBrief: (b: BriefView) => void
  onUploaded: (b: BriefView) => void
  onSent: () => void
  token: string
  countryCode: string
  fxLine: string | null
}) {
  const [unsaved, setUnsaved] = useState<Unsaved>({ makers: {}, extras: {}, pieces: {} })
  const [sending, setSending] = useState(false)
  const { queue, flush, submit, saving, error } = useBriefAutosave({
    token,
    countryCode,
    onBrief,
    onSettled: (sent) =>
      setUnsaved((u) => ({
        makers: without(u.makers, sent.step_choices),
        extras: without(u.extras, sent.step_included),
        pieces: without(u.pieces, sent.part_quantities),
      })),
  })
  const locked = !brief.editable || sending
  const order = option.order!
  const latest = useRef(answers)
  latest.current = answers

  const pieces = (p: BriefPart): number | null => (p.id in unsaved.pieces ? unsaved.pieces[p.id] : p.quantity)
  const maker = (s: BriefStep) => (s.id in unsaved.makers ? unsaved.makers[s.id] : s.selected_choice_id)
  const added = (s: BriefStep) => (s.id in unsaved.extras ? unsaved.extras[s.id] : !!s.included)
  const line = (s: BriefStep) => [...order.parts.flatMap((p) => p.lines), ...order.lines].find((l) => l.step_id === s.id)

  const parts = option.parts ?? []
  const heading = (p: BriefPart) => partHeading(p.title, pieces(p) ?? p.quantity)
  const headings = Object.fromEntries(parts.map((p) => [p.id, heading(p)]))
  const asked = brief.questions.filter((q) => questionForStyles(q, [option.id]))
  const partOf = (q: BriefQuestion) => parts.find((p) => p.id === q.part_id)

  /** The answer as it may be saved: unfinished colours stay on the page only. */
  const toSave = (q: BriefQuestion, v: unknown) =>
    q.kind === "colours" ? readyColours(readColours(v)) : v === "" || v === undefined ? null : v

  const change = (q: BriefQuestion, v: unknown) => {
    onAnswer(q, v)
    if (!TYPED.has(q.kind)) queue({ answers: { [q.key]: toSave(q, v) } })
  }
  const leaveBox = (q: BriefQuestion) => {
    const v = toSave(q, latest.current[q.key])
    if (TYPED.has(q.kind) && v !== (q.answer ?? null)) queue({ answers: { [q.key]: v } }, 0)
  }
  const pickMaker = (s: BriefStep, id: string) => {
    const next = maker(s) === id ? null : id
    setUnsaved((u) => ({ ...u, makers: { ...u.makers, [s.id]: next } }))
    queue({ step_choices: { [s.id]: next } }, 200)
  }
  const toggleExtra = (s: BriefStep, on: boolean) => {
    setUnsaved((u) => ({ ...u, extras: { ...u.extras, [s.id]: on } }))
    queue({ step_included: { [s.id]: on } }, 200)
  }
  const changePieces = (p: BriefPart, n: number | null) => {
    setUnsaved((u) => ({ ...u, pieces: { ...u.pieces, [p.id]: n } }))
    if (n !== null && n >= (p.min_quantity ?? 1)) queue({ part_quantities: { [p.id]: n } })
  }

  /** Where she still has to choose, in the order of the page. */
  const missing: string[] = []
  const makerMissing = (s: BriefStep) => (!s.optional || added(s)) && needsMaker(line(s), maker(s))
  const checkSteps = (partId: string | null, where: string) => {
    for (const s of option.steps.filter((x) => (x.part_id ?? null) === partId)) if (makerMissing(s)) missing.push(`Who makes: ${s.label}${where}`)
  }
  const checkQuestion = (q: BriefQuestion, part: BriefPart | undefined, where: string) => {
    const v = answers[q.key]
    if (q.kind === "colours") {
      const colours = readColours(v)
      if (!colours.length) {
        if (q.required) missing.push(`${q.label}${where}`)
      } else if (q.must_add_up && part ? !countColours(colours, pieces(part) ?? 0).ok : readyColours(colours).length < colours.length) {
        missing.push(`${q.label}${where}`)
      }
    } else if (q.required && !isAnswered(v)) missing.push(`${q.label}${where}`)
  }
  for (const p of parts) {
    const where = parts.length > 1 ? ` (${headings[p.id]})` : ""
    const n = pieces(p)
    if (n === null || n < (p.min_quantity ?? 1)) missing.push(`How many ${p.title}, ${p.min_quantity} or more`)
    for (const q of asked.filter((x) => x.part_id === p.id)) checkQuestion(q, p, where)
    checkSteps(p.id, where)
  }
  for (const q of asked.filter((x) => !x.part_id)) checkQuestion(q, undefined, "")
  checkSteps(null, "")

  const send = async () => {
    if (missing.length || locked) return
    setSending(true)
    const ok = await submit({
      answers: Object.fromEntries(asked.map((q) => [q.key, toSave(q, latest.current[q.key])])),
      selected_option_ids: [option.id],
      // Taken now: saving the last choices first may bring prices nobody has read yet.
      price_version: brief.price_version,
    })
    setSending(false)
    if (ok) onSent()
  }

  const note = (s: BriefStep): string | null => {
    const picked = s.choices.find((c) => c.id === maker(s)) ?? (s.choices.length === 1 ? s.choices[0] : null)
    if (picked) return byMaker(brief, picked.partner.name, picked.partner.id)
    return makerMissing(s) ? "choose who makes it" : null
  }
  const notes = Object.fromEntries(option.steps.map((s) => [s.id, note(s)]))

  const steps = (partId: string | null) =>
    option.steps
      .filter((s) => (s.part_id ?? null) === partId && (s.optional || s.choices.length > 1))
      .map((s) => (
        <StepChoice
          key={s.id}
          step={s}
          extras={line(s)?.choices ?? []}
          perPiece={line(s)?.charge !== "once"}
          picked={maker(s)}
          added={added(s)}
          disabled={locked}
          onPick={(id) => pickMaker(s, id)}
          onToggle={(on) => toggleExtra(s, on)}
        />
      ))

  const field = (q: BriefQuestion, corners: { from: BriefQuestion | null }) => {
    const part = partOf(q)
    if (q.kind === "colours" && part) {
      return <PartColours key={q.id} q={q} value={answers[q.key]} needed={pieces(part) ?? 0} disabled={locked} onChange={(v) => change(q, v)} />
    }
    const draws = corners.from?.id === q.id
    const offered = draws ? (q.kind === "file" ? cornersIn(q.help) : cornersOffered(q)) : []
    const picked = q.kind === "file" ? (offered.length === 1 ? offered : []) : cornersIn(answerText(q.kind, answers[q.key]))
    return (
      <div key={q.id} className="flex min-w-0 flex-col gap-3" onBlur={() => leaveBox(q)}>
        <QuestionField
          q={q}
          value={answers[q.key]}
          quantity={order.quantity}
          disabled={locked}
          onChange={(v) => change(q, v)}
          upload={{ token, countryCode, onUploaded }}
        />
        {draws && <Placement size={sizeIn(part?.size)} picked={picked} offered={offered} />}
      </div>
    )
  }
  const fields = (partId: string | null) => {
    const mine = asked.filter((q) => (q.part_id ?? null) === partId)
    // The corner she picks says where the logo goes; without that question, the words under the upload do.
    const from =
      mine.find((q) => q.kind === "choice" && cornersOffered(q).length > 0) ?? mine.find((q) => q.kind === "file" && cornersIn(q.help).length > 0) ?? null
    const colours = mine.filter((q) => q.kind === "colours")
    return {
      colours: colours.map((q) => field(q, { from })),
      rest: mine.filter((q) => q.kind !== "colours").map((q) => field(q, { from })),
    }
  }

  const general = fields(null)
  const generalSteps = steps(null)

  return (
    /* `isolate`: the bar stays over the cards, never over an open calendar. */
    <section className="isolate flex flex-col gap-6" data-testid="parts-page">
      {brief.intro && <Text className="max-w-3xl text-ui-fg-subtle">{brief.intro}</Text>}
      {brief.options.length > 1 && (
        <div className="flex flex-wrap gap-2" data-testid="parts-styles">
          {brief.options.map((o) => (
            <button
              key={o.id}
              type="button"
              disabled={locked}
              aria-pressed={o.id === option.id}
              onClick={() => {
                void flush()
                onSelect(o.id)
              }}
              className={`no-theme-radius min-h-[44px] rounded-full border px-4 text-small-regular ${
                o.id === option.id ? "border-ui-border-interactive bg-ui-bg-highlight" : "border-ui-border-base"
              }`}
            >
              {o.title}
            </button>
          ))}
        </div>
      )}
      {option.description && <Text className="max-w-3xl text-ui-fg-subtle">{option.description}</Text>}

      <div className="grid items-start gap-6 small:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          {parts.slice(0, 1).map((p) => renderPart(p))}
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          {parts.slice(1).map((p) => renderPart(p))}
          {(general.colours.length > 0 || general.rest.length > 0 || generalSteps.length > 0) && (
            <div className={card} data-testid="general-card">
              <Heading level="h2" className="text-large-semi">
                For the whole order
              </Heading>
              {general.colours}
              {generalSteps}
              {general.rest}
            </div>
          )}
          <div className={card} data-testid="total-card">
            <Heading level="h2" className="text-large-semi">
              Your total
            </Heading>
            <OrderTotal brief={brief} option={option} headings={headings} notes={notes} stale={saving} />
            <div className="flex flex-col gap-3">
              {brief.editable && missing.length > 0 && (
                <div id="still-needed" className="scroll-mt-24" data-testid="still-needed">
                  <Text className="text-small-semi">Still needed</Text>
                  <ul className="list-disc pl-5 text-small-regular text-ui-fg-subtle">
                    {missing.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}
              <Text className="text-small-regular text-ui-fg-muted">{brief.estimate_disclaimer}</Text>
              {fxLine && <Text className="text-small-regular text-ui-fg-muted">{fxLine}</Text>}
            </div>
          </div>
        </div>
      </div>

      {/* Always in sight while the cards are; it rests under them, above the footer. */}
      <div className="sticky bottom-0 z-10 -mx-6 border-t border-ui-border-base bg-ui-bg-base px-6 py-3 shadow-elevation-card-rest small:mx-0 small:rounded-t-lg small:border-x small:px-6" data-testid="total-bar">
        <div role="alert">
          {error && (
            <Text className="pb-2 text-small-regular text-ui-fg-error" data-testid="parts-error">
              {error}
            </Text>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <TotalInBrief brief={brief} option={option} stale={saving} />
          {brief.editable && (
            <div className="flex flex-1 items-center justify-end gap-4">
              {missing.length > 0 && (
                <a href="#still-needed" className="text-small-regular text-ui-fg-interactive" data-testid="bar-missing">
                  {missing.length} still needed
                </a>
              )}
              <Button size="large" disabled={!!missing.length || locked} isLoading={sending} onClick={send} data-testid="parts-send">
                {brief.submitted_at ? "Send my changes" : "Send my choices"}
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  )

  function renderPart(p: BriefPart) {
    const mine = fields(p.id)
    return (
      <div key={p.id} className={card} data-testid="part-card">
        <div>
          <Heading level="h2" className="text-large-semi">
            {heading(p)}
          </Heading>
          {p.size && <Text className="text-small-regular text-ui-fg-subtle">{p.size}</Text>}
        </div>
        {p.min_quantity != null && (
          <div className="flex items-center justify-between gap-3" data-testid="part-pieces">
            <span className="min-w-0">
              <span className="block text-base-semi">How many pieces?</span>
              <span className="block text-small-regular text-ui-fg-subtle">At least {p.min_quantity}</span>
            </span>
            <Stepper value={pieces(p)} min={p.min_quantity} disabled={locked} label={`Pieces: ${p.title}`} onChange={(n) => changePieces(p, n)} />
          </div>
        )}
        {mine.colours}
        {steps(p.id)}
        {mine.rest}
        <PartLines option={option} partId={p.id} heading={heading(p)} notes={notes} stale={saving} />
      </div>
    )
  }
}

/** Who makes a step, with what each maker adds, and the switch of an extra. */
function StepChoice({
  step,
  extras,
  perPiece,
  picked,
  added,
  disabled,
  onPick,
  onToggle,
}: {
  step: BriefStep
  extras: { choice_id: string; extra: number | null }[]
  perPiece: boolean
  picked: string | null
  added: boolean
  disabled: boolean
  onPick: (id: string) => void
  onToggle: (on: boolean) => void
}) {
  const openPhotos = useLightbox()
  const each = perPiece ? " each" : ""
  const costs = step.choices.map((c) => {
    const extra = extras.find((e) => e.choice_id === c.id)?.extra ?? null
    const cur = c.estimate?.currency_code
    if (extra === null || !c.estimate || !cur) return TO_CONFIRM
    if (extra > 0) return `+${money(extra, cur)}${each}`
    return c.estimate.low === 0 ? "Included" : `${money(c.estimate.low, cur)}${each}`
  })
  const only = step.choices.length === 1 ? costs[0] : null

  return (
    <div className="flex min-w-0 flex-col gap-2" data-testid="part-step">
      {step.optional ? (
        <label className="flex min-h-[44px] items-center justify-between gap-3">
          <span className="min-w-0">
            <span className="block text-base-semi">{step.label}</span>
            <span className="block text-small-regular text-ui-fg-subtle">{["Optional", only].filter(Boolean).join(", ")}</span>
          </span>
          <Switch checked={added} disabled={disabled} onCheckedChange={onToggle} aria-label={`Add ${step.label}`} />
        </label>
      ) : (
        <span className="text-base-semi">{step.label}: who makes it?</span>
      )}
      {step.note && <Text className="text-small-regular text-ui-fg-muted">{step.note}</Text>}
      {step.choices.length > 1 && (!step.optional || added) && (
        <div role="group" aria-label={`Who makes: ${step.label}`} className="flex flex-col gap-2">
          {step.choices.map((c, i) => {
            const on = picked === c.id
            const photos = c.samples.flatMap((x) => x.photos)
            return (
              <div key={c.id} className="flex flex-col">
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={on}
                  onClick={() => onPick(c.id)}
                  className={`flex min-h-[56px] w-full items-center justify-between gap-3 rounded-md border px-4 py-2 text-left disabled:opacity-70 ${
                    on ? "border-ui-border-interactive bg-ui-bg-highlight" : "border-ui-border-base hover:border-ui-border-strong"
                  }`}
                  data-testid="part-maker"
                >
                  <span className="min-w-0">
                    <span className="block break-words text-base-regular">{c.partner.name}</span>
                    {c.note && <span className="block text-small-regular text-ui-fg-subtle">{c.note}</span>}
                  </span>
                  <span className="shrink-0 text-base-semi">{costs[i]}</span>
                </button>
                {photos.length > 0 && (
                  <button type="button" className="min-h-[36px] self-start text-small-regular text-ui-fg-interactive" onClick={() => openPhotos(photos, 0, c.partner.name)}>
                    See their work
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
