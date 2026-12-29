import { NextRequest, NextResponse } from "next/server"

import { jytFetch } from "@lib/util/jyt-main"

/**
 * Pass one picked file on to JYT as base64. Shared by the brief's and the
 * buying request's upload routes: route handlers, because a server action
 * stops at 1 MB. JYT checks type, size and count again.
 */
export async function forwardUpload(
  req: NextRequest,
  to: (form: FormData) => { path: string; body?: Record<string, unknown>; query?: Record<string, string> } | null
): Promise<NextResponse> {
  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return NextResponse.json({ message: "The file did not arrive whole. Please try again." }, { status: 400 })
  }
  const file = form.get("file")
  const target = to(form)
  if (!(file instanceof File) || !target) {
    return NextResponse.json({ message: "No file received." }, { status: 400 })
  }
  if (!file.size) {
    return NextResponse.json({ message: "The file came through empty. Please pick it again." }, { status: 400 })
  }
  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ message: "Files can be up to 10 MB each." }, { status: 400 })
  }
  try {
    const answer = await jytFetch<Record<string, unknown>>(target.path, {
      method: "POST",
      query: target.query,
      body: {
        ...target.body,
        name: file.name,
        type: file.type || "application/octet-stream",
        content_base64: Buffer.from(await file.arrayBuffer()).toString("base64"),
      },
      cache: "no-store",
    })
    return NextResponse.json(answer)
  } catch (e: any) {
    return NextResponse.json({ message: e?.message || "Upload failed." }, { status: e?.status || 500 })
  }
}
