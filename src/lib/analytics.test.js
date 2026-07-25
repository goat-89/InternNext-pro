import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

const rpc = vi.hoisted(() => vi.fn())

vi.mock('./supabase', () => ({
  supabase: { rpc },
}))

import {
  getAnalyticsConsent,
  setAnalyticsConsent,
  trackEvent,
} from './analytics'

function makeStorage() {
  const map = new Map()
  return {
    getItem: (k) =>
      map.has(k) ? map.get(k) : null,
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  }
}

describe('analytics client', () => {
  beforeEach(() => {
    rpc.mockReset()
    rpc.mockResolvedValue({
      data: null,
      error: null,
    })
    vi.stubGlobal('localStorage', makeStorage())
    vi.stubGlobal('crypto', {
      randomUUID: () => 'session-123',
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('does not track without consent', async () => {
    await trackEvent('application_submitted', {
      category: 'Engineering',
    })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('does not track uncatalogued events even with consent', async () => {
    setAnalyticsConsent('granted')
    await trackEvent('password_entered', {
      password: 'x',
    })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('tracks catalogued events with sanitized props when consented', async () => {
    setAnalyticsConsent('granted')

    await trackEvent(
      'application_submitted',
      {
        category: 'Engineering',
        email: 'leak@example.com',
        results: 3,
      },
      { role: 'student' }
    )

    expect(rpc).toHaveBeenCalledTimes(1)
    const [fnName, args] = rpc.mock.calls[0]
    expect(fnName).toBe('record_analytics_event')
    expect(args.p_event_name).toBe(
      'application_submitted'
    )
    expect(args.p_role).toBe('student')
    expect(args.p_properties).toEqual({
      category: 'Engineering',
      results: 3,
    })
    // Sensitive field never forwarded.
    expect(
      args.p_properties.email
    ).toBeUndefined()
    expect(args.p_session_id).toBe('session-123')
  })

  it('persists and reads consent', () => {
    expect(getAnalyticsConsent()).toBe('unset')
    setAnalyticsConsent('denied')
    expect(getAnalyticsConsent()).toBe('denied')
  })

  it('never throws when the RPC fails', async () => {
    setAnalyticsConsent('granted')
    rpc.mockRejectedValue(new Error('network'))
    await expect(
      trackEvent('internship_search', {
        results: 1,
      })
    ).resolves.toBeUndefined()
  })
})
