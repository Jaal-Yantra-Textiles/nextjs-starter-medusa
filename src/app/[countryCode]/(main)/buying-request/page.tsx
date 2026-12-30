import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Heading, Text } from "@medusajs/ui"

import { getRequestSettings } from "@lib/data/buying-requests"
import { listRegions } from "@lib/data/regions"
import RequestForm from "@modules/buying-request/templates/request-form"

export const metadata: Metadata = {
  title: "Buying request",
  description: "Ask for a price on several pieces at once.",
  robots: { index: false, follow: true },
}

export const dynamic = "force-dynamic"

export default async function BuyingRequestPage({ params }: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await params
  const [settings, regions] = await Promise.all([
    // Asked anew each time: the shop may have started to run its own scripts a minute ago.
    getRequestSettings(countryCode, true),
    listRegions(),
  ])
  if (!settings.enabled) notFound()
  const countries = regions
    .flatMap((r) => r.countries ?? [])
    .sort((a, b) => String(a.display_name).localeCompare(String(b.display_name)))
  const shopName = settings.shop_name || "the shop"

  return (
    <div className="content-container py-10">
      <div className="mb-8 flex max-w-2xl flex-col gap-y-2">
        <Heading level="h1" className="text-2xl-semi">
          Your buying request
        </Heading>
        <Text className="text-ui-fg-subtle">Send your list to {shopName}. They answer with one price for all of it.</Text>
      </div>
      <RequestForm
        shopName={shopName}
        deposit={settings.deposit}
        countries={countries}
        countryCode={countryCode}
        priceBox={settings.price_box === true}
        priceContact={settings.price_contact ?? null}
      />
    </div>
  )
}
