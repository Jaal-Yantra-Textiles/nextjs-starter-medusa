import { Metadata } from "next"
import { notFound } from "next/navigation"

import { retrieveBrief } from "@lib/data/briefs"
import BriefTemplate, { type BriefLayout } from "@modules/briefs/templates"

type Props = {
  // 🔴 A promise on this Next version, as on the quote page.
  params: Promise<{ countryCode: string; token: string }>
  searchParams: Promise<{ layout?: string | string[] }>
}

/** `?layout=steps` keeps the original step-by-step wizard; anything else is the product page. */
const layoutOf = (v: string | string[] | undefined): BriefLayout => (v === "steps" ? "steps" : "product")

/** The token is the credential: never indexed. */
export const metadata: Metadata = {
  title: "Your brief",
  description: "Tell us what you'd like made, see who would make it and what it may cost.",
  robots: { index: false, follow: false },
}

/** Per request: answers, picks and updates change, and views are counted. */
export const dynamic = "force-dynamic"

export default async function BriefPage({ params, searchParams }: Props) {
  const { token, countryCode } = await params
  const { layout } = await searchParams
  const brief = await retrieveBrief(token, countryCode)
  if (!brief) notFound()
  return <BriefTemplate brief={brief} token={token} countryCode={countryCode} layout={layoutOf(layout)} />
}
