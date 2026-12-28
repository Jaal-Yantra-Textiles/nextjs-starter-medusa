import { WebsiteTheme } from "@lib/data/website"
import { isSelfHosted, shellFont, shellFontHref } from "@modules/shell/fonts"
import { SHELL_BASE_CSS } from "@modules/shell/base-css"
import { buildShellCss } from "@modules/shell/styles/css"
import { readShellStyles } from "@modules/shell/styles/read"

const DURATION_MAP: Record<string, string> = {
  fast: "0.3s",
  normal: "0.6s",
  slow: "0.9s",
}

export default function ThemeStyles({ theme }: { theme?: WebsiteTheme | null }) {
  const colors = theme?.colors
  const animations = theme?.animations
  const typography = theme?.typography
  const buttons = theme?.buttons

  const vars: string[] = []
  if (colors?.primary) vars.push(`--theme-primary: ${colors.primary};`)
  if (colors?.secondary) vars.push(`--theme-secondary: ${colors.secondary};`)
  if (colors?.background) vars.push(`--theme-background: ${colors.background};`)
  if (colors?.text) vars.push(`--theme-text: ${colors.text};`)
  if (colors?.accent) vars.push(`--theme-accent: ${colors.accent};`)
  if (colors?.muted) vars.push(`--theme-muted: ${colors.muted};`)
  if (colors?.border) vars.push(`--theme-border: ${colors.border};`)

  // Typography
  if (typography?.font_family) vars.push(`--theme-font-family: ${typography.font_family}, sans-serif;`)
  if (typography?.heading_font_family) vars.push(`--theme-heading-font-family: ${typography.heading_font_family}, sans-serif;`)
  if (typography?.base_font_size) vars.push(`--theme-base-font-size: ${typography.base_font_size};`)
  if (typography?.heading_weight) vars.push(`--theme-heading-weight: ${typography.heading_weight};`)

  // Buttons
  if (buttons?.border_radius) vars.push(`--theme-button-radius: ${buttons.border_radius};`)

  // Animation duration
  const duration = DURATION_MAP[animations?.global_duration || "normal"] || "0.6s"
  vars.push(`--theme-anim-duration: ${duration};`)
  vars.push(`--theme-stagger-delay: ${animations?.stagger_delay || 100}ms;`)

  if (vars.length === 0) return null

  // Build styles: CSS variables + typography rules
  const rules: string[] = [`:root { ${vars.join(" ")} }`]

  if (typography?.font_family || typography?.base_font_size) {
    rules.push(`body { ${typography.font_family ? `font-family: var(--theme-font-family);` : ""} ${typography.base_font_size ? `font-size: var(--theme-base-font-size);` : ""} }`)
  }
  if (typography?.heading_font_family || typography?.heading_weight) {
    // `:is(h1…h6)[class]` outranks one utility class. Medusa's <Heading> puts
    // `font-sans font-medium` on the element (font-sans = Inter), which beat a
    // bare `h1` rule, so the hero and every <Heading> ignored the theme's
    // heading font (jyt#2636).
    rules.push(`h1, h2, h3, h4, h5, h6, :is(h1, h2, h3, h4, h5, h6)[class] { ${typography.heading_font_family ? `font-family: var(--theme-heading-font-family);` : ""} ${typography.heading_weight ? `font-weight: var(--theme-heading-weight);` : ""} }`)
  }
  // Apply button radius to native buttons and link-buttons that opt in.
  // Components can opt out with the .no-theme-radius class on a per-button basis.
  if (buttons?.border_radius) {
    rules.push(
      `button:not(.no-theme-radius), [role="button"]:not(.no-theme-radius), [data-theme-button]:not(.no-theme-radius) { border-radius: var(--theme-button-radius); }`
    )
  }

  // The shell drawing (jyt#3033): ONLY for a store whose drawing is "shell".
  // Every other store skips this block, so its sheet is exactly what it was.
  const shell = readShellStyles(theme)
  if (shell) {
    rules.push(SHELL_BASE_CSS)
    rules.push(
      buildShellCss(shell, {
        fonts: {
          body: shellFont(typography?.font_family),
          heading: shellFont(typography?.heading_font_family) ?? shellFont(typography?.font_family),
        },
      })
    )
  }

  // Load Google Fonts for non-system fonts
  const SYSTEM_FONTS = new Set(["Inter", "System UI"])
  const fontsToLoad = new Set<string>()
  // A shell store serves its fonts itself when they are in the self-hosted set.
  const selfHosted = (name: string) => !!shell && isSelfHosted(name)
  if (typography?.font_family && !SYSTEM_FONTS.has(typography.font_family) && !selfHosted(typography.font_family)) {
    fontsToLoad.add(typography.font_family)
  }
  if (typography?.heading_font_family && !SYSTEM_FONTS.has(typography.heading_font_family) && !selfHosted(typography.heading_font_family)) {
    fontsToLoad.add(typography.heading_font_family)
  }

  const fontLink = fontsToLoad.size > 0
    ? `https://fonts.googleapis.com/css2?${Array.from(fontsToLoad)
        .map((f) => `family=${f.replace(/\s+/g, "+")}:wght@400;500;600;700`)
        .join("&")}&display=swap`
    : null

  // A shell store's own font faces, served from this site (never on classic stores).
  const shellFontLink = shell ? shellFontHref([typography?.font_family, typography?.heading_font_family]) : null

  return (
    <>
      {shellFontLink && <link rel="stylesheet" href={shellFontLink} />}
      {fontLink && (
        <link rel="stylesheet" href={fontLink} />
      )}
      <style
        dangerouslySetInnerHTML={{
          __html: rules.join("\n"),
        }}
      />
    </>
  )
}
