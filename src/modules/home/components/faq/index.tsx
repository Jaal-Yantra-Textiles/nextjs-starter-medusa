import { WebsiteTheme } from "@lib/data/website"
import { SectionHeading } from "../shared/section-link"

type Qa = { question?: string; answer?: string }

const SAMPLE: Qa[] = [
  { question: "How long does a made-to-order piece take?", answer: "Your answer here." },
  { question: "Do you ship abroad?", answer: "Your answer here." },
  { question: "How do I care for it?", answer: "Your answer here." },
]

/**
 * Questions that open and close. Native <details>, so it works without
 * JavaScript and with a keyboard or screen reader.
 */
export default function Faq({
  theme,
  isThemeEditor,
}: {
  theme?: WebsiteTheme | null
  isThemeEditor?: boolean
}) {
  const config = theme?.home_sections?.faq
  const real = (config?.items ?? []).filter((q) => q.question && q.answer)
  const items = real.length ? real : isThemeEditor ? SAMPLE : []
  if (!items.length) return null

  const sectionAttrs = isThemeEditor ? { "data-theme-section": "faq" } : {}

  return (
    <div className="w-full" {...sectionAttrs}>
      <div className="content-container py-12 small:py-20">
        <SectionHeading heading={config?.heading ?? "Questions"} />
        <div className="max-w-3xl mx-auto divide-y divide-ui-border-base border-y border-ui-border-base">
          {items.map((qa, i) => (
            <details key={i} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-base small:text-lg font-medium text-ui-fg-base [&::-webkit-details-marker]:hidden">
                <span>{qa.question}</span>
                <span
                  aria-hidden
                  className="shrink-0 text-xl leading-none text-theme-primary transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 pr-10 text-sm small:text-base text-ui-fg-subtle leading-relaxed whitespace-pre-line">
                {qa.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </div>
  )
}
