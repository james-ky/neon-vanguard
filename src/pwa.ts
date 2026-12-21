export function registerServiceWorker(
  nav: Navigator = navigator,
  win: Window = window,
  baseUrl = import.meta.env.BASE_URL,
): void {
  if (!('serviceWorker' in nav) || !nav.serviceWorker) return

  const hadController = Boolean(nav.serviceWorker.controller)
  let reloaded = false
  nav.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return
    reloaded = true
    win.location.reload()
  })

  void nav.serviceWorker.register(`${baseUrl}sw.js`, { updateViaCache: 'none' }).catch(() => {})
}
