import { WebsiteTheme } from "@lib/data/website"
import SectionLink, { SectionHeading } from "../shared/section-link"

type Shot = { image_url?: string; caption?: string; link?: string }

/**
 * A photo mosaic. The first photo is large (two by two on wide screens), the
 * rest fill in around it. Each photo can carry a caption and a link.
 */
export default function Lookbook({
  theme,
  isThemeEditor,
}: {
  theme?: WebsiteTheme | null
  isThemeEditor?: boolean
}) {
  const config = theme?.home_sections?.lookbook
  const real = (config?.items ?? []).filter((s) => s.image_url)
  const shots: Shot[] = real.length ? real : isThemeEditor ? Array.from({ length: 5 }, () => ({})) : []
  if (!shots.length) return null

  const sectionAttrs = isThemeEditor ? { "data-theme-section": "lookbook" } : {}

  return (
    <div className="w-full" {...sectionAttrs}>
      <div className="content-container py-12 small:py-20">
        <SectionHeading
          heading={config?.heading ?? (isThemeEditor ? "Lookbook" : undefined)}
          subheading={config?.subheading}
        />
        <div className="grid grid-cols-2 medium:grid-cols-4 auto-rows-[180px] small:auto-rows-[220px] gap-3 small:gap-4">
          {shots.map((s, i) => {
            const big = i === 0 && shots.length >= 3
            // On wide screens the big photo plus four small ones fill two
            // rows of four. Photos after that wrap; stretch the last row so
            // one or two photos do not sit alone at the left.
            // Whether the mosaic HAS a big photo, not whether this one is it.
            const rest = shots.length >= 3 ? shots.length - 5 : shots.length
            const leftover = rest > 0 ? rest % 4 : 0
            const inLastRow = leftover > 0 && i >= shots.length - leftover
            const stretch =
              inLastRow && leftover === 1
                ? "medium:col-span-4"
                : inLastRow && leftover === 2
                  ? "medium:col-span-2"
                  : ""
            const tile = (
              <div className="sh-image-frame group relative w-full h-full rounded-lg overflow-hidden bg-ui-bg-subtle">
                {s.image_url ? (
                  <img
                    src={s.image_url}
                    alt={s.caption || ""}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-ui-fg-muted text-sm">
                    Photo
                  </div>
                )}
                {s.caption && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-3 small:p-4">
                    <p className="text-sm text-white">{s.caption}</p>
                  </div>
                )}
              </div>
            )
            const cls = big ? "col-span-2 row-span-2" : stretch
            return s.link ? (
              <SectionLink key={i} href={s.link} className={`block ${cls}`}>
                {tile}
              </SectionLink>
            ) : (
              <div key={i} className={cls}>
                {tile}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
