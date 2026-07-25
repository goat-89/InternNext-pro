// Company verification model and explainable risk signals.
//
// Risk signals are deliberately framed as neutral review aids, never
// accusations. They surface things a human reviewer should look at; they never
// decide, and their wording avoids implying wrongdoing.

export const VERIFICATION_LEVELS = [
  {
    key: 'unverified',
    label: 'Unverified',
    rank: 0,
    description:
      'No verification submitted yet.',
  },
  {
    key: 'basic',
    label: 'Basic',
    rank: 1,
    description:
      'Contact and business details confirmed.',
  },
  {
    key: 'verified',
    label: 'Verified',
    rank: 2,
    description:
      'Registration documents reviewed and confirmed.',
  },
  {
    key: 'premium',
    label: 'Premium',
    rank: 3,
    description:
      'Fully verified with enhanced trust checks.',
  },
]

const LEVEL_BY_KEY = Object.fromEntries(
  VERIFICATION_LEVELS.map((level) => [
    level.key,
    level,
  ])
)

// Levels an employer may request (unverified is the default, not requestable).
export const REQUESTABLE_LEVELS = ['basic', 'verified', 'premium']

export function isVerificationLevel(key) {
  return Boolean(LEVEL_BY_KEY[key])
}

export function getVerificationLevelLabel(key) {
  return LEVEL_BY_KEY[key]?.label || 'Unverified'
}

export function getVerificationLevelRank(key) {
  return LEVEL_BY_KEY[key]?.rank ?? 0
}

// Admin decisions and the request status each produces.
export const VERIFICATION_DECISIONS = [
  'approve',
  'reject',
  'request_changes',
]

const DECISION_TO_STATUS = {
  approve: 'approved',
  reject: 'rejected',
  request_changes: 'changes_requested',
}

export function isVerificationDecision(value) {
  return VERIFICATION_DECISIONS.includes(value)
}

export function statusForDecision(decision) {
  return DECISION_TO_STATUS[decision] || null
}

export const REQUEST_STATUS_LABELS = {
  submitted: 'Awaiting review',
  approved: 'Approved',
  rejected: 'Rejected',
  changes_requested: 'Changes requested',
}

export function getRequestStatusLabel(status) {
  return (
    REQUEST_STATUS_LABELS[status] || 'Not submitted'
  )
}

// Documents an employer can attach to a verification request.
export const VERIFICATION_DOCUMENT_TYPES = [
  {
    key: 'business_registration',
    label: 'Business registration certificate',
  },
  {
    key: 'gst_certificate',
    label: 'GST / tax registration',
  },
  {
    key: 'pan_card',
    label: 'Company PAN',
  },
  {
    key: 'authorization_letter',
    label: 'Authorization letter',
  },
  {
    key: 'other',
    label: 'Other supporting document',
  },
]

const DOCUMENT_TYPE_KEYS = new Set(
  VERIFICATION_DOCUMENT_TYPES.map((type) => type.key)
)

export function isVerificationDocumentType(key) {
  return DOCUMENT_TYPE_KEYS.has(key)
}

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'yahoo.co.in',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'rediffmail.com',
  'icloud.com',
  'proton.me',
])

const SEVERITY_WEIGHT = {
  low: 1,
  medium: 2,
  high: 3,
}

function emailDomain(email) {
  const match = String(email || '')
    .toLowerCase()
    .trim()
    .match(/@([^@\s]+)$/)

  return match ? match[1] : ''
}

function websiteDomain(website) {
  const text = String(website || '')
    .toLowerCase()
    .trim()

  if (!text) {
    return ''
  }

  return text
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split(/[/?#]/)[0]
}

function daysBetween(fromIso, now) {
  const from = new Date(fromIso)

  if (Number.isNaN(from.getTime())) {
    return null
  }

  return Math.floor(
    (now.getTime() - from.getTime()) /
      (1000 * 60 * 60 * 24)
  )
}

// Returns explainable, non-accusatory review signals for a company.
// `context` may carry cross-company facts the caller computed (e.g. a
// registration number shared by more than one company).
export function evaluateCompanyRisk(
  company,
  { now = new Date(), context = {} } = {}
) {
  const signals = []
  const record = company || {}

  const add = (key, severity, label, explanation) => {
    signals.push({ key, severity, label, explanation })
  }

  if (!String(record.website || '').trim()) {
    add(
      'no_website',
      'medium',
      'No website provided',
      'No company website was provided. A public website helps confirm the business exists.'
    )
  }

  const businessDomain = emailDomain(
    record.business_email
  )

  if (
    businessDomain &&
    FREE_EMAIL_DOMAINS.has(businessDomain)
  ) {
    add(
      'personal_email',
      'medium',
      'Personal email domain',
      'The business email uses a personal email provider rather than a company domain. This is common for small teams and is worth a quick check.'
    )
  }

  if (
    !String(record.gst_number || '').trim() &&
    !String(record.registration_number || '').trim()
  ) {
    add(
      'no_registration',
      'high',
      'No registration details',
      'No GST or registration number was provided, so registration could not be checked from the profile alone.'
    )
  }

  const site = websiteDomain(record.website)

  if (
    site &&
    businessDomain &&
    !FREE_EMAIL_DOMAINS.has(businessDomain) &&
    site !== businessDomain
  ) {
    add(
      'domain_mismatch',
      'low',
      'Email and website domains differ',
      'The business email domain does not match the website domain. This can be legitimate but is worth confirming.'
    )
  }

  const missingProfileFields = [
    ['description', record.description],
    ['headquarters', record.headquarters],
    ['industry', record.industry],
    ['logo_path', record.logo_path],
  ].filter(
    ([, value]) => !String(value || '').trim()
  )

  if (missingProfileFields.length >= 2) {
    add(
      'incomplete_profile',
      'low',
      'Incomplete profile',
      'Several profile details are missing, which can slow verification. Requesting the missing details usually resolves this.'
    )
  }

  if (record.created_at) {
    const age = daysBetween(record.created_at, now)

    if (age !== null && age <= 7) {
      add(
        'recently_created',
        'low',
        'Recently created',
        'This company profile was created within the last week. New profiles are normal; extra confirmation is simply prudent.'
      )
    }
  }

  if (context.duplicateRegistration) {
    add(
      'duplicate_registration',
      'high',
      'Registration number reused',
      'This GST or registration number appears on more than one company profile. Confirm which company it belongs to.'
    )
  }

  if (context.duplicateName) {
    add(
      'duplicate_name',
      'medium',
      'Similar company name exists',
      'Another company profile uses a very similar name. Confirm these are distinct businesses.'
    )
  }

  const score = signals.reduce(
    (total, signal) =>
      total + (SEVERITY_WEIGHT[signal.severity] || 0),
    0
  )

  const hasHigh = signals.some(
    (signal) => signal.severity === 'high'
  )

  let band = 'low'

  if (hasHigh || score >= 5) {
    band = 'high'
  } else if (score >= 2) {
    band = 'medium'
  }

  return {
    band,
    score,
    signals,
    summary:
      signals.length === 0
        ? 'No review signals. Documents still require a manual check.'
        : `${signals.length} item${
            signals.length === 1 ? '' : 's'
          } to review before deciding.`,
  }
}

export const RISK_BAND_LABELS = {
  low: 'Low review load',
  medium: 'Needs a closer look',
  high: 'Review carefully',
}
