let promptEvent: (Event & { prompt?: () => Promise<void> }) | undefined
let waiting: ServiceWorker | undefined
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  promptEvent = e
})
export function register() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  navigator.serviceWorker
    .register('./sw.js', { scope: './' })
    .then((reg) => {
      const check = () => {
        if (reg.waiting && navigator.serviceWorker.controller) waiting = reg.waiting
      }
      check()
      reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', check))
    })
    .catch(() => {})
}
export const updateReady = () => !!waiting
export function apply() {
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
  waiting?.postMessage('apply')
}
export const standalone = () =>
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone
export async function install(fallback: () => void) {
  if (promptEvent?.prompt) {
    await promptEvent.prompt()
    promptEvent = undefined
  } else fallback()
}
export async function full(fallback: () => void) {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen()
    else fallback()
  } catch {
    fallback()
  }
}
