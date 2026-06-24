import { useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useSearchParams } from 'react-router-dom'

import { resendVerification } from '../../lib/authApi'
import { getAuthErrorMessage } from '../../lib/authErrors'

export default function VerifyEmail() {
  const [searchParams] = useSearchParams()

  const [email, setEmail] = useState(
    searchParams.get('email') || ''
  )

  const [sending, setSending] = useState(false)

  async function handleResend() {
    const normalizedEmail = email.trim().toLowerCase()

    if (!normalizedEmail) {
      toast.error('Enter your email address.')
      return
    }

    try {
      setSending(true)

      await resendVerification(normalizedEmail)

      toast.success(
        'Verification email sent. Check your inbox and spam folder.'
      )
    } catch (error) {
      console.error(
        'Resend verification failed:',
        error
      )

      toast.error(
        getAuthErrorMessage(error)
      )
    } finally {
      setSending(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg items-center px-4 py-16">
      <section className="w-full rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900 md:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-indigo-100 text-2xl dark:bg-indigo-950">
          ✉️
        </div>

        <h1 className="mt-5 text-2xl font-bold text-slate-900 dark:text-white">
          Verify your email
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-500">
          We sent a verification link to your email address. Open the link to
          activate your InternNext account.
        </p>

        <label className="mt-7 block text-left">
          <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">
            Email address
          </span>

          <input
            type="email"
            value={email}
            onChange={(event) =>
              setEmail(event.target.value)
            }
            placeholder="you@example.com"
            className="input"
            autoComplete="email"
            disabled={sending}
          />
        </label>

        <button
          type="button"
          onClick={handleResend}
          disabled={sending}
          className="mt-4 w-full rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {sending
            ? 'Sending verification email…'
            : 'Resend verification email'}
        </button>

        <p className="mt-5 text-xs text-slate-500">
          Check your spam or promotions folder when the email does not appear.
        </p>

        <Link
          to="/login"
          className="mt-6 inline-block text-sm font-semibold text-indigo-600 hover:underline"
        >
          Return to login
        </Link>
      </section>
    </main>
  )
}