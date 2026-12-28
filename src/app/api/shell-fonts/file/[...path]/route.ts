import { NextResponse } from "next/server"

import { FONT_FILE_PATH } from "@modules/shell/font-css"

/**
 * One font file for a shell store (jyt#3033), fetched once from Google's font
 * host and served from this site with a year-long immutable cache. Only paths
 * of the exact shape Google's sheets use are accepted: no open proxy.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join("/")
  if (!FONT_FILE_PATH.test(path)) return new NextResponse("not found", { status: 404 })
  const upstream = await fetch(`https://fonts.gstatic.com/${path}`, { cache: "force-cache" }).catch(() => null)
  if (!upstream?.ok) return new NextResponse("unavailable", { status: 502 })
  return new NextResponse(await upstream.arrayBuffer(), {
    headers: {
      "content-type": "font/woff2",
      "cache-control": "public, max-age=31536000, immutable",
      "access-control-allow-origin": "*",
    },
  })
}
