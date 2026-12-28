import { Metadata } from "next"

import FeaturedProducts from "@modules/home/components/featured-products"
import Hero from "@modules/home/components/hero"
import HomeCategories from "@modules/home/components/home-categories"
import TrustBanner from "@modules/home/components/trust-banner"
import TextWithImage from "@modules/home/components/text-with-image"
import Testimonials from "@modules/home/components/testimonials"
import Banner from "@modules/home/components/banner"
import Newsletter from "@modules/home/components/newsletter"
import ProcessSteps from "@modules/home/components/process-steps"
import Makers from "@modules/home/components/makers"
import Faq from "@modules/home/components/faq"
import Lookbook from "@modules/home/components/lookbook"
import AnimatedSection from "@modules/home/components/animated-section"
import { listCollections } from "@lib/data/collections"
import { listCategories } from "@lib/data/categories"
import { getRegion } from "@lib/data/regions"
import { getWebsite, AnimationType } from "@lib/data/website"
import {
  buildLocalizedAlternates,
  getFirstProductImageFor,
} from "@lib/util/seo"
import { getRequestBaseURL } from "@lib/util/base-url"

import ThemeEditorBridge from "@modules/layout/components/theme-editor-bridge"
import ShellElements from "@modules/shell/render"
import { readShell } from "@modules/shell/types"
import { readShellStyles } from "@modules/shell/styles/read"


export async function generateMetadata(props: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await props.params
  const alternates = await buildLocalizedAlternates(countryCode, "")

  /**
   * Read the tenant's own copy, exactly as the root layout does.
   *
   * This used to be `NEXT_PUBLIC_STORE_NAME || "Store"` plus a hardcoded
   * description, which ignored the theme the partner had already filled in.
   * On a live storefront that rendered `<title>Store | Unique Pashmina</title>`
   * and shared the starter's boilerplate blurb to every social card — while
   * the theme carried a real store name, tagline and hero description. The env
   * var stays as the fallback for a storefront whose backend is unreachable.
   */
  const website = await getWebsite().catch(() => null)
  const theme = website?.theme

  const storeName =
    theme?.branding?.store_name || process.env.NEXT_PUBLIC_STORE_NAME || "Store"
  // The homepage title is the brand itself, so opt out of the root layout's
  // `%s | <store>` template rather than rendering "Store | Store".
  const title = theme?.hero?.title
    ? `${storeName} — ${theme.hero.title}`
    : storeName
  const description =
    theme?.hero?.description ||
    theme?.branding?.tagline ||
    "Shop handmade, locally sourced, and ethically produced fashion."

  // OG image preference: the hero the partner chose, then the first catalogue
  // product's thumbnail, then the static logo. The hero is what a visitor sees
  // first, so it is the honest preview of the page being shared.
  const firstProductImage = await getFirstProductImageFor({ countryCode })
  const baseUrl = await getRequestBaseURL()
  const ogImage =
    theme?.hero?.background_image_url ||
    firstProductImage ||
    `${baseUrl}/logo.png`

  return {
    title: { absolute: title },
    description,
    alternates,
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: ogImage, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  }
}

export default async function Home(props: {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const params = await props.params
  const search = await props.searchParams
  const isThemeEditor = search.theme_editor === "true"

  const { countryCode } = params

  const [region, { collections }, categories, website] = await Promise.all([
    getRegion(countryCode),
    listCollections({ fields: "id, handle, title" }),
    listCategories().catch(() => []),
    getWebsite(undefined, { noCache: isThemeEditor }).catch(() => null),
  ])

  if (!region) return null

  const theme = website?.theme

  // The shell drawing (jyt#3033): a store that turned it on is drawn from its
  // shell, so every block type takes its real place in the order. Every other
  // store (including one whose theme carries a shell but no switch) as before.
  const shell = readShellStyles(theme) ? readShell(theme) : null
  if (shell && !isThemeEditor) {
    return <ShellElements elements={shell.home} theme={theme} region={region} />
  }

  const hs = theme?.home_sections
  const animations = theme?.animations
  const animationsEnabled = animations?.enabled !== false
  const sectionAnimation: AnimationType = animationsEnabled
    ? (animations?.section_entrance === "stagger" ? "fade-up" : animations?.section_entrance || "none")
    : "none"
  const staggerDelay = animations?.stagger_delay || 100
  const useStagger = animationsEnabled && animations?.section_entrance === "stagger"

  const showCollections = hs?.show_featured_collections !== false
  const showCategories = hs?.show_categories === true
  const sectionsOrder = hs?.sections_order || ["hero", "collections", "categories"]
  const collectionCount = hs?.featured_collection_count || collections?.length || 3
  const productsPerCollection = hs?.products_per_collection || 3
  const collectionHeading = hs?.collection_heading
  const categoryHeading = hs?.category_heading

  const displayCollections = collections?.slice(0, collectionCount) || []
  const topCategories = (categories || []).filter((c: any) => !c.parent_category).slice(0, 6)

  let sectionIndex = 0
  const renderSection = (section: string) => {
    const idx = sectionIndex++
    const delay = useStagger ? idx * staggerDelay : 0

    switch (section) {
      case "hero":
        return <Hero key="hero" theme={theme} isThemeEditor={isThemeEditor} />
      case "collections":
        return showCollections && displayCollections.length > 0 ? (
          <AnimatedSection
            key="collections"
            animation={sectionAnimation}
            delay={delay}
            data-theme-section="collections"
          >
            {collectionHeading && (
              <div className="content-container pt-12">
                <h2 className="text-2xl font-semibold" data-theme-el="collection-heading">
                  {collectionHeading}
                </h2>
              </div>
            )}
            <ul className="flex flex-col gap-x-6">
              <FeaturedProducts
                collections={displayCollections}
                region={region}
                maxProducts={productsPerCollection}
                sampleProductName={hs?.empty_state_product_name}
              />
            </ul>
          </AnimatedSection>
        ) : showCollections && isThemeEditor ? (
          <AnimatedSection
            key="collections"
            animation={sectionAnimation}
            delay={delay}
            data-theme-section="collections"
            className="content-container py-12"
          >
            <h2 className="text-2xl font-semibold text-ui-fg-subtle" data-theme-el="collection-heading">
              {collectionHeading || "Featured Collections"}
            </h2>
            <SampleProductGrid name={hs?.empty_state_product_name} />
          </AnimatedSection>
        ) : null
      case "categories":
        return showCategories ? (
          <AnimatedSection key="categories" animation={sectionAnimation} delay={delay}>
            <HomeCategories
              categories={topCategories}
              heading={categoryHeading}
              isThemeEditor={isThemeEditor}
            />
          </AnimatedSection>
        ) : null
      case "trust_banner":
        return (
          <AnimatedSection key="trust_banner" animation={sectionAnimation} delay={delay}>
            <TrustBanner theme={theme} isThemeEditor={isThemeEditor} />
          </AnimatedSection>
        )
      case "text_with_image":
        return (
          <AnimatedSection key="text_with_image" animation={sectionAnimation} delay={delay}>
            <TextWithImage theme={theme} isThemeEditor={isThemeEditor} />
          </AnimatedSection>
        )
      case "testimonials":
        return (
          <AnimatedSection key="testimonials" animation={sectionAnimation} delay={delay}>
            <Testimonials theme={theme} isThemeEditor={isThemeEditor} />
          </AnimatedSection>
        )
      case "banner":
        return (
          <AnimatedSection key="banner" animation={sectionAnimation} delay={delay}>
            <Banner theme={theme} isThemeEditor={isThemeEditor} />
          </AnimatedSection>
        )
      case "newsletter":
        return (
          <AnimatedSection key="newsletter" animation={sectionAnimation} delay={delay}>
            <Newsletter theme={theme} isThemeEditor={isThemeEditor} />
          </AnimatedSection>
        )
      case "process_steps":
        return (
          <AnimatedSection key="process_steps" animation={sectionAnimation} delay={delay}>
            <ProcessSteps theme={theme} isThemeEditor={isThemeEditor} />
          </AnimatedSection>
        )
      case "makers":
        return (
          <AnimatedSection key="makers" animation={sectionAnimation} delay={delay}>
            <Makers theme={theme} isThemeEditor={isThemeEditor} />
          </AnimatedSection>
        )
      case "faq":
        return (
          <AnimatedSection key="faq" animation={sectionAnimation} delay={delay}>
            <Faq theme={theme} isThemeEditor={isThemeEditor} />
          </AnimatedSection>
        )
      case "lookbook":
        return (
          <AnimatedSection key="lookbook" animation={sectionAnimation} delay={delay}>
            <Lookbook theme={theme} isThemeEditor={isThemeEditor} />
          </AnimatedSection>
        )
      default:
        return null
    }
  }

  return (
    <>
      {sectionsOrder.map(renderSection)}
      {isThemeEditor && <ThemeEditorBridge />}
    </>
  )
}

function SampleProductGrid({ name }: { name?: string }) {
  const productName = name || "Sample Product"
  return (
    <div className="grid grid-cols-2 small:grid-cols-3 gap-x-6 gap-y-12 mt-8">
      {[1, 2, 3].map((i) => (
        <div key={i} className="group">
          <div className="aspect-[11/14] bg-ui-bg-subtle rounded-lg mb-4" />
          <div className="flex justify-between">
            <span className="text-ui-fg-subtle text-sm">{productName} {i}</span>
            <span className="text-ui-fg-muted text-sm">$0.00</span>
          </div>
        </div>
      ))}
    </div>
  )
}
