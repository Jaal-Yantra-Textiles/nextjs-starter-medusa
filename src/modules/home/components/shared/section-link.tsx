import LocalizedClientLink from "@modules/common/components/localized-client-link"

/**
 * A link a shop typed into a theme section. "/store" stays inside the shop
 * (and gets the region prefix); anything else opens in a new tab.
 */
export default function SectionLink({
  href,
  className,
  children,
}: {
  href: string
  className?: string
  children: React.ReactNode
}) {
  if (href.startsWith("/")) {
    return (
      <LocalizedClientLink href={href} className={className}>
        {children}
      </LocalizedClientLink>
    )
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  )
}

export function SectionHeading({ heading, subheading }: { heading?: string; subheading?: string }) {
  if (!heading && !subheading) return null
  return (
    <div className="max-w-2xl mx-auto text-center mb-10 small:mb-14">
      {heading && (
        <h2 className="text-2xl small:text-3xl font-semibold text-ui-fg-base">{heading}</h2>
      )}
      {subheading && (
        <p className="mt-3 text-base text-ui-fg-subtle leading-relaxed">{subheading}</p>
      )}
    </div>
  )
}
