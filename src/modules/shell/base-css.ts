/**
 * The fixed style sheet of the shell drawing (jyt#3033). Added to the page ONLY
 * for a store whose drawing is "shell" (theme-styles). No value in it comes
 * from store data: brand values arrive as `--sh-*` variables (styles/css.ts).
 */
export const SHELL_BASE_CSS = `
/* 12-column placement for home elements */
.shell-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); column-gap: 4px; padding: 0 20px; }
.shell-placed { grid-column: 1 / -1; min-width: 0; }
@media (min-width: 1024px) { .shell-placed { grid-column: var(--shell-from) / span var(--shell-span); } }
.shell-placed .content-container, .shell-placed > section { padding-left: 0; padding-right: 0; max-width: none; }
.shell-label, .sh-label { font-size: 12px; letter-spacing: 0.04em; text-transform: var(--sh-label-case, uppercase); }

/* no home element may make the page wider than the screen */
[data-shell-type] { max-width: 100%; overflow-x: clip; overflow-wrap: break-word; }
/* a grid cell may shrink below its longest word, so that word wraps instead of pushing the row wide */
[data-shell-type] .grid > * { min-width: 0; }
[data-shell-type] img, [data-shell-type] video { max-width: 100%; }

/* the shop's name when there is no logo picture: a readable size in a bar, a
   wordmark under the editorial header (logo.size moves both, styles/css.ts) */
a.sh-logo { font-size: var(--sh-logo-text, 1.375rem); line-height: 1; }
a.shell-ed-logo { font-size: var(--sh-logo-wordmark, clamp(1.875rem, 1.2rem + 3vw, 3.5rem)); line-height: 1; white-space: nowrap; font-family: var(--sh-font-heading, inherit); letter-spacing: -0.01em; max-width: calc(100vw - 32px); overflow: hidden; text-overflow: ellipsis; }

/* sticky header that shrinks once the page scrolls */
[data-sh-shrink="true"] header, header[data-sh-shrink="true"] { transition: min-height 260ms cubic-bezier(.2,.7,.2,1), height 260ms cubic-bezier(.2,.7,.2,1), box-shadow 260ms ease, background-color 260ms ease; }
[data-sh-shrink="true"][data-sh-scrolled="true"] header, header[data-sh-shrink="true"][data-sh-scrolled="true"] { min-height: 48px !important; height: 48px !important; }
[data-sh-shrink="true"][data-sh-scrolled="true"] .sh-logo img, [data-sh-shrink="true"][data-sh-scrolled="true"] [data-testid="nav-store-link"] img { max-height: 26px !important; transition: max-height 260ms ease; }
[data-sh-shrink="true"][data-sh-scrolled="true"] [data-testid="nav-store-link"], [data-sh-shrink="true"][data-sh-scrolled="true"] .sh-logo { font-size: min(var(--sh-logo-text, 1.25rem), 1.375rem) !important; transition: font-size 260ms ease; }
[data-sh-transparent="true"]:not([data-sh-scrolled="true"]) header { background-color: transparent !important; border-color: transparent !important; box-shadow: none !important; }

/* the phone's floating bottom menu: clear of the home bar, square or round like
   the store's buttons, and the foot of the page stays readable above it */
.sh-bottom-bar { bottom: calc(12px + env(safe-area-inset-bottom, 0px)); border-radius: var(--sh-radius-button, 0px); }
@media (max-width: 1023px) { body:has([data-sh-bottom-bar]) footer { padding-bottom: calc(84px + env(safe-area-inset-bottom, 0px)); } }

/* mega menu panel */
.sh-mega-panel { transform-origin: top center; }
.sh-mega-panel[data-open="false"] { opacity: 0; transform: translateY(-6px); visibility: hidden; pointer-events: none; }
.sh-mega-panel[data-open="true"] { opacity: 1; transform: translateY(0); visibility: visible; }
.sh-mega-panel { transition: opacity 220ms ease, transform 260ms cubic-bezier(.2,.7,.2,1), visibility 0s linear 0s; }
.sh-mega-panel[data-open="false"] { transition: opacity 160ms ease, transform 200ms ease, visibility 0s linear 200ms; }

/* buttons over a picture keep to white, whatever the brand's outline colour */
[data-sh-part~="hero"] .sh-on-image .sh-btn-secondary { color: #fff !important; border-color: rgba(255,255,255,0.85) !important; background: transparent !important; }
[data-sh-part~="hero"] .sh-on-image .sh-btn-secondary:hover { background: rgba(255,255,255,0.12) !important; }

/* product cards: name and price may wrap on narrow screens instead of running out */
[data-testid="product-wrapper"] > div:last-child { flex-wrap: wrap; column-gap: 8px; row-gap: 2px; }

/* entrances */
@keyframes sh-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes sh-settle { from { transform: scale(1.06); } to { transform: scale(1); } }

/* reduced motion: no slides, no zooms */
@media (prefers-reduced-motion: reduce) {
  [data-sh-shrink="true"] header, .sh-mega-panel, .sh-drawer, .sh-card-media img { transition: none !important; }
  .sh-card:hover .sh-card-media img { transform: none !important; }
  [class*="animate-[sh-"] { animation: none !important; }
}
.shell-ed-header { position: relative; height: 190px; font-size: 12px; line-height: 1.25; }
.shell-ed-meta { position: absolute; top: 46px; color: #a3a3a3; font-size: 11px; text-transform: uppercase; }
.shell-ed-meta-left { left: 20px; top: 68px; }
.shell-ed-meta-right { right: 20px; width: 16%; text-transform: none; }
.shell-ed-strip { position: absolute; top: 54px; left: 30%; width: 41%; z-index: 45; display: flex; justify-content: space-between; align-items: center; padding: 12px 20px; text-transform: uppercase; transition: background-color .2s; }
.shell-ed-strip-floating { position: fixed; }
.shell-ed-strip-floating[data-scrolled="true"] { background: var(--theme-muted, #f4f5ef); }
.shell-ed-dot { width: 7px; height: 7px; border: 1px solid currentColor; border-radius: 999px; display: inline-block; }
.shell-ed-dot-on { background: currentColor; box-shadow: inset 0 0 0 1.5px var(--theme-background, #fff); }
.shell-ed-logo { position: absolute; top: 104px; z-index: 40; }
.shell-ed-logo-left { left: 20px; }
.shell-ed-logo-center { left: 50%; transform: translateX(-50%); }
.shell-ed-logo-offset { left: 14%; }
.shell-ed-logo-overlap { position: fixed; pointer-events: auto; }
@media (max-width: 1023px) {
  .shell-ed-header { height: 150px; }
  .shell-ed-meta-right { display: none; }
  .shell-ed-meta-left { top: 16px; left: 16px; }
  .shell-ed-strip { left: 0; width: 100%; top: 36px; padding: 10px 16px; flex-direction: column; align-items: flex-start; gap: 6px; }
  .shell-ed-strip-floating[data-scrolled="true"] { top: 0; }
  .shell-ed-logo, .shell-ed-logo-offset, .shell-ed-logo-overlap { position: absolute; top: 100px; left: 16px; transform: none; }
}
`
