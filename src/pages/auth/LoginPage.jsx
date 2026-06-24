import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import {
  Link,
  useLocation,
  useNavigate,
} from 'react-router-dom'

import { useAuth } from '../../context/AuthContext'
import { getAuthErrorMessage } from '../../lib/authErrors'
import { getPostAuthRoute } from '../../lib/authRoutes'
import { loginSchema } from '../../validation/authSchemas'

export default function LoginPage({
  expectedRole,
}) {
  const navigate = useNavigate()
  const location = useLocation()

  const {
    signIn,
  } = useAuth()

  const [submitting, setSubmitting] =
    useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver:
      zodResolver(loginSchema),

    defaultValues: {
      email: '',
      password: '',
    },
  })

  async function onSubmit(values) {
    try {
      setSubmitting(true)

      const profile = await signIn({
        email: values.email,
        password: values.password,
        expectedRole,
      })

      toast.success(
        `Welcome back, ${
          profile.full_name || 'user'
        }.`
      )

      const requestedRoute =
        location.state?.from

      const fallbackRoute =
        getPostAuthRoute(profile)

      navigate(
        requestedRoute || fallbackRoute,
        {
          replace: true,
        }
      )
    } catch (error) {
      toast.error(
        getAuthErrorMessage(error)
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <div className="card p-6 md:p-8">
        <h1 className="text-2xl font-bold">
          {expectedRole === 'student'
            ? 'Student sign in'
            : expectedRole === 'employer'
              ? 'Employer sign in'
              : 'Sign in to InternNext'}
        </h1>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="mt-8 space-y-5"
        >
          <label className="block">
            <span className="mb-2 block text-sm font-medium">
              Email
            </span>

            <input
              {...register('email')}
              type="email"
              className="input"
              autoComplete="email"
            />

            {errors.email && (
              <span className="text-sm text-red-600">
                {errors.email.message}
              </span>
            )}
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium">
              Password
            </span>

            <input
              {...register('password')}
              type="password"
              className="input"
              autoComplete="current-password"
            />

            {errors.password && (
              <span className="text-sm text-red-600">
                {errors.password.message}
              </span>
            )}
          </label>

          <div className="text-right">
            <Link
              to="/forgot-password"
              className="text-sm font-medium text-brand-600"
            >
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full"
          >
            {submitting
              ? 'Signing in…'
              : 'Sign in'}
          </button>
        </form>
      </div>
    </main>
  )
}