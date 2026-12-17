export const CANONICAL_PUBLIC_APP_ORIGIN =
  'https://ais-pre-ghjhxekjopskzfj5l67rkf-71282029595.asia-northeast1.run.app';

const DEEP_LINK_STORAGE_KEY = 'yari_pending_deep_link_v1';
const CUSTOM_ORIGIN_STORAGE_KEY = 'yari_custom_public_origin_v1';

export interface PendingDeepLink {
  room?: string;
  invite?: string;
  capturedAt: number;
}

/**
 * Normalizes a custom published URL or domain (e.g. `dosti.app` or `https://dosti.app/`)
 * into a clean origin (`https://dosti.app`). Returns empty string if invalid.
 */
export function normalizePublicOrigin(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.origin.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function getCustomPublicOrigin(): string {
  if (typeof window === 'undefined') return '';
  try {
    const saved = window.localStorage.getItem(CUSTOM_ORIGIN_STORAGE_KEY) || '';
    return normalizePublicOrigin(saved);
  } catch {
    return '';
  }
}

export function setCustomPublicOrigin(raw: string): string {
  const normalized = normalizePublicOrigin(raw);
  if (typeof window !== 'undefined') {
    try {
      if (normalized) {
        window.localStorage.setItem(CUSTOM_ORIGIN_STORAGE_KEY, normalized);
      } else {
        window.localStorage.removeItem(CUSTOM_ORIGIN_STORAGE_KEY);
      }
    } catch {
      // Ignore storage write errors
    }
  }
  return normalized;
}

/**
 * Returns the public shareable origin for the DOSTI app.
 * Prefers a saved custom/published DOSTI domain when configured; otherwise
 * uses the live origin (converting dev preview origins to public shared origins).
 */
export function getPublicAppOrigin(): string {
  const custom = getCustomPublicOrigin();
  if (custom) {
    return custom;
  }

  if (typeof window === 'undefined' || !window.location?.origin) {
    return CANONICAL_PUBLIC_APP_ORIGIN;
  }

  const origin = window.location.origin;

  if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
    return CANONICAL_PUBLIC_APP_ORIGIN;
  }

  if (origin.includes('://ais-dev-')) {
    return origin.replace('://ais-dev-', '://ais-pre-');
  }

  return origin;
}

export function buildAppShareUrl(inviteYariId?: string | null): string {
  const origin = getPublicAppOrigin();
  const cleanId = (inviteYariId || '').trim();
  if (!cleanId) {
    return `${origin}/`;
  }
  const params = new URLSearchParams();
  params.set('invite', cleanId);
  return `${origin}/?${params.toString()}`;
}

export function buildRoomShareUrl(
  roomNumber: string,
  inviteYariId?: string | null
): string {
  const origin = getPublicAppOrigin();
  const params = new URLSearchParams();
  const cleanRoom = roomNumber.trim();
  if (cleanRoom) {
    params.set('room', cleanRoom);
  }
  const cleanId = (inviteYariId || '').trim();
  if (cleanId) {
    params.set('invite', cleanId);
  }
  const query = params.toString();
  return query ? `${origin}/?${query}` : `${origin}/`;
}

export function buildShareMessage(options: {
  url: string;
  roomName?: string;
  roomNumber?: string;
  inviterName?: string;
}): string {
  const { url, roomName, roomNumber, inviterName } = options;
  if (roomNumber) {
    const label = roomName ? `"${roomName}" (Room #${roomNumber})` : `Room #${roomNumber}`;
    return `🎙️ DOSTI Live Voice Party — Join ${label} now!\nOpen & Install DOSTI App: ${url}`;
  }
  if (inviterName) {
    return `🎙️ ${inviterName} invited you to DOSTI — Live Social Voice Chat!\nJoin live voice rooms, gifts & friends. Open & Install DOSTI App: ${url}`;
  }
  return `🎙️ DOSTI — Live Social Voice Chat!\nJoin live voice rooms, music & hangouts with friends. Open & Install DOSTI App: ${url}`;
}

export function buildWhatsAppShareHref(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function buildTelegramShareHref(url: string, text: string): string {
  const cleanText = text.replace(url, '').trim();
  return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(cleanText)}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to execCommand below
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      textarea.style.pointerEvents = 'none';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  }

  return false;
}

/**
 * Captures `?room=` and `?invite=` query parameters from the current URL
 * and stores them in sessionStorage so they persist across Google/OTP login.
 */
export function capturePendingDeepLink(): PendingDeepLink | null {
  if (typeof window === 'undefined') return null;

  try {
    const params = new URLSearchParams(window.location.search);
    const rawRoom = (params.get('room') || '').trim();
    const rawInvite = (params.get('invite') || '').trim();

    if (rawRoom || rawInvite) {
      const payload: PendingDeepLink = {
        ...(rawRoom ? { room: rawRoom } : {}),
        ...(rawInvite ? { invite: rawInvite } : {}),
        capturedAt: Date.now(),
      };
      sessionStorage.setItem(DEEP_LINK_STORAGE_KEY, JSON.stringify(payload));
      return payload;
    }
  } catch {
    // Ignore storage/URL parsing errors
  }

  return readPendingDeepLink();
}

export function readPendingDeepLink(): PendingDeepLink | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(DEEP_LINK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingDeepLink;
    // Expire deep-links older than 30 minutes
    if (!parsed || Date.now() - (parsed.capturedAt || 0) > 30 * 60 * 1000) {
      sessionStorage.removeItem(DEEP_LINK_STORAGE_KEY);
      return null;
    }
    if (!parsed.room && !parsed.invite) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingDeepLink(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(DEEP_LINK_STORAGE_KEY);
    const url = new URL(window.location.href);
    if (url.searchParams.has('room') || url.searchParams.has('invite')) {
      url.searchParams.delete('room');
      url.searchParams.delete('invite');
      const cleaned = url.pathname + (url.searchParams.toString() ? `?${url.searchParams.toString()}` : '') + url.hash;
      window.history.replaceState({}, '', cleaned);
    }
  } catch {
    // Ignore history/storage errors
  }
}
