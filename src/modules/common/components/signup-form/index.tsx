"use client"

import { useState } from "react"
import { usePathname } from "next/navigation"

import { signUpForStoreUpdates } from "@lib/data/website"
import {
  SIGNUP_FAILURE_TEXT,
  SIGNUP_HONEYPOT_FIELD,
  successText,
  type SignupSource,
} from "@lib/util/store-signup"

/**
 * The store's email sign-up box (home page block and footer).
 *
 * It says thanks ONLY after the backend has saved the email. If the save
 * fails, the visitor is told so and keeps what they typed.
 */
export default function SignupForm({
  source,
  placeholder = "Enter your email",
  buttonText = "Subscribe",
  successMessage,
  interest,
  disabled,
  align = "center",
}: {
  source: SignupSource
  placeholder?: string
  buttonText?: string
  /** The store's own thank-you line. */
  successMessage?: string
  /** Saved with the sign-up, e.g. "pre_order". */
  interest?: string
  /** The theme editor's preview: the box is shown but sends nothing. */
  disabled?: boolean
  align?: "center" | "start"
}) {
  const pathname = usePathname()
  const [email, setEmail] = useState("")
  const [trap, setTrap] = useState("")
  const [state, setState] = useState<"idle" | "sending" | "done">("idle")
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (disabled || state === "sending" || !email.trim()) return
    setState("sending")
    setError(null)
    let result: Awaited<ReturnType<typeof signUpForStoreUpdates>>
    try {
      result = await signUpForStoreUpdates({
        email,
        source,
        interest,
        page: pathname || undefined,
        trap,
      })
    } catch {
      // The request itself did not get through (offline, deploy in progress).
      result = { ok: false, reason: "failed" }
    }
    if (result.ok) {
      setState("done")
      return
    }
    setState("idle")
    setError(SIGNUP_FAILURE_TEXT[result.reason])
  }

  if (state === "done") {
    return (
      <p className="text-theme-primary font-medium py-3" role="status" data-signup-state="saved">
        {successText(successMessage)}
      </p>
    )
  }

  return (
    <form onSubmit={handleSubmit} data-signup-source={source}>
      <div
        className={
          "flex flex-col small:flex-row gap-3 " +
          (align === "center" ? "justify-center" : "justify-start")
        }
      >
        <input
          type="email"
          name="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={placeholder}
          aria-label="Email address"
          autoComplete="email"
          maxLength={254}
          aria-invalid={error ? true : undefined}
          className="flex-1 max-w-sm px-4 py-3 border border-ui-border-base rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-theme-primary/20 focus:border-theme-primary"
          required
        />
        {/* Not for people: off-screen, skipped by keyboard and screen readers. */}
        <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
          <label>
            Company
            <input
              type="text"
              name={SIGNUP_HONEYPOT_FIELD}
              value={trap}
              onChange={(e) => setTrap(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
            />
          </label>
        </div>
        <button
          type="submit"
          disabled={state === "sending"}
          aria-busy={state === "sending"}
          className="sh-btn sh-btn-primary px-6 py-3 bg-theme-primary text-white rounded-md font-medium hover:opacity-90 transition-opacity text-sm disabled:opacity-60"
        >
          {state === "sending" ? "Saving…" : buttonText}
        </button>
      </div>
      {error ? (
        <p className="text-sm text-red-600 mt-3" role="alert" data-signup-state="failed">
          {error}
        </p>
      ) : null}
    </form>
  )
}
