/**
 * Self-hosted fonts for the shell drawing (jyt#3033, founder 2026-12-24).
 *
 * A shell store links ONE style sheet from this site (`/api/shell-fonts`),
 * which serves the faces from this site too: the visitor's browser never
 * talks to Google. Classic stores never link it, so their fonts are exactly
 * what they were. (next/font was tried first: it declares every face, under
 * its real name, on every page of every store, which changed classic stores'
 * text. This keeps the faces off classic pages entirely.)
 *
 * Only the families below are served; any other name falls back to today's
 * Google Fonts link (theme-styles).
 */

/** Family -> the Google css2 axis spec we fetch (weights each family really has). */
export const SHELL_FONT_SPECS: Record<string, string> = {
  Archivo: "wght@300..800",
  "Bodoni Moda": "wght@400..800",
  "Cormorant Garamond": "wght@300..700",
  "DM Sans": "wght@300..800",
  "DM Serif Display": "wght@400",
  "EB Garamond": "wght@400..800",
  Fraunces: "wght@300..800",
  "Instrument Serif": "wght@400",
  Inter: "wght@300..800",
  Jost: "wght@300..800",
  Karla: "wght@300..800",
  "Libre Baskerville": "wght@400..700",
  Lora: "wght@400..700",
  Manrope: "wght@300..800",
  Montserrat: "wght@300..800",
  "Nunito Sans": "wght@300..800",
  Outfit: "wght@300..800",
  "Playfair Display": "wght@400..800",
  Poppins: "wght@300;400;500;600;700",
  "Space Grotesk": "wght@300..700",
  Syne: "wght@400..800",
  "Work Sans": "wght@300..800",
}

const familyKey = (name: unknown): string | null => {
  if (typeof name !== "string") return null
  const key = name.split(",")[0].replace(/['"]/g, "").trim()
  return key || null
}

export const isSelfHosted = (name: unknown): boolean => {
  const key = familyKey(name)
  return !!key && Object.prototype.hasOwnProperty.call(SHELL_FONT_SPECS, key)
}

/** The CSS stack for a family name (quoted, with a generic fallback). */
export function shellFont(name: unknown): string | null {
  const key = familyKey(name)
  if (!key || !/^[A-Za-z0-9 _-]{1,60}$/.test(key)) return null
  const serif = /serif|garamond|baskerville|bodoni|fraunces|lora|playfair|cormorant/i.test(key) && !/sans/i.test(key)
  return `'${key}', ${serif ? "ui-serif, Georgia, serif" : "ui-sans-serif, system-ui, sans-serif"}`
}

/** The link for the families a shell store uses that we serve, or null. */
export function shellFontHref(names: unknown[]): string | null {
  const keys = Array.from(new Set(names.map(familyKey).filter((k): k is string => !!k && isSelfHosted(k))))
  if (!keys.length) return null
  return `/api/shell-fonts?${keys.map((k) => `family=${encodeURIComponent(k)}`).join("&")}`
}
