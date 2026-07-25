import { supabase } from './supabase'
import {
  evaluateCompanyRisk,
  isVerificationDecision,
} from './verificationRules'

const VERIFICATION_BUCKET = 'verification-documents'

async function requireAdmin() {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) {
    throw userError
  }

  if (!user) {
    throw new Error(
      'You must sign in as an administrator.'
    )
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, role')
    .eq('id', user.id)
    .maybeSingle()

  if (error) {
    throw error
  }

  if (!profile || profile.role !== 'admin') {
    throw new Error(
      'Administrator access is required.'
    )
  }

  return user.id
}

function normalizeRelation(value) {
  if (Array.isArray(value)) {
    return value[0] || null
  }
  return value || null
}

function normalizeKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
}

// Counts how many companies share a registration number or a name so the risk
// engine can flag reuse.
function buildDuplicateContext(companies) {
  const registrationCounts = new Map()
  const nameCounts = new Map()

  for (const company of companies) {
    const registration = normalizeKey(
      company?.gst_number ||
        company?.registration_number
    )
    if (registration) {
      registrationCounts.set(
        registration,
        (registrationCounts.get(registration) || 0) +
          1
      )
    }

    const name = normalizeKey(company?.name)
    if (name) {
      nameCounts.set(
        name,
        (nameCounts.get(name) || 0) + 1
      )
    }
  }

  return { registrationCounts, nameCounts }
}

// Returns verification requests with their company and explainable risk.
export async function getVerificationQueue({
  status = 'submitted',
} = {}) {
  await requireAdmin()

  let query = supabase
    .from('company_verification_requests')
    .select(`
      id,
      company_id,
      requested_level,
      status,
      documents,
      applicant_note,
      admin_note,
      reviewed_at,
      created_at,
      updated_at,
      companies (
        id,
        name,
        legal_name,
        website,
        business_email,
        gst_number,
        registration_number,
        industry,
        headquarters,
        description,
        logo_path,
        status,
        verification_level,
        created_at
      )
    `)
    .order('created_at', { ascending: false })

  if (status && status !== 'all') {
    query = query.eq('status', status)
  }

  const { data, error } = await query

  if (error) {
    throw error
  }

  const rows = (data ?? []).map((row) => ({
    ...row,
    company: normalizeRelation(row.companies),
  }))

  const { registrationCounts, nameCounts } =
    buildDuplicateContext(
      rows.map((row) => row.company).filter(Boolean)
    )

  return rows.map((row) => {
    const company = row.company || {}

    const registration = normalizeKey(
      company.gst_number ||
        company.registration_number
    )
    const name = normalizeKey(company.name)

    const risk = evaluateCompanyRisk(company, {
      context: {
        duplicateRegistration:
          Boolean(registration) &&
          (registrationCounts.get(registration) ||
            0) > 1,
        duplicateName:
          Boolean(name) &&
          (nameCounts.get(name) || 0) > 1,
      },
    })

    return {
      ...row,
      documents: Array.isArray(row.documents)
        ? row.documents
        : [],
      risk,
    }
  })
}

// Records an admin decision on a verification request.
export async function reviewCompanyVerification({
  requestId,
  decision,
  level = null,
  note = '',
} = {}) {
  if (!requestId) {
    throw new Error('Request ID is required.')
  }

  if (!isVerificationDecision(decision)) {
    throw new Error(
      'Select a valid verification decision.'
    )
  }

  const { data, error } = await supabase.rpc(
    'review_company_verification',
    {
      p_request_id: requestId,
      p_decision: decision,
      p_level: level,
      p_note:
        typeof note === 'string' ? note : '',
    }
  )

  if (error) {
    throw error
  }

  return data
}

export async function createAdminVerificationDocSignedUrl(
  path,
  expiresIn = 600
) {
  if (!path) {
    throw new Error('A document path is required.')
  }

  const safeExpiry = Math.min(
    Math.max(Number(expiresIn) || 600, 60),
    3600
  )

  const { data, error } = await supabase.storage
    .from(VERIFICATION_BUCKET)
    .createSignedUrl(path, safeExpiry)

  if (error) {
    throw error
  }

  return data?.signedUrl || null
}
