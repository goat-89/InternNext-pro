import {
  useEffect,
  useState,
} from 'react'

import { Bell } from 'lucide-react'
import { Link } from 'react-router-dom'

import { useAuth } from '../context/AuthContext'

import {
  getUnreadNotificationCount,
  NOTIFICATIONS_CHANGED_EVENT,
  subscribeToNotifications,
} from '../lib/notificationsApi'

function getNotificationRoute(role) {
  if (role === 'employer') {
    return '/employer/notifications'
  }

  if (role === 'admin') {
    return '/admin/notifications'
  }

  return '/student/notifications'
}

export default function NotificationBell() {
  const { user, profile } = useAuth()

  const [unreadCount, setUnreadCount] =
    useState(0)

  useEffect(() => {
    if (!user?.id) {
      setUnreadCount(0)
      return undefined
    }

    let cancelled = false
    let stopSubscription = null

    async function refreshUnreadCount() {
      try {
        const count =
          await getUnreadNotificationCount()

        if (!cancelled) {
          setUnreadCount(count)
        }
      } catch (error) {
        if (!cancelled) {
          console.error(
            'Unable to load unread notification count:',
            error
          )
        }
      }
    }

    function handleNotificationChange() {
      void refreshUnreadCount()
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        void refreshUnreadCount()
      }
    }

    async function startSubscription() {
      try {
        const stop =
          await subscribeToNotifications(
            handleNotificationChange
          )

        if (cancelled) {
          await stop()
          return
        }

        stopSubscription = stop
      } catch (error) {
        if (!cancelled) {
          console.error(
            'Unable to subscribe to notifications:',
            error
          )
        }
      }
    }

    void refreshUnreadCount()
    void startSubscription()

    window.addEventListener(
      NOTIFICATIONS_CHANGED_EVENT,
      handleNotificationChange
    )

    window.addEventListener(
      'focus',
      handleNotificationChange
    )

    document.addEventListener(
      'visibilitychange',
      handleVisibilityChange
    )

    return () => {
      cancelled = true

      window.removeEventListener(
        NOTIFICATIONS_CHANGED_EVENT,
        handleNotificationChange
      )

      window.removeEventListener(
        'focus',
        handleNotificationChange
      )

      document.removeEventListener(
        'visibilitychange',
        handleVisibilityChange
      )

      if (
        typeof stopSubscription ===
        'function'
      ) {
        void stopSubscription()
      }
    }
  }, [user?.id])

  if (!user || !profile) {
    return null
  }

  const notificationRoute =
    getNotificationRoute(profile.role)

  const visibleCount =
    unreadCount > 99
      ? '99+'
      : unreadCount

  return (
    <Link
      to={notificationRoute}
      className="relative inline-flex h-11 w-11 items-center justify-center rounded-2xl border bg-white text-slate-600 transition hover:border-brand-300 hover:text-brand-600 dark:bg-slate-950 dark:text-slate-300"
      aria-label={
        unreadCount > 0
          ? `${unreadCount} unread notifications`
          : 'Notifications'
      }
      title="Notifications"
    >
      <Bell className="h-5 w-5" />

      {unreadCount > 0 && (
        <span className="absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-black leading-none text-white">
          {visibleCount}
        </span>
      )}
    </Link>
  )
}
