"use client"

import type { NavLink } from "@lib/data/website"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

/**
 * The floating menu at the foot of the screen on phones
 * (`mobile_menu.bottom_bar`), drawn by the mega and drawer headers.
 *
 * Menu, the store's first two menu links, and the cart. The words are the
 * store's own; Menu opens the same slide-in menu as the button at the top.
 */

/**
 * A product page keeps the foot of the screen for its own "Add to cart" bar,
 * and the cart page for its checkout button. `here` has no country in it.
 */
export const hidesBottomBar = (here: string) => /^\/(products|cart)(\/|$)/.test(here)

const isExternal = (href: string) => /^(https?:|mailto:|tel:)/i.test(href)

const ITEM =
  "flex flex-1 min-w-0 min-h-[48px] items-center justify-center px-2 text-[13px] leading-none transition-opacity active:opacity-60"

export default function BottomBar({
  links,
  here,
  menuOpen,
  onOpenMenu,
  showCart,
  cartCount,
}: {
  links: NavLink[]
  here: string
  menuOpen: boolean
  onOpenMenu: () => void
  showCart: boolean
  cartCount?: React.ReactNode
}) {
  const current = (href: string) => (href === "/" ? here === "/" : here.startsWith(href))
  return (
    <nav
      aria-label="Quick menu"
      data-sh-bottom-bar=""
      data-testid="nav-bottom-bar"
      className="sh-bottom-bar small:hidden fixed inset-x-4 z-40 mx-auto flex max-w-[420px] items-stretch bg-[var(--sh-surface,#fff)] text-[var(--sh-text,#111)] border border-[var(--sh-border,#e5e7eb)] shadow-[0_8px_24px_-6px_rgba(0,0,0,0.22)]"
    >
      <button type="button" onClick={onOpenMenu} aria-expanded={menuOpen} className={ITEM}>
        Menu
      </button>
      {links.slice(0, 2).map((item, i) => {
        const inner = <span className="truncate">{item.label}</span>
        const active = !isExternal(item.href) && current(item.href)
        const className = `${ITEM} ${active ? "underline underline-offset-4" : ""}`
        return isExternal(item.href) ? (
          <a key={`${item.label}-${i}`} href={item.href} className={className}>
            {inner}
          </a>
        ) : (
          <LocalizedClientLink
            key={`${item.label}-${i}`}
            href={item.href}
            className={className}
            aria-current={active ? "page" : undefined}
          >
            {inner}
          </LocalizedClientLink>
        )
      })}
      {showCart && (
        <LocalizedClientLink href="/cart" className={ITEM}>
          Cart{cartCount}
        </LocalizedClientLink>
      )}
    </nav>
  )
}
