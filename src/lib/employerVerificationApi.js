import { supabase } from './supabase'
import {
  REQUESTABLE_LEVELS,
  isVerificationDocumentType,
} from './verificationRules'

const VERIFICATION_BUCKET = 'verification-documents'

async function getCurrentUserId() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error) {
    throw error
  }

  if (!user) {
    throw new Error(
      'You must sign in as an employer.'
    )
  }

  return user.id
}

async function getOwnedCompany(userId) {
  const { data, error } = await supabase
    .from('companies')
    .select(`
      id,
      name,
      status,
      verification_level,
      verification_reviewed_at,
      website,
      business_email,
      gst_number,
      registration_number
    `)
    .eq('owner_id', userId)
    .maybeSingle()

  if (error) {
    throw error
  }

  return data
}

// Returns the employer's company plus their latest verification request.
export async function getMyCompanyVerification() {
  const userId = await getCurrentUserId()
  const company = await getOwnedCompany(userId)

  if (!company) {
    return { company: null, request: null }
  }

  const { data: requests, error } = await supabase
    .from('company_verification_requests')
    .select(`
      id,
      requested_level,
      status,
      documents,
      applicant_note,
      admin_note,
      reviewed_at,
      created_at,
      updated_at
    `)
    .eq('company_id', company.id)
    .order('created_at', { ascending: false })
    .limit(1)

  if (error) {
    throw error
  }

  return {
    company,
    request: requests?.[0] || null,
  }
}

function safeFileName(name) {
  return String(name || 'document')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(-80)
}

// Uploads a verification document to the private bucket under the owner's id.
export async function uploadVerificationDocument(
  file,
  docType
) {
  if (!file) {
    throw new Error('A document file is required.')
  }

  if (!isVerificationDocumentType(docType)) {
    throw new Error('Select a valid document type.')
  }

  const userId = await getCurrentUserId()

  const path = `${userId}/${docType}/${Date.now()}-${safeFileName(
    file.name
  )}`

  const { error } = await supabase.storage
    .from(VERIFICATION_BUCKET)
    .upload(path, file, {
      upsert: false,
      contentType: file.type || undefined,
    })

  if (error) {
    throw error
  }

  return {
    type: docType,
    path,
    name: file.name || 'document',
  }
}

export async function createVerificationDocSignedUrl(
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

export async function removeVerificationDocument(
  path
) {
  if (!path) {
    return true
  }

  const { error } = await supabase.storage
    .from(VERIFICATION_BUCKET)
    .remove([path])

  if (error) {
    throw error
  }

  return true
}

// Submits (or updates) a verification request for the owned company.
export async function submitCompanyVerification({
  companyId,
  requestedLevel,
  documents = [],
  note = '',
} = {}) {
  if (!companyId) {
    throw new Error('Company ID is required.')
  }

  if (!REQUESTABLE_LEVELS.includes(requestedLevel)) {
    throw new Error(
      'Select a valid verification level.'
    )
  }

  const cleanDocuments = (
    Array.isArray(documents) ? documents : []
  )
    .filter(
      (doc) =>
        doc &&
        isVerificationDocumentType(doc.type) &&
        String(doc.path || '').trim()
    )
    .slice(0, 10)
    .map((doc) => ({
      type: doc.type,
      path: String(doc.path),
      name: String(doc.name || 'document'),
    }))

  const { data, error } = await supabase.rpc(
    'submit_company_verification',
    {
      p_company_id: companyId,
      p_requested_level: requestedLevel,
      p_documents: cleanDocuments,
      p_note:
        typeof note === 'string' ? note : '',
    }
  )

  if (error) {
    throw error
  }

  return data
}
