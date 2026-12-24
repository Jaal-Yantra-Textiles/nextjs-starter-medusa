import { NextRequest, NextResponse } from "next/server"
import { sdk } from "@lib/config"
import { requestOrigin } from "@lib/util/request-host"
import { tenantForRequest } from "@lib/util/publishable-key-for-request"
import { TENANT_BACKEND_HEADER } from "@lib/util/store-backend"

import { cookies as nextCookies } from "next/headers"


function failedRedirect(
  countryCode: string,
  error: string,
  cartId: string | null,
  origin: string
) {
  const params = new URLSearchParams()
  params.set("error", error)
  if (cartId) params.set("cart_id", cartId)
  return NextResponse.redirect(
    new URL(
      `/${countryCode}/checkout/payment-failed?${params.toString()}`,
      origin
    )
  )
}

export async function POST(request: NextRequest) {
  // Redirect to the buyer's domain, not the upstream we were proxied to (#2636).
  const origin = requestOrigin(request.headers, request.url)
  const formData = await request.formData()
  const cartId = request.nextUrl.searchParams.get("cart_id")

  const status = formData.get("status")?.toString() || ""
  const txnid = formData.get("txnid")?.toString() || ""
  const mihpayid = formData.get("mihpayid")?.toString() || ""
  const hash = formData.get("hash")?.toString() || ""
  const amount = formData.get("amount")?.toString() || ""

  const cookies = await nextCookies()
  const countryCode = cookies.get("_medusa_country_code")?.value || "in"

  if (!cartId) {
    return failedRedirect(countryCode, "Missing cart reference", null, origin)
  }

  if (status !== "success") {
    return failedRedirect(countryCode, "Payment was not successful", cartId, origin)
  }

  // Key and backend of THIS store: a store on its own backend (#343) must
  // complete its payment there, not on JYT.
  const tenant = await tenantForRequest(request)
  const pubkey = tenant.publishableKey
  if (!pubkey) {
    console.error(`[PayU Success] no publishable key for this host; cart_id=${cartId} txnid=${txnid}`)
  }
  const pubkeyHeader: Record<string, string> = {
    ...(pubkey ? { "x-publishable-api-key": pubkey } : {}),
    [TENANT_BACKEND_HEADER]: tenant.backendUrl,
  }

  try {
    const result = await sdk.client.fetch<{
      type: string
      order_id?: string
      error?: string
    }>("/store/payu/complete", {
      method: "POST",
      // The middleware skips /api and the lax key cookie is not sent on
      // PayU's cross-site POST, so the key is resolved here (order #182).
      headers: pubkeyHeader,
      body: {
        cart_id: cartId,
        payu_status: status,
        mihpayid,
        txnid,
        hash,
        amount,
      },
    })

    if (result.type === "order" && result.order_id) {
      cookies.set("_medusa_cart_id", "", { maxAge: -1 })
      return NextResponse.redirect(
        new URL(`/${countryCode}/order/${result.order_id}/confirmed`, origin)
      )
    }

    return failedRedirect(
      countryCode,
      result.error || "Payment could not be authorized",
      cartId,
      origin
    )
  } catch (error: any) {
    console.error("[PayU Success] Error:", error?.message || error)
    return failedRedirect(
      countryCode,
      "Something went wrong completing your order",
      cartId,
      origin
    )
  }
}
