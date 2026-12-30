"use client"

import { useState, useEffect, useTransition, useMemo } from "react"
import { setShippingMethod, updateCart, updateRegion } from "@lib/data/cart"
import { calculatePriceForShippingOption } from "@lib/data/fulfillment"
import { convertToLocale } from "@lib/util/money"
import { DELIVERY_INCLUDED, deliveryName, isQuoteCart } from "@lib/util/quote-cart"
import { getDeliveryDays, isPickupShippingOption } from "@lib/util/fulfillment"
import { useCartUpdate } from "@modules/checkout/context/cart-update-context"
import { Loader, CursorDefault } from "@medusajs/icons"
import { DropdownMenu, RadioGroup, clx } from "@medusajs/ui"
import type { HttpTypes } from "@medusajs/types"
import { usePathname } from "next/navigation"
import { DeliveryCheckSummary } from "@modules/checkout/components/delivery-check"

type CountryOption = {
  country: string
  region: string
  label: string
}

interface CheckoutShippingSectionProps {
  cart: HttpTypes.StoreCart
  availableShippingOptions:
    | HttpTypes.StoreCartShippingOptionWithServiceZone[]
    | null
  regions: HttpTypes.StoreRegion[]
  currentCountry: string
  /**
   * The single-page checkout asks for the country inside the address form,
   * so it hides this dropdown (which changes region and redirects).
   */
  hideCountryPicker?: boolean
  /** "rows": slim full-width rows (single-page checkout). Default: cards. */
  layout?: "cards" | "rows"
}

function getLocalizedCountryName(
  isoCode: string,
  fallback: string
) {
  try {
    return (
      new Intl.DisplayNames([], { type: "region" }).of(
        isoCode.toUpperCase()
      ) ?? fallback
    )
  } catch {
    return fallback
  }
}

export default function CheckoutShippingSection({
  cart,
  availableShippingOptions,
  regions,
  currentCountry,
  hideCountryPicker = false,
  layout = "cards",
}: CheckoutShippingSectionProps) {
  const currentPath = usePathname()
  const fromQuote = isQuoteCart(cart)
  const [isPending, startTransition] = useTransition()
  const { trackCartUpdate } = useCartUpdate()

  const [isLoadingPrices, setIsLoadingPrices] = useState(true)
  const [calculatedPricesMap, setCalculatedPricesMap] = useState<
    Record<string, number>
  >({})
  const [shippingError, setShippingError] = useState<string | null>(null)
  const [regionError, setRegionError] = useState<string | null>(null)
  const [shippingMethodId, setShippingMethodId] = useState<string | null>(
    cart.shipping_methods?.at(-1)?.shipping_option_id || null
  )

  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    setNow(new Date())
  }, [])

  const getDeliveryDate = (daysFromNow: number) => {
    const date = new Date(now!)
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() + daysFromNow)
    return date
  }

  const deliveryDateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        day: "numeric",
        month: "long",
      }),
    []
  )

  const formatDeliveryDate = (daysFromNow: number) => {
    return deliveryDateFormatter.format(getDeliveryDate(daysFromNow))
  }

  const formatDeliveryRange = (minDaysFromNow: number, maxDaysFromNow: number) => {
    const startDate = getDeliveryDate(minDaysFromNow)
    const endDate = getDeliveryDate(maxDaysFromNow)

    if (typeof deliveryDateFormatter.formatRange === "function") {
      return deliveryDateFormatter.formatRange(startDate, endDate)
    }

    return (
      new Intl.DateTimeFormat(undefined, {
        day: "numeric",
        month: "long",
      }).format(startDate) + ` – ${formatDeliveryDate(maxDaysFromNow)}`
    )
  }

  const countryOptions = useMemo<CountryOption[]>(() => {
    return regions
      .flatMap((r) =>
        (r.countries ?? []).map((c) => ({
          country: c.iso_2 ?? "",
          region: r.id,
          label: getLocalizedCountryName(c.iso_2 ?? "", c.display_name ?? ""),
        }))
      )
      .filter((o) => o.country)
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [regions])

  /**
   * 🔴 NO `?? countryOptions[0]` fallback. That list is every country of every
   * region sorted by name, so an unmatched country was announced as the
   * alphabetically-first country on the platform — a Swedish buyer was shown
   * "Angola", selected. Undefined is truthful and the trigger renders "—".
   */
  const selectedCountryOption = countryOptions.find(
    (o) => o.country === currentCountry
  )

  const handleRegionChange = (countryCode: string) => {
    const option = countryOptions.find((opt) => opt.country === countryCode)
    if (!option) {
      return
    }

    setRegionError(null)
    startTransition(async () => {
      // A design order's cart cannot change region (v2 #2646). The select is
      // driven by `currentCountry`, so on a refusal it stays where it was.
      const result = await updateRegion(option.country, currentPath)
      if (result?.error) {
        setRegionError(result.error)
      }
    })
  }

  const shippingOptions = availableShippingOptions

  // What a calculated price actually depends on. The effect below must key on
  // THIS, not on `availableShippingOptions`: that prop is a new array after
  // every server refresh, and each calculate call is a server action that
  // refreshes the route — so keying on the array re-ran the effect forever
  // (a calculate POST + 4 RSC refetches roughly every 0.6s for as long as the
  // checkout was open, and the payment block never settled).
  const calculatedPriceKey = [
    cart.id,
    cart.shipping_address?.country_code ?? "",
    cart.shipping_address?.postal_code ?? "",
    ...(shippingOptions ?? [])
      .filter((sm) => sm.price_type === "calculated")
      .map((sm) => sm.id)
      .sort(),
  ].join("|")

  useEffect(() => {
    setIsLoadingPrices(true)
    if (!shippingOptions?.length) {
      setIsLoadingPrices(false)
      return
    }

    const calculatedMethods = shippingOptions.filter(
      (sm) => sm.price_type === "calculated"
    )

    if (!calculatedMethods.length) {
      setIsLoadingPrices(false)
      return
    }

    Promise.allSettled(
      calculatedMethods.map((sm) =>
        calculatePriceForShippingOption(sm.id, cart.id)
      )
    ).then((results) => {
      const pricesMap: Record<string, number> = {}
      results.forEach((r) => {
        if (r.status === "fulfilled" && r.value?.id) {
          pricesMap[r.value.id] = r.value.amount ?? 0
        }
      })
      setCalculatedPricesMap(pricesMap)
      setIsLoadingPrices(false)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calculatedPriceKey])

  const handleSelectShipping = async (id: string) => {
    setShippingError(null)
    const prev = shippingMethodId
    setShippingMethodId(id)
    const err = await trackCartUpdate(() =>
      setShippingMethod({
        cartId: cart.id,
        shippingMethodId: id,
      })
    ).catch((e: Error) => e.message)
    if (err) {
      setShippingMethodId(prev)
      setShippingError(err as string)
      return
    }

    const selectedOption = shippingOptions?.find((option) => option.id === id)
    const addr = cart.shipping_address
    const hasDeliveryFields = !!(
      addr?.address_1 ||
      addr?.address_2 ||
      addr?.city ||
      addr?.postal_code ||
      addr?.province ||
      addr?.company
    )

    if (isPickupShippingOption(selectedOption) && hasDeliveryFields) {
      await trackCartUpdate(() =>
        updateCart({
          shipping_address: {
            first_name: addr?.first_name || "",
            last_name: addr?.last_name || "",
            phone: addr?.phone || "",
            country_code: addr?.country_code || "",
            company: "",
            address_1: "",
            address_2: "",
            city: "",
            postal_code: "",
            province: "",
          },
        } as HttpTypes.StoreUpdateCart)
      ).catch((e: Error) => setShippingError(e.message))
    }
  }

  return (
    <div className="flex flex-col gap-y-4">
      <div className="flex flex-row items-start justify-between gap-x-4">
        <div className="flex flex-col">
          <h2 className="h2-docs">Delivery</h2>
          <p className="txt-compact-medium text-ui-fg-muted">
            {fromQuote ? "As agreed in your quote" : "Select how you would like your order delivered"}
          </p>
          <div className="mt-3">
            <DeliveryCheckSummary />
          </div>
        </div>

        {!hideCountryPicker && (
        <DropdownMenu>
          <DropdownMenu.Trigger
            className={clx(
              "mb-6 flex items-center gap-x-1.5 txt-compact-medium-plus text-ui-fg-subtle hover:text-ui-fg-base transition-colors",
              isPending && "opacity-60 cursor-wait"
            )}
            disabled={isPending}
            data-testid="checkout-country-select"
          >
            {isPending ? (
              <Loader className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <CursorDefault />
                <span>{selectedCountryOption?.label ?? "—"}</span>
              </>
            )}
          </DropdownMenu.Trigger>

          <DropdownMenu.Content
            align="end"
            className="w-48 max-h-60 overflow-y-auto no-scrollbar"
          >
            <DropdownMenu.RadioGroup
              value={selectedCountryOption?.country}
              onValueChange={handleRegionChange}
            >
              {countryOptions.map((opt) => (
                <DropdownMenu.RadioItem key={opt.country} value={opt.country}>
                  {opt.label}
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu>
        )}
      </div>

      {regionError && (
        <p
          role="alert"
          className="txt-compact-small text-rose-500"
          data-testid="checkout-country-error"
        >
          {regionError}
        </p>
      )}

      {/* Shipping method cards */}
      <div className={layout === "rows" ? "px-px" : "overflow-x-auto no-scrollbar px-px pb-1"}>
        {shippingOptions && shippingOptions.length > 0 ? (
          <RadioGroup
            value={shippingMethodId ?? undefined}
            onValueChange={handleSelectShipping}
            className={layout === "rows" ? "flex flex-col gap-y-2" : "flex items-stretch gap-x-2"}
          >
            {shippingOptions.map((option) => {
              const isSelected = option.id === shippingMethodId

              const days = getDeliveryDays(option)
              const deliveryLabel = !days
                ? null
                : days.max === 0
                  ? "Delivery today"
                  : !now
                    ? null
                    : days.min !== undefined && days.max !== undefined
                      ? days.min === days.max
                        ? formatDeliveryDate(days.min)
                        : formatDeliveryRange(days.min, days.max)
                      : days.max !== undefined
                        ? `Delivery by ${formatDeliveryDate(days.max)}`
                        : days.min !== undefined
                          ? `Delivery from ${formatDeliveryDate(days.min)}`
                          : null

              const priceAmount =
                option.price_type === "flat"
                  ? // 🔴 `option.amount!` is a TS assertion and does NOTHING at
                    // runtime. A flat option has no amount when it has no price
                    // in the cart's currency; `undefined` then passed the
                    // `!== null` guard below and reached Intl.NumberFormat,
                    // rendering "€NaN". `??` not `||`: an amount of 0 is FREE.
                    option.amount ?? null
                  : calculatedPricesMap[option.id] !== undefined
                    ? calculatedPricesMap[option.id]
                    : null
              const isFreeShipping = priceAmount === 0
              const price = isFreeShipping
                ? option.name === DELIVERY_INCLUDED
                  ? "Included"
                  : "Free"
                : priceAmount !== null
                  ? convertToLocale({
                      amount: priceAmount,
                      currency_code: cart.currency_code,
                    })
                  : isLoadingPrices
                    ? null
                    : "—"

              const radioDot = (
                <div className="flex h-5 w-5 shrink-0 items-center justify-center">
                  <div
                    className={clx(
                      "flex h-3.5 w-3.5 items-center justify-center rounded-full border bg-ui-bg-base shadow-borders-base",
                      isSelected
                        ? "border-ui-border-interactive bg-ui-bg-interactive shadow-borders-interactive-with-shadow"
                        : "border-ui-border-base"
                    )}
                  >
                    {isSelected && (
                      <div className="h-1.5 w-1.5 rounded-full bg-ui-bg-base shadow-details-contrast-on-bg-interactive" />
                    )}
                  </div>
                </div>
              )

              if (layout === "rows") {
                return (
                  <div
                    key={option.id}
                    className={clx(
                      "relative flex items-center gap-x-3 rounded-md border bg-ui-bg-base px-3 py-2.5 transition-colors hover:bg-ui-bg-base-hover",
                      isSelected
                        ? "border-ui-border-interactive"
                        : "border-ui-border-base hover:border-ui-border-interactive/50"
                    )}
                    data-testid="delivery-option-radio"
                  >
                    <RadioGroup.Item
                      value={option.id}
                      aria-label={deliveryName(option.name)}
                      disabled={priceAmount === null && !isLoadingPrices}
                      className="absolute inset-0 z-10 h-full w-full cursor-pointer rounded-md bg-transparent outline-none [&>div]:hidden focus-visible:shadow-borders-interactive-with-focus"
                    />
                    {radioDot}
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="txt-compact-small-plus text-ui-fg-base break-words">
                        {deliveryName(option.name)}
                      </span>
                      {deliveryLabel && (
                        <span className="txt-compact-xsmall text-ui-fg-subtle">
                          {deliveryLabel}
                        </span>
                      )}
                    </div>
                    <span
                      className={clx(
                        "txt-compact-small-plus shrink-0",
                        isFreeShipping ? "text-ui-tag-green-icon" : "text-ui-fg-base"
                      )}
                    >
                      {price === null ? <Loader className="h-3 w-3 animate-spin" /> : price}
                    </span>
                  </div>
                )
              }

              return (
                <div
                  key={option.id}
                  className={clx(
                    "relative flex w-[180px] shrink-0 flex-col gap-2 justify-between rounded-md border bg-ui-bg-base p-3 text-start transition-colors hover:bg-ui-bg-base-hover",
                    isSelected
                      ? "border-ui-border-interactive"
                      : "border-ui-border-base hover:border-ui-border-interactive/50"
                  )}
                  data-testid="delivery-option-radio"
                >
                  {/* An option with no price in this currency cannot be
                      chosen. It used to be selectable while showing "€NaN". */}
                  <RadioGroup.Item
                    value={option.id}
                    aria-label={deliveryName(option.name)}
                    disabled={priceAmount === null && !isLoadingPrices}
                    className="absolute inset-0 z-10 h-full w-full cursor-pointer rounded-md bg-transparent outline-none [&>div]:hidden focus-visible:shadow-borders-interactive-with-focus"
                  />
                  {/* Fixed `w-[180px]` card; a ULID in the name is one
                      unbreakable token and rendered outside the box. */}
                  <span className="txt-compact-medium-plus text-ui-fg-base break-words">
                    {deliveryName(option.name)}
                  </span>
                  <div className="flex flex-col gap-y-0">
                    <div className="min-h-[20px]">
                      {deliveryLabel && (
                        <span className="txt-compact-small text-ui-fg-subtle">
                          {deliveryLabel}
                        </span>
                      )}
                    </div>
                    <div className="flex items-end justify-between gap-x-3">
                      <div
                        className={clx(
                          "txt-compact-small-plus flex min-h-[20px] items-end",
                          isFreeShipping
                            ? "text-ui-tag-green-icon"
                            : "text-ui-fg-subtle"
                        )}
                      >
                        {price === null ? (
                          <Loader className="h-3 w-3 animate-spin" />
                        ) : (
                          price
                        )}
                      </div>

                      <div className="flex h-5 w-5 shrink-0 items-center justify-center">
                        <div
                          className={clx(
                            "flex h-3.5 w-3.5 items-center justify-center rounded-full border bg-ui-bg-base shadow-borders-base",
                            isSelected
                              ? "border-ui-border-interactive bg-ui-bg-interactive shadow-borders-interactive-with-shadow"
                              : "border-ui-border-base"
                          )}
                        >
                          {isSelected && (
                            <div className="h-1.5 w-1.5 rounded-full bg-ui-bg-base shadow-details-contrast-on-bg-interactive" />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </RadioGroup>
        ) : (
          <p className="txt-compact-small text-ui-fg-subtle">
            {fromQuote
              ? "Your quote does not cover delivery to this address. Reply to us and we will send you a new one."
              : "Shipping unavailable"}
          </p>
        )}
      </div>

      {shippingError && (
        <p className="txt-compact-small text-rose-500">{shippingError}</p>
      )}
    </div>
  )
}