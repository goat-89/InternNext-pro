import { supabase } from './supabase'
import {
  canBulkMoveTo,
  clampRating,
  normalizeTags,
} from './atsRules'

// Loads private reviews for a set of applications, keyed by application id.
// Row-level security ensures only the owning employer (or an admin) receives
// rows, so students can never read review data.
export async function getApplicationReviews(
  applicationIds
) {
  const ids = [
    ...new Set(
      (applicationIds || [])
        .map((id) =>
          id === null || id === undefined
            ? ''
            : String(id)
        )
        .filter(Boolean)
    ),
  ]

  if (ids.length === 0) {
    return {}
  }

  const { data, error } = await supabase
    .from('application_reviews')
    .select(
      'application_id, rating, tags, internal_note, updated_at'
    )
    .in('application_id', ids)

  if (error) {
    throw error
  }

  return (data ?? []).reduce((map, row) => {
    map[String(row.application_id)] = {
      rating: clampRating(row.rating),
      tags: Array.isArray(row.tags)
        ? row.tags
        : [],
      internalNote: row.internal_note || '',
      updatedAt: row.updated_at || null,
    }
    return map
  }, {})
}

// Saves the private review for one application.
export async function setApplicationReview(
  applicationId,
  { rating = 0, tags = [], internalNote = '' } = {}
) {
  if (!applicationId) {
    throw new Error('Application ID is required.')
  }

  const { data, error } = await supabase.rpc(
    'set_application_review',
    {
      p_application_id: applicationId,
      p_rating: clampRating(rating),
      p_tags: normalizeTags(tags),
      p_internal_note:
        typeof internalNote === 'string'
          ? internalNote
          : '',
    }
  )

  if (error) {
    throw error
  }

  return data
}

// Moves several owned applications to a new stage. Returns the number of
// applications that actually changed.
export async function bulkUpdateApplicationStatus(
  applicationIds,
  status
) {
  const ids = [
    ...new Set(
      (applicationIds || [])
        .map((id) =>
          id === null || id === undefined
            ? ''
            : String(id)
        )
        .filter(Boolean)
    ),
  ]

  if (ids.length === 0) {
    throw new Error(
      'Select at least one candidate.'
    )
  }

  if (!canBulkMoveTo(status)) {
    throw new Error('Invalid application status.')
  }

  const { data, error } = await supabase.rpc(
    'bulk_update_application_status',
    {
      p_application_ids: ids,
      p_status: status,
    }
  )

  if (error) {
    throw error
  }

  return Number(data ?? 0)
}

// Returns the status-change audit trail for one application, newest first.
export async function getApplicationEvents(
  applicationId
) {
  if (!applicationId) {
    throw new Error('Application ID is required.')
  }

  const { data, error } = await supabase
    .from('application_events')
    .select(
      'id, event_type, from_status, to_status, actor_id, created_at'
    )
    .eq('application_id', applicationId)
    .order('created_at', { ascending: false })

  if (error) {
    throw error
  }

  return data ?? []
}

// Reads an applicant's extended career profile through the security-definer
// RPC, which enforces the application relationship and the student's chosen
// visibility. Returns null when nothing is shared.
export async function getApplicantCareerProfile(
  studentId
) {
  if (!studentId) {
    throw new Error('Student ID is required.')
  }

  const { data, error } = await supabase.rpc(
    'get_applicant_career_profile',
    {
      p_student_id: studentId,
    }
  )

  if (error) {
    throw error
  }

  if (!data || data.shared === false) {
    return {
      shared: false,
      visibility: data?.visibility || 'private',
    }
  }

  return {
    shared: true,
    visibility: data.visibility || 'employers',
    projects: Array.isArray(data.projects)
      ? data.projects
      : [],
    experience: Array.isArray(data.experience)
      ? data.experience
      : [],
    certifications: Array.isArray(
      data.certifications
    )
      ? data.certifications
      : [],
    achievements: Array.isArray(data.achievements)
      ? data.achievements
      : [],
    languages: Array.isArray(data.languages)
      ? data.languages
      : [],
    careerInterests: Array.isArray(
      data.career_interests
    )
      ? data.career_interests
      : [],
  }
}
