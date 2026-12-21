const CACHE = 'neon-vanguard-v3'
const SHELL = ['./', './index.html', './manifest.webmanifest', './favicon.svg', './apple-touch-icon.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})

function requestPath(req) {
  try {
    return new URL(req.url).pathname
  } catch {
    return ''
  }
}

function isSameOrigin(req) {
  try {
    return new URL(req.url).origin === self.location.origin
  } catch {
    return false
  }
}

function isNetworkFirst(req) {
  if (req.mode === 'navigate' || req.destination === 'document') return true
  const path = requestPath(req)
  return path.endsWith('/sw.js') || path.endsWith('/manifest.webmanifest')
}

function isCacheFirst(req) {
  const path = requestPath(req)
  return path.includes('/assets/') || path.includes('/audio/')
}

function putIfOk(req, res) {
  if (!res || !res.ok) return Promise.resolve()
  const copy = res.clone()
  return caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {})
}

function networkFirst(req) {
  return fetch(req)
    .then((res) => putIfOk(req, res).then(() => res))
    .catch(() =>
      caches.match(req).then((hit) => {
        if (hit) return hit
        if (req.mode === 'navigate' || req.destination === 'document') {
          return caches.match('./').then((shell) => shell || caches.match('./index.html'))
        }
        return undefined
      }),
    )
}

function cacheFirst(req) {
  return caches.match(req).then((hit) => {
    if (hit) return hit
    return fetch(req).then((res) => putIfOk(req, res).then(() => res))
  })
}

function staleWhileRevalidate(req) {
  return caches.match(req).then((hit) => {
    const fetched = fetch(req)
      .then((res) => putIfOk(req, res).then(() => res))
      .catch(() => hit)
    return hit || fetched
  })
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  if (!isSameOrigin(req)) return
  if (isNetworkFirst(req)) {
    event.respondWith(networkFirst(req))
    return
  }
  if (isCacheFirst(req)) {
    event.respondWith(cacheFirst(req))
    return
  }
  event.respondWith(staleWhileRevalidate(req))
})
