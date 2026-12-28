/**
 * Shell drawing (jyt#3033): what the backend ships under `theme.shell`
 * (`toStorefrontShell` in the backend's storefront-shell core).
 */
export type ShellElement = {
  id: string
  type: string
  variant?: string
  settings: Record<string, unknown>
  /** The same settings where today's components look for them in the theme. */
  legacy_theme?: Record<string, any>
}

export type ShellPage = {
  id: string
  slug: string
  title: string
  seo?: { title?: string; description?: string }
  elements: ShellElement[]
}

export type StorefrontShell = {
  schema_version: number
  home: ShellElement[]
  pages: ShellPage[]
}

export function readShell(theme: any): StorefrontShell | null {
  const shell = theme?.shell
  if (!shell || shell.schema_version !== 1 || !Array.isArray(shell.home)) return null
  return { schema_version: 1, home: shell.home, pages: Array.isArray(shell.pages) ? shell.pages : [] }
}

/** Lay one element's old-theme piece over the theme: objects merge, everything else replaces. */
export function overlay<T>(base: T, over: any): T {
  if (!over || typeof over !== "object" || Array.isArray(over)) return over === undefined ? base : over
  const out: any = base && typeof base === "object" && !Array.isArray(base) ? { ...(base as any) } : {}
  for (const key of Object.keys(over)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") continue
    out[key] = overlay(out[key], over[key])
  }
  return out
}
