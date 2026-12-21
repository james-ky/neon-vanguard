/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest'
import swSource from '../public/sw.js?raw'
import { registerServiceWorker } from '../src/pwa'

const ORIGIN = 'https://james-ky.github.io'
const BASE = `${ORIGIN}/neon-vanguard`

type Handler = (event: { request: FakeRequest; respondWith: (value: Promise<FakeResponse | undefined>) => void; waitUntil: (value: Promise<unknown>) => void }) => void

interface FakeRequest {
  method: string
  url: string
  mode: string
  destination: string
}

interface FakeResponse {
  ok: boolean
  status: number
  body: string
  clone: () => FakeResponse
}

function response(body: string, status = 200): FakeResponse {
  const res: FakeResponse = {
    ok: status >= 200 && status < 300,
    status,
    body,
    clone: () => response(body, status),
  }
  return res
}

function request(path: string, init: Partial<FakeRequest> = {}): FakeRequest {
  const url = path.startsWith('http') ? path : `${BASE}${path.startsWith('/') ? path : `/${path}`}`
  return {
    method: 'GET',
    url,
    mode: 'cors',
    destination: '',
    ...init,
  }
}

function loadServiceWorker(fetchImpl: (req: FakeRequest) => Promise<FakeResponse>) {
  const listeners = new Map<string, Handler>()
  const store = new Map<string, Map<string, FakeResponse>>()
  const cacheKey = (req: FakeRequest | string) => (typeof req === 'string' ? new URL(req, `${BASE}/sw.js`).href : req.url)

  const caches = {
    open: async (name: string) => {
      if (!store.has(name)) store.set(name, new Map())
      const bucket = store.get(name)!
      return {
        addAll: async (urls: string[]) => {
          for (const url of urls) bucket.set(cacheKey(url), response(`shell:${url}`))
        },
        put: async (req: FakeRequest, res: FakeResponse) => {
          bucket.set(cacheKey(req), res)
        },
        match: async (req: FakeRequest | string) => bucket.get(cacheKey(req)),
      }
    },
    match: async (req: FakeRequest | string) => {
      for (const bucket of store.values()) {
        const hit = bucket.get(cacheKey(req))
        if (hit) return hit
      }
      return undefined
    },
    keys: async () => [...store.keys()],
    delete: async (name: string) => store.delete(name),
  }

  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, handler: Handler) => {
      listeners.set(type, handler)
    },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  }

  const run = new Function('self', 'caches', 'fetch', swSource)
  run(self, caches, fetchImpl)

  return {
    caches,
    store,
    async dispatch(type: string, event: Record<string, unknown> = {}) {
      const handler = listeners.get(type)
      if (!handler) throw new Error(`missing ${type} handler`)
      let waited: Promise<unknown> = Promise.resolve()
      let responded: Promise<FakeResponse | undefined> | undefined
      handler({
        request: event.request as FakeRequest,
        waitUntil: (value: Promise<unknown>) => {
          waited = value
        },
        respondWith: (value: Promise<FakeResponse | undefined>) => {
          responded = value
        },
        ...event,
      } as never)
      await waited
      return responded ? await responded : undefined
    },
  }
}

describe('service worker caching', () => {
  it('uses neon-vanguard-v3 and keeps GitHub Pages shell paths relative', () => {
    expect(swSource).toContain("const CACHE = 'neon-vanguard-v3'")
    expect(swSource).toContain("'./'")
    expect(swSource).toContain("'./index.html'")
    expect(swSource).not.toContain("'/index.html'")
    expect(swSource).not.toContain("'/neon-vanguard/")
  })

  it('deletes the previous neon-vanguard-v2 cache on activate', async () => {
    const sw = loadServiceWorker(async () => response('network'))
    await sw.dispatch('install')
    sw.store.set('neon-vanguard-v2', new Map([[`${BASE}/`, response('stale')]]))
    await sw.dispatch('activate')
    expect([...sw.store.keys()]).toEqual(['neon-vanguard-v3'])
  })

  it('serves fresh HTML for navigations even when a stale document is cached', async () => {
    const sw = loadServiceWorker(async (req) => response(`fresh:${req.url}`))
    await sw.dispatch('install')
    const nav = request('/', { mode: 'navigate', destination: 'document' })
    const cache = await sw.caches.open('neon-vanguard-v3')
    await cache.put(nav, response('stale-index'))

    const res = await sw.dispatch('fetch', { request: nav })
    expect(res?.body).toBe(`fresh:${nav.url}`)
    expect((await sw.caches.match(nav))?.body).toBe(`fresh:${nav.url}`)
  })

  it('falls back to cached HTML when a navigation is offline', async () => {
    const sw = loadServiceWorker(async () => {
      throw new Error('offline')
    })
    await sw.dispatch('install')
    const nav = request('/index.html', { mode: 'navigate', destination: 'document' })
    const cache = await sw.caches.open('neon-vanguard-v3')
    await cache.put(nav, response('cached-index'))

    const res = await sw.dispatch('fetch', { request: nav })
    expect(res?.body).toBe('cached-index')
  })

  it('network-first updates manifest.webmanifest and sw.js', async () => {
    const sw = loadServiceWorker(async (req) => response(`fresh:${new URL(req.url).pathname}`))
    await sw.dispatch('install')
    const manifest = request('/manifest.webmanifest')
    const worker = request('/sw.js')
    const cache = await sw.caches.open('neon-vanguard-v3')
    await cache.put(manifest, response('stale-manifest'))
    await cache.put(worker, response('stale-sw'))

    expect((await sw.dispatch('fetch', { request: manifest }))?.body).toBe('fresh:/neon-vanguard/manifest.webmanifest')
    expect((await sw.dispatch('fetch', { request: worker }))?.body).toBe('fresh:/neon-vanguard/sw.js')
  })

  it('cache-first serves hashed assets and audio, and only caches ok responses', async () => {
    const fetchImpl = vi.fn(async (req: FakeRequest) => {
      if (req.url.endsWith('missing.js')) return response('nope', 404)
      return response(`net:${new URL(req.url).pathname}`)
    })
    const sw = loadServiceWorker(fetchImpl)
    await sw.dispatch('install')

    const asset = request('/assets/index-abc123.js', { destination: 'script' })
    const audio = request('/audio/neon-sunset-80s-synthwave.mp3', { destination: 'audio' })
    const missing = request('/assets/missing.js', { destination: 'script' })

    expect((await sw.dispatch('fetch', { request: asset }))?.body).toBe('net:/neon-vanguard/assets/index-abc123.js')
    expect((await sw.dispatch('fetch', { request: audio }))?.body).toBe('net:/neon-vanguard/audio/neon-sunset-80s-synthwave.mp3')
    expect(fetchImpl).toHaveBeenCalledTimes(2)

    fetchImpl.mockClear()
    expect((await sw.dispatch('fetch', { request: asset }))?.body).toBe('net:/neon-vanguard/assets/index-abc123.js')
    expect((await sw.dispatch('fetch', { request: audio }))?.body).toBe('net:/neon-vanguard/audio/neon-sunset-80s-synthwave.mp3')
    expect(fetchImpl).not.toHaveBeenCalled()

    const miss = await sw.dispatch('fetch', { request: missing })
    expect(miss?.status).toBe(404)
    expect(await sw.caches.match(missing)).toBeUndefined()
  })

  it('does not intercept cross-origin GET requests', async () => {
    const sw = loadServiceWorker(async () => response('font'))
    await sw.dispatch('install')
    const res = await sw.dispatch('fetch', {
      request: request('https://fonts.googleapis.com/css2?family=Orbitron', { destination: 'style' }),
    })
    expect(res).toBeUndefined()
  })
})

describe('service worker registration', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('registers ./sw.js with updateViaCache none', async () => {
    const register = vi.fn(async () => ({}))
    const listeners = new Map<string, () => void>()
    const nav = {
      serviceWorker: {
        controller: null,
        register,
        addEventListener: (type: string, handler: () => void) => {
          listeners.set(type, handler)
        },
      },
    } as unknown as Navigator

    registerServiceWorker(nav, window, './')
    expect(register).toHaveBeenCalledWith('./sw.js', { updateViaCache: 'none' })
  })

  it('reloads once when a new worker replaces an existing controller', () => {
    const reload = vi.fn()
    const listeners = new Map<string, () => void>()
    const nav = {
      serviceWorker: {
        controller: {},
        register: vi.fn(async () => ({})),
        addEventListener: (type: string, handler: () => void) => {
          listeners.set(type, handler)
        },
      },
    } as unknown as Navigator
    const win = { location: { reload } } as unknown as Window

    registerServiceWorker(nav, win, './')
    listeners.get('controllerchange')?.()
    listeners.get('controllerchange')?.()
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('does not reload on the first controllerchange when no controller existed', () => {
    const reload = vi.fn()
    const listeners = new Map<string, () => void>()
    const nav = {
      serviceWorker: {
        controller: null,
        register: vi.fn(async () => ({})),
        addEventListener: (type: string, handler: () => void) => {
          listeners.set(type, handler)
        },
      },
    } as unknown as Navigator
    const win = { location: { reload } } as unknown as Window

    registerServiceWorker(nav, win, '/neon-vanguard/')
    listeners.get('controllerchange')?.()
    expect(reload).not.toHaveBeenCalled()
    expect(nav.serviceWorker.register).toHaveBeenCalledWith('/neon-vanguard/sw.js', { updateViaCache: 'none' })
  })
})
