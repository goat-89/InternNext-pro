import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  buildTimeline,
  getStatusPresentation,
  isAllowedTransition,
  isTerminalStatus,
} from './applicationStatusRules'

describe('status presentation', () => {
  it('uses student-friendly labels', () => {
    expect(
      getStatusPresentation('rejected').title
    ).toBe('Not selected')
    expect(
      getStatusPresentation('selected').title
    ).toBe('Selected')
    expect(
      getStatusPresentation('mystery').title
    ).toBe('Status updated')
  })

  it('marks terminal states', () => {
    expect(isTerminalStatus('withdrawn')).toBe(true)
    expect(isTerminalStatus('selected')).toBe(true)
    expect(isTerminalStatus('applied')).toBe(false)
  })
})

describe('isAllowedTransition', () => {
  it('lets admins do anything', () => {
    expect(
      isAllowedTransition('withdrawn', 'applied', {
        isAdmin: true,
      })
    ).toBe(true)
  })

  it('blocks non-admins from leaving withdrawn', () => {
    expect(
      isAllowedTransition('withdrawn', 'applied')
    ).toBe(false)
    expect(
      isAllowedTransition(
        'withdrawn',
        'withdrawn'
      )
    ).toBe(true)
  })

  it('only allows withdraw from early stages', () => {
    expect(
      isAllowedTransition('applied', 'withdrawn')
    ).toBe(true)
    expect(
      isAllowedTransition('selected', 'withdrawn')
    ).toBe(false)
  })

  it('allows movement between pipeline stages', () => {
    expect(
      isAllowedTransition('applied', 'shortlisted')
    ).toBe(true)
    expect(
      isAllowedTransition(
        'rejected',
        'shortlisted'
      )
    ).toBe(true)
  })
})

describe('buildTimeline', () => {
  it('orders entries oldest first and maps labels', () => {
    const entries = buildTimeline([
      {
        id: '2',
        event_type: 'status_change',
        from_status: 'applied',
        to_status: 'shortlisted',
        created_at: '2026-07-10T10:00:00Z',
      },
      {
        id: '1',
        event_type: 'application_submitted',
        to_status: 'applied',
        created_at: '2026-07-01T10:00:00Z',
      },
    ])

    expect(entries.map((e) => e.id)).toEqual([
      '1',
      '2',
    ])
    expect(entries[0].title).toBe(
      'Application submitted'
    )
    expect(entries[1].title).toBe('Shortlisted')
  })

  it('ignores non-timeline event types', () => {
    const entries = buildTimeline([
      {
        id: 'x',
        event_type: 'review_updated',
        created_at: '2026-07-05T10:00:00Z',
      },
      {
        id: 'y',
        event_type: 'status_change',
        to_status: 'selected',
        created_at: '2026-07-06T10:00:00Z',
      },
    ])

    expect(entries).toHaveLength(1)
    expect(entries[0].title).toBe('Selected')
  })

  it('handles empty or invalid input', () => {
    expect(buildTimeline(null)).toEqual([])
    expect(buildTimeline(undefined)).toEqual([])
  })
})
