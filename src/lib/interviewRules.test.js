import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  buildInterviewIcs,
  formatInterviewInZone,
  getIcsFileName,
  getReminderTimes,
  isScorecardRecommendation,
  isValidFutureSlot,
  isValidTimeZone,
} from './interviewRules'

const INSTANT = '2026-08-01T12:00:00.000Z'

describe('timezone helpers', () => {
  it('validates IANA time zones', () => {
    expect(isValidTimeZone('Asia/Kolkata')).toBe(
      true
    )
    expect(isValidTimeZone('Mars/Base')).toBe(
      false
    )
    expect(isValidTimeZone('')).toBe(false)
  })

  it('formats the same instant differently per zone', () => {
    const kolkata = formatInterviewInZone(
      INSTANT,
      'Asia/Kolkata'
    )
    const newYork = formatInterviewInZone(
      INSTANT,
      'America/New_York'
    )

    // 12:00 UTC -> 17:30 IST, 08:00 EDT.
    expect(kolkata.time).toContain('5:30')
    expect(kolkata.time).toMatch(/PM/i)
    expect(newYork.time).toContain('8:00')
    expect(newYork.time).toMatch(/AM/i)
    expect(kolkata.valid).toBe(true)
    expect(kolkata.zoneLabel).toBeTruthy()
  })

  it('falls back to UTC for an invalid zone', () => {
    const result = formatInterviewInZone(
      INSTANT,
      'Not/AZone'
    )
    expect(result.timeZone).toBe('UTC')
    expect(result.time).toContain('12:00')
  })

  it('returns invalid for a bad date', () => {
    expect(
      formatInterviewInZone(
        'not-a-date',
        'UTC'
      ).valid
    ).toBe(false)
  })
})

describe('slot and reminder helpers', () => {
  it('accepts future slots and rejects past ones', () => {
    const now = new Date(
      '2026-07-01T00:00:00.000Z'
    )
    expect(
      isValidFutureSlot(INSTANT, now)
    ).toBe(true)
    expect(
      isValidFutureSlot(
        '2026-06-01T00:00:00.000Z',
        now
      )
    ).toBe(false)
    expect(
      isValidFutureSlot('bad', now)
    ).toBe(false)
  })

  it('computes reminder timestamps before the interview', () => {
    const reminders = getReminderTimes(INSTANT, [
      1440,
      60,
    ])
    expect(reminders).toEqual([
      '2026-07-31T12:00:00.000Z',
      '2026-08-01T11:00:00.000Z',
    ])
    expect(getReminderTimes('bad')).toEqual([])
  })
})

describe('buildInterviewIcs', () => {
  it('produces a valid VEVENT with UTC times', () => {
    const ics = buildInterviewIcs({
      uid: 'app-1@internnext',
      title: 'Frontend Interview',
      description: 'Bring your portfolio',
      startUtc: INSTANT,
      durationMinutes: 45,
      url: 'https://meet.example/abc',
    })

    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('BEGIN:VEVENT')
    expect(ics).toContain(
      'UID:app-1@internnext'
    )
    expect(ics).toContain(
      'DTSTART:20260801T120000Z'
    )
    // 45 minutes later.
    expect(ics).toContain(
      'DTEND:20260801T124500Z'
    )
    expect(ics).toContain(
      'SUMMARY:Frontend Interview'
    )
    expect(ics).toContain('END:VCALENDAR')
    // CRLF line endings per RFC 5545.
    expect(ics).toContain('\r\n')
  })

  it('escapes special characters in text fields', () => {
    const ics = buildInterviewIcs({
      title: 'Interview; with, commas',
      startUtc: INSTANT,
    })
    expect(ics).toContain(
      'SUMMARY:Interview\\; with\\, commas'
    )
  })

  it('throws on an invalid start time', () => {
    expect(() =>
      buildInterviewIcs({ startUtc: 'nope' })
    ).toThrow(
      'A valid interview start time is required.'
    )
  })

  it('builds a safe filename', () => {
    expect(
      getIcsFileName('Frontend Interview!')
    ).toBe('frontend-interview.ics')
    expect(getIcsFileName('')).toBe(
      'interview.ics'
    )
  })
})

describe('scorecard recommendations', () => {
  it('validates recommendation values', () => {
    expect(
      isScorecardRecommendation('strong_yes')
    ).toBe(true)
    expect(
      isScorecardRecommendation('perhaps')
    ).toBe(false)
  })
})
