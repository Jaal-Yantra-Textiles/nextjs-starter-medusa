"use client"

import React from "react"
import { usePathname, useRouter } from "next/navigation"

import { sendSignInCode, verifySignInCode } from "@lib/data/email-signin"
import { safeReturnPath } from "@lib/util/store-credit"
import ErrorMessage from "@modules/checkout/components/error-message"
import Input from "@modules/common/components/input"
import { Button } from "@medusajs/ui"
import {
  OTP_CODE_LENGTH,
  describeOtpError,
  isCompleteCode,
  isValidEmail,
  needsNewCode,
  normalizeCodeInput,
  normalizeEmailInput,
  resendSecondsLeft,
} from "@lib/util/email-otp"

/**
 * Sign in with a code sent to the buyer's email: no password to set or
 * forget. A new email gets an account on its first code, so this is also how
 * someone joins. The server actions in lib/data/email-signin.ts set the
 * account session cookie; the account page then shows the dashboard.
 */

type Props = {
  /** Where to go once signed in (a path on this site). Default: stay here. */
  redirectTo?: string | null
  /**
   * Start with this address filled in (a customer already signed in by
   * password, asked to prove the address with a code).
   */
  initialEmail?: string | null
  /** Send the code to `initialEmail` at once and open on the code step. */
  autoSend?: boolean
  /** Check the code another way (Google or Facebook sign-in). Default: sign in. */
  verifyCode?: typeof verifySignInCode
}

type Step = "email" | "code"

const EmailCodeLogin = ({
  redirectTo,
  initialEmail,
  autoSend,
  verifyCode = verifySignInCode,
}: Props = {}) => {
  const router = useRouter()
  const pathname = usePathname()
  const [step, setStep] = React.useState<Step>("email")
  const [email, setEmail] = React.useState(initialEmail ?? "")
  const [code, setCode] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [sentAt, setSentAt] = React.useState<number | null>(null)
  const [now, setNow] = React.useState(() => Date.now())

  const left = resendSecondsLeft(sentAt, now)
  React.useEffect(() => {
    if (!sentAt || left <= 0) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [sentAt, left])

  const sendCode = async (raw: string = email) => {
    const normalized = normalizeEmailInput(raw)
    if (!isValidEmail(normalized)) {
      setError(describeOtpError("invalid_email"))
      return
    }
    setBusy(true)
    setError(null)
    try {
      const res = await sendSignInCode(normalized)
      if (!res.ok) {
        setError(describeOtpError(res.code, res.retry_after_seconds))
        return
      }
      setEmail(normalized)
      setCode("")
      setStep("code")
      setSentAt(Date.now())
      setNow(Date.now())
    } catch {
      setError(describeOtpError("send_failed"))
    } finally {
      setBusy(false)
    }
  }

  const verify = async (value = code) => {
    if (!isCompleteCode(value) || busy) return
    setBusy(true)
    setError(null)
    try {
      const res = await verifyCode(email, value)
      if (!res.ok) {
        setError(describeOtpError(res.code, res.retry_after_seconds))
        if (needsNewCode(res.code)) setCode("")
        setBusy(false)
        return
      }
      // Signed in: the account page re-renders as the dashboard, so `busy`
      // stays on until it does. Asked to go back somewhere (the checkout):
      // go there, or re-read this page when that is where we already are.
      const back = safeReturnPath(redirectTo)
      if (back) {
        if (back === pathname) router.refresh()
        else router.replace(back)
      }
    } catch {
      setError(describeOtpError("unknown"))
      setBusy(false)
    }
  }

  // Once, and only when asked: the customer pressed "Email me a code" for the
  // address they are already signed in with, so the code goes out at once.
  const autoSent = React.useRef(false)
  React.useEffect(() => {
    if (!autoSend || autoSent.current || !initialEmail) return
    autoSent.current = true
    void sendCode(initialEmail)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (step === "email") {
    return (
      <form
        className="w-full"
        onSubmit={(e) => {
          e.preventDefault()
          void sendCode()
        }}
        data-testid="email-code-login"
      >
        <Input
          label="Email"
          name="email"
          type="email"
          title="Enter a valid email address."
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          data-testid="email-code-email-input"
        />
        <ErrorMessage error={error} data-testid="email-code-error" />
        <Button
          type="submit"
          size="large"
          className="w-full mt-6"
          isLoading={busy}
          disabled={busy || !email.trim()}
          data-testid="email-code-send-button"
        >
          Email me a sign-in code
        </Button>
      </form>
    )
  }

  return (
    <form
      className="w-full"
      onSubmit={(e) => {
        e.preventDefault()
        verify()
      }}
      data-testid="email-code-login"
    >
      <p className="text-small-regular text-ui-fg-base mb-4">
        We sent a 6-digit code to <span className="font-semibold">{email}</span>.{" "}
        <button
          type="button"
          className="underline"
          onClick={() => {
            setStep("email")
            setError(null)
          }}
          data-testid="email-code-change-email"
        >
          Change
        </button>
      </p>
      <Input
        label="6-digit code"
        name="code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        maxLength={OTP_CODE_LENGTH + 2}
        value={code}
        onChange={(e) => {
          const next = normalizeCodeInput(e.target.value)
          setCode(next)
          if (isCompleteCode(next)) verify(next)
        }}
        data-testid="email-code-code-input"
      />
      <ErrorMessage error={error} data-testid="email-code-error" />
      <Button
        type="submit"
        size="large"
        className="w-full mt-6"
        isLoading={busy}
        disabled={busy || !isCompleteCode(code)}
        data-testid="email-code-verify-button"
      >
        Sign in
      </Button>
      <button
        type="button"
        onClick={() => void sendCode()}
        disabled={busy || left > 0}
        className="mt-4 text-small-regular text-ui-fg-subtle underline disabled:no-underline"
        data-testid="email-code-resend"
      >
        {left > 0 ? `Send a new code in ${left}s` : "Send a new code"}
      </button>
    </form>
  )
}

export default EmailCodeLogin
