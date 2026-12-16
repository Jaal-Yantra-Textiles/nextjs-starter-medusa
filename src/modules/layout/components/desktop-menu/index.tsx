import { NavLink } from "@lib/data/website"
import { clx } from "@medusajs/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

/**
 * Links shown in the header bar (inline and stacked layouts). A link with
 * children opens a drop-down on hover and on keyboard focus — pure CSS, so it
 * works before hydration and in the theme editor preview.
 */
export default function DesktopMenu({
  items,
  align = "start",
}: {
  items: NavLink[]
  align?: "start" | "center"
}) {
  if (!items.length) return null
  return (
    <ul
      className={clx(
        "hidden small:flex items-center gap-x-7 h-full",
        align === "center" && "justify-center"
      )}
      data-nav-desktop-menu=""
    >
      {items.map((item) => (
        <li key={`${item.label}-${item.href}`} className="relative h-full flex items-center group/menu">
          <LocalizedClientLink
            href={item.href}
            className="hover:text-ui-fg-base flex items-center gap-1 h-full"
            aria-haspopup={item.children?.length ? "true" : undefined}
          >
            {item.label}
            {!!item.children?.length && (
              <svg aria-hidden width="10" height="10" viewBox="0 0 10 10" className="opacity-60">
                <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
              </svg>
            )}
          </LocalizedClientLink>
          {!!item.children?.length && (
            <div
              className={clx(
                "absolute top-full left-0 min-w-[200px] pt-1 z-50",
                "invisible opacity-0 translate-y-1 transition duration-150",
                "group-hover/menu:visible group-hover/menu:opacity-100 group-hover/menu:translate-y-0",
                "group-focus-within/menu:visible group-focus-within/menu:opacity-100 group-focus-within/menu:translate-y-0"
              )}
            >
              <ul className="bg-white border border-ui-border-base shadow-lg py-2 rounded-[var(--theme-button-radius,0px)]">
                {item.children.map((child) => (
                  <li key={`${child.label}-${child.href}`}>
                    <LocalizedClientLink
                      href={child.href}
                      className="block px-4 py-2 text-ui-fg-subtle hover:text-ui-fg-base hover:bg-ui-bg-subtle whitespace-nowrap"
                    >
                      {child.label}
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
