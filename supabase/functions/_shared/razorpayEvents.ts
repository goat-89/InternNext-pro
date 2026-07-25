// Pure Razorpay webhook helpers, extracted so the branching, idempotency, and
// payload parsing can be unit tested without the Deno runtime.

export type WebhookAction =
  | 'capture'
  | 'fail'
  | 'refund'
  | 'ignore'

// Maps a Razorpay event type to the action the webhook should take.
export function classifyWebhookEvent(
  eventType: string
): WebhookAction {
  switch (eventType) {
    case 'payment.captured':
      return 'capture'
    case 'payment.failed':
      return 'fail'
    case 'refund.processed':
      return 'refund'
    default:
      return 'ignore'
  }
}

// Pulls the order and payment identifiers out of a webhook payload, handling
// both payment and refund entity shapes.
export function extractPaymentRefs(
  payload: any
): {
  razorpayOrderId: string
  razorpayPaymentId: string
} {
  const payment = payload?.payload?.payment?.entity
  const refund = payload?.payload?.refund?.entity

  return {
    razorpayOrderId: String(
      payment?.order_id || ''
    ),
    razorpayPaymentId: String(
      payment?.id || refund?.payment_id || ''
    ),
  }
}

// A unique-violation on insert means the event was already recorded, so the
// webhook is a duplicate and must be treated idempotently.
export function isDuplicateEventError(
  error: any
): boolean {
  return error?.code === '23505'
}
