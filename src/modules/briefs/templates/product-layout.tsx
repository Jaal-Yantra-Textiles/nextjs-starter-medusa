"use client"

import { Minus, Plus } from "@medusajs/icons"
import { Button, Heading, IconButton, Input, Label, Text } from "@medusajs/ui"
import { useState } from "react"

import type { BriefOption, BriefQuestion, BriefStep, BriefView } from "@lib/data/briefs"
import { isLeftOut, money, optionMakers, optionPhotos, range, stepRange } from "./format"
import { useLightbox } from "./lightbox"
import PathGraph from "./path-graph"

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
  below,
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
  below: React.ReactNode
}) {
  const isPick = brief.options[0]?.id === selected.id
  const inline = brief.questions.filter(isInlineQuestion)
  const extras = selected.steps.filter((s) => s.optional)
  const disabled = !editable || pending

  return (
    <section data-testid="brief-product">
      {brief.intro && <Text className="text-base-regular text-ui-fg-subtle max-w-3xl whitespace-pre-line mb-6">{brief.intro}</Text>}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-start">
        <Gallery key={selected.id} photos={optionPhotos(selected)} label={selected.title} />

        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <Text className="text-small-semi uppercase tracking-wide text-ui-fg-interactive">{isPick ? "Our pick for you" : "You picked"}</Text>
            <Heading level="h2" className="text-xl-semi">
              {selected.title}
            </Heading>
            {selected.description && <Text className="text-ui-fg-subtle">{selected.description}</Text>}
          </div>

          {brief.options.length > 1 && (
            <fieldset className="flex flex-col gap-2" data-testid="brief-styles">
              <legend className="text-base-semi mb-2">Style</legend>
              {brief.options.map((o) => {
                const on = o.id === selected.id
                const e = o.estimate
                return (
                  <button
                    key={o.id}
                    type="button"
                    disabled={disabled}
                    aria-pressed={on}
                    onClick={() => onSelect(o.id)}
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
            </fieldset>
          )}

          {inline.map((q) => (
            <InlineQuestion key={q.id} q={q} value={answers[q.key]} disabled={disabled} onChange={(v) => onAnswer(q, v)} />
          ))}

          {extras.map((s) => {
            const r = stepRange(s)
            const on = !isLeftOut(s)
            return (
              <SwitchRow
                key={s.id}
                label={s.label}
                help={[s.note, r ? `+≈ ${range(r.low, r.high, r.currency)} per piece` : "Price: we'll confirm"].filter(Boolean).join(" · ")}
                on={on}
                disabled={disabled}
                onToggle={() => onToggleStep(s, !on)}
                testId="extra-toggle"
              />
            )
          })}

          <EstimateCard option={selected} disclaimer={brief.estimate_disclaimer} fxLine={fxLine} />

          <Button size="large" className="w-full" onClick={onNext} isLoading={pending} disabled={!editable} data-testid="brief-next">
            Next: your details
          </Button>
        </div>
      </div>

      <PathGraph
        option={selected}
        leadName={brief.lead.name}
        editable={!disabled}
        onToggleStep={onToggleStep}
        onPickChoice={onPickChoice}
      />
      {below}
    </section>
  )
}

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
    <div className="flex flex-col gap-3" data-testid="brief-gallery">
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
        <div className="flex gap-2 overflow-x-auto pb-1">
          {photos.map((p, n) => (
            <button
              key={p}
              type="button"
              onClick={() => setI(n)}
              aria-label={`Show photo ${n + 1}`}
              aria-pressed={n === idx}
              className={`no-theme-radius h-20 w-20 shrink-0 overflow-hidden rounded-md border-2 ${
                n === idx ? "border-ui-border-interactive" : "border-transparent"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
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
}: {
  q: BriefQuestion
  value: unknown
  disabled: boolean
  onChange: (v: unknown) => void
}) {
  const star = q.required ? <span className="text-ui-fg-error"> *</span> : null
  if (q.kind === "boolean") {
    return <SwitchRow label={q.label} help={q.help} on={value === true} disabled={disabled} onToggle={() => onChange(value !== true)} testId="inline-boolean" />
  }
  if (q.kind === "number") {
    const n = typeof value === "number" ? value : Number(value) || 0
    const step = (d: number) => onChange(Math.max(1, (n || 0) + d))
    return (
      <div className="flex items-center justify-between gap-3" data-testid="inline-quantity">
        <div className="flex flex-col">
          <Label htmlFor={`q-${q.key}`} weight="plus">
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
      <legend className="text-base-semi mb-1">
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
