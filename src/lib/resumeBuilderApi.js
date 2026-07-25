import { supabase } from './supabase'
import { normalizeResume } from './resumeRules'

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

export async function listResumeDrafts() {
  const studentId = await getCurrentStudentId()

  const { data, error } = await supabase
    .from('resume_drafts')
    .select('id, title, updated_at')
    .eq('student_id', studentId)
    .order('updated_at', { ascending: false })

  if (error) {
    throw error
  }

  return data ?? []
}

export async function getResumeDraft(draftId) {
  if (!draftId) {
    return null
  }

  const studentId = await getCurrentStudentId()

  const { data, error } = await supabase
    .from('resume_drafts')
    .select('id, title, content, updated_at')
    .eq('id', draftId)
    .eq('student_id', studentId)
    .maybeSingle()

  if (error) {
    throw error
  }

  if (!data) {
    return null
  }

  return {
    ...data,
    content: normalizeResume(data.content),
  }
}

function cleanTitle(title) {
  return (
    String(title ?? '').trim().slice(0, 120) ||
    'My resume'
  )
}

// Creates a new draft or updates an existing one owned by the student.
export async function saveResumeDraft({
  id = null,
  title,
  content,
} = {}) {
  const studentId = await getCurrentStudentId()

  const payload = {
    title: cleanTitle(title),
    content: normalizeResume(content),
  }

  if (id) {
    const { data, error } = await supabase
      .from('resume_drafts')
      .update(payload)
      .eq('id', id)
      .eq('student_id', studentId)
      .select('id, title, content, updated_at')
      .maybeSingle()

    if (error) {
      throw error
    }

    if (!data) {
      throw new Error(
        'Resume draft not found.'
      )
    }

    return data
  }

  const { data, error } = await supabase
    .from('resume_drafts')
    .insert({
      ...payload,
      student_id: studentId,
    })
    .select('id, title, content, updated_at')
    .single()

  if (error) {
    throw error
  }

  return data
}

export async function deleteResumeDraft(draftId) {
  if (!draftId) {
    throw new Error('Draft ID is required.')
  }

  const studentId = await getCurrentStudentId()

  const { error } = await supabase
    .from('resume_drafts')
    .delete()
    .eq('id', draftId)
    .eq('student_id', studentId)

  if (error) {
    throw error
  }

  return true
}

// Saves a copy of an existing draft as a new version.
export async function duplicateResumeDraft(
  draftId
) {
  const existing = await getResumeDraft(draftId)

  if (!existing) {
    throw new Error('Resume draft not found.')
  }

  return saveResumeDraft({
    title: `${existing.title} (copy)`,
    content: existing.content,
  })
}
