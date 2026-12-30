/* Custom Service Worker event handlers imported by Workbox generateSW.
 * Handles notification clicks so tapping an alert focuses or opens FOREX CLOCK
 * under its deployed scope (e.g., /FOREX-CLOCKnew/ on GitHub Pages).
 * Also includes a structured Web Push hook ready for future VAPID server integration
 * (no paid services or backend required for local operation).
 */

function getAppBasePath() {
  try {
    if (self.registration && self.registration.scope) {
      const scopePath = new URL(self.registration.scope).pathname;
      return scopePath.endsWith('/') ? scopePath : scopePath + '/';
    }
  } catch {
    // Fallback to service worker directory path
  }
  const swDir = new URL('./', self.location.href).pathname;
  return swDir.endsWith('/') ? swDir : swDir + '/';
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const basePath = getAppBasePath();
  const appScopeUrl = new URL(basePath, self.location.origin).href;
  const targetUrl = (event.notification.data && event.notification.data.url) || basePath;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(appScopeUrl) && 'focus' in client) {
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
  const basePath = getAppBasePath();
  const iconUrl = basePath + 'pwa-192x192.png';

  try {
    const payload = event.data.json();
    const title = payload.title || 'FOREX CLOCK Alert';
    const options = {
      body: payload.body || 'Scheduled market session alert.',
      icon: iconUrl,
      badge: iconUrl,
      tag: payload.tag || 'forex-clock-push',
      data: { url: payload.url || basePath },
      renotify: true,
    };
    event.waitUntil(self.registration.showNotification(title, options));
  } catch {
    const text = event.data.text();
    event.waitUntil(
      self.registration.showNotification('FOREX CLOCK Alert', {
        body: text,
        icon: iconUrl,
        badge: iconUrl,
        data: { url: basePath },
      })
    );
  }
});
