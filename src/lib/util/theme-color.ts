/**
 * Theme-colour helpers used by sections that accept a partner-set
 * background colour (trust banner, banner, etc.).
 *
 * Without these, a dark `background_color` ends up rendering with the
 * default dark text — invisible. Partners shouldn't have to set a
 * matching text colour manually; the default should auto-flip based
 * on bg luminance.
 *
 * Partners can still override the choice explicitly via a `text_color`
 * field on the same section.
 */

/**
 * Parse a `#rrggbb` hex into 0-255 channels. Returns null for invalid
 * input (anything other than a 6-char hex with a leading #).
 */
function parseHex(hex: string | undefined | null): { r: number; g: number; b: number } | null {
  if (typeof hex !== "string") return null
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return { r: (n >> 16) & 0xff, g: (n >> 8) & 0xff, b: n & 0xff }
}

/**
 * WCAG relative luminance of a hex colour. 0 = black, 1 = white.
 * Used to decide whether a bg is dark enough to need light text.
 */
export function luminance(hex: string | undefined | null): number {
  const rgb = parseHex(hex)
  if (!rgb) return 1 // unknown → treat as light → keep default text
  const toLinear = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b)
}

/**
 * `true` when the supplied hex bg is dark enough that the default
 * dark-on-light text would be unreadable. Threshold is 0.5 (anything
 * darker than mid-grey).
 */
export function isDarkColor(hex: string | undefined | null): boolean {
  if (!hex) return false
  return luminance(hex) < 0.5
}

/**
 * Pick a text colour for a section with a partner-set background.
 *
 * - If `override` is a hex colour, return it as an inline style.
 * - Otherwise auto-flip to white on dark, default on light. Returns a
 *   Tailwind className for the auto path so it respects the rest of
 *   the site's typography tokens.
 *
 * Caller decides whether to apply `style.color` or `className` — both
 * are returned. Use the one that fits.
 */
export function pickTextColor(
  bg: string | undefined | null,
  override?: string | null
): { className: string; style?: { color: string } } {
  if (typeof override === "string" && override.trim()) {
    return { className: "", style: { color: override } }
  }
  if (isDarkColor(bg)) {
    return { className: "text-white" }
  }
  return { className: "text-ui-fg-base" }
}

/**
 * Same as pickTextColor but returns a slightly-faded variant — for
 * subtitles / supporting copy that should sit one tone below the
 * primary text on the same background.
 */
export function pickSubtitleColor(
  bg: string | undefined | null,
  override?: string | null
): { className: string; style?: { color: string } } {
  if (typeof override === "string" && override.trim()) {
    return { className: "", style: { color: override } }
  }
  if (isDarkColor(bg)) {
    return { className: "text-white/80" }
  }
  return { className: "text-ui-fg-subtle" }
}

/**
 * Colour an AREA of the page (header, footer, a home section) from a
 * partner-picked background and optional text colour.
 *
 * Rather than recolouring each child, this re-points Medusa UI's own
 * colour tokens (`--bg-base`, `--fg-base`, `--fg-subtle`, `--fg-muted`,
 * `--border-base`) for the area. Every `text-ui-fg-*` / `border-ui-*`
 * class inside then follows, with no per-component edits.
 *
 * - No valid bg and no valid text → `undefined` (area keeps the
 *   store-wide colours).
 * - Dark bg and no text override → white text, auto-picked like the banner.
 * - Light bg and no text override → the store-wide text tokens stay.
 */
export function areaColorVars(
  bg: string | undefined | null,
  text?: string | undefined | null
): Record<string, string> | undefined {
  const hasBg = !!parseHex(bg)
  const hasText = !!parseHex(text)
  if (!hasBg && !hasText) return undefined

  const vars: Record<string, string> = {}
  if (hasBg) {
    vars["background-color"] = bg!.trim()
    vars["--bg-base"] = bg!.trim()
  }
  const fg = hasText ? text!.trim() : isDarkColor(bg) ? "#ffffff" : null
  if (fg) {
    vars["color"] = fg
    vars["--fg-base"] = fg
    vars["--fg-subtle"] = `color-mix(in srgb, ${fg} 78%, transparent)`
    vars["--fg-muted"] = `color-mix(in srgb, ${fg} 62%, transparent)`
    vars["--border-base"] = `color-mix(in srgb, ${fg} 18%, transparent)`
  }
  return vars
}

/** `areaColorVars` as a React `style` object (custom properties kept as-is). */
export function areaColorStyle(
  bg: string | undefined | null,
  text?: string | undefined | null
): Record<string, string> | undefined {
  const vars = areaColorVars(bg, text)
  if (!vars) return undefined
  const style: Record<string, string> = {}
  for (const [k, v] of Object.entries(vars)) {
    style[k.startsWith("--") ? k : k.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v
  }
  return style
}

const AREA_VAR_KEYS = [
  "background-color",
  "color",
  "--bg-base",
  "--fg-base",
  "--fg-subtle",
  "--fg-muted",
  "--border-base",
]

/** Live-preview twin of `areaColorStyle`: (re)paint an element in place. */
export function applyAreaColorVars(
  el: HTMLElement,
  bg: string | undefined | null,
  text?: string | undefined | null
) {
  for (const k of AREA_VAR_KEYS) el.style.removeProperty(k)
  const vars = areaColorVars(bg, text)
  if (!vars) return
  for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v)
}

/**
 * Which Medusa UI tokens each theme colour drives, when the store has opted
 * in with `colors.apply_to_store`. Exported so the editor bridge maps a
 * newly-picked colour the same way during live preview.
 *
 * Opt-in, never default: until 2026-12 only `primary` reached the page, and
 * live stores saved colours that would be unreadable if they all applied at
 * once (Sharlho red-on-red, Woven Futures cream-on-white, GOF all black).
 * `secondary` is deliberately unmapped — partners use it as a second brand
 * colour (blue, orange), not as a soft section surface.
 */
export const COLOR_TOKEN_MAP = {
  background: ["--bg-base"],
  text: ["--fg-base"],
  muted: ["--fg-subtle", "--fg-muted"],
  border: ["--border-base"],
  accent: ["--bg-highlight"],
  primary: ["--fg-interactive", "--border-interactive", "--bg-interactive"],
} as const
