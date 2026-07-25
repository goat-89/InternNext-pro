// Pure applicant-tracking (ATS) helpers shared by the employer pipeline UI.
// Framework free so it can be unit tested and reused by table and Kanban
// views. Authorization is always enforced server-side; these helpers only
// shape and validate data for display.

export const ATS_STAGES = [
  { key: 'applied', label: 'Applied', tone: 'slate' },
  {
    key: 'under_review',
    label: 'Under review',
    tone: 'blue',
  },
  {
    key: 'shortlisted',
    label: 'Shortlisted',
    tone: 'violet',
  },
  {
    key: 'interview_scheduled',
    label: 'Interview',
    tone: 'amber',
  },
  {
    key: 'selected',
    label: 'Selected',
    tone: 'emerald',
  },
  { key: 'rejected', label: 'Rejected', tone: 'rose' },
]

export const ATS_STAGE_KEYS = ATS_STAGES.map(
  (stage) => stage.key
)

const STAGE_LABELS = Object.fromEntries(
  ATS_STAGES.map((stage) => [
    stage.key,
    stage.label,
  ])
)

export const MAX_TAGS = 8
export const MAX_TAG_LENGTH = 24
export const MAX_RATING = 5

export function getStageLabel(key) {
  return STAGE_LABELS[key] || 'Unknown'
}

export function isPipelineStage(key) {
  return ATS_STAGE_KEYS.includes(key)
}

// A withdrawn application is student-controlled and terminal; employers may
// never move an application into or out of that state through bulk actions.
export function canBulkMoveTo(status) {
  return isPipelineStage(status)
}

export function clampRating(value) {
  const numeric = Number(value)

  if (!Number.isFinite(numeric)) {
    return 0
  }

  return Math.min(
    Math.max(Math.round(numeric), 0),
    MAX_RATING
  )
}

// Trims, drops empties, de-duplicates case-insensitively (keeping the first
// spelling), caps individual length and total count.
export function normalizeTags(
  input,
  { max = MAX_TAGS, maxLength = MAX_TAG_LENGTH } = {}
) {
  const list = Array.isArray(input)
    ? input
    : String(input ?? '')
        .split(',')

  const seen = new Set()
  const result = []

  for (const raw of list) {
    const trimmed = String(raw ?? '')
      .trim()
      .slice(0, maxLength)

    if (!trimmed) {
      continue
    }

    const key = trimmed.toLowerCase()

    if (seen.has(key)) {
      continue
    }

    seen.add(key)
    result.push(trimmed)

    if (result.length >= max) {
      break
    }
  }

  return result
}

export function groupByStage(applications) {
  const groups = Object.fromEntries(
    ATS_STAGE_KEYS.map((key) => [key, []])
  )

  for (const application of applications || []) {
    if (groups[application.status]) {
      groups[application.status].push(application)
    }
  }

  return groups
}

export function countByStage(applications) {
  const counts = Object.fromEntries(
    ATS_STAGE_KEYS.map((key) => [key, 0])
  )

  for (const application of applications || []) {
    if (counts[application.status] !== undefined) {
      counts[application.status] += 1
    }
  }

  return counts
}

function toSkillSet(skills) {
  return new Set(
    (Array.isArray(skills) ? skills : [])
      .map((skill) =>
        String(skill ?? '')
          .trim()
          .toLowerCase()
      )
      .filter(Boolean)
  )
}

// Returns the number of student skills that match the internship's required
// skills, for at-a-glance candidate comparison.
export function skillMatchSummary(
  studentSkills,
  internshipSkills
) {
  const wanted = toSkillSet(internshipSkills)
  const have = toSkillSet(studentSkills)

  if (wanted.size === 0) {
    return { matched: 0, total: 0, percent: 0 }
  }

  let matched = 0

  for (const skill of wanted) {
    if (have.has(skill)) {
      matched += 1
    }
  }

  return {
    matched,
    total: wanted.size,
    percent: Math.round(
      (matched / wanted.size) * 100
    ),
  }
}

// Builds a normalized row per candidate for the side-by-side comparison view.
export function buildComparisonRows(
  applications,
  reviewsById = {}
) {
  return (applications || []).map((application) => {
    const student = application.student || {}
    const internship = application.internship || {}
    const review =
      reviewsById[application.id] || {}

    return {
      applicationId: application.id,
      name: student.full_name || 'Applicant',
      stage: application.status,
      stageLabel: getStageLabel(
        application.status
      ),
      rating: clampRating(review.rating),
      tags: normalizeTags(review.tags),
      college: student.college || null,
      degree: student.degree || null,
      skills: Array.isArray(student.skills)
        ? student.skills
        : [],
      skillMatch: skillMatchSummary(
        student.skills,
        internship.skills_required
      ),
      hasResume: Boolean(student.resume_path),
    }
  })
}
