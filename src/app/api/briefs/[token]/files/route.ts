import { NextRequest } from "next/server"

import { forwardUpload } from "@lib/util/forward-upload"

/** Artwork for a brief (#2608). JYT re-checks that the brief is still editable. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return forwardUpload(req, (form) => {
    const question_key = String(form.get("question_key") ?? "")
    const country = String(form.get("country") ?? "")
    if (!question_key) return null
    return {
      path: `/store/b2b/briefs/${encodeURIComponent(token)}/files`,
      query: country ? { country } : undefined,
      body: { question_key },
    }
  })
}
