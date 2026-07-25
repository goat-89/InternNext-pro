import {
  useEffect,
  useState,
} from 'react'

import {
  AlertTriangle,
  BadgeCheck,
  ExternalLink,
  FileText,
  Info,
  LoaderCircle,
  ShieldCheck,
} from 'lucide-react'

import toast from 'react-hot-toast'

import { DashboardShell } from '../components/Layout'
import {
  EmptyState,
  Skeleton,
} from '../components/UI'

import { adminNav } from '../lib/dashboardNav'

import {
  createAdminVerificationDocSignedUrl,
  getVerificationQueue,
  reviewCompanyVerification,
} from '../lib/adminVerificationApi'

import {
  REQUESTABLE_LEVELS,
  RISK_BAND_LABELS,
  getRequestStatusLabel,
  getVerificationLevelLabel,
} from '../lib/verificationRules'

const STATUS_FILTERS = [
  ['submitted', 'Awaiting review'],
  ['changes_requested', 'Changes requested'],
  ['approved', 'Approved'],
  ['rejected', 'Rejected'],
  ['all', 'All'],
]

const BAND_STYLES = {
  low: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
  medium:
    'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  high: 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300',
}

const SEVERITY_DOT = {
  low: 'bg-slate-400',
  medium: 'bg-amber-500',
  high: 'bg-rose-500',
}

function RiskPanel({ risk }) {
  if (!risk) {
    return null
  }

  return (
    <div className="rounded-2xl border p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 font-black">
          <ShieldCheck className="h-4 w-4 text-brand-600" />
          Review signals
        </div>
        <span
          className={`badge ${
            BAND_STYLES[risk.band] ||
            BAND_STYLES.low
          }`}
        >
          {RISK_BAND_LABELS[risk.band] ||
            'Review'}
        </span>
      </div>

      <p className="mt-2 text-xs text-slate-500">
        {risk.summary}
      </p>

      {risk.signals.length > 0 && (
        <ul className="mt-3 space-y-2">
          {risk.signals.map((signal) => (
            <li
              key={signal.key}
              className="flex gap-2 text-sm"
            >
              <span
                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                  SEVERITY_DOT[signal.severity] ||
                  SEVERITY_DOT.low
                }`}
              />
              <span>
                <span className="font-semibold">
                  {signal.label}
                </span>
                <span className="mt-0.5 block text-xs text-slate-500">
                  {signal.explanation}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-3 flex items-start gap-1.5 text-xs text-slate-400">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Signals are review aids, not decisions.
        Always confirm the attached documents.
      </p>
    </div>
  )
}

function RequestCard({ request, onReviewed }) {
  const company = request.company || {}

  const [level, setLevel] = useState(
    request.requested_level || 'basic'
  )
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState('')
  const [docBusy, setDocBusy] = useState('')

  async function handleOpenDocument(doc) {
    if (docBusy) {
      return
    }

    try {
      setDocBusy(doc.path)
      const url =
        await createAdminVerificationDocSignedUrl(
          doc.path,
          600
        )
      if (url) {
        window.open(
          url,
          '_blank',
          'noopener,noreferrer'
        )
      }
    } catch (docError) {
      toast.error(
        docError?.message ||
          'Unable to open the document.'
      )
    } finally {
      setDocBusy('')
    }
  }

  async function handleReview(decision) {
    if (busy) {
      return
    }

    if (
      decision !== 'approve' &&
      !note.trim()
    ) {
      toast.error(
        'Add a note explaining this decision.'
      )
      return
    }

    try {
      setBusy(decision)
      await reviewCompanyVerification({
        requestId: request.id,
        decision,
        level,
        note: note.trim(),
      })
      toast.success('Decision recorded.')
      onReviewed(request.id)
    } catch (reviewError) {
      toast.error(
        reviewError?.message ||
          'Unable to record the decision.'
      )
    } finally {
      setBusy('')
    }
  }

  return (
    <article className="card space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">
            {company.name || 'Company'}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Requesting{' '}
            <span className="font-semibold">
              {getVerificationLevelLabel(
                request.requested_level
              )}
            </span>{' '}
            · current{' '}
            {getVerificationLevelLabel(
              company.verification_level
            )}
          </p>
        </div>

        <span className="badge bg-slate-100 dark:bg-slate-800">
          {getRequestStatusLabel(request.status)}
        </span>
      </div>

      <div className="grid gap-2 text-sm text-slate-600 dark:text-slate-300 sm:grid-cols-2">
        {company.website && (
          <span className="truncate">
            🌐 {company.website}
          </span>
        )}
        {company.business_email && (
          <span className="truncate">
            ✉️ {company.business_email}
          </span>
        )}
        {(company.gst_number ||
          company.registration_number) && (
          <span className="truncate">
            🧾{' '}
            {company.gst_number ||
              company.registration_number}
          </span>
        )}
        {company.headquarters && (
          <span className="truncate">
            📍 {company.headquarters}
          </span>
        )}
      </div>

      {request.applicant_note && (
        <p className="rounded-2xl bg-slate-50 p-3 text-sm dark:bg-slate-800/50">
          “{request.applicant_note}”
        </p>
      )}

      <div>
        <p className="mb-2 text-sm font-bold">
          Documents ({request.documents.length})
        </p>
        {request.documents.length === 0 ? (
          <p className="text-sm text-slate-500">
            No documents attached.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {request.documents.map((doc) => (
              <button
                key={doc.path}
                type="button"
                className="btn-secondary text-sm"
                disabled={docBusy === doc.path}
                onClick={() =>
                  handleOpenDocument(doc)
                }
              >
                {docBusy === doc.path ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <FileText className="h-4 w-4" />
                )}
                {doc.name || doc.type}
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>
        )}
      </div>

      <RiskPanel risk={request.risk} />

      <div className="space-y-3 rounded-2xl border p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-bold">
            Approve at level
          </label>
          <select
            className="input h-10 w-auto text-sm"
            value={level}
            onChange={(event) =>
              setLevel(event.target.value)
            }
          >
            {REQUESTABLE_LEVELS.map((value) => (
              <option key={value} value={value}>
                {getVerificationLevelLabel(value)}
              </option>
            ))}
          </select>
        </div>

        <textarea
          className="input min-h-20 resize-y"
          value={note}
          maxLength={2000}
          placeholder="Note (required for reject or request changes)"
          onChange={(event) =>
            setNote(event.target.value)
          }
        />

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-primary"
            disabled={Boolean(busy)}
            onClick={() =>
              handleReview('approve')
            }
          >
            {busy === 'approve' ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <BadgeCheck className="h-4 w-4" />
            )}
            Approve
          </button>

          <button
            type="button"
            className="btn-secondary"
            disabled={Boolean(busy)}
            onClick={() =>
              handleReview('request_changes')
            }
          >
            Request changes
          </button>

          <button
            type="button"
            className="btn-secondary text-red-600"
            disabled={Boolean(busy)}
            onClick={() => handleReview('reject')}
          >
            <AlertTriangle className="h-4 w-4" />
            Reject
          </button>
        </div>
      </div>
    </article>
  )
}

export default function AdminVerification() {
  const [status, setStatus] =
    useState('submitted')
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    try {
      setLoading(true)
      setError('')
      const rows = await getVerificationQueue({
        status,
      })
      setRequests(rows)
    } catch (loadError) {
      console.error(
        'Unable to load verification queue:',
        loadError
      )
      setError(
        loadError?.message ||
          'Unable to load verification queue.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status])

  function handleReviewed(requestId) {
    // Reviewed requests leave a status-filtered queue.
    if (status !== 'all') {
      setRequests((current) =>
        current.filter(
          (item) => item.id !== requestId
        )
      )
    } else {
      void load()
    }
  }

  return (
    <DashboardShell
      title="Company verification"
      navItems={adminNav}
    >
      <section className="mb-6 rounded-3xl border bg-white p-6 shadow-sm dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-black uppercase tracking-wider text-brand-600">
              Trust &amp; safety
            </p>
            <h1 className="mt-2 text-2xl font-black">
              Company verification queue
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Review submitted documents and
              explainable signals, then approve,
              request changes, or reject. Every
              decision is written to the audit log.
            </p>
          </div>

          <select
            className="input h-11 w-auto"
            value={status}
            onChange={(event) =>
              setStatus(event.target.value)
            }
          >
            {STATUS_FILTERS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {loading && (
        <div className="space-y-5">
          <Skeleton />
          <Skeleton />
        </div>
      )}

      {!loading && error && (
        <EmptyState
          title="Unable to load queue"
          text={error}
          action={
            <button
              type="button"
              className="btn-primary"
              onClick={() => load()}
            >
              Try again
            </button>
          }
        />
      )}

      {!loading &&
        !error &&
        requests.length === 0 && (
          <EmptyState
            title="Nothing to review"
            text="No verification requests match this filter."
          />
        )}

      {!loading &&
        !error &&
        requests.length > 0 && (
          <div className="space-y-5">
            {requests.map((request) => (
              <RequestCard
                key={request.id}
                request={request}
                onReviewed={handleReviewed}
              />
            ))}
          </div>
        )}
    </DashboardShell>
  )
}
