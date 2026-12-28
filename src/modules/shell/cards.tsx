import LocalizedClientLink from "@modules/common/components/localized-client-link"

/**
 * Shell cards (jyt#3033): the collection and story cards the shell blocks use,
 * with their looks chosen by a style word, never by code:
 *
 *   collection_card.variant  tile | overlay | caption
 *   story_card.variant       plain | card | overlay
 *
 * Product cards are the store's own product preview, re-dressed by the sheet
 * (`product_card.variant`: standard | minimal | bordered | overlay).
 */

export const COLLECTION_CARD_VARIANTS = ["tile", "overlay", "caption"] as const
export const STORY_CARD_VARIANTS = ["plain", "card", "overlay"] as const
export type CollectionCardVariant = (typeof COLLECTION_CARD_VARIANTS)[number]
export type StoryCardVariant = (typeof STORY_CARD_VARIANTS)[number]

const isExternal = (href: string) => /^(https?:|mailto:|tel:)/i.test(href)

function Go({ href, className, children }: { href?: string; className?: string; children: React.ReactNode }) {
  if (!href) return <div className={className}>{children}</div>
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

function Media({ image, alt, aspect }: { image?: string; alt: string; aspect: string }) {
  return (
    <div className={`sh-card-media sh-image-frame relative overflow-hidden ${aspect} bg-[var(--sh-surface,#f3f4f6)]`}>
      {image ? (
        <img src={image} alt={alt} loading="lazy" className="sh-image absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(.2,.7,.2,1)] group-hover/card:scale-[1.04]" />
      ) : (
        <div
          aria-hidden
          className="absolute inset-0 opacity-30"
          style={{ backgroundImage: "repeating-linear-gradient(90deg, var(--sh-border,#e5e7eb) 0 2px, transparent 2px 12px)" }}
        />
      )}
    </div>
  )
}

export function CollectionCard({
  title,
  label,
  href,
  image,
  variant = "tile",
}: {
  title: string
  label?: string
  href?: string
  image?: string
  variant?: CollectionCardVariant
}) {
  if (variant === "overlay") {
    return (
      <Go href={href} className="sh-card group/card relative block overflow-hidden rounded-[var(--sh-radius-card,0px)]" >
        <div data-sh-part="collection_card" data-sh-card="overlay">
          <Media image={image} alt={title} aspect="aspect-[4/5]" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent transition-opacity duration-500 group-hover/card:opacity-90" />
          <div className="absolute inset-x-0 bottom-0 p-6 text-white">
            {label && <p className="sh-label opacity-80 mb-1">{label}</p>}
            <p className="text-2xl leading-tight">{title}</p>
            <span className="mt-3 inline-block text-sm underline underline-offset-4 opacity-0 translate-y-1 transition duration-300 group-hover/card:opacity-100 group-hover/card:translate-y-0">
              Explore
            </span>
          </div>
        </div>
      </Go>
    )
  }
  if (variant === "caption") {
    return (
      <Go href={href} className="sh-card group/card block">
        <div data-sh-part="collection_card" data-sh-card="caption">
          <Media image={image} alt={title} aspect="aspect-[3/4]" />
          <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-[var(--sh-text,#111)] pt-3">
            <p className="text-base">{title}</p>
            <span className="sh-label text-[var(--sh-text-muted,#6b7280)] transition-transform duration-300 group-hover/card:translate-x-1">→</span>
          </div>
          {label && <p className="sh-label mt-1 text-[var(--sh-text-muted,#6b7280)]">{label}</p>}
        </div>
      </Go>
    )
  }
  return (
    <Go href={href} className="sh-card group/card block">
      <div
        data-sh-part="collection_card"
        data-sh-card="tile"
        className="overflow-hidden rounded-[var(--sh-radius-card,0px)] bg-[var(--sh-surface,#fff)] border border-[var(--sh-border,#e5e7eb)] transition-shadow duration-300 hover:shadow-[var(--sh-shadow-card,0_6px_16px_-4px_rgba(0,0,0,0.12))]"
      >
        <Media image={image} alt={title} aspect="aspect-[4/3]" />
        <div className="p-5">
          {label && <p className="sh-label text-[var(--sh-text-muted,#6b7280)] mb-1">{label}</p>}
          <p className="text-lg">{title}</p>
        </div>
      </div>
    </Go>
  )
}

export function StoryCard({
  title,
  body,
  href,
  image,
  number,
  muted,
  variant = "plain",
}: {
  title?: string
  body?: string
  href?: string
  image?: string
  number?: string
  muted?: boolean
  variant?: StoryCardVariant
}) {
  const mutedCls = muted ? "opacity-35 grayscale transition duration-500 hover:opacity-100 hover:grayscale-0" : ""
  if (variant === "overlay") {
    return (
      <Go href={href} className={`sh-card group/card relative block overflow-hidden rounded-[var(--sh-radius-card,0px)] ${mutedCls}`}>
        <figure data-sh-part="story_card" data-sh-card="overlay">
          <Media image={image} alt={title || ""} aspect="aspect-[4/5]" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/65 to-transparent" />
          <figcaption className="absolute inset-x-0 bottom-0 p-5 text-white">
            {number && <span className="sh-label opacity-75">{number}</span>}
            {title && <p className="text-lg leading-snug mt-1">{title}</p>}
            {body && <p className="text-sm opacity-85 mt-1 line-clamp-2">{body}</p>}
          </figcaption>
        </figure>
      </Go>
    )
  }
  if (variant === "card") {
    return (
      <Go href={href} className={`sh-card group/card block h-full ${mutedCls}`}>
        <figure
          data-sh-part="story_card"
          data-sh-card="card"
          className="flex h-full flex-col overflow-hidden rounded-[var(--sh-radius-card,0px)] bg-[var(--sh-surface,#fff)] border border-[var(--sh-border,#e5e7eb)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[var(--sh-shadow-card,0_6px_16px_-4px_rgba(0,0,0,0.12))]"
        >
          <Media image={image} alt={title || ""} aspect="aspect-[4/3]" />
          <figcaption className="flex flex-1 flex-col gap-2 p-5">
            {number && <span className="sh-label text-[var(--sh-primary,#111)]">{number}</span>}
            {title && <p className="text-lg leading-snug">{title}</p>}
            {body && <p className="text-sm text-[var(--sh-text-muted,#6b7280)]">{body}</p>}
          </figcaption>
        </figure>
      </Go>
    )
  }
  return (
    <Go href={href} className={`sh-card group/card block ${mutedCls}`}>
      <figure data-sh-part="story_card" data-sh-card="plain">
        <Media image={image} alt={title || ""} aspect="aspect-[4/3]" />
        <figcaption className="shell-label mt-3">
          {number}
          {title}
        </figcaption>
        {body && <p className="mt-1 text-sm text-[var(--sh-text-muted,#6b7280)]">{body}</p>}
      </figure>
    </Go>
  )
}
