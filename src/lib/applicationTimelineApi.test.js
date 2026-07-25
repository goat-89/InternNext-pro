import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

const from = vi.hoisted(() => vi.fn())

vi.mock('./supabase', () => ({
  supabase: { from },
}))

import {
  getApplicationTimeline,
} from './applicationTimelineApi'

function createQuery(result) {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    order: vi.fn(() => Promise.resolve(result)),
  }
  return query
}

describe('getApplicationTimeline', () => {
  beforeEach(() => {
    from.mockReset()
  })

  it('requires an application id', async () => {
    await expect(
      getApplicationTimeline('')
    ).rejects.toThrow(
      'Application ID is required.'
    )
    expect(from).not.toHaveBeenCalled()
  })

  it('fetches events and returns safe timeline entries', async () => {
    const query = createQuery({
      data: [
        {
          id: '1',
          event_type: 'application_submitted',
          to_status: 'applied',
          created_at: '2026-07-01T10:00:00Z',
        },
        {
          id: '2',
          event_type: 'status_change',
          from_status: 'applied',
          to_status: 'rejected',
          created_at: '2026-07-05T10:00:00Z',
        },
      ],
      error: null,
    })
    from.mockReturnValue(query)

    const timeline =
      await getApplicationTimeline('app-1')

    expect(from).toHaveBeenCalledWith(
      'application_events'
    )
    expect(query.eq).toHaveBeenCalledWith(
      'application_id',
      'app-1'
    )
    expect(query.order).toHaveBeenCalledWith(
      'created_at',
      { ascending: true }
    )

    expect(timeline).toHaveLength(2)
    expect(timeline[0].title).toBe(
      'Application submitted'
    )
    // Student-safe wording for a rejection.
    expect(timeline[1].title).toBe('Not selected')
  })

  it('propagates query errors', async () => {
    const query = createQuery({
      data: null,
      error: new Error('denied'),
    })
    from.mockReturnValue(query)

    await expect(
      getApplicationTimeline('app-1')
    ).rejects.toThrow('denied')
  })
})
