// Registers the service worker in production builds. In dev the SW is skipped
// so it never interferes with hot module reloading.
export function registerServiceWorker() {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return
  }

  if (!import.meta.env.PROD) {
    return
  }

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .catch(() => {
        // A failed registration must never break the app.
      })
  })
}
