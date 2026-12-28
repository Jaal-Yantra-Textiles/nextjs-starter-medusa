/**
 * The shell gallery is a preview tool, never part of a live store: it answers
 * on Vercel preview deployments, in local development, or where SHELL_GALLERY=1
 * is set on purpose. Everywhere else (production on Vercel, the self-hosted
 * origin) the page is a 404 and the proxy treats the path like any other.
 */
export function shellGalleryAllowed(env: Record<string, string | undefined> = process.env): boolean {
  if (env.SHELL_GALLERY === "1") return true
  if (env.VERCEL_ENV === "preview") return true
  if (env.VERCEL_ENV === "production") return false
  return env.NODE_ENV === "development"
}

/**
 * `/in/shell-gallery` (any two-letter country) and its sample pictures
 * (`/shell-gallery/*.jpg`, fetched by the image optimiser): the only paths it serves.
 */
export const SHELL_GALLERY_PATH = /^(\/[a-z]{2}\/shell-gallery\/?|\/shell-gallery\/[a-z0-9-]{1,40}\.jpg)$/
