import {
  AlertCircle,
  EyeOff,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react'

import {
  useEffect,
  useState,
} from 'react'

import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'

import InternshipCard from '../components/InternshipCard'

import {
  DashboardShell,
} from '../components/Layout'

import {
  EmptyState,
  Skeleton,
} from '../components/UI'

import {
  studentNav,
} from '../lib/dashboardNav'

import {
  RECOMMENDATION_DISCLAIMER,
} from '../lib/recommendationRules'

import {
  clearRecommendationFeedback,
  getStudentRecommendations,
  hideRecommendation,
  submitRecommendationFeedback,
} from '../lib/recommendationsApi'

const MATCH_LEVEL_STYLES = {
  strong: {
    label: 'Strong match',
    className:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  },
  good: {
    label: 'Good match',
    className:
      'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300',
  },
  fair: {
    label: 'Fair match',
    className:
      'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  },
  low: {
    label: 'Low match',
    className:
      'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
}

function MatchExplanation({ internship }) {
  const level =
    MATCH_LEVEL_STYLES[
      internship.recommendationMatchLevel
    ] || MATCH_LEVEL_STYLES.low

  const missingSkills =
    internship.recommendationMissingSkills || []

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
      <span
        className={`badge ${level.className}`}
      >
        {internship.recommendationScore}% ·{' '}
        {level.label}
      </span>

      {(internship.recommendationReasons || [])
        .slice(0, 3)
        .map((reason) => (
          <span
            key={reason}
            className="badge bg-slate-100 dark:bg-slate-800"
          >
            {reason}
          </span>
        ))}

      {missingSkills.length > 0 && (
        <span className="badge bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
          Missing:{' '}
          {missingSkills
            .slice(0, 3)
            .join(', ')}
          {missingSkills.length > 3
            ? ` +${missingSkills.length - 3}`
            : ''}
        </span>
      )}
    </div>
  )
}

function RecommendationActions({
  internship,
  onHide,
  onNotRelevant,
  onHelpful,
  busy,
}) {
  const isHelpful =
    internship.recommendationFeedback ===
    'helpful'

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={() => onHelpful(internship)}
        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
          isHelpful
            ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
            : 'hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
        aria-pressed={isHelpful}
      >
        <ThumbsUp className="h-3.5 w-3.5" />
        {isHelpful ? 'Helpful' : 'Helpful'}
      </button>

      <button
        type="button"
        disabled={busy}
        onClick={() =>
          onNotRelevant(internship)
        }
        className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-800"
      >
        <ThumbsDown className="h-3.5 w-3.5" />
        Not relevant
      </button>

      <button
        type="button"
        disabled={busy}
        onClick={() => onHide(internship)}
        className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-800"
      >
        <EyeOff className="h-3.5 w-3.5" />
        Hide
      </button>
    </div>
  )
}

export default function StudentRecommendations() {
  const [recommendations, setRecommendations] =
    useState([])

  const [hasPreferences, setHasPreferences] =
    useState(true)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  async function loadRecommendations() {
    try {
      setLoading(true)
      setError('')

      const result =
        await getStudentRecommendations()

      setRecommendations(result.recommendations)
      setHasPreferences(result.hasPreferences)
    } catch (loadError) {
      console.error(
        'Unable to load recommendations:',
        loadError
      )
      setError(
        loadError?.message ||
          'Unable to load recommendations.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadRecommendations()
  }, [])

  function removeLocally(internshipId) {
    setRecommendations((current) =>
      current.filter(
        (item) =>
          String(item.id) !==
          String(internshipId)
      )
    )
  }

  async function handleDismiss(
    internship,
    feedback,
    label
  ) {
    const internshipId = String(internship.id)
    setBusyId(internshipId)

    try {
      if (feedback === 'hidden') {
        await hideRecommendation(internshipId)
      } else {
        await submitRecommendationFeedback(
          internshipId,
          feedback
        )
      }

      removeLocally(internshipId)

      toast.success(label, {
        // Offer a quick undo so a misclick is recoverable.
        duration: 5000,
      })
    } catch (actionError) {
      toast.error(
        actionError?.message ||
          'Unable to update this recommendation.'
      )
    } finally {
      setBusyId('')
    }
  }

  async function handleHelpful(internship) {
    const internshipId = String(internship.id)
    const alreadyHelpful =
      internship.recommendationFeedback ===
      'helpful'

    setBusyId(internshipId)

    try {
      if (alreadyHelpful) {
        await clearRecommendationFeedback(
          internshipId
        )
      } else {
        await submitRecommendationFeedback(
          internshipId,
          'helpful'
        )
      }

      setRecommendations((current) =>
        current.map((item) =>
          String(item.id) === internshipId
            ? {
                ...item,
                recommendationFeedback:
                  alreadyHelpful
                    ? null
                    : 'helpful',
              }
            : item
        )
      )
    } catch (actionError) {
      toast.error(
        actionError?.message ||
          'Unable to save your feedback.'
      )
    } finally {
      setBusyId('')
    }
  }

  return (
    <DashboardShell
      title="Recommended internships"
      navItems={studentNav}
    >
      <section className="mb-6 rounded-3xl border bg-white p-6 shadow-sm dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-brand-600">
              <Sparkles className="h-4 w-4" />
              Personalized matches
            </div>

            <h1 className="mt-3 text-2xl font-black">
              Internships matched to your profile
            </h1>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Matches are ranked from your skills,
              preferred categories, locations, work
              modes, and availability.
            </p>

            <p className="mt-2 text-xs leading-5 text-slate-400">
              {RECOMMENDATION_DISCLAIMER}
            </p>
          </div>

          <Link
            to="/student/settings"
            className="btn-secondary"
          >
            Update preferences
          </Link>
        </div>
      </section>

      {loading && (
        <div className="grid gap-5 xl:grid-cols-2">
          <Skeleton />
          <Skeleton />
          <Skeleton />
          <Skeleton />
        </div>
      )}

      {!loading && error && (
        <EmptyState
          title="Unable to load recommendations"
          text={error}
          action={
            <button
              type="button"
              className="btn-primary"
              onClick={() =>
                loadRecommendations()
              }
            >
              Try again
            </button>
          }
        />
      )}

      {!loading &&
        !error &&
        !hasPreferences && (
          <EmptyState
            title="Complete your preferences"
            text="Add skills, categories, locations, and work modes to generate better internship recommendations."
            action={
              <Link
                to="/student/settings"
                className="btn-primary"
              >
                Update profile
              </Link>
            }
          />
        )}

      {!loading &&
        !error &&
        hasPreferences &&
        recommendations.length === 0 && (
          <EmptyState
            title="No strong matches yet"
            text="No approved internships currently match your profile. Browse all internships or broaden your preferences."
            action={
              <Link
                to="/internships"
                className="btn-primary"
              >
                Browse internships
              </Link>
            }
          />
        )}

      {!loading &&
        !error &&
        recommendations.length > 0 && (
          <div className="grid gap-5 xl:grid-cols-2">
            {recommendations.map(
              (internship) => (
                <div
                  key={internship.id}
                  className="space-y-3"
                >
                  <MatchExplanation
                    internship={internship}
                  />

                  <InternshipCard
                    item={internship}
                  />

                  <RecommendationActions
                    internship={internship}
                    busy={
                      busyId ===
                      String(internship.id)
                    }
                    onHelpful={handleHelpful}
                    onNotRelevant={(item) =>
                      handleDismiss(
                        item,
                        'not_relevant',
                        'Thanks — we will show fewer like this.'
                      )
                    }
                    onHide={(item) =>
                      handleDismiss(
                        item,
                        'hidden',
                        'Hidden from your recommendations.'
                      )
                    }
                  />
                </div>
              )
            )}
          </div>
        )}

      {!loading &&
        !error &&
        recommendations.length > 0 && (
          <section className="mt-6 rounded-3xl border border-blue-200 bg-blue-50 p-5 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-300">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />

              <p>
                Showing internships that match your
                profile first. You can still browse
                all approved listings from the
                internships page.
              </p>
            </div>
          </section>
        )}
    </DashboardShell>
  )
}
