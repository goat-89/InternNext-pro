import {
  useEffect,
  useState,
} from 'react'

import {
  Download,
  WifiOff,
  X,
} from 'lucide-react'

// Shows an "Install app" chip when the browser offers installation, plus a
// lightweight offline indicator. Both are non-blocking and dismissible.
export default function InstallPrompt() {
  const [deferred, setDeferred] =
    useState(null)
  const [dismissed, setDismissed] =
    useState(false)
  const [offline, setOffline] = useState(
    typeof navigator !== 'undefined' &&
      navigator.onLine === false
  )

  useEffect(() => {
    function onBeforeInstall(event) {
      event.preventDefault()
      setDeferred(event)
    }

    function onInstalled() {
      setDeferred(null)
    }

    function onOnline() {
      setOffline(false)
    }

    function onOffline() {
      setOffline(true)
    }

    window.addEventListener(
      'beforeinstallprompt',
      onBeforeInstall
    )
    window.addEventListener(
      'appinstalled',
      onInstalled
    )
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)

    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        onBeforeInstall
      )
      window.removeEventListener(
        'appinstalled',
        onInstalled
      )
      window.removeEventListener(
        'online',
        onOnline
      )
      window.removeEventListener(
        'offline',
        onOffline
      )
    }
  }, [])

  async function handleInstall() {
    if (!deferred) {
      return
    }
    deferred.prompt()
    try {
      await deferred.userChoice
    } finally {
      setDeferred(null)
    }
  }

  if (offline) {
    return (
      <div className="fixed inset-x-0 bottom-0 z-[55] flex justify-center p-3">
        <div className="flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-bold text-amber-800 shadow-lg dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
          <WifiOff className="h-4 w-4" />
          You're offline — some features are
          paused.
        </div>
      </div>
    )
  }

  if (!deferred || dismissed) {
    return null
  }

  return (
    <div className="fixed bottom-4 right-4 z-[55]">
      <div className="flex items-center gap-3 rounded-2xl border bg-white/95 p-3 pl-4 shadow-glow backdrop-blur dark:bg-slate-900/95">
        <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          Install InternNext
        </span>
        <button
          type="button"
          className="btn-primary text-sm"
          onClick={handleInstall}
        >
          <Download className="h-4 w-4" />
          Install
        </button>
        <button
          type="button"
          aria-label="Dismiss"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          onClick={() => setDismissed(true)}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
