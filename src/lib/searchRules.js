// Pure internship-search filter logic.
//
// This module owns the canonical filter state and its (de)serialization to URL
// query parameters, so the search page stays shareable and back/forward-button
// correct. It is framework free and fully unit tested; the network query lives
// in internshipsApi.searchInternships.

export const WORK_MODES = ['remote', 'hybrid', 'onsite']

export const SORT_OPTIONS = [
  'latest',
  'stipend',
  'featured',
]

export const DEFAULT_PAGE_SIZE = 12

export const DEFAULT_FILTERS = Object.freeze({
  q: '',
  category: '',
  workModes: [],
  location: '',
  skills: [],
  minStipend: null,
  maxDuration: null,
  startAfter: null,
  industry: '',
  verifiedOnly: false,
  sort: 'latest',
  page: 1,
})

// Works with a URLSearchParams instance or a plain object of string values.
function readParam(params, key) {
  if (!params) {
    return null
  }

  if (typeof params.get === 'function') {
    return params.get(key)
  }

  const value = params[key]
  return value === undefined ? null : value
}

function cleanText(value) {
  return String(value ?? '').trim()
}

function parseList(value) {
  const seen = new Set()
  const result = []

  for (const entry of cleanText(value).split(',')) {
    const trimmed = entry.trim()

    if (!trimmed) {
      continue
    }

    // De-duplicate case-insensitively, keeping the first spelling.
    const key = trimmed.toLowerCase()

    if (seen.has(key)) {
      continue
    }

    seen.add(key)
    result.push(trimmed)
  }

  return result
}

function parsePositiveInt(value) {
  const text = cleanText(value)

  if (text === '') {
    return null
  }

  const numeric = Number(text)

  if (
    !Number.isFinite(numeric) ||
    numeric < 0 ||
    !Number.isInteger(numeric)
  ) {
    return null
  }

  return numeric
}

function parseIsoDate(value) {
  const text = cleanText(value)

  // Accept only YYYY-MM-DD to keep the query and URL predictable.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return null
  }

  const date = new Date(`${text}T00:00:00Z`)

  return Number.isNaN(date.getTime())
    ? null
    : text
}

export function parseFilters(params) {
  const workModes = parseList(
    readParam(params, 'mode')
  ).filter((mode) => WORK_MODES.includes(mode))

  const sortRaw = cleanText(
    readParam(params, 'sort')
  )

  const sort = SORT_OPTIONS.includes(sortRaw)
    ? sortRaw
    : 'latest'

  const pageRaw = parsePositiveInt(
    readParam(params, 'page')
  )

  const verifiedRaw = cleanText(
    readParam(params, 'verified')
  ).toLowerCase()

  const maxDuration = parsePositiveInt(
    readParam(params, 'maxDuration')
  )

  return {
    q: cleanText(readParam(params, 'q')),
    category: cleanText(
      readParam(params, 'category')
    ),
    workModes,
    location: cleanText(
      readParam(params, 'loc')
    ),
    skills: parseList(readParam(params, 'skills')),
    minStipend: parsePositiveInt(
      readParam(params, 'minStipend')
    ),
    maxDuration:
      maxDuration && maxDuration > 0
        ? maxDuration
        : null,
    startAfter: parseIsoDate(
      readParam(params, 'startAfter')
    ),
    industry: cleanText(
      readParam(params, 'industry')
    ),
    verifiedOnly:
      verifiedRaw === '1' ||
      verifiedRaw === 'true',
    sort,
    page: pageRaw && pageRaw > 0 ? pageRaw : 1,
  }
}

// Produces a plain object with only the non-default params, suitable for
// React Router's setSearchParams. Keeps shared URLs short and clean.
export function serializeFilters(filters) {
  const state = { ...DEFAULT_FILTERS, ...filters }
  const params = {}

  if (cleanText(state.q)) {
    params.q = cleanText(state.q)
  }

  if (cleanText(state.category)) {
    params.category = cleanText(state.category)
  }

  if (state.workModes && state.workModes.length > 0) {
    params.mode = state.workModes.join(',')
  }

  if (cleanText(state.location)) {
    params.loc = cleanText(state.location)
  }

  if (state.skills && state.skills.length > 0) {
    params.skills = state.skills.join(',')
  }

  if (
    state.minStipend !== null &&
    state.minStipend !== undefined
  ) {
    params.minStipend = String(state.minStipend)
  }

  if (
    state.maxDuration !== null &&
    state.maxDuration !== undefined
  ) {
    params.maxDuration = String(state.maxDuration)
  }

  if (state.startAfter) {
    params.startAfter = state.startAfter
  }

  if (cleanText(state.industry)) {
    params.industry = cleanText(state.industry)
  }

  if (state.verifiedOnly) {
    params.verified = '1'
  }

  if (state.sort && state.sort !== 'latest') {
    params.sort = state.sort
  }

  if (state.page && state.page > 1) {
    params.page = String(state.page)
  }

  return params
}

// True when any discovery filter (not sort/page) is active.
export function hasActiveFilters(filters) {
  const state = { ...DEFAULT_FILTERS, ...filters }

  return Boolean(
    cleanText(state.q) ||
      cleanText(state.category) ||
      (state.workModes && state.workModes.length) ||
      cleanText(state.location) ||
      (state.skills && state.skills.length) ||
      state.minStipend !== null ||
      state.maxDuration !== null ||
      state.startAfter ||
      cleanText(state.industry) ||
      state.verifiedOnly
  )
}

export function getPageCount(total, pageSize = DEFAULT_PAGE_SIZE) {
  const safeTotal = Math.max(Number(total) || 0, 0)
  const safeSize = Math.max(
    Number(pageSize) || DEFAULT_PAGE_SIZE,
    1
  )

  return Math.max(
    Math.ceil(safeTotal / safeSize),
    1
  )
}

export function clampPage(page, pageCount) {
  const safePage = Math.max(
    Math.floor(Number(page) || 1),
    1
  )

  return Math.min(
    safePage,
    Math.max(Number(pageCount) || 1, 1)
  )
}

// Zero-based inclusive range for a Supabase .range(from, to) call.
export function getRange(page, pageSize = DEFAULT_PAGE_SIZE) {
  const safePage = Math.max(
    Math.floor(Number(page) || 1),
    1
  )
  const safeSize = Math.max(
    Number(pageSize) || DEFAULT_PAGE_SIZE,
    1
  )

  const from = (safePage - 1) * safeSize

  return {
    from,
    to: from + safeSize - 1,
  }
}
