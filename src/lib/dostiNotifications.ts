export type DostiNotifPermission = 'granted' | 'denied' | 'default' | 'unsupported';

export function getDostiNotificationPermission(): DostiNotifPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestDostiNotificationPermission(): Promise<DostiNotifPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  try {
    const res = await Notification.requestPermission();
    return res;
  } catch {
    return Notification.permission;
  }
}

export interface DostiBannerNotificationOptions {
  title?: string;
  body: string;
  tag?: string;
}

/**
 * Displays a rich OS/browser notification branded strictly as DOSTI
 * including the DOSTI icon and DOSTI widescreen banner image.
 */
export async function showDostiBannerNotification(
  options: DostiBannerNotificationOptions
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const rawTitle = (options.title || '').trim();
  const title = rawTitle
    ? rawTitle.toLowerCase().includes('dosti')
      ? rawTitle
      : `DOSTI · ${rawTitle}`
    : 'DOSTI — Social Voice Chat';

  const notifOptions: NotificationOptions & { image?: string } = {
    body: options.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    image: '/dosti-og-card.png',
    tag: options.tag || `dosti-banner-${Date.now()}`,
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1200)),
      ]);
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, notifOptions);
        return true;
      }
    }
  } catch {
    // Fallback to window Notification constructor below
  }

  try {
    const n = new Notification(title, notifOptions);
    window.setTimeout(() => n.close(), 3000);
    return true;
  } catch {
    return false;
  }
}
