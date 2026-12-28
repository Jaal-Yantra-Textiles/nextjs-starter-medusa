import { Metadata } from "next"
import { notFound } from "next/navigation"

import { SHELL_BASE_CSS } from "@modules/shell/base-css"
import { shellFontHref } from "@modules/shell/fonts"
import { shellGalleryAllowed } from "@modules/shell/gallery/allowed"
import BrandGallery from "@modules/shell/gallery/gallery"
import { SAMPLE_BRANDS } from "@modules/shell/gallery/samples"

export const metadata: Metadata = {
  title: "Shell component gallery (preview)",
  robots: { index: false, follow: false },
}

/**
 * jyt#3033: every new header, hero and card variant, and the re-dressed
 * buttons, type, cart and empty state, for two sample brands. Preview builds
 * only (see allowed.ts); it reads no store and changes nothing.
 */
export default function ShellGalleryPage() {
  if (!shellGalleryAllowed()) notFound()
  return (
    <div id="top">
      <link rel="stylesheet" href={shellFontHref(SAMPLE_BRANDS.flatMap((b) => [b.fonts.body, b.fonts.heading]))!} />
      <style dangerouslySetInnerHTML={{ __html: SHELL_BASE_CSS }} />
      <div className="border-b border-neutral-200 bg-white text-neutral-900">
        <div className="content-container flex flex-wrap items-center justify-between gap-4 py-5">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-500">Preview only · not on any live store</p>
            <h1 className="text-xl font-medium">Shell component gallery</h1>
          </div>
          <nav className="flex gap-2 text-sm">
            {SAMPLE_BRANDS.map((b) => (
              <a key={b.key} href={`#${b.key}`} className="rounded-full border border-neutral-300 px-4 py-1.5 hover:bg-neutral-100">
                {b.name}
              </a>
            ))}
          </nav>
        </div>
      </div>
      {SAMPLE_BRANDS.map((brand) => (
        <BrandGallery key={brand.key} brand={brand} />
      ))}
    </div>
  )
}
