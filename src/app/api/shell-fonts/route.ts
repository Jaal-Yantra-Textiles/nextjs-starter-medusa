import { NextRequest, NextResponse } from "next/server"

import { SHELL_FONT_SPECS } from "@modules/shell/fonts"
import { rewriteFontCss } from "@modules/shell/font-css"

/**
 * Self-hosted font faces for shell stores (jyt#3033). Serves the @font-face
 * sheet for up to four families from our own list; the font files it points
 * at are served by ./file from this site as well. Any other family: 400.
 */
export const revalidate = 86400

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36"

export async function GET(request: NextRequest) {
  const families = Array.from(new Set(request.nextUrl.searchParams.getAll("family"))).slice(0, 4)
  if (!families.length || families.some((f) => !Object.prototype.hasOwnProperty.call(SHELL_FONT_SPECS, f))) {
    return new NextResponse("/* unknown family */", { status: 400, headers: { "content-type": "text/css; charset=utf-8" } })
  }
  const query = families
    .sort()
    .map((f) => `family=${encodeURIComponent(f).replace(/%20/g, "+")}:${SHELL_FONT_SPECS[f]}`)
    .join("&")
  const upstream = await fetch(`https://fonts.googleapis.com/css2?${query}&display=swap`, {
    headers: { "user-agent": UA },
    next: { revalidate: 86400 },
  }).catch(() => null)
  if (!upstream?.ok) {
    return new NextResponse("/* fonts unavailable */", { status: 502, headers: { "content-type": "text/css; charset=utf-8" } })
  }
  const css = rewriteFontCss(await upstream.text())
  return new NextResponse(css, {
    headers: {
      "content-type": "text/css; charset=utf-8",
      "cache-control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
    },
  })
}
