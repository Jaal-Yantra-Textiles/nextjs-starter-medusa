import { NextRequest, NextResponse } from "next/server"
import { sdk } from "@lib/config"
import { requestOrigin } from "@lib/util/request-host"
import { tenantForRequest } from "@lib/util/publishable-key-for-request"
import { TENANT_BACKEND_HEADER } from "@lib/util/store-backend"

import { cookies as nextCookies } from "next/headers"


export async function POST(request: NextRequest) {
  const formData = await request.formData()
  const cartId = request.nextUrl.searchParams.get("cart_id")
  const errorMsg = formData.get("error_Message")?.toString() || "Payment failed"
  const txnid = formData.get("txnid")?.toString() || ""

  console.error(
    `[PayU Failure] cart_id=${cartId} txnid=${txnid} error=${errorMsg}`
  )

  // Key and backend of THIS store: a store on its own backend (#343) must
  // complete its payment there, not on JYT.
  const tenant = await tenantForRequest(request)
  const pubkey = tenant.publishableKey
  const pubkeyHeader: Record<string, string> = {
    ...(pubkey ? { "x-publishable-api-key": pubkey } : {}),
    [TENANT_BACKEND_HEADER]: tenant.backendUrl,
  }

  if (cartId) {
    try {
      await sdk.client.fetch("/store/payu/complete", {
        method: "POST",
        headers: pubkeyHeader,
        body: {
          cart_id: cartId,
          payu_status: "failure",
          txnid,
          mihpayid: "",
          hash: "",
          amount: "",
        },
      })
    } catch (e: any) {
      console.error("[PayU Failure] Backend call failed:", e.message)
    }
  }

  const countryCode =
    (await nextCookies()).get("_medusa_country_code")?.value || "in"

  const params = new URLSearchParams()
  params.set("error", errorMsg)
  if (cartId) params.set("cart_id", cartId)

  return NextResponse.redirect(
    new URL(
      `/${countryCode}/checkout/payment-failed?${params.toString()}`,
      // The buyer's domain, not the upstream we were proxied to (#2636).
      requestOrigin(request.headers, request.url)
    )
  )
}
