const phone = /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(navigator.userAgent)
const portrait = matchMedia('(orientation: portrait)')

const screenOrientation = screen.orientation as
  (ScreenOrientation & { lock?: (orientation: 'landscape') => Promise<void> }) | undefined

export const portraitPhone = () => phone && portrait.matches

// Installed apps can use the manifest lock. A browser tab may require
// fullscreen, or it may reject the orientation API altogether.
export async function lockLandscape() {
  if (!phone) return
  try {
    await screenOrientation?.lock?.('landscape')
  } catch {
    // The rotation dialog remains available.
  }
}

export function followOrientation(dialog: HTMLDialogElement, pause: () => void, resume: () => void) {
  const full = dialog.querySelector<HTMLButtonElement>('button')!
  full.hidden =
    !screenOrientation?.lock ||
    !document.fullscreenEnabled ||
    !document.documentElement.requestFullscreen
  full.addEventListener('click', async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen()
      await lockLandscape()
    } catch {
      // The user can rotate the phone manually.
    }
  })
  dialog.addEventListener('cancel', (event) => event.preventDefault())
  const sync = () => {
    const blocked = portraitPhone()
    document.documentElement.classList.toggle('phone-portrait', blocked)
    if (blocked && !dialog.open) {
      pause()
      dialog.showModal()
    } else if (!blocked && dialog.open) {
      dialog.close()
      resume()
    }
  }
  portrait.addEventListener('change', sync)
  sync()
  void lockLandscape()
  return new Promise<void>((ready) => {
    if (!portraitPhone()) ready()
    else portrait.addEventListener('change', () => ready(), { once: true })
  })
}
