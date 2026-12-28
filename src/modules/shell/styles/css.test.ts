// The drawing engine (jyt#3033). Node's own runner:
//   node --test src/modules/shell/styles/css.test.ts
import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { buildShellCss, color, fontStack, gradient, length } from "./css.ts"
import { DEFAULT_PALETTE, readShellStyles, styleText, styleWord } from "./read.ts"

const shellTheme = (values: Record<string, Record<string, unknown>> = {}, palette: Record<string, string> = {}) => ({
  colors: { primary: "#5b3462" },
  shell: { schema_version: 1, home: [], pages: [], styles: { drawing: "shell", values, palette } },
})

describe("readShellStyles: the switch", () => {
  it("is off for every store that did not turn on the shell drawing", () => {
    const off = [
      undefined,
      null,
      {},
      { colors: { primary: "#000000" } },
      { shell: { schema_version: 1, home: [], pages: [] } },
      { shell: { styles: {} } },
      { shell: { styles: { drawing: "classic", values: { palette: { text: "#000000" } } } } },
      { shell: { styles: { drawing: "SHELL" } } },
      { shell: { styles: { drawing: ["shell"] } } },
      { shell: { styles: "shell" } },
      { shell: { styles: { values: { header: { background: "#000000" } } } } },
    ]
    for (const theme of off) assert.equal(readShellStyles(theme), null, JSON.stringify(theme))
  })

  it("is on only for drawing exactly 'shell'", () => {
    const s = readShellStyles(shellTheme())
    assert.ok(s)
    assert.deepEqual(s!.palette, DEFAULT_PALETTE)
  })

  it("keeps hex palette roles, drops anything else", () => {
    const s = readShellStyles(
      shellTheme({}, { primary: "#5B3462", text: "red", background: "#fff", link: "#12345g", nope: "#000000" } as any)
    )!
    assert.equal(s.palette.primary, "#5b3462")
    assert.equal(s.palette.text, DEFAULT_PALETTE.text)
    assert.equal(s.palette.background, DEFAULT_PALETTE.background)
    assert.equal(s.palette.link, DEFAULT_PALETTE.link)
    assert.equal((s.palette as any).nope, undefined)
  })

  it("drops objects, arrays and odd keys from the values", () => {
    const s = readShellStyles(
      shellTheme({
        header: { background: "#000000", sticky: true, bad: { x: 1 } as any, list: [1] as any, "x}y": "1px" },
        "__proto__": { polluted: "yes" } as any,
        "Bad Scope": { a: "b" },
      })
    )!
    assert.deepEqual(s.values.header, { background: "#000000", sticky: true })
    assert.equal(({} as any).polluted, undefined)
    assert.equal(s.values["Bad Scope"], undefined)
  })

  it("reads words and text safely", () => {
    const s = readShellStyles(shellTheme({ cart: { heading: "  Your bag  " }, header: { height: "tall" } }))
    assert.equal(styleText(s, "cart", "heading"), "Your bag")
    assert.equal(styleText(s, "cart", "missing"), null)
    assert.equal(styleText(null, "cart", "heading"), null)
    assert.equal(styleWord(s, "header", "height", ["compact", "normal", "tall"] as const), "tall")
    assert.equal(styleWord(s, "header", "height", ["compact"] as const), null)
  })
})

describe("value checks", () => {
  it("lengths: px or rem in range only", () => {
    assert.equal(length("16px", 12, 22), "16px")
    assert.equal(length("1.25rem", 12, 22), "1.25rem")
    assert.equal(length("0", 0, 8), "0")
    assert.equal(length("40px", 12, 22), null)
    assert.equal(length("10vw", 0, 999), null)
    assert.equal(length("calc(1px)", 0, 999), null)
    assert.equal(length("16px;}", 0, 999), null)
    assert.equal(length(16, 0, 999), null)
  })
  it("colours: hex or role only", () => {
    assert.equal(color("#AABBCC"), "#aabbcc")
    assert.equal(color("text_muted"), "var(--sh-text-muted)")
    assert.equal(color("red"), null)
    assert.equal(color("#abc"), null)
    assert.equal(color("url(x)"), null)
    assert.equal(color("var(--x)"), null)
  })
  it("fonts: a plain name becomes a quoted stack; braces and semicolons never pass", () => {
    assert.match(fontStack("Fraunces")!, /^'Fraunces', /)
    assert.equal(fontStack("x;} body{color:red"), null)
    assert.equal(fontStack("x\"), url(evil)"), null)
    assert.equal(fontStack(42), null)
  })
})

describe("buildShellCss", () => {
  const hostile = [
    "url(https://evil.example/x.png)",
    "red; } body { display:none",
    "@import 'x'",
    "</style><script>alert(1)</script>",
    "expression(alert(1))",
    "#123456; background:url(x)",
    "16px}",
    "var(--x)",
  ]

  it("never lets a hostile value into the sheet, whatever the key", () => {
    const values: Record<string, Record<string, unknown>> = {}
    const scopes = [
      "palette", "type", "space", "shape", "shadow", "button_primary", "button_secondary", "link", "image",
      "header", "logo", "nav", "mobile_menu", "footer", "cart", "cart_drawer", "product_card", "product_info",
      "related_products", "collection_page", "checkout", "page", "form", "loading", "hero", "empty_state",
    ]
    const keys = [
      "background", "text", "muted_text", "border_color", "border_width", "padding", "font", "case", "align", "radius",
      "shadow", "fill", "border", "hover_fill", "hover_text", "size", "weight", "letter_spacing", "style", "color",
      "hover_color", "underline", "aspect", "hover", "filter", "body_size", "h1_size", "section_gap", "container_width",
      "radius_button", "radius_image", "height", "max_height", "link_color", "summary_background", "width", "title_size",
      "price_size", "variant", "columns", "max_width", "focus_color", "card", "header", "heading", "title", "body",
    ]
    for (const bad of hostile) {
      for (const s of scopes) {
        values[s] = {}
        for (const k of keys) values[s][k] = bad
      }
      const css = buildShellCss(readShellStyles(shellTheme(values))!)
      assert.ok(!/url\(|@import|<\/style|<script|expression\(|display:none|evil/i.test(css), `leaked: ${bad}`)
      // braces stay balanced: no value closed a rule early
      assert.equal((css.match(/{/g) || []).length, (css.match(/}/g) || []).length)
    }
  })

  it("never writes text settings (headings, messages) into the sheet", () => {
    const css = buildShellCss(
      readShellStyles(shellTheme({ cart: { heading: "Bag-of-wonders" }, empty_state: { title: "Nothing-here-yet" } }))!
    )
    assert.ok(!css.includes("Bag-of-wonders"))
    assert.ok(!css.includes("Nothing-here-yet"))
  })

  it("draws the palette and points Medusa's and the old theme's variables at it", () => {
    const css = buildShellCss(readShellStyles(shellTheme({}, { background: "#f4efe6", text: "#2a1f2d", primary: "#5b3462" }))!)
    assert.match(css, /--sh-background: #f4efe6;/)
    assert.match(css, /--sh-text: #2a1f2d;/)
    assert.match(css, /--bg-base: var\(--sh-background\);/)
    assert.match(css, /--fg-base: var\(--sh-text\);/)
    assert.match(css, /--theme-primary: var\(--sh-primary\);/)
  })

  it("maps tokens to their variables", () => {
    const css = buildShellCss(
      readShellStyles(
        shellTheme({
          type: { h1_size: "72px", heading_case: "uppercase", body_size: "15px" },
          space: { container_width: "wide", section_gap: "lg" },
          shape: { radius_button: "999px", radius_image: "4px" },
          image: { aspect: "portrait", filter: "warm" },
        })
      )!
    )
    assert.match(css, /--sh-h1: 72px;/)
    assert.match(css, /h1:not\(\.sh-display\), body h1\[class\]:not\(\.sh-display\) { font-size: min\(var\(--sh-h1\), max\(11vw, 20px\)\); overflow-wrap: break-word; }/)
    assert.match(css, /--sh-heading-case: uppercase;/)
    assert.match(css, /--sh-container: 1680px;/)
    assert.match(css, /--sh-section-gap: 88px;/)
    assert.match(css, /--sh-radius-button: 999px;/)
    assert.match(css, /--sh-image-aspect: 3 \/ 4;/)
    assert.match(css, /--sh-image-filter: sepia\(0\.22\) saturate\(1\.12\);/)
  })

  it("leaves out a declaration that was not set, so the page keeps its own", () => {
    const css = buildShellCss(readShellStyles(shellTheme())!)
    assert.ok(!/--sh-h1:/.test(css))
    assert.ok(!/line-height: var\(--sh-heading-leading\)/.test(css))
    assert.ok(!/text-transform: var\(--sh-heading-case\)/.test(css))
    assert.ok(!/font-size: var\(--sh-body-size\)/.test(css))
  })

  it("draws component overrides on their hooks", () => {
    const css = buildShellCss(
      readShellStyles(
        shellTheme({
          header: { background: "primary", text: "on_primary", height: "tall" },
          footer: { background: "#2a1f2d", text: "#f4efe6", columns: 3 },
          product_card: { variant: "bordered", title_size: "15px" },
          collection_page: { columns: 4 },
        })
      )!
    )
    assert.match(css, /\[data-theme-section="nav"\] header[^{]*{ background-color: var\(--sh-primary\);/)
    assert.match(css, /\[data-theme-section="footer"\] { background-color: #2a1f2d;/)
    assert.match(css, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/)
    assert.match(css, /\[data-sh-page="collection"\] \[data-testid="products-list"\] { grid-template-columns: repeat\(4/)
    assert.match(css, /\[data-testid="product-title"\], body \.sh-card-title { font-size: 15px; }/)
  })

  it("draws a filled, an outline and an underlined button", () => {
    const filled = buildShellCss(readShellStyles(shellTheme({ button_primary: { style: "filled", fill: "#5b3462", text: "#ffffff" } }))!)
    assert.match(filled, /\.sh-btn-primary { background: #5b3462 !important; color: #ffffff !important;/)
    const outline = buildShellCss(readShellStyles(shellTheme({ button_primary: { style: "outline" } }))!)
    assert.match(outline, /\.sh-btn-primary { background: transparent !important; color: var\(--sh-primary\) !important; border: var\(--sh-border-width, 1\.5px\) solid var\(--sh-primary\)/)
    const under = buildShellCss(readShellStyles(shellTheme({ button_primary: { style: "underline" } }))!)
    assert.match(under, /text-decoration: underline/)
  })

  it("scopes everything to the frame it is given, and refuses an odd scope", () => {
    const css = buildShellCss(readShellStyles(shellTheme({ header: { background: "#000000" } }))!, { scope: `[data-sh-brand="woven"]` })
    for (const rule of css.split("\n")) {
      const selectors = rule.startsWith("@media") ? rule.slice(rule.indexOf("{") + 1) : rule
      assert.ok(selectors.trim().startsWith(`[data-sh-brand="woven"]`), rule)
    }
    const odd = buildShellCss(readShellStyles(shellTheme())!, { scope: "body} *{color:red" })
    assert.ok(odd.startsWith("body {"))
  })

  it("uses a self-hosted font stack when given one", () => {
    const css = buildShellCss(readShellStyles(shellTheme())!, {
      fonts: { body: "'Fraunces', 'Fraunces Fallback', serif", heading: "Lora" },
    })
    assert.match(css, /--sh-font-body: 'Fraunces', 'Fraunces Fallback', serif;/)
    assert.match(css, /--sh-font-heading: 'Lora', /)
  })
})

describe("phone layout", () => {
  const sheet = (values: Record<string, Record<string, unknown>>) => buildShellCss(readShellStyles(shellTheme(values))!)

  it("caps every heading size by the screen width, never below the level's floor", () => {
    const css = sheet({ type: { h1_size: "160px", h2_size: "36px", h3_size: "26px", h6_size: "12px" } })
    assert.match(css, /body h1\[class\]:not\(\.sh-display\) { font-size: min\(var\(--sh-h1\), max\(11vw, 20px\)\);/)
    assert.match(css, /body h2\[class\]:not\(\.sh-display\) { font-size: min\(var\(--sh-h2\), max\(9vw, 18px\)\);/)
    assert.match(css, /body h3\[class\]:not\(\.sh-display\) { font-size: min\(var\(--sh-h3\), max\(7vw, 16px\)\);/)
    assert.match(css, /body h6\[class\]:not\(\.sh-display\) { font-size: min\(var\(--sh-h6\), max\(5vw, 12px\)\);/)
    // no heading is ever given a bare fixed size
    assert.ok(!/h\d[^{]*{ font-size: var\(--sh-h\d\); }/.test(css))
  })

  it("draws the classic hero's second line in the body font, after the heading rules", () => {
    const css = sheet({ type: { h2_size: "36px" } })
    const sub = css.indexOf('h2[data-sh-el="hero-subtitle"][class]')
    assert.ok(sub > css.indexOf("h2[class]:not(.sh-display)"), "must come after the h2 size rule to win")
    assert.match(css, /h2\[data-sh-el="hero-subtitle"\]\[class\] { font-family: var\(--sh-font-body\); font-size: clamp\(/)
  })

  it("sizes the shop's NAME with logo.size when there is no logo picture", () => {
    for (const [size, text] of [["small", "1.125rem"], ["medium", "1.5rem"], ["large", "2rem"]] as const) {
      const css = sheet({ logo: { size } })
      // the variables every header reads (bar name, editorial wordmark)
      assert.ok(css.includes(`body [data-testid="nav-store-link"], body .sh-logo { --sh-logo-text: ${text}; --sh-logo-wordmark: clamp(`), size)
      // the classic bar's name takes the size directly; the shell headers' names are left to their own rule
      assert.ok(css.includes(`body [data-theme-section="nav"] [data-testid="nav-store-link"]:not(.sh-logo):not(.shell-ed-logo) { font-size: ${text};`), size)
    }
    assert.ok(!sheet({ logo: { size: "huge; } body { display:none" } }).includes("--sh-logo-text"))
    assert.ok(!sheet({ logo: { font: "heading" } }).includes("--sh-logo-text"))
  })

  it("keeps the footer's small print readable on a coloured footer", () => {
    const css = sheet({ footer: { background: "primary", text: "on_primary" } })
    assert.ok(css.includes(`body [data-theme-section="footer"] { --fg-subtle: color-mix(in srgb, var(--sh-on-primary) 86%, transparent); --fg-muted: color-mix(in srgb, var(--sh-on-primary) 78%, transparent); }`))
    assert.ok(css.includes(`body [data-theme-section="footer"] input, body [data-theme-section="footer"] select, body [data-theme-section="footer"] textarea { --fg-subtle: var(--sh-text-muted); --fg-muted: var(--sh-text-muted); }`))
    // a muted colour the shop chose itself is left alone
    assert.ok(!sheet({ footer: { text: "on_primary", muted_text: "#ffffff" } }).includes("color-mix"))
    assert.ok(sheet({ footer: { muted_text: "#ffffff" } }).includes(`body [data-theme-section="footer"] textarea { --fg-subtle: var(--sh-text-muted);`))
    // and a footer with no text colour keeps the page's
    assert.ok(!sheet({ footer: { background: "primary" } }).includes("color-mix"))
  })

  it("rounds picture frames and cards from the shape tokens", () => {
    const css = sheet({ shape: { radius_image: "0px", radius_card: "0px" } })
    assert.ok(css.includes("body .sh-image-frame { border-radius: var(--sh-radius-image); overflow: hidden; }"))
    assert.ok(css.includes("body .sh-card-frame { border-radius: var(--sh-radius-card); }"))
    assert.ok(!sheet({ shape: { radius_image: "0px" } }).includes(".sh-card-frame"))
  })
})

describe("gradients and heading colour", () => {
  const sheet = (values: Record<string, Record<string, unknown>>) => buildShellCss(readShellStyles(shellTheme(values))!)

  it("builds a gradient of two, three or four checked colours", () => {
    assert.equal(gradient({ gradient_from: "#F7F4EF", gradient_to: "primary" }), "linear-gradient(to bottom, #f7f4ef, var(--sh-primary))")
    assert.equal(
      gradient({ gradient_from: "#f7f4ef", gradient_via: "accent", gradient_to: "#dfe7ef", gradient_direction: "to_right" }),
      "linear-gradient(to right, #f7f4ef, var(--sh-accent), #dfe7ef)"
    )
    assert.equal(
      gradient({ gradient_from: "#f7f4ef", gradient_via: "#f3e3d3", gradient_via_2: "#ead7e6", gradient_to: "#dfe7ef", gradient_direction: "diagonal" }),
      "linear-gradient(135deg, #f7f4ef, #f3e3d3, #ead7e6, #dfe7ef)"
    )
    // a midpoint moves a two-colour gradient only
    assert.equal(gradient({ gradient_from: "#000000", gradient_to: "#ffffff", gradient_midpoint: 40 }), "linear-gradient(to bottom, #000000, 40%, #ffffff)")
    assert.equal(gradient({ gradient_from: "#000000", gradient_via: "#888888", gradient_to: "#ffffff", gradient_midpoint: 40 }), "linear-gradient(to bottom, #000000, #888888, #ffffff)")
  })

  it("draws nothing for half a gradient, and nothing a store typed reaches the sheet", () => {
    assert.equal(gradient(undefined), null)
    assert.equal(gradient({ gradient_from: "#000000" }), null)
    assert.equal(gradient({ gradient_to: "#000000" }), null)
    assert.equal(gradient({ gradient_from: "red", gradient_to: "#000000" }), null)
    assert.equal(gradient({ gradient_from: "url(https://evil.example/x.png)", gradient_to: "#000000" }), null)
    const hostile = "to right, red); } body { display: none } .x { background: url(https://evil.example"
    const g = gradient({ gradient_from: "#000000", gradient_to: "#ffffff", gradient_direction: hostile, gradient_via: hostile, gradient_via_2: hostile, gradient_midpoint: hostile })
    assert.equal(g, "linear-gradient(to bottom, #000000, #ffffff)")
    for (const m of [5, 95, 50.5, "50", NaN, Infinity]) assert.equal(gradient({ gradient_from: "#000000", gradient_to: "#ffffff", gradient_midpoint: m }), "linear-gradient(to bottom, #000000, #ffffff)")
    // a fourth colour with no third is left out
    assert.equal(gradient({ gradient_from: "#000000", gradient_via_2: "#888888", gradient_to: "#ffffff" }), "linear-gradient(to bottom, #000000, #ffffff)")
    const css = sheet({ hero: { gradient_from: "#000000", gradient_to: "#ffffff", gradient_direction: hostile } })
    assert.ok(!css.includes("evil") && !css.includes("display: none"))
  })

  it("draws the hero's gradient on the shell heroes and the classic hero's surface", () => {
    const css = sheet({ hero: { gradient_from: "#f7f4ef", gradient_to: "#dfe7ef" } })
    assert.ok(css.includes(`body [data-sh-part~="hero"], body [data-sh-el="hero-surface"] { background-image: linear-gradient(to bottom, #f7f4ef, #dfe7ef); }`))
  })

  it("draws a filled button's gradient in place of its flat colour, and on the home blocks' main button", () => {
    const css = sheet({ button_primary: { gradient_from: "primary", gradient_to: "#2f2233", gradient_direction: "to_right" } })
    assert.match(css, /body \.sh-btn-primary { background-origin: border-box !important; background: linear-gradient\(to right, var\(--sh-primary\), #2f2233\) !important;/)
    assert.ok(css.includes(`body .sh-btn.bg-theme-primary { background-image: linear-gradient(to right, var(--sh-primary), #2f2233);`))
    // an outline button has no box to fill
    const outline = sheet({ button_primary: { style: "outline", gradient_from: "primary", gradient_to: "#2f2233" } })
    assert.ok(!outline.includes("linear-gradient"))
    // the second button's gradient stays on the second button
    const second = sheet({ button_secondary: { style: "filled", gradient_from: "#111827", gradient_to: "#374151" } })
    assert.ok(second.includes("body .sh-btn-secondary { background-origin: border-box !important; background: linear-gradient(to bottom, #111827, #374151) !important;"))
    assert.ok(!second.includes(".sh-btn.bg-theme-primary"))
    // a filled second button with no colours of its own uses the second brand colour
    assert.match(sheet({ button_secondary: { style: "filled" } }), /body \.sh-btn-secondary { background: var\(--sh-secondary\) !important; color: var\(--sh-on-secondary\) !important;/)
  })

  it("a store with no gradient gets a sheet with none", () => {
    assert.ok(!sheet({ button_primary: { fill: "primary" }, hero: { height: "tall" }, type: { h1_size: "44px" } }).includes("gradient"))
  })

  it("colours every heading, but not one on a picture, the banner, the footer or the header", () => {
    const css = sheet({ type: { heading_color: "primary" } })
    assert.ok(css.includes("--sh-heading-color: var(--sh-primary);"))
    const rule = css.split("\n").find((l) => l.includes("{ color: var(--sh-heading-color); }"))!
    assert.ok(rule)
    for (const n of [1, 2, 3, 4, 5, 6]) assert.ok(rule.includes(`body h${n}:not(.text-white):not(.sh-on-image *):not([data-theme-section="footer"] *):not([data-theme-section="nav"] *):not([data-shell-type="banner"] *)`), `h${n}`)
    assert.ok(!sheet({ type: { h1_size: "44px" } }).includes("--sh-heading-color"))
    assert.ok(!sheet({ type: { heading_color: "red; } body { display: none" } }).includes("--sh-heading-color"))
  })
})

