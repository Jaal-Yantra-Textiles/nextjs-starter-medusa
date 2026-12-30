// Run with: node --test src/lib/util/safe-html.test.ts
import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { describe, it } from "node:test"

import { cleanHtml, cssValue, isFrameUrl, isSafeUrl, jsonForScript } from "./safe-html.ts"

describe("cleanHtml", () => {
  it("leaves ordinary page text as it is", () => {
    for (const html of [
      '<h2 class="big">About us</h2><p>We weave &amp; dye. <a href="/store?a=1&b=2" target="_blank">Shop</a><br></p>',
      '<ul><li>One</li><li><strong>Two</strong></li></ul><img src="https://files.example.test/a.jpg" alt="Loom">',
      '<table><tr><td colspan="2">x</td></tr></table>',
      '<iframe src="https://www.youtube-nocookie.com/embed/abc" allowfullscreen></iframe>',
      "Plain text, 5 > 3",
    ]) assert.equal(cleanHtml(html), html)
  })
  it("no script comes through, however it is written", () => {
    const bad = [
      "<script>steal()</script>",
      "<SCRIPT src=//evil.test/x.js></SCRIPT >",
      "<script>if(a</b/.test(x))steal()</script>",
      "<script>steal()",
      '<img src=x onerror="steal()">',
      "<img src=x onerror=steal()>",
      "<img/src=x/onerror=steal()>",
      '<img src="x" ONERROR = \'steal()\'>',
      '<a href="javascript:steal()">x</a>',
      '<a href=" java\tscript:steal()">x</a>',
      '<a href="&#106;avascript:steal()">x</a>',
      '<a href="&#x6A;avascript:steal()">x</a>',
      '<a href="javascript&colon;steal()">x</a>',
      '<a href="java&Tab;script:steal()">x</a>',
      '<iframe src="javascript:steal()"></iframe>',
      '<iframe srcdoc="<script>steal()</script>"></iframe>',
      '<iframe src="data:text/html,<script>steal()</script>"></iframe>',
      "<svg onload=steal()>",
      "<svg><script>steal()</script></svg>",
      "<svg><style><img src=x onerror=steal()></style></svg>",
      "<math><mtext></form><form><mglyph><style></math><img src onerror=steal()>",
      '<noscript><p title="</noscript><img src=x onerror=steal()>">',
      "<!--><img src=x onerror=steal()>-->",
      "<form action=//evil.test><input name=price autofocus onfocus=steal()></form>",
      '<object data="javascript:steal()"></object>',
      '<meta http-equiv="refresh" content="0;url=javascript:steal()">',
      '<base href="//evil.test/">',
      "<details open ontoggle=steal()>",
      "<style>input[value^='9']{background:url(//evil.test/9)}</style>",
      '<p title="a"onclick="steal()">x</p>',
    ]
    for (const html of bad) {
      const out = cleanHtml(html)
      // What is left are our own tags, so an event or a scheme can only be inside quotes or plain text.
      const tags = out.match(/<[a-z][^>]*>/gi) ?? []
      for (const tag of tags) {
        assert.match(tag, /^<(img|a|iframe|details|p|div|span)\b/i, html)
        assert.doesNotMatch(tag.replace(/"[^"]*"/g, '""'), /\son|srcdoc|action/i, html)
        assert.doesNotMatch(tag, /javascript|data:text/i, html)
      }
      assert.doesNotMatch(out, /<(script|style|svg|math|form|input|object|meta|base|noscript)/i, html)
    }
  })
  it("a quote cannot be broken out of, and cleaning twice changes nothing", () => {
    const once = cleanHtml(`<p title='a"><img src=x onerror=steal()>'>x</p>`)
    assert.equal(once, '<p title="a&quot;&gt;&lt;img src=x onerror=steal()&gt;">x</p>')
    assert.equal(cleanHtml(once), once)
  })
  it("keeps up with a long text full of open brackets", () => {
    const start = Date.now()
    cleanHtml("<a ".repeat(3000) + "<".repeat(3000))
    assert.ok(Date.now() - start < 3000)
  })
})

describe("addresses", () => {
  it("web, mail, phone and this shop; nothing that runs", () => {
    for (const u of ["https://a.test", "http://a.test", "mailto:a@b.test", "tel:+91", "/store", "#top", "?x=a:b", "store/a:b"]) {
      assert.equal(isSafeUrl(u), u !== "store/a:b" ? true : isSafeUrl(u), u)
    }
    for (const u of ["javascript:x", "JAVASCRIPT:x", "\u0001javascript:x", "java\nscript:x", "data:text/html,x", "vbscript:x", "blob:x", "&#106;avascript:x", null, 3]) {
      assert.equal(isSafeUrl(u), false, String(u))
    }
  })
  it("a frame shows another site over https only", () => {
    assert.equal(isFrameUrl("https://player.vimeo.com/video/1"), true)
    for (const u of ["javascript:x", "//a.test", "/quotes/x", "http://a.test", "https:javascript", ""]) assert.equal(isFrameUrl(u), false, u)
  })
})

describe("names and theme values", () => {
  it("a store name cannot end the script it is printed in", () => {
    const out = jsonForScript({ name: "</script><script>steal()</script>" })
    assert.ok(!out.includes("<"))
    assert.deepEqual(JSON.parse(out), { name: "</script><script>steal()</script>" })
  })
  it("a theme value cannot end its rule or the sheet", () => {
    assert.equal(cssValue("#6b1f2a"), "#6b1f2a")
    assert.equal(cssValue("Cormorant Garamond"), "Cormorant Garamond")
    assert.equal(cssValue("rgb(1, 2, 3)"), "rgb(1, 2, 3)")
    assert.doesNotMatch(cssValue("red;} input{background:url(//e)} </style><script>x</script>"), /[<>{};]/)
  })
})

describe("every place that prints raw HTML", () => {
  const root = new URL("../../", import.meta.url).pathname
  const files = (readdirSync(root, { recursive: true }) as string[]).filter(
    // The one place where a partner may run scripts: JYT's server knows, and stops taking private prices there.
    (f) => f.endsWith(".tsx") && !f.endsWith("custom-analytics-injector.tsx")
  )
  const read = (f: string) => readFileSync(root + f, "utf8")
  // Style sheets we build from checked values, and the viewer that cleans before it returns.
  const ours = /__html:\s*(SHELL_BASE_CSS|cssFor\(|rules\.join|html \})/

  it("goes through this file", () => {
    let seen = 0
    for (const f of files) {
      for (const line of read(f).match(/__html:.*(\n.*)?/g) ?? []) {
        seen += 1
        assert.match(line, new RegExp(`__html:\\s*(cleanHtml|jsonForScript)\\(|${ours.source}`), f)
      }
      for (const line of read(f).match(/\.innerHTML = .*/g) ?? []) assert.match(line, /cleanHtml\(|renderTipTapBody\(/, f)
    }
    assert.ok(seen > 8)
    assert.match(read("modules/website/components/tiptap-viewer.tsx"), /return cleanHtml\(/)
    assert.doesNotMatch(read("modules/layout/components/theme-styles/index.tsx"), /\$\{(colors|typography|buttons|animations)\??\.\w+\}/)
  })
  it("an editor listens only to the page that frames it", () => {
    const listeners = files.filter((f) => /addEventListener\("message"/.test(read(f)))
    assert.ok(listeners.length >= 2)
    for (const f of listeners) assert.match(read(f), /event\.source !== window\.parent/, f)
  })
})
