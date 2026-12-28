import { HttpTypes } from "@medusajs/types"

import { getCollectionByHandle } from "@lib/data/collections"
import { listProducts } from "@lib/data/products"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ProductPreview from "@modules/products/components/product-preview"

import { ShellElement } from "./types"

const COLUMNS: Record<string, string> = {
  "grid-2": "grid-cols-2",
  "grid-3": "grid-cols-2 small:grid-cols-3",
  "grid-4": "grid-cols-2 small:grid-cols-4",
}

/**
 * Shell drawing (jyt#3033): the `featured_products` shell element.
 * Exactly the products named, in that order; or one collection; or the newest.
 */
export default async function ShellFeaturedProducts({
  element,
  region,
}: {
  element: ShellElement
  region: HttpTypes.StoreRegion
}) {
  const s = element.settings as {
    heading?: string
    subheading?: string
    product_handles?: string[]
    collection_handle?: string
    limit?: number
    cta_text?: string
    cta_link?: string
  }
  const limit = s.limit || 6
  const fields = "*variants.calculated_price"
  let products: HttpTypes.StoreProduct[] = []

  if (s.product_handles?.length) {
    const {
      response: { products: found },
    } = await listProducts({
      regionId: region.id,
      queryParams: { handle: s.product_handles, fields, limit: s.product_handles.length } as any,
    })
    // The order the partner chose, not the order the API answered in.
    products = s.product_handles
      .map((handle) => found.find((p) => p.handle === handle))
      .filter(Boolean) as HttpTypes.StoreProduct[]
  } else if (s.collection_handle) {
    const collection = await getCollectionByHandle(s.collection_handle).catch(() => null)
    if (collection) {
      const { response } = await listProducts({
        regionId: region.id,
        queryParams: { collection_id: [collection.id], fields, limit } as any,
      })
      products = response.products
    }
  } else {
    const { response } = await listProducts({
      regionId: region.id,
      queryParams: { fields, limit, order: "-created_at" } as any,
    })
    products = response.products
  }
  products = products.slice(0, limit)
  if (!products.length) return null

  return (
    <section className="content-container py-12 small:py-20" data-shell-element={element.id}>
      {(s.heading || s.subheading) && (
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            {s.heading && <h2 className="text-2xl small:text-3xl">{s.heading}</h2>}
            {s.subheading && <p className="mt-2 text-ui-fg-subtle">{s.subheading}</p>}
          </div>
          {s.cta_text && s.cta_link && (
            <LocalizedClientLink href={s.cta_link} className="underline underline-offset-4">
              {s.cta_text}
            </LocalizedClientLink>
          )}
        </div>
      )}
      <ul className={`grid ${COLUMNS[element.variant || "grid-3"] || COLUMNS["grid-3"]} gap-x-6 gap-y-12`}>
        {products.map((product) => (
          <li key={product.id}>
            <ProductPreview product={product} region={region} isFeatured />
          </li>
        ))}
      </ul>
    </section>
  )
}
