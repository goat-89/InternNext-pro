import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  classifyWebhookEvent,
  extractPaymentRefs,
  isDuplicateEventError,
} from './razorpayEvents.ts'

describe('classifyWebhookEvent', () => {
  it('maps known Razorpay events to actions', () => {
    expect(
      classifyWebhookEvent('payment.captured')
    ).toBe('capture')
    expect(
      classifyWebhookEvent('payment.failed')
    ).toBe('fail')
    expect(
      classifyWebhookEvent('refund.processed')
    ).toBe('refund')
  })

  it('ignores unknown or empty events', () => {
    expect(
      classifyWebhookEvent('order.paid')
    ).toBe('ignore')
    expect(classifyWebhookEvent('')).toBe(
      'ignore'
    )
  })
})

describe('extractPaymentRefs', () => {
  it('reads order and payment ids from a payment payload', () => {
    expect(
      extractPaymentRefs({
        payload: {
          payment: {
            entity: {
              id: 'pay_1',
              order_id: 'order_1',
            },
          },
        },
      })
    ).toEqual({
      razorpayOrderId: 'order_1',
      razorpayPaymentId: 'pay_1',
    })
  })

  it('falls back to the refund payment id', () => {
    expect(
      extractPaymentRefs({
        payload: {
          refund: {
            entity: { payment_id: 'pay_9' },
          },
        },
      })
    ).toEqual({
      razorpayOrderId: '',
      razorpayPaymentId: 'pay_9',
    })
  })

  it('returns empty strings for a malformed payload', () => {
    expect(extractPaymentRefs(null)).toEqual({
      razorpayOrderId: '',
      razorpayPaymentId: '',
    })
    expect(extractPaymentRefs({})).toEqual({
      razorpayOrderId: '',
      razorpayPaymentId: '',
    })
  })
})

describe('isDuplicateEventError', () => {
  it('detects the unique-violation code for idempotency', () => {
    expect(
      isDuplicateEventError({ code: '23505' })
    ).toBe(true)
  })

  it('is false for other or missing errors', () => {
    expect(
      isDuplicateEventError({ code: '23503' })
    ).toBe(false)
    expect(isDuplicateEventError(null)).toBe(
      false
    )
  })
})
