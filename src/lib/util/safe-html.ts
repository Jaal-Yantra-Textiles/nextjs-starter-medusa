/**
 * What a partner writes for their own shop (page text, theme, names), made
 * safe to print (#2984). Import-free, so `node --test` can load it.
 *
 * 🔴 The shop keeps things of the buyer's: a price that only JYT may read, and
 * the tokens that open it. Anything a partner can turn into a running script
 * could read them. A partner may add scripts in ONE place, the "custom"
 * analytics setting, because JYT's server knows about that one and stops taking
 * private prices there. Page text, links and styles go through here.
 */

const TAGS = new Set(
  ("a abbr article aside audio b blockquote br button caption cite code col colgroup dd del details div dl dt em figcaption figure " +
    "footer h1 h2 h3 h4 h5 h6 header hr i iframe img ins kbd li main mark nav ol p picture pre q s section small source span strong " +
    "sub summary sup table tbody td tfoot th thead time tr u ul video").split(" ")
)
/** Removed together with what is inside them: it is code, or read by other rules than HTML's. */
const WHOLE = new Set(
  "script style svg math noscript template textarea title xmp noembed noframes plaintext object embed applet select option head".split(" ")
)
const ATTRS = new Set(
  ("class title alt width height style align valign colspan rowspan target rel start type datetime dir lang role loading controls muted " +
    "loop playsinline poster media sizes open cite allow allowfullscreen frameborder referrerpolicy").split(" ")
)

/** Undoes `&#106;` and the few named characters that can hide a scheme. Null = something we do not read. */
const decoded = (value: string): string | null => {
  const s = value
    .replace(/&#x([0-9a-f]+);?/gi, (_, h) => String.fromCodePoint(Math.min(parseInt(h, 16), 0x10ffff)))
    .replace(/&#(\d+);?/g, (_, d) => String.fromCodePoint(Math.min(parseInt(d, 10), 0x10ffff)))
    .replace(/&amp;/gi, "&")
  return /&[a-z][a-z0-9]*;/i.test(s) ? null : s
}

/** A web, mail or phone address, or a place in this shop. Never `javascript:`, `data:` or anything unknown. */
export const isSafeUrl = (raw: unknown): boolean => {
  const s = typeof raw === "string" ? decoded(raw) : null
  if (s === null) return false
  // Browsers drop these before they read the scheme.
  // eslint-disable-next-line no-control-regex
  const url = s.replace(/[\u0000-\u0020\u007f-\u00a0]/g, "")
  return /^(https?:|mailto:|tel:)/i.test(url) || !/^[^/?#]*:/.test(url)
}

/** A page of another site to show in a frame: it cannot read this one. */
export const isFrameUrl = (raw: unknown): boolean => typeof raw === "string" && /^https:\/\/[^/]/i.test(raw.trim()) && isSafeUrl(raw)

const quoted = (v: string) => `"${v.replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}"`

const attributes = (tag: string, raw: string): string | null => {
  const out: string[] = []
  let framed = false
  for (const m of Array.from(raw.matchAll(/([^\s=/"'<>]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?/g))) {
    const name = m[1].toLowerCase()
    const value = (m[2] ?? "").replace(/^(["'])([\s\S]*)\1$/, "$2")
    if (name === "href" || name === "src") {
      if (tag === "iframe" ? !isFrameUrl(value) : !isSafeUrl(value)) continue
      framed = true
    } else if (name === "srcset") {
      if (!value.split(",").every((part: string) => isSafeUrl(part.trim()))) continue
    } else if (name === "id") {
      if (!/^[a-z][\w-]*$/i.test(value)) continue
    } else if (!ATTRS.has(name) && !/^(aria|data)-[a-z-]+$/.test(name)) continue
    out.push(m[2] === undefined ? name : `${name}=${quoted(value)}`)
  }
  if (tag === "iframe" && !framed) return null
  return out.length ? ` ${out.join(" ")}` : ""
}

/** A partner's HTML with only the tags and attributes a page of text and pictures needs. Everything else is left out. */
export const cleanHtml = (html: string): string => {
  let out = ""
  let at = 0
  while (at < html.length) {
    const rest = html.slice(at)
    if (rest[0] !== "<") {
      const next = rest.indexOf("<")
      const text = next < 0 ? rest : rest.slice(0, next)
      out += text
      at += text.length
      continue
    }
    const comment = /^<!--[\s\S]*?-->/.exec(rest)
    if (comment) {
      at += comment[0].length
      continue
    }
    const tag = /^<(\/?)([a-z][^\s/>]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/i.exec(rest)
    if (!tag) {
      out += "&lt;"
      at += 1
      continue
    }
    const name = tag[2].toLowerCase()
    at += tag[0].length
    if (WHOLE.has(name)) {
      if (tag[1]) continue
      const end = html.slice(at).search(new RegExp(`</${name}[\\s/>]`, "i"))
      at = end < 0 ? html.length : at + end
      continue
    }
    if (!TAGS.has(name)) continue
    if (tag[1]) {
      out += `</${name}>`
      continue
    }
    const attrs = attributes(name, tag[3])
    if (attrs !== null) out += `<${name}${attrs}>`
  }
  return out
}

/** JSON inside a `<script>`: a name with `</script>` in it must not end the script. */
export const jsonForScript = (value: unknown): string => JSON.stringify(value).replace(/</g, "\\u003c")

/** One value of a theme, printed into our style sheet: it can end neither its rule nor the sheet. */
export const cssValue = (value: unknown): string => String(value ?? "").replace(/[<>{};\\]|\/\*|\*\//g, "").trim()
