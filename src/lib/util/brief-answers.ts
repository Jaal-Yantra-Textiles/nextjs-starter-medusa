/**
 * The shapes of a brief's colour and choice answers, and how they read
 * (#2608). Import-free, so `node --test` can load it. The backend checks and
 * tidies every answer again when it is saved.
 */

/** One colour: a shade, a typed name or reference, or both; pieces optional. */
export type BriefColour = { hex: string | null; name: string | null; quantity: number | null }

/** A plain option, an option with her note, or her own "Other". */
export type BriefPick = string | { value: string; note: string } | { other: string }

export const MAX_COLOURS = 20
export const NAME_MAX = 120
export const NOTE_MAX = 300

const isObject = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v)

/** "6B1F2A", "#6b1f2a" and "#abc" as "#6b1f2a"; null when it is no colour code. */
export const toHex = (typed: string): string | null => {
  const s = typed.trim().replace(/^#/, "").toLowerCase()
  if (/^[0-9a-f]{6}$/.test(s)) return `#${s}`
  if (/^[0-9a-f]{3}$/.test(s)) return `#${s.replace(/./g, "$&$&")}`
  return null
}

/** "Deep maroon #6b1f2a", "#6b1f2a" or "Undyed" as a colour. */
export const presetColour = (preset: string): BriefColour => {
  const m = /^(.*?)\s*(#[0-9a-f]{6})$/i.exec(preset.trim())
  return m
    ? { hex: m[2].toLowerCase(), name: m[1].trim() || null, quantity: null }
    : { hex: null, name: preset.trim() || null, quantity: null }
}

/** An older answer is one line of text: shown as a colour with that name, so saving again does not lose it. */
export const readColours = (value: unknown): BriefColour[] =>
  (Array.isArray(value) ? value : typeof value === "string" && value.trim() ? [{ name: value.trim() }] : []).filter(isObject).map((c) => ({
    hex: typeof c.hex === "string" ? c.hex : null,
    name: typeof c.name === "string" ? c.name : null,
    quantity: typeof c.quantity === "number" ? c.quantity : null,
  }))

export const colourText = (c: BriefColour): string => {
  const shade = c.name ? (c.hex ? `${c.name} (${c.hex})` : c.name) : c.hex ?? ""
  return shade && c.quantity ? `${shade} × ${c.quantity}` : shade
}

/** Pieces given a colour against the order's quantity. A hint, never a block. */
export const piecesHint = (colours: BriefColour[], quantity: unknown): string | null => {
  const total = colours.reduce((n, c) => n + (c.quantity ?? 0), 0)
  if (!total) return null
  const wanted = Number(quantity)
  const pieces = (n: number) => `${n} ${n === 1 ? "piece" : "pieces"}`
  if (!Number.isFinite(wanted) || wanted <= 0) return `${pieces(total)} given a colour`
  if (total > wanted) return `${pieces(total)} given a colour; your order says ${wanted}`
  return `${total} of ${pieces(wanted)} given a colour`
}

export const readPicks = (value: unknown): BriefPick[] =>
  (Array.isArray(value) ? value : [value]).filter(
    (v) => (typeof v === "string" && v !== "") || (isObject(v) && (typeof v.other === "string" || typeof v.value === "string"))
  ) as BriefPick[]

export const pickedOption = (p: BriefPick): string | null => (typeof p === "string" ? p : "other" in p ? null : p.value)

/** Add or remove an option. A single choice holds one pick at a time. */
export const togglePick = (picks: BriefPick[], option: string, many: boolean): BriefPick[] => {
  if (picks.some((p) => pickedOption(p) === option)) return picks.filter((p) => pickedOption(p) !== option)
  return many ? [...picks, option] : [option]
}

export const toggleOther = (picks: BriefPick[], many: boolean): BriefPick[] => {
  if (picks.some((p) => pickedOption(p) === null)) return picks.filter((p) => pickedOption(p) !== null)
  return many ? [...picks, { other: "" }] : [{ other: "" }]
}

export const setNote = (picks: BriefPick[], option: string, note: string): BriefPick[] =>
  picks.map((p) => (pickedOption(p) === option ? (note ? { value: option, note } : option) : p))

export const setOther = (picks: BriefPick[], other: string): BriefPick[] =>
  picks.map((p) => (pickedOption(p) === null ? { other } : p))

/** A string or number as text; anything else is nothing to read. */
const plain = (v: unknown): string => (typeof v === "string" || typeof v === "number" ? String(v) : "")

/** Any answer in words, or null when there is none. Never "[object Object]". */
export const answerText = (kind: string, answer: unknown): string | null => {
  const one = (v: unknown): string => {
    if (v === null || v === undefined) return ""
    if (typeof v === "boolean") return v ? "Yes" : "No"
    if (typeof v !== "object") return String(v)
    if (kind === "file" && isObject(v)) return plain(v.name)
    if (kind === "colours" && isObject(v)) return colourText(readColours([v])[0])
    if (isObject(v) && typeof v.other === "string") return v.other ? `Other: ${v.other}` : ""
    if (isObject(v) && typeof v.value === "string") return plain(v.note) ? `${v.value} (${plain(v.note)})` : v.value
    return Object.values(v).map(plain).filter(Boolean).join(" ")
  }
  const parts = (Array.isArray(answer) ? answer : [answer]).map(one).filter(Boolean)
  return parts.length ? parts.join(", ") : null
}

/** A colour she can send: a real shade or a name, never a half-typed code. */
const colourReady = (c: BriefColour): boolean => (c.hex ? !!toHex(c.hex) : !!c.name?.trim())

/** What may be saved while she is still choosing: rows without a colour yet are left out. */
export const readyColours = (colours: BriefColour[]): BriefColour[] =>
  colours.filter(colourReady).map((c) => ({ ...c, hex: c.hex ? toHex(c.hex) : null, name: c.name?.trim() || null }))

export type ColourCount = {
  given: number
  needed: number
  /** Every piece has a colour, and every colour a number and a shade or name. */
  ok: boolean
  text: string
}

/** How far the colours of one part are: "5 still to choose", "All 20 chosen", "2 too many". */
export const countColours = (colours: BriefColour[], needed: number): ColourCount => {
  const given = colours.reduce((n, c) => n + (c.quantity ?? 0), 0)
  const count = { given, needed, ok: false }
  if (given < needed) return { ...count, text: `${needed - given} still to choose` }
  if (given > needed) return { ...count, text: `${given - needed} too many` }
  if (colours.some((c) => !c.quantity)) return { ...count, text: "One colour has no number" }
  if (!colours.every(colourReady)) return { ...count, text: "One colour is not picked yet" }
  return { ...count, ok: true, text: `All ${needed} chosen` }
}
