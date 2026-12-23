import { HttpTypes } from "@medusajs/types"

import { isCashOrder } from "@lib/util/order-payment"

/**
 * Where an order is, in the buyer's words: the steps an order goes through,
 * read from its payment and delivery status.
 */

type Task = {
  label: string
  done: boolean
  timestamp?: string | Date | null
}

export function getOrderTimeline(order: HttpTypes.StoreOrder): Task[] {
  const tasks: Task[] = []
  const status = order.status
  const paymentStatus = (order as any).payment_status
  const fulfillmentStatus = (order as any).fulfillment_status
  const fulfillments: any[] = (order as any).fulfillments || []

  // Find the most advanced fulfillment
  const latestFulfillment = fulfillments[0]

  // 1. Order placed
  tasks.push({
    label: "Order placed",
    done: true,
    timestamp: order.created_at,
  })

  // Cancelled shortcut
  if (status === "canceled") {
    tasks.push({ label: "Order cancelled", done: true })
    return tasks
  }

  // 2. Payment
  // A cash order is authorized at checkout but nobody has paid yet, so for
  // it only a capture counts as paid.
  const cash = isCashOrder(order as any)
  const paymentDone =
    paymentStatus === "captured" ||
    paymentStatus === "partially_captured" ||
    (!cash && paymentStatus === "authorized")

  tasks.push({
    label: paymentDone
      ? "Payment confirmed"
      : cash
        ? "Pay in cash at collection"
        : "Awaiting payment",
    done: paymentDone,
    timestamp: paymentDone
      ? order.payment_collections?.[0]?.created_at
      : null,
  })

  // 3. Processing / Fulfillment
  const isFulfilling =
    fulfillmentStatus === "partially_fulfilled" ||
    fulfillmentStatus === "fulfilled" ||
    fulfillmentStatus === "partially_shipped" ||
    fulfillmentStatus === "shipped" ||
    fulfillmentStatus === "partially_delivered" ||
    fulfillmentStatus === "delivered"

  tasks.push({
    label: isFulfilling ? "Order processed" : "Processing order",
    done: isFulfilling,
  })

  // 4. Packed
  const isPacked = !!latestFulfillment?.packed_at
  const isShipped =
    fulfillmentStatus === "shipped" ||
    fulfillmentStatus === "partially_shipped" ||
    fulfillmentStatus === "delivered" ||
    fulfillmentStatus === "partially_delivered" ||
    !!latestFulfillment?.shipped_at

  tasks.push({
    label: isPacked ? "Packed" : "Packing order",
    done: isPacked || isShipped,
    timestamp: latestFulfillment?.packed_at,
  })

  // 5. Shipped
  tasks.push({
    label: isShipped ? "Shipped" : "Awaiting shipment",
    done: isShipped,
    timestamp: latestFulfillment?.shipped_at,
  })

  // 6. Delivered
  const isDelivered =
    fulfillmentStatus === "delivered" ||
    !!latestFulfillment?.delivered_at

  tasks.push({
    label: isDelivered ? "Delivered" : "Out for delivery",
    done: isDelivered,
    timestamp: latestFulfillment?.delivered_at,
  })

  return tasks
}


export type JourneyStep = { label: string; done: boolean }

export type OrderJourney = {
  steps: JourneyStep[]
  /** One sentence: what is happening now. */
  headline: string
  /** Nothing more will happen: delivered or cancelled. */
  finished: boolean
  cancelled: boolean
}

const STAGE_NAMES = ["Placed", "Paid", "Made ready", "Packed", "On its way", "With you"]

const NOW: Record<number, string> = {
  1: "We are waiting for your payment.",
  2: "We are getting your order ready.",
  3: "We are packing your order.",
  4: "Your order is packed and waiting for the courier.",
  5: "Your order is on its way to you.",
}

export function orderJourney(order: HttpTypes.StoreOrder): OrderJourney {
  const tasks = getOrderTimeline(order)
  if (order.status === "canceled") {
    return {
      steps: [
        { label: "Placed", done: true },
        { label: "Cancelled", done: true },
      ],
      headline: "This order was cancelled.",
      finished: true,
      cancelled: true,
    }
  }
  const steps = tasks.map((t, i) => ({ label: STAGE_NAMES[i] ?? t.label, done: t.done }))
  const firstOpen = steps.findIndex((s) => !s.done)
  if (firstOpen === -1) {
    return { steps, headline: "Delivered. We hope you love it.", finished: true, cancelled: false }
  }
  // A cash order says so in the timeline's own words.
  const cashLine = firstOpen === 1 && /cash/i.test(tasks[1]?.label ?? "") ? "You pay in cash when you collect it." : null
  return {
    steps,
    headline: cashLine ?? NOW[firstOpen] ?? "We are working on your order.",
    finished: false,
    cancelled: false,
  }
}

/**
 * The order to put first: the newest one still on its way; if every order is
 * finished, the newest of all. Orders arrive newest first.
 */
export function featuredOrder(orders: HttpTypes.StoreOrder[] | null | undefined): HttpTypes.StoreOrder | null {
  const list = orders ?? []
  return list.find((o) => !orderJourney(o).finished) ?? list[0] ?? null
}

/** What the profile still lacks, as things the buyer can do. Empty when complete. */
export function profileGaps(customer: HttpTypes.StoreCustomer | null): string[] {
  if (!customer) return []
  const gaps: string[] = []
  if (!customer.first_name || !customer.last_name) gaps.push("your name")
  if (!customer.phone) gaps.push("a phone number")
  if (!customer.addresses?.some((a) => a.is_default_billing)) gaps.push("a billing address")
  return gaps
}

export const joinWords = (words: string[]): string =>
  words.length <= 1 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`

export const countOf = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`
