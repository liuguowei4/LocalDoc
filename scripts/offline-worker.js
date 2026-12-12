// The build prepends CACHE and a strict allowlist of static application assets.
const paths = new Set(FILES)
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    for (let i = 0; i < FILES.length; i += 16) {
      await cache.addAll(FILES.slice(i, i + 16).map(path => new Request(path, { cache: 'reload' })))
    }
  })())
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter(key => key.startsWith('localdoc-static-') && key !== CACHE).map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  const path = url.pathname === '/' ? '/index.html' : url.pathname
  if (!paths.has(path)) return
  event.respondWith((async () => {
    // A development server can later be started on this same loopback origin.
    if (request.mode === 'navigate') {
      try {
        const response = await fetch(request)
        if (response.ok) return response
      } catch { /* use the bundled app shell while offline */ }
    }
    const cache = await caches.open(CACHE)
    const hit = await cache.match(path)
    return hit ?? fetch(request)
  })())
})
