"use client"

import { Text } from "@medusajs/ui"

import type { BriefOption, BriefStep } from "@lib/data/briefs"
import { isLeftOut, range, stepDays, stepMakers, stepRange } from "./format"

/**
 * "How it gets made": the chosen style as a chain of workshops, left to right
 * (stacked on a phone). Extras are dashed until she adds them; a step with
 * more than one workshop lets her pick here.
 */
export default function PathGraph({
  option,
  leadName,
  editable,
  onToggleStep,
  onPickChoice,
}: {
  option: BriefOption
  leadName: string | null
  editable: boolean
  onToggleStep: (s: BriefStep, included: boolean) => void
  onPickChoice: (s: BriefStep, choiceId: string) => void
}) {
  return (
    <section className="mt-10 rounded-lg border border-ui-border-base p-5" data-testid="brief-path">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Text className="text-large-semi">How it gets made</Text>
        {option.steps.some((s) => s.optional) && (
          <Text className="text-small-regular text-ui-fg-muted">Dashed steps are extras you can add.</Text>
        )}
      </div>
      <ol className="mt-4 flex flex-col sm:flex-row sm:flex-wrap items-stretch gap-2">
        {option.steps.map((s, i) => (
          <Node key={s.id} first={i === 0}>
            <StepNode step={s} editable={editable} onToggleStep={onToggleStep} onPickChoice={onPickChoice} />
          </Node>
        ))}
        <Node first={!option.steps.length}>
          <div className="h-full rounded-lg border border-ui-border-base bg-ui-bg-subtle p-3 flex flex-col gap-1">
            <Text className="text-small-regular uppercase tracking-wide text-ui-fg-interactive">{leadName || "We"}</Text>
            <Text className="text-base-semi">Checked and sent to you</Text>
            <Text className="text-small-regular text-ui-fg-subtle">Shipping shown before you pay</Text>
          </div>
        </Node>
      </ol>
    </section>
  )
}

function Node({ first, children }: { first: boolean; children: React.ReactNode }) {
  return (
    <li className="flex flex-col sm:flex-row items-center sm:items-stretch gap-2">
      {!first && (
        <svg
          width="28"
          height="20"
          viewBox="0 0 28 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="text-ui-fg-muted shrink-0 rotate-90 sm:rotate-0 sm:self-center"
          aria-hidden="true"
        >
          <path d="M2 10h22M18 4l6 6-6 6" />
        </svg>
      )}
      <div className="w-full sm:w-52">{children}</div>
    </li>
  )
}

function StepNode({
  step: s,
  editable,
  onToggleStep,
  onPickChoice,
}: {
  step: BriefStep
  editable: boolean
  onToggleStep: (s: BriefStep, included: boolean) => void
  onPickChoice: (s: BriefStep, choiceId: string) => void
}) {
  const leftOut = isLeftOut(s)
  const exploring = s.state === "exploring"
  const makers = stepMakers(s)
  const r = stepRange(s)
  const days = stepDays(s)
  const border = leftOut
    ? "border-2 border-dashed border-ui-border-strong"
    : s.optional
      ? "border-2 border-ui-border-interactive bg-ui-bg-highlight"
      : "border border-ui-border-base"
  return (
    <div className={`h-full rounded-lg p-3 flex flex-col gap-1 ${border}`} data-testid="path-step" data-optional={s.optional ? "true" : undefined}>
      <Text className="text-small-regular uppercase tracking-wide text-ui-fg-interactive">
        {exploring ? "Finding a workshop" : makers.map((c) => c.partner.name).join(" or ")}
      </Text>
      <Text className="text-base-semi">{s.label}</Text>
      {(s.note || days) && (
        <Text className="text-small-regular text-ui-fg-subtle">
          {[s.note, days ? `about ${days} days` : null].filter(Boolean).join(" · ")}
        </Text>
      )}
      {exploring && <Text className="text-small-regular text-ui-fg-subtle">We're finding a workshop for this step.</Text>}
      <Text className="text-small-semi mt-auto pt-1">
        {exploring ? "" : r ? `${s.optional ? "+" : ""}≈ ${range(r.low, r.high, r.currency)} per piece` : "Price: we'll confirm"}
      </Text>

      {s.choices.length > 1 && (
        <div className="flex flex-wrap gap-1.5 mt-1" role="group" aria-label={`Who makes: ${s.label}`}>
          {s.choices.map((c) => {
            const on = s.selected_choice_id === c.id
            return (
              <button
                key={c.id}
                type="button"
                disabled={!editable}
                aria-pressed={on}
                onClick={() => onPickChoice(s, c.id)}
                className={`no-theme-radius min-h-[36px] rounded-full border px-2.5 text-small-regular ${
                  on ? "border-ui-border-interactive bg-ui-bg-highlight" : "border-ui-border-base"
                }`}
                data-testid="path-pick"
              >
                {c.partner.name}
              </button>
            )
          })}
        </div>
      )}

      {s.optional && (
        <button
          type="button"
          disabled={!editable}
          aria-pressed={!leftOut}
          onClick={() => onToggleStep(s, leftOut)}
          className="no-theme-radius mt-2 min-h-[44px] rounded-md border border-ui-border-base bg-ui-bg-base px-3 text-small-semi text-left"
          data-testid="path-toggle"
        >
          {leftOut ? "Add to my order" : "Added · remove"}
        </button>
      )}
    </div>
  )
}
