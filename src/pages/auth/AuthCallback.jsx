import { useEffect, useState } from 'react'
import {
  Link,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import { LoaderCircle } from 'lucide-react'

import { useAuth } from '../../context/AuthContext'
import { getPostAuthRoute } from '../../lib/authRoutes'

export default function AuthCallback() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const {
    user,
    profile,
    loading,
    error: authError,
  } = useAuth()

  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    const callbackError =
      searchParams.get('error_description') ||
      searchParams.get('error')

    if (callbackError) {
      setErrorMessage(
        decodeURIComponent(callbackError)
      )
    }
  }, [searchParams])

  useEffect(() => {
    if (loading || errorMessage) {
      return
    }

    if (authError) {
      setErrorMessage(
        authError.message ||
          'Unable to complete authentication.'
      )
      return
    }

    if (user && profile) {
      navigate(getPostAuthRoute(profile), {
        replace: true,
      })
      return
    }

    const timeoutId = window.setTimeout(() => {
      setErrorMessage(
        'The authentication link is invalid, expired, or has already been used.'
      )
    }, 4000)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [
    loading,
    user,
    profile,
    authError,
    errorMessage,
    navigate,
  ])

  if (errorMessage) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <section className="card w-full max-w-lg p-8 text-center">
          <h1 className="text-2xl font-bold">
            Authentication failed
          </h1>

          <p className="mt-3 text-sm text-red-600">
            {errorMessage}
          </p>

          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/login"
              className="btn-primary"
            >
              Return to login
            </Link>

            <Link
              to="/verify-email"
              className="btn-ghost"
            >
              Resend verification
            </Link>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <section className="card w-full max-w-md p-8 text-center">
        <LoaderCircle className="mx-auto h-9 w-9 animate-spin text-brand-600" />

        <h1 className="mt-5 text-xl font-bold">
          Completing authentication
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Verifying your account and loading your InternNext profile…
        </p>
      </section>
    </main>
  )
}