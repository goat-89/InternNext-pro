import { supabase } from './supabase'
import {
  DEFAULT_PAGE_SIZE,
  getRange,
} from './searchRules'

const publicInternshipSelect = `
  id,
  title,
  department,
  category,
  location,
  work_mode,
  experience_level,
  duration_months,
  compensation_type,
  stipend_min,
  stipend_max,
  currency,
  stipend_period,
  openings,
  skills_required,
  preferred_skills,
  description,
  responsibilities,
  eligibility,
  perks,
  screening_steps,
  start_date,
  deadline,
  status,
  featured,
  featured_until,
  published_at,
  created_at,
  companies (
    id,
    name,
    slug,
    description,
    industry,
    company_size,
    website,
    headquarters,
    logo_path
  )
`

function getTodayDate() {
  const now = new Date()
  const localDate = new Date(
    now.getTime() -
      now.getTimezoneOffset() * 60000
  )

  return localDate
    .toISOString()
    .slice(0, 10)
}

export async function getPublicInternships({
  query = '',
  category = '',
  mode = '',
  featured = false,
  limit = 100,
} = {}) {
  let request = supabase
    .from('internships')
    .select(publicInternshipSelect)
    .eq('status', 'approved')
    .gte('deadline', getTodayDate())
    .order('featured', {
      ascending: false,
    })
    .order('published_at', {
      ascending: false,
    })
    .limit(limit)

  if (category) {
    request = request.eq(
      'category',
      category
    )
  }

  if (mode) {
    request = request.eq(
      'work_mode',
      mode
    )
  }

  if (featured) {
    request = request.eq(
      'featured',
      true
    )
  }

  const normalizedQuery = query.trim()

  if (normalizedQuery) {
    request = request.or(
      `title.ilike.%${normalizedQuery}%,location.ilike.%${normalizedQuery}%,category.ilike.%${normalizedQuery}%`
    )
  }

  const { data, error } = await request

  if (error) {
    throw error
  }

  return data ?? []
}

export async function getPublicInternshipById(
  internshipId
) {
  if (!internshipId) {
    return null
  }

  const { data, error } = await supabase
    .from('internships')
    .select(publicInternshipSelect)
    .eq('id', internshipId)
    .eq('status', 'approved')
    .gte('deadline', getTodayDate())
    .maybeSingle()

  if (error) {
    throw error
  }

  return data
}

// Company relation must be inner-joined so industry / verified filters apply.
const searchInternshipSelect = `
  id,
  title,
  department,
  category,
  location,
  work_mode,
  experience_level,
  duration_months,
  compensation_type,
  stipend_min,
  stipend_max,
  currency,
  stipend_period,
  openings,
  skills_required,
  preferred_skills,
  description,
  start_date,
  deadline,
  status,
  featured,
  featured_until,
  published_at,
  created_at,
  companies!inner (
    id,
    name,
    slug,
    industry,
    company_size,
    website,
    headquarters,
    logo_path,
    status,
    verified_at
  )
`

// PostgREST `or()` uses commas and parentheses as delimiters; strip characters
// that would break the filter string before interpolating a user keyword.
function sanitizeKeyword(value) {
  return String(value ?? '')
    .replace(/[,()*%]/g, ' ')
    .trim()
}

// Server-side internship discovery with filtering, sorting, and pagination.
// Returns { rows, total, page, pageSize } so the browser never loads the full
// table.
export async function searchInternships(filters = {}) {
  const {
    q = '',
    category = '',
    workModes = [],
    location = '',
    skills = [],
    minStipend = null,
    maxDuration = null,
    startAfter = null,
    industry = '',
    verifiedOnly = false,
    sort = 'latest',
    page = 1,
  } = filters

  const pageSize = DEFAULT_PAGE_SIZE
  const { from, to } = getRange(page, pageSize)

  let request = supabase
    .from('internships')
    .select(searchInternshipSelect, {
      count: 'exact',
    })
    .eq('status', 'approved')
    .gte('deadline', getTodayDate())

  const keyword = sanitizeKeyword(q)

  if (keyword) {
    request = request.or(
      `title.ilike.%${keyword}%,location.ilike.%${keyword}%,category.ilike.%${keyword}%,department.ilike.%${keyword}%`
    )
  }

  if (category) {
    request = request.eq('category', category)
  }

  if (
    Array.isArray(workModes) &&
    workModes.length > 0
  ) {
    request = request.in('work_mode', workModes)
  }

  if (String(location).trim()) {
    request = request.ilike(
      'location',
      `%${String(location).trim()}%`
    )
  }

  if (Array.isArray(skills) && skills.length > 0) {
    request = request.overlaps(
      'skills_required',
      skills
    )
  }

  if (minStipend !== null && minStipend !== undefined) {
    request = request.gte('stipend_max', minStipend)
  }

  if (
    maxDuration !== null &&
    maxDuration !== undefined
  ) {
    request = request.lte(
      'duration_months',
      maxDuration
    )
  }

  if (startAfter) {
    request = request.gte('start_date', startAfter)
  }

  if (industry) {
    request = request.eq(
      'companies.industry',
      industry
    )
  }

  if (verifiedOnly) {
    request = request.eq(
      'companies.status',
      'approved'
    )
  }

  if (sort === 'stipend') {
    request = request.order('stipend_max', {
      ascending: false,
      nullsFirst: false,
    })
  } else if (sort === 'featured') {
    request = request
      .order('featured', { ascending: false })
      .order('published_at', { ascending: false })
  } else {
    request = request.order('published_at', {
      ascending: false,
    })
  }

  request = request.range(from, to)

  const { data, error, count } = await request

  if (error) {
    throw error
  }

  return {
    rows: data ?? [],
    total: count ?? 0,
    page,
    pageSize,
  }
}

// Distinct filter options for the search sidebar.
export async function getInternshipFacets() {
  const { data, error } = await supabase.rpc(
    'get_internship_facets'
  )

  if (error) {
    throw error
  }

  return {
    categories: Array.isArray(data?.categories)
      ? data.categories
      : [],
    industries: Array.isArray(data?.industries)
      ? data.industries
      : [],
    workModes: Array.isArray(data?.work_modes)
      ? data.work_modes
      : [],
    maxStipend: Number(data?.max_stipend || 0),
  }
}
