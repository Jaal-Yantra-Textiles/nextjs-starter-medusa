import { WebsiteTheme } from "@lib/data/website"
import SectionLink, { SectionHeading } from "../shared/section-link"

type Maker = {
  name?: string
  place?: string
  craft?: string
  bio?: string
  image_url?: string
  link?: string
}

const SAMPLE: Maker[] = [
  { name: "Maker's name", craft: "Handloom weaving", place: "Their town", bio: "A line about how they work." },
  { name: "Maker's name", craft: "Hand embroidery", place: "Their town", bio: "A line about how they work." },
  { name: "Maker's name", craft: "Natural dyeing", place: "Their town", bio: "A line about how they work." },
]

const initials = (name?: string) =>
  (name || "")
    .split(/\s+/)
    .filter((w) => w && !/^(and|of|the|&)$/i.test(w))
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()

/** Meet the makers: the people behind the pieces. */
export default function Makers({
  theme,
  isThemeEditor,
}: {
  theme?: WebsiteTheme | null
  isThemeEditor?: boolean
}) {
  const config = theme?.home_sections?.makers
  const real = (config?.items ?? []).filter((m) => m.name)
  const makers = real.length ? real : isThemeEditor ? SAMPLE : []
  if (!makers.length) return null

  const sectionAttrs = isThemeEditor ? { "data-theme-section": "makers" } : {}
  const cols =
    makers.length === 1
      ? "max-w-sm mx-auto"
      : makers.length === 2 || makers.length === 4
        ? "small:grid-cols-2"
        : "small:grid-cols-2 medium:grid-cols-3"

  return (
    <div className="w-full bg-ui-bg-subtle" {...sectionAttrs}>
      <div className="content-container py-12 small:py-20">
        <SectionHeading
          heading={config?.heading ?? (isThemeEditor ? "Meet the makers" : undefined)}
          subheading={config?.subheading}
        />
        <div className={`grid grid-cols-1 ${cols} gap-6 small:gap-8`}>
          {makers.map((m, i) => {
            const card = (
              <div className="sh-card-frame h-full flex flex-col bg-ui-bg-base rounded-lg overflow-hidden border border-ui-border-base">
                {/* A photo gets a tall frame; without one, a small initials
                    badge, so a card is not mostly an empty grey box. */}
                {m.image_url ? (
                  <div className="relative aspect-[4/5] bg-ui-bg-component">
                    <img
                      src={m.image_url}
                      alt={m.name || ""}
                      className="absolute inset-0 w-full h-full object-cover"
                      loading="lazy"
                    />
                  </div>
                ) : (
                  <div className="px-5 small:px-6 pt-5 small:pt-6">
                    <div
                      aria-hidden
                      className="w-12 h-12 rounded-full border border-theme-primary text-theme-primary flex items-center justify-center text-sm font-medium"
                    >
                      {initials(m.name)}
                    </div>
                  </div>
                )}
                <div className="p-5 small:p-6 flex flex-col gap-1 flex-1">
                  <h3 className="text-lg font-semibold text-ui-fg-base">{m.name}</h3>
                  {(m.craft || m.place) && (
                    <p className="text-sm text-theme-primary">
                      {[m.craft, m.place].filter(Boolean).join(" · ")}
                    </p>
                  )}
                  {m.bio && <p className="mt-2 text-sm text-ui-fg-subtle leading-relaxed">{m.bio}</p>}
                  {m.link && (
                    <span className="mt-auto pt-3 text-sm font-medium text-ui-fg-base underline underline-offset-4">
                      See their pieces
                    </span>
                  )}
                </div>
              </div>
            )
            return m.link ? (
              <SectionLink key={i} href={m.link} className="block hover:opacity-90 transition-opacity">
                {card}
              </SectionLink>
            ) : (
              <div key={i}>{card}</div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
