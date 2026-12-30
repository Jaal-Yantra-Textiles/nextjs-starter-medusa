/**
 * The buying request list (#2984): works like a cart, kept in this browser.
 * No prices: the shop quotes them. JYT reads titles, options and what may be
 * asked for again from the catalogue, so nothing here is trusted.
 */
export type RequestLine = {
  key: string
  variant_id: string
  handle: string
  title: string
  variant_title: string | null
  thumbnail: string | null
  quantity: number
  note: string
  color: string | null
  /** Extra's key → what was picked. Only extras this piece offers. */
  choices: Record<string, string>
  /** The same extras in words, for the page. */
  extras: { label: string; value: string }[]
}

export const MAX_LINES = 30
export const MAX_QUANTITY = 100_000

export const lineKey = (l: Pick<RequestLine, "variant_id" | "color" | "choices">): string =>
  JSON.stringify([l.variant_id, l.color || "", Object.entries(l.choices).sort(([a], [b]) => (a < b ? -1 : 1))])

export const wholeQuantity = (v: unknown): number => {
  const n = Math.floor(Number(v))
  return Number.isFinite(n) ? Math.min(MAX_QUANTITY, Math.max(1, n)) : 1
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "")

/** PURE: what the browser kept → lines. Anything broken is dropped, never thrown. */
export function readList(raw: string | null | undefined): RequestLine[] {
  let rows: unknown
  try {
    rows = JSON.parse(raw || "[]")
  } catch {
    return []
  }
  if (!Array.isArray(rows)) return []
  return rows
    .filter((r) => r && typeof r === "object" && typeof r.variant_id === "string" && r.variant_id)
    .slice(0, MAX_LINES)
    .map((r) => {
      const choices = Object.fromEntries(
        Object.entries(r.choices && typeof r.choices === "object" ? r.choices : {}).filter(([, v]) => typeof v === "string")
      ) as Record<string, string>
      const line = {
        variant_id: r.variant_id as string,
        handle: text(r.handle, 300),
        title: text(r.title, 300) || "Item",
        variant_title: text(r.variant_title, 300) || null,
        thumbnail: /^https?:\/\//.test(r.thumbnail) ? (r.thumbnail as string) : null,
        quantity: wholeQuantity(r.quantity),
        note: text(r.note, 500),
        color: text(r.color, 120) || null,
        choices,
        extras: (Array.isArray(r.extras) ? r.extras : [])
          .filter((e: any) => typeof e?.label === "string" && typeof e?.value === "string")
          .map((e: any) => ({ label: e.label, value: e.value })),
      }
      return { key: lineKey(line), ...line }
    })
}

/** PURE: the same piece with the same extras adds up; a new note is kept beside the old one. */
export function addLine(list: RequestLine[], line: Omit<RequestLine, "key">): RequestLine[] {
  const key = lineKey(line)
  const at = list.findIndex((l) => l.key === key)
  if (at < 0) return list.length >= MAX_LINES ? list : [...list, { ...line, key, quantity: wholeQuantity(line.quantity) }]
  const old = list[at]
  const note = [old.note, line.note !== old.note ? line.note : ""].filter(Boolean).join("\n").slice(0, 500)
  const merged = { ...old, note, quantity: wholeQuantity(old.quantity + wholeQuantity(line.quantity)) }
  return list.map((l, i) => (i === at ? merged : l))
}

/** PURE: the lines as JYT takes them. No title, no price. */
export const toSend = (list: RequestLine[]) =>
  list.map((l) => ({
    variant_id: l.variant_id,
    quantity: l.quantity,
    note: l.note.trim() || null,
    color: l.color,
    choices: Object.keys(l.choices).length ? l.choices : null,
  }))
