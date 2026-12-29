import "server-only"

import { headers as nextHeaders } from "next/headers"

import { getRequestBackendUrl, getRequestPublishableKey } from "@lib/util/get-request-pubkey"
import { requestHost } from "@lib/util/request-host"
import { isInAppBrowser, readProviders, type SocialProvider } from "@lib/util/social-sign-in"

/** The sign-in buttons this store can offer now. None when in doubt: the emailed code always works. */
export const listSocialProviders = async (): Promise<SocialProvider[]> => {
  try {
    const [h, pk, backend] = await Promise.all([nextHeaders(), getRequestPublishableKey(), getRequestBackendUrl()])
    if (!pk) return []
    const res = await fetch(
      `${backend}/store/custom/auth/social?host=${encodeURIComponent(requestHost(h))}`,
      { headers: { "x-publishable-api-key": pk }, next: { revalidate: 60 }, signal: AbortSignal.timeout(3000) }
    )
    if (!res.ok) return []
    const offered = readProviders(await res.json())
    return isInAppBrowser(h.get("user-agent")) ? offered.filter((p) => p !== "google") : offered
  } catch {
    return []
  }
}
