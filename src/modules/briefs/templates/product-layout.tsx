"use client"

import { Minus, Plus } from "@medusajs/icons"
import { Alert, Button, Heading, IconButton, Input, Label, Text } from "@medusajs/ui"
import { useState } from "react"

import type { BriefOption, BriefQuestion, BriefStep, BriefView } from "@lib/data/briefs"
import { chargeUnit, isLeftOut, money, onceLine, optionMakers, optionPhotos, questionForStyles, range, stepRange } from "./format"
import { useLightbox } from "./lightbox"

/**
 * The brief's first screen as a product page: the chosen style's photos on
 * the left, its choices as sections on the right (style, then the buyer's
 * short questions and the extras), and how it gets made underneath.
 *
 * The first style is preselected as our pick. Prices are the backend's
 * estimates; nothing is priced here.
 */

/** Questions short enough to sit beside the photos rather than on Details. */
export const isInlineQuestion = (q: BriefQuestion) =>
  (q.kind === "choice" && (q.options?.length ?? 0) > 0 && (q.options?.length ?? 0) <= 6) ||
  q.kind === "boolean" ||
  (q.kind === "number" && q.key === "quantity")

export default function ProductLayout({
  brief,
  selected,
  onSelect,
  answers,
  onAnswer,
  editable,
  pending,
  onToggleStep,
  onPickChoice,
  onNext,
  fxLine,
}: {
  brief: BriefView
  selected: BriefOption
  onSelect: (id: string) => void
  answers: Record<string, unknown>
  onAnswer: (q: BriefQuestion, v: unknown) => void
  editable: boolean
  pending: boolean
  onToggleStep: (s: BriefStep, included: boolean) => void
  onPickChoice: (s: BriefStep, choiceId: string) => void
  onNext: () => void
  fxLine: string | null
}) {
  const isPick = brief.options[0]?.id === selected.id
  const inline = brief.questions.filter((q) => isInlineQuestion(q) && questionForStyles(q, [selected.id]))
  const extras = selected.steps.filter((s) => s.optional)
  const disabled = !editable || pending

  /**
   * The choices as an accordion, in order: style, her short questions, the
   * extras. Picking an answer closes its section (showing what she picked,
   * with Change) and opens the next one, so she is walked through without a
   * long wall of controls.
   */
  type Sec = { key: string; title: string; summary: string | null; autoAdvance: boolean; body: React.ReactNode }
  const answered = (v: unknown) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length)
  const sections: Sec[] = []
  if (brief.options.length > 1) {
    sections.push({
      key: "style",
      title: "Style",
      summary: selected.title,
      autoAdvance: true,
      body: (
        <div className="flex flex-col gap-2" data-testid="brief-styles">
          {brief.options.map((o) => {
            const on = o.id === selected.id
            const e = o.estimate
            return (
              <button
                key={o.id}
                type="button"
                disabled={disabled}
                aria-pressed={on}
                onClick={() => {
                  onSelect(o.id)
                  advance("style")
                }}
                className={`no-theme-radius flex items-center justify-between gap-3 min-h-[52px] rounded-lg border-2 px-4 py-2 text-left ${
                  on ? "border-ui-border-interactive bg-ui-bg-highlight" : "border-ui-border-base hover:border-ui-border-strong"
                }`}
                data-testid="brief-style"
              >
                <span className="flex flex-col">
                  <span className="text-base-semi">{o.title}</span>
                  <span className="text-small-regular text-ui-fg-subtle">{optionMakers(o).join(" + ")}</span>
                </span>
                <span className="text-base-semi whitespace-nowrap">
                  {e.per_piece_high > 0 ? `≈ ${range(e.per_piece_low, e.per_piece_high, e.currency_code)}` : "To confirm"}
                </span>
              </button>
            )
          })}
        </div>
      ),
    })
  }
  for (const q of inline) {
    const v = answers[q.key]
    sections.push({
      key: `q:${q.key}`,
      title: q.label + (q.required ? " *" : ""),
      summary: answered(v) ? (q.kind === "boolean" ? (v === true ? "Yes" : "No") : String(v)) : null,
      // A number is typed or stepped, so it closes on Done, not on each change.
      autoAdvance: q.kind !== "number",
      body: (
        <InlineQuestion
          q={q}
          value={v}
          disabled={disabled}
          bare
          onChange={(nv) => {
            onAnswer(q, nv)
            if (q.kind !== "number" && answered(nv)) advance(`q:${q.key}`)
          }}
        />
      ),
    })
  }
  if (extras.length) {
    const on = extras.filter((s) => !isLeftOut(s))
    sections.push({
      key: "extras",
      title: "Extras",
      summary: on.length ? on.map((s) => s.label).join(", ") : "None added",
      autoAdvance: false,
      body: (
        <div className="flex flex-col gap-2">
          {extras.map((s) => {
            const r = stepRange(s)
            const added = !isLeftOut(s)
            return (
              <SwitchRow
                key={s.id}
                label={s.label}
                help={[s.note, r ? `+≈ ${range(r.low, r.high, r.currency)} ${chargeUnit(s)}` : "Price: we'll confirm"].filter(Boolean).join(" · ")}
                on={added}
                disabled={disabled}
                onToggle={() => onToggleStep(s, !added)}
                testId="extra-toggle"
              />
            )
          })}
        </div>
      ),
    })
  }

  const [open, setOpen] = useState<string | null>(() => sections[0]?.key ?? null)
  const [seen, setSeen] = useState<Set<string>>(() => new Set())
  function advance(from: string) {
    setSeen((prev) => new Set(prev).add(from))
    const i = sections.findIndex((x) => x.key === from)
    // The next section she hasn't been through yet; none left = all closed.
    const next = sections.slice(i + 1).find((x) => !seen.has(x.key) && x.key !== from)
    setOpen(next?.key ?? null)
  }

  return (
    <section data-testid="brief-product">
      {brief.intro && (
        <Alert variant="info" dismissible className="mb-6 max-w-3xl" data-testid="brief-intro">
          <span className="whitespace-pre-line">{brief.intro}</span>
        </Alert>
      )}
      <div className="grid gap-8 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-start">
        <Gallery key={selected.id} photos={optionPhotos(selected)} label={selected.title} />

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Text className="text-small-semi uppercase tracking-wide text-ui-fg-interactive">{isPick ? "Our pick for you" : "You picked"}</Text>
            <Heading level="h2" className="text-xl-semi">
              {selected.title}
            </Heading>
            {selected.description && <Text className="text-ui-fg-subtle">{selected.description}</Text>}
          </div>

          <div className="flex flex-col divide-y divide-ui-border-base border-y border-ui-border-base" data-testid="brief-sections">
            {sections.map((sec) => {
              const isOpen = open === sec.key
              const panelId = `sec-${sec.key.replace(/[^a-z0-9]/gi, "-")}`
              return (
                <div key={sec.key} className="py-3" data-testid="brief-section">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpen(isOpen ? null : sec.key)}
                    className="no-theme-radius flex w-full min-h-[44px] items-center justify-between gap-3 text-left"
                  >
                    <span className="flex flex-col">
                      <span className="text-base-semi">{sec.title}</span>
                      {!isOpen && (
                        <span className={`text-small-regular ${sec.summary ? "text-ui-fg-base" : "text-ui-fg-muted"}`}>
                          {sec.summary ?? "Choose"}
                        </span>
                      )}
                    </span>
                    <span className="text-small-regular text-ui-fg-interactive shrink-0">{isOpen ? "Close" : sec.summary ? "Change" : "Choose"}</span>
                  </button>
                  {isOpen && (
                    <div id={panelId} className="pt-3 flex flex-col gap-3">
                      {sec.body}
                      {!sec.autoAdvance && (
                        <Button variant="secondary" size="small" className="self-start" onClick={() => advance(sec.key)}>
                          Done
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <EstimateCard option={selected} disclaimer={brief.estimate_disclaimer} fxLine={fxLine} />

          <Button size="large" className="w-full" onClick={onNext} isLoading={pending} disabled={!editable} data-testid="brief-next">
            Next: your details
          </Button>
        </div>
      </div>

    </section>
  )
}

/** Thumbnails shown under the big photo; the rest open in the lightbox. */
const THUMBS = 9

function Gallery({ photos, label }: { photos: string[]; label: string }) {
  const [i, setI] = useState(0)
  const open = useLightbox()
  if (!photos.length) {
    return (
      <div className="aspect-square w-full rounded-lg bg-ui-bg-subtle flex items-center justify-center p-8 text-center" data-testid="brief-gallery-empty">
        <Text className="text-ui-fg-subtle">Photos of this style are on their way. Ask us for more.</Text>
      </div>
    )
  }
  const idx = Math.min(i, photos.length - 1)
  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="brief-gallery">
      <button
        type="button"
        onClick={() => open(photos, idx, label)}
        aria-label="See this photo large"
        className="no-theme-radius relative block aspect-square w-full overflow-hidden rounded-lg bg-ui-bg-subtle"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photos[idx]} alt={`${label}, photo ${idx + 1}`} className="h-full w-full object-cover" />
        <span className="absolute right-3 bottom-3 rounded-full bg-black/75 px-3 py-1.5 text-small-regular text-white">
          Tap to see it large
        </span>
      </button>
      {photos.length > 1 && (
        <div className="grid grid-cols-5 gap-2" data-testid="brief-gallery-thumbs">
          {photos.slice(0, THUMBS).map((p, n) => (
            <button
              key={p}
              type="button"
              onClick={() => setI(n)}
              aria-label={`Show photo ${n + 1}`}
              aria-pressed={n === idx}
              className={`no-theme-radius relative aspect-square w-full overflow-hidden rounded-md border-2 ${
                n === idx ? "border-ui-border-interactive" : "border-transparent"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
          {photos.length > THUMBS && (
            <button
              type="button"
              onClick={() => open(photos, THUMBS, label)}
              aria-label={`See all ${photos.length} photos`}
              className="no-theme-radius aspect-square w-full rounded-md bg-ui-bg-subtle text-small-semi text-ui-fg-base"
              data-testid="brief-gallery-more"
            >
              +{photos.length - THUMBS}
            </button>
          )}
        </div>
      )}
      <Text className="text-small-regular text-ui-fg-muted">Photos are the workshops' own past work.</Text>
    </div>
  )
}

function InlineQuestion({
  q,
  value,
  disabled,
  onChange,
  bare = false,
}: {
  q: BriefQuestion
  value: unknown
  disabled: boolean
  onChange: (v: unknown) => void
  /** Inside a section that already shows the question as its title. */
  bare?: boolean
}) {
  const star = q.required ? <span className="text-ui-fg-error"> *</span> : null
  if (q.kind === "boolean") {
    // Two plain answers, so picking one can close the section.
    if (bare) {
      return (
        <div className="flex flex-col gap-2" data-testid="inline-boolean">
          {q.help && <Text className="text-small-regular text-ui-fg-muted">{q.help}</Text>}
          <div className="flex gap-2">
            {[{ v: true, l: "Yes" }, { v: false, l: "No" }].map(({ v, l }) => (
              <button
                key={l}
                type="button"
                disabled={disabled}
                aria-pressed={value === v}
                onClick={() => onChange(v)}
                className={`no-theme-radius min-h-[44px] rounded-full border px-5 text-small-regular ${
                  value === v ? "border-ui-border-interactive bg-ui-bg-highlight" : "border-ui-border-base"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      )
    }
    return <SwitchRow label={q.label} help={q.help} on={value === true} disabled={disabled} onToggle={() => onChange(value !== true)} testId="inline-boolean" />
  }
  if (q.kind === "number") {
    const n = typeof value === "number" ? value : Number(value) || 0
    const step = (d: number) => onChange(Math.max(1, (n || 0) + d))
    return (
      <div className="flex items-center justify-between gap-3" data-testid="inline-quantity">
        <div className="flex flex-col">
          <Label htmlFor={`q-${q.key}`} weight="plus" className={bare ? "sr-only" : undefined}>
            {q.label}
            {star}
          </Label>
          {q.help && <Text className="text-small-regular text-ui-fg-muted">{q.help}</Text>}
        </div>
        <div className="flex items-center gap-1.5">
          <IconButton type="button" size="large" variant="transparent" className="border border-ui-border-base" disabled={disabled || n <= 1} onClick={() => step(-1)} aria-label="One fewer">
            <Minus />
          </IconButton>
          <Input
            id={`q-${q.key}`}
            // Text + numeric keypad, not type="number": the browser's own
            // spinner arrows doubled the − / + buttons.
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            size="base"
            disabled={disabled}
            value={n || ""}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "")
              onChange(digits === "" ? "" : Math.max(1, Number(digits)))
            }}
            className="w-20 text-center"
          />
          <IconButton type="button" size="large" variant="transparent" className="border border-ui-border-base" disabled={disabled} onClick={() => step(1)} aria-label="One more">
            <Plus />
          </IconButton>
        </div>
      </div>
    )
  }
  return (
    <fieldset className="flex flex-col gap-1" data-testid="inline-choice">
      <legend className={bare ? "sr-only" : "text-base-semi mb-1"}>
        {q.label}
        {star}
      </legend>
      {q.help && <Text className="text-small-regular text-ui-fg-muted">{q.help}</Text>}
      <div className="flex flex-wrap gap-2 mt-1">
        {(q.options ?? []).map((opt) => {
          const on = value === opt
          return (
            <button
              key={opt}
              type="button"
              disabled={disabled}
              aria-pressed={on}
              onClick={() => onChange(on ? "" : opt)}
              className={`no-theme-radius min-h-[44px] rounded-full border px-4 text-small-regular ${
                on ? "border-ui-border-interactive bg-ui-bg-highlight" : "border-ui-border-base"
              }`}
            >
              {opt}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

function SwitchRow({
  label,
  help,
  on,
  disabled,
  onToggle,
  testId,
}: {
  label: string
  help?: string | null
  on: boolean
  disabled: boolean
  onToggle: () => void
  testId: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={onToggle}
      className={`no-theme-radius flex items-center justify-between gap-3 min-h-[52px] rounded-lg border px-4 py-2 text-left ${
        on ? "border-ui-border-interactive bg-ui-bg-highlight" : "border-ui-border-base"
      }`}
      data-testid={testId}
    >
      <span className="flex flex-col">
        <span className="text-base-semi">{label}</span>
        {help && <span className="text-small-regular text-ui-fg-subtle">{help}</span>}
      </span>
      <span className={`h-6 w-11 shrink-0 rounded-full p-0.5 flex ${on ? "bg-ui-bg-interactive justify-end" : "bg-ui-border-strong justify-start"}`}>
        <span className="h-5 w-5 rounded-full bg-white" />
      </span>
    </button>
  )
}

function EstimateCard({ option, disclaimer, fxLine }: { option: BriefOption; disclaimer: string; fxLine: string | null }) {
  const e = option.estimate
  return (
    <div className="rounded-lg bg-ui-bg-subtle p-4" data-testid="option-estimate">
      <Text className="text-small-regular text-ui-fg-muted uppercase tracking-wide">Estimate, not a confirmed price</Text>
      {e.per_piece_high > 0 ? (
        <>
          <Text className="text-xl-semi">
            {range(e.per_piece_low, e.per_piece_high, e.currency_code)}{" "}
            <span className="text-base-regular text-ui-fg-subtle">per piece{e.complete ? "" : ", so far"}</span>
          </Text>
          {e.setup_total > 0 && <Text className="text-ui-fg-subtle">+ {money(e.setup_total, e.currency_code)} one-time setup</Text>}
          {onceLine(e) && <Text className="text-ui-fg-subtle" data-testid="once-line">+ {onceLine(e)}</Text>}
          {e.quantity && e.total_low != null && e.total_high != null && (
            <Text>
              For {e.quantity} pieces: {range(e.total_low, e.total_high, e.currency_code)}
            </Text>
          )}
        </>
      ) : (
        <Text className="text-ui-fg-subtle">No figure yet. We'll confirm with the workshops.</Text>
      )}
      {e.pending_steps.length > 0 && <Text className="text-ui-fg-subtle">Still to confirm: {e.pending_steps.join(", ")}</Text>}
      <Text className="text-ui-fg-muted text-small-regular mt-1">{disclaimer} Freight and taxes not included.</Text>
      {fxLine && <Text className="text-ui-fg-muted text-small-regular">{fxLine}</Text>}
    </div>
  )
}
