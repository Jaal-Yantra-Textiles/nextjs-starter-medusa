import { WebsiteTheme } from "@lib/data/website"
import { SectionHeading } from "../shared/section-link"

type Step = { title?: string; description?: string; image_url?: string }

const SAMPLE: Step[] = [
  { title: "Designed", description: "Each piece starts as a drawing in the studio." },
  { title: "Made by hand", description: "A named weaver or maker makes it, at their own pace." },
  { title: "Checked", description: "Every piece is inspected when it arrives." },
  { title: "Sent to you", description: "Wrapped and shipped, with the maker's name on it." },
]

/** How it's made: numbered steps, optionally with a photo each. */
export default function ProcessSteps({
  theme,
  isThemeEditor,
}: {
  theme?: WebsiteTheme | null
  isThemeEditor?: boolean
}) {
  const config = theme?.home_sections?.process_steps
  const real = (config?.items ?? []).filter((s) => s.title || s.description)
  const steps = real.length ? real : isThemeEditor ? SAMPLE : []
  if (!steps.length) return null

  const sectionAttrs = isThemeEditor ? { "data-theme-section": "process_steps" } : {}
  const cols =
    steps.length <= 2
      ? "small:grid-cols-2"
      : steps.length === 3 || steps.length === 6
        ? "small:grid-cols-3"
        : "small:grid-cols-2 medium:grid-cols-4"

  return (
    <div className="w-full" {...sectionAttrs}>
      <div className="content-container py-12 small:py-20">
        <SectionHeading
          heading={config?.heading ?? (isThemeEditor ? "How it's made" : undefined)}
          subheading={config?.subheading}
        />
        <ol className={`grid grid-cols-1 ${cols} gap-8 small:gap-10`}>
          {steps.map((step, i) => (
            <li key={i} className="flex flex-col gap-4">
              {step.image_url && (
                <div className="sh-image-frame relative aspect-[4/3] rounded-lg overflow-hidden bg-ui-bg-subtle">
                  <img
                    src={step.image_url}
                    alt={step.title || ""}
                    className="absolute inset-0 w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
              )}
              <div className="flex items-start gap-4">
                <span
                  aria-hidden
                  className="shrink-0 w-9 h-9 rounded-full border border-theme-primary text-theme-primary flex items-center justify-center text-sm font-medium"
                >
                  {i + 1}
                </span>
                <div className="min-w-0">
                  {step.title && (
                    <h3 className="text-lg font-semibold text-ui-fg-base">{step.title}</h3>
                  )}
                  {step.description && (
                    <p className="mt-1 text-sm text-ui-fg-subtle leading-relaxed">{step.description}</p>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
