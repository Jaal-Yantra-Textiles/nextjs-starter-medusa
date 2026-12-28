/**
 * The drawing engine (jyt#3033): a store's checked styles -> one style sheet.
 *
 * Only ever called for a store whose drawing is "shell" (see read.ts). Every
 * value that reaches the sheet passes a check here first: a hex colour or a
 * colour role, a px/rem length inside its range, a whole number, or one word
 * from a fixed table. A value that fails is left out, so the sheet can never
 * carry `url()`, `@import`, a selector or a stray brace, whatever is stored.
 *
 * How it draws:
 * - every token becomes a `--sh-*` variable on the scope (the page body, or a
 *   gallery frame);
 * - Medusa UI's own variables (`--bg-base`, `--fg-base`, `--button-inverted`…)
 *   and the old `--theme-*` ones are pointed at the brand, so the existing
 *   pages take the brand without a rewrite;
 * - each component override is a rule on that component's hook: an existing
 *   `data-testid` / `data-theme-section`, or a `data-sh-part` attribute.
 */
import { COLOR_ROLES, isHex } from "./read.ts"
import type { ShellStyles } from "./read.ts"

/* ── checked values ──────────────────────────────────────────────────────── */

const LENGTH = /^(0|\d{1,3}(\.\d{1,3})?(px|rem))$/

function px(v: unknown): number | null {
  if (typeof v !== "string" || !LENGTH.test(v)) return null
  if (v === "0") return 0
  const n = parseFloat(v)
  return v.endsWith("rem") ? n * 16 : n
}

/** A length inside [min, max] px, as written (px or rem), or null. */
export function length(v: unknown, min: number, max: number): string | null {
  const n = px(v)
  return n !== null && n >= min && n <= max ? (v as string) : null
}

/** A hex colour or a role name -> a CSS colour, or null. */
export function color(v: unknown): string | null {
  if (isHex(v)) return v.toLowerCase()
  if (typeof v === "string" && (COLOR_ROLES as readonly string[]).includes(v)) return `var(--sh-${v.replace(/_/g, "-")})`
  return null
}

const word = <T extends Record<string, string>>(table: T, v: unknown): string | null =>
  typeof v === "string" && Object.prototype.hasOwnProperty.call(table, v) ? table[v] : null

const SCALE_SPACE: Record<string, string> = { none: "0px", xs: "4px", sm: "8px", md: "16px", lg: "24px", xl: "40px" }
const SECTION_GAP: Record<string, string> = { none: "0px", xs: "16px", sm: "32px", md: "56px", lg: "88px", xl: "128px" }
const CONTAINER: Record<string, string> = { narrow: "960px", normal: "1440px", wide: "1680px", full: "none" }
const DENSITY: Record<string, string> = { compact: "0.8", comfortable: "1", airy: "1.25" }
const LEADING_BODY: Record<string, string> = { tight: "1.3", normal: "1.5", relaxed: "1.7", loose: "1.9" }
const LEADING_HEAD: Record<string, string> = { tight: "1.05", normal: "1.2", relaxed: "1.35", loose: "1.5" }
const TRACKING: Record<string, string> = { tight: "-0.015em", normal: "0em", wide: "0.04em", wider: "0.12em" }
const CASE: Record<string, string> = { normal: "none", uppercase: "uppercase", capitalize: "capitalize" }
const ALIGN: Record<string, string> = { left: "left", center: "center", right: "right" }
const WEIGHT: Record<string, string> = { "300": "300", "400": "400", "500": "500", "600": "600", "700": "700", "800": "800" }
const FONT: Record<string, string> = { body: "var(--sh-font-body)", heading: "var(--sh-font-heading)" }
export const SHADOW: Record<string, string> = {
  none: "none",
  soft: "0 1px 2px rgba(0,0,0,0.05), 0 1px 3px rgba(0,0,0,0.07)",
  medium: "0 6px 16px -4px rgba(0,0,0,0.12), 0 2px 4px rgba(0,0,0,0.06)",
  strong: "0 18px 40px -8px rgba(0,0,0,0.22), 0 4px 10px rgba(0,0,0,0.08)",
}
const BUTTON_PAD: Record<string, string> = { sm: "0.5rem 0.9rem", md: "0.75rem 1.4rem", lg: "1rem 1.9rem" }
const BUTTON_TEXT: Record<string, string> = { sm: "0.8125rem", md: "0.875rem", lg: "1rem" }
const ASPECT: Record<string, string> = { auto: "auto", square: "1 / 1", portrait: "3 / 4", landscape: "4 / 3" }
const FILTER: Record<string, string> = {
  none: "none",
  grayscale: "grayscale(1)",
  sepia: "sepia(0.55)",
  warm: "sepia(0.22) saturate(1.12)",
  cool: "saturate(0.85) hue-rotate(-8deg)",
}
const HEADER_HEIGHT: Record<string, string> = { compact: "52px", normal: "64px", tall: "84px" }
const DRAWER_WIDTH: Record<string, string> = { narrow: "320px", normal: "420px", wide: "560px" }
const PAGE_WIDTH: Record<string, string> = { narrow: "680px", normal: "860px", wide: "1120px" }
const GRADIENT_DIRECTION: Record<string, string> = { to_bottom: "to bottom", to_right: "to right", diagonal: "135deg" }

/**
 * A scope's gradient settings -> one `linear-gradient(...)`, or null when the
 * store set none. Built only from checked colours, a direction from the table
 * above and a whole-number midpoint: no text from the store reaches the sheet.
 */
export function gradient(own: Record<string, unknown> | undefined): string | null {
  if (!own) return null
  const from = color(own.gradient_from)
  const to = color(own.gradient_to)
  if (!from || !to) return null
  const via = color(own.gradient_via)
  const via2 = via ? color(own.gradient_via_2) : null
  const direction = word(GRADIENT_DIRECTION, own.gradient_direction) ?? "to bottom"
  const m = own.gradient_midpoint
  const hint = !via && typeof m === "number" && Number.isInteger(m) && m >= 20 && m <= 80 ? `${m}%, ` : ""
  return `linear-gradient(${direction}, ${[from, via, via2].filter(Boolean).join(", ")}, ${hint}${to})`
}

const HERO_HEIGHT: Record<string, string> = { short: "48vh", medium: "68vh", tall: "86vh", screen: "100svh" }

/* ── hooks ───────────────────────────────────────────────────────────────── */

/**
 * Where each component lives in the page. Existing test ids and theme-section
 * attributes first, so most pages needed no change at all.
 */
export const COMPONENT_HOOKS: Record<string, string> = {
  header: `[data-theme-section="nav"] header, [data-sh-part~="header"]`,
  announcement: `[data-sh-part~="announcement"]`,
  nav: `[data-theme-section="nav"] nav, [data-sh-part~="nav"]`,
  mobile_menu: `[data-sh-part~="mobile_menu"]`,
  footer: `[data-theme-section="footer"]`,
  cart: `[data-theme-section="cart"]`,
  cart_drawer: `[data-testid="nav-cart-dropdown"], [data-sh-part~="cart_drawer"]`,
  product_card: `[data-testid="product-wrapper"], [data-sh-part~="product_card"]`,
  product_gallery: `[data-sh-part~="product_gallery"]`,
  product_info: `[data-sh-part~="product_info"]`,
  detail_band: `[data-sh-part~="detail_band"]`,
  related_products: `[data-testid="related-products-container"]`,
  collection_page: `[data-sh-page="collection"]`,
  category_page: `[data-sh-page="category"]`,
  search: `[data-sh-page="store"]`,
  account: `[data-testid="account-page"]`,
  checkout: `[data-testid="checkout-container"]`,
  page: `[data-sh-page="page"]`,
  form: `[data-sh-part~="form"]`,
  badge: `[data-sh-part~="badge"]`,
  empty_state: `[data-testid="empty-cart-message"], [data-sh-part~="empty_state"]`,
  hero: `[data-sh-part~="hero"]`,
  collection_card: `[data-sh-part~="collection_card"]`,
  story_card: `[data-sh-part~="story_card"]`,
}

/** Prefix every selector in a comma list with the scope. */
function scoped(scope: string, selectors: string): string {
  return selectors
    .split(",")
    .map((s) => `${scope} ${s.trim()}`)
    .join(", ")
}

/* ── the sheet ───────────────────────────────────────────────────────────── */

export type BuildOptions = {
  /** The element the brand applies to: `body` on a live store, a frame in the gallery. */
  scope?: string
  /** CSS font stacks for the body and heading fonts (from the self-hosted set, or a name). */
  fonts?: { body?: string | null; heading?: string | null }
}

const SCOPE_RULE = /^(body|\.[a-z][a-z0-9-]{0,40}|\[data-sh-brand="[a-z0-9-]{1,40}"\])$/

export function buildShellCss(styles: ShellStyles, options: BuildOptions = {}): string {
  const scope = options.scope && SCOPE_RULE.test(options.scope) ? options.scope : "body"
  const v = styles.values || {}
  const get = (s: string, k: string) => v[s]?.[k]
  const vars: string[] = []
  const rules: string[] = []
  const add = (name: string, value: string | null) => {
    if (value !== null) vars.push(`${name}: ${value};`)
  }

  /* palette: every role, already resolved by the backend */
  for (const role of COLOR_ROLES) {
    const hex = styles.palette[role]
    if (isHex(hex)) add(`--sh-${role.replace(/_/g, "-")}`, hex.toLowerCase())
  }
  /* point the existing systems at the brand */
  vars.push(
    "--theme-primary: var(--sh-primary);",
    "--theme-secondary: var(--sh-secondary);",
    "--theme-background: var(--sh-background);",
    "--theme-text: var(--sh-text);",
    "--theme-accent: var(--sh-accent);",
    "--theme-muted: var(--sh-surface);",
    "--theme-border: var(--sh-border);",
    "--bg-base: var(--sh-background);",
    "--bg-base-hover: var(--sh-surface);",
    "--bg-subtle: var(--sh-surface);",
    "--bg-subtle-hover: var(--sh-surface);",
    "--bg-component: var(--sh-surface);",
    "--bg-field: var(--sh-surface);",
    "--bg-field-component: var(--sh-surface);",
    "--borders-base: 0 0 0 1px var(--sh-border);",
    "--bg-field-hover: var(--sh-surface);",
    "--bg-interactive: var(--sh-primary);",
    "--fg-base: var(--sh-text);",
    "--fg-subtle: var(--sh-text-muted);",
    "--fg-muted: var(--sh-text-muted);",
    "--fg-interactive: var(--sh-link);",
    "--fg-interactive-hover: var(--sh-link);",
    "--fg-error: var(--sh-error);",
    "--border-base: var(--sh-border);",
    "--border-strong: var(--sh-border);",
    "--border-interactive: var(--sh-primary);"
  )

  /* fonts */
  const bodyFont = fontStack(options.fonts?.body)
  const headingFont = fontStack(options.fonts?.heading)
  add("--sh-font-body", bodyFont ?? "inherit")
  add("--sh-font-heading", headingFont ?? "var(--sh-font-body)")
  if (bodyFont) vars.push(`--theme-font-family: ${bodyFont};`)
  if (headingFont) vars.push(`--theme-heading-font-family: ${headingFont};`)

  /* type */
  add("--sh-body-size", length(get("type", "body_size"), 12, 22))
  add("--sh-body-leading", word(LEADING_BODY, get("type", "body_line_height")))
  add("--sh-body-tracking", word(TRACKING, get("type", "body_letter_spacing")))
  const H_RANGE: Record<string, [number, number]> = { 1: [20, 160], 2: [18, 120], 3: [16, 80], 4: [14, 60], 5: [12, 40], 6: [12, 32] }
  /** Largest share of the screen width a heading of each level may take, in vw. */
  const PHONE_CAP: Record<string, number> = { 1: 11, 2: 9, 3: 7, 4: 6, 5: 5.5, 6: 5 }
  for (const level of ["1", "2", "3", "4", "5", "6"]) {
    const [lo, hi] = H_RANGE[level]
    add(`--sh-h${level}`, length(get("type", `h${level}_size`), lo, hi))
  }
  add("--sh-heading-leading", word(LEADING_HEAD, get("type", "heading_line_height")))
  add("--sh-heading-tracking", word(TRACKING, get("type", "heading_letter_spacing")))
  add("--sh-heading-case", word(CASE, get("type", "heading_case")))
  add("--sh-heading-color", color(get("type", "heading_color")))
  add("--sh-label-case", word(CASE, get("type", "label_case")))

  /* space */
  add("--sh-section-gap", word(SECTION_GAP, get("space", "section_gap")))
  add("--sh-container", word(CONTAINER, get("space", "container_width")))
  add("--sh-density", word(DENSITY, get("space", "density")))
  add("--sh-gutter", word(SCALE_SPACE, get("space", "gutter")))

  /* shape */
  add("--sh-radius-button", length(get("shape", "radius_button"), 0, 999))
  add("--sh-radius-card", length(get("shape", "radius_card"), 0, 64))
  add("--sh-radius-image", length(get("shape", "radius_image"), 0, 64))
  add("--sh-radius-input", length(get("shape", "radius_input"), 0, 999))
  add("--sh-border-width", length(get("shape", "border_width"), 0, 8))

  /* shadow */
  add("--sh-shadow-card", word(SHADOW, get("shadow", "card")))
  add("--sh-shadow-button", word(SHADOW, get("shadow", "button")))
  add("--sh-shadow-header", word(SHADOW, get("shadow", "header")))
  add("--sh-shadow-drawer", word(SHADOW, get("shadow", "drawer")))

  /* image */
  add("--sh-image-aspect", word(ASPECT, get("image", "aspect")))
  add("--sh-image-filter", word(FILTER, get("image", "filter")))

  rules.push(`${scope} { ${vars.join(" ")} }`)

  /* ── page base ── */
  const S = (sel: string) => scoped(scope, sel)
  const has = (scopeName: string, key: string, table: Record<string, string>) => word(table, get(scopeName, key)) !== null
  rules.push(
    `${scope} { background-color: var(--sh-background); color: var(--sh-text); font-family: var(--sh-font-body); ${
      length(get("type", "body_size"), 12, 22) ? "font-size: var(--sh-body-size);" : ""
    } ${has("type", "body_line_height", LEADING_BODY) ? "line-height: var(--sh-body-leading);" : ""} ${
      has("type", "body_letter_spacing", TRACKING) ? "letter-spacing: var(--sh-body-tracking);" : ""
    } }`
  )
  rules.push(`${S(".bg-white, .bg-ui-bg-base")} { background-color: var(--sh-background); }`)
  rules.push(`${S(".bg-ui-bg-subtle, .bg-gray-50, .bg-grey-5")} { background-color: var(--sh-surface); }`)
  rules.push(
    `${S("h1, h2, h3, h4, h5, h6, :is(h1, h2, h3, h4, h5, h6)[class]")} { font-family: var(--sh-font-heading); ${
      has("type", "heading_line_height", LEADING_HEAD) ? "line-height: var(--sh-heading-leading);" : ""
    } ${has("type", "heading_letter_spacing", TRACKING) ? "letter-spacing: var(--sh-heading-tracking);" : ""} ${
      has("type", "heading_case", CASE) ? "text-transform: var(--sh-heading-case);" : ""
    } }`
  )
  for (const level of ["1", "2", "3", "4", "5", "6"]) {
    if (length(get("type", `h${level}_size`), 0, 999)) {
      // `.sh-display` headings (the shell heroes) keep their own display size.
      // A size picked on a computer must not run off a phone: it is capped by
      // the screen width (never below the range's own floor).
      rules.push(
        `${S(`h${level}:not(.sh-display), h${level}[class]:not(.sh-display)`)} { font-size: min(var(--sh-h${level}), max(${PHONE_CAP[level]}vw, ${H_RANGE[level][0]}px)); overflow-wrap: break-word; }`
      )
    }
  }
  // One colour for every heading, except a heading that sits on a picture or a
  // coloured band (white by its own class, the footer, the banner, the header).
  if (color(get("type", "heading_color"))) {
    const plain = `:not(.text-white):not(.sh-on-image *):not([data-theme-section="footer"] *):not([data-theme-section="nav"] *):not([data-shell-type="banner"] *):not([data-sh-el="hero-subtitle"])`
    rules.push(`${S(["1", "2", "3", "4", "5", "6"].map((n) => `h${n}${plain}`).join(", "))} { color: var(--sh-heading-color); }`)
  }
  // The classic hero's second line is an <h2>, but it reads as a sentence: it
  // takes the body font and its own size, not the heading font and h2 size.
  rules.push(
    `${S(`h2[data-sh-el="hero-subtitle"][class]`)} { font-family: var(--sh-font-body); font-size: clamp(1rem, 0.85rem + 0.9vw, 1.5rem); line-height: 1.45; letter-spacing: normal; text-transform: none; }`
  )
  if (word(CASE, get("type", "label_case"))) {
    rules.push(`${S(`nav a, label, [data-sh-part~="badge"], .sh-label, [data-theme-section="footer"] a`)} { text-transform: var(--sh-label-case); }`)
  }
  if (word(CONTAINER, get("space", "container_width"))) {
    rules.push(`${S(".content-container, .sh-container")} { max-width: var(--sh-container); }`)
  }
  if (word(SECTION_GAP, get("space", "section_gap")) || word(DENSITY, get("space", "density"))) {
    rules.push(
      `${S("[data-shell-type] + [data-shell-type]")} { margin-top: calc(var(--sh-section-gap, 0px) * var(--sh-density, 1)); }`
    )
  }
  if (word(SCALE_SPACE, get("space", "gutter"))) {
    rules.push(`${S(`[data-testid="products-list"], .sh-grid`)} { column-gap: var(--sh-gutter); row-gap: calc(var(--sh-gutter) * 2); }`)
  }
  if (length(get("shape", "radius_image"), 0, 64)) {
    rules.push(`${S(`[data-testid="product-wrapper"] img, .sh-image, [data-sh-part~="product_gallery"] img`)} { border-radius: var(--sh-radius-image); }`)
    rules.push(`${S(`[data-testid="product-wrapper"] > :first-child, .sh-image-frame`)} { border-radius: var(--sh-radius-image); overflow: hidden; }`)
  }
  if (length(get("shape", "radius_card"), 0, 64)) {
    rules.push(`${S(`.sh-card-frame`)} { border-radius: var(--sh-radius-card); }`)
  }
  if (length(get("shape", "radius_input"), 0, 999)) {
    rules.push(`${S("input:not([type=checkbox]):not([type=radio]), select, textarea")} { border-radius: var(--sh-radius-input); }`)
  }
  if (word(FILTER, get("image", "filter"))) {
    rules.push(`${S(`[data-testid="product-wrapper"] img, .sh-image, [data-sh-part~="product_gallery"] img, [data-sh-part~="hero"] img`)} { filter: var(--sh-image-filter); }`)
  }
  if (word(ASPECT, get("image", "aspect")) && get("image", "aspect") !== "auto") {
    rules.push(`${S(`[data-testid="product-wrapper"] > :first-child`)} { aspect-ratio: var(--sh-image-aspect); padding-top: 0 !important; height: auto; }`)
  }
  const hover = get("image", "hover")
  if (hover === "zoom") {
    rules.push(`${S(`[data-testid="product-wrapper"] img, .sh-card-media img`)} { transition: transform 600ms cubic-bezier(.2,.7,.2,1); }`)
    rules.push(`${S(`a:hover [data-testid="product-wrapper"] img, .sh-card:hover .sh-card-media img`)} { transform: scale(1.045); }`)
  } else if (hover === "fade") {
    rules.push(`${S(`[data-testid="product-wrapper"] img, .sh-card-media img`)} { transition: opacity 400ms ease; }`)
    rules.push(`${S(`a:hover [data-testid="product-wrapper"] img, .sh-card:hover .sh-card-media img`)} { opacity: 0.82; }`)
  }

  /* ── links ── */
  const linkColor = color(get("link", "color"))
  const linkHover = color(get("link", "hover_color"))
  const underline = get("link", "underline")
  const linkWeight = word(WEIGHT, get("link", "weight"))
  const prose = `main p a, [data-sh-page="page"] a, .sh-prose a`
  if (linkColor || linkWeight || underline) {
    rules.push(
      `${S(prose)} { ${linkColor ? `color: ${linkColor};` : ""} ${linkWeight ? `font-weight: ${linkWeight};` : ""} ${
        underline === "always" ? "text-decoration: underline; text-underline-offset: 3px;" : underline ? "text-decoration: none;" : ""
      } }`
    )
  }
  if (linkHover || underline === "hover") {
    rules.push(
      `${S(prose.split(",").map((s) => `${s.trim()}:hover`).join(", "))} { ${linkHover ? `color: ${linkHover};` : ""} ${
        underline === "hover" ? "text-decoration: underline; text-underline-offset: 3px;" : ""
      } }`
    )
  }

  /* ── buttons ── */
  rules.push(...buttonRules(scope, "primary", v.button_primary || {}))
  rules.push(...buttonRules(scope, "secondary", v.button_secondary || {}))
  if (length(get("shape", "radius_button"), 0, 999)) {
    rules.push(
      `${S(`button:not(.no-theme-radius), [role="button"]:not(.no-theme-radius), [data-theme-button]:not(.no-theme-radius), .sh-btn`)} { border-radius: var(--sh-radius-button); }`
    )
  }
  if (word(SHADOW, get("shadow", "button"))) {
    rules.push(`${S(`.sh-btn, button.bg-ui-button-inverted, button.bg-ui-button-neutral`)} { box-shadow: var(--sh-shadow-button) !important; }`)
  }

  /* ── components ── */
  for (const [component, hook] of Object.entries(COMPONENT_HOOKS)) {
    const own = v[component]
    if (!own) continue
    const body = commonDeclarations(own)
    if (body) rules.push(`${S(hook)} { ${body} }`)
  }
  rules.push(...componentRules(scope, v))

  return rules.join("\n")
}

/** A font name from the store's settings -> a quoted stack, or null. */
export function fontStack(name: unknown): string | null {
  if (typeof name !== "string") return null
  // Already a stack built by our own font table (`'Fraunces', 'Fraunces Fallback', serif`)
  if (/^[A-Za-z0-9 ,'_-]{1,200}$/.test(name) && name.includes("'")) return name
  if (!/^[A-Za-z0-9 _-]{1,60}$/.test(name)) return null
  return `'${name.trim()}', ui-sans-serif, system-ui, sans-serif`
}

function commonDeclarations(own: Record<string, unknown>): string {
  const d: string[] = []
  const bg = color(own.background)
  const text = color(own.text)
  const muted = color(own.muted_text)
  const border = color(own.border_color)
  const bw = length(own.border_width, 0, 8)
  const pad = word(SCALE_SPACE, own.padding)
  const font = word(FONT, own.font)
  const kase = word(CASE, own.case)
  const align = word(ALIGN, own.align)
  const radius = length(own.radius, 0, 64)
  const shadow = word(SHADOW, own.shadow)
  if (bg) d.push(`background-color: ${bg};`, `--bg-base: ${bg};`)
  if (text) d.push(`color: ${text};`, `--fg-base: ${text};`, `--sh-local-text: ${text};`)
  if (muted) d.push(`--fg-subtle: ${muted};`, `--fg-muted: ${muted};`)
  if (border) d.push(`border-color: ${border};`, `--border-base: ${border};`)
  if (bw) d.push(`border-width: ${bw};`, "border-style: solid;")
  if (pad) d.push(`padding: ${pad};`)
  if (font) d.push(`font-family: ${font};`)
  if (kase) d.push(`text-transform: ${kase};`)
  if (align) d.push(`text-align: ${align};`)
  if (radius) d.push(`border-radius: ${radius};`, "overflow: hidden;")
  if (shadow) d.push(`box-shadow: ${shadow};`)
  return d.join(" ")
}

function buttonRules(scope: string, which: "primary" | "secondary", b: Record<string, unknown>): string[] {
  const out: string[] = []
  // Primary = Medusa's dark "inverted" button and our own .sh-btn-primary;
  // secondary = Medusa's light "neutral" button and .sh-btn-secondary.
  const medusa = which === "primary" ? "button.bg-ui-button-inverted, a.bg-ui-button-inverted" : "button.bg-ui-button-neutral, a.bg-ui-button-neutral"
  const ours = `.sh-btn-${which}`
  const all = scoped(scope, `${medusa}, ${ours}`)
  // (a second button the store set to "filled" was drawn as an outline: "filled"
  // is now honoured, in the second brand colour, as the backend describes it)
  const style = b.style === "outline" || b.style === "underline" || b.style === "filled" ? b.style : which === "primary" ? "filled" : "outline"
  const filledSecond = which === "secondary" && style === "filled"
  const defFill = which === "primary" ? "var(--sh-primary)" : filledSecond ? "var(--sh-secondary)" : "transparent"
  const defText = which === "primary" ? "var(--sh-on-primary)" : filledSecond ? "var(--sh-on-secondary)" : "var(--sh-text)"
  const fill = color(b.fill) ?? defFill
  const text = color(b.text) ?? (style === "filled" ? defText : which === "primary" ? "var(--sh-primary)" : "var(--sh-text)")
  const border = color(b.border) ?? (style === "outline" ? text : "transparent")
  const hoverFill = color(b.hover_fill)
  const hoverText = color(b.hover_text)
  const kase = word(CASE, b.case)
  const weight = word(WEIGHT, b.weight)
  const size = typeof b.size === "string" && BUTTON_PAD[b.size] ? b.size : null
  const tracking = word(TRACKING, b.letter_spacing)

  const d: string[] = []
  const sweep = style === "filled" ? gradient(b) : null
  // (border-box: the gradient runs under the transparent edge, no seam)
  if (sweep) d.push("background-origin: border-box !important;")
  if (style === "filled") d.push(`background: ${sweep ?? fill} !important;`, `color: ${text} !important;`, `border: var(--sh-border-width, 1px) solid ${border} !important;`)
  if (style === "outline") d.push("background: transparent !important;", `color: ${text} !important;`, `border: var(--sh-border-width, 1.5px) solid ${border} !important;`)
  if (style === "underline")
    d.push(
      "background: transparent !important;",
      `color: ${text} !important;`,
      "border: 0 !important;",
      "box-shadow: none !important;",
      "padding-left: 0 !important; padding-right: 0 !important;",
      "text-decoration: underline; text-underline-offset: 5px;"
    )
  if (kase) d.push(`text-transform: ${kase};`)
  if (weight) d.push(`font-weight: ${weight};`)
  if (tracking) d.push(`letter-spacing: ${tracking};`)
  if (size && style !== "underline") d.push(`padding: ${BUTTON_PAD[size]};`, `font-size: ${BUTTON_TEXT[size]};`, "height: auto;")
  d.push("transition: background-color 180ms ease, color 180ms ease, border-color 180ms ease, transform 180ms ease;")
  out.push(`${all} { ${d.join(" ")} }`)
  // The home blocks' own main button (hero, text + picture, banner, newsletter) takes the gradient too.
  if (sweep && which === "primary")
    out.push(`${scoped(scope, ".sh-btn.bg-theme-primary")} { background-image: ${sweep}; background-origin: border-box; ${color(b.text) ? `color: ${text};` : ""} border-color: transparent; }`)
  // Medusa's buttons draw a gradient sheen in ::after; it fights a flat brand fill.
  out.push(`${scoped(scope, medusa.split(",").map((s) => `${s.trim()}::after`).join(", "))} { background: none !important; box-shadow: none !important; }`)
  const h: string[] = []
  if (hoverFill) h.push(`background: ${hoverFill} !important;`)
  if (hoverText) h.push(`color: ${hoverText} !important;`)
  if (!hoverFill && !hoverText && style === "filled") h.push("filter: brightness(0.94);")
  if (h.length)
    out.push(`${scoped(scope, `${medusa}, ${ours}`.split(",").map((s) => `${s.trim()}:hover`).join(", "))} { ${h.join(" ")} }`)
  return out
}

function componentRules(scope: string, v: Record<string, Record<string, unknown>>): string[] {
  const S = (sel: string) => scoped(scope, sel)
  const out: string[] = []
  const h = v.header || {}
  const height = word(HEADER_HEIGHT, h.height)
  if (height) out.push(`${S(`[data-theme-section="nav"] header, [data-sh-part~="header"]`)} { --sh-header-height: ${height}; min-height: ${height}; }`)
  if (h.divider === false) out.push(`${S(`[data-theme-section="nav"] header, [data-sh-part~="header"]`)} { border-bottom-width: 0 !important; }`)
  if (h.divider === true) out.push(`${S(`[data-theme-section="nav"] header, [data-sh-part~="header"]`)} { border-bottom: var(--sh-border-width, 1px) solid var(--sh-border); }`)
  if (word(SHADOW, (v.shadow || {}).header))
    out.push(`${S(`[data-sh-scrolled="true"] header, [data-sh-scrolled="true"][data-sh-part~="header"]`)} { box-shadow: var(--sh-shadow-header); }`)

  const logo = v.logo || {}
  const LOGO_H: Record<string, string> = { small: "24px", medium: "34px", large: "48px" }
  const logoH = length(logo.max_height, 16, 160) ?? word(LOGO_H, logo.size)
  if (logoH) out.push(`${S(`[data-testid="nav-store-link"] img, .sh-logo img`)} { height: auto; max-height: ${logoH}; width: auto; }`)
  // A shop with no logo picture shows its name: the same setting sizes the name.
  // `--sh-logo-text` is the name in a bar; `--sh-logo-wordmark` is the name set
  // apart under the editorial header, which is a wordmark and so much larger.
  const LOGO_TEXT: Record<string, string> = { small: "1.125rem", medium: "1.5rem", large: "2rem" }
  const LOGO_WORDMARK: Record<string, string> = {
    small: "clamp(1.5rem, 1.1rem + 1.6vw, 2.25rem)",
    medium: "clamp(1.875rem, 1.2rem + 3vw, 3.5rem)",
    large: "clamp(2.25rem, 1.2rem + 4.6vw, 5rem)",
  }
  const logoTextSize = word(LOGO_TEXT, logo.size)
  if (logoTextSize)
    out.push(
      `${S(`[data-testid="nav-store-link"], .sh-logo`)} { --sh-logo-text: ${logoTextSize}; --sh-logo-wordmark: ${word(LOGO_WORDMARK, logo.size)}; }`,
      // the classic bar's name (the shell headers read the variable themselves)
      `${S(`[data-theme-section="nav"] [data-testid="nav-store-link"]:not(.sh-logo):not(.shell-ed-logo)`)} { font-size: ${logoTextSize}; line-height: 1; white-space: nowrap; }`
    )
  const logoText = color(logo.text)
  const logoFont = word(FONT, logo.font)
  const logoCase = word(CASE, logo.case)
  if (logoText || logoFont || logoCase)
    out.push(
      `${S(`[data-testid="nav-store-link"], .sh-logo`)} { ${logoText ? `color: ${logoText};` : ""} ${logoFont ? `font-family: ${logoFont};` : ""} ${
        logoCase ? `text-transform: ${logoCase};` : ""
      } }`
    )

  const nav = v.nav || {}
  const navHover = color(nav.hover_text)
  const navWeight = word(WEIGHT, nav.weight)
  const gap = word(SCALE_SPACE, nav.link_gap)
  if (navWeight) out.push(`${S(`[data-theme-section="nav"] nav a, .sh-nav a`)} { font-weight: ${navWeight}; }`)
  if (navHover) out.push(`${S(`[data-theme-section="nav"] nav a:hover, .sh-nav a:hover`)} { color: ${navHover}; }`)
  if (gap) out.push(`${S(`.sh-nav-links`)} { column-gap: ${gap}; }`)
  if (nav.link_style === "underline")
    out.push(`${S(`.sh-nav-links > li > a, .sh-nav-links > li > button`)} { text-decoration: underline; text-underline-offset: 5px; text-decoration-thickness: 1px; }`)
  if (nav.link_style === "marker")
    out.push(
      `${S(`.sh-nav-links > li > a, .sh-nav-links > li > button`)} { background-image: linear-gradient(currentColor, currentColor); background-size: 0% 1px; background-repeat: no-repeat; background-position: 0 100%; transition: background-size 260ms ease; padding-bottom: 2px; }`,
      `${S(`.sh-nav-links > li > a:hover, .sh-nav-links > li > button:hover, .sh-nav-links > li > [aria-current="page"]`)} { background-size: 100% 1px; }`
    )
  const dd = color(nav.dropdown_background)
  if (dd) out.push(`${S(`.sh-dropdown, .sh-mega-panel`)} { background-color: ${dd}; }`)

  const mm = v.mobile_menu || {}
  if (mm.side === "right") out.push(`${S(`[data-sh-part~="mobile_menu"]`)} { --sh-drawer-side: right; }`)

  const footer = v.footer || {}
  const fLink = color(footer.link_color)
  if (fLink) out.push(`${S(`[data-theme-section="footer"] a`)} { color: ${fLink}; }`)
  // The small print (copyright line, column lists) is drawn in the "muted"
  // colour. On a footer with its own text colour and no muted one, that muted
  // colour is the PAGE's, which can vanish on a coloured footer: follow the
  // footer's text instead.
  const fText = color(footer.text)
  const fMuted = color(footer.muted_text)
  if (fText && !fMuted)
    out.push(`${S(`[data-theme-section="footer"]`)} { --fg-subtle: color-mix(in srgb, ${fText} 86%, transparent); --fg-muted: color-mix(in srgb, ${fText} 78%, transparent); }`)
  // A field in the footer has its own (light) fill: its hint text keeps the
  // page's muted colour, not the footer's (white hint on a white field).
  if (fText || fMuted)
    out.push(`${S(`[data-theme-section="footer"] input, [data-theme-section="footer"] select, [data-theme-section="footer"] textarea`)} { --fg-subtle: var(--sh-text-muted); --fg-muted: var(--sh-text-muted); }`)
  const fCols = Number.isInteger(footer.columns) && (footer.columns as number) >= 1 && (footer.columns as number) <= 4 ? footer.columns : null
  if (fCols) out.push(`${S(`.sh-footer-columns`)} { grid-template-columns: repeat(${fCols}, minmax(0, 1fr)); }`)

  const cart = v.cart || {}
  const cartSummary = color(cart.summary_background)
  if (cartSummary) out.push(`${S(`[data-theme-section="cart"] [data-sh-part~="cart_summary"]`)} { background-color: ${cartSummary}; padding: 1.5rem; }`)
  const drawer = v.cart_drawer || {}
  const dw = word(DRAWER_WIDTH, drawer.width)
  if (dw) out.push(`${S(`[data-testid="nav-cart-dropdown"], [data-sh-part~="cart_drawer"]`)} { width: ${dw} !important; max-width: 100vw; }`)
  if (drawer.side === "left") out.push(`${S(`[data-testid="nav-cart-dropdown"]`)} { left: 0; right: auto; }`)

  const card = v.product_card || {}
  const tSize = length(card.title_size, 12, 32)
  const pSize = length(card.price_size, 12, 32)
  if (tSize) out.push(`${S(`[data-testid="product-title"], .sh-card-title`)} { font-size: ${tSize}; }`)
  if (pSize) out.push(`${S(`[data-testid="price"], [data-testid="product-wrapper"] [data-testid*="price"], .sh-card-price`)} { font-size: ${pSize}; }`)
  if (word(SHADOW, (v.shadow || {}).card))
    out.push(`${S(`[data-sh-card="bordered"], [data-sh-card="raised"]`)} { box-shadow: var(--sh-shadow-card); }`)
  const cardVariant = card.variant
  if (cardVariant === "minimal")
    out.push(
      `${S(`[data-testid="product-wrapper"] > div:last-child`)} { flex-direction: column; gap: 2px; margin-top: 0.75rem; }`
    )
  if (cardVariant === "bordered")
    out.push(
      `${S(`[data-testid="product-wrapper"]`)} { border: var(--sh-border-width, 1px) solid var(--sh-border); border-radius: var(--sh-radius-card, 0px); padding: 0.75rem; background: var(--sh-surface); }`
    )
  if (cardVariant === "overlay")
    out.push(
      `${S(`[data-testid="product-wrapper"]`)} { position: relative; }`,
      `${S(`[data-testid="product-wrapper"] > div:last-child`)} { position: absolute; inset: auto 0 0 0; margin: 0; padding: 0.75rem 1rem; background: linear-gradient(to top, rgba(0,0,0,0.55), transparent); --fg-base: #fff; --fg-subtle: #fff; --fg-muted: rgba(255,255,255,0.85); --fg-interactive: #fff; color: #fff; }`
    )

  const pi = v.product_info || {}
  const piTitle = length(pi.title_size, 16, 72)
  const piPrice = length(pi.price_size, 12, 48)
  if (piTitle) out.push(`${S(`[data-testid="product-title"]:is(h1, h2), [data-sh-part~="product_info"] h1, [data-sh-part~="product_info"] h2`)} { font-size: ${piTitle}; }`)
  if (piPrice) out.push(`${S(`[data-testid="product-price"]`)} { font-size: ${piPrice}; }`)

  const listingCols = (key: string, hook: string) => {
    const c = v[key]?.columns
    if (Number.isInteger(c) && (c as number) >= 2 && (c as number) <= 5)
      out.push(`@media (min-width: 1024px) { ${S(`${hook} [data-testid="products-list"]`)} { grid-template-columns: repeat(${c}, minmax(0, 1fr)); } }`)
  }
  listingCols("collection_page", `[data-sh-page="collection"]`)
  listingCols("category_page", `[data-sh-page="category"]`)
  listingCols("search", `[data-sh-page="store"]`)
  const rc = v.related_products?.columns
  if (Number.isInteger(rc) && (rc as number) >= 2 && (rc as number) <= 5)
    out.push(`@media (min-width: 1024px) { ${S(`[data-testid="related-products-container"] ul`)} { grid-template-columns: repeat(${rc}, minmax(0, 1fr)); } }`)

  const checkout = v.checkout || {}
  const coSummary = color(checkout.summary_background)
  if (coSummary) out.push(`${S(`[data-testid="checkout-container"] [data-sh-part~="checkout_summary"]`)} { background-color: ${coSummary}; padding: 1.5rem; }`)

  const page = v.page || {}
  const pw = word(PAGE_WIDTH, page.max_width)
  if (pw) out.push(`${S(`[data-sh-page="page"] .sh-prose, [data-sh-page="page"] > header`)} { max-width: ${pw}; margin-left: auto; margin-right: auto; }`)

  const form = v.form || {}
  const focus = color(form.focus_color)
  if (focus) out.push(`${S(`input:focus, select:focus, textarea:focus`)} { outline: 2px solid ${focus}; outline-offset: 1px; border-color: ${focus}; }`)
  const formCommon = commonDeclarations(form)
  if (formCommon) out.push(`${S(`input:not([type=checkbox]):not([type=radio]):not([type=hidden]), select, textarea`)} { ${formCommon} }`)

  const loading = v.loading || {}
  const lc = color(loading.color)
  if (lc) out.push(`${S(`.animate-pulse, [data-sh-part~="loading"]`)} { --sh-loading: ${lc}; }`, `${S(`.animate-pulse .bg-gray-100, .animate-pulse .bg-ui-bg-subtle, [data-sh-part~="loading"] .sh-skel`)} { background-color: ${lc}; opacity: 0.25; }`)

  const hero = v.hero || {}
  const hh = word(HERO_HEIGHT, hero.height)
  if (hh) out.push(`${S(`[data-sh-part~="hero"]`)} { min-height: ${hh}; }`)
  // The hero's background as a gradient. A hero picture, where there is one, covers it.
  const heroSweep = gradient(hero)
  if (heroSweep) out.push(`${S(`[data-sh-part~="hero"], [data-sh-el="hero-surface"]`)} { background-image: ${heroSweep}; }`)
  return out
}
