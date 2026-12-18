const CACHE_NAME = 'habitos-v2';
const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.svg',
  '/icons/icon-72x72.png',
  '/icons/icon-96x96.png',
  '/icons/icon-128x128.png',
  '/icons/icon-144x144.png',
  '/icons/icon-152x152.png',
  '/icons/icon-192x192.png',
  '/icons/icon-384x384.png',
  '/icons/icon-512x512.png'
];

const scheduledNotifications = new Map();

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(urlsToCache))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  return self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  // El HTML debe venir de la red para no dejar al usuario en una version
  // antigua. Si esta sin conexion, se usa el shell precargado de la PWA.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Los assets compilados tienen hash en el nombre y son seguros para cachear.
  event.respondWith(
    caches.match(event.request).then(async (cachedResponse) => {
      if (cachedResponse) return cachedResponse;

      const networkResponse = await fetch(event.request);
      if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
        return networkResponse;
      }

      const responseToCache = networkResponse.clone();
      event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseToCache))
      );
      return networkResponse;
    })
  );
});

self.addEventListener('push', (event) => {
  if (event.data) {
    const data = event.data.json();
    event.waitUntil(
      self.registration.showNotification(data.title, data.options)
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const urlToOpen = new URL(
    event.notification.data && event.notification.data.url
      ? event.notification.data.url
      : self.location.origin,
    self.location.origin
  );
  if (urlToOpen.origin !== self.location.origin) return;

  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === urlToOpen.href && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(urlToOpen.href);
      }
    })
  );
});

self.addEventListener('message', (event) => {
  if (!event.data) return;

  switch (event.data.type) {
    case 'SCHEDULE_NOTIFICATION':
      scheduleNotification(event.data.payload);
      break;
    case 'CANCEL_NOTIFICATIONS':
      cancelNotifications(event.data.payload.tag);
      break;
    case 'SKIP_WAITING':
      self.skipWaiting();
      break;
  }
});

/**
 * Programa una notificación para mostrarla en un momento específico
 */
function scheduleNotification(payload) {
  const { title, options, notifyAt } = payload;
  const tag = options.tag;

  if (scheduledNotifications.has(tag)) {
    clearTimeout(scheduledNotifications.get(tag));
    scheduledNotifications.delete(tag);
  }

  const notifyTime = new Date(notifyAt).getTime();
  const currentTime = Date.now();
  const timeUntilNotification = Math.max(0, notifyTime - currentTime);

  if (timeUntilNotification > 0) {
    const timeoutId = setTimeout(() => {
      self.registration.showNotification(title, options)
        .then(() => {
          scheduledNotifications.delete(tag);
        })
        .catch(error => {
          console.error(`Error al mostrar notificación: ${error.message}`);
        });
    }, timeUntilNotification);

    scheduledNotifications.set(tag, timeoutId);
  } else {
    self.registration.showNotification(title, options)
      .then(() => {
      })
      .catch(error => {
        console.error(`Error al mostrar notificación inmediata: ${error.message}`);
      });
  }
}

/**
 * Cancela todas las notificaciones programadas que empiezan con el tag proporcionado
 */
function cancelNotifications(tagPrefix) {
  for (const [tag, timeoutId] of scheduledNotifications.entries()) {
    if (tag.startsWith(tagPrefix)) {
      clearTimeout(timeoutId);
      scheduledNotifications.delete(tag);
    }
  }
}
