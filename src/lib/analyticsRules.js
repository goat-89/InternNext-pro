// Privacy-first product analytics rules.
//
// Two hard guarantees live here: only catalogued events are ever sent, and no
// sensitive field can ride along in event properties. Both are enforced again
// server-side in the record_analytics_event RPC as defence in depth.

// The complete set of allowed funnel events. Anything not in this list is
// dropped by the client.
export const ANALYTICS_EVENTS = [
  'signup_started',
  'signup_completed',
  'onboarding_completed',
  'internship_search',
  'internship_viewed',
  'application_started',
  'application_submitted',
  'application_withdrawn',
  'checkout_started',
  'payment_succeeded',
  'payment_failed',
  'resume_exported',
]

export function isTrackableEvent(name) {
  return ANALYTICS_EVENTS.includes(name)
}

// Any property key matching this pattern is discarded. It covers credentials,
// contact details, identifiers, documents, and free text that could carry PII.
const BLOCKED_KEY_PATTERN =
  /(pass|otp|token|secret|auth|email|phone|mobile|resume|ssn|aadhaar|dob|birth|card|cvv|cvc|gst|pan|address|name|signature|query|search|message|note|content|bio|full_?name|first_?name|last_?name)/i

export const ANALYTICS_LIMITS = {
  maxKeys: 20,
  maxStringLength: 120,
}

// Keeps only safe, primitive values and drops any key that looks sensitive.
// Objects, arrays, and functions are never forwarded.
export function sanitizeEventProps(
  props,
  {
    maxKeys = ANALYTICS_LIMITS.maxKeys,
    maxStringLength = ANALYTICS_LIMITS.maxStringLength,
  } = {}
) {
  if (!props || typeof props !== 'object') {
    return {}
  }

  const out = {}
  let count = 0

  for (const [key, value] of Object.entries(
    props
  )) {
    if (count >= maxKeys) {
      break
    }

    if (
      !key ||
      BLOCKED_KEY_PATTERN.test(key)
    ) {
      continue
    }

    if (typeof value === 'string') {
      out[key] = value.slice(0, maxStringLength)
      count += 1
    } else if (
      typeof value === 'number' &&
      Number.isFinite(value)
    ) {
      out[key] = value
      count += 1
    } else if (typeof value === 'boolean') {
      out[key] = value
      count += 1
    }
    // Everything else (objects, arrays, null, undefined) is dropped.
  }

  return out
}

export const ANALYTICS_CONSENT = {
  granted: 'granted',
  denied: 'denied',
  unset: 'unset',
}

export function normalizeConsent(value) {
  return value === 'granted' ||
    value === 'denied'
    ? value
    : 'unset'
}

export function canTrack(consent) {
  return normalizeConsent(consent) === 'granted'
}
