"use client"

import { Button, Heading, Text } from "@medusajs/ui"
import type { HttpTypes } from "@medusajs/types"
import { useEffect, useRef, useState } from "react"

import { sendBuyingRequest, type RequestDeposit } from "@lib/data/buying-requests"
import { rememberSent, sentRequests, useRequestList } from "@lib/hooks/use-request-list"
import { convertToLocale } from "@lib/util/money"
import { toSend, wholeQuantity, type RequestLine } from "@lib/util/request-list"
import FileDrop, { type ShownFile } from "@modules/common/components/file-drop"
import Input from "@modules/common/components/input"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import NativeSelect from "@modules/common/components/native-select"

/**
 * The buying request page (#2984): the list, what they want in their own
 * words, who they are, photos, and the deposit, on one page.
 */
const EMPTY = {
  message: "",
  name: "",
  email: "",
  phone: "",
  company: "",
  tax_id: "",
  address_1: "",
  address_2: "",
  city: "",
  province: "",
  postal_code: "",
  country_code: "",
  wants_jyt_help: false,
}
type Draft = typeof EMPTY
const DRAFT = "buying_request_draft"

type Photo = ShownFile & { file: File; sent: boolean }

const box = "w-full rounded-md border border-ui-border-base bg-ui-bg-field px-3 py-2 text-base-regular focus:outline-none focus:border-ui-border-interactive"

export default function RequestForm({
  shopName,
  deposit,
  countries,
  countryCode,
}: {
  shopName: string
  deposit: RequestDeposit | null
  countries: HttpTypes.StoreRegionCountry[]
  countryCode: string
}) {
  const { list, setList } = useRequestList()
  const [ready, setReady] = useState(false)
  const [draft, setDraft] = useState<Draft>({ ...EMPTY, country_code: countryCode })
  const [photos, setPhotos] = useState<Photo[]>([])
  const [error, setError] = useState<string | null>(null)
  const [step, setStep] = useState<string | null>(null)
  /** Saved, but a photo would not go: the buyer decides what next. */
  const [halfSent, setHalfSent] = useState<{ id: string; token: string; pay_url: string } | null>(null)
  const errorRef = useRef<HTMLDivElement>(null)

  // The typed details stay in this tab only; the list stays in the browser.
  useEffect(() => {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem(DRAFT) || "{}")
      setDraft((d) => {
        const next = { ...d }
        for (const k of Object.keys(EMPTY) as (keyof Draft)[]) {
          if (typeof saved?.[k] === typeof EMPTY[k] && saved[k] !== "") (next as any)[k] = saved[k]
        }
        return next
      })
    } catch {}
    setReady(true)
  }, [])
  useEffect(() => {
    if (!ready) return
    try {
      window.sessionStorage.setItem(DRAFT, JSON.stringify(draft))
    } catch {}
  }, [draft, ready])
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: "center" })
  }, [error])

  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [k]: e.target.value }))
  const change = (key: string, next: Partial<RequestLine>) =>
    setList((now) => now.map((l) => (l.key === key ? { ...l, ...next } : l)))

  const amount = deposit ? convertToLocale({ amount: deposit.amount, currency_code: deposit.currency_code }) : ""
  const busy = !!step
  const nothing = !list.length && !draft.message.trim()

  /** Photos one by one. Answers with what did not go. */
  const sendPhotos = async (token: string): Promise<string[]> => {
    const problems: string[] = []
    for (let i = 0; i < photos.length; i++) {
      const p = photos[i]
      if (p.sent) continue
      setStep(`Sending photo ${i + 1} of ${photos.length}…`)
      const fd = new FormData()
      fd.append("file", p.file)
      try {
        const res = await fetch(`/api/buying-requests/${encodeURIComponent(token)}/files`, { method: "POST", body: fd })
        if (!res.ok) problems.push(((await res.json().catch(() => null)) as any)?.message || `${p.name} could not be sent.`)
        else setPhotos((now) => now.map((x) => (x.url === p.url ? { ...x, sent: true } : x)))
      } catch {
        problems.push(`${p.name} could not be sent.`)
      }
    }
    return problems
  }

  const goPay = (url: string) => {
    setStep("Opening the payment page…")
    window.location.assign(url)
  }

  const photosThenPay = async (saved: { id: string; token: string; pay_url: string }) => {
    const problems = await sendPhotos(saved.token)
    if (!problems.length) return goPay(saved.pay_url)
    setHalfSent(saved)
    setError(problems.filter((p, i) => problems.indexOf(p) === i).join(" "))
    setStep(null)
  }

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy || !deposit) return
    setError(null)
    if (halfSent) return photosThenPay(halfSent)
    setStep("Saving your request…")
    const clean = (v: string) => v.trim() || null
    const res = await sendBuyingRequest({
      lines: toSend(list),
      message: clean(draft.message),
      name: draft.name,
      email: draft.email.trim(),
      phone: draft.phone,
      company: clean(draft.company),
      tax_id: clean(draft.tax_id),
      address: {
        address_1: draft.address_1,
        address_2: clean(draft.address_2),
        city: draft.city,
        province: clean(draft.province),
        postal_code: clean(draft.postal_code),
        country_code: draft.country_code || countryCode,
      },
      country_code: countryCode,
      wants_jyt_help: draft.wants_jyt_help,
      // An earlier try that was never paid: its payment link stops working.
      replaces: sentRequests().at(-1)?.token ?? null,
    }).catch(() => null)
    if (!res || res.error !== null || !res.request.pay_url) {
      setError(res?.error ?? "Could not send your request. Please try again.")
      setStep(null)
      return
    }
    const saved = { id: res.request.id, token: res.token, pay_url: res.request.pay_url }
    rememberSent(saved)
    await photosThenPay(saved)
  }

  if (!ready) return <div className="h-96 animate-pulse rounded-md bg-ui-bg-subtle" aria-label="Loading your request" />

  return (
    <form onSubmit={send} className="grid grid-cols-1 gap-10 small:grid-cols-[1fr_360px]" data-testid="buying-request-form">
      <fieldset disabled={busy || !!halfSent} className="flex min-w-0 flex-col gap-y-10">
        <section className="flex flex-col gap-y-4">
          <Heading level="h2">Your pieces</Heading>
          {!list.length && (
            <Text className="text-ui-fg-subtle">
              No pieces yet. Press “Enquire for B2B” on a piece in{" "}
              <LocalizedClientLink href="/store" className="underline">
                the shop
              </LocalizedClientLink>
              , or only tell us below what you want.
            </Text>
          )}
          {list.map((l) => (
            <div key={l.key} className="flex gap-x-4 border-b border-ui-border-base pb-4" data-testid="request-line">
              <div className="h-20 w-16 shrink-0 overflow-hidden rounded-md bg-ui-bg-subtle">
                {l.thumbnail && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={l.thumbnail} alt="" className="h-full w-full object-cover" />
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-y-2">
                <div className="flex items-start justify-between gap-x-3">
                  <div className="min-w-0">
                    <Text className="break-words text-base-semi">{l.title}</Text>
                    <Text className="text-small-regular text-ui-fg-subtle">
                      {[l.variant_title, ...l.extras.map((e) => `${e.label}: ${e.value}`)].filter(Boolean).join(" · ")}
                    </Text>
                  </div>
                  <button
                    type="button"
                    className="text-small-regular text-ui-fg-subtle underline hover:text-ui-fg-base"
                    onClick={() => setList((now) => now.filter((x) => x.key !== l.key))}
                    aria-label={`Remove ${l.title}`}
                  >
                    Remove
                  </button>
                </div>
                <div className="grid grid-cols-[88px_1fr] gap-x-3">
                  <Quantity value={l.quantity} label={`How many ${l.title}`} onChange={(quantity) => change(l.key, { quantity })} />
                  <input
                    className={box}
                    value={l.note}
                    maxLength={500}
                    placeholder="Note"
                    aria-label={`Note for ${l.title}`}
                    onChange={(e) => change(l.key, { note: e.target.value })}
                  />
                </div>
              </div>
            </div>
          ))}
        </section>

        <section className="flex flex-col gap-y-3">
          <Heading level="h2">What you want</Heading>
          <textarea
            className={box}
            rows={4}
            maxLength={5000}
            value={draft.message}
            onChange={set("message")}
            required={!list.length}
            aria-label="What you want"
            placeholder="Colours, sizes, when you need them, anything we should know"
            data-testid="request-message"
          />
          <FileDrop
            files={photos}
            disabled={busy || !!halfSent}
            onFile={async (file) => {
              setPhotos((now) => [...now, { url: URL.createObjectURL(file), name: file.name, type: file.type, file, sent: false }])
              return null
            }}
            onRemove={(f) => {
              URL.revokeObjectURL(f.url)
              setPhotos((now) => now.filter((x) => x.url !== f.url))
            }}
            testId="request-photo"
          />
        </section>

        <section className="flex flex-col gap-y-4">
          <Heading level="h2">You</Heading>
          <div className="grid grid-cols-1 gap-4 small:grid-cols-2">
            <Input label="Name" name="name" autoComplete="name" required maxLength={200} value={draft.name} onChange={set("name")} />
            <Input label="Company" name="company" autoComplete="organization" maxLength={200} value={draft.company} onChange={set("company")} />
            <Input label="Email" name="email" type="email" autoComplete="email" required maxLength={320} value={draft.email} onChange={set("email")} />
            <Input label="Phone" name="phone" type="tel" autoComplete="tel" required maxLength={40} value={draft.phone} onChange={set("phone")} />
            <Input label="Tax ID (optional)" name="tax_id" maxLength={60} value={draft.tax_id} onChange={set("tax_id")} />
          </div>
        </section>

        <section className="flex flex-col gap-y-4">
          <Heading level="h2">Where it ships</Heading>
          <div className="grid grid-cols-1 gap-4 small:grid-cols-2">
            <Input label="Address" name="address_1" autoComplete="address-line1" required maxLength={300} value={draft.address_1} onChange={set("address_1")} />
            <Input label="Flat, floor (optional)" name="address_2" autoComplete="address-line2" maxLength={300} value={draft.address_2} onChange={set("address_2")} />
            <Input label="City" name="city" autoComplete="address-level2" required maxLength={120} value={draft.city} onChange={set("city")} />
            <Input label="State" name="province" autoComplete="address-level1" maxLength={120} value={draft.province} onChange={set("province")} />
            <Input label="Postcode" name="postal_code" autoComplete="postal-code" maxLength={20} value={draft.postal_code} onChange={set("postal_code")} />
            <NativeSelect name="country_code" autoComplete="country" required value={draft.country_code} onChange={set("country_code")} aria-label="Country">
              {countries.map((c) => (
                <option key={c.iso_2} value={c.iso_2}>
                  {c.display_name}
                </option>
              ))}
            </NativeSelect>
          </div>
        </section>
      </fieldset>

      <aside className="flex flex-col gap-y-4 self-start rounded-md border border-ui-border-base p-5 small:sticky small:top-24">
        <Heading level="h2">{deposit ? `${amount} refundable deposit` : "Deposit"}</Heading>
        {deposit ? (
          <ul className="flex list-disc flex-col gap-y-2 pl-4 text-small-regular text-ui-fg-subtle" data-testid="deposit-terms">
            <li>We ask for it so that {shopName} knows each request is from a real buyer.</li>
            <li>If you buy, it comes off your order.</li>
            <li>If {shopName} can&apos;t take your request, you get it back.</li>
            <li>If nobody sends you a price within {deposit.refund_days} days, it goes back to you by itself.</li>
          </ul>
        ) : (
          <Text className="text-ui-fg-subtle">
            The deposit can&apos;t be paid from your country just now, so a request can&apos;t be sent. Please try again later.
          </Text>
        )}
        <label className="flex items-start gap-x-3">
          <input
            type="checkbox"
            className="mt-1"
            disabled={busy || !!halfSent}
            checked={draft.wants_jyt_help}
            onChange={(e) => setDraft((d) => ({ ...d, wants_jyt_help: e.target.checked }))}
            data-testid="request-help"
          />
          <span className="text-small-regular">
            Ask JYT to step in
            <span className="block text-ui-fg-subtle">
              JYT, who runs this shop&apos;s platform, also sees your request. If {shopName} says no, JYT looks for another maker
              until the {deposit?.refund_days ?? 7} days are over.
            </span>
          </span>
        </label>
        <div ref={errorRef} role="alert">
          {error && (
            <Text className="text-small-regular text-ui-fg-error" data-testid="request-error">
              {error}
            </Text>
          )}
        </div>
        <Button type="submit" className="h-11 w-full" disabled={!deposit || busy || nothing} isLoading={busy} data-testid="request-send">
          {halfSent ? "Try the photos again" : `Pay ${amount} and send`}
        </Button>
        {halfSent && !busy && (
          <Button type="button" variant="secondary" className="h-11 w-full" onClick={() => goPay(halfSent.pay_url)}>
            Go on without them
          </Button>
        )}
        <Text className="text-small-regular text-ui-fg-muted" role="status">
          {step ?? `${shopName} sees your request once the deposit is paid. Their price comes to your email.`}
        </Text>
      </aside>
    </form>
  )
}

/** Lets the box be empty while typing; what is kept is always a whole number. */
function Quantity({ value, label, onChange }: { value: number; label: string; onChange: (n: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null)
  return (
    <input
      className={box}
      type="number"
      inputMode="numeric"
      min={1}
      step={1}
      aria-label={label}
      value={typed ?? String(value)}
      onChange={(e) => {
        setTyped(e.target.value)
        if (Number(e.target.value) >= 1) onChange(wholeQuantity(e.target.value))
      }}
      onBlur={() => setTyped(null)}
    />
  )
}
