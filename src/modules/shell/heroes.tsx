import LocalizedClientLink from "@modules/common/components/localized-client-link"

/**
 * Shell hero variants (jyt#3033), drawn only for a store whose drawing is
 * "shell". The four classic layouts (center, left, right, split) keep today's
 * hero; these three are new:
 *
 * - `editorial`: a very large headline set against a narrow note, the picture
 *   full-bleed underneath, settling in with a slow zoom;
 * - `minimal`: type only, centred, lots of air, a small badge and two buttons;
 * - `framed`: the picture inset as a rounded card, text over its lower left.
 *
 * Every word is the store's own hero text; the picture is the store's own
 * checked image address. Colours, sizes and corners come from `--sh-*`.
 */

export const SHELL_HERO_VARIANTS = ["editorial", "minimal", "framed"] as const
export type ShellHeroVariant = (typeof SHELL_HERO_VARIANTS)[number]

export type HeroContent = {
  badge_text?: string
  title?: string
  subtitle?: string
  description?: string
  background_image_url?: string
  overlay_opacity?: number
  cta_text?: string
  cta_link?: string
  secondary_cta_text?: string
  secondary_cta_link?: string
}

const isExternal = (href: string) => /^(https?:|mailto:|tel:)/i.test(href)

function Go({ href, className, children }: { href: string; className: string; children: React.ReactNode }) {
  return isExternal(href) ? (
    <a href={href} className={className}>
      {children}
    </a>
  ) : (
    <LocalizedClientLink href={href} className={className}>
      {children}
    </LocalizedClientLink>
  )
}

const BTN = "sh-btn inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium transition"

function Buttons({ hero, center }: { hero: HeroContent; center?: boolean }) {
  if (!hero.cta_text && !hero.secondary_cta_text) return null
  return (
    <div className={`flex flex-wrap gap-3 ${center ? "justify-center" : ""}`}>
      {hero.cta_text && (
        <Go href={hero.cta_link || "/store"} className={`${BTN} sh-btn-primary`}>
          {hero.cta_text}
        </Go>
      )}
      {hero.secondary_cta_text && (
        <Go href={hero.secondary_cta_link || "/store"} className={`${BTN} sh-btn-secondary`}>
          {hero.secondary_cta_text}
        </Go>
      )}
    </div>
  )
}

export default function ShellHero({
  variant,
  hero,
  fallbackTitle,
}: {
  variant: ShellHeroVariant
  hero: HeroContent
  fallbackTitle: string
}) {
  const title = hero.title || fallbackTitle
  const overlay = Math.min(Math.max(Number(hero.overlay_opacity ?? 35), 0), 100) / 100

  if (variant === "minimal") {
    return (
      <section data-sh-part="hero" className="relative flex min-h-[56vh] items-center justify-center px-6 py-24 text-center">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-6 animate-[sh-rise_700ms_cubic-bezier(.2,.7,.2,1)_both]">
          {hero.badge_text && (
            <span className="sh-label rounded-full border border-[var(--sh-border,#e5e7eb)] px-3 py-1 text-[var(--sh-text-muted,#6b7280)]">
              {hero.badge_text}
            </span>
          )}
          <h1 className="sh-display text-5xl small:text-7xl leading-[1.02] tracking-tight">{title}</h1>
          {(hero.subtitle || hero.description) && (
            <p className="max-w-xl text-lg text-[var(--sh-text-muted,#6b7280)]">{hero.subtitle || hero.description}</p>
          )}
          <Buttons hero={hero} center />
        </div>
      </section>
    )
  }

  if (variant === "framed") {
    return (
      <section data-sh-part="hero" className="px-4 small:px-8 pt-4 pb-10">
        <div className="relative min-h-[72vh] overflow-hidden rounded-[var(--sh-radius-card,24px)] bg-[var(--sh-surface,#f3f4f6)]">
          {hero.background_image_url && (
            <img
              src={hero.background_image_url}
              alt=""
              className="absolute inset-0 h-full w-full object-cover animate-[sh-settle_1800ms_cubic-bezier(.2,.7,.2,1)_both]"
            />
          )}
          <div
            aria-hidden
            className="absolute inset-0"
            style={{ background: `linear-gradient(to top, rgba(0,0,0,${overlay + 0.25}), rgba(0,0,0,${overlay * 0.3}) 55%, transparent)` }}
          />
          <div className="sh-on-image absolute inset-x-0 bottom-0 flex flex-col gap-5 p-8 small:p-14 text-white max-w-3xl animate-[sh-rise_800ms_120ms_cubic-bezier(.2,.7,.2,1)_both]">
            {hero.badge_text && <span className="sh-label opacity-85">{hero.badge_text}</span>}
            <h1 className="sh-display text-4xl small:text-6xl leading-[1.04] !text-white">{title}</h1>
            {(hero.subtitle || hero.description) && <p className="max-w-lg text-base small:text-lg opacity-90">{hero.subtitle || hero.description}</p>}
            <Buttons hero={hero} />
          </div>
        </div>
      </section>
    )
  }

  // editorial
  return (
    <section data-sh-part="hero" className="pt-10 small:pt-16">
      <div className="sh-container content-container grid grid-cols-1 small:grid-cols-12 gap-x-8 gap-y-6 pb-10 small:pb-14">
        <div className="small:col-span-8 animate-[sh-rise_700ms_cubic-bezier(.2,.7,.2,1)_both]">
          {hero.badge_text && <p className="sh-label mb-5 text-[var(--sh-text-muted,#6b7280)]">{hero.badge_text}</p>}
          <h1 className="sh-display text-5xl small:text-[clamp(3.5rem,7vw,7.5rem)] leading-[0.95] tracking-[-0.02em]">{title}</h1>
        </div>
        <div className="small:col-span-3 small:col-start-10 flex flex-col justify-end gap-5 animate-[sh-rise_700ms_140ms_cubic-bezier(.2,.7,.2,1)_both]">
          {(hero.subtitle || hero.description) && (
            <p className="text-[15px] leading-relaxed text-[var(--sh-text-muted,#6b7280)]">{hero.description || hero.subtitle}</p>
          )}
          {hero.cta_text && (
            <Go href={hero.cta_link || "/store"} className="sh-label self-start underline underline-offset-[6px] decoration-1 hover:opacity-70 transition-opacity">
              {hero.cta_text} →
            </Go>
          )}
        </div>
      </div>
      {hero.background_image_url ? (
        <div className="relative h-[62vh] small:h-[78vh] overflow-hidden">
          <img src={hero.background_image_url} alt="" className="h-full w-full object-cover animate-[sh-settle_2200ms_cubic-bezier(.2,.7,.2,1)_both]" />
        </div>
      ) : (
        <div className="h-px bg-[var(--sh-border,#e5e7eb)]" />
      )}
    </section>
  )
}
