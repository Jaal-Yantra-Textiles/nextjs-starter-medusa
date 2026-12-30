import { Suspense } from "react"

import { retrieveCart } from "@lib/data/cart"
import { listRegions } from "@lib/data/regions"
import { listLocales } from "@lib/data/locales"
import { getLocale } from "@lib/data/locale-actions"
import { StoreRegion } from "@medusajs/types"
import { STORE_NAME } from "@lib/constants"
import { HeaderLayout, WebsiteTheme } from "@lib/data/website"
import { MagnifyingGlass } from "@medusajs/icons"
import { clx } from "@medusajs/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import CartButton from "@modules/layout/components/cart-button"
import DesktopMenu from "@modules/layout/components/desktop-menu"
import SideMenu from "@modules/layout/components/side-menu"
import { buildMenu } from "@modules/layout/lib/build-menu"
import EditorialHeader from "@modules/shell/editorial-header"
import ShellHeader from "@modules/shell/headers/shell-header"
import ScrollFlag from "@modules/shell/headers/scroll-flag"
import { readShellStyles, styleFlag, styleWord } from "@modules/shell/styles/read"

const HEADER_LAYOUTS: HeaderLayout[] = ["classic", "inline", "stacked", "minimal"]

/** " (2)" after the word Cart in the phone's bottom bar; nothing when it is empty. */
async function CartCount() {
  const cart = await retrieveCart().catch(() => null)
  const count = (cart?.items || []).reduce((n, item) => n + (item.quantity || 0), 0)
  return count > 0 ? <> ({count})</> : null
}

export default async function Nav({ theme }: { theme?: WebsiteTheme | null }) {
  const [regions, locales, currentLocale, menu] = await Promise.all([
    listRegions().then((regions: StoreRegion[]) => regions),
    listLocales(),
    getLocale(),
    buildMenu(theme),
  ])

  const storeName = theme?.branding?.store_name || STORE_NAME
  const logoUrl = theme?.branding?.logo_url
  const nav = theme?.navigation
  const sticky = nav?.sticky ?? true

  // The shell drawing (jyt#3033): its own header variants, and a header that
  // can shrink while scrolling. Every other store skips this.
  const shell = readShellStyles(theme)
  const shellVariant = shell ? (theme?.layout?.header as string | undefined) : undefined
  const shrink = !!shell && styleFlag(shell, "header", "shrink_on_scroll") === true
  if (shell && shellVariant === "editorial") {
    return <EditorialHeader theme={theme} links={menu.map((item) => ({ label: String(item.label || ""), href: String(item.href || "/") }))} />
  }
  if (shell && (shellVariant === "mega" || shellVariant === "drawer")) {
    const bottomBar = styleFlag(shell, "mobile_menu", "bottom_bar") === true
    return (
      <ShellHeader
        variant={shellVariant}
        menu={menu}
        storeName={storeName}
        logoUrl={logoUrl}
        showAccount={nav?.show_account_link ?? true}
        showSearch={nav?.show_search ?? false}
        sticky={styleFlag(shell, "header", "sticky") ?? sticky}
        shrink={shrink}
        transparentOnHero={styleFlag(shell, "header", "transparent_on_hero") === true}
        drawerSide={styleWord(shell, "mobile_menu", "side", ["left", "right"] as const) ?? "left"}
        bottomBar={bottomBar}
        cartCount={
          bottomBar ? (
            <Suspense fallback={null}>
              <CartCount />
            </Suspense>
          ) : null
        }
        cart={
          nav?.show_cart_icon === false ? null : (
            <Suspense
              fallback={
                <LocalizedClientLink href="/cart" data-testid="nav-cart-link">
                  Cart (0)
                </LocalizedClientLink>
              }
            >
              <CartButton />
            </Suspense>
          )
        }
      />
    )
  }
  const shellAttrs = shell ? { "data-sh-shrink": shrink ? "true" : "false", "data-sh-scrolled": "false" } : {}
  const navStyle = nav?.style ?? "bordered"
  const showAccountLink = nav?.show_account_link ?? true
  const showCartIcon = nav?.show_cart_icon ?? true
  const showSearch = nav?.show_search ?? false
  const requested = theme?.layout?.header
  const layout: HeaderLayout =
    requested && HEADER_LAYOUTS.includes(requested) ? requested : "classic"

  const sideMenu = (
    <SideMenu
      regions={regions}
      locales={locales}
      currentLocale={currentLocale}
      theme={theme}
      items={menu}
    />
  )

  const logo = (size: "normal" | "large" = "normal") => (
    <LocalizedClientLink
      href="/"
      className={clx(
        "hover:text-ui-fg-base uppercase",
        size === "large" ? "txt-compact-xlarge-plus small:text-2xl tracking-[0.2em]" : "txt-compact-xlarge-plus"
      )}
      data-testid="nav-store-link"
    >
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={storeName}
          className={clx("object-contain", size === "large" ? "h-8 small:h-12" : "h-8")}
        />
      ) : (
        storeName
      )}
    </LocalizedClientLink>
  )

  // Search and cart wrappers are always rendered so the bridge can toggle
  // them with a simple `hidden` class swap — no client-side reconstruction.
  const icons = (
    <div className="flex items-center gap-x-6 h-full">
      <div className="hidden small:flex items-center gap-x-6 h-full">
        {showAccountLink && (
          <LocalizedClientLink
            className="hover:text-ui-fg-base"
            href="/account"
            data-testid="nav-account-link"
          >
            Account
          </LocalizedClientLink>
        )}
        <LocalizedClientLink
          href="/store"
          className={clx(
            "hover:text-ui-fg-base items-center",
            showSearch ? "flex" : "hidden"
          )}
          data-nav-search=""
          aria-label="Search"
        >
          <MagnifyingGlass />
        </LocalizedClientLink>
      </div>
      <div
        className={clx("flex items-center", !showCartIcon && "hidden")}
        data-nav-cart-wrapper=""
      >
        <Suspense
          fallback={
            <LocalizedClientLink
              className="hover:text-ui-fg-base flex gap-2"
              href="/cart"
              data-testid="nav-cart-link"
            >
              Cart (0)
            </LocalizedClientLink>
          }
        >
          <CartButton />
        </Suspense>
      </div>
    </div>
  )

  let bar: React.ReactNode
  if (layout === "inline") {
    bar = (
      <nav className="content-container txt-xsmall-plus text-ui-fg-subtle flex items-center gap-x-10 w-full h-full text-small-regular">
        <div className="small:hidden h-full">{sideMenu}</div>
        <div className="flex items-center h-full">{logo()}</div>
        <div className="flex-1 h-full">
          <DesktopMenu items={menu} />
        </div>
        {icons}
      </nav>
    )
  } else if (layout === "stacked") {
    bar = (
      <nav className="txt-xsmall-plus text-ui-fg-subtle w-full text-small-regular">
        <div className="content-container flex items-center justify-between h-16 small:h-20">
          <div className="flex-1 basis-0 h-full flex items-center">
            <div className="small:hidden h-full">{sideMenu}</div>
          </div>
          <div className="flex items-center h-full">{logo("large")}</div>
          <div className="flex-1 basis-0 h-full flex justify-end">{icons}</div>
        </div>
        <div className="hidden small:block border-t border-ui-border-base">
          <div className="content-container h-11">
            <DesktopMenu items={menu} align="center" />
          </div>
        </div>
      </nav>
    )
  } else if (layout === "minimal") {
    bar = (
      <nav className="content-container txt-xsmall-plus text-ui-fg-subtle flex items-center justify-between w-full h-full text-small-regular">
        <div className="flex items-center h-full">{logo()}</div>
        <div className="flex items-center gap-x-6 h-full">
          {icons}
          <div className="h-full">{sideMenu}</div>
        </div>
      </nav>
    )
  } else {
    bar = (
      <nav className="content-container txt-xsmall-plus text-ui-fg-subtle flex items-center justify-between w-full h-full text-small-regular">
        <div className="flex-1 basis-0 h-full flex items-center">
          <div className="h-full">{sideMenu}</div>
        </div>
        <div className="flex items-center h-full">{logo()}</div>
        <div className="flex-1 basis-0 h-full flex justify-end">{icons}</div>
      </nav>
    )
  }

  return (
    <div
      className={clx("group", sticky && "sticky top-0 inset-x-0 z-50")}
      data-theme-section="nav"
      data-nav-sticky={sticky ? "true" : "false"}
      data-nav-style={navStyle}
      data-nav-layout={layout}
      {...shellAttrs}
    >
      {shrink && <ScrollFlag />}
      <header
        className={clx(
          "relative mx-auto duration-200",
          layout === "stacked" ? "h-auto" : "h-16",
          navStyle === "transparent" ? "" : "bg-white",
          navStyle === "bordered" && "border-b border-ui-border-base"
        )}
      >
        {bar}
      </header>
    </div>
  )
}
