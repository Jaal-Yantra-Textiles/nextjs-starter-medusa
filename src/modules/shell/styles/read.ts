/**
 * The store's deep styles (jyt#3033), as the backend ships them under
 * `theme.shell.styles`: `{ drawing, values: { scope: { key: value } }, palette }`.
 *
 * `readShellStyles` is the ONE switch for the new drawing. It returns null for
 * every store whose drawing is not exactly "shell" — no styles, `classic`, a
 * missing shell, or anything malformed — and every caller draws today's look
 * when it gets null. That is what keeps classic stores unchanged.
 *
 * The backend has already checked every value; this file checks them again on
 * the way in, so nothing but a hex colour, a role name, a bounded length or a
 * word from a short list can ever reach a style sheet.
 */

export const COLOR_ROLES = [
  "background",
  "surface",
  "text",
  "text_muted",
  "primary",
  "on_primary",
  "secondary",
  "on_secondary",
  "accent",
  "border",
  "link",
  "sale",
  "success",
  "error",
] as const
export type ColorRole = (typeof COLOR_ROLES)[number]

/** The backend's defaults (styles.ts DEFAULT_PALETTE), for a role it left out. */
export const DEFAULT_PALETTE: Record<ColorRole, string> = {
  background: "#ffffff",
  surface: "#ffffff",
  text: "#111827",
  text_muted: "#6b7280",
  primary: "#7c3aed",
  on_primary: "#ffffff",
  secondary: "#111827",
  on_secondary: "#ffffff",
  accent: "#f59e0b",
  border: "#e5e7eb",
  link: "#111827",
  sale: "#b91c1c",
  success: "#15803d",
  error: "#b91c1c",
}

export type StyleValues = Record<string, Record<string, unknown>>

export type ShellStyles = {
  values: StyleValues
  palette: Record<ColorRole, string>
}

const HEX = /^#[0-9a-fA-F]{6}$/
const SCOPE_OR_KEY = /^[a-z][a-z0-9_]{0,39}$/

export const isHex = (v: unknown): v is string => typeof v === "string" && HEX.test(v)

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v)

export function readShellStyles(theme: unknown): ShellStyles | null {
  const styles = (theme as any)?.shell?.styles
  if (!isPlainObject(styles) || styles.drawing !== "shell") return null

  const palette = { ...DEFAULT_PALETTE }
  if (isPlainObject(styles.palette)) {
    for (const role of COLOR_ROLES) {
      const v = styles.palette[role]
      if (isHex(v)) palette[role] = v.toLowerCase()
    }
  }

  const values: StyleValues = {}
  if (isPlainObject(styles.values)) {
    for (const scope of Object.keys(styles.values)) {
      const group = styles.values[scope]
      if (!SCOPE_OR_KEY.test(scope) || !isPlainObject(group)) continue
      const kept: Record<string, unknown> = {}
      for (const key of Object.keys(group)) {
        const v = group[key]
        if (!SCOPE_OR_KEY.test(key)) continue
        if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") kept[key] = v
      }
      values[scope] = kept
    }
  }
  return { values, palette }
}

/** A plain-text style (headings and messages), never used in CSS. */
export function styleText(styles: ShellStyles | null, scope: string, key: string, max = 300): string | null {
  const v = styles?.values?.[scope]?.[key]
  if (typeof v !== "string") return null
  const t = v.trim()
  return t ? t.slice(0, max) : null
}

/** A word from a fixed list, or null. */
export function styleWord<T extends string>(
  styles: ShellStyles | null,
  scope: string,
  key: string,
  allowed: readonly T[]
): T | null {
  const v = styles?.values?.[scope]?.[key]
  return typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : null
}

export function styleFlag(styles: ShellStyles | null, scope: string, key: string): boolean | null {
  const v = styles?.values?.[scope]?.[key]
  return typeof v === "boolean" ? v : null
}

export function styleInt(styles: ShellStyles | null, scope: string, key: string, min: number, max: number): number | null {
  const v = styles?.values?.[scope]?.[key]
  return Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : null
}
