import { enableNetwork } from 'firebase/firestore';
import { auth, db } from './firebase';

export type AutoHealAction =
  | 'clear_stale_room'
  | 'reset_audio'
  | 'trim_queues'
  | 'refresh_catalog'
  | 'reconnect_realtime'
  | 'clear_corrupt_cache';

export interface AutoHealRecord {
  id: string;
  atMs: number;
  route: string;
  error: string;
  source: 'gemini' | 'guardian';
  severity: 'low' | 'medium' | 'high';
  diagnosis: string;
  fixSummary: string;
  actions: AutoHealAction[];
}

export interface SystemHealthMetrics {
  status: string;
  uptimeSec: number;
  activeVoiceRooms: number;
  activeVoicePeers: number;
  rssMb: number;
  heapUsedMb: number;
  limits: {
    avatarMb: number;
    assetMb: number;
    videoMb: number;
  };
  aiReady: boolean;
}

const MAX_RECORDS = 25;
const records: AutoHealRecord[] = [];
const listeners = new Set<() => void>();
const recentErrorTimestamps = new Map<string, number>();
let installed = false;

function emitRecordsUpdate(): void {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  }
}

function pushRecord(rec: AutoHealRecord): void {
  records.unshift(rec);
  if (records.length > MAX_RECORDS) {
    records.length = MAX_RECORDS;
  }
  emitRecordsUpdate();
}

export function getAutoHealHistory(): AutoHealRecord[] {
  return [...records];
}

export function subscribeAutoHealHistory(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function sanitizeLocalStorageCache(): number {
  let cleared = 0;
  try {
    const keysToCheck: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('yari_')) {
        keysToCheck.push(k);
      }
    }
    for (const key of keysToCheck) {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const trimmed = raw.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          JSON.parse(trimmed);
        } catch {
          window.localStorage.removeItem(key);
          cleared += 1;
        }
      }
    }
  } catch {
    // storage access disabled in private mode
  }
  return cleared;
}

export function executeHealActions(actions: AutoHealAction[]): void {
  for (const action of actions) {
    switch (action) {
      case 'clear_corrupt_cache': {
        sanitizeLocalStorageCache();
        break;
      }
      case 'reconnect_realtime': {
        void enableNetwork(db).catch(() => {});
        break;
      }
      case 'clear_stale_room':
      case 'reset_audio':
      case 'trim_queues':
      case 'refresh_catalog': {
        try {
          window.dispatchEvent(new CustomEvent('yari:autoheal', { detail: { action } }));
        } catch {
          // ignore
        }
        break;
      }
      default:
        break;
    }
  }
}

function localQuickDiagnosis(errorText: string): AutoHealAction[] {
  const low = errorText.toLowerCase();
  const actions: AutoHealAction[] = [];
  if (low.includes('json') || low.includes('syntax') || low.includes('localstorage')) {
    actions.push('clear_corrupt_cache');
  }
  if (low.includes('offline') || low.includes('network') || low.includes('unavailable') || low.includes('ws')) {
    actions.push('reconnect_realtime');
  }
  if (low.includes('audio') || low.includes('mic') || low.includes('webrtc')) {
    actions.push('reset_audio');
  }
  if (low.includes('gift') || low.includes('banner') || low.includes('room')) {
    actions.push('trim_queues', 'refresh_catalog');
  }
  if (actions.length === 0) {
    actions.push('trim_queues', 'reconnect_realtime');
  }
  return Array.from(new Set(actions));
}

export async function runAutoHeal(
  errorText: string,
  options?: { route?: string; context?: string; force?: boolean }
): Promise<AutoHealRecord> {
  const cleanError = (errorText || 'System diagnostic scan').slice(0, 500);
  const route = (options?.route || window.location.pathname || 'app').slice(0, 120);
  const now = Date.now();

  if (!options?.force) {
    const prev = recentErrorTimestamps.get(cleanError);
    if (prev && now - prev < 30_000) {
      const existing = records[0] || {
        id: `heal-${now}`,
        atMs: now,
        route,
        error: cleanError,
        source: 'guardian' as const,
        severity: 'low' as const,
        diagnosis: cleanError,
        fixSummary: 'Deduplicated recent recovery.',
        actions: localQuickDiagnosis(cleanError),
      };
      return existing;
    }
    recentErrorTimestamps.set(cleanError, now);
    if (recentErrorTimestamps.size > 100) {
      for (const [k, ts] of recentErrorTimestamps.entries()) {
        if (now - ts > 60_000) recentErrorTimestamps.delete(k);
      }
    }
  }

  // Apply immediate safe local recovery first
  const quickActions = localQuickDiagnosis(cleanError);
  executeHealActions(quickActions);

  let record: AutoHealRecord = {
    id: `heal-${now}-${Math.random().toString(36).slice(2, 6)}`,
    atMs: now,
    route,
    error: cleanError,
    source: 'guardian',
    severity: 'low',
    diagnosis: cleanError,
    fixSummary: 'Local cache, queue, and connection recovery completed.',
    actions: quickActions,
  };

  try {
    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
      const resp = await fetch('/api/ai/auto-heal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          error: cleanError,
          route,
          context: (options?.context || '').slice(0, 600),
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          source?: 'gemini' | 'guardian';
          severity?: 'low' | 'medium' | 'high';
          diagnosis?: string;
          fixSummary?: string;
          actions?: AutoHealAction[];
        };
        const aiActions = Array.isArray(data.actions) && data.actions.length > 0 ? data.actions : quickActions;
        executeHealActions(aiActions);
        record = {
          ...record,
          source: data.source === 'gemini' ? 'gemini' : 'guardian',
          severity: data.severity || 'medium',
          diagnosis: data.diagnosis || cleanError,
          fixSummary: data.fixSummary || record.fixSummary,
          actions: Array.from(new Set([...quickActions, ...aiActions])),
        };
      }
    }
  } catch {
    // Keep immediate deterministic local recovery when offline
  }

  pushRecord(record);
  return record;
}

export async function fetchSystemHealthMetrics(): Promise<SystemHealthMetrics | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    const token = await user.getIdToken();
    const resp = await fetch('/api/system/health-metrics', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) return null;
    return (await resp.json()) as SystemHealthMetrics;
  } catch {
    return null;
  }
}

export function installGlobalAutoHealer(): () => void {
  if (installed) return () => undefined;
  installed = true;
  sanitizeLocalStorageCache();

  const onError = (event: ErrorEvent) => {
    const msg = event.message || event.error?.message || '';
    if (!msg || msg.includes('ResizeObserver') || msg.includes('WebSocket')) return;
    void runAutoHeal(msg, { route: 'window.error' });
  };

  const onRejection = (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    const msg =
      reason instanceof Error
        ? reason.message
        : typeof reason === 'string'
          ? reason
          : '';
    if (!msg || msg.includes('WebSocket') || msg.includes('AbortError')) return;
    void runAutoHeal(msg, { route: 'unhandledrejection' });
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);

  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
    installed = false;
  };
}
