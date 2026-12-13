"use client"

import { Avatar, Badge, Switch, Text } from "@medusajs/ui"

import type { BriefOption, BriefStep } from "@lib/data/briefs"
import { isLeftOut, range, stepDays, stepMakers, stepRange } from "./format"
import { useLightbox } from "./lightbox"

/**
 * "How it gets made": the chosen style as a numbered timeline, top to bottom,
 * one card per step in the order the work happens, ending with the lead
 * checking and sending it.
 *
 * Colour carries meaning, consistently:
 *   blue   = part of her piece (a step every style needs)
 *   green  = an extra she added, and the final hand-over
 *   grey + dashed = an extra she can still add
 *   orange = a step we're still finding a workshop for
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
  const hasExtras = option.steps.some((s) => s.optional)
  return (
    <section data-testid="brief-path">
      {hasExtras && (
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-small-regular text-ui-fg-subtle" aria-hidden="true">
          <span className="flex items-center gap-1.5"><Dot tone="step" /> Part of your piece</span>
          <span className="flex items-center gap-1.5"><Dot tone="added" /> Extra you added</span>
          <span className="flex items-center gap-1.5"><Dot tone="extra" /> Extra you can add</span>
        </div>
      )}
      <ol className="flex flex-col">
        {option.steps.map((s, i) => (
          <StepRow key={s.id} index={i + 1} step={s} editable={editable} onToggleStep={onToggleStep} onPickChoice={onPickChoice} />
        ))}
        <Row marker={<Marker tone="done">✓</Marker>} last>
          <div className="rounded-lg border border-ui-tag-green-border bg-ui-tag-green-bg p-4" data-testid="path-final">
            <div className="flex items-center gap-3">
              <Avatar fallback={(leadName || "W").slice(0, 1).toUpperCase()} size="small" />
              <div className="flex flex-col">
                <Text className="text-base-semi">Checked and sent to you</Text>
                <Text className="text-small-regular text-ui-fg-subtle">
                  by {leadName || "us"} · shipping shown before you pay
                </Text>
              </div>
            </div>
          </div>
        </Row>
      </ol>
    </section>
  )
}

type Tone = "step" | "added" | "extra" | "exploring" | "done"

const MARKER: Record<Tone, string> = {
  step: "bg-ui-bg-interactive text-ui-fg-on-color",
  added: "bg-ui-tag-green-icon text-ui-fg-on-color",
  extra: "border-2 border-dashed border-ui-border-strong bg-ui-bg-base text-ui-fg-muted",
  exploring: "bg-ui-tag-orange-bg border border-ui-tag-orange-border text-ui-tag-orange-text",
  done: "bg-ui-tag-green-icon text-ui-fg-on-color",
}

function Dot({ tone }: { tone: Tone }) {
  return <span className={`inline-block h-3 w-3 rounded-full ${MARKER[tone]}`} />
}

function Marker({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-small-semi ${MARKER[tone]}`} aria-hidden="true">
      {children}
    </span>
  )
}

/** One timeline row: the numbered marker and its connector on the left, the card on the right. */
function Row({ marker, last = false, dashed = false, children }: { marker: React.ReactNode; last?: boolean; dashed?: boolean; children: React.ReactNode }) {
  return (
    <li className="flex gap-4">
      <div className="flex flex-col items-center">
        {marker}
        {!last && <span className={`mt-1 w-0 flex-1 border-l-2 ${dashed ? "border-dashed border-ui-border-strong" : "border-ui-border-base"}`} />}
      </div>
      <div className={`min-w-0 flex-1 ${last ? "" : "pb-5"}`}>{children}</div>
    </li>
  )
}

function StepRow({
  index,
  step: s,
  editable,
  onToggleStep,
  onPickChoice,
}: {
  index: number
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
  const tone: Tone = exploring ? "exploring" : s.optional ? (leftOut ? "extra" : "added") : "step"
  const card =
    tone === "extra"
      ? "border-2 border-dashed border-ui-border-strong bg-ui-bg-subtle"
      : tone === "added"
        ? "border border-ui-tag-green-border bg-ui-bg-base shadow-elevation-card-rest"
        : tone === "exploring"
          ? "border border-ui-tag-orange-border bg-ui-bg-base"
          : "border border-ui-border-base bg-ui-bg-base shadow-elevation-card-rest"
  const price = exploring ? null : r ? `${s.optional ? "+ " : ""}≈ ${range(r.low, r.high, r.currency)}${s.per_order ? " for the order" : ""}` : null

  return (
    <Row marker={<Marker tone={tone}>{tone === "added" ? "✓" : index}</Marker>} dashed={leftOut}>
      <div className={`rounded-lg p-4 flex flex-col gap-3 ${card}`} data-testid="path-step" data-optional={s.optional ? "true" : undefined}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Text className="text-base-semi">{s.label}</Text>
              {s.optional && (
                <Badge size="2xsmall" color={leftOut ? "grey" : "green"}>
                  {leftOut ? "Optional extra" : "Added"}
                </Badge>
              )}
              {exploring && (
                <Badge size="2xsmall" color="orange">
                  Finding a workshop
                </Badge>
              )}
            </div>
            {s.technique_label && s.technique_label !== s.label && (
              <Text className="text-small-regular text-ui-fg-muted">{s.technique_label}</Text>
            )}
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            {price ? (
              <Badge size="small" color={s.optional ? (leftOut ? "grey" : "green") : "blue"} data-testid="path-price">
                {price} <span className="font-normal opacity-80">/ piece</span>
              </Badge>
            ) : (
              !exploring && <Text className="text-small-regular text-ui-fg-muted">Price: we'll confirm</Text>
            )}
            {days ? <Text className="text-small-regular text-ui-fg-subtle">about {days} {days === 1 ? "day" : "days"}</Text> : null}
          </div>
        </div>

        {!exploring && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {makers.map((c) => (
              <div key={c.id} className="flex items-center gap-2">
                <Avatar src={c.partner.logo || undefined} fallback={c.partner.name.slice(0, 1).toUpperCase()} size="xsmall" />
                <div className="flex flex-col">
                  <Text className="text-small-semi">{c.partner.name}</Text>
                  {c.partner.place && <Text className="text-xsmall-regular text-ui-fg-muted">{c.partner.place}</Text>}
                </div>
                {c.partner.store_url && (
                  <a href={c.partner.store_url} target="_blank" rel="noreferrer" className="text-small-regular text-ui-fg-interactive hover:underline">
                    Their shop ↗
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
        {exploring && <Text className="text-small-regular text-ui-fg-subtle">We're finding the right workshop for this and will update you here.</Text>}

        {s.note && <Text className="text-small-regular text-ui-fg-subtle border-l-2 border-ui-border-base pl-3">{s.note}</Text>}

        {!exploring && <StepPhotos step={s} />}

        {s.choices.length > 1 && (
          <div className="flex flex-col gap-1.5">
            <Text className="text-small-regular text-ui-fg-muted">Choose who makes this</Text>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Who makes: ${s.label}`}>
              {s.choices.map((c) => {
                const on = s.selected_choice_id === c.id
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={!editable}
                    aria-pressed={on}
                    onClick={() => onPickChoice(s, c.id)}
                    className={`no-theme-radius min-h-[44px] rounded-full border px-3 text-small-regular ${
                      on ? "border-ui-border-interactive bg-ui-bg-highlight text-ui-fg-interactive" : "border-ui-border-base"
                    }`}
                    data-testid="path-pick"
                  >
                    {c.partner.name}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {s.optional && (
          <label className="flex min-h-[44px] items-center justify-between gap-3 rounded-md bg-ui-bg-subtle px-3" data-testid="path-toggle">
            <Text className="text-small-semi">{leftOut ? "Add this to my order" : "Added to my order"}</Text>
            <Switch checked={!leftOut} disabled={!editable} onCheckedChange={(v) => onToggleStep(s, v)} aria-label={`Add ${s.label}`} />
          </label>
        )}
      </div>
    </Row>
  )
}

/** A few photos of this step's workshop(s) past work; tap to see them large. */
function StepPhotos({ step: s }: { step: BriefStep }) {
  const open = useLightbox()
  const photos = stepMakers(s)
    .flatMap((c) => [...c.samples.flatMap((x) => x.photos), ...(c.partner.photos ?? [])])
    .filter((v, i, a) => !!v && a.indexOf(v) === i)
  if (!photos.length) return null
  const shown = photos.slice(0, 4)
  return (
    <div className="flex gap-2" data-testid="path-photos">
      {shown.map((src, i) => (
        <button
          key={src}
          type="button"
          onClick={() => open(photos, i, s.label)}
          className="no-theme-radius relative h-16 w-16 overflow-hidden rounded-md border border-ui-border-base"
          aria-label={`See ${s.label} photo ${i + 1} large`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
          {i === shown.length - 1 && photos.length > shown.length && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-small-semi text-white">
              +{photos.length - shown.length}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
