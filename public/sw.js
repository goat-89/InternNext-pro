/* InternNext service worker.
 *
 * Caching is deliberately conservative. Only the same-origin app shell and
 * static build assets are cached. API calls, auth, storage, edge functions,
 * realtime, cross-origin requests, and any request carrying an Authorization
 * header are always network-only — so tokens, resumes, admin data, and private
 * records never land in an offline cache. (Mirrors src/lib/pwaRules.js.)
 */

const CACHE = 'internnext-shell-v1'
const APP_SHELL = ['/', '/offline.html', '/favicon.svg', '/manifest.webmanifest']

const NEVER_CACHE = [
  /\/rest\//,
  /\/auth\//,
  /\/storage\//,
  /\/functions\//,
  /\/realtime\//,
  /supabase\.co/i,
  /supabase\.in/i,
]

const STATIC_ASSET =
  /\/assets\/|\.(?:js|css|woff2?|ttf|png|jpe?g|svg|webp|ico|webmanifest)$/i

function isSensitive(url) {
  return NEVER_CACHE.some((re) => re.test(url))
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  const sameOrigin = url.origin === self.location.origin

  // Only handle GET; never touch anything sensitive or cross-origin.
  if (
    request.method !== 'GET' ||
    !sameOrigin ||
    isSensitive(request.url) ||
    request.headers.has('authorization')
  ) {
    return
  }

  // Navigations: network-first, fall back to the cached shell / offline page.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() =>
        caches
          .match('/')
          .then(
            (cached) =>
              cached || caches.match('/offline.html')
          )
      )
    )
    return
  }

  // Static assets: cache-first, then network (and cache the result).
  if (STATIC_ASSET.test(request.url)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (
              response &&
              response.status === 200 &&
              response.type === 'basic'
            ) {
              const copy = response.clone()
              caches
                .open(CACHE)
                .then((cache) =>
                  cache.put(request, copy)
                )
            }
            return response
          })
      )
    )
  }
})
