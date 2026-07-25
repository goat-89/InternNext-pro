import {
  useEffect,
  useState,
} from 'react'

import { Link } from 'react-router-dom'
import { BarChart3 } from 'lucide-react'

import {
  getAnalyticsConsent,
  setAnalyticsConsent,
} from '../lib/analytics'

// Consent banner shown until the visitor decides. No analytics event is ever
// recorded before consent is granted.
export default function AnalyticsConsentBanner() {
  // Assume decided until mounted, to avoid a flash on already-decided visitors.
  const [consent, setConsent] =
    useState('granted')

  useEffect(() => {
    setConsent(getAnalyticsConsent())
  }, [])

  if (consent !== 'unset') {
    return null
  }

  function decide(value) {
    setConsent(setAnalyticsConsent(value))
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-[60] p-3 sm:p-4">
      <div className="mx-auto flex max-w-4xl flex-col gap-3 rounded-2xl border bg-white p-4 shadow-lg dark:bg-slate-900 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-brand-50 p-2 text-brand-600 dark:bg-brand-950/40">
            <BarChart3 className="h-5 w-5" />
          </span>
          <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
            We use privacy-respecting analytics to
            improve the product. No passwords, OTPs,
            contact details, or documents are ever
            tracked.{' '}
            <Link
              to="/cookies"
              className="font-semibold text-brand-600 underline"
            >
              Learn more
            </Link>
            .
          </p>
        </div>

        <div className="flex shrink-0 gap-2 sm:ml-auto">
          <button
            type="button"
            className="btn-secondary text-sm"
            onClick={() => decide('denied')}
          >
            Decline
          </button>
          <button
            type="button"
            className="btn-primary text-sm"
            onClick={() => decide('granted')}
          >
            Accept analytics
          </button>
        </div>
      </div>
    </div>
  )
}
