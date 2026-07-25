// Transparent internship recommendation engine.
//
// This module is intentionally pure and framework free so it can be unit
// tested and reused by both the student dashboard preview and the full
// recommendations page. It never guarantees selection; it only explains how
// well an approved internship matches the student's stated preferences.

export const RECOMMENDATION_DISCLAIMER =
  'Match scores reflect how closely an internship fits your saved ' +
  'preferences. They do not guarantee shortlisting or selection.'

// Signal weights. Higher weight means the signal contributes more to the
// normalized match percentage. Weights are only counted when the internship
// actually exposes the attribute, so students are scored against what can be
// matched rather than an arbitrary fixed maximum.
const SIGNAL_WEIGHTS = {
  skills: 45,
  category: 20,
  workMode: 15,
  location: 12,
  availability: 8,
}

// Internships whose start date is within this window are considered a good
// fit for a student who is available immediately.
const AVAILABILITY_WINDOW_DAYS = 45

function normalizeText(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
}

function normalizeList(value) {
  if (Array.isArray(value)) {
    return [
      ...new Set(
        value.map(normalizeText).filter(Boolean)
      ),
    ]
  }

  return [
    ...new Set(
      normalizeText(value)
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean)
    ),
  ]
}

// Accepts both the camelCase shape returned by getStudentProfileSettings and
// the snake_case shape read directly from the student_profiles table.
export function normalizeStudentProfile(profile) {
  const source = profile || {}

  return {
    skills: normalizeList(source.skills),
    preferredCategories: normalizeList(
      source.preferredCategories ??
        source.preferred_categories
    ),
    preferredLocations: normalizeList(
      source.preferredLocations ??
        source.preferred_locations
    ),
    preferredWorkModes: normalizeList(
      source.preferredWorkModes ??
        source.preferred_work_modes
    ),
    availableImmediately: Boolean(
      source.availableImmediately ??
        source.available_immediately
    ),
  }
}

export function hasPreferenceSignals(profile) {
  const normalized = normalizeStudentProfile(profile)

  return (
    normalized.skills.length > 0 ||
    normalized.preferredCategories.length > 0 ||
    normalized.preferredLocations.length > 0 ||
    normalized.preferredWorkModes.length > 0
  )
}

function includesAnyText(haystack, needles) {
  const normalizedHaystack = normalizeText(haystack)

  if (!normalizedHaystack) {
    return false
  }

  return needles.some((needle) =>
    normalizedHaystack.includes(needle)
  )
}

function getInternshipSkills(internship) {
  return [
    ...new Set([
      ...normalizeList(internship?.skills_required),
      ...normalizeList(internship?.preferred_skills),
    ]),
  ]
}

function startsWithinWindow(startDate, now) {
  if (!startDate) {
    return false
  }

  const start = new Date(startDate)

  if (Number.isNaN(start.getTime())) {
    return false
  }

  const windowEnd = new Date(now)
  windowEnd.setDate(
    windowEnd.getDate() + AVAILABILITY_WINDOW_DAYS
  )

  return start.getTime() <= windowEnd.getTime()
}

function matchLevelFromScore(score) {
  if (score >= 75) {
    return 'strong'
  }

  if (score >= 50) {
    return 'good'
  }

  if (score >= 25) {
    return 'fair'
  }

  return 'low'
}

// Returns a detailed, explainable match result for a single internship.
export function scoreInternship(
  internship,
  profile,
  { now = new Date() } = {}
) {
  const student = normalizeStudentProfile(profile)

  const internshipSkills =
    getInternshipSkills(internship)

  const requiredSkills = normalizeList(
    internship?.skills_required
  )

  const matchedSkills = internshipSkills.filter(
    (skill) => student.skills.includes(skill)
  )

  const missingSkills = requiredSkills.filter(
    (skill) => !student.skills.includes(skill)
  )

  let weightedScore = 0
  let applicableWeight = 0
  const reasons = []

  // Skills signal.
  if (internshipSkills.length > 0) {
    applicableWeight += SIGNAL_WEIGHTS.skills

    const fraction =
      matchedSkills.length / internshipSkills.length

    weightedScore += SIGNAL_WEIGHTS.skills * fraction

    if (matchedSkills.length > 0) {
      reasons.push(
        `${matchedSkills.length} of ${internshipSkills.length} skills match`
      )
    }
  }

  // Preferred category signal.
  const internshipCategory = normalizeText(
    internship?.category
  )

  if (internshipCategory) {
    applicableWeight += SIGNAL_WEIGHTS.category

    if (
      student.preferredCategories.includes(
        internshipCategory
      )
    ) {
      weightedScore += SIGNAL_WEIGHTS.category
      reasons.push('Preferred category')
    }
  }

  // Preferred work mode signal.
  const internshipWorkMode = normalizeText(
    internship?.work_mode
  )

  if (internshipWorkMode) {
    applicableWeight += SIGNAL_WEIGHTS.workMode

    if (
      student.preferredWorkModes.includes(
        internshipWorkMode
      )
    ) {
      weightedScore += SIGNAL_WEIGHTS.workMode
      reasons.push('Preferred work mode')
    }
  }

  // Preferred location signal.
  if (normalizeText(internship?.location)) {
    applicableWeight += SIGNAL_WEIGHTS.location

    if (
      student.preferredLocations.length > 0 &&
      includesAnyText(
        internship.location,
        student.preferredLocations
      )
    ) {
      weightedScore += SIGNAL_WEIGHTS.location
      reasons.push('Preferred location')
    }
  }

  // Availability signal only ever helps a student who is available now.
  if (
    student.availableImmediately &&
    internship?.start_date
  ) {
    applicableWeight += SIGNAL_WEIGHTS.availability

    if (
      startsWithinWindow(
        internship.start_date,
        now
      )
    ) {
      weightedScore += SIGNAL_WEIGHTS.availability
      reasons.push('Starts soon and you are available')
    }
  }

  const score =
    applicableWeight > 0
      ? Math.round(
          (weightedScore / applicableWeight) * 100
        )
      : 0

  return {
    score,
    matchLevel: matchLevelFromScore(score),
    reasons,
    matchedSkills,
    missingSkills,
  }
}

// A recommendation should never surface an internship the student cannot
// actually apply to. getPublicInternships already filters at the query level;
// this is defence in depth for any other caller.
export function isRecommendableInternship(
  internship,
  { now = new Date() } = {}
) {
  if (!internship || !internship.id) {
    return false
  }

  if (
    internship.status &&
    internship.status !== 'approved'
  ) {
    return false
  }

  if (internship.deadline) {
    const deadline = new Date(internship.deadline)

    if (!Number.isNaN(deadline.getTime())) {
      const today = new Date(now)
      today.setHours(0, 0, 0, 0)

      if (deadline.getTime() < today.getTime()) {
        return false
      }
    }
  }

  return true
}

function toIdString(value) {
  return value === null || value === undefined
    ? ''
    : String(value)
}

// Scores, filters, and ranks a list of internships for a student.
// excludeIds hides already-applied internships; hiddenIds hides internships
// the student explicitly dismissed. minScore drops weak matches.
export function rankRecommendations(
  internships,
  profile,
  {
    excludeIds = [],
    hiddenIds = [],
    minScore = 1,
    limit = null,
    now = new Date(),
  } = {}
) {
  const excluded = new Set(
    (excludeIds || []).map(toIdString)
  )

  const hidden = new Set(
    (hiddenIds || []).map(toIdString)
  )

  const ranked = (internships || [])
    .filter((internship) =>
      isRecommendableInternship(internship, { now })
    )
    .filter((internship) => {
      const id = toIdString(internship.id)
      return !excluded.has(id) && !hidden.has(id)
    })
    .map((internship) => {
      const match = scoreInternship(
        internship,
        profile,
        { now }
      )

      return {
        ...internship,
        recommendationScore: match.score,
        recommendationMatchLevel: match.matchLevel,
        recommendationReasons: match.reasons,
        recommendationMatchedSkills:
          match.matchedSkills,
        recommendationMissingSkills:
          match.missingSkills,
      }
    })
    .filter(
      (internship) =>
        internship.recommendationScore >= minScore
    )
    .sort((left, right) => {
      if (
        right.recommendationScore !==
        left.recommendationScore
      ) {
        return (
          right.recommendationScore -
          left.recommendationScore
        )
      }

      // Featured listings break ties, then most recently published.
      if (
        Boolean(right.featured) !==
        Boolean(left.featured)
      ) {
        return right.featured ? 1 : -1
      }

      return (
        new Date(
          right.published_at || right.created_at || 0
        ).getTime() -
        new Date(
          left.published_at || left.created_at || 0
        ).getTime()
      )
    })

  if (typeof limit === 'number' && limit >= 0) {
    return ranked.slice(0, limit)
  }

  return ranked
}
