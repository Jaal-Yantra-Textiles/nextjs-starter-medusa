import { listCategories } from "@lib/data/categories"
import { listCollections } from "@lib/data/collections"
import { NavLink, WebsiteTheme } from "@lib/data/website"

const MAX_CHILDREN = 8

/**
 * The shop's menu. A partner's own `navigation.links` always win. Otherwise
 * the menu is built from the shop's own catalog, so a new shop gets a real
 * menu (Shop ▸ its categories, Collections ▸ its collections) instead of a
 * generic Home / Store / Account / Cart list.
 */
export async function buildMenu(theme?: WebsiteTheme | null): Promise<NavLink[]> {
  const own = theme?.navigation?.links
  if (own && own.length > 0) return own

  const [categories, collections] = await Promise.all([
    listCategories().catch(() => []),
    listCollections({ fields: "id,handle,title" })
      .then((r) => r.collections)
      .catch(() => []),
  ])

  const topCategories = (categories || [])
    .filter((c) => !c.parent_category_id && !c.parent_category)
    .slice(0, MAX_CHILDREN)
    .map((c) => ({ label: c.name, href: `/categories/${c.handle}` }))

  const shopChildren = topCategories.length
    ? [{ label: "All products", href: "/store" }, ...topCategories]
    : undefined

  const menu: NavLink[] = [
    { label: "Home", href: "/" },
    { label: "Shop", href: "/store", children: shopChildren },
  ]

  const collectionLinks = (collections || [])
    .slice(0, MAX_CHILDREN)
    .map((c) => ({ label: c.title, href: `/collections/${c.handle}` }))
  if (collectionLinks.length) {
    menu.push({
      label: "Collections",
      href: collectionLinks[0].href,
      children: collectionLinks,
    })
  }

  return menu
}
