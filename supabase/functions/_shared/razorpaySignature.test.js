import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  hmacSha256Hex,
  safeEqual,
  verifyCheckoutSignature,
  verifyWebhookSignature,
} from './razorpaySignature.ts'

describe('Razorpay signature helpers', () => {
  it('creates deterministic SHA-256 HMAC signatures', async () => {
    await expect(
      hmacSha256Hex('order|payment', 'secret')
    ).resolves.toBe(
      'ed638ae92b8fbd97bb56fa52599abb0155e4094f4ce9215f1b74db7c062640b4'
    )
  })

  it('compares equal-length signatures without early character exits', () => {
    expect(
      safeEqual('abc123', 'abc123')
    ).toBe(true)
    expect(
      safeEqual('abc123', 'abc124')
    ).toBe(false)
    expect(safeEqual('short', 'longer')).toBe(
      false
    )
  })
})

describe('verifyCheckoutSignature', () => {
  const keySecret = 'key_secret'
  const orderId = 'order_ABC'
  const paymentId = 'pay_XYZ'

  it('accepts a correctly signed order/payment pair', async () => {
    const signature = await hmacSha256Hex(
      `${orderId}|${paymentId}`,
      keySecret
    )

    await expect(
      verifyCheckoutSignature(
        orderId,
        paymentId,
        signature,
        keySecret
      )
    ).resolves.toBe(true)
  })

  it('rejects a tampered payment id', async () => {
    const signature = await hmacSha256Hex(
      `${orderId}|${paymentId}`,
      keySecret
    )

    await expect(
      verifyCheckoutSignature(
        orderId,
        'pay_TAMPERED',
        signature,
        keySecret
      )
    ).resolves.toBe(false)
  })

  it('rejects a signature made with the wrong secret', async () => {
    const signature = await hmacSha256Hex(
      `${orderId}|${paymentId}`,
      'attacker_secret'
    )

    await expect(
      verifyCheckoutSignature(
        orderId,
        paymentId,
        signature,
        keySecret
      )
    ).resolves.toBe(false)
  })

  it('rejects missing inputs', async () => {
    await expect(
      verifyCheckoutSignature(
        '',
        paymentId,
        'sig',
        keySecret
      )
    ).resolves.toBe(false)
    await expect(
      verifyCheckoutSignature(
        orderId,
        paymentId,
        '',
        keySecret
      )
    ).resolves.toBe(false)
    await expect(
      verifyCheckoutSignature(
        orderId,
        paymentId,
        'sig',
        ''
      )
    ).resolves.toBe(false)
  })
})

describe('verifyWebhookSignature', () => {
  const secret = 'webhook_secret'
  const body =
    '{"event":"payment.captured","id":"evt_1"}'

  it('accepts a body signed with the webhook secret', async () => {
    const signature = await hmacSha256Hex(
      body,
      secret
    )

    await expect(
      verifyWebhookSignature(
        body,
        signature,
        secret
      )
    ).resolves.toBe(true)
  })

  it('rejects a tampered body', async () => {
    const signature = await hmacSha256Hex(
      body,
      secret
    )

    await expect(
      verifyWebhookSignature(
        body + ' ',
        signature,
        secret
      )
    ).resolves.toBe(false)
  })

  it('rejects a wrong secret and missing inputs', async () => {
    const signature = await hmacSha256Hex(
      body,
      secret
    )

    await expect(
      verifyWebhookSignature(
        body,
        signature,
        'other_secret'
      )
    ).resolves.toBe(false)
    await expect(
      verifyWebhookSignature(body, '', secret)
    ).resolves.toBe(false)
    await expect(
      verifyWebhookSignature(
        body,
        signature,
        ''
      )
    ).resolves.toBe(false)
  })
})
