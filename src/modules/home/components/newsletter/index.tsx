"use client"

import { WebsiteTheme } from "@lib/data/website"
import SignupForm from "@modules/common/components/signup-form"

export default function Newsletter({
  theme,
  isThemeEditor,
}: {
  theme?: WebsiteTheme | null
  isThemeEditor?: boolean
}) {
  const config = theme?.home_sections?.newsletter
  const heading = config?.heading || "Stay in the loop"
  const description =
    config?.description ||
    "Subscribe to our newsletter for the latest updates, new arrivals, and exclusive offers."
  const placeholder = config?.placeholder || "Enter your email"
  const buttonText = config?.button_text || "Subscribe"

  const sectionAttrs = isThemeEditor ? { "data-theme-section": "newsletter" } : {}

  // Only show if configured or in editor mode
  if (!config && !isThemeEditor) return null

  return (
    <div className="w-full border-t border-ui-border-base" {...sectionAttrs}>
      <div className="content-container py-12 small:py-16">
        <div className="max-w-xl mx-auto text-center">
          <h2 className="text-2xl small:text-3xl font-semibold text-ui-fg-base mb-3">
            {heading}
          </h2>
          <p className="text-ui-fg-subtle mb-6">{description}</p>
          <SignupForm
            source="home_signup"
            placeholder={placeholder}
            buttonText={buttonText}
            successMessage={config?.success_text}
            interest={config?.interest}
            disabled={isThemeEditor}
          />
        </div>
      </div>
    </div>
  )
}
