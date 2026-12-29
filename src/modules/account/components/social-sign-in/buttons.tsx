"use client"

import { Button, clx } from "@medusajs/ui"
import { useParams, usePathname, useSearchParams } from "next/navigation"
import React from "react"

import { startSocialSignIn } from "@lib/data/social-sign-in"
import { SOCIAL_NAMES, describeSocialError, returnPathOr, type SocialProvider } from "@lib/util/social-sign-in"
import ErrorMessage from "@modules/checkout/components/error-message"

const Google = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
)
const Facebook = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#0866FF" d="M24 12a12 12 0 1 0-14.9 11.65v-7.98H6.63V12H9.1v-1.58c0-4.08 1.85-5.97 5.86-5.97.76 0 2.07.15 2.61.3v3.32c-.28-.03-.78-.04-1.39-.04-1.97 0-2.73.74-2.73 2.68V12h3.92l-.67 3.67h-3.25v8.24A12 12 0 0 0 24 12z" />
  </svg>
)
const LOGOS: Record<SocialProvider, () => React.ReactElement> = { google: Google, facebook: Facebook }

const SocialButtons = ({
  providers,
  sideBySide,
  className,
}: {
  providers: SocialProvider[]
  sideBySide?: boolean
  className?: string
}) => {
  const pathname = usePathname()
  const asked = useSearchParams().get("redirect_to")
  const { countryCode } = useParams<{ countryCode: string }>()
  const [leaving, setLeaving] = React.useState<SocialProvider | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  // Back from Google with the browser's Back button: the page is restored as it was left.
  React.useEffect(() => {
    const restored = (e: PageTransitionEvent) => e.persisted && setLeaving(null)
    window.addEventListener("pageshow", restored)
    return () => window.removeEventListener("pageshow", restored)
  }, [])

  const go = async (provider: SocialProvider) => {
    setLeaving(provider)
    setError(null)
    const res = await startSocialSignIn({
      provider,
      countryCode,
      returnTo: returnPathOr(asked, `${pathname}${asked ? "" : window.location.search}`),
    }).catch(() => ({ ok: false as const, error: "failed" }))
    if (res.ok) return window.location.assign(res.url)
    setLeaving(null)
    setError(describeSocialError(res.error, provider))
  }

  return (
    <div className={clx("w-full", className)} data-testid="social-sign-in">
      <div className={clx("grid gap-2", sideBySide && providers.length > 1 && "small:grid-cols-2")}>
        {providers.map((provider) => {
          const Logo = LOGOS[provider]
          return (
            <Button
              key={provider}
              type="button"
              variant="secondary"
              size="large"
              className="w-full"
              isLoading={leaving === provider}
              disabled={!!leaving}
              onClick={() => void go(provider)}
              data-testid={`social-sign-in-${provider}`}
            >
              <Logo />
              Continue with {SOCIAL_NAMES[provider]}
            </Button>
          )
        })}
      </div>
      <ErrorMessage error={error} data-testid="social-sign-in-error" />
    </div>
  )
}

export default SocialButtons
