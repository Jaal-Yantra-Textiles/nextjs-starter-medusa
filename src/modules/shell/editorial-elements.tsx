import LocalizedClientLink from "@modules/common/components/localized-client-link"

import { COLLECTION_CARD_VARIANTS, CollectionCard, STORY_CARD_VARIANTS, StoryCard } from "./cards"
import { ShellStyles, styleWord } from "./styles/read"
import { ShellElement } from "./types"

/**
 * Shell drawing (jyt#3033): three blocks for a quiet, asymmetric "editorial" page.
 * Text is drawn as text and images as <img>; nothing from the settings is run
 * or injected as markup, and no class or style is built from a string in them.
 */

const isExternal = (href: string) => /^(https?:|mailto:|tel:)/i.test(href)

function TextLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  const cls = `underline underline-offset-4 ${className || ""}`
  return isExternal(href) || href.startsWith("#") ? (
    <a href={href} className={cls}>
      {children}
    </a>
  ) : (
    <LocalizedClientLink href={href} className={cls}>
      {children}
    </LocalizedClientLink>
  )
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI"]
const STRIP_COLUMNS: Record<number, string> = {
  1: "small:grid-cols-1",
  2: "small:grid-cols-2",
  3: "small:grid-cols-3",
  4: "small:grid-cols-4",
  5: "small:grid-cols-5",
  6: "small:grid-cols-6",
}

/** `chapter_strip`: stills in a row, numbered captions, the inactive ones washed out. */
export function ChapterStrip({ element, styles }: { element: ShellElement; styles?: ShellStyles | null }) {
  const s = element.settings as {
    heading?: string
    numbering?: string
    active?: number
    mute_inactive?: boolean
    items?: Array<{ image_url?: string; caption?: string; link?: string }>
  }
  const items = (s.items || []).slice(0, 6)
  if (!items.length) return null
  const active = s.active || 1
  const variant = styleWord(styles ?? null, "story_card", "variant", STORY_CARD_VARIANTS) ?? "plain"
  return (
    <section className="px-5 py-8">
      {s.heading && <p className="shell-label mb-4">{s.heading}</p>}
      <div className={`grid grid-cols-1 ${STRIP_COLUMNS[items.length] || STRIP_COLUMNS[3]} ${variant === "plain" ? "gap-1" : "gap-4"}`}>
        {items.map((item, i) => (
          <StoryCard
            key={i}
            variant={variant}
            image={item.image_url}
            title={item.caption}
            href={item.link}
            muted={s.mute_inactive === true && i + 1 !== active}
            number={s.numbering === "none" ? "" : s.numbering === "number" ? `${i + 1}: ` : `${ROMAN[i]}: `}
          />
        ))}
      </div>
    </section>
  )
}

/** `collection_feature`: a label at the far left, the picture starting mid-page. */
export function CollectionFeature({ element, styles }: { element: ShellElement; styles?: ShellStyles | null }) {
  const s = element.settings as {
    label?: string
    title?: string
    collection_handle?: string
    image_url?: string
    link_text?: string
  }
  const href = s.collection_handle ? `/collections/${s.collection_handle}` : "/store"
  const labelBlock = (
    <div>
      {s.label && <p className="shell-label mb-5">&mdash;&mdash;{s.label}</p>}
      <TextLink href={href} className="shell-label">
        {s.title || s.link_text || "See the collection"}
      </TextLink>
    </div>
  )
  const cardVariant = styleWord(styles ?? null, "collection_card", "variant", COLLECTION_CARD_VARIANTS)
  const picture = cardVariant ? (
    <CollectionCard variant={cardVariant} title={s.title || s.link_text || "See the collection"} label={s.label} href={href} image={s.image_url} />
  ) : s.image_url ? (
    <LocalizedClientLink href={href}>
      <img src={s.image_url} alt={s.title || s.label || ""} loading="lazy" className="sh-image w-full aspect-[4/3] object-cover" />
    </LocalizedClientLink>
  ) : null
  if (element.variant === "stacked") {
    return (
      <section className="px-5 py-12 flex flex-col gap-6">
        {labelBlock}
        {picture}
      </section>
    )
  }
  return (
    <section className="px-5 py-16 grid grid-cols-1 small:grid-cols-12 gap-x-1 gap-y-6">
      <div className="small:col-span-4">{labelBlock}</div>
      <div className="small:col-span-4">{picture}</div>
    </section>
  )
}

/** `editorial_feature`: one large picture, a strip of thumbnails, a note alone in the far column. */
export function EditorialFeature({ element }: { element: ShellElement }) {
  const s = element.settings as {
    image_url?: string
    image_alt?: string
    thumbnails?: Array<{ image_url: string; alt?: string; link?: string }>
    note_title?: string
    note_body?: string
    cta_text?: string
    cta_link?: string
  }
  const right = element.variant === "media-right"
  const thumbs = (s.thumbnails || []).slice(0, 4)
  return (
    <section className="px-5 py-12 grid grid-cols-1 small:grid-cols-12 gap-x-1 gap-y-10">
      <div className={`small:col-span-6 ${right ? "small:col-start-7" : ""} small:row-start-1`}>
        {s.image_url && (
          <img src={s.image_url} alt={s.image_alt || ""} loading="lazy" className="w-full aspect-[7/6] object-cover" />
        )}
      </div>
      <div className={`small:col-span-5 ${right ? "small:col-start-5" : "small:col-start-4"} small:row-start-2 flex gap-1`}>
        {thumbs.map((t, i) => {
          const img = <img src={t.image_url} alt={t.alt || ""} loading="lazy" className="w-full aspect-[4/3] object-cover" />
          return (
            <div key={i} className="flex-1 min-w-0">
              {t.link ? <TextLink href={t.link} className="no-underline block">{img}</TextLink> : img}
            </div>
          )
        })}
      </div>
      <div className={`small:col-span-3 ${right ? "small:col-start-1" : "small:col-start-10"} small:row-start-2`}>
        {s.note_title && <p className="shell-label mb-6">{s.note_title}</p>}
        {s.note_body && <p className="leading-snug">{s.note_body}</p>}
        {s.cta_text && s.cta_link && (
          <p className="mt-6">
            <TextLink href={s.cta_link} className="shell-label">
              {s.cta_text}
            </TextLink>
          </p>
        )}
      </div>
    </section>
  )
}
