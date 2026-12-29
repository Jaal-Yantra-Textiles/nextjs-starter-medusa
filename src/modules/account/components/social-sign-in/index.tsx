import { clx } from "@medusajs/ui"
import { Suspense } from "react"

import { listSocialProviders } from "@lib/data/social-providers"

import SocialButtons from "./buttons"

type Props = {
  /** Two in a row where there is room (the checkout). */
  sideBySide?: boolean
  className?: string
}

/** "Continue with Google / Facebook". Draws nothing in a store that has neither. */
const SocialSignIn = ({ sideBySide, className }: Props) => (
  <Suspense
    fallback={
      <div className={clx("w-full", className)} aria-hidden="true">
        <div className="h-10 w-full animate-pulse rounded-md bg-ui-bg-component" />
      </div>
    }
  >
    <Offered sideBySide={sideBySide} className={className} />
  </Suspense>
)

const Offered = async ({ sideBySide, className }: Props) => {
  const providers = await listSocialProviders()
  if (!providers.length) return null
  return <SocialButtons providers={providers} sideBySide={sideBySide} className={className} />
}

export default SocialSignIn
