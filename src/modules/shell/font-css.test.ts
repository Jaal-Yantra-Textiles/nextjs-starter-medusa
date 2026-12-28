// node --test src/modules/shell/font-css.test.ts
import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { FONT_FILE_PATH, rewriteFontCss } from "./font-css.ts"

const SAMPLE = `/* latin */
@font-face {
  font-family: 'Fraunces';
  font-style: normal;
  font-weight: 300 800;
  font-display: swap;
  src: url(https://fonts.gstatic.com/s/fraunces/v38/6NUu8FyLNQOQZAnv9bYEvDiIdE9Ea92uemAk_WBq8U_9v0c2Wa0K7iN7hzFUPJH58nib1603gg7S2nfgRYIctxqjDvTShUtWNg.woff2) format('woff2');
  unicode-range: U+0000-00FF;
}`

describe("rewriteFontCss", () => {
  it("serves Google's files from our own route", () => {
    const out = rewriteFontCss(SAMPLE)
    assert.match(out, /url\(\/api\/shell-fonts\/file\/s\/fraunces\/v38\/[A-Za-z0-9_-]+\.woff2\)/)
    assert.ok(!out.includes("gstatic"))
    assert.match(out, /font-family: 'Fraunces'/)
  })
  it("drops anything that is not a font face, and any other address", () => {
    const evil = `@import url(https://evil.example/x.css);\nbody{display:none}\n@font-face { font-family: 'X'; src: url(https://evil.example/f.woff2); }\n` + SAMPLE
    const out = rewriteFontCss(evil)
    assert.ok(!/evil|@import|display:none/.test(out))
    assert.equal((out.match(/@font-face/g) || []).length, 1)
  })
  it("accepts only Google's file path shape", () => {
    assert.ok(FONT_FILE_PATH.test("s/fraunces/v38/abc_DEF-1.woff2"))
    for (const bad of ["s/../etc/passwd", "s/x/v1/a.woff2?x=1", "evil.com/s/x/v1/a.woff2", "s/x/v1/a.ttf", "/s/x/v1/a.woff2", "s/x/v1/../a.woff2"])
      assert.equal(FONT_FILE_PATH.test(bad), false, bad)
  })
})
