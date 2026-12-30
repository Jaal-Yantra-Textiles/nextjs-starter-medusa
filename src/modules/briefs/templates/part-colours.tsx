"use client"

import { Minus, Plus } from "@medusajs/icons"
import { Button, IconButton, Input, Text } from "@medusajs/ui"
import { useLayoutEffect, useRef, useState } from "react"

import type { BriefQuestion } from "@lib/data/briefs"
import { countColours, MAX_COLOURS, NAME_MAX, presetColour, readColours, toHex, type BriefColour } from "@lib/util/brief-answers"

/** Minus, a number she can type, plus. */
export function Stepper({
  value,
  min = 0,
  disabled,
  label,
  onChange,
}: {
  value: number | null
  min?: number
  disabled?: boolean
  label: string
  onChange: (n: number | null) => void
}) {
  const step = "h-10 w-10 shrink-0"
  return (
    <div className="flex shrink-0 items-center gap-1">
      <IconButton type="button" size="large" className={step} disabled={disabled || (value !== null && value <= min)} onClick={() => onChange(Math.max(min, (value ?? 0) - 1))} aria-label={`One less: ${label}`}>
        <Minus />
      </IconButton>
      <input
        type="text"
        inputMode="numeric"
        maxLength={5}
        disabled={disabled}
        aria-label={label}
        className="h-10 w-12 rounded-md border border-ui-border-base bg-ui-bg-field text-center text-base-semi tabular-nums focus:border-ui-border-interactive focus:outline-none disabled:opacity-70"
        value={value ?? ""}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "")
          onChange(digits ? Number(digits) : null)
        }}
      />
      <IconButton type="button" size="large" className={step} disabled={disabled} onClick={() => onChange((value ?? 0) + 1)} aria-label={`One more: ${label}`}>
        <Plus />
      </IconButton>
    </div>
  )
}

/** The shade; with `onPick` it is also the colour picker, which `open` shows at once. */
function Swatch({
  hex,
  label,
  disabled,
  open,
  onPick,
}: {
  hex: string | null
  label: string
  disabled?: boolean
  open?: boolean
  onPick?: (hex: string) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  // Still inside her tap on "Add a colour", so the browser lets the picker open.
  useLayoutEffect(() => {
    if (!open) return
    try {
      input.current?.showPicker()
    } catch {
      // An older browser: the row's own "Pick a colour" opens it.
    }
    // Only when the row appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <span
      className={`no-theme-radius relative block shrink-0 overflow-hidden rounded-full border border-ui-border-strong focus-within:shadow-borders-interactive-with-active ${
        onPick ? "h-10 w-10" : "h-7 w-7"
      } ${hex ? "" : "border-dashed"}`}
      style={hex ? { backgroundColor: hex } : undefined}
    >
      {onPick && !hex && (
        <span aria-hidden className="absolute inset-0 flex items-center justify-center text-ui-fg-subtle">
          <Plus />
        </span>
      )}
      {onPick && (
        <input
          ref={input}
          type="color"
          aria-label={label}
          disabled={disabled}
          value={hex ?? "#808080"}
          onChange={(e) => onPick(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
        />
      )}
    </span>
  )
}

/** One colour of hers: the picker first; a name or code only if she wants one. */
function OwnColour({ n, colour, open, disabled, onChange }: { n: number; colour: BriefColour; open: boolean; disabled: boolean; onChange: (patch: Partial<BriefColour>) => void }) {
  const [typing, setTyping] = useState(false)
  const shade = colour.hex ? toHex(colour.hex) : null
  const picker = useRef<HTMLSpanElement>(null)
  const showPicker = () => {
    const input = picker.current?.querySelector("input")
    try {
      input?.showPicker()
    } catch {
      input?.click()
    }
  }
  return (
    <>
      <span ref={picker} className="shrink-0">
        <Swatch
          hex={shade}
          label={`Pick the shade of ${colour.name || colour.hex || `colour ${n}`}`}
          disabled={disabled}
          open={open}
          onPick={(hex) => onChange({ hex })}
        />
      </span>
      <span className="min-w-0 flex-1">
        {shade || colour.name || typing ? (
          <Input
            size="base"
            aria-label={`Name of colour ${n}`}
            placeholder={shade ? "Name it, if you like" : "Name or code"}
            disabled={disabled}
            autoFocus={typing && !shade}
            maxLength={NAME_MAX}
            value={colour.name ?? ""}
            onChange={(e) => onChange({ name: e.target.value || null })}
          />
        ) : (
          <span className="flex flex-col items-start">
            <button type="button" disabled={disabled} onClick={showPicker} className="min-h-[32px] text-left text-base-semi text-ui-fg-interactive" data-testid="pick-colour">
              Pick a colour
            </button>
            <button type="button" disabled={disabled} onClick={() => setTyping(true)} className="min-h-[32px] text-left text-small-regular text-ui-fg-subtle underline" data-testid="type-colour">
              or type a name or code
            </button>
          </span>
        )}
      </span>
    </>
  )
}

/**
 * The colours of one part of the order: how many pieces in each, a bar that
 * fills up, and what is still to choose.
 */
export default function PartColours({
  q,
  value,
  needed,
  disabled,
  onChange,
}: {
  q: BriefQuestion
  value: unknown
  /** Pieces in this part. */
  needed: number
  disabled: boolean
  onChange: (v: BriefColour[]) => void
}) {
  const colours = readColours(value)
  const count = countColours(colours, needed)
  const presets = (q.options ?? []).map(presetColour)
  const same = (a: BriefColour, b: BriefColour) => a.hex === b.hex && (a.name ?? "") === (b.name ?? "")
  const full = colours.length >= MAX_COLOURS
  const set = (i: number, patch: Partial<BriefColour>) => onChange(colours.map((c, n) => (n === i ? { ...c, ...patch } : c)))
  const drop = (i: number) => onChange(colours.filter((_, n) => n !== i))
  const wide = Math.max(needed, count.given, 1)
  /** The row she just added: its picker opens by itself. */
  const added = useRef<number | null>(null)

  return (
    <fieldset className="flex min-w-0 flex-col gap-3" data-testid="part-colours">
      <legend className="contents">
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-base-semi">
            {q.label}
            {q.required ? <span className="text-ui-fg-error"> *</span> : null}
          </span>
          <span
            className={`shrink-0 text-small-semi ${count.ok ? "text-ui-tag-green-text" : count.given > needed ? "text-ui-fg-error" : "text-ui-fg-subtle"}`}
            aria-live="polite"
            data-testid="colour-count"
          >
            {count.text}
          </span>
        </span>
      </legend>
      <div aria-hidden className="no-theme-radius flex h-3 overflow-hidden rounded-full border border-ui-border-base bg-ui-bg-subtle">
        {colours.map((c, i) => (
          <span key={i} className="block h-full border-r border-ui-border-base last:border-r-0" style={{ width: `${((c.quantity ?? 0) / wide) * 100}%`, backgroundColor: (c.hex && toHex(c.hex)) || "var(--bg-base)" }} />
        ))}
      </div>
      {q.help && <Text className="text-small-regular text-ui-fg-muted">{q.help}</Text>}

      {colours.map((c, i) => {
        const listed = presets.some((p) => same(p, c))
        const name = c.name || c.hex || `colour ${i + 1}`
        return (
          <div key={i} className="flex items-center gap-3" data-testid="part-colour-row">
            {listed ? (
              <>
                <Swatch hex={c.hex ? toHex(c.hex) : null} label="" />
                <span className="min-w-0 flex-1 break-words text-base-regular">{c.name ?? c.hex}</span>
              </>
            ) : (
              <OwnColour n={i + 1} colour={c} open={added.current === i} disabled={disabled} onChange={(patch) => set(i, patch)} />
            )}
            {/* Down from one takes the colour off. */}
            <Stepper value={c.quantity} disabled={disabled} label={`Pieces in ${name}`} onChange={(n) => (n === 0 ? drop(i) : set(i, { quantity: n }))} />
          </div>
        )
      })}

      {!disabled && (
        <div className="flex flex-wrap items-center gap-2" data-testid="part-colour-presets">
          {presets
            .filter((p) => !colours.some((c) => same(c, p)))
            .map((p, i) => (
              <button
                key={i}
                type="button"
                disabled={full}
                onClick={() => onChange([...colours, { ...p, quantity: 1 }])}
                className="no-theme-radius inline-flex min-h-[44px] items-center gap-2 rounded-full border border-ui-border-base bg-ui-bg-base pl-2 pr-4 text-small-regular hover:border-ui-border-strong"
              >
                <Swatch hex={p.hex} label="" />
                {p.name ?? p.hex}
              </button>
            ))}
          {!q.only_listed && (
            <Button
              type="button"
              variant="transparent"
              disabled={full}
              onClick={() => {
                added.current = colours.length
                onChange([...colours, { hex: null, name: null, quantity: 1 }])
              }}
              data-testid="own-colour"
            >
              <Plus />
              {presets.length ? "Your own colour" : colours.length ? "Add another colour" : "Add a colour"}
            </Button>
          )}
        </div>
      )}
    </fieldset>
  )
}
