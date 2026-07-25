// Disposable e2e fixtures for a LOCAL Supabase instance.
//
// Provisions a student, employer, and admin (email-confirmed, onboarded) plus
// an approved company and internship, using the service-role key. It is
// idempotent: existing seed users are deleted first, which cascades away their
// company/internship/application rows. Never point this at production — it
// writes and deletes real auth users.

import { createClient } from '@supabase/supabase-js'

export const seededCredentials = {
  student: {
    email: 'e2e-student@example.test',
    password: 'E2ePassw0rd!Student',
  },
  applicant: {
    email: 'e2e-applicant@example.test',
    password: 'E2ePassw0rd!Applicant',
  },
  employer: {
    email: 'e2e-employer@example.test',
    password: 'E2ePassw0rd!Employer',
  },
  admin: {
    email: 'e2e-admin@example.test',
    password: 'E2ePassw0rd!Admin',
  },
}

export const seededData = {
  companyName: 'E2E Test Company',
  companySlug: 'e2e-test-company',
  internshipTitle: 'E2E QA Internship',
}

const INTERNSHIP_DESCRIPTION =
  'Automated end-to-end test internship fixture used only to exercise the ' +
  'apply, review, and pipeline workflows against a disposable local ' +
  'database. This record is recreated on every seed run.'

function futureDate(days) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date.toISOString().slice(0, 10)
}

async function deleteExistingUser(admin, email) {
  // Local instances have few users; one page is enough.
  const { data, error } =
    await admin.auth.admin.listUsers({
      page: 1,
      perPage: 200,
    })

  if (error) {
    throw error
  }

  const existing = (data?.users || []).filter(
    (user) =>
      (user.email || '').toLowerCase() ===
      email.toLowerCase()
  )

  for (const user of existing) {
    await admin.auth.admin.deleteUser(user.id)
  }
}

async function createUser(
  admin,
  { email, password, role, fullName }
) {
  await deleteExistingUser(admin, email)

  const { data, error } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        role,
        full_name: fullName,
      },
    })

  if (error) {
    throw error
  }

  const userId = data.user.id

  // Ensure the profile row reflects the role and a completed, active account
  // regardless of what the signup trigger defaulted to.
  const { error: profileError } = await admin
    .from('profiles')
    .upsert(
      {
        id: userId,
        email,
        full_name: fullName,
        role,
        account_status: 'active',
        email_verified: true,
        onboarding_completed: true,
      },
      { onConflict: 'id' }
    )

  if (profileError) {
    throw profileError
  }

  return userId
}

export async function seed({ url, serviceRoleKey }) {
  if (!url || !serviceRoleKey) {
    throw new Error(
      'seed() requires a Supabase url and service role key.'
    )
  }

  const admin = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })

  const studentId = await createUser(admin, {
    email: seededCredentials.student.email,
    password: seededCredentials.student.password,
    role: 'student',
    fullName: 'E2E Student',
  })

  const employerId = await createUser(admin, {
    email: seededCredentials.employer.email,
    password: seededCredentials.employer.password,
    role: 'employer',
    fullName: 'E2E Employer',
  })

  const adminId = await createUser(admin, {
    email: seededCredentials.admin.email,
    password: seededCredentials.admin.password,
    role: 'admin',
    fullName: 'E2E Admin',
  })

  // A second student who has already applied, so the employer pipeline spec
  // is independent of the student apply/withdraw spec.
  const applicantId = await createUser(admin, {
    email: seededCredentials.applicant.email,
    password: seededCredentials.applicant.password,
    role: 'student',
    fullName: 'E2E Applicant',
  })

  // Ensure platform settings allow browsing and withdrawal for the flows.
  await admin
    .from('platform_settings')
    .update({
      maintenance_mode: false,
      allow_public_internship_browsing: true,
      application_withdrawal_enabled: true,
    })
    .eq('id', 1)

  // Student profile so recommendations / apply flows have data.
  const { error: studentProfileError } = await admin
    .from('student_profiles')
    .upsert(
      {
        user_id: studentId,
        college: 'E2E Institute of Technology',
        degree: 'BTech',
        bio: 'Automated e2e student fixture.',
        skills: ['React', 'JavaScript', 'CSS'],
        preferred_categories: ['Engineering'],
        preferred_work_modes: ['remote'],
      },
      { onConflict: 'user_id' }
    )

  if (studentProfileError) {
    throw studentProfileError
  }

  // Approved company owned by the employer.
  const { data: company, error: companyError } =
    await admin
      .from('companies')
      .insert({
        owner_id: employerId,
        name: seededData.companyName,
        slug: seededData.companySlug,
        status: 'approved',
        verified_at: new Date().toISOString(),
      })
      .select('id')
      .single()

  if (companyError) {
    throw companyError
  }

  // Approved, non-expired internship to apply to.
  const {
    data: internship,
    error: internshipError,
  } = await admin
    .from('internships')
    .insert({
      employer_id: employerId,
      company_id: company.id,
      title: seededData.internshipTitle,
      category: 'Engineering',
      location: 'Remote',
      work_mode: 'remote',
      compensation_type: 'paid',
      stipend_min: 15000,
      stipend_max: 25000,
      duration_months: 6,
      description: INTERNSHIP_DESCRIPTION,
      skills_required: ['React', 'JavaScript'],
      deadline: futureDate(30),
      status: 'approved',
      published_at: new Date().toISOString(),
    })
    .select('id')
    .single()

  if (internshipError) {
    throw internshipError
  }

  // Pre-existing application from the second student for the employer flow.
  const {
    data: application,
    error: applicationError,
  } = await admin
    .from('applications')
    .insert({
      internship_id: internship.id,
      student_id: applicantId,
      status: 'applied',
      cover_letter:
        'Automated e2e applicant fixture.',
    })
    .select('id')
    .single()

  if (applicationError) {
    throw applicationError
  }

  return {
    studentId,
    applicantId,
    employerId,
    adminId,
    companyId: company.id,
    internshipId: internship.id,
    applicationId: application.id,
  }
}
