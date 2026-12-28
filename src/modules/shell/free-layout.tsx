import LocalizedClientLink from "@modules/common/components/localized-client-link"

import { ShellElement } from "./types"

type Node = {
  kind: string
  children?: Node[]
  [key: string]: any
}

const GAP: Record<string, string> = { none: "gap-0", sm: "gap-3", md: "gap-6", lg: "gap-12" }
const ALIGN: Record<string, string> = { start: "items-start text-left", center: "items-center text-center", end: "items-end text-right" }
const TEXT_ALIGN: Record<string, string> = { start: "text-left", center: "text-center", end: "text-right" }
const COLS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 small:grid-cols-2",
  3: "grid-cols-1 small:grid-cols-3",
  4: "grid-cols-2 small:grid-cols-4",
}
const RATIO: Record<string, string> = {
  square: "aspect-square",
  portrait: "aspect-[4/5]",
  landscape: "aspect-[4/3]",
  wide: "aspect-[16/9]",
}

const isExternal = (href: string) => /^(https?:|mailto:|tel:)/i.test(href)

function SafeLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return isExternal(href) || href.startsWith("#") ? (
    <a href={href} className={className}>
      {children}
    </a>
  ) : (
    <LocalizedClientLink href={href} className={className}>
      {children}
    </LocalizedClientLink>
  )
}

/** One piece. Five kinds, fixed; anything else draws nothing. No HTML, no style from data. */
function Piece({ node, depth }: { node: Node; depth: number }) {
  if (!node || depth > 4) return null
  switch (node.kind) {
    case "stack":
      return (
        <div
          className={`flex ${node.direction === "horizontal" ? "flex-col small:flex-row" : "flex-col"} ${GAP[node.gap || "md"] || GAP.md} ${ALIGN[node.align || "start"] || ""}`}
        >
          {(node.children || []).slice(0, 12).map((child, i) => (
            <div key={i} className={node.direction === "horizontal" ? "flex-1 min-w-0" : "w-full"}>
              <Piece node={child} depth={depth + 1} />
            </div>
          ))}
        </div>
      )
    case "grid":
      return (
        <div className={`grid ${COLS[node.columns] || COLS[2]} ${GAP[node.gap || "md"] || GAP.md}`}>
          {(node.children || []).slice(0, 12).map((child, i) => (
            <Piece key={i} node={child} depth={depth + 1} />
          ))}
        </div>
      )
    case "text": {
      const align = TEXT_ALIGN[node.align] || ""
      if (node.role === "heading") return <h2 className={`text-3xl small:text-4xl ${align}`}>{String(node.text)}</h2>
      if (node.role === "subheading") return <h3 className={`text-xl small:text-2xl ${align}`}>{String(node.text)}</h3>
      if (node.role === "caption") return <p className={`text-sm text-ui-fg-muted ${align}`}>{String(node.text)}</p>
      return <p className={`text-base leading-relaxed ${align}`}>{String(node.text)}</p>
    }
    case "image": {
      const img = (
        <div className={`relative w-full overflow-hidden rounded-lg ${RATIO[node.ratio || "landscape"] || RATIO.landscape}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={String(node.url)} alt={String(node.alt || "")} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
        </div>
      )
      return node.link ? <SafeLink href={String(node.link)}>{img}</SafeLink> : img
    }
    case "button": {
      const style =
        node.style === "link"
          ? "underline underline-offset-4"
          : node.style === "secondary"
            ? "inline-block border border-current px-6 py-3"
            : "inline-block px-6 py-3 text-white"
      return (
        <SafeLink href={String(node.href)} className={style}>
          <span
            data-theme-button
            style={node.style === "primary" || !node.style ? undefined : undefined}
            className={node.style === "primary" || !node.style ? "shell-primary-button inline-block" : ""}
          >
            {String(node.label)}
          </span>
        </SafeLink>
      )
    }
    default:
      return null
  }
}

/** Shell drawing (jyt#3033): the `free_layout` shell element. */
export default function ShellFreeLayout({ element }: { element: ShellElement }) {
  const s = element.settings as { root?: Node; width?: string; background?: string }
  if (!s.root) return null
  const background =
    s.background === "muted" ? "shell-bg-muted" : s.background === "primary" ? "shell-bg-primary" : ""
  return (
    <section className={`${background} py-12 small:py-20`} data-shell-element={element.id}>
      <div className={s.width === "full" ? "px-6" : "content-container"}>
        <Piece node={s.root} depth={1} />
      </div>
    </section>
  )
}
