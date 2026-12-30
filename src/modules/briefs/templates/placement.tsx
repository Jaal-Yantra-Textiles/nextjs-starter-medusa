import type { Corner } from "@lib/util/brief-order"

const W = 84

/**
 * Where the logo goes: the piece in its own proportions, a solid square in the
 * corner she picked and a dashed one in each corner still on offer.
 */
export default function Placement({
  size,
  picked,
  offered,
}: {
  size: { w: number; h: number } | null
  picked: Corner[]
  offered: Corner[]
}) {
  // A very long piece would be a sliver; the drawing is a hint, not a plan.
  const H = Math.round(W * Math.min(2.2, Math.max(1, size ? size.h / size.w : 1.6)))
  const box = 14
  const gap = 10
  const at = (c: Corner) => ({
    x: c.endsWith("left") ? gap : W - gap - box,
    y: c.startsWith("top") ? gap : H - gap - box,
  })
  const label = picked.length === 1 ? `Logo in the ${picked[0].replace("-", " ")} corner` : "The corners your logo can go in"
  return (
    <figure className="flex items-center gap-4" data-testid="logo-placement">
      <svg width={W + 2} height={H + 2} viewBox={`-1 -1 ${W + 2} ${H + 2}`} role="img" aria-label={label} className="shrink-0">
        <rect width={W} height={H} rx={2} style={{ fill: "var(--bg-subtle)", stroke: "var(--border-strong)" }} />
        {offered
          .filter((c) => !picked.includes(c))
          .map((c) => (
            <rect key={c} {...at(c)} width={box} height={box} style={{ fill: "none", stroke: "var(--border-strong)", strokeDasharray: "3 2" }} />
          ))}
        {picked.map((c) => (
          <rect key={c} {...at(c)} width={box} height={box} style={{ fill: "var(--fg-base)" }} />
        ))}
      </svg>
      <figcaption className="text-small-regular text-ui-fg-subtle">{label}. Not to scale.</figcaption>
    </figure>
  )
}
