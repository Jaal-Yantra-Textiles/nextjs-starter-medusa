"use client"

import { Button, Heading, Text } from "@medusajs/ui"
import { useEffect, useState } from "react"

import { getBuyingRequest, type BuyingRequestView } from "@lib/data/buying-requests"
import { REQUEST_DRAFT, sentRequests, useRequestList } from "@lib/hooks/use-request-list"
import { convertToLocale } from "@lib/util/money"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const TRIES = 20

/** The page after paying (#2984). It asks JYT whether the deposit arrived; the address bar proves nothing. */
export default function RequestStatus({ id }: { id: string }) {
  const { setList } = useRequestList()
  const [request, setRequest] = useState<BuyingRequestView | null>(null)
  const [state, setState] = useState<"loading" | "unknown" | "ready">("loading")
  const [waiting, setWaiting] = useState(true)

  useEffect(() => {
    let stopped = false
    const token = sentRequests().find((r) => r.id === id)?.token
    if (!token) {
      setState("unknown")
      return
    }
    const look = async (left: number) => {
      const now = await getBuyingRequest(token).catch(() => null)
      if (stopped) return
      if (now) {
        setRequest(now)
        setState("ready")
        if (now.status === "sent") {
          // Sent: the next request starts empty.
          setList([])
          try {
            window.sessionStorage.removeItem(REQUEST_DRAFT)
          } catch {}
          return
        }
        if (now.status === "replaced") return
      }
      if (left > 0) setTimeout(() => !stopped && look(left - 1), 3000)
      else {
        setWaiting(false)
        if (!now) setState((s) => (s === "loading" ? "unknown" : s))
      }
    }
    look(TRIES)
    return () => {
      stopped = true
    }
  }, [id, setList])

  if (state === "loading") return <div className="h-64 animate-pulse rounded-md bg-ui-bg-subtle" aria-label="Loading your request" />

  if (state === "unknown" || !request) {
    return (
      <Page title="Your request">
        <Text className="text-ui-fg-subtle">
          We can show your request only in the browser you sent it from. If you paid the deposit, you have an email from us that says so.
        </Text>
      </Page>
    )
  }

  const { deposit } = request
  const amount = convertToLocale({ amount: deposit.amount, currency_code: deposit.currency_code })

  if (request.status === "replaced") {
    return (
      <Page title="You sent a newer request">
        <Text className="text-ui-fg-subtle">This one was not paid and has been replaced. If money was still taken for it, it goes back to you.</Text>
      </Page>
    )
  }

  if (request.status === "awaiting_deposit") {
    return (
      <Page title={waiting ? "Waiting for your deposit" : "The deposit has not arrived"}>
        <Text className="text-ui-fg-subtle" role="status">
          Your request is saved. It is sent as soon as the {amount} deposit is paid. Just paid? This page changes by itself; you do not need to
          pay again.
        </Text>
        <div className="flex flex-col gap-2 xsmall:flex-row">
          {request.pay_url && (
            <a href={request.pay_url} data-testid="request-pay-link">
              <Button className="w-full" variant="primary">
                Pay the deposit
              </Button>
            </a>
          )}
          <LocalizedClientLink href="/buying-request">
            <Button className="w-full" variant="transparent">
              Change my request
            </Button>
          </LocalizedClientLink>
        </div>
        <Pieces request={request} />
      </Page>
    )
  }

  const due = deposit.refund_due_at
    ? new Date(deposit.refund_due_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
    : null
  const line =
    deposit.status === "refunded"
      ? `Your ${amount} deposit was returned. Your bank can take a few days to show it.`
      : deposit.status === "refunding"
        ? `We asked for your ${amount} deposit to be returned to you. You get an email when it is done.`
        : deposit.status === "credited"
          ? `Your ${amount} deposit came off your order.`
          : deposit.quoted
            ? `Your ${amount} deposit is paid. It comes off your order. If you do not buy, it goes back to you by itself on ${due}, after the quote runs out.`
            : `Your ${amount} deposit is paid. It comes off your order, or goes back to you by itself on ${due} if nobody has sent you a price.`
  const over = deposit.status === "refunded" || deposit.status === "refunding"

  return (
    <Page title={over ? "This request is closed" : "Your request is sent"}>
      {!over && <Text>The price comes to {request.email}. You accept and pay from that email.</Text>}
      <Text className="text-ui-fg-subtle" data-testid="request-deposit-line">
        {line}
      </Text>
      <Pieces request={request} />
      {request.price_ask && request.price_ask.status !== "replaced" && (
        <Text className="text-small-regular text-ui-fg-subtle" data-testid="request-price-ask">
          You had {convertToLocale({ amount: request.price_ask.amount, currency_code: request.price_ask.currency_code })}{" "}
          {request.price_ask.basis === "piece" ? "a piece" : "in all"} in mind.{" "}
          {request.price_ask.status === "declined"
            ? "JYT cannot offer this price."
            : request.price_ask.status === "revised"
              ? "JYT sent you a new price by email."
              : "Only JYT sees this."}
          {request.price_ask.reply_note ? ` “${request.price_ask.reply_note}”` : ""}
        </Text>
      )}
      <LocalizedClientLink href="/store" className="underline">
        Back to the shop
      </LocalizedClientLink>
    </Page>
  )
}

const Page = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="flex flex-col gap-y-4" data-testid="request-status">
    <Heading level="h1" className="text-2xl-semi">
      {title}
    </Heading>
    {children}
  </div>
)

const Pieces = ({ request }: { request: BuyingRequestView }) => (
  <div className="flex flex-col gap-y-3 border-y border-ui-border-base py-4">
    {request.lines.map((l, i) => (
      <div key={i} className="flex justify-between gap-x-4">
        <div className="min-w-0">
          <Text className="break-words">{l.title}</Text>
          <Text className="text-small-regular text-ui-fg-subtle">{l.options.map((o) => `${o.label}: ${o.value}`).join(" · ")}</Text>
        </div>
        <Text className="shrink-0">{l.quantity} pcs</Text>
      </div>
    ))}
    {request.message && <Text className="whitespace-pre-wrap break-words text-ui-fg-subtle">{request.message}</Text>}
    {request.files.length > 0 && (
      <Text className="text-small-regular text-ui-fg-subtle">{request.files.length === 1 ? "1 photo" : `${request.files.length} photos`} sent</Text>
    )}
  </div>
)
