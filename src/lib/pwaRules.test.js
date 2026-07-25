import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  isCacheableRequest,
  isNavigationRequest,
  isSensitiveUrl,
} from './pwaRules'

describe('isSensitiveUrl', () => {
  it('flags Supabase API, auth, storage, and functions', () => {
    expect(
      isSensitiveUrl(
        'https://x.supabase.co/rest/v1/applications'
      )
    ).toBe(true)
    expect(
      isSensitiveUrl('/auth/v1/token')
    ).toBe(true)
    expect(
      isSensitiveUrl('/storage/v1/object/resume')
    ).toBe(true)
    expect(
      isSensitiveUrl('/functions/v1/pay')
    ).toBe(true)
    expect(
      isSensitiveUrl('/assets/index.js')
    ).toBe(false)
  })
})

describe('isCacheableRequest', () => {
  it('caches only same-origin static GET assets', () => {
    expect(
      isCacheableRequest({
        url: 'https://app.com/assets/index-abc.js',
        method: 'GET',
        sameOrigin: true,
      })
    ).toBe(true)

    expect(
      isCacheableRequest({
        url: 'https://app.com/logo.svg',
        method: 'GET',
        sameOrigin: true,
      })
    ).toBe(true)
  })

  it('never caches non-GET requests', () => {
    expect(
      isCacheableRequest({
        url: 'https://app.com/assets/x.js',
        method: 'POST',
        sameOrigin: true,
      })
    ).toBe(false)
  })

  it('never caches cross-origin requests (Supabase API/CDN)', () => {
    expect(
      isCacheableRequest({
        url: 'https://x.supabase.co/rest/v1/applications',
        method: 'GET',
        sameOrigin: false,
      })
    ).toBe(false)
  })

  it('never caches authenticated requests', () => {
    expect(
      isCacheableRequest({
        url: 'https://app.com/assets/x.js',
        method: 'GET',
        sameOrigin: true,
        hasAuthHeader: true,
      })
    ).toBe(false)
  })

  it('never caches sensitive same-origin paths', () => {
    expect(
      isCacheableRequest({
        url: 'https://app.com/rest/v1/notifications',
        method: 'GET',
        sameOrigin: true,
      })
    ).toBe(false)
    expect(
      isCacheableRequest({
        url: 'https://app.com/storage/v1/resume.pdf',
        method: 'GET',
        sameOrigin: true,
      })
    ).toBe(false)
  })

  it('does not cache dynamic HTML documents (handled by navigation logic)', () => {
    expect(
      isCacheableRequest({
        url: 'https://app.com/student/dashboard',
        method: 'GET',
        sameOrigin: true,
      })
    ).toBe(false)
  })
})

describe('isNavigationRequest', () => {
  it('detects GET navigations only', () => {
    expect(
      isNavigationRequest({
        mode: 'navigate',
        method: 'GET',
      })
    ).toBe(true)
    expect(
      isNavigationRequest({
        mode: 'cors',
        method: 'GET',
      })
    ).toBe(false)
    expect(
      isNavigationRequest({
        mode: 'navigate',
        method: 'POST',
      })
    ).toBe(false)
  })
})
