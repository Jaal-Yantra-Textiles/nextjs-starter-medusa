"use client"

import { useEffect, useRef } from "react"

/**
 * Marks the header it sits in as scrolled (`data-sh-scrolled`), so the shell
 * sheet can shrink it. Renders nothing; used only under the shell drawing.
 */
export default function ScrollFlag() {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const host = ref.current?.closest<HTMLElement>('[data-theme-section="nav"]')
    if (!host) return
    const onScroll = () => host.setAttribute("data-sh-scrolled", window.scrollY > 24 ? "true" : "false")
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])
  return <span ref={ref} hidden />
}
