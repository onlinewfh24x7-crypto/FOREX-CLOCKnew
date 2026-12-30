/**
 * Future Web Push Adapter (No backend or paid service currently wired).
 *
 * Ordinary browser timers inside a PWA can only guarantee alerts while the app
 * is open or kept alive by the browser. To support true background push alerts
 * in the future (for example, using a self-hosted web-push worker with VAPID keys),
 * plug an implementation of `PushTransportAdapter` into `registerPushSubscription`.
 */

export interface PushCapabilities {
  supported: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
  serviceWorkerReady: boolean;
  pushConfigured: boolean;
}

export interface PushSubscriptionPayload {
  endpoint: string;
  keys?: {
    p256dh: string;
    auth: string;
  };
}

export interface PushTransportAdapter {
  readonly id: string;
  subscribe(vapidPublicKey: string): Promise<PushSubscriptionPayload | null>;
  unsubscribe(): Promise<boolean>;
}

export async function getPushCapabilities(): Promise<PushCapabilities> {
  if (typeof window === 'undefined') {
    return {
      supported: false,
      notificationPermission: 'unsupported',
      serviceWorkerReady: false,
      pushConfigured: false,
    };
  }

  const notificationPermission: NotificationPermission | 'unsupported' =
    'Notification' in window ? Notification.permission : 'unsupported';

  let serviceWorkerReady = false;
  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      serviceWorkerReady = Boolean(reg?.active || reg?.installing || reg?.waiting);
    } catch {
      serviceWorkerReady = false;
    }
  }

  const supported =
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  return {
    supported,
    notificationPermission,
    serviceWorkerReady,
    pushConfigured: false, // Local-only PWA mode by default
  };
}

export async function dispatchLocalNotification(
  title: string,
  body: string,
  tag: string
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const baseUrl = import.meta.env.BASE_URL || '/';
  const iconUrl = `${baseUrl}pwa-192x192.png`;

  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.active && reg.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: iconUrl,
          badge: iconUrl,
          tag,
          data: { url: baseUrl },
        });
        return true;
      }
    } catch {
      // Fall back to direct window Notification below
    }
  }

  try {
    new Notification(title, {
      body,
      icon: iconUrl,
      tag,
    });
    return true;
  } catch {
    return false;
  }
}
