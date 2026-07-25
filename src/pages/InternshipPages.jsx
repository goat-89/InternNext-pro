import {
  useEffect,
  useMemo,
  useState,
} from 'react'

import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom'

import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Search,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react'

import toast from 'react-hot-toast'

import InternshipCard from '../components/InternshipCard'

import {
  EmptyState,
  Section,
} from '../components/UI'

import { useApp } from '../context/AppContext'
import { useAuth } from '../context/AuthContext'

import {
  applyToInternship,
  getMyApplicationForInternship,
} from '../lib/applicationsApi'

import {
  getInternshipFacets,
  getPublicInternshipById,
  getPublicInternships,
  searchInternships,
} from '../lib/internshipsApi'

import { trackEvent } from '../lib/analytics'

import {
  DEFAULT_PAGE_SIZE,
  WORK_MODES,
  getPageCount,
  hasActiveFilters,
  parseFilters,
  serializeFilters,
} from '../lib/searchRules'

const WORK_MODE_LABELS = {
  remote: 'Remote',
  hybrid: 'Hybrid',
  onsite: 'On-site',
}

function normalizeRelation(value) {
  if (Array.isArray(value)) {
    return value[0] || null
  }

  return value || null
}

function normalizeWorkMode(value) {
  const normalized = String(
    value || ''
  ).toLowerCase()

  if (normalized === 'onsite') {
    return 'Onsite'
  }

  if (normalized === 'hybrid') {
    return 'Hybrid'
  }

  if (normalized === 'remote') {
    return 'Remote'
  }

  return value || 'Not specified'
}

function prepareInternship(record) {
  const company = normalizeRelation(
    record?.companies
  )

  const companyName =
    company?.name ||
    'Company not available'

  return {
    ...record,
    companies: company,
    company: companyName,

    logo:
      companyName
        .slice(0, 2)
        .toUpperCase() || 'IN',

    mode: normalizeWorkMode(
      record?.work_mode
    ),

    duration: record?.duration_months
      ? `${record.duration_months} months`
      : 'Not specified',

    stipend: Number(
      record?.stipend_min || 0
    ),

    skills: Array.isArray(
      record?.skills_required
    )
      ? record.skills_required
      : [],

    responsibilities: Array.isArray(
      record?.responsibilities
    )
      ? record.responsibilities
      : record?.responsibilities || [],

    eligibility: Array.isArray(
      record?.eligibility
    )
      ? record.eligibility
      : record?.eligibility || [],

    perks: Array.isArray(record?.perks)
      ? record.perks
      : record?.perks || [],

    screening: Array.isArray(
      record?.screening_steps
    )
      ? record.screening_steps
      : record?.screening_steps || [],

    posted: record?.published_at
      ? new Date(
          record.published_at
        ).toLocaleDateString()
      : 'Recently',
  }
}

export function Internships() {
  const [searchParams, setSearchParams] =
    useSearchParams()

  const filters = useMemo(
    () => parseFilters(searchParams),
    [searchParams]
  )

  const [result, setResult] = useState({
    rows: [],
    total: 0,
    page: 1,
    pageSize: DEFAULT_PAGE_SIZE,
  })

  const [facets, setFacets] = useState({
    categories: [],
    industries: [],
    workModes: [],
    maxStipend: 0,
  })

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadNonce, setReloadNonce] =
    useState(0)
  const [keywordInput, setKeywordInput] =
    useState(filters.q)

  // Filter options load once.
  useEffect(() => {
    let active = true

    getInternshipFacets()
      .then((data) => {
        if (active) {
          setFacets(data)
        }
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [])

  // Results reload whenever the URL-driven filters change.
  useEffect(() => {
    let active = true

    setLoading(true)
    setError('')

    searchInternships(filters)
      .then((data) => {
        if (active) {
          setResult(data)
          void trackEvent('internship_search', {
            results: data?.total || 0,
            page: filters.page || 1,
          })
        }
      })
      .catch((loadError) => {
        console.error(
          'Unable to load internships:',
          loadError
        )
        if (active) {
          setError(
            loadError?.message ||
              'Unable to load internships.'
          )
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [filters, reloadNonce])

  // Keep the keyword box in sync when filters change externally.
  useEffect(() => {
    setKeywordInput(filters.q)
  }, [filters.q])

  function commitFilters(
    patch,
    { resetPage = true } = {}
  ) {
    const next = { ...filters, ...patch }

    if (resetPage && !('page' in patch)) {
      next.page = 1
    }

    setSearchParams(serializeFilters(next))
  }

  // Debounce the keyword input into the URL.
  useEffect(() => {
    if (keywordInput === filters.q) {
      return undefined
    }

    const handle = setTimeout(() => {
      commitFilters({ q: keywordInput })
    }, 400)

    return () => clearTimeout(handle)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keywordInput])

  function toggleWorkMode(modeValue) {
    const set = new Set(filters.workModes)

    if (set.has(modeValue)) {
      set.delete(modeValue)
    } else {
      set.add(modeValue)
    }

    commitFilters({ workModes: [...set] })
  }

  function commitNumber(field, raw) {
    const value = String(raw ?? '').trim()

    if (value === '') {
      commitFilters({ [field]: null })
      return
    }

    const parsed = Math.max(
      parseInt(value, 10) || 0,
      0
    )

    commitFilters({ [field]: parsed })
  }

  function clearFilters() {
    setKeywordInput('')
    setSearchParams({})
  }

  const pageCount = getPageCount(
    result.total,
    result.pageSize
  )
  const currentPage = Math.min(
    filters.page,
    pageCount
  )
  const rows = result.rows.map(prepareInternship)
  const filtersActive = hasActiveFilters(filters)

  return (
    <Section
      eyebrow="Opportunity marketplace"
      title="Find your next internship"
    >
      <div className="mb-6 grid gap-3 lg:grid-cols-[1fr_220px]">
        <div className="relative">
          <Search
            className="absolute left-4 top-3.5 text-slate-400"
            size={20}
          />

          <input
            value={keywordInput}
            onChange={(event) =>
              setKeywordInput(event.target.value)
            }
            className="input pl-12"
            placeholder="Search role, category, or location"
          />
        </div>

        <select
          className="input"
          value={filters.sort}
          onChange={(event) =>
            commitFilters({
              sort: event.target.value,
            })
          }
        >
          <option value="latest">Latest</option>
          <option value="stipend">
            Highest stipend
          </option>
          <option value="featured">
            Featured first
          </option>
        </select>
      </div>

      <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside className="card h-fit space-y-5 lg:sticky lg:top-24">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-black">
              <SlidersHorizontal size={18} />
              Filters
            </div>

            {filtersActive && (
              <button
                type="button"
                className="flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
                onClick={clearFilters}
              >
                <X className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
          </div>

          <FilterBlock label="Category">
            <select
              className="input"
              value={filters.category}
              onChange={(event) =>
                commitFilters({
                  category: event.target.value,
                })
              }
            >
              <option value="">
                All categories
              </option>
              {facets.categories.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </FilterBlock>

          <FilterBlock label="Work mode">
            <div className="space-y-2">
              {WORK_MODES.map((modeValue) => (
                <label
                  key={modeValue}
                  className="flex items-center gap-2 text-sm"
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={filters.workModes.includes(
                      modeValue
                    )}
                    onChange={() =>
                      toggleWorkMode(modeValue)
                    }
                  />
                  {WORK_MODE_LABELS[modeValue]}
                </label>
              ))}
            </div>
          </FilterBlock>

          <FilterBlock label="Location">
            <input
              key={`loc-${filters.location}`}
              className="input"
              defaultValue={filters.location}
              placeholder="City or Remote"
              onBlur={(event) =>
                commitFilters({
                  location:
                    event.target.value.trim(),
                })
              }
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.target.blur()
                }
              }}
            />
          </FilterBlock>

          <FilterBlock label="Skills">
            <input
              key={`skills-${filters.skills.join(',')}`}
              className="input"
              defaultValue={filters.skills.join(
                ', '
              )}
              placeholder="React, Figma"
              onBlur={(event) =>
                commitFilters({
                  skills: event.target.value
                    .split(',')
                    .map((skill) => skill.trim())
                    .filter(Boolean),
                })
              }
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.target.blur()
                }
              }}
            />
          </FilterBlock>

          <div className="grid grid-cols-2 gap-3">
            <FilterBlock label="Min stipend">
              <input
                key={`min-${filters.minStipend}`}
                type="number"
                min="0"
                className="input"
                defaultValue={
                  filters.minStipend ?? ''
                }
                placeholder="0"
                onBlur={(event) =>
                  commitNumber(
                    'minStipend',
                    event.target.value
                  )
                }
              />
            </FilterBlock>

            <FilterBlock label="Max months">
              <input
                key={`dur-${filters.maxDuration}`}
                type="number"
                min="1"
                className="input"
                defaultValue={
                  filters.maxDuration ?? ''
                }
                placeholder="Any"
                onBlur={(event) =>
                  commitNumber(
                    'maxDuration',
                    event.target.value
                  )
                }
              />
            </FilterBlock>
          </div>

          <FilterBlock label="Starts on or after">
            <input
              type="date"
              className="input"
              value={filters.startAfter ?? ''}
              onChange={(event) =>
                commitFilters({
                  startAfter:
                    event.target.value || null,
                })
              }
            />
          </FilterBlock>

          {facets.industries.length > 0 && (
            <FilterBlock label="Industry">
              <select
                className="input"
                value={filters.industry}
                onChange={(event) =>
                  commitFilters({
                    industry:
                      event.target.value,
                  })
                }
              >
                <option value="">
                  All industries
                </option>
                {facets.industries.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </FilterBlock>
          )}

          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={filters.verifiedOnly}
              onChange={(event) =>
                commitFilters({
                  verifiedOnly:
                    event.target.checked,
                })
              }
            />
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Verified companies only
          </label>
        </aside>

        <div>
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm text-slate-500">
              <b className="text-slate-900 dark:text-white">
                {result.total}
              </b>{' '}
              internship
              {result.total === 1 ? '' : 's'} found
            </p>

            {pageCount > 1 && (
              <p className="text-sm text-slate-500">
                Page {currentPage} of {pageCount}
              </p>
            )}
          </div>

          {loading ? (
            <div className="grid gap-5 xl:grid-cols-2">
              {Array.from({ length: 6 }).map(
                (_, index) => (
                  <div
                    key={index}
                    className="card h-72 animate-pulse bg-slate-100 dark:bg-slate-900"
                  />
                )
              )}
            </div>
          ) : error ? (
            <>
              <EmptyState
                title="Unable to load internships"
                text={error}
              />
              <div className="mt-5 text-center">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() =>
                    setReloadNonce(
                      (value) => value + 1
                    )
                  }
                >
                  Try again
                </button>
              </div>
            </>
          ) : rows.length === 0 ? (
            <EmptyState
              title="No internships found"
              text="No approved internships match your filters. Try broadening or clearing them."
              action={
                filtersActive ? (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={clearFilters}
                  >
                    Clear filters
                  </button>
                ) : null
              }
            />
          ) : (
            <>
              <div className="grid gap-5 xl:grid-cols-2">
                {rows.map((item) => (
                  <InternshipCard
                    key={item.id}
                    item={item}
                  />
                ))}
              </div>

              {pageCount > 1 && (
                <div className="mt-8 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={currentPage <= 1}
                    onClick={() =>
                      commitFilters(
                        {
                          page: currentPage - 1,
                        },
                        { resetPage: false }
                      )
                    }
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </button>

                  <span className="text-sm font-semibold text-slate-500">
                    {currentPage} / {pageCount}
                  </span>

                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={
                      currentPage >= pageCount
                    }
                    onClick={() =>
                      commitFilters(
                        {
                          page: currentPage + 1,
                        },
                        { resetPage: false }
                      )
                    }
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </Section>
  )
}

function FilterBlock({ label, children }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-bold">
        {label}
      </label>
      {children}
    </div>
  )
}

export function InternshipDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const app = useApp()

  const {
    user,
    profile,
  } = useAuth()

  const [item, setItem] =
    useState(null)

  const [similar, setSimilar] =
    useState([])

  const [loading, setLoading] =
    useState(true)

  const [error, setError] =
    useState('')

  const [application, setApplication] =
    useState(null)

  const [applicationLoading, setApplicationLoading] =
    useState(false)

  const [applying, setApplying] =
    useState(false)

  const saved = Array.isArray(app?.saved)
    ? app.saved
    : []

  useEffect(() => {
    let active = true

    async function loadInternship() {
      if (!id) {
        setItem(null)
        setSimilar([])
        setLoading(false)
        return
      }

      try {
        setLoading(true)
        setError('')

        const [record, allRecords] =
          await Promise.all([
            getPublicInternshipById(id),
            getPublicInternships(),
          ])

        if (!active) {
          return
        }

        if (!record) {
          setItem(null)
          setSimilar([])
          return
        }

        const prepared =
          prepareInternship(record)

        setItem(prepared)

        setSimilar(
          allRecords
            .filter(
              (candidate) =>
                String(candidate.id) !==
                  String(record.id) &&
                candidate.category ===
                  record.category
            )
            .slice(0, 3)
            .map(prepareInternship)
        )
      } catch (loadError) {
        console.error(
          'Unable to load internship:',
          loadError
        )

        if (active) {
          setItem(null)
          setSimilar([])
          setError(
            loadError?.message ||
              'Unable to load internship.'
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void loadInternship()

    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    let active = true

    async function loadApplication() {
      if (
        !user ||
        profile?.role !== 'student' ||
        !id
      ) {
        if (active) {
          setApplication(null)
          setApplicationLoading(false)
        }

        return
      }

      try {
        setApplicationLoading(true)

        const existingApplication =
          await getMyApplicationForInternship(
            id
          )

        if (active) {
          setApplication(
            existingApplication
          )
        }
      } catch (loadError) {
        console.error(
          'Unable to check application:',
          loadError
        )

        if (active) {
          setApplication(null)
        }
      } finally {
        if (active) {
          setApplicationLoading(false)
        }
      }
    }

    void loadApplication()

    return () => {
      active = false
    }
  }, [id, user?.id, profile?.role])

  async function handleApply() {
    if (!item?.id) {
      toast.error(
        'Internship details are not available.'
      )
      return
    }

    if (!user) {
      toast.error(
        'Sign in as a student to apply.'
      )

      navigate('/login/student', {
        state: {
          from: `/internships/${item.id}`,
        },
      })

      return
    }

    if (profile?.role !== 'student') {
      toast.error(
        'Only student accounts can apply for internships.'
      )
      return
    }

    if (!profile.onboarding_completed) {
      toast.error(
        'Complete student onboarding before applying.'
      )
      navigate('/onboarding/student')
      return
    }

    if (application) {
      toast.error(
        'You already applied for this internship.'
      )
      return
    }

    try {
      setApplying(true)

      const createdApplication =
        await applyToInternship({
          internshipId: item.id,
          resumePath: null,
          coverLetter: '',
          screeningAnswers: {},
        })

      setApplication(
        createdApplication
      )

      void trackEvent(
        'application_submitted',
        {
          category: item.category || '',
          work_mode: item.work_mode || '',
        },
        { role: 'student' }
      )

      toast.success(
        'Application submitted successfully.'
      )
    } catch (applyError) {
      console.error(
        'Application submission failed:',
        applyError
      )

      toast.error(
        applyError?.message ||
          'Unable to submit your application.'
      )
    } finally {
      setApplying(false)
    }
  }

  async function handleSave() {
    if (
      typeof app?.toggleSave !==
      'function'
    ) {
      return
    }

    await app.toggleSave(item.id)
  }

  async function handleShare() {
    try {
      await navigator.clipboard.writeText(
        window.location.href
      )

      toast.success('Link copied')
    } catch {
      toast.error(
        'Unable to copy the link.'
      )
    }
  }

  function formatStipend() {
    if (
      item.compensation_type ===
      'unpaid'
    ) {
      return 'Unpaid'
    }

    const minimum = Number(
      item.stipend_min || 0
    )

    const maximum = Number(
      item.stipend_max || 0
    )

    if (!minimum && !maximum) {
      return 'Not disclosed'
    }

    if (
      maximum &&
      maximum !== minimum
    ) {
      return `₹${minimum.toLocaleString()}–₹${maximum.toLocaleString()}`
    }

    return `₹${(
      minimum || maximum
    ).toLocaleString()}`
  }

  if (loading) {
    return (
      <div className="container-app py-10">
        <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
          <div className="space-y-6">
            <div className="card h-72 animate-pulse bg-slate-100 dark:bg-slate-900" />
            <div className="card h-52 animate-pulse bg-slate-100 dark:bg-slate-900" />
            <div className="card h-52 animate-pulse bg-slate-100 dark:bg-slate-900" />
          </div>

          <div className="card h-64 animate-pulse bg-slate-100 dark:bg-slate-900" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="container-app py-16">
        <EmptyState
          title="Unable to load internship"
          text={error}
        />

        <div className="mt-6 text-center">
          <button
            type="button"
            className="btn-primary"
            onClick={() =>
              window.location.reload()
            }
          >
            Try again
          </button>
        </div>
      </div>
    )
  }

  if (!item) {
    return (
      <div className="container-app py-16">
        <EmptyState
          title="Internship not found"
          text="This internship may be unavailable, expired, or awaiting approval."
        />

        <div className="mt-6 text-center">
          <Link
            to="/internships"
            className="btn-primary"
          >
            Browse internships
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="container-app py-10">
      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="card">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="badge bg-brand-50 text-brand-700">
                  {item.category ||
                    'Internship'}
                </span>

                <h1 className="mt-4 text-3xl font-black">
                  {item.title}
                </h1>

                <p className="mt-2 text-lg text-slate-500">
                  {item.company} ·{' '}
                  {item.location} ·{' '}
                  {item.mode}
                </p>
              </div>

              <div className="grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-xl font-black text-brand-700">
                {item.logo}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                [
                  'Stipend',
                  formatStipend(),
                ],
                [
                  'Duration',
                  item.duration,
                ],
                [
                  'Openings',
                  item.openings || 1,
                ],
                [
                  'Deadline',
                  item.deadline
                    ? new Date(
                        `${item.deadline}T00:00:00`
                      ).toLocaleDateString()
                    : 'Not specified',
                ],
              ].map(
                ([label, value]) => (
                  <div key={label}>
                    <p className="text-xs text-slate-500">
                      {label}
                    </p>

                    <p className="mt-1 font-bold">
                      {value}
                    </p>
                  </div>
                )
              )}
            </div>
          </div>

          <DetailSection
            title="About the role"
            content={item.description}
          />

          <DetailSection
            title="Responsibilities"
            content={
              item.responsibilities
            }
          />

          <DetailSection
            title="Eligibility"
            content={item.eligibility}
          />

          <DetailSection
            title="Required skills"
            content={item.skills}
          />

          <DetailSection
            title="Preferred skills"
            content={
              item.preferred_skills
            }
          />

          <DetailSection
            title="Perks"
            content={item.perks}
          />

          <DetailSection
            title="Screening process"
            content={item.screening}
          />

          {item.companies && (
            <section className="card">
              <h2 className="text-xl font-black">
                About {item.company}
              </h2>

              <p className="mt-4 text-slate-600 dark:text-slate-300">
                {item.companies
                  .description ||
                  'Company information is not available.'}
              </p>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <p>
                  <b>Industry:</b>{' '}
                  {item.companies
                    .industry ||
                    'Not specified'}
                </p>

                <p>
                  <b>Company size:</b>{' '}
                  {item.companies
                    .company_size ||
                    'Not specified'}
                </p>

                <p>
                  <b>Headquarters:</b>{' '}
                  {item.companies
                    .headquarters ||
                    'Not specified'}
                </p>

                {item.companies.website && (
                  <a
                    href={
                      item.companies
                        .website
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-brand-600 hover:underline"
                  >
                    Visit company website
                  </a>
                )}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:h-fit">
          <div className="card">
            <button
              type="button"
              onClick={handleApply}
              disabled={
                applying ||
                applicationLoading ||
                Boolean(application)
              }
              className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-60"
            >
              {applicationLoading
                ? 'Checking application…'
                : applying
                  ? 'Submitting application…'
                  : application
                    ? formatApplicationStatus(
                        application.status
                      )
                    : 'Apply now'}
            </button>

            <button
              type="button"
              onClick={handleSave}
              className="btn-secondary mt-3 w-full"
            >
              <Bookmark size={18} />

              {saved.includes(
                String(item.id)
              )
                ? 'Saved'
                : 'Save internship'}
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="btn-secondary mt-3 w-full"
            >
              <Share2 size={18} />
              Share
            </button>

            <p className="mt-5 text-center text-xs text-slate-500">
              Applications are tracked in your dashboard.
            </p>
          </div>
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-5 text-2xl font-black">
            Similar internships
          </h2>

          <div className="grid gap-5 lg:grid-cols-3">
            {similar.map(
              (internship) => (
                <InternshipCard
                  item={internship}
                  key={internship.id}
                />
              )
            )}
          </div>
        </section>
      )}
    </div>
  )
}

function formatApplicationStatus(status) {
  const labels = {
    applied: 'Application submitted',
    under_review: 'Under review',
    shortlisted: 'Shortlisted',
    interview_scheduled:
      'Interview scheduled',
    selected: 'Selected',
    rejected: 'Not selected',
    withdrawn: 'Application withdrawn',
  }

  return (
    labels[status] ||
    'Application submitted'
  )
}

function DetailSection({
  title,
  content,
}) {
  const hasArrayContent =
    Array.isArray(content)

  const isEmpty =
    content == null ||
    content === '' ||
    (hasArrayContent &&
      content.length === 0)

  if (isEmpty) {
    return null
  }

  return (
    <section className="card">
      <h2 className="text-xl font-black">
        {title}
      </h2>

      {hasArrayContent ? (
        <ul className="mt-4 space-y-2">
          {content.map(
            (value, index) => (
              <li
                className="flex gap-2 text-slate-600 dark:text-slate-300"
                key={`${value}-${index}`}
              >
                <CheckCircle2
                  className="mt-0.5 shrink-0 text-emerald-600"
                  size={18}
                />

                {value}
              </li>
            )
          )}
        </ul>
      ) : (
        <p className="mt-4 whitespace-pre-line text-slate-600 dark:text-slate-300">
          {content}
        </p>
      )}
    </section>
  )
}
