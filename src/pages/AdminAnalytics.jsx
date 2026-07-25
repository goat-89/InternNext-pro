import {
  useEffect,
  useState,
} from 'react'

import {
  BarChart3,
  LoaderCircle,
  Users,
} from 'lucide-react'

import toast from 'react-hot-toast'

import { DashboardShell } from '../components/Layout'
import {
  EmptyState,
  Skeleton,
} from '../components/UI'

import { adminNav } from '../lib/dashboardNav'

import {
  getAnalyticsFunnel,
  runAnalyticsCleanup,
} from '../lib/adminAnalyticsApi'

const EVENT_LABELS = {
  signup_started: 'Signup started',
  signup_completed: 'Signup completed',
  onboarding_completed: 'Onboarding completed',
  internship_search: 'Internship search',
  internship_viewed: 'Internship viewed',
  application_started: 'Application started',
  application_submitted: 'Application submitted',
  application_withdrawn: 'Application withdrawn',
  checkout_started: 'Checkout started',
  payment_succeeded: 'Payment succeeded',
  payment_failed: 'Payment failed',
  resume_exported: 'Resume exported',
}

const PERIODS = [
  [7, 'Last 7 days'],
  [30, 'Last 30 days'],
  [90, 'Last 90 days'],
]

export default function AdminAnalytics() {
  const [days, setDays] = useState(30)
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [cleaning, setCleaning] = useState(false)

  async function load() {
    try {
      setLoading(true)
      setError('')
      const data = await getAnalyticsFunnel(days)
      setRows(data)
    } catch (loadError) {
      console.error(
        'Unable to load analytics:',
        loadError
      )
      setError(
        loadError?.message ||
          'Unable to load analytics.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days])

  async function handleCleanup() {
    if (
      cleaning ||
      !window.confirm(
        'Delete analytics events older than 180 days?'
      )
    ) {
      return
    }

    try {
      setCleaning(true)
      const deleted =
        await runAnalyticsCleanup(180)
      toast.success(
        `Removed ${deleted} old event${
          deleted === 1 ? '' : 's'
        }.`
      )
      await load()
    } catch (cleanupError) {
      toast.error(
        cleanupError?.message ||
          'Unable to run retention cleanup.'
      )
    } finally {
      setCleaning(false)
    }
  }

  const maxCount = rows.reduce(
    (max, row) => Math.max(max, row.count),
    0
  )

  return (
    <DashboardShell
      title="Product analytics"
      navItems={adminNav}
    >
      <section className="mb-6 rounded-3xl border bg-white p-6 shadow-sm dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-black uppercase tracking-wider text-brand-600">
              Privacy-respecting analytics
            </p>
            <h1 className="mt-2 text-2xl font-black">
              Product funnel
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Aggregated, consent-based event counts.
              No passwords, OTPs, contact details, or
              documents are ever stored.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              className="input h-11 w-auto"
              value={days}
              onChange={(event) =>
                setDays(Number(event.target.value))
              }
            >
              {PERIODS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="btn-secondary"
              disabled={cleaning}
              onClick={handleCleanup}
            >
              {cleaning ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : null}
              Run retention cleanup
            </button>
          </div>
        </div>
      </section>

      {loading && (
        <div className="space-y-4">
          <Skeleton />
          <Skeleton />
        </div>
      )}

      {!loading && error && (
        <EmptyState
          title="Unable to load analytics"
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

      {!loading && !error && rows.length === 0 && (
        <EmptyState
          title="No events yet"
          text="Analytics events will appear here once users consent and interact with the product."
        />
      )}

      {!loading && !error && rows.length > 0 && (
        <div className="card space-y-4">
          {rows.map((row) => (
            <div key={row.eventName}>
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 font-semibold">
                  <BarChart3 className="h-4 w-4 text-brand-600" />
                  {EVENT_LABELS[row.eventName] ||
                    row.eventName}
                </span>
                <span className="flex items-center gap-4 text-slate-500">
                  <span className="flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" />
                    {row.users}
                  </span>
                  <span className="font-black text-slate-900 dark:text-white">
                    {row.count}
                  </span>
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-brand-600"
                  style={{
                    width: `${
                      maxCount > 0
                        ? Math.round(
                            (row.count /
                              maxCount) *
                              100
                          )
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardShell>
  )
}
