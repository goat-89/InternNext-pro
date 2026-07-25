import {
  CalendarDays,
  CheckSquare,
  ExternalLink,
  FileText,
  GitCompare,
  Loader,
  LoaderCircle,
  MoveRight,
  Square,
  Star,
  UserRound,
  X,
} from 'lucide-react'

import {
  useEffect,
  useMemo,
  useState,
} from 'react'

import toast from 'react-hot-toast'

import {
  DashboardShell,
} from '../components/Layout'

import {
  EmptyState,
  Skeleton,
} from '../components/UI'

import {
  employerNav,
} from '../lib/dashboardNav'

import {
  ATS_STAGES,
  ATS_STAGE_KEYS,
  buildComparisonRows,
  getStageLabel,
  groupByStage,
} from '../lib/atsRules'

import {
  createApplicantResumeSignedUrl,
  getEmployerApplicants,
  updateEmployerApplicationStatus,
} from '../lib/employerApplicantsApi'

import {
  getApplicantCareerProfile,
  getApplicationEvents,
  getApplicationReviews,
  bulkUpdateApplicationStatus,
  setApplicationReview,
} from '../lib/employerAtsApi'

import {
  getInterviewScorecard,
  submitInterviewScorecard,
} from '../lib/employerApplicantsApi'

import {
  SCORECARD_RECOMMENDATIONS,
} from '../lib/interviewRules'

const RECOMMENDATION_LABELS = {
  strong_yes: 'Strong yes',
  yes: 'Yes',
  maybe: 'Maybe',
  no: 'No',
}

function formatDate(value) {
  if (!value) {
    return 'Not scheduled'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return String(value)
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function RatingStars({
  value = 0,
  onChange,
  large = false,
}) {
  const interactive =
    typeof onChange === 'function'

  const sizeClass = large
    ? 'h-6 w-6'
    : 'h-4 w-4'

  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= value
        const StarIcon = (
          <Star
            className={`${sizeClass} ${
              filled
                ? 'fill-amber-400 text-amber-400'
                : 'text-slate-300 dark:text-slate-600'
            }`}
          />
        )

        if (!interactive) {
          return (
            <span key={star}>{StarIcon}</span>
          )
        }

        return (
          <button
            key={star}
            type="button"
            aria-label={`Rate ${star} of 5`}
            onClick={() =>
              onChange(star === value ? 0 : star)
            }
            className="rounded transition hover:scale-110"
          >
            {StarIcon}
          </button>
        )
      })}
    </div>
  )
}

function TagPills({ tags }) {
  if (!Array.isArray(tags) || tags.length === 0) {
    return null
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <span
          key={tag}
          className="badge bg-indigo-50 text-xs text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300"
        >
          {tag}
        </span>
      ))}
    </div>
  )
}

function CandidateCard({
  application,
  review,
  stage,
  nextStatus,
  selected,
  updating,
  onToggleSelect,
  onOpen,
  onMoveNext,
}) {
  const student = application.student || {}
  const internship = application.internship || {}

  return (
    <article
      className={`rounded-2xl border bg-white p-4 shadow-sm dark:bg-slate-950 ${
        selected
          ? 'border-brand-500 ring-1 ring-brand-500'
          : ''
      }`}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          aria-label={
            selected
              ? 'Deselect candidate'
              : 'Select candidate'
          }
          onClick={() =>
            onToggleSelect(application.id)
          }
          className="mt-0.5 text-slate-400 hover:text-brand-600"
        >
          {selected ? (
            <CheckSquare className="h-5 w-5 text-brand-600" />
          ) : (
            <Square className="h-5 w-5" />
          )}
        </button>

        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950/40">
          <UserRound className="h-5 w-5" />
        </span>

        <div className="min-w-0 flex-1">
          <h3 className="truncate font-black">
            {student.full_name || 'Applicant'}
          </h3>

          <p className="mt-0.5 truncate text-xs font-semibold text-slate-500">
            {internship.title || 'Internship'}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <RatingStars value={review?.rating || 0} />

        {student.resume_path && (
          <span className="flex items-center gap-1 text-xs text-slate-400">
            <FileText className="h-3.5 w-3.5" />
            Resume
          </span>
        )}
      </div>

      {review?.tags?.length > 0 && (
        <div className="mt-3">
          <TagPills tags={review.tags} />
        </div>
      )}

      <p className="mt-3 text-xs text-slate-500">
        Applied {formatDate(application.created_at)}
      </p>

      {stage === 'interview_scheduled' &&
        application.interview_at && (
          <p className="mt-1 flex items-center gap-1 text-xs text-brand-700">
            <CalendarDays className="h-3.5 w-3.5" />
            {formatDate(application.interview_at)}
          </p>
        )}

      <div className="mt-4 grid gap-2">
        <button
          type="button"
          className="btn-secondary justify-center text-sm"
          onClick={() => onOpen(application)}
        >
          Review candidate
        </button>

        {nextStatus && (
          <button
            type="button"
            className="btn-secondary justify-center text-sm"
            disabled={updating}
            onClick={() =>
              onMoveNext(application, nextStatus)
            }
          >
            {updating ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <MoveRight className="h-4 w-4" />
            )}
            Move to {getStageLabel(nextStatus)}
          </button>
        )}
      </div>
    </article>
  )
}

function Drawer({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-2xl dark:bg-slate-900">
        <div className="sticky top-0 flex items-center justify-between gap-3 border-b bg-white px-6 py-4 dark:bg-slate-900">
          <h2 className="text-lg font-black">
            {title}
          </h2>

          <button
            type="button"
            aria-label="Close"
            className="rounded-xl p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 px-6 py-5">
          {children}
        </div>
      </div>
    </div>
  )
}

function ReviewDrawer({
  application,
  review,
  onClose,
  onSaved,
}) {
  const student = application.student || {}

  const [rating, setRating] = useState(
    review?.rating || 0
  )
  const [tagsText, setTagsText] = useState(
    (review?.tags || []).join(', ')
  )
  const [note, setNote] = useState(
    review?.internalNote || ''
  )
  const [saving, setSaving] = useState(false)

  const [career, setCareer] = useState(null)
  const [events, setEvents] = useState([])
  const [loadingExtras, setLoadingExtras] =
    useState(true)
  const [resumeBusy, setResumeBusy] =
    useState(false)

  const [scorecardRating, setScorecardRating] =
    useState(0)
  const [recommendation, setRecommendation] =
    useState('')
  const [strengths, setStrengths] = useState('')
  const [concerns, setConcerns] = useState('')
  const [savingScorecard, setSavingScorecard] =
    useState(false)

  useEffect(() => {
    let active = true

    async function loadExtras() {
      setLoadingExtras(true)

      try {
        const [
          careerResult,
          eventResult,
          scorecardResult,
        ] = await Promise.all([
          getApplicantCareerProfile(
            student.id
          ).catch(() => null),
          getApplicationEvents(
            application.id
          ).catch(() => []),
          getInterviewScorecard(
            application.id
          ).catch(() => null),
        ])

        if (active) {
          setCareer(careerResult)
          setEvents(eventResult)

          if (scorecardResult) {
            setScorecardRating(
              scorecardResult.rating || 0
            )
            setRecommendation(
              scorecardResult.recommendation ||
                ''
            )
            setStrengths(
              scorecardResult.strengths || ''
            )
            setConcerns(
              scorecardResult.concerns || ''
            )
          }
        }
      } finally {
        if (active) {
          setLoadingExtras(false)
        }
      }
    }

    void loadExtras()

    return () => {
      active = false
    }
  }, [application.id, student.id])

  async function handleSave() {
    if (saving) {
      return
    }

    try {
      setSaving(true)

      const tags = tagsText
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean)

      await setApplicationReview(application.id, {
        rating,
        tags,
        internalNote: note,
      })

      onSaved(application.id, {
        rating,
        tags,
        internalNote: note,
      })

      toast.success('Review saved.')
    } catch (saveError) {
      toast.error(
        saveError?.message ||
          'Unable to save the review.'
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleSaveScorecard() {
    if (savingScorecard) {
      return
    }

    try {
      setSavingScorecard(true)

      await submitInterviewScorecard(
        application.id,
        {
          rating: scorecardRating,
          recommendation:
            recommendation || null,
          strengths,
          concerns,
        }
      )

      toast.success('Scorecard saved.')
    } catch (scorecardError) {
      toast.error(
        scorecardError?.message ||
          'Unable to save the scorecard.'
      )
    } finally {
      setSavingScorecard(false)
    }
  }

  async function handleOpenResume() {
    if (resumeBusy) {
      return
    }

    try {
      setResumeBusy(true)

      const url =
        await createApplicantResumeSignedUrl(
          application.id,
          600
        )

      if (url) {
        window.open(
          url,
          '_blank',
          'noopener,noreferrer'
        )
      }
    } catch (resumeError) {
      toast.error(
        resumeError?.message ||
          'Unable to open the resume.'
      )
    } finally {
      setResumeBusy(false)
    }
  }

  return (
    <Drawer
      title={student.full_name || 'Candidate'}
      onClose={onClose}
    >
      <div className="space-y-6">
        <div>
          <p className="text-sm font-semibold text-slate-500">
            {application.internship?.title}
          </p>
          <span className="mt-1 inline-block badge bg-slate-100 dark:bg-slate-800">
            {getStageLabel(application.status)}
          </span>
        </div>

        {(student.college ||
          student.degree) && (
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {[student.college, student.degree]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}

        {student.skills?.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {student.skills.map((skill) => (
              <span
                key={skill}
                className="badge bg-slate-100 text-xs dark:bg-slate-800"
              >
                {skill}
              </span>
            ))}
          </div>
        )}

        {student.resume_path && (
          <button
            type="button"
            className="btn-secondary"
            disabled={resumeBusy}
            onClick={handleOpenResume}
          >
            {resumeBusy ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <ExternalLink className="h-4 w-4" />
            )}
            Open resume
          </button>
        )}

        {/* Private review — never visible to the student. */}
        <section className="rounded-2xl border p-4">
          <h3 className="flex items-center gap-2 font-black">
            Private review
            <span className="badge bg-amber-100 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              Employer only
            </span>
          </h3>

          <div className="mt-4 space-y-4">
            <div>
              <span className="mb-1 block text-xs font-bold text-slate-500">
                Rating
              </span>
              <RatingStars
                value={rating}
                onChange={setRating}
                large
              />
            </div>

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-500">
                Tags (comma separated)
              </span>
              <input
                className="input"
                value={tagsText}
                onChange={(event) =>
                  setTagsText(event.target.value)
                }
                placeholder="Strong communicator, Backend, Local"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-500">
                Internal note
              </span>
              <textarea
                className="input min-h-24 resize-y"
                value={note}
                maxLength={4000}
                onChange={(event) =>
                  setNote(event.target.value)
                }
                placeholder="Notes visible only to your team."
              />
            </label>

            <button
              type="button"
              className="btn-primary"
              disabled={saving}
              onClick={handleSave}
            >
              {saving ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : null}
              Save review
            </button>
          </div>
        </section>

        {/* Interview scorecard — employer only, never visible to the student. */}
        <section className="rounded-2xl border p-4">
          <h3 className="flex items-center gap-2 font-black">
            Interview scorecard
            <span className="badge bg-amber-100 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              Employer only
            </span>
          </h3>

          <div className="mt-4 space-y-4">
            <div>
              <span className="mb-1 block text-xs font-bold text-slate-500">
                Interview rating
              </span>
              <RatingStars
                value={scorecardRating}
                onChange={setScorecardRating}
                large
              />
            </div>

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-500">
                Recommendation
              </span>
              <select
                className="input"
                value={recommendation}
                onChange={(event) =>
                  setRecommendation(
                    event.target.value
                  )
                }
              >
                <option value="">
                  No recommendation
                </option>
                {SCORECARD_RECOMMENDATIONS.map(
                  (value) => (
                    <option
                      key={value}
                      value={value}
                    >
                      {RECOMMENDATION_LABELS[
                        value
                      ] || value}
                    </option>
                  )
                )}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-500">
                Strengths
              </span>
              <textarea
                className="input min-h-20 resize-y"
                value={strengths}
                maxLength={4000}
                onChange={(event) =>
                  setStrengths(
                    event.target.value
                  )
                }
                placeholder="What went well in the interview."
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-500">
                Concerns
              </span>
              <textarea
                className="input min-h-20 resize-y"
                value={concerns}
                maxLength={4000}
                onChange={(event) =>
                  setConcerns(event.target.value)
                }
                placeholder="Any concerns or follow-ups."
              />
            </label>

            <button
              type="button"
              className="btn-primary"
              disabled={savingScorecard}
              onClick={handleSaveScorecard}
            >
              {savingScorecard ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : null}
              Save scorecard
            </button>
          </div>
        </section>

        {/* Extended career profile via the visibility-enforced RPC. */}
        <section className="rounded-2xl border p-4">
          <h3 className="font-black">
            Career profile
          </h3>

          {loadingExtras ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-slate-500">
              <Loader className="h-4 w-4 animate-spin" />
              Loading…
            </p>
          ) : !career || career.shared === false ? (
            <p className="mt-3 text-sm text-slate-500">
              This candidate has not shared an
              extended career profile.
            </p>
          ) : (
            <CareerProfileView career={career} />
          )}
        </section>

        {/* Status audit trail. */}
        <section className="rounded-2xl border p-4">
          <h3 className="font-black">
            Status history
          </h3>

          {events.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              No status changes recorded yet.
            </p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {events.map((event) => (
                <li
                  key={event.id}
                  className="flex items-center justify-between gap-2"
                >
                  <span>
                    {getStageLabel(
                      event.from_status
                    )}{' '}
                    →{' '}
                    <span className="font-semibold">
                      {getStageLabel(
                        event.to_status
                      )}
                    </span>
                  </span>
                  <span className="text-xs text-slate-400">
                    {formatDate(event.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Drawer>
  )
}

function CareerProfileView({ career }) {
  const sections = [
    ['Projects', career.projects, 'title'],
    ['Experience', career.experience, 'title'],
    [
      'Certifications',
      career.certifications,
      'title',
    ],
    ['Achievements', career.achievements, 'title'],
    ['Languages', career.languages, 'name'],
  ]

  return (
    <div className="mt-3 space-y-4">
      {sections.map(([label, items, key]) =>
        Array.isArray(items) &&
        items.length > 0 ? (
          <div key={label}>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
              {label}
            </p>
            <ul className="mt-1 space-y-1 text-sm">
              {items.map((item, index) => (
                <li key={index}>
                  {item[key] || '—'}
                  {item.organization
                    ? ` · ${item.organization}`
                    : ''}
                  {item.proficiency
                    ? ` · ${item.proficiency}`
                    : ''}
                </li>
              ))}
            </ul>
          </div>
        ) : null
      )}

      {career.careerInterests?.length > 0 && (
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Career interests
          </p>
          <p className="mt-1 text-sm">
            {career.careerInterests.join(', ')}
          </p>
        </div>
      )}
    </div>
  )
}

function CompareDrawer({ rows, onClose }) {
  return (
    <Drawer
      title={`Compare ${rows.length} candidates`}
      onClose={onClose}
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-slate-400">
              <th className="py-2 pr-3">Field</th>
              {rows.map((row) => (
                <th
                  key={row.applicationId}
                  className="py-2 pr-3"
                >
                  {row.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            <CompareRow
              label="Stage"
              rows={rows}
              render={(row) => row.stageLabel}
            />
            <CompareRow
              label="Rating"
              rows={rows}
              render={(row) => (
                <RatingStars value={row.rating} />
              )}
            />
            <CompareRow
              label="Skill match"
              rows={rows}
              render={(row) =>
                `${row.skillMatch.matched}/${row.skillMatch.total} (${row.skillMatch.percent}%)`
              }
            />
            <CompareRow
              label="Education"
              rows={rows}
              render={(row) =>
                [row.college, row.degree]
                  .filter(Boolean)
                  .join(', ') || '—'
              }
            />
            <CompareRow
              label="Tags"
              rows={rows}
              render={(row) =>
                row.tags.length > 0
                  ? row.tags.join(', ')
                  : '—'
              }
            />
            <CompareRow
              label="Resume"
              rows={rows}
              render={(row) =>
                row.hasResume ? 'Yes' : 'No'
              }
            />
          </tbody>
        </table>
      </div>
    </Drawer>
  )
}

function CompareRow({ label, rows, render }) {
  return (
    <tr>
      <td className="py-3 pr-3 align-top text-xs font-bold uppercase tracking-wide text-slate-400">
        {label}
      </td>
      {rows.map((row) => (
        <td
          key={row.applicationId}
          className="py-3 pr-3 align-top"
        >
          {render(row)}
        </td>
      ))}
    </tr>
  )
}

function getNextStatus(status) {
  const index = ATS_STAGE_KEYS.indexOf(status)

  if (index < 0 || index >= ATS_STAGE_KEYS.length - 1) {
    return null
  }

  return ATS_STAGE_KEYS[index + 1]
}

export default function EmployerPipeline() {
  const [applications, setApplications] = useState(
    []
  )
  const [reviews, setReviews] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [updatingId, setUpdatingId] = useState('')
  const [selected, setSelected] = useState(
    () => new Set()
  )
  const [bulkStatus, setBulkStatus] =
    useState('shortlisted')
  const [bulkBusy, setBulkBusy] = useState(false)
  const [drawer, setDrawer] = useState(null)

  async function loadPipeline() {
    try {
      setLoading(true)
      setError('')

      const rows = await getEmployerApplicants()
      setApplications(rows)

      const reviewMap =
        await getApplicationReviews(
          rows.map((row) => row.id)
        )
      setReviews(reviewMap)
    } catch (loadError) {
      console.error(
        'Unable to load candidate pipeline:',
        loadError
      )
      setError(
        loadError?.message ||
          'Unable to load candidate pipeline.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadPipeline()
  }, [])

  const grouped = useMemo(
    () => groupByStage(applications),
    [applications]
  )

  const visibleCount = useMemo(
    () =>
      ATS_STAGE_KEYS.reduce(
        (total, key) =>
          total + (grouped[key]?.length || 0),
        0
      ),
    [grouped]
  )

  function toggleSelect(id) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  function clearSelection() {
    setSelected(new Set())
  }

  function applyLocalStatus(ids, status) {
    const idSet = new Set(ids)
    setApplications((current) =>
      current.map((item) =>
        idSet.has(item.id)
          ? { ...item, status }
          : item
      )
    )
  }

  async function changeStatus(
    application,
    nextStatus
  ) {
    if (
      !nextStatus ||
      nextStatus === application.status ||
      updatingId
    ) {
      return
    }

    const previousStatus = application.status
    setUpdatingId(application.id)
    applyLocalStatus(
      [application.id],
      nextStatus
    )

    try {
      await updateEmployerApplicationStatus(
        application.id,
        nextStatus
      )
      toast.success(
        `Moved to ${getStageLabel(nextStatus)}.`
      )
    } catch (updateError) {
      applyLocalStatus(
        [application.id],
        previousStatus
      )
      toast.error(
        updateError?.message ||
          'Unable to update candidate status.'
      )
    } finally {
      setUpdatingId('')
    }
  }

  async function handleBulkMove() {
    const ids = [...selected]

    if (ids.length === 0 || bulkBusy) {
      return
    }

    try {
      setBulkBusy(true)

      const count =
        await bulkUpdateApplicationStatus(
          ids,
          bulkStatus
        )

      applyLocalStatus(ids, bulkStatus)
      clearSelection()

      toast.success(
        `Moved ${count} candidate${
          count === 1 ? '' : 's'
        } to ${getStageLabel(bulkStatus)}.`
      )
    } catch (bulkError) {
      toast.error(
        bulkError?.message ||
          'Unable to move candidates.'
      )
    } finally {
      setBulkBusy(false)
    }
  }

  const selectedApplications = useMemo(
    () =>
      applications.filter((application) =>
        selected.has(application.id)
      ),
    [applications, selected]
  )

  function handleReviewSaved(applicationId, next) {
    setReviews((current) => ({
      ...current,
      [applicationId]: {
        rating: next.rating,
        tags: next.tags,
        internalNote: next.internalNote,
        updatedAt: new Date().toISOString(),
      },
    }))
  }

  return (
    <DashboardShell
      title="Candidate pipeline"
      navItems={employerNav}
    >
      <section className="mb-6 rounded-3xl border bg-white p-6 shadow-sm dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-black uppercase tracking-wider text-brand-600">
              Applicant tracking
            </p>
            <h1 className="mt-2 text-2xl font-black">
              Candidate pipeline
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Rate and tag candidates, keep private
              notes, move applicants through stages,
              and compare shortlists. Reviews are
              never visible to applicants.
            </p>
          </div>

          <div className="rounded-2xl bg-slate-100 px-4 py-3 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {visibleCount} active candidate
            {visibleCount === 1 ? '' : 's'}
          </div>
        </div>
      </section>

      {selected.size > 0 && (
        <section className="sticky top-20 z-30 mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-brand-300 bg-brand-50 p-4 shadow-sm dark:border-brand-800 dark:bg-brand-950/40">
          <span className="font-bold text-brand-800 dark:text-brand-200">
            {selected.size} selected
          </span>

          <div className="flex items-center gap-2">
            <select
              className="input h-10 w-auto text-sm"
              value={bulkStatus}
              onChange={(event) =>
                setBulkStatus(event.target.value)
              }
            >
              {ATS_STAGES.map((stage) => (
                <option
                  key={stage.key}
                  value={stage.key}
                >
                  {stage.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="btn-primary text-sm"
              disabled={bulkBusy}
              onClick={handleBulkMove}
            >
              {bulkBusy ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : (
                <MoveRight className="h-4 w-4" />
              )}
              Move selected
            </button>
          </div>

          <button
            type="button"
            className="btn-secondary text-sm"
            disabled={selected.size < 2}
            onClick={() =>
              setDrawer({ type: 'compare' })
            }
          >
            <GitCompare className="h-4 w-4" />
            Compare
          </button>

          <button
            type="button"
            className="btn-secondary text-sm"
            onClick={clearSelection}
          >
            Clear
          </button>
        </section>
      )}

      {loading && (
        <div className="grid gap-5 lg:grid-cols-3">
          <Skeleton />
          <Skeleton />
          <Skeleton />
        </div>
      )}

      {!loading && error && (
        <EmptyState
          title="Unable to load pipeline"
          text={error}
          action={
            <button
              type="button"
              className="btn-primary"
              onClick={() => loadPipeline()}
            >
              Try again
            </button>
          }
        />
      )}

      {!loading &&
        !error &&
        visibleCount === 0 && (
          <EmptyState
            title="No candidates in pipeline"
            text="Applications for your internships will appear here as candidates apply."
          />
        )}

      {!loading &&
        !error &&
        visibleCount > 0 && (
          <div className="grid gap-5 xl:grid-cols-3 2xl:grid-cols-6">
            {ATS_STAGES.map((stage) => (
              <section
                key={stage.key}
                className="rounded-3xl border bg-slate-50 p-4 dark:bg-slate-900/60"
              >
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 className="font-black">
                    {stage.label}
                  </h2>
                  <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-slate-500 dark:bg-slate-800">
                    {grouped[stage.key].length}
                  </span>
                </div>

                <div className="space-y-3">
                  {grouped[stage.key].map(
                    (application) => (
                      <CandidateCard
                        key={application.id}
                        application={application}
                        review={
                          reviews[application.id]
                        }
                        stage={stage.key}
                        nextStatus={getNextStatus(
                          stage.key
                        )}
                        selected={selected.has(
                          application.id
                        )}
                        updating={
                          updatingId ===
                          application.id
                        }
                        onToggleSelect={
                          toggleSelect
                        }
                        onOpen={(app) =>
                          setDrawer({
                            type: 'detail',
                            application: app,
                          })
                        }
                        onMoveNext={changeStatus}
                      />
                    )
                  )}

                  {grouped[stage.key].length ===
                    0 && (
                    <div className="rounded-2xl border border-dashed bg-white p-4 text-center text-sm text-slate-400 dark:bg-slate-950">
                      No candidates
                    </div>
                  )}
                </div>
              </section>
            ))}
          </div>
        )}

      {drawer?.type === 'detail' && (
        <ReviewDrawer
          application={drawer.application}
          review={
            reviews[drawer.application.id]
          }
          onClose={() => setDrawer(null)}
          onSaved={handleReviewSaved}
        />
      )}

      {drawer?.type === 'compare' && (
        <CompareDrawer
          rows={buildComparisonRows(
            selectedApplications,
            reviews
          )}
          onClose={() => setDrawer(null)}
        />
      )}
    </DashboardShell>
  )
}
