/**
 * An order with more than one kind of piece (#2608): the words and checks on
 * its cards. Every price comes from the backend; nothing is priced here.
 * Import-free, so `node --test` can load it.
 */

/** "20 stoles". A title that already starts with its number keeps it once. */
export const partHeading = (title: string, quantity: number): string => {
  const words = title.trim().replace(/^\d+(?:\s*[x×]\s+|\s+)/, "")
  return `${quantity} ${/^[A-Z][a-z]/.test(words) ? words[0].toLowerCase() + words.slice(1) : words}`
}

export type Corner = "top-left" | "top-right" | "bottom-left" | "bottom-right"

/** The corners a text speaks of: "Bottom right" is one, "a bottom corner" is two, "centre" none. */
export const cornersIn = (text: unknown): Corner[] => {
  if (typeof text !== "string") return []
  const has = (re: RegExp) => re.test(text)
  const top = has(/\b(top|upper)\b/i)
  const bottom = has(/\b(bottom|lower)\b/i)
  const left = has(/\bleft\b/i)
  const right = has(/\bright\b/i)
  if (has(/\b(centre|center|middle)\b/i)) return []
  if (!has(/\bcorners?\b/i) && !((top || bottom) && (left || right))) return []
  const rows = top === bottom ? ["top", "bottom"] : [top ? "top" : "bottom"]
  const cols = left === right ? ["left", "right"] : [left ? "left" : "right"]
  return rows.flatMap((r) => cols.map((c) => `${r}-${c}` as Corner))
}

/** "60 × 190 cm" as width and height, the longer side up; null when it has no two numbers. */
export const sizeIn = (text: string | null | undefined): { w: number; h: number } | null => {
  const m = /(\d+(?:\.\d+)?)\s*(?:cm|in|inch|inches|")?\s*[x×*]\s*(\d+(?:\.\d+)?)/i.exec(text ?? "")
  if (!m) return null
  const [a, b] = [Number(m[1]), Number(m[2])]
  return a > 0 && b > 0 ? { w: Math.min(a, b), h: Math.max(a, b) } : null
}

type LineLike = { state: string; choices: { choice_id: string; extra: number | null }[] }

/** Makers whose prices differ, and she has not said which one. */
export const needsMaker = (line: LineLike | undefined, picked: string | null): boolean =>
  !!line &&
  line.state !== "left_out" &&
  !picked &&
  line.choices.length > 1 &&
  new Set(line.choices.map((c) => c.extra)).size > 1

export const isAnswered = (answer: unknown): boolean =>
  answer !== null && answer !== undefined && answer !== "" && !(Array.isArray(answer) && !answer.length)
