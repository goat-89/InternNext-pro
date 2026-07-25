// Pure interview scheduling helpers: timezone-aware formatting, slot
// validation, reminder computation, and RFC 5545 calendar (.ics) generation.
//
// Calendar export is done entirely client-side as a downloadable .ics file, so
// no external calendar provider secret is ever handled in the frontend. This is
// the safe "prepare for Google/Outlook integration" path.

export const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Australia/Sydney',
  'UTC',
]

export const INTERVIEW_DURATIONS = [
  15, 30, 45, 60, 90,
]

export function getBrowserTimeZone() {
  try {
    return (
      Intl.DateTimeFormat().resolvedOptions()
        .timeZone || 'UTC'
    )
  } catch {
    return 'UTC'
  }
}

export function isValidTimeZone(timeZone) {
  if (!timeZone) {
    return false
  }

  try {
    // Throws a RangeError for an unknown time zone.
    Intl.DateTimeFormat('en-US', { timeZone })
    return true
  } catch {
    return false
  }
}

// Formats a UTC instant in a target IANA time zone. Returns display strings
// plus a short zone label (e.g. "GMT+5:30").
export function formatInterviewInZone(
  isoUtc,
  timeZone
) {
  const date = new Date(isoUtc)

  if (Number.isNaN(date.getTime())) {
    return {
      date: '',
      time: '',
      zoneLabel: '',
      timeZone: 'UTC',
      valid: false,
    }
  }

  const zone = isValidTimeZone(timeZone)
    ? timeZone
    : 'UTC'

  const dateStr = new Intl.DateTimeFormat(
    'en-US',
    {
      timeZone: zone,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }
  ).format(date)

  const timeStr = new Intl.DateTimeFormat(
    'en-US',
    {
      timeZone: zone,
      hour: 'numeric',
      minute: '2-digit',
    }
  ).format(date)

  const zoneLabel =
    new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      timeZoneName: 'short',
    })
      .formatToParts(date)
      .find(
        (part) =>
          part.type === 'timeZoneName'
      )?.value || zone

  return {
    date: dateStr,
    time: timeStr,
    zoneLabel,
    timeZone: zone,
    valid: true,
  }
}

export function isValidFutureSlot(
  isoUtc,
  now = new Date()
) {
  const date = new Date(isoUtc)

  if (Number.isNaN(date.getTime())) {
    return false
  }

  return date.getTime() > now.getTime()
}

// Reminder timestamps at the given lead times (minutes before the interview).
export function getReminderTimes(
  isoUtc,
  leadMinutes = [1440, 60]
) {
  const date = new Date(isoUtc)

  if (Number.isNaN(date.getTime())) {
    return []
  }

  return leadMinutes
    .map((minutes) =>
      new Date(
        date.getTime() - minutes * 60000
      ).toISOString()
    )
}

function icsEscape(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')
}

// YYYYMMDDTHHMMSSZ (UTC) as required by RFC 5545 for DTSTART/DTEND.
function toIcsUtc(date) {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
}

export function buildInterviewIcs({
  uid,
  title,
  description = '',
  location = '',
  startUtc,
  durationMinutes = 30,
  url = '',
} = {}) {
  const start = new Date(startUtc)

  if (Number.isNaN(start.getTime())) {
    throw new Error(
      'A valid interview start time is required.'
    )
  }

  const minutes = Math.max(
    Number(durationMinutes) || 30,
    1
  )

  const end = new Date(
    start.getTime() + minutes * 60000
  )

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//InternNext//Interview//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid || `${Date.now()}@internnext`}`,
    `DTSTAMP:${toIcsUtc(new Date())}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:${icsEscape(title)}`,
    description
      ? `DESCRIPTION:${icsEscape(description)}`
      : null,
    location
      ? `LOCATION:${icsEscape(location)}`
      : null,
    url ? `URL:${icsEscape(url)}` : null,
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean)

  return lines.join('\r\n')
}

export function getIcsFileName(title) {
  const safe =
    String(title || 'interview')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'interview'

  return `${safe}.ics`
}

export const SCORECARD_RECOMMENDATIONS = [
  'strong_yes',
  'yes',
  'maybe',
  'no',
]

export function isScorecardRecommendation(value) {
  return SCORECARD_RECOMMENDATIONS.includes(value)
}
