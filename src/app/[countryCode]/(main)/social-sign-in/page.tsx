import { Metadata } from "next"

import { readSocialReturn } from "@lib/util/social-sign-in"
import SocialReturn from "@modules/account/components/social-return"

/**
 * Where the backend sends a shopper back to after Google or Facebook:
 * `?code=…` (one use, two minutes, only in the browser that started) or
 * `?error=…`. Never a session.
 */
export const metadata: Metadata = {
  title: "Sign in",
  description: "Finish signing in to your account.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

export default async function SocialSignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  return (
    <div className="flex-1 small:py-12" data-testid="social-sign-in-container">
      <div className="content-container flex justify-center py-12">
        <SocialReturn arrival={readSocialReturn(await searchParams)} />
      </div>
    </div>
  )
}
