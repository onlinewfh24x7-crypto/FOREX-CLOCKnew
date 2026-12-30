/* Custom Service Worker event handlers imported by Workbox generateSW.
 * Handles notification clicks so tapping an alert focuses or opens FOREX CLOCK.
 * Also includes a structured Web Push hook ready for future VAPID server integration
 * (no paid services or backend required for local operation).
 */

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});

/* Future Web Push integration point:
 * When a self-hosted or free-tier push server is later connected with VAPID keys,
 * incoming push payloads will be rendered here even when the browser tab is closed.
 */
self.addEventListener('push', (event) => {
  if (!event.data) return;
  try {
    const payload = event.data.json();
    const title = payload.title || 'FOREX CLOCK Alert';
    const options = {
      body: payload.body || 'Scheduled market session alert.',
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: payload.tag || 'forex-clock-push',
      data: { url: payload.url || '/' },
      renotify: true,
    };
    event.waitUntil(self.registration.showNotification(title, options));
  } catch {
    const text = event.data.text();
    event.waitUntil(
      self.registration.showNotification('FOREX CLOCK Alert', {
        body: text,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        data: { url: '/' },
      })
    );
  }
});
