/**
 * Sign in with a code sent by email: pure helpers.
 *
 * The network half is the server actions in lib/data/email-signin.ts; this
 * file is the logic the form uses, kept pure.
 */

export const OTP_CODE_LENGTH = 6
/** Seconds before "Resend code" unlocks after a send. */
export const RESEND_COOLDOWN_SECONDS = 30

/** Digits only, at most 6 — what a pasted "123 456" or "Code: 123456" becomes. */
export const normalizeCodeInput = (raw: string): string =>
  String(raw ?? "").replace(/\D/g, "").slice(0, OTP_CODE_LENGTH)

export const isCompleteCode = (code: string): boolean =>
  new RegExp(`^\\d{${OTP_CODE_LENGTH}}$`).test(code)

export const normalizeEmailInput = (raw: string): string =>
  String(raw ?? "").trim().toLowerCase()

export const isValidEmail = (raw: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmailInput(raw)) &&
  normalizeEmailInput(raw).length <= 254

/** Whole seconds left on the resend cooldown (0 = can resend). */
export const resendSecondsLeft = (
  sentAtMs: number | null,
  nowMs: number,
  cooldown = RESEND_COOLDOWN_SECONDS
): number => {
  if (!sentAtMs) return 0
  return Math.max(0, Math.ceil((sentAtMs + cooldown * 1000 - nowMs) / 1000))
}

export type OtpErrorCode =
  | "invalid_email"
  | "invalid_code"
  | "code_expired"
  | "too_many_attempts"
  | "rate_limited"
  | "send_failed"
  | "unknown"

/** Buyer-facing copy for an error code from the sign-in actions. */
export const describeOtpError = (
  code: string | null | undefined,
  retryAfterSeconds?: number | null
): string => {
  switch (code) {
    case "invalid_email":
      return "That doesn't look like an email address."
    case "invalid_code":
      return "That code isn't right. Check the email and try again."
    case "code_expired":
      return "That code has expired. Send a new one."
    case "too_many_attempts":
      return "Too many wrong tries for that code. Send a new one."
    case "rate_limited": {
      const mins = retryAfterSeconds ? Math.max(1, Math.ceil(retryAfterSeconds / 60)) : null
      return mins
        ? `Too many codes requested. Try again in ${mins} min.`
        : "Too many codes requested. Try again in a few minutes."
    }
    case "send_failed":
      return "We couldn't send the code just now. Try again in a moment."
    default:
      return "Something went wrong. Try again."
  }
}

/** Errors after which the old code is dead and the buyer must resend. */
export const needsNewCode = (code: string | null | undefined): boolean =>
  code === "code_expired" || code === "too_many_attempts"
