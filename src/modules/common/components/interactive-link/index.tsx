import { ArrowUpRightMini } from "@medusajs/icons"
import { Text } from "@medusajs/ui"
import LocalizedClientLink from "../localized-client-link"

type InteractiveLinkProps = {
  href: string
  children?: React.ReactNode
  onClick?: () => void
}

const InteractiveLink = ({
  href,
  children,
  onClick,
  ...props
}: InteractiveLinkProps) => {
  return (
    <LocalizedClientLink
      className="flex gap-x-1 items-center group"
      href={href}
      onClick={onClick}
      {...props}
    >
      {/* The shop's theme colour, not Medusa's stock blue ("View all" read as
          a stray link on themed shops, jyt#2636). Unthemed shops keep the blue. */}
      <Text className="text-[color:var(--theme-primary,var(--fg-interactive))]">
        {children}
      </Text>
      <ArrowUpRightMini
        className="group-hover:rotate-45 ease-in-out duration-150"
        color="var(--theme-primary, var(--fg-interactive))"
      />
    </LocalizedClientLink>
  )
}

export default InteractiveLink
