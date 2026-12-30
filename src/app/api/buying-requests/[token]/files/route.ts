import { NextRequest } from "next/server"

import { forwardUpload } from "@lib/util/forward-upload"

/** A reference photo for a buying request (#2984), before its deposit is paid. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return forwardUpload(req, () => ({ path: `/store/b2b/buying-requests/${encodeURIComponent(token)}/files` }))
}
