"use client"

import { Dialog, DialogBackdrop, DialogPanel } from "@headlessui/react"
import { usePathname } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"

import type { NavLink } from "@lib/data/website"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

import BottomBar, { hidesBottomBar } from "./bottom-bar"

/**
 * Shell header variants (jyt#3033), drawn only for a store whose drawing is
 * "shell":
 *
 * - `mega`: logo left, links in the bar; a link with children opens a full
 *   width panel of its children with a feature tile. Opens on hover (with a
 *   short intent delay), on click of its chevron, and from the keyboard; Esc
 *   and leaving the header close it.
 * - `drawer`: menu button, centred logo, cart. The menu slides in from the
 *   side as a focus-trapped dialog (Headless UI, MIT), children fold open.
 *
 * Both fall back to the drawer on phones, both can stick and shrink while
 * scrolling. Every word drawn here is the store's own menu text; colours and
 * sizes come from the `--sh-*` variables.
 */

export type ShellHeaderProps = {
  variant: "mega" | "drawer"
  menu: NavLink[]
  storeName: string
  logoUrl?: string | null
  /** The live cart button (server rendered) or a stand-in in the gallery. */
  cart: React.ReactNode
  showAccount?: boolean
  showSearch?: boolean
  sticky?: boolean
  shrink?: boolean
  transparentOnHero?: boolean
  drawerSide?: "left" | "right"
  /** Phones: a floating menu at the foot of the screen (mobile_menu.bottom_bar). */
  bottomBar?: boolean
  /** The number of pieces in the cart, for the bottom bar (server rendered). */
  cartCount?: React.ReactNode
  /** Gallery only: draw inside a frame instead of the window (no fixed/sticky). */
  contained?: boolean
  /** Gallery only: the brand frame, repeated on the drawer (it opens outside the frame). */
  brand?: string
}

const isExternal = (href: string) => /^(https?:|mailto:|tel:)/i.test(href)

function MenuLink({
  href,
  className,
  children,
  onClick,
  ...rest
}: {
  href: string
  className?: string
  children: React.ReactNode
  onClick?: () => void
} & Record<string, unknown>) {
  return isExternal(href) ? (
    <a href={href} className={className} onClick={onClick} {...rest}>
      {children}
    </a>
  ) : (
    <LocalizedClientLink href={href} className={className} onClick={onClick} {...(rest as any)}>
      {children}
    </LocalizedClientLink>
  )
}

function useScrolled(enabled: boolean, threshold = 24) {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    if (!enabled) return
    const onScroll = () => setScrolled(window.scrollY > threshold)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [enabled, threshold])
  return scrolled
}

const Chevron = ({ open }: { open?: boolean }) => (
  <svg
    aria-hidden
    width="10"
    height="10"
    viewBox="0 0 10 10"
    className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}
  >
    <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
  </svg>
)

const Burger = () => (
  <svg aria-hidden width="22" height="22" viewBox="0 0 22 22">
    <path d="M3 7h16M3 15h16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)

function Logo({ storeName, logoUrl }: { storeName: string; logoUrl?: string | null }) {
  return (
    <LocalizedClientLink href="/" className="sh-logo flex items-center whitespace-nowrap text-lg tracking-[0.12em] uppercase" data-testid="nav-store-link">
      {logoUrl ? <img src={logoUrl} alt={storeName} className="h-8 max-h-[var(--sh-logo-h,40px)] w-auto object-contain" /> : storeName}
    </LocalizedClientLink>
  )
}

function Utilities({ showAccount, showSearch, cart }: Pick<ShellHeaderProps, "showAccount" | "showSearch" | "cart">) {
  return (
    <div className="flex items-center justify-end gap-x-5 text-sm whitespace-nowrap">
      {showSearch && (
        <LocalizedClientLink href="/store" aria-label="Search" className="hidden small:inline-flex hover:opacity-70 transition-opacity">
          <svg aria-hidden width="18" height="18" viewBox="0 0 20 20">
            <circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="m14 14 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </LocalizedClientLink>
      )}
      {showAccount && (
        <LocalizedClientLink href="/account" className="hidden small:inline hover:opacity-70 transition-opacity" data-testid="nav-account-link">
          Account
        </LocalizedClientLink>
      )}
      <div className="flex items-center">{cart}</div>
    </div>
  )
}

/* ── the slide-in drawer (both variants on phones, `drawer` everywhere) ──── */

function Drawer({
  open,
  onClose,
  menu,
  side,
  storeName,
  showAccount,
  contained,
  brand,
}: {
  open: boolean
  onClose: () => void
  menu: NavLink[]
  side: "left" | "right"
  storeName: string
  showAccount?: boolean
  contained?: boolean
  brand?: string
}) {
  const [expanded, setExpanded] = useState<number | null>(null)
  const from = side === "right" ? "data-[closed]:translate-x-full right-0" : "data-[closed]:-translate-x-full left-0"
  return (
    <Dialog open={open} onClose={onClose} className="relative z-[70]" data-sh-brand={brand}>
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/30 backdrop-blur-[2px] transition-opacity duration-300 ease-out data-[closed]:opacity-0"
      />
      <DialogPanel
        transition
        data-sh-part="mobile_menu"
        className={`sh-drawer fixed inset-y-0 ${from} flex w-[86vw] max-w-[400px] flex-col bg-[var(--sh-surface,#fff)] text-[var(--sh-text,#111)] shadow-[var(--sh-shadow-drawer,0_18px_40px_-8px_rgba(0,0,0,0.22))] transition-transform duration-300 ease-[cubic-bezier(.2,.7,.2,1)]`}
      >
        <div className="flex items-center justify-between px-6 h-16 border-b border-[var(--sh-border,#e5e7eb)]">
          <span className="text-sm tracking-[0.12em] uppercase">{storeName}</span>
          <button type="button" onClick={onClose} aria-label="Close menu" className="p-2 -mr-2 hover:opacity-70">
            <svg aria-hidden width="18" height="18" viewBox="0 0 18 18">
              <path d="M4 4l10 10M14 4 4 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-6 py-4" aria-label="Menu">
          <ul className="flex flex-col">
            {menu.map((item, i) => {
              const kids = item.children || []
              const isOpen = expanded === i
              return (
                <li key={`${item.label}-${i}`} className="border-b border-[var(--sh-border,#e5e7eb)] last:border-0">
                  <div className="flex items-center justify-between">
                    <MenuLink href={item.href} onClick={onClose} className="flex-1 py-4 text-lg">
                      {item.label}
                    </MenuLink>
                    {kids.length > 0 && (
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={`${isOpen ? "Hide" : "Show"} ${item.label}`}
                        onClick={() => setExpanded(isOpen ? null : i)}
                        className="p-3 -mr-3"
                      >
                        <Chevron open={isOpen} />
                      </button>
                    )}
                  </div>
                  {kids.length > 0 && (
                    <div
                      className="grid transition-[grid-template-rows] duration-300 ease-out"
                      style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}
                    >
                      <ul className="overflow-hidden">
                        {kids.map((child, j) => (
                          <li key={`${child.label}-${j}`}>
                            <MenuLink
                              href={child.href}
                              onClick={onClose}
                              className="block py-2 pl-3 text-[var(--sh-text-muted,#6b7280)] hover:text-[var(--sh-text,#111)] transition-colors"
                            >
                              {child.label}
                            </MenuLink>
                          </li>
                        ))}
                        <li className="h-3" />
                      </ul>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </nav>
        {showAccount && (
          <div className="px-6 py-5 border-t border-[var(--sh-border,#e5e7eb)]">
            <LocalizedClientLink href="/account" onClick={onClose} className="text-sm underline underline-offset-4">
              Account
            </LocalizedClientLink>
          </div>
        )}
      </DialogPanel>
    </Dialog>
  )
}

/* ── the header ──────────────────────────────────────────────────────────── */

export default function ShellHeader(props: ShellHeaderProps) {
  const {
    variant,
    menu,
    storeName,
    logoUrl,
    cart,
    showAccount = true,
    showSearch = false,
    sticky = true,
    shrink = false,
    transparentOnHero = false,
    drawerSide = "left",
    bottomBar = false,
    cartCount,
    contained = false,
    brand,
  } = props
  const pathname = usePathname() || "/"
  const scrolled = useScrolled(!contained && (shrink || transparentOnHero || sticky))
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [megaOpen, setMegaOpen] = useState<number | null>(null)
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isHome = /^\/[a-z]{2}\/?$/.test(pathname)

  const clearTimers = () => {
    if (openTimer.current) clearTimeout(openTimer.current)
    if (closeTimer.current) clearTimeout(closeTimer.current)
  }
  const openSoon = useCallback((i: number) => {
    clearTimers()
    openTimer.current = setTimeout(() => setMegaOpen(i), 80)
  }, [])
  const closeSoon = useCallback(() => {
    clearTimers()
    closeTimer.current = setTimeout(() => setMegaOpen(null), 160)
  }, [])

  useEffect(() => {
    setMegaOpen(null)
    setDrawerOpen(false)
  }, [pathname])

  useEffect(() => {
    if (megaOpen === null) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMegaOpen(null)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [megaOpen])

  useEffect(() => clearTimers, [])

  const here = "/" + pathname.split("/").slice(2).join("/")
  const current = (href: string) => (href === "/" ? here === "/" : here.startsWith(href))
  const showBottomBar = bottomBar && !contained && !hidesBottomBar(here)
  const active = megaOpen !== null ? menu[megaOpen] : null
  const activeKids = active?.children || []

  return (
    <div
      className={`group/sh ${sticky && !contained ? "sticky top-0 inset-x-0" : "relative"} z-50`}
      data-theme-section="nav"
      data-nav-layout={variant}
      data-sh-shrink={shrink ? "true" : "false"}
      data-sh-scrolled={scrolled ? "true" : "false"}
      data-sh-transparent={transparentOnHero && isHome ? "true" : "false"}
      onMouseLeave={variant === "mega" ? closeSoon : undefined}
    >
      <header
        data-sh-part="header"
        className="relative h-[var(--sh-header-height,64px)] min-h-[var(--sh-header-height,64px)] bg-[var(--sh-background,#fff)] border-b border-[var(--sh-border,#e5e7eb)]"
      >
        <div className="sh-container content-container h-full grid grid-cols-[1fr_auto_1fr] small:grid-cols-[auto_1fr_auto] items-center gap-x-8">
          {/* left: menu button (drawer everywhere, mega on phones) + logo */}
          <div className="flex items-center gap-x-4">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              aria-expanded={drawerOpen}
              className={`p-2 -ml-2 hover:opacity-70 transition-opacity ${variant === "mega" ? "small:hidden" : ""} ${
                showBottomBar ? "invisible small:visible" : ""
              }`}
              data-testid="nav-menu-button"
            >
              <Burger />
            </button>
            <div className={variant === "drawer" ? "hidden" : "hidden small:flex"}>
              <Logo storeName={storeName} logoUrl={logoUrl} />
            </div>
          </div>

          {/* middle: the logo (drawer, and mega on phones) or the mega links */}
          <div className="flex justify-center min-w-0">
            <div className={variant === "mega" ? "small:hidden" : ""}>
              <Logo storeName={storeName} logoUrl={logoUrl} />
            </div>
            {variant === "mega" && (
              <nav aria-label="Main" className="sh-nav hidden small:block">
                <ul className="sh-nav-links flex items-center gap-x-8 text-sm">
                  {menu.map((item, i) => {
                    const kids = item.children || []
                    return (
                      <li
                        key={`${item.label}-${i}`}
                        className="flex items-center gap-x-1"
                        onMouseEnter={() => (kids.length ? openSoon(i) : closeSoon())}
                      >
                        <MenuLink
                          href={item.href}
                          className="py-2 transition-opacity hover:opacity-70"
                          aria-current={current(item.href) ? "page" : undefined}
                        >
                          {item.label}
                        </MenuLink>
                        {kids.length > 0 && (
                          <button
                            type="button"
                            aria-expanded={megaOpen === i}
                            aria-controls="sh-mega-panel"
                            aria-label={`${item.label} menu`}
                            onClick={() => setMegaOpen(megaOpen === i ? null : i)}
                            className="p-1 opacity-70 hover:opacity-100"
                          >
                            <Chevron open={megaOpen === i} />
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </nav>
            )}
          </div>

          <Utilities showAccount={showAccount} showSearch={showSearch} cart={cart} />
        </div>

        {variant === "mega" && (
          <div
            id="sh-mega-panel"
            className="sh-mega-panel absolute inset-x-0 top-full hidden small:block bg-[var(--sh-surface,#fff)] border-b border-[var(--sh-border,#e5e7eb)] shadow-[var(--sh-shadow-drawer,0_18px_40px_-8px_rgba(0,0,0,0.18))]"
            data-open={activeKids.length ? "true" : "false"}
            onMouseEnter={clearTimers}
          >
            {active && activeKids.length > 0 && (
              <div className="sh-container content-container grid grid-cols-12 gap-x-8 py-10">
                <div className="col-span-8 grid grid-cols-3 gap-x-8 gap-y-3 content-start">
                  <p className="col-span-3 sh-label text-[var(--sh-text-muted,#6b7280)] mb-2">{active.label}</p>
                  {activeKids.map((child, j) => (
                    <MenuLink
                      key={`${child.label}-${j}`}
                      href={child.href}
                      onClick={() => setMegaOpen(null)}
                      className="group/link flex items-center gap-x-2 py-1 text-[15px] transition-colors hover:text-[var(--sh-primary,#111)]"
                    >
                      <span className="h-px w-0 bg-current transition-all duration-300 group-hover/link:w-3" />
                      {child.label}
                    </MenuLink>
                  ))}
                </div>
                <MenuLink
                  href={active.href}
                  onClick={() => setMegaOpen(null)}
                  className="col-span-4 relative overflow-hidden rounded-[var(--sh-radius-card,0px)] min-h-[180px] p-6 flex flex-col justify-end bg-[var(--sh-primary,#111)] text-[var(--sh-on-primary,#fff)] group/tile"
                >
                  <span
                    aria-hidden
                    className="absolute inset-0 opacity-25 transition-transform duration-700 group-hover/tile:scale-110"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(45deg, currentColor 0 1px, transparent 1px 14px), repeating-linear-gradient(-45deg, currentColor 0 1px, transparent 1px 14px)",
                    }}
                  />
                  <span className="relative sh-label opacity-80">Shop all</span>
                  <span className="relative text-2xl mt-1">{active.label} →</span>
                </MenuLink>
              </div>
            )}
          </div>
        )}
      </header>

      {showBottomBar && (
        <BottomBar
          links={menu}
          here={here}
          menuOpen={drawerOpen}
          onOpenMenu={() => setDrawerOpen(true)}
          showCart={!!cart}
          cartCount={cartCount}
        />
      )}

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        menu={menu}
        side={drawerSide}
        storeName={storeName}
        showAccount={showAccount}
        contained={contained}
        brand={brand}
      />
    </div>
  )
}
