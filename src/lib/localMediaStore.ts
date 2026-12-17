const DB_NAME = 'yari_local_media_db';
const DB_VERSION = 2;
const STORE_NAME = 'tracks';

export interface StoredLocalMediaRecord {
  id: string;
  uid: string;
  title: string;
  artist: string;
  kind: 'audio' | 'video';
  mimeType: string;
  data?: ArrayBuffer;
  blob?: Blob;
  addedAt: number;
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('by_uid', 'uid', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open media DB'));
  });
}

export async function fileToStoredRecord(params: {
  id: string;
  uid: string;
  title: string;
  artist: string;
  kind: 'audio' | 'video';
  file: File;
  addedAt: number;
}): Promise<StoredLocalMediaRecord> {
  const mimeType =
    params.file.type || (params.kind === 'video' ? 'video/mp4' : 'audio/mpeg');
  try {
    const buffer = await params.file.arrayBuffer();
    return {
      id: params.id,
      uid: params.uid,
      title: params.title,
      artist: params.artist,
      kind: params.kind,
      mimeType,
      data: buffer,
      addedAt: params.addedAt,
    };
  } catch {
    return {
      id: params.id,
      uid: params.uid,
      title: params.title,
      artist: params.artist,
      kind: params.kind,
      mimeType,
      blob: params.file,
      addedAt: params.addedAt,
    };
  }
}

export function recordToBlobUrl(rec: StoredLocalMediaRecord): string | null {
  try {
    if (rec.data) {
      const blob = new Blob([rec.data], {
        type: rec.mimeType || (rec.kind === 'video' ? 'video/mp4' : 'audio/mpeg'),
      });
      return URL.createObjectURL(blob);
    }
    if (rec.blob) {
      return URL.createObjectURL(rec.blob);
    }
  } catch {
    // ignore
  }
  return null;
}

export async function saveLocalMediaTracks(records: StoredLocalMediaRecord[]): Promise<void> {
  if (records.length === 0) return;
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const rec of records) {
        store.put(rec);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error || new Error('Failed to save media tracks'));
      };
    });
  } catch {
    // Non-fatal: in-memory playback still works
  }
}

export async function loadLocalMediaTracks(uid: string): Promise<StoredLocalMediaRecord[]> {
  if (!uid) return [];
  try {
    const db = await openMediaDb();
    return await new Promise<StoredLocalMediaRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const index = store.index('by_uid');
      const req = index.getAll(IDBKeyRange.only(uid));
      req.onsuccess = () => {
        db.close();
        const rows = Array.isArray(req.result) ? (req.result as StoredLocalMediaRecord[]) : [];
        rows.sort((a, b) => b.addedAt - a.addedAt);
        resolve(rows);
      };
      req.onerror = () => {
        db.close();
        reject(req.error || new Error('Failed to load local tracks'));
      };
    });
  } catch {
    return [];
  }
}

export async function deleteLocalMediaTrack(id: string): Promise<void> {
  if (!id) return;
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Non-fatal
  }
}
