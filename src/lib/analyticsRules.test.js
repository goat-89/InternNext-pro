import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  canTrack,
  isTrackableEvent,
  normalizeConsent,
  sanitizeEventProps,
} from './analyticsRules'

describe('event catalog', () => {
  it('only allows catalogued events', () => {
    expect(
      isTrackableEvent('application_submitted')
    ).toBe(true)
    expect(
      isTrackableEvent('password_typed')
    ).toBe(false)
  })
})

describe('sanitizeEventProps', () => {
  it('drops sensitive keys entirely', () => {
    const result = sanitizeEventProps({
      password: 'hunter2',
      otp: '123456',
      email: 'a@b.com',
      phone: '99999',
      resume_path: 'x/y.pdf',
      full_name: 'Asha Rao',
      search_query: 'react intern',
      // safe keys:
      plan_key: 'pro',
      results: 12,
      has_filters: true,
    })

    expect(result).toEqual({
      plan_key: 'pro',
      results: 12,
      has_filters: true,
    })
    // Explicitly ensure secrets never survive.
    expect(result.password).toBeUndefined()
    expect(result.otp).toBeUndefined()
    expect(result.email).toBeUndefined()
  })

  it('keeps only primitive values and caps strings', () => {
    const result = sanitizeEventProps({
      nested: { a: 1 },
      list: [1, 2, 3],
      fn: () => {},
      nothing: null,
      long: 'x'.repeat(500),
      ok: 'short',
    })

    expect(result.nested).toBeUndefined()
    expect(result.list).toBeUndefined()
    expect(result.fn).toBeUndefined()
    expect(result.nothing).toBeUndefined()
    expect(result.long).toHaveLength(120)
    expect(result.ok).toBe('short')
  })

  it('caps the number of keys', () => {
    const big = {}
    for (let i = 0; i < 50; i += 1) {
      big[`k${i}`] = i
    }
    expect(
      Object.keys(sanitizeEventProps(big))
    ).toHaveLength(20)
  })

  it('handles non-object input', () => {
    expect(sanitizeEventProps(null)).toEqual({})
    expect(
      sanitizeEventProps('nope')
    ).toEqual({})
  })
})

describe('consent', () => {
  it('normalizes and gates tracking on granted consent', () => {
    expect(normalizeConsent('granted')).toBe(
      'granted'
    )
    expect(normalizeConsent('bogus')).toBe(
      'unset'
    )
    expect(canTrack('granted')).toBe(true)
    expect(canTrack('denied')).toBe(false)
    expect(canTrack('unset')).toBe(false)
  })
})
