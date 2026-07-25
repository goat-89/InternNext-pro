// Transparent student profile strength model.
//
// The score is deliberately explainable: every section lists its own weight
// and completion state so a student can see exactly why their profile is at a
// given percentage and what to do next. It is not gamified or manipulative -
// completing real, useful sections is the only way to raise the score.

export const PROFILE_VISIBILITY_VALUES = [
  'public',
  'employers',
  'private',
]

const PROFILE_VISIBILITY_LABELS = {
  public:
    'Public — anyone can view your profile',
  employers:
    'Employers — verified employers can view your profile',
  private:
    'Private — only you and internships you apply to',
}

export function getProfileVisibilityLabel(value) {
  return (
    PROFILE_VISIBILITY_LABELS[value] ||
    PROFILE_VISIBILITY_LABELS.employers
  )
}

export function normalizeProfileVisibility(value) {
  return PROFILE_VISIBILITY_VALUES.includes(value)
    ? value
    : 'employers'
}

function pick(source, camel, snake) {
  if (!source) {
    return undefined
  }

  const camelValue = source[camel]

  if (
    camelValue !== undefined &&
    camelValue !== null
  ) {
    return camelValue
  }

  return source[snake]
}

function asArray(value) {
  return Array.isArray(value) ? value : []
}

function hasText(value, min = 1) {
  return String(value ?? '').trim().length >= min
}

// Section definitions. Weights sum to 100. Each `done` predicate reads the
// normalized profile and returns true when the section counts as complete.
const SECTIONS = [
  {
    key: 'basics',
    label: 'Name and contact',
    weight: 8,
    hint: 'Add your full name and phone number.',
    done: (p) =>
      hasText(p.fullName, 2) && hasText(p.phone, 6),
  },
  {
    key: 'education',
    label: 'Education',
    weight: 14,
    hint: 'Add your college and degree.',
    done: (p) =>
      hasText(p.college) && hasText(p.degree),
  },
  {
    key: 'summary',
    label: 'Professional summary',
    weight: 10,
    hint: 'Write a short summary of at least 40 characters.',
    done: (p) => hasText(p.bio, 40),
  },
  {
    key: 'skills',
    label: 'Skills',
    weight: 15,
    hint: 'List at least three skills.',
    done: (p) => asArray(p.skills).length >= 3,
  },
  {
    key: 'preferences',
    label: 'Internship preferences',
    weight: 10,
    hint: 'Set preferred categories, locations, or work modes.',
    done: (p) =>
      asArray(p.preferredCategories).length > 0 ||
      asArray(p.preferredLocations).length > 0 ||
      asArray(p.preferredWorkModes).length > 0,
  },
  {
    key: 'links',
    label: 'Professional links',
    weight: 8,
    hint: 'Add a portfolio, GitHub, or LinkedIn link.',
    done: (p) =>
      hasText(p.portfolioUrl) ||
      hasText(p.githubUrl) ||
      hasText(p.linkedinUrl),
  },
  {
    key: 'resume',
    label: 'Resume',
    weight: 10,
    hint: 'Upload your primary resume as a PDF.',
    done: (p) => hasText(p.resumePath),
  },
  {
    key: 'projects',
    label: 'Projects',
    weight: 9,
    hint: 'Add at least one project.',
    done: (p) => asArray(p.projects).length > 0,
  },
  {
    key: 'experience',
    label: 'Experience',
    weight: 8,
    hint: 'Add work or volunteer experience.',
    done: (p) => asArray(p.experience).length > 0,
  },
  {
    key: 'credentials',
    label: 'Certifications and achievements',
    weight: 5,
    hint: 'Add a certification or achievement.',
    done: (p) =>
      asArray(p.certifications).length > 0 ||
      asArray(p.achievements).length > 0,
  },
  {
    key: 'extras',
    label: 'Languages and career interests',
    weight: 3,
    hint: 'Add languages you speak or your career interests.',
    done: (p) =>
      asArray(p.languages).length > 0 ||
      asArray(p.careerInterests).length > 0,
  },
]

// Accepts both the camelCase settings shape and the raw snake_case row.
export function normalizeProfileForStrength(profile) {
  const source = profile || {}

  return {
    fullName: pick(source, 'fullName', 'full_name') || '',
    phone: source.phone || '',
    college: source.college || '',
    degree: source.degree || '',
    bio: source.bio || '',
    skills: asArray(source.skills),
    preferredCategories: asArray(
      pick(
        source,
        'preferredCategories',
        'preferred_categories'
      )
    ),
    preferredLocations: asArray(
      pick(
        source,
        'preferredLocations',
        'preferred_locations'
      )
    ),
    preferredWorkModes: asArray(
      pick(
        source,
        'preferredWorkModes',
        'preferred_work_modes'
      )
    ),
    portfolioUrl:
      pick(source, 'portfolioUrl', 'portfolio_url') ||
      '',
    githubUrl:
      pick(source, 'githubUrl', 'github_url') || '',
    linkedinUrl:
      pick(source, 'linkedinUrl', 'linkedin_url') ||
      '',
    resumePath:
      pick(source, 'resumePath', 'primary_resume_path') ||
      '',
    projects: asArray(source.projects),
    experience: asArray(source.experience),
    certifications: asArray(source.certifications),
    achievements: asArray(source.achievements),
    languages: asArray(source.languages),
    careerInterests: asArray(
      pick(
        source,
        'careerInterests',
        'career_interests'
      )
    ),
  }
}

// Returns { score, sections, completedCount, missingSections, nextAction }.
export function evaluateProfileStrength(profile) {
  const normalized =
    normalizeProfileForStrength(profile)

  const sections = SECTIONS.map((section) => {
    const complete = Boolean(
      section.done(normalized)
    )

    return {
      key: section.key,
      label: section.label,
      weight: section.weight,
      hint: section.hint,
      complete,
    }
  })

  const earned = sections.reduce(
    (total, section) =>
      total + (section.complete ? section.weight : 0),
    0
  )

  const totalWeight = SECTIONS.reduce(
    (total, section) => total + section.weight,
    0
  )

  const score = Math.round(
    (earned / totalWeight) * 100
  )

  const missingSections = sections.filter(
    (section) => !section.complete
  )

  // Next action is the highest-weight incomplete section so students spend
  // effort where it moves the score most.
  const nextAction =
    [...missingSections].sort(
      (a, b) => b.weight - a.weight
    )[0] || null

  return {
    score,
    sections,
    completedCount: sections.filter(
      (section) => section.complete
    ).length,
    totalSections: sections.length,
    missingSections,
    nextAction,
  }
}

// Convenience helper for surfaces that only need the number (dashboard).
export function calculateProfileStrengthScore(profile) {
  return evaluateProfileStrength(profile).score
}
