import { supabase } from './supabase'
import { getPublicInternships } from './internshipsApi'
import { rankRecommendations } from './recommendationRules'
import { calculateProfileStrengthScore } from './profileStrengthRules'

function normalizeRelation(value) {
  if (Array.isArray(value)) {
    return value[0] || null
  }

  return value || null
}

function normalizeArray(value) {
  return Array.isArray(value)
    ? value
    : []
}

function prepareInternship(record) {
  const company =
    normalizeRelation(record.companies)

  const companyName =
    company?.name ||
    'Company not available'

  const workMode =
    String(record.work_mode || '')
      .toLowerCase()

  return {
    ...record,

    companies: company,

    company: companyName,

    logo:
      companyName
        .slice(0, 2)
        .toUpperCase() || 'IN',

    mode:
      workMode === 'remote'
        ? 'Remote'
        : workMode === 'hybrid'
          ? 'Hybrid'
          : workMode === 'onsite'
            ? 'Onsite'
            : 'Not specified',

    duration: record.duration_months
      ? `${record.duration_months} months`
      : 'Not specified',

    stipend: Number(
      record.stipend_min || 0
    ),

    skills: normalizeArray(
      record.skills_required
    ),

    posted: record.published_at
      ? new Date(
          record.published_at
        ).toLocaleDateString()
      : 'Recently',
  }
}

export async function getStudentDashboardData() {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) {
    throw userError
  }

  if (!user) {
    throw new Error(
      'You must sign in as a student.'
    )
  }

  const [
    profileResult,
    applicationsResult,
    savedResult,
    studentProfileResult,
    publicInternships,
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('full_name, phone')
      .eq('id', user.id)
      .maybeSingle(),

    supabase
      .from('applications')
      .select(`
        id,
        internship_id,
        status,
        created_at,
        internships (
          id,
          title,
          location,
          work_mode,
          companies (
            id,
            name
          )
        )
      `)
      .eq('student_id', user.id)
      .order('created_at', {
        ascending: false,
      }),

    supabase
      .from('saved_internships')
      .select(
        'internship_id',
        {
          count: 'exact',
          head: true,
        }
      )
      .eq('student_id', user.id),

    supabase
      .from('student_profiles')
      .select(`
        college,
        degree,
        bio,
        skills,
        preferred_categories,
        preferred_locations,
        preferred_work_modes,
        portfolio_url,
        github_url,
        linkedin_url,
        primary_resume_path,
        projects,
        experience,
        certifications,
        achievements,
        languages,
        career_interests
      `)
      .eq('user_id', user.id)
      .maybeSingle(),

    getPublicInternships(),
  ])

  if (applicationsResult.error) {
    throw applicationsResult.error
  }

  if (savedResult.error) {
    throw savedResult.error
  }

  if (studentProfileResult.error) {
    throw studentProfileResult.error
  }

  const applications =
    applicationsResult.data ?? []

  const studentProfile =
    studentProfileResult.data

  const appliedInternshipIds =
    applications.map(
      (application) =>
        String(
          application.internship_id
        )
    )

  // Shared, explainable ranking engine (same logic as the recommendations
  // page) limited to the top three matches for the dashboard preview.
  const recommendations =
    rankRecommendations(
      publicInternships,
      studentProfile,
      {
        excludeIds: appliedInternshipIds,
        limit: 3,
      }
    ).map((internship) =>
      prepareInternship(internship)
    )

  const interviewCount =
    applications.filter(
      (application) =>
        application.status ===
        'interview_scheduled'
    ).length

  const selectedCount =
    applications.filter(
      (application) =>
        application.status ===
        'selected'
    ).length

  return {
    stats: {
      applications:
        applications.length,

      saved:
        savedResult.count ?? 0,

      interviews:
        interviewCount,

      selected:
        selectedCount,
    },

    recentApplications:
      applications.slice(0, 5),

    recommendations,

    profileStrength:
      calculateProfileStrengthScore({
        ...(studentProfile || {}),
        full_name:
          profileResult.data?.full_name,
        phone: profileResult.data?.phone,
      }),

    studentProfile,
  }
}