/** Font sheet helpers for /api/shell-fonts (jyt#3033). Pure: tested by font-css.test.ts. */

/** A Google font file path: s/<family>/v<n>/<name>.woff2 — nothing else is fetched. */
export const FONT_FILE_PATH = /^s\/[a-z0-9]{1,40}\/v\d{1,4}\/[A-Za-z0-9_-]{1,120}\.woff2$/

/**
 * Point every font file in a Google css2 sheet at our own file route, and drop
 * anything that is not an @font-face block or a comment naming a subset.
 */
export function rewriteFontCss(css: string): string {
  const blocks = css.match(/(\/\*[^*]{0,40}\*\/\s*)?@font-face\s*{[^}]*}/g) || []
  return blocks
    .map((block) =>
      block.replace(/url\((https:\/\/fonts\.gstatic\.com\/([^)]+))\)/g, (_m, _full, path) =>
        FONT_FILE_PATH.test(path) ? `url(/api/shell-fonts/file/${path})` : "url(about:invalid)"
      )
    )
    .filter((block) => !/url\((?!\/api\/shell-fonts\/file\/|about:invalid)/.test(block))
    .join("\n")
}
