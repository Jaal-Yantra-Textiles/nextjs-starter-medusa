"use client"

import { Button, Text } from "@medusajs/ui"
import { useState } from "react"

import type { StoreProductSpec } from "@lib/data/product-spec"
import { useRequestList } from "@lib/hooks/use-request-list"
import { MAX_LINES, addLine, wholeQuantity } from "@lib/util/request-list"
import type { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

import { hasAnySpecChoice, initialSpecChoices, type SpecChoiceState } from "../production-spec/spec-choices-util"

const field =
  "w-full rounded-md border border-ui-border-base bg-ui-bg-field px-3 py-2 text-base-regular focus:outline-none focus:border-ui-border-interactive"

/** An extra can be offered on some variants only; JYT refuses it on the others. */
const offeredOn = (option: { variant_ids?: string[] | null }, variantId?: string) =>
  !option.variant_ids?.length || (!!variantId && option.variant_ids.includes(variantId))

/** Something picked by the buyer: an extra, or a required one moved off its default. */
const madeChoice = (spec: StoreProductSpec, now: SpecChoiceState) => {
  const start = initialSpecChoices(spec).options
  return hasAnySpecChoice(spec, now) || Object.entries(now.options).some(([k, v]) => !!v && start[k] !== v)
}

/** The form opens under the price, often below the edge of the window. */
const showWhole = (form: HTMLDivElement | null) => form?.scrollIntoView({ block: "nearest" })

/**
 * "Enquire for B2B" (#2984): puts this piece on the buyer's request list. It
 * asks only how many and a note; extras are the ones already picked above,
 * which this piece really offers.
 */
export default function EnquireB2b({
  product,
  variant,
  spec,
  choices,
}: {
  product: HttpTypes.StoreProduct
  /** The variant picked on the page, when one is. */
  variant?: HttpTypes.StoreProductVariant
  spec?: StoreProductSpec | null
  choices?: SpecChoiceState
}) {
  const { list, setList } = useRequestList()
  const [open, setOpen] = useState(false)
  const [added, setAdded] = useState(false)
  const [quantity, setQuantity] = useState("10")
  const [note, setNote] = useState("")
  const [pickedId, setPickedId] = useState("")

  const variants = product.variants ?? []
  const chosen = variant ?? (variants.length === 1 ? variants[0] : variants.find((v) => v.id === pickedId))
  const full = list.length >= MAX_LINES

  const custom = !!choices && !!spec?.accepting_custom_orders && madeChoice(spec, choices)
  const picked = custom
    ? (spec.options ?? []).filter((o) => choices.options[o.key] && offeredOn(o, chosen?.id)).map((o) => ({ key: o.key, label: o.label, value: choices.options[o.key] }))
    : []
  const extras = [
    ...(custom && choices.color ? [{ label: "Colour", value: choices.color }] : []),
    ...picked.map(({ label, value }) => ({ label, value })),
  ]

  const add = () => {
    if (!chosen) return
    setList((now) =>
      addLine(now, {
        variant_id: chosen.id,
        handle: product.handle ?? "",
        title: product.title,
        variant_title: variants.length > 1 ? chosen.title ?? null : null,
        thumbnail: product.thumbnail ?? null,
        quantity: wholeQuantity(quantity),
        note: [custom ? choices.note.trim() : "", note.trim()].filter(Boolean).join("\n").slice(0, 500),
        color: custom ? choices.color : null,
        choices: Object.fromEntries(picked.map((p) => [p.key, p.value])),
        extras,
      })
    )
    setAdded(true)
    setOpen(false)
    setNote("")
  }

  return (
    <div className="flex flex-col gap-y-2" data-testid="enquire-b2b">
      {!open ? (
        <Button
          variant="secondary"
          className="h-10 w-full"
          onClick={() => {
            setOpen(true)
            setAdded(false)
          }}
          data-testid="enquire-b2b-open"
        >
          Enquire for B2B
        </Button>
      ) : (
        <div ref={showWhole} className="flex flex-col gap-y-3 rounded-md border border-ui-border-base p-4">
          <Text size="small" className="text-ui-fg-subtle">
            Buying for a business? Add this piece to a request and the shop sends you a price.
          </Text>
          {!variant && variants.length > 1 && (
            <label className="flex flex-col gap-y-1 text-small-regular">
              Which one
              <select className={field} value={pickedId} onChange={(e) => setPickedId(e.target.value)} data-testid="enquire-b2b-variant">
                <option value="">Choose…</option>
                {variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          {extras.length > 0 && (
            <Text size="small" data-testid="enquire-b2b-extras">
              With {extras.map((e) => `${e.label.toLowerCase()}: ${e.value}`).join(", ")}
            </Text>
          )}
          <label className="flex flex-col gap-y-1 text-small-regular">
            How many
            <input
              className={field}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              data-testid="enquire-b2b-quantity"
            />
          </label>
          <label className="flex flex-col gap-y-1 text-small-regular">
            Note (optional)
            <textarea
              className={field}
              rows={2}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              data-testid="enquire-b2b-note"
            />
          </label>
          {full && <Text size="small" className="text-ui-fg-error">Your request already has {MAX_LINES} pieces.</Text>}
          <div className="grid grid-cols-2 gap-x-2">
            <Button variant="secondary" className="w-full" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button className="w-full" onClick={add} disabled={!chosen || full || !(Number(quantity) >= 1)} data-testid="enquire-b2b-add">
              Add to request
            </Button>
          </div>
        </div>
      )}
      {list.length > 0 && !open && (
        <Text size="small" className="text-center text-ui-fg-subtle" role="status">
          {added ? "Added. " : ""}
          <LocalizedClientLink href="/buying-request" className="text-ui-fg-base underline underline-offset-4" data-testid="enquire-b2b-list">
            See your request ({list.length === 1 ? "1 piece" : `${list.length} pieces`})
          </LocalizedClientLink>
        </Text>
      )}
    </div>
  )
}
