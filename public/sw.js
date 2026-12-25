// The build id placeholder below is replaced with the commit SHA at build time
// so every deploy gets a fresh cache and installed apps drop the old files.
const CACHE_NAME = 'cuna-__BUILD_ID__'

// The page, script, styles and main fonts of this build, filled in at build time.
// Empty in development, where nothing is precached.
const PRECACHE = [/* __PRECACHE__ */]
const SHELL = new URL('./', self.location).href

/**
 * Saves the whole build before this worker takes over, so the page and its script
 * always match. If anything fails the old version stays and the browser retries on
 * a later launch.
 */
async function precache() {
  if (PRECACHE.length === 0) return
  const page = await fetch(SHELL, { cache: 'reload' })
  const html = await page.clone().text()
  const scripts = PRECACHE.filter((file) => file.endsWith('.js'))
  if (!page.ok || !scripts.every((file) => html.includes(file))) {
    throw new Error('The page served does not belong to this build yet')
  }
  const cache = await caches.open(CACHE_NAME)
  await cache.addAll(PRECACHE)
  await cache.put(SHELL, page)
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('push', (event) => {
  const payload = { title: 'Toca comida', body: '', tag: 'feed-due' }
  try {
    if (event.data) Object.assign(payload, event.data.json())
  } catch {
    if (event.data) payload.body = event.data.text()
  }

  const scope = self.registration.scope
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: new URL('pwa-192x192.png', scope).href,
      badge: new URL('pwa-64x64.png', scope).href,
      tag: payload.tag || 'feed-due',
      renotify: true,
      lang: 'es-MX',
      data: { url: scope },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL('./', self.registration.scope).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) return client.focus()
      }
      if (self.clients.openWindow) return self.clients.openWindow(target)
    }),
  )
})

async function cacheFirst(request, key = request) {
  const cache = await caches.open(CACHE_NAME)
  const cached = await cache.match(key)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) await cache.put(key, response.clone())
  return response
}

async function networkFirst(request) {
  try {
    const response = await fetch(request)
    if (response.ok) {
      const copy = response.clone()
      void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
    }
    return response
  } catch {
    return (await caches.match(request)) ?? Response.error()
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  const shellPath = new URL(SHELL).pathname
  const isShell =
    request.mode === 'navigate' &&
    (url.pathname === shellPath || url.pathname === `${shellPath}index.html`)

  if (PRECACHE.length > 0 && isShell) {
    // A new deploy arrives as a new worker, which brings its own page.
    event.respondWith(cacheFirst(request, SHELL))
  } else if (PRECACHE.length > 0 && url.pathname.startsWith(`${shellPath}assets/`)) {
    // Names carry a content hash, so a saved copy is never out of date.
    event.respondWith(cacheFirst(request))
  } else {
    event.respondWith(networkFirst(request))
  }
})
