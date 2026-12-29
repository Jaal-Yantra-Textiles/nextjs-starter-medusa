"use client"

import { Plus, XMark } from "@medusajs/icons"
import { Button, IconButton, Input, Text } from "@medusajs/ui"

import type { BriefQuestion } from "@lib/data/briefs"
import {
  answerText,
  colourText,
  MAX_COLOURS,
  NAME_MAX,
  NOTE_MAX,
  pickedOption,
  piecesHint,
  presetColour,
  readColours,
  readPicks,
  setNote,
  setOther,
  toggleOther,
  togglePick,
  toHex,
  type BriefColour,
} from "@lib/util/brief-answers"

const chip = (on: boolean) =>
  `no-theme-radius inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-left text-small-regular disabled:opacity-70 ${
    on ? "border-ui-border-interactive bg-ui-bg-highlight" : "border-ui-border-base"
  }`

/**
 * A choice / multi_choice question's options. When the question allows it,
 * each pick gets a box for her own words, and an "Other" of her own.
 */
export function ChoiceOptions({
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
  const many = q.kind === "multi_choice"
  const picks = readPicks(value)
  const options = q.options ?? []
  const send = (next: typeof picks) => onChange(many ? next : next[0] ?? "")
  const other = picks.find((p) => pickedOption(p) === null) as { other: string } | undefined

  return (
    <div className="flex flex-col gap-3 mt-1">
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const on = picks.some((p) => pickedOption(p) === opt)
          return (
            <button key={opt} type="button" disabled={disabled} aria-pressed={on} onClick={() => send(togglePick(picks, opt, many))} className={chip(on)}>
              {opt}
            </button>
          )
        })}
        {q.allow_custom && (
          <button type="button" disabled={disabled} aria-pressed={!!other} onClick={() => send(toggleOther(picks, many))} className={chip(!!other)} data-testid="pick-other">
            {/* The brief's own list may already have an "Other". */}
            {options.some((o) => o.trim().toLowerCase() === "other") ? "Something else" : "Other"}
          </button>
        )}
      </div>
      {q.allow_custom && picks.length > 0 && (
        <div className="flex flex-col gap-3" data-testid="pick-notes">
          {options
            .filter((opt) => picks.some((p) => pickedOption(p) === opt))
            .map((opt) => {
              const p = picks.find((x) => pickedOption(x) === opt)
              const id = `q-${q.key}-note-${options.indexOf(opt)}`
              return (
                <div key={opt} className="flex flex-col gap-1">
                  <label htmlFor={id} className="text-small-regular text-ui-fg-subtle">
                    {opt}: anything to add? (optional)
                  </label>
                  <Input
                    id={id}
                    disabled={disabled}
                    maxLength={NOTE_MAX}
                    value={p && typeof p === "object" && "note" in p ? p.note : ""}
                    onChange={(e) => send(setNote(picks, opt, e.target.value))}
                  />
                </div>
              )
            })}
          {other && (
            <div className="flex flex-col gap-1">
              <label htmlFor={`q-${q.key}-other`} className="text-small-regular text-ui-fg-subtle">
                Tell us in your own words
              </label>
              <Input
                id={`q-${q.key}-other`}
                disabled={disabled}
                maxLength={NOTE_MAX}
                value={other.other}
                onChange={(e) => send(setOther(picks, e.target.value))}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

const Swatch = ({ hex }: { hex: string | null }) => (
  <span
    aria-hidden
    className={`h-5 w-5 shrink-0 rounded-full border border-ui-border-strong ${hex ? "" : "border-dashed"}`}
    style={hex ? { backgroundColor: hex } : undefined}
  />
)

/** One or more colours: a shade from the picker, a typed name, and pieces. */
export function ColoursField({
  q,
  value,
  quantity,
  disabled,
  onChange,
}: {
  q: BriefQuestion
  value: unknown
  /** The brief's own quantity answer, for the hint. */
  quantity: unknown
  disabled: boolean
  onChange: (v: unknown) => void
}) {
  const colours = readColours(value)
  const presets = (q.options ?? []).map(presetColour)
  const full = colours.length >= MAX_COLOURS
  const same = (a: BriefColour, b: BriefColour) => a.hex === b.hex && (a.name ?? "") === (b.name ?? "")
  const set = (i: number, patch: Partial<BriefColour>) => onChange(colours.map((c, n) => (n === i ? { ...c, ...patch } : c)))
  const hint = piecesHint(colours, quantity)

  return (
    <fieldset className="flex flex-col gap-3" data-testid="brief-colours">
      <legend className="text-base-semi">
        {q.label}
        {q.required ? <span className="text-ui-fg-error"> *</span> : null}
      </legend>
      {q.help && <Text className="text-small-regular text-ui-fg-muted">{q.help}</Text>}
      {presets.length > 0 && (
        <div className="flex flex-wrap gap-2" data-testid="colour-presets">
          {presets.map((p, i) => {
            const on = colours.some((c) => same(c, p))
            return (
              <button
                key={i}
                type="button"
                disabled={disabled || (full && !on)}
                aria-pressed={on}
                onClick={() => onChange(on ? colours.filter((c) => !same(c, p)) : [...colours, p])}
                className={chip(on)}
              >
                <Swatch hex={p.hex} />
                {p.name ?? p.hex}
              </button>
            )
          })}
        </div>
      )}
      {colours.map((c, i) => (
        <ColourRow
          key={i}
          n={i + 1}
          id={`q-${q.key}-${i}`}
          colour={c}
          disabled={disabled}
          onChange={(patch) => set(i, patch)}
          onRemove={() => onChange(colours.filter((_, n) => n !== i))}
        />
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="secondary"
          disabled={disabled || full}
          onClick={() => onChange([...colours, { hex: null, name: null, quantity: null }])}
          data-testid="add-colour"
        >
          <Plus />
          {colours.length ? "Add another colour" : "Add a colour"}
        </Button>
        {hint && (
          <Text className="text-small-regular text-ui-fg-subtle" data-testid="colour-pieces" aria-live="polite">
            {hint}
          </Text>
        )}
      </div>
      <Text className="text-small-regular text-ui-fg-muted">
        Screen colours differ from yarn. We confirm the shade with you on a swatch.
      </Text>
    </fieldset>
  )
}

function ColourRow({
  n,
  id,
  colour,
  disabled,
  onChange,
  onRemove,
}: {
  n: number
  id: string
  colour: BriefColour
  disabled: boolean
  onChange: (patch: Partial<BriefColour>) => void
  onRemove: () => void
}) {
  const shade = colour.hex ? toHex(colour.hex) : null
  const wrong = !!colour.hex && !shade
  const label = "text-small-regular text-ui-fg-subtle"
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-ui-border-base p-3" data-testid="colour-row">
      <div className="flex items-end gap-3">
        <div className="flex flex-col gap-1">
          <span className={label}>Shade</span>
          <span
            className={`relative block h-10 w-14 shrink-0 overflow-hidden rounded-md border border-ui-border-strong focus-within:shadow-borders-interactive-with-active ${
              shade ? "" : "border-dashed"
            }`}
            style={shade ? { backgroundColor: shade } : undefined}
          >
            {!shade && (
              <span aria-hidden className="absolute inset-0 flex items-center justify-center text-small-regular text-ui-fg-subtle">
                Pick
              </span>
            )}
            <input
              type="color"
              aria-label={`Pick a shade for colour ${n}`}
              disabled={disabled}
              value={shade ?? "#808080"}
              onChange={(e) => onChange({ hex: e.target.value })}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
            />
          </span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <label htmlFor={`${id}-name`} className={label}>
            Name or reference
          </label>
          <Input
            id={`${id}-name`}
            size="base"
            disabled={disabled}
            maxLength={NAME_MAX}
            placeholder="Deep maroon, Pantone 19-1557"
            value={colour.name ?? ""}
            onChange={(e) => onChange({ name: e.target.value || null })}
          />
        </div>
        <IconButton type="button" variant="transparent" size="large" disabled={disabled} onClick={onRemove} aria-label={`Remove colour ${n}`}>
          <XMark />
        </IconButton>
      </div>
      <div className="flex gap-3">
        <div className="flex w-32 flex-col gap-1">
          <label htmlFor={`${id}-hex`} className={label}>
            Colour code
          </label>
          <Input
            id={`${id}-hex`}
            size="base"
            disabled={disabled}
            maxLength={9}
            placeholder="#6b1f2a"
            autoCapitalize="off"
            spellCheck={false}
            aria-invalid={wrong}
            value={colour.hex ?? ""}
            onChange={(e) => onChange({ hex: e.target.value || null })}
            // "6B1F2A" and "#abc" become a full code once she moves on.
            onBlur={() => shade && shade !== colour.hex && onChange({ hex: shade })}
          />
        </div>
        <div className="flex w-24 flex-col gap-1">
          <label htmlFor={`${id}-qty`} className={label}>
            Pieces
          </label>
          <Input
            id={`${id}-qty`}
            size="base"
            type="text"
            inputMode="numeric"
            disabled={disabled}
            maxLength={6}
            value={colour.quantity ?? ""}
            onChange={(e) => onChange({ quantity: Number(e.target.value.replace(/\D/g, "")) || null })}
          />
        </div>
      </div>
      {wrong && (
        <Text className="text-small-regular text-ui-fg-error" role="alert">
          A colour code looks like #6b1f2a. You can also leave it empty and type a name.
        </Text>
      )}
    </div>
  )
}

/** An answer on the review screen: colours with their swatch, the rest in words. */
export function AnswerValue({ q }: { q: BriefQuestion }) {
  if (q.kind === "colours") {
    return (
      <ul className="flex flex-col gap-1" data-testid="colour-answer">
        {readColours(q.answer).map((c, i) => (
          <li key={i} className="flex items-center gap-2">
            <Swatch hex={c.hex} />
            <span className="min-w-0 break-words">{colourText(c)}</span>
          </li>
        ))}
      </ul>
    )
  }
  return <>{answerText(q.kind, q.answer) ?? ""}</>
}
