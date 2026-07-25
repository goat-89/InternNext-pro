import { supabase } from './supabase'
import { getPublicInternships } from './internshipsApi'
import { getStudentProfileSettings } from './studentProfileApi'
import {
  hasPreferenceSignals,
  rankRecommendations,
} from './recommendationRules'

export const RECOMMENDATION_FEEDBACK_VALUES = [
  'hidden',
  'not_relevant',
  'helpful',
]

// Postgres / PostgREST codes returned when the recommendation_feedback table
// has not been created yet. Feedback is an enhancement, so a missing table
// must never break the core recommendation list.
const MISSING_TABLE_CODES = new Set([
  '42P01',
  'PGRST205',
  'PGRST202',
])

function isMissingTableError(error) {
  if (!error) {
    return false
  }

  if (MISSING_TABLE_CODES.has(error.code)) {
    return true
  }

  const message = String(
    error.message || ''
  ).toLowerCase()

  return (
    message.includes('recommendation_feedback') &&
    (message.includes('does not exist') ||
      message.includes('not find') ||
      message.includes('schema cache'))
  )
}

async function getCurrentStudentId() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error) {
    throw error
  }

  if (!user) {
    throw new Error(
      'You must sign in as a student.'
    )
  }

  return user.id
}

async function getAppliedInternshipIds(studentId) {
  const { data, error } = await supabase
    .from('applications')
    .select('internship_id')
    .eq('student_id', studentId)

  if (error) {
    throw error
  }

  return (data ?? []).map((row) =>
    String(row.internship_id)
  )
}

// Returns a map of internship id -> feedback value for the current student.
// Resolves to an empty map if the feedback table is not deployed yet.
export async function getRecommendationFeedbackMap() {
  const studentId = await getCurrentStudentId()

  const { data, error } = await supabase
    .from('recommendation_feedback')
    .select('internship_id, feedback')
    .eq('student_id', studentId)

  if (error) {
    if (isMissingTableError(error)) {
      return {}
    }

    throw error
  }

  return (data ?? []).reduce((map, row) => {
    map[String(row.internship_id)] = row.feedback
    return map
  }, {})
}

export async function getHiddenRecommendationIds() {
  const feedbackMap =
    await getRecommendationFeedbackMap()

  return Object.keys(feedbackMap).filter(
    (internshipId) =>
      feedbackMap[internshipId] === 'hidden'
  )
}

// Loads and ranks recommendations for the signed-in student.
export async function getStudentRecommendations({
  limit = null,
  poolLimit = 150,
} = {}) {
  const profile = await getStudentProfileSettings()

  const [
    internships,
    appliedIds,
    feedbackMap,
  ] = await Promise.all([
    getPublicInternships({ limit: poolLimit }),
    getAppliedInternshipIds(profile.id),
    getRecommendationFeedbackMap(),
  ])

  const hiddenIds = Object.keys(feedbackMap).filter(
    (internshipId) =>
      feedbackMap[internshipId] === 'hidden'
  )

  const recommendations = rankRecommendations(
    internships,
    profile,
    {
      excludeIds: appliedIds,
      hiddenIds,
      limit,
    }
  ).map((internship) => ({
    ...internship,
    recommendationFeedback:
      feedbackMap[String(internship.id)] || null,
  }))

  return {
    profile,
    recommendations,
    hasPreferences: hasPreferenceSignals(profile),
    totalCandidates: internships.length,
    hiddenCount: hiddenIds.length,
  }
}

function assertFeedbackValue(feedback) {
  if (
    !RECOMMENDATION_FEEDBACK_VALUES.includes(feedback)
  ) {
    throw new Error('Unsupported feedback type.')
  }
}

function translateWriteError(error) {
  if (isMissingTableError(error)) {
    return new Error(
      'Recommendation feedback is not available yet. ' +
        'Please try again later.'
    )
  }

  return error
}

// Records feedback for an internship, replacing any prior feedback for the
// same student/internship pair.
export async function submitRecommendationFeedback(
  internshipId,
  feedback
) {
  if (!internshipId) {
    throw new Error('Internship ID is required.')
  }

  assertFeedbackValue(feedback)

  const studentId = await getCurrentStudentId()

  const { error } = await supabase
    .from('recommendation_feedback')
    .upsert(
      {
        student_id: studentId,
        internship_id: internshipId,
        feedback,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'student_id,internship_id',
      }
    )

  if (error) {
    throw translateWriteError(error)
  }

  return true
}

export async function hideRecommendation(
  internshipId
) {
  return submitRecommendationFeedback(
    internshipId,
    'hidden'
  )
}

// Removes any stored feedback for the internship (un-hide / undo).
export async function clearRecommendationFeedback(
  internshipId
) {
  if (!internshipId) {
    throw new Error('Internship ID is required.')
  }

  const studentId = await getCurrentStudentId()

  const { error } = await supabase
    .from('recommendation_feedback')
    .delete()
    .eq('student_id', studentId)
    .eq('internship_id', internshipId)

  if (error) {
    throw translateWriteError(error)
  }

  return true
}
