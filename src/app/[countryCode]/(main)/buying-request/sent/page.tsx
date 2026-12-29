import type { Metadata } from "next"
import { redirect } from "next/navigation"

import RequestStatus from "@modules/buying-request/templates/request-status"

export const metadata: Metadata = { title: "Your buying request", robots: { index: false, follow: false } }

export default async function BuyingRequestSentPage({
  params,
  searchParams,
}: {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ id?: string | string[] }>
}) {
  const { countryCode } = await params
  const { id } = await searchParams
  // Also after the switch went off: a paid request keeps its page.
  if (typeof id !== "string" || !id) redirect(`/${countryCode}/buying-request`)
  return (
    <div className="content-container max-w-2xl py-12">
      <RequestStatus id={id} />
    </div>
  )
}
