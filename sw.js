const root = new URL('./', self.location.href)
const prefix = 'circuit-sheet:static:' + root.pathname
const version = prefix + '06e8c5aff12c06e709aeaa22ebd1742ea479d31be11f09d1d5c4dddc61f09e3b'
const unlock = 'circuit-sheet:unlocked:' + root.pathname
const statics = [
  './index.html',
  './entry.js',
  './app.webmanifest',
  './icon.png',
  './icon-192.png',
  './icon-512.png',
  './typst-worker.js',
]
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version)
      await cache.addAll(statics.map((url) => new Request(url, { cache: 'reload' })))
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  const req = event.request,
    u = new URL(req.url)
  if (req.method !== 'GET' || u.origin !== root.origin || !u.pathname.startsWith(root.pathname)) return
  const relative = './' + u.pathname.slice(root.pathname.length)
  if (req.mode === 'navigate' && (relative === './' || relative === './index.html')) {
    event.respondWith(
      (async () => {
        const saved = await (await caches.open(unlock)).match('./sheet')
        return saved || (await (await caches.open(version)).match('./index.html')) || fetch(req)
      })(),
    )
  } else if (statics.includes(relative)) {
    event.respondWith(
      caches.open(version).then(async (cache) => (await cache.match(relative)) || fetch(req)),
    )
  }
})
