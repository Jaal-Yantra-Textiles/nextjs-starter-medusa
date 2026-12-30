import { NextRequest, NextResponse } from "next/server"

import { saveBrief } from "@lib/data/briefs"
import { savePatch, splitPatch, type BriefPatch } from "@lib/util/brief-save"

/**
 * What she changed just before closing the page (#2608). The browser sends it
 * with `sendBeacon`, the one request that outlives the page. JYT checks every
 * value, as on an ordinary save.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const body = (await req.json().catch(() => null)) as { country?: unknown; patch?: BriefPatch } | null
  const patch = body?.patch
  if (!patch || typeof patch !== "object" || !splitPatch(patch).length) return NextResponse.json({ saved: false }, { status: 400 })
  const res = await savePatch(patch, (p) => saveBrief(token, String(body?.country ?? ""), p))
  return NextResponse.json({ saved: !res.lost && !res.refused.length })
}
