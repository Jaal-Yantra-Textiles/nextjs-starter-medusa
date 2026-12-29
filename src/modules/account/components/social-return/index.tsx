"use client"

import { Button } from "@medusajs/ui"
import { useRouter } from "next/navigation"
import React from "react"

import { confirmSocialSignIn, finishSocialSignIn, type FinishResult } from "@lib/data/social-sign-in"
import { SOCIAL_NAMES, describeSocialError, type SocialReturn as Arrival } from "@lib/util/social-sign-in"
import { signInHref } from "@lib/util/store-credit"
import EmailCodeLogin from "@modules/account/components/email-code-login"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type Shown = Exclude<FinishResult, { status: "signed_in" }>

/** Where Google and Facebook sign-ins come back to: finish, ask for one emailed code, or say what happened. */
const SocialReturn = ({ arrival }: { arrival: Arrival }) => {
  const router = useRouter()
  const [shown, setShown] = React.useState<Shown | null>(
    arrival.code ? null : { status: "error", error: arrival.error ?? "expired" }
  )

  const started = React.useRef(false)
  React.useEffect(() => {
    if (!arrival.code || started.current) return
    started.current = true
    // The code works once: it has no place in the browser's history.
    window.history.replaceState(null, "", window.location.pathname)
    finishSocialSignIn(arrival.code)
      .catch((): FinishResult => ({ status: "error", error: "failed" }))
      .then((res) => (res.status === "signed_in" ? router.replace(res.returnTo) : setShown(res)))
  }, [arrival.code, router])

  if (!shown) {
    return (
      <div className="flex w-full max-w-sm flex-col gap-y-4" role="status" aria-label="Signing you in" data-testid="social-return-skeleton">
        <div className="mx-auto h-6 w-40 animate-pulse rounded-md bg-ui-bg-component" />
        <div className="h-11 w-full animate-pulse rounded-md bg-ui-bg-component" />
        <div className="h-10 w-full animate-pulse rounded-md bg-ui-bg-component" />
      </div>
    )
  }

  if (shown.status === "confirm_email") {
    const name = SOCIAL_NAMES[shown.provider]
    return (
      <div className="flex w-full max-w-sm flex-col items-center" data-testid="social-confirm-email">
        <h1 className="mb-6 text-center text-large-semi uppercase">Confirm your email</h1>
        <p className="mb-8 text-center text-base-regular text-ui-fg-base">
          {shown.email
            ? `We will send a code to your email. You only do this once: next time ${name} signs you straight in.`
            : `${name} did not share an email address. Enter yours and we will send a code. You only do this once.`}
        </p>
        <EmailCodeLogin
          initialEmail={shown.email}
          redirectTo={shown.returnTo}
          verifyCode={async (email, emailCode) => {
            const res = await confirmSocialSignIn(shown.code, email, emailCode)
            if (res.ok) return { ok: true }
            if (res.code === "restart") {
              setShown({ status: "error", error: "error" in res ? res.error : "expired" })
            }
            return res
          }}
        />
      </div>
    )
  }

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-y-6 text-center" data-testid="social-return-error">
      <h1 className="text-large-semi uppercase">You are not signed in</h1>
      <p className="text-base-regular text-ui-fg-base">{describeSocialError(shown.error, arrival.provider)}</p>
      <LocalizedClientLink href={signInHref(arrival.returnTo)} className="w-full">
        <Button size="large" className="w-full" data-testid="social-return-again">
          Back to sign in
        </Button>
      </LocalizedClientLink>
    </div>
  )
}

export default SocialReturn
