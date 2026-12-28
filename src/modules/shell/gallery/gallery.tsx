import { Button, Input } from "@medusajs/ui"

import ProductPreview from "@modules/products/components/product-preview"
import EmptyCartMessage from "@modules/cart/components/empty-cart-message"

import { COLLECTION_CARD_VARIANTS, CollectionCard, STORY_CARD_VARIANTS, StoryCard } from "../cards"
import { shellFont } from "../fonts"
import ShellHeader from "../headers/shell-header"
import ShellHero from "../heroes"
import { buildShellCss } from "../styles/css"
import { readShellStyles } from "../styles/read"
import { SAMPLE_MENU, SAMPLE_PRICES, SAMPLE_PRODUCT_NAMES, SampleBrand } from "./samples"

/**
 * The shell component gallery (jyt#3033): every new header, hero and card,
 * and the re-dressed buttons, type, cart and empty state, drawn for each
 * sample brand by the same engine a live shell store uses.
 */

const PRODUCT_CARD_VARIANTS = ["standard", "minimal", "bordered", "overlay"] as const

function cssFor(brand: SampleBrand, scope: string, extra: Record<string, Record<string, unknown>> = {}) {
  const values = { ...brand.theme.shell.styles.values }
  for (const [k, v] of Object.entries(extra)) values[k] = { ...(values[k] || {}), ...v }
  const styles = readShellStyles({ shell: { styles: { ...brand.theme.shell.styles, values } } })!
  return buildShellCss(styles, {
    scope,
    fonts: { body: shellFont(brand.fonts.body), heading: shellFont(brand.fonts.heading) },
  })
}

function fakeProduct(i: number, image: string): any {
  const amount = SAMPLE_PRICES[i % SAMPLE_PRICES.length]
  const sale = i === 1
  return {
    id: `sample_${i}`,
    handle: `sample-${i}`,
    title: SAMPLE_PRODUCT_NAMES[i % SAMPLE_PRODUCT_NAMES.length],
    thumbnail: image,
    images: [{ url: image }],
    variants: [
      {
        id: `variant_${i}`,
        calculated_price: {
          calculated_amount: sale ? Math.round(amount * 0.8) : amount,
          original_amount: amount,
          currency_code: "inr",
          calculated_price: { price_list_type: sale ? "sale" : null },
        },
      },
    ],
  }
}

function Label({ children, note }: { children: React.ReactNode; note?: string }) {
  return (
    <div className="sh-container content-container pt-14 pb-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--sh-text-muted)]">{children}</p>
      {note && <p className="text-[12px] text-[var(--sh-text-muted)]">{note}</p>}
    </div>
  )
}

const CartStub = ({ heading }: { heading: string }) => (
  <span className="text-sm" data-testid="nav-cart-link">
    {heading} (2)
  </span>
)

function Swatches({ brand }: { brand: SampleBrand }) {
  const palette = readShellStyles(brand.theme)!.palette
  return (
    <div className="flex flex-wrap gap-2">
      {Object.entries(palette).map(([role, hex]) => (
        <div key={role} className="flex items-center gap-2 rounded-full border border-[var(--sh-border)] bg-[var(--sh-surface)] py-1 pl-1 pr-3">
          <span className="h-5 w-5 rounded-full border border-black/10" style={{ background: hex }} />
          <span className="font-mono text-[11px]">
            {role} {hex}
          </span>
        </div>
      ))}
    </div>
  )
}

export default function BrandGallery({ brand }: { brand: SampleBrand }) {
  const scope = `[data-sh-brand="${brand.key}"]`
  const values = brand.theme.shell.styles.values
  const cartHeading = String(values.cart_drawer?.heading || "Cart")
  const hero = (image?: string) => ({
    badge_text: "New season · handwoven",
    title: brand.key === "woven" ? "Cloth that remembers the hand" : "Indigo, after dark",
    subtitle: "Small-batch weaves from family looms, dyed and finished by the people who made them.",
    description: "Small-batch weaves from family looms, dyed and finished by the people who made them.",
    background_image_url: image,
    overlay_opacity: 30,
    cta_text: "Shop the collection",
    cta_link: "/store",
    secondary_cta_text: "Meet the makers",
    secondary_cta_link: "/store",
  })

  return (
    <section id={brand.key} data-sh-brand={brand.key} className="relative">
      <style dangerouslySetInnerHTML={{ __html: cssFor(brand, scope) }} />

      <div className="sh-container content-container py-12 flex flex-col gap-4 border-b border-[var(--sh-border)]">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--sh-text-muted)]">Sample brand</p>
        <h2 className="text-4xl">{brand.name}</h2>
        <p className="max-w-2xl text-[var(--sh-text-muted)]">
          {brand.blurb} Fonts: {brand.fonts.heading} / {brand.fonts.body}, served from the shop itself.
        </p>
        <Swatches brand={brand} />
      </div>

      <Label note="Sticky inside this brand; it shrinks once you scroll. Hover Shop or Collections, or open with the arrow / keyboard. On a phone it becomes the drawer.">
        Header · mega menu
      </Label>
      <ShellHeader
        variant="mega"
        menu={SAMPLE_MENU}
        storeName={brand.name}
        sticky
        shrink
        showSearch
        brand={brand.key}
        cart={<CartStub heading={cartHeading} />}
      />

      <Label>Hero · editorial</Label>
      <ShellHero variant="editorial" hero={hero(brand.heroImage)} fallbackTitle={brand.name} />

      <Label>Hero · framed</Label>
      <ShellHero variant="framed" hero={hero(brand.images[1])} fallbackTitle={brand.name} />

      <Label>Hero · minimal</Label>
      <ShellHero variant="minimal" hero={hero()} fallbackTitle={brand.name} />

      <Label note="Menu button opens a focus-trapped drawer; sections fold open.">Header · drawer</Label>
      <ShellHeader
        variant="drawer"
        menu={SAMPLE_MENU}
        storeName={brand.name}
        contained
        sticky={false}
        brand={brand.key}
        cart={<CartStub heading={cartHeading} />}
      />

      {PRODUCT_CARD_VARIANTS.map((variant) => {
        const sub = `${brand.key}-card-${variant}`
        return (
          <div key={variant} data-sh-brand={sub}>
            <style dangerouslySetInnerHTML={{ __html: cssFor(brand, `[data-sh-brand="${sub}"]`, { product_card: { variant } }) }} />
            <Label note="The shop's own product card, re-dressed by the style word alone.">{`Product card · ${variant}`}</Label>
            <div className="sh-container content-container">
              <ul data-testid="products-list" className="grid grid-cols-2 small:grid-cols-4 gap-x-6 gap-y-8">
                {brand.images.map((image, i) => (
                  <li key={i}>
                    <ProductPreview product={fakeProduct(i, image)} region={{} as any} />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )
      })}

      {COLLECTION_CARD_VARIANTS.map((variant) => (
        <div key={variant}>
          <Label>{`Collection card · ${variant}`}</Label>
          <div className="sh-container content-container grid grid-cols-1 small:grid-cols-3 gap-6">
            {["Monsoon weaves", "Ikat stories", "Block print"].map((title, i) => (
              <CollectionCard key={title} variant={variant} title={title} label={`${6 + i * 3} pieces`} href="/store" image={brand.images[(i + 1) % 4]} />
            ))}
          </div>
        </div>
      ))}

      {STORY_CARD_VARIANTS.map((variant) => (
        <div key={variant}>
          <Label>{`Story card · ${variant}`}</Label>
          <div className="sh-container content-container grid grid-cols-1 small:grid-cols-3 gap-4">
            {[
              ["Spinning", "Cotton spun by hand in the dry months."],
              ["Dyeing", "Indigo vats kept alive for three generations."],
              ["Weaving", "Twelve days on the loom for one saree."],
            ].map(([title, body], i) => (
              <StoryCard
                key={title}
                variant={variant}
                number={`${["I", "II", "III"][i]}: `}
                title={title}
                body={body}
                image={brand.images[(i + 2) % 4]}
                muted={variant === "plain" && i !== 0}
              />
            ))}
          </div>
        </div>
      ))}

      <Label note="Medusa's own buttons and fields, re-dressed; the type scale; a link in text.">Buttons, type, forms</Label>
      <div className="sh-container content-container grid grid-cols-1 small:grid-cols-2 gap-10 pb-6">
        <div className="flex flex-col gap-3">
          <h1>Heading one</h1>
          <h2>Heading two</h2>
          <h3>Heading three</h3>
          <p className="max-w-md">
            Body text in the brand&apos;s body font. Links in running text <a href="#top">look like this</a>, and
            secondary notes are <span className="text-ui-fg-subtle">muted like this</span>.
          </p>
        </div>
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary">Add to bag</Button>
            <Button variant="secondary">Save for later</Button>
            <a href="#top" className="sh-btn sh-btn-primary inline-flex items-center px-6 py-3 text-sm">
              Shop now
            </a>
            <a href="#top" className="sh-btn sh-btn-secondary inline-flex items-center px-6 py-3 text-sm">
              Our story
            </a>
          </div>
          <div className="flex max-w-sm flex-col gap-2" data-sh-part="form">
            <label className="text-sm" htmlFor={`${brand.key}-email`}>
              Newsletter
            </label>
            <Input id={`${brand.key}-email`} placeholder="you@example.com" />
          </div>
        </div>
      </div>

      <Label note="Named by cart.heading / cart_drawer.heading and empty_state.title / .body.">Cart drawer heading and empty state</Label>
      <div className="sh-container content-container grid grid-cols-1 small:grid-cols-2 gap-8">
        <div data-sh-part="cart_drawer" className="w-full max-w-[420px] border border-[var(--sh-border)] bg-[var(--sh-surface)]">
          <div className="p-4 flex items-center justify-center">
            <h3 className="text-large-semi">{cartHeading}</h3>
          </div>
          <div className="px-4 pb-6 flex gap-4 items-center">
            <img src={brand.images[0]} alt="" className="sh-image h-24 w-20 object-cover" />
            <div className="flex-1">
              <p>{SAMPLE_PRODUCT_NAMES[0]}</p>
              <p className="text-sm text-ui-fg-subtle">Qty 1</p>
            </div>
            <p>₹2,400</p>
          </div>
        </div>
        <div className="-my-40">
          <EmptyCartMessage theme={brand.theme as any} />
        </div>
      </div>

      <Label>Footer colours</Label>
      <footer data-theme-section="footer" className="w-full">
        <div className="sh-container content-container grid grid-cols-2 small:grid-cols-4 gap-8 py-16 text-sm">
          <div className="col-span-2 flex flex-col gap-3">
            <p className="text-xl">{brand.name}</p>
            <p className="max-w-xs opacity-80">Handwoven in small batches. Every piece carries its maker&apos;s name.</p>
          </div>
          <ul className="flex flex-col gap-2">
            <li><a href="#top">Shop</a></li>
            <li><a href="#top">Makers</a></li>
            <li><a href="#top">Journal</a></li>
          </ul>
          <ul className="flex flex-col gap-2">
            <li><a href="#top">Shipping</a></li>
            <li><a href="#top">Returns</a></li>
            <li><a href="#top">Contact</a></li>
          </ul>
        </div>
      </footer>
    </section>
  )
}
