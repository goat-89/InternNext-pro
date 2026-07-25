import { supabase } from './supabase'
import {
  canTrack,
  isTrackableEvent,
  normalizeConsent,
  sanitizeEventProps,
} from './analyticsRules'

const CONSENT_KEY = 'inx_analytics_consent'
const SESSION_KEY = 'inx_analytics_session'

export const ANALYTICS_CONSENT_EVENT =
  'inx-analytics-consent-changed'

function storage() {
  try {
    return globalThis.localStorage || null
  } catch {
    return null
  }
}

export function getAnalyticsConsent() {
  const store = storage()
  if (!store) {
    return 'unset'
  }
  return normalizeConsent(
    store.getItem(CONSENT_KEY)
  )
}

export function setAnalyticsConsent(value) {
  const normalized = normalizeConsent(value)
  const store = storage()

  if (store) {
    store.setItem(CONSENT_KEY, normalized)
  }

  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.dispatchEvent === 'function'
    ) {
      window.dispatchEvent(
        new CustomEvent(
          ANALYTICS_CONSENT_EVENT,
          { detail: normalized }
        )
      )
    }
  } catch {
    // Non-DOM environments have nothing to notify.
  }

  return normalized
}

function getSessionId() {
  const store = storage()
  if (!store) {
    return 'ephemeral'
  }

  let id = store.getItem(SESSION_KEY)

  if (!id) {
    id =
      globalThis.crypto?.randomUUID?.() ||
      `${Date.now()}-${Math.random()
        .toString(16)
        .slice(2)}`
    store.setItem(SESSION_KEY, id)
  }

  return id
}

// Records a product analytics event. It is a no-op unless the event is in the
// catalog and the user has granted consent. It sanitizes properties and never
// throws — analytics must never break a user flow.
export async function trackEvent(
  name,
  props = {},
  { role = null } = {}
) {
  try {
    if (!isTrackableEvent(name)) {
      return
    }

    if (!canTrack(getAnalyticsConsent())) {
      return
    }

    await supabase.rpc(
      'record_analytics_event',
      {
        p_event_name: name,
        p_session_id: getSessionId(),
        p_properties: sanitizeEventProps(props),
        p_role: role,
      }
    )
  } catch {
    // Swallow all analytics errors.
  }
}
