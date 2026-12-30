"use client"

import { Button, Heading, Text } from "@medusajs/ui"
import { useEffect, useId, useState } from "react"

import { getPriceAsk, sendPriceAsk, type PriceAskState } from "@lib/data/price-ask"
import { convertToLocale } from "@lib/util/money"
import PriceAskFields, { askFrom, EMPTY_ASK, onlyJyt, type AskFields } from "@modules/common/components/price-ask-fields"

/**
 * "Ask for a different price" on a live quote (#2984). Only JYT sees it. The
 * answer is shown only in the browser that asked, because the shop can open
 * this same page.
 */
const kept = (token: string) => `jyt_price_ask_${token.slice(-24)}`

const readKept = (token: string): string | null => {
  try {
    return window.localStorage.getItem(kept(token))
  } catch {
    return null
  }
}

export default function QuotePriceAsk({ token, shopName }: { token: string; shopName: string | null }) {
  const [state, setState] = useState<PriceAskState | null>(null)
  const [open, setOpen] = useState(false)
  const [fields, setFields] = useState<AskFields>(EMPTY_ASK)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const panel = useId()

  useEffect(() => {
    let gone = false
    getPriceAsk(token, readKept(token)).then((now) => !gone && setState(now))
    return () => {
      gone = true
    }
  }, [token])

  if (state?.write_to) {
    return (
      <Text className="txt-small mt-6 text-ui-fg-subtle" data-testid="price-ask-write">
        Want a different price? Write to JYT at{" "}
        <a className="underline" href={`mailto:${state.write_to}`}>
          {state.write_to}
        </a>
        . {shopName || "The shop"} does not see that.
      </Text>
    )
  }
  if (!state || (!state.can_ask && !state.ask)) return null
  const { ask } = state

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    const body = askFrom(fields)
    if (!body || busy) return
    setBusy(true)
    setError(null)
    const res = await sendPriceAsk(token, body, readKept(token)).catch(() => null)
    setBusy(false)
    if (!res?.sent) {
      setError(res?.error ?? "Could not send your price. Please try again.")
      return
    }
    try {
      window.localStorage.setItem(kept(token), res.sent.ask_token)
    } catch {}
    setState(res.sent)
    setFields(EMPTY_ASK)
    setOpen(false)
  }

  const asked = ask
    ? `${convertToLocale({ amount: ask.amount, currency_code: ask.currency_code })} ${ask.basis === "piece" ? "a piece" : "in all"}`
    : ""

  return (
    <div className="mt-6 rounded-lg border border-ui-border-base p-5" data-testid="price-ask">
      {ask ? (
        <div className="flex flex-col gap-y-1" role="status" data-testid="price-ask-status">
          <Heading level="h2" className="text-base-semi text-ui-fg-base">
            You asked for {asked}
          </Heading>
          <Text className="txt-small text-ui-fg-subtle">
            {ask.status === "declined"
              ? "JYT cannot offer this price. Your quote stays as it is."
              : ask.status === "revised"
                ? state.can_ask
                  ? "JYT changed this quote for you."
                  : "JYT sent you a new quote by email. Use the link in it."
                : ask.status === "replaced"
                  ? "You asked again later."
                  : "JYT is looking at it. The answer comes to your email, and shows here."}
          </Text>
          {ask.reply_note && <Text className="txt-small whitespace-pre-line break-words text-ui-fg-base">“{ask.reply_note}”</Text>}
        </div>
      ) : null}
      {state.can_ask && !open ? (
        <Button
          type="button"
          variant="transparent"
          className={ask ? "mt-3 px-0 underline" : "px-0 underline"}
          aria-expanded={false}
          aria-controls={panel}
          onClick={() => setOpen(true)}
          data-testid="price-ask-open"
        >
          {ask ? "Ask for another price" : "Ask for a different price"}
        </Button>
      ) : null}
      {state.can_ask && open ? (
        <form id={panel} onSubmit={send} className={ask ? "mt-4 flex flex-col gap-y-3" : "flex flex-col gap-y-3"}>
          <Heading level="h2" className="text-base-semi text-ui-fg-base">
            Ask for a different price
          </Heading>
          <Text className="txt-small text-ui-fg-subtle">{onlyJyt(shopName)}</Text>
          <PriceAskFields value={fields} onChange={setFields} currency={state.currency_code} disabled={busy} note autoFocus />
          {error && (
            <Text role="alert" className="txt-small text-ui-fg-error">
              {error}
            </Text>
          )}
          <Text className="txt-small text-ui-fg-muted">Your quote does not change, and still ends on the same day.</Text>
          <div className="flex gap-x-2">
            <Button type="submit" isLoading={busy} disabled={busy || !askFrom(fields)} data-testid="price-ask-send">
              Send to JYT
            </Button>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  )
}
