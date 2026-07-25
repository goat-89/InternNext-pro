// Resume builder + analyzer logic.
//
// Everything here is local and deterministic: the analyzer is a rule-based
// readability check, not an external AI service, so no resume content ever
// leaves the browser and there is nothing to consent to. Wording is careful to
// improve readability without promising outcomes.

export const RESUME_ANALYSIS_DISCLAIMER =
  'These checks improve ATS readability and clarity. They do not guarantee ' +
  'shortlisting, interviews, or any hiring outcome.'

export const EMPTY_RESUME = Object.freeze({
  fullName: '',
  headline: '',
  email: '',
  phone: '',
  location: '',
  summary: '',
  links: [],
  skills: [],
  education: [],
  experience: [],
  projects: [],
  certifications: [],
})

function asArray(value) {
  return Array.isArray(value) ? value : []
}

function cleanText(value) {
  return String(value ?? '').trim()
}

// Ensures a resume object has every field with the right type.
export function normalizeResume(resume) {
  const source = resume || {}

  return {
    fullName: cleanText(source.fullName),
    headline: cleanText(source.headline),
    email: cleanText(source.email),
    phone: cleanText(source.phone),
    location: cleanText(source.location),
    summary: cleanText(source.summary),
    links: asArray(source.links),
    skills: asArray(source.skills)
      .map(cleanText)
      .filter(Boolean),
    education: asArray(source.education),
    experience: asArray(source.experience),
    projects: asArray(source.projects),
    certifications: asArray(
      source.certifications
    ),
  }
}

// Prefills a resume from the M17 career profile / student profile settings.
export function resumeFromProfile(profile) {
  const source = profile || {}

  return normalizeResume({
    fullName: source.fullName || '',
    headline: source.degree
      ? `${source.degree}${
          source.specialization
            ? ` · ${source.specialization}`
            : ''
        }`
      : '',
    email: source.email || '',
    phone: source.phone || '',
    location:
      asArray(source.preferredLocations)[0] ||
      '',
    summary: source.bio || '',
    links: [
      source.portfolioUrl && {
        label: 'Portfolio',
        url: source.portfolioUrl,
      },
      source.githubUrl && {
        label: 'GitHub',
        url: source.githubUrl,
      },
      source.linkedinUrl && {
        label: 'LinkedIn',
        url: source.linkedinUrl,
      },
    ].filter(Boolean),
    skills: asArray(source.skills),
    education: [
      (source.college || source.degree) && {
        degree: [
          source.degree,
          source.specialization,
        ]
          .filter(Boolean)
          .join(', '),
        school: source.college || '',
        year: source.passingYear
          ? String(source.passingYear)
          : '',
      },
    ].filter(Boolean),
    projects: asArray(source.projects),
    certifications: asArray(
      source.certifications
    ),
  })
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const NUMBER_RE = /\d/

function experienceBullets(resume) {
  return resume.experience.flatMap((entry) =>
    asArray(entry?.bullets)
      .map(cleanText)
      .filter(Boolean)
  )
}

const CHECKS = [
  {
    key: 'contact_email',
    label: 'Valid contact email',
    weight: 12,
    severity: 'high',
    hint: 'Add a professional email employers can reach you at.',
    passed: (r) => EMAIL_RE.test(r.email),
  },
  {
    key: 'contact_phone',
    label: 'Phone number',
    weight: 6,
    severity: 'medium',
    hint: 'Add a phone number so employers can contact you.',
    passed: (r) => r.phone.length >= 6,
  },
  {
    key: 'headline',
    label: 'Professional headline',
    weight: 6,
    severity: 'low',
    hint: 'Add a short headline (e.g. "Frontend Developer").',
    passed: (r) => r.headline.length >= 3,
  },
  {
    key: 'summary',
    label: 'Summary present',
    weight: 12,
    severity: 'medium',
    hint: 'Write a 2-3 sentence summary of your strengths and goals.',
    passed: (r) => r.summary.length >= 40,
  },
  {
    key: 'summary_concise',
    label: 'Summary is concise',
    weight: 6,
    severity: 'low',
    hint: 'Keep the summary under ~600 characters.',
    passed: (r) => r.summary.length <= 600,
  },
  {
    key: 'skills',
    label: 'At least 5 skills',
    weight: 12,
    severity: 'medium',
    hint: 'List at least five relevant skills so keyword matching works.',
    passed: (r) => r.skills.length >= 5,
  },
  {
    key: 'experience_or_projects',
    label: 'Experience or projects',
    weight: 16,
    severity: 'high',
    hint: 'Add at least one work experience or project entry.',
    passed: (r) =>
      r.experience.length > 0 ||
      r.projects.length > 0,
  },
  {
    key: 'quantified_impact',
    label: 'Measurable impact',
    weight: 12,
    severity: 'medium',
    hint: 'Add numbers to at least one bullet (e.g. "cut load time by 40%").',
    passed: (r) =>
      experienceBullets(r).some((bullet) =>
        NUMBER_RE.test(bullet)
      ) ||
      r.projects.some((project) =>
        NUMBER_RE.test(
          cleanText(project?.description)
        )
      ),
  },
  {
    key: 'education',
    label: 'Education listed',
    weight: 10,
    severity: 'medium',
    hint: 'Add your education so employers can verify your background.',
    passed: (r) => r.education.length > 0,
  },
  {
    key: 'links',
    label: 'Portfolio or profile link',
    weight: 4,
    severity: 'low',
    hint: 'Add a portfolio, GitHub, or LinkedIn link.',
    passed: (r) =>
      r.links.some((link) =>
        cleanText(link?.url)
      ),
  },
  {
    key: 'concise_bullets',
    label: 'Concise bullet points',
    weight: 4,
    severity: 'low',
    hint: 'Keep each bullet under ~200 characters for readability.',
    passed: (r) =>
      experienceBullets(r).every(
        (bullet) => bullet.length <= 200
      ),
  },
]

// Runs the local readability checks and returns an explainable result.
export function analyzeResume(resume) {
  const normalized = normalizeResume(resume)

  const checks = CHECKS.map((check) => ({
    key: check.key,
    label: check.label,
    weight: check.weight,
    severity: check.severity,
    hint: check.hint,
    passed: Boolean(check.passed(normalized)),
  }))

  const totalWeight = CHECKS.reduce(
    (sum, check) => sum + check.weight,
    0
  )

  const earned = checks.reduce(
    (sum, check) =>
      sum + (check.passed ? check.weight : 0),
    0
  )

  const score = Math.round(
    (earned / totalWeight) * 100
  )

  const failed = checks.filter(
    (check) => !check.passed
  )

  let band = 'needs_work'
  if (score >= 85) {
    band = 'strong'
  } else if (score >= 60) {
    band = 'good'
  }

  return {
    score,
    band,
    checks,
    passedCount: checks.length - failed.length,
    totalChecks: checks.length,
    suggestions: failed
      .sort((a, b) => b.weight - a.weight)
      .map((check) => ({
        key: check.key,
        label: check.label,
        hint: check.hint,
        severity: check.severity,
      })),
  }
}

export const RESUME_BAND_LABELS = {
  strong: 'Strong',
  good: 'Good',
  needs_work: 'Needs work',
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// Builds a self-contained, print-ready HTML document for the resume. Used for
// the browser "Save as PDF" print flow — no external service is involved.
export function buildResumeHtml(resume) {
  const r = normalizeResume(resume)

  const contact = [
    r.email,
    r.phone,
    r.location,
    ...r.links.map((link) =>
      cleanText(link?.url)
    ),
  ]
    .filter(Boolean)
    .map(escapeHtml)
    .join(' &middot; ')

  const section = (title, body) =>
    body
      ? `<section><h2>${escapeHtml(
          title
        )}</h2>${body}</section>`
      : ''

  const skills = r.skills.length
    ? `<p class="skills">${r.skills
        .map(escapeHtml)
        .join(' &middot; ')}</p>`
    : ''

  const experience = r.experience.length
    ? r.experience
        .map(
          (entry) => `
      <div class="entry">
        <h3>${escapeHtml(
          entry?.role || 'Role'
        )}${
            entry?.organization
              ? ` &mdash; ${escapeHtml(
                  entry.organization
                )}`
              : ''
          }</h3>
        ${
          entry?.period
            ? `<p class="period">${escapeHtml(
                entry.period
              )}</p>`
            : ''
        }
        <ul>${asArray(entry?.bullets)
          .map(cleanText)
          .filter(Boolean)
          .map(
            (bullet) =>
              `<li>${escapeHtml(bullet)}</li>`
          )
          .join('')}</ul>
      </div>`
        )
        .join('')
    : ''

  const projects = r.projects.length
    ? r.projects
        .map(
          (project) => `
      <div class="entry">
        <h3>${escapeHtml(
          project?.title || 'Project'
        )}</h3>
        <p>${escapeHtml(
          project?.description || ''
        )}</p>
      </div>`
        )
        .join('')
    : ''

  const education = r.education.length
    ? r.education
        .map(
          (entry) => `
      <div class="entry">
        <h3>${escapeHtml(
          entry?.degree || 'Education'
        )}${
            entry?.school
              ? ` &mdash; ${escapeHtml(
                  entry.school
                )}`
              : ''
          }</h3>
        ${
          entry?.year
            ? `<p class="period">${escapeHtml(
                entry.year
              )}</p>`
            : ''
        }
      </div>`
        )
        .join('')
    : ''

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(
    r.fullName || 'Resume'
  )}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #1e293b; max-width: 800px; margin: 0 auto; padding: 32px; line-height: 1.5; }
  h1 { margin: 0; font-size: 26px; }
  .headline { color: #475569; margin: 4px 0 8px; }
  .contact { color: #475569; font-size: 13px; margin-bottom: 16px; }
  h2 { font-size: 15px; text-transform: uppercase; letter-spacing: 0.05em; border-bottom: 2px solid #e2e8f0; padding-bottom: 4px; margin: 20px 0 10px; }
  h3 { font-size: 14px; margin: 10px 0 2px; }
  .period { color: #64748b; font-size: 12px; margin: 0 0 4px; }
  .skills { font-size: 13px; }
  ul { margin: 4px 0; padding-left: 18px; }
  li { margin: 2px 0; font-size: 13px; }
  p { font-size: 13px; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
  <h1>${escapeHtml(r.fullName || 'Your Name')}</h1>
  ${
    r.headline
      ? `<p class="headline">${escapeHtml(
          r.headline
        )}</p>`
      : ''
  }
  <p class="contact">${contact}</p>
  ${section(
    'Summary',
    r.summary
      ? `<p>${escapeHtml(r.summary)}</p>`
      : ''
  )}
  ${section('Skills', skills)}
  ${section('Experience', experience)}
  ${section('Projects', projects)}
  ${section('Education', education)}
</body>
</html>`
}
