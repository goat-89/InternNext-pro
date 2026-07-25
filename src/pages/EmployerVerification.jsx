import {
  useEffect,
  useState,
} from 'react'

import { Link } from 'react-router-dom'

import {
  BadgeCheck,
  FileText,
  LoaderCircle,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react'

import toast from 'react-hot-toast'

import { DashboardShell } from '../components/Layout'
import { EmptyState } from '../components/UI'

import { employerNav } from '../lib/dashboardNav'

import {
  getMyCompanyVerification,
  removeVerificationDocument,
  submitCompanyVerification,
  uploadVerificationDocument,
} from '../lib/employerVerificationApi'

import {
  REQUESTABLE_LEVELS,
  VERIFICATION_DOCUMENT_TYPES,
  getRequestStatusLabel,
  getVerificationLevelLabel,
} from '../lib/verificationRules'

const STATUS_TONE = {
  submitted:
    'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200',
  approved:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200',
  rejected:
    'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200',
  changes_requested:
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200',
}

export default function EmployerVerification() {
  const [company, setCompany] = useState(null)
  const [request, setRequest] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [level, setLevel] = useState('basic')
  const [note, setNote] = useState('')
  const [documents, setDocuments] = useState([])
  const [docType, setDocType] = useState(
    VERIFICATION_DOCUMENT_TYPES[0].key
  )
  const [uploading, setUploading] =
    useState(false)
  const [submitting, setSubmitting] =
    useState(false)

  async function load() {
    try {
      setLoading(true)
      setError('')
      const data =
        await getMyCompanyVerification()
      setCompany(data.company)
      setRequest(data.request)

      if (data.request) {
        setLevel(
          data.request.requested_level || 'basic'
        )
        setDocuments(
          Array.isArray(data.request.documents)
            ? data.request.documents
            : []
        )
      }
    } catch (loadError) {
      console.error(
        'Unable to load verification:',
        loadError
      )
      setError(
        loadError?.message ||
          'Unable to load verification status.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  async function handleUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file || uploading) {
      return
    }

    try {
      setUploading(true)
      const uploaded =
        await uploadVerificationDocument(
          file,
          docType
        )
      setDocuments((current) => [
        ...current,
        uploaded,
      ])
      toast.success('Document uploaded.')
    } catch (uploadError) {
      toast.error(
        uploadError?.message ||
          'Unable to upload the document.'
      )
    } finally {
      setUploading(false)
    }
  }

  async function handleRemoveDocument(doc) {
    try {
      await removeVerificationDocument(doc.path)
      setDocuments((current) =>
        current.filter(
          (item) => item.path !== doc.path
        )
      )
    } catch (removeError) {
      toast.error(
        removeError?.message ||
          'Unable to remove the document.'
      )
    }
  }

  async function handleSubmit() {
    if (submitting) {
      return
    }

    if (documents.length === 0) {
      toast.error(
        'Attach at least one supporting document.'
      )
      return
    }

    try {
      setSubmitting(true)
      await submitCompanyVerification({
        companyId: company.id,
        requestedLevel: level,
        documents,
        note: note.trim(),
      })
      toast.success(
        'Verification request submitted.'
      )
      await load()
    } catch (submitError) {
      toast.error(
        submitError?.message ||
          'Unable to submit the request.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <DashboardShell
        title="Verification"
        navItems={employerNav}
      >
        <div className="card flex min-h-60 items-center justify-center">
          <LoaderCircle className="h-8 w-8 animate-spin text-brand-600" />
        </div>
      </DashboardShell>
    )
  }

  if (error) {
    return (
      <DashboardShell
        title="Verification"
        navItems={employerNav}
      >
        <EmptyState
          title="Unable to load verification"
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
      </DashboardShell>
    )
  }

  if (!company) {
    return (
      <DashboardShell
        title="Verification"
        navItems={employerNav}
      >
        <EmptyState
          title="Set up your company first"
          text="Create your company profile before requesting verification."
          action={
            <Link
              to="/employer/settings"
              className="btn-primary"
            >
              Go to settings
            </Link>
          }
        />
      </DashboardShell>
    )
  }

  const awaitingReview =
    request?.status === 'submitted'

  return (
    <DashboardShell
      title="Verification"
      navItems={employerNav}
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <section className="card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="rounded-2xl bg-brand-50 p-3 text-brand-600 dark:bg-brand-950/40">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <h1 className="text-xl font-black">
                  {company.name}
                </h1>
                <p className="mt-0.5 text-sm text-slate-500">
                  Current level:{' '}
                  <span className="font-semibold">
                    {getVerificationLevelLabel(
                      company.verification_level
                    )}
                  </span>
                </p>
              </div>
            </div>

            {company.verification_level !==
              'unverified' && (
              <span className="badge bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                <BadgeCheck className="mr-1 inline h-3.5 w-3.5" />
                {getVerificationLevelLabel(
                  company.verification_level
                )}
              </span>
            )}
          </div>

          {request && (
            <div
              className={`mt-5 rounded-2xl border p-4 text-sm ${
                STATUS_TONE[request.status] ||
                STATUS_TONE.submitted
              }`}
            >
              <p className="font-bold">
                {getRequestStatusLabel(
                  request.status
                )}
              </p>
              {request.admin_note && (
                <p className="mt-1">
                  Reviewer note:{' '}
                  {request.admin_note}
                </p>
              )}
            </div>
          )}
        </section>

        {awaitingReview ? (
          <section className="card">
            <p className="text-sm leading-6 text-slate-500">
              Your request is awaiting review. We
              will notify you once a decision is
              made. You can update your documents
              and resubmit if needed below.
            </p>
          </section>
        ) : null}

        <section className="card space-y-5">
          <div>
            <h2 className="text-lg font-black">
              Request verification
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Choose a level and attach supporting
              documents. Documents are stored
              privately and shared only with
              reviewers.
            </p>
          </div>

          <label className="block">
            <span className="mb-2 block text-sm font-bold">
              Verification level
            </span>
            <select
              className="input"
              value={level}
              onChange={(event) =>
                setLevel(event.target.value)
              }
            >
              {REQUESTABLE_LEVELS.map((value) => (
                <option key={value} value={value}>
                  {getVerificationLevelLabel(
                    value
                  )}
                </option>
              ))}
            </select>
          </label>

          <div>
            <span className="mb-2 block text-sm font-bold">
              Documents
            </span>

            <div className="flex flex-wrap items-end gap-3">
              <select
                className="input h-11 w-auto"
                value={docType}
                onChange={(event) =>
                  setDocType(event.target.value)
                }
              >
                {VERIFICATION_DOCUMENT_TYPES.map(
                  (type) => (
                    <option
                      key={type.key}
                      value={type.key}
                    >
                      {type.label}
                    </option>
                  )
                )}
              </select>

              <label
                className={`btn-secondary cursor-pointer ${
                  uploading
                    ? 'pointer-events-none opacity-50'
                    : ''
                }`}
              >
                {uploading ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                Upload
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={uploading}
                  onChange={handleUpload}
                />
              </label>
            </div>

            {documents.length > 0 && (
              <ul className="mt-4 space-y-2">
                {documents.map((doc) => (
                  <li
                    key={doc.path}
                    className="flex items-center justify-between gap-3 rounded-2xl border p-3 text-sm"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                      <span className="truncate">
                        {doc.name || doc.type}
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-label="Remove document"
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800"
                      onClick={() =>
                        handleRemoveDocument(doc)
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <label className="block">
            <span className="mb-2 block text-sm font-bold">
              Note (optional)
            </span>
            <textarea
              className="input min-h-20 resize-y"
              value={note}
              maxLength={2000}
              placeholder="Anything the reviewer should know."
              onChange={(event) =>
                setNote(event.target.value)
              }
            />
          </label>

          <div className="flex justify-end">
            <button
              type="button"
              className="btn-primary min-w-44"
              disabled={submitting}
              onClick={handleSubmit}
            >
              {submitting ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              {request
                ? 'Resubmit request'
                : 'Submit request'}
            </button>
          </div>
        </section>
      </div>
    </DashboardShell>
  )
}
