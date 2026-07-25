// Application lifecycle rules shared by the student timeline and any surface
// that needs to describe or validate status transitions.
//
// The timeline is built from append-only application_events. This module only
// presents safe, student-facing information: it never surfaces employer
// internal notes, ratings, or tags.

const PIPELINE_STATUSES = [
  'applied',
  'under_review',
  'shortlisted',
  'interview_scheduled',
  'selected',
  'rejected',
]

// Student-facing presentation for each status a timeline entry can land on.
// Labels are chosen to read well to the applicant (e.g. "Not selected"
// rather than a blunt "rejected").
const STATUS_PRESENTATION = {
  applied: {
    title: 'Application received',
    tone: 'brand',
  },
  under_review: {
    title: 'Under review',
    tone: 'blue',
  },
  shortlisted: {
    title: 'Shortlisted',
    tone: 'violet',
  },
  interview_scheduled: {
    title: 'Interview scheduled',
    tone: 'amber',
  },
  selected: {
    title: 'Selected',
    tone: 'emerald',
  },
  rejected: {
    title: 'Not selected',
    tone: 'rose',
  },
  withdrawn: {
    title: 'Withdrawn',
    tone: 'slate',
  },
}

export function getStatusPresentation(status) {
  return (
    STATUS_PRESENTATION[status] || {
      title: 'Status updated',
      tone: 'slate',
    }
  )
}

export function isTerminalStatus(status) {
  return (
    status === 'selected' ||
    status === 'rejected' ||
    status === 'withdrawn'
  )
}

// Whether a status transition is permitted. Admins may make any change (for
// documented interventions). A withdrawn application is student-terminal and
// cannot be moved back by anyone except an admin, protecting the recorded
// history from casual overwrites.
export function isAllowedTransition(
  from,
  to,
  { isAdmin = false } = {}
) {
  if (isAdmin) {
    return true
  }

  if (from === to) {
    return true
  }

  if (from === 'withdrawn') {
    return false
  }

  if (to === 'withdrawn') {
    return (
      from === 'applied' ||
      from === 'under_review' ||
      from === 'shortlisted'
    )
  }

  return (
    PIPELINE_STATUSES.includes(from) &&
    PIPELINE_STATUSES.includes(to)
  )
}

function toTime(value) {
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? 0 : time
}

// Turns raw application_events rows into ordered, student-safe timeline
// entries (oldest first). Only status and submission events are rendered; any
// other event type is ignored so nothing internal can leak.
export function buildTimeline(events) {
  const rows = Array.isArray(events) ? events : []

  return rows
    .filter(
      (event) =>
        event &&
        (event.event_type ===
          'application_submitted' ||
          event.event_type === 'status_change')
    )
    .map((event) => {
      if (
        event.event_type ===
        'application_submitted'
      ) {
        return {
          id: event.id,
          title: 'Application submitted',
          tone: 'brand',
          at: event.created_at,
        }
      }

      const presentation = getStatusPresentation(
        event.to_status
      )

      return {
        id: event.id,
        title: presentation.title,
        tone: presentation.tone,
        at: event.created_at,
      }
    })
    .sort((a, b) => toTime(a.at) - toTime(b.at))
}
