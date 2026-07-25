// PWA caching safety rules.
//
// The service worker mirrors this logic. The single guarantee: only the
// public, same-origin app shell and static build assets are ever cached.
// API calls, auth, storage, edge functions, cross-origin requests, and any
// authenticated request are never written to the cache — so tokens, resumes,
// admin data, and private records never live in an offline cache.

// Paths / hosts that must never be cached even when same-origin.
const NEVER_CACHE_PATTERNS = [
  /\/rest\//,
  /\/auth\//,
  /\/storage\//,
  /\/functions\//,
  /\/realtime\//,
  /supabase\.co/i,
  /supabase\.in/i,
]

// Same-origin static build assets that are safe to cache.
const STATIC_ASSET_PATTERN =
  /\/assets\/|\.(?:js|css|woff2?|ttf|png|jpe?g|svg|webp|ico|webmanifest)$/i

export function isSensitiveUrl(url) {
  const value = String(url || '')
  return NEVER_CACHE_PATTERNS.some((pattern) =>
    pattern.test(value)
  )
}

// Decides whether a response for this request may be stored in the cache.
export function isCacheableRequest({
  url,
  method = 'GET',
  sameOrigin = true,
  hasAuthHeader = false,
} = {}) {
  if (String(method).toUpperCase() !== 'GET') {
    return false
  }

  if (!sameOrigin) {
    return false
  }

  if (hasAuthHeader) {
    return false
  }

  if (isSensitiveUrl(url)) {
    return false
  }

  return STATIC_ASSET_PATTERN.test(
    String(url || '')
  )
}

export function isNavigationRequest({
  mode,
  method = 'GET',
} = {}) {
  return (
    String(method).toUpperCase() === 'GET' &&
    mode === 'navigate'
  )
}
