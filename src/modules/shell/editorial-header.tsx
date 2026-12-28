import { retrieveCart } from "@lib/data/cart"
import { STORE_NAME } from "@lib/constants"
import { WebsiteTheme } from "@lib/data/website"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

import { LocalTime, MenuStrip, StripLink } from "./editorial-header-client"

const LOGO_SIZE: Record<string, string> = { small: "h-8", medium: "h-12", large: "h-16 small:h-20" }

/**
 * Shell drawing (jyt#3033): the `editorial` header variant.
 *
 * No bar. A line of small grey text across the top (place and local time at the
 * left, address lines at the far right), the menu as a small strip of underlined
 * words that floats while scrolling, and the logo set apart, off-centre.
 */
export default async function EditorialHeader({
  theme,
  links,
}: {
  theme?: WebsiteTheme | null
  links: StripLink[]
}) {
  const nav: any = (theme as any)?.navigation || {}
  const storeName = theme?.branding?.store_name || STORE_NAME
  const logoUrl = theme?.branding?.logo_url
  const cart = await retrieveCart().catch(() => null)
  const cartCount = (cart?.items || []).reduce((n: number, item: any) => n + (item.quantity || 0), 0)
  const metaRight: Array<{ text: string }> = Array.isArray(nav.meta_right) ? nav.meta_right.slice(0, 4) : []
  const position = nav.logo_position || "left"
  const overlap = nav.logo_overlap === true

  return (
    <div data-theme-section="nav" data-nav-layout="editorial" className="shell-ed-header">
      <div className="shell-ed-meta shell-ed-meta-left">
        {nav.meta_left}
        {nav.meta_left && nav.show_local_time ? ". " : ""}
        {nav.show_local_time && <LocalTime timeZone={nav.time_zone} />}
      </div>
      <MenuStrip
        links={links}
        navStyle={nav.nav_style || "underline"}
        floating={nav.floating_on_scroll === true}
        showSearch={nav.show_search ?? false}
        showCart={nav.show_cart_icon ?? true}
        showAccount={nav.show_account_link ?? false}
        cartCount={cartCount}
      />
      <div className="shell-ed-meta shell-ed-meta-right">
        {metaRight.map((line, i) => (
          <div key={i}>{line.text}</div>
        ))}
      </div>
      <LocalizedClientLink
        href="/"
        className={`shell-ed-logo shell-ed-logo-${position} ${overlap ? "shell-ed-logo-overlap" : ""}`}
        data-testid="nav-store-link"
      >
        {logoUrl ? (
          <img src={logoUrl} alt={storeName} className={`${LOGO_SIZE[nav.logo_size || "medium"] || LOGO_SIZE.medium} w-auto object-contain`} />
        ) : (
          storeName
        )}
      </LocalizedClientLink>
    </div>
  )
}
