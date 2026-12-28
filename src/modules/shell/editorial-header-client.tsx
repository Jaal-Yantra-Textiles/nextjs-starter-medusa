"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"

import LocalizedClientLink from "@modules/common/components/localized-client-link"

/**
 * Shell drawing (jyt#3033): the moving parts of the `editorial` header.
 * Everything drawn here is plain text and links from the store's own settings.
 */

/** "WED 23 DEC. 7:36AM" in the shop's own time zone. Empty until mounted. */
export function LocalTime({ timeZone }: { timeZone?: string }) {
  const [now, setNow] = useState<string>("")
  useEffect(() => {
    const format = () => {
      try {
        const d = new Date()
        const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone }).format(d)
        const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone }).format(d)
        setNow(`${day.replace(",", "")}. ${time.replace(" ", "")}`)
      } catch {
        setNow("")
      }
    }
    format()
    const timer = setInterval(format, 30000)
    return () => clearInterval(timer)
  }, [timeZone])
  return <span suppressHydrationWarning>{now}</span>
}

export type StripLink = { label: string; href: string }

const isExternal = (href: string) => /^(https?:|mailto:|tel:)/i.test(href)

/** The menu strip: utility words, then the section links. Floats once the page scrolls. */
export function MenuStrip({
  links,
  navStyle,
  floating,
  showSearch,
  showCart,
  showAccount,
  cartCount,
}: {
  links: StripLink[]
  navStyle: string
  floating: boolean
  showSearch: boolean
  showCart: boolean
  showAccount: boolean
  cartCount: number
}) {
  const pathname = usePathname() || "/"
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    if (!floating) return
    const onScroll = () => setScrolled(window.scrollY > 60)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [floating])

  // "/in/pages/craft" -> "/pages/craft"
  const here = "/" + pathname.split("/").slice(2).join("/")
  const currentIndex = links.findIndex((l) => l.href !== "/" && here.startsWith(l.href))
  // On the home page the first section is the current one.
  const current = currentIndex >= 0 ? currentIndex : here === "/" ? 0 : -1
  const underline = navStyle !== "plain" ? "underline underline-offset-4" : ""

  return (
    <div
      className={`shell-ed-strip ${floating ? "shell-ed-strip-floating" : ""}`}
      data-scrolled={scrolled ? "true" : "false"}
      data-testid="editorial-menu-strip"
    >
      <div className="flex gap-x-4">
        {showSearch && (
          <LocalizedClientLink href="/store" className={underline}>
            Search
          </LocalizedClientLink>
        )}
        {showCart && (
          <LocalizedClientLink href="/cart" className={underline} data-testid="nav-cart-link">
            Cart [{cartCount}]
          </LocalizedClientLink>
        )}
        {showAccount && (
          <LocalizedClientLink href="/account" className={underline}>
            Account
          </LocalizedClientLink>
        )}
      </div>
      <div className="flex flex-wrap gap-x-8 gap-y-1">
        {links.slice(0, 8).map((l, i) => {
          const inner = (
            <>
              {navStyle === "marker" && (
                <span aria-hidden className={`shell-ed-dot ${i === current ? "shell-ed-dot-on" : ""}`} />
              )}
              <span className={underline}>{l.label}</span>
            </>
          )
          return isExternal(l.href) ? (
            <a key={i} href={l.href} className="inline-flex items-center gap-x-2">
              {inner}
            </a>
          ) : (
            <LocalizedClientLink key={i} href={l.href} className="inline-flex items-center gap-x-2">
              {inner}
            </LocalizedClientLink>
          )
        })}
      </div>
    </div>
  )
}
