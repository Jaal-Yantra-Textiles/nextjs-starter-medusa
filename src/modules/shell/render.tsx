import { HttpTypes } from "@medusajs/types"

import { listCollections } from "@lib/data/collections"
import { listCategories } from "@lib/data/categories"
import { AnimationType, WebsiteTheme } from "@lib/data/website"
import AnimatedSection from "@modules/home/components/animated-section"
import Banner from "@modules/home/components/banner"
import Faq from "@modules/home/components/faq"
import FeaturedProducts from "@modules/home/components/featured-products"
import Hero from "@modules/home/components/hero"
import HomeCategories from "@modules/home/components/home-categories"
import Lookbook from "@modules/home/components/lookbook"
import Makers from "@modules/home/components/makers"
import Newsletter from "@modules/home/components/newsletter"
import ProcessSteps from "@modules/home/components/process-steps"
import Testimonials from "@modules/home/components/testimonials"
import TextWithImage from "@modules/home/components/text-with-image"
import TrustBanner from "@modules/home/components/trust-banner"

import { STORE_NAME } from "@lib/constants"

import { ChapterStrip, CollectionFeature, EditorialFeature } from "./editorial-elements"
import ShellHero, { SHELL_HERO_VARIANTS, ShellHeroVariant } from "./heroes"
import { readShellStyles } from "./styles/read"
import ElementBoundary from "./element-boundary"
import ShellFeaturedProducts from "./featured-products"
import ShellFreeLayout from "./free-layout"
import { ShellElement, overlay } from "./types"

/**
 * Shell drawing (jyt#3033): draw a list of shell elements, in order.
 *
 * Each `type` is looked up in the FIXED map below; a type that is not there
 * draws nothing. Nothing in an element is ever run or injected as markup.
 * The existing home components still read the old theme, so each is handed
 * the theme with that one element's piece laid over it (`legacy_theme`).
 */
type Simple = (props: { theme?: WebsiteTheme | null; isThemeEditor?: boolean }) => any

const THEME_COMPONENTS: Record<string, Simple> = {
  hero: Hero as Simple,
  trust_banner: TrustBanner as Simple,
  text_with_image: TextWithImage as Simple,
  testimonials: Testimonials as Simple,
  banner: Banner as Simple,
  newsletter: Newsletter as Simple,
  process_steps: ProcessSteps as Simple,
  makers: Makers as Simple,
  faq: Faq as Simple,
  lookbook: Lookbook as Simple,
}

async function Collections({ theme, region }: { theme: WebsiteTheme; region: HttpTypes.StoreRegion }) {
  const hs: any = (theme as any)?.home_sections || {}
  const { collections } = await listCollections({ fields: "id, handle, title" })
  const shown = (collections || []).slice(0, hs.featured_collection_count || collections?.length || 3)
  if (!shown.length) return null
  return (
    <div>
      {hs.collection_heading && (
        <div className="content-container pt-12">
          <h2 className="text-2xl font-semibold">{hs.collection_heading}</h2>
        </div>
      )}
      <ul className="flex flex-col gap-x-6">
        <FeaturedProducts collections={shown} region={region} maxProducts={hs.products_per_collection || 3} />
      </ul>
    </div>
  )
}

async function Categories({ theme }: { theme: WebsiteTheme }) {
  const categories = await listCategories().catch(() => [])
  const top = (categories || []).filter((c: any) => !c.parent_category).slice(0, 6)
  return <HomeCategories categories={top} heading={(theme as any)?.home_sections?.category_heading} />
}

export default function ShellElements({
  elements,
  theme,
  region,
}: {
  elements: ShellElement[]
  theme?: WebsiteTheme | null
  region: HttpTypes.StoreRegion
}) {
  const styles = readShellStyles(theme)
  const animations: any = (theme as any)?.animations
  const enabled = animations?.enabled !== false
  const animation: AnimationType = enabled
    ? animations?.section_entrance === "stagger"
      ? "fade-up"
      : animations?.section_entrance || "none"
    : "none"

  return (
    <>
      {elements.map((element) => {
        const themed = overlay(theme || {}, element.legacy_theme || {}) as WebsiteTheme
        let drawn: any = null
        if (element.type === "hero" && (SHELL_HERO_VARIANTS as readonly string[]).includes(element.variant || "")) {
          drawn = (
            <ShellHero
              variant={element.variant as ShellHeroVariant}
              hero={((themed as any)?.hero || {}) as any}
              fallbackTitle={(theme as any)?.branding?.store_name || STORE_NAME}
            />
          )
        } else if (element.type === "hero") {
          drawn = <Hero theme={themed} />
        } else if (THEME_COMPONENTS[element.type]) {
          const Block = THEME_COMPONENTS[element.type]
          drawn = (
            <AnimatedSection animation={animation}>
              <Block theme={themed} />
            </AnimatedSection>
          )
        } else if (element.type === "collections") {
          drawn = <Collections theme={themed} region={region} />
        } else if (element.type === "categories") {
          drawn = <Categories theme={themed} />
        } else if (element.type === "featured_products") {
          drawn = <ShellFeaturedProducts element={element} region={region} />
        } else if (element.type === "free_layout") {
          drawn = <ShellFreeLayout element={element} />
        } else if (element.type === "chapter_strip") {
          drawn = <ChapterStrip element={element} styles={styles} />
        } else if (element.type === "collection_feature") {
          drawn = <CollectionFeature element={element} styles={styles} />
        } else if (element.type === "editorial_feature") {
          drawn = <EditorialFeature element={element} />
        }
        // Unknown type: skipped.
        if (!drawn) return null
        // Place on the 12-column page grid. Both numbers are whole numbers 1-12
        // (checked again here), so no text from the settings reaches the style.
        const whole = (v: unknown) => (Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 12 ? (v as number) : null)
        const start = whole(element.settings?.column_start)
        const span = whole(element.settings?.column_span)
        if (start || span) {
          const from = start || 1
          const cover = Math.min(span || 12, 13 - from)
          return (
            <ElementBoundary key={element.id} elementId={element.id}>
              <div className="shell-grid" data-shell-type={element.type}>
                <div id={element.id} className="shell-placed" style={{ ["--shell-from" as any]: from, ["--shell-span" as any]: cover }}>
                  {drawn}
                </div>
              </div>
            </ElementBoundary>
          )
        }
        return (
          <ElementBoundary key={element.id} elementId={element.id}>
            <div id={element.id} data-shell-type={element.type}>
              {drawn}
            </div>
          </ElementBoundary>
        )
      })}
    </>
  )
}
