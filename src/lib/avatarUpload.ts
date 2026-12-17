import { getApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, getStorage, ref, uploadBytesResumable } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { auth, db } from './firebase';

const MAX_INPUT_FILE_BYTES = 60 * 1024 * 1024; // 60 MB source image limit
const TARGET_SIZE_PX = 320;
const FIRESTORE_CHUNK_BYTES = 524_288; // 512 KB raw -> ~699 KB base64 (< 1 MiB doc limit)
const FIRESTORE_MAX_CHUNKS = 200; // ~100 MB ceiling per Firestore media asset
const MAX_FIRESTORE_MEDIA_BYTES = FIRESTORE_CHUNK_BYTES * FIRESTORE_MAX_CHUNKS;

export type UploadProgressCallback = (pct: number, stage: string) => void;

let cachedStorageAvailable: boolean | null = null;

async function isFirebaseStorageBucketAvailable(): Promise<boolean> {
  if (cachedStorageAvailable !== null) {
    return cachedStorageAvailable;
  }
  const bucket = typeof firebaseConfig.storageBucket === 'string' ? firebaseConfig.storageBucket.trim() : '';
  if (!bucket) {
    cachedStorageAvailable = false;
    return false;
  }
  try {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 1600);
    const resp = await fetch(
      `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucket)}/o`,
      { method: 'GET', signal: ctrl.signal }
    ).finally(() => window.clearTimeout(timer));
    // 404 means Storage bucket is not provisioned on this Firebase project
    cachedStorageAvailable = resp.status !== 404;
    return cachedStorageAvailable;
  } catch {
    cachedStorageAvailable = false;
    return false;
  }
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function padChunkIndex(idx: number): string {
  return String(idx).padStart(4, '0');
}

export function filenameToMediaId(filename: string): string {
  return filename.trim().replace(/\.([a-z0-9]+)$/i, '_$1');
}

export function extractMediaFilenameFromUrl(url: string): string | null {
  const clean = url.trim();
  const match = clean.match(/^\/api\/(?:assets\/video|assets|avatars)\/([^/?#]+)$/);
  return match ? match[1] : null;
}

async function persistBinaryToFirestoreMediaStore(params: {
  filename: string;
  kind: 'video' | 'image' | 'avatar';
  mimeType: string;
  bytes: Uint8Array;
  progressStart?: number;
  progressEnd?: number;
  onProgress?: UploadProgressCallback;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in required for permanent cloud storage.');
  }
  const { filename, kind, mimeType, bytes, onProgress } = params;
  const pStart = params.progressStart ?? 25;
  const pEnd = params.progressEnd ?? 96;
  const mediaId = filenameToMediaId(filename);
  if (!/^[a-zA-Z0-9_-]{8,128}_(mp4|webm|mov|jpg|png|webp|gif)$/.test(mediaId)) {
    throw new Error('Invalid permanent media identifier.');
  }
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_FIRESTORE_MEDIA_BYTES) {
    throw new Error(
      `File exceeds ${Math.floor(MAX_FIRESTORE_MEDIA_BYTES / (1024 * 1024))} MB permanent cloud limit.`
    );
  }

  const chunkCount = Math.max(1, Math.ceil(bytes.byteLength / FIRESTORE_CHUNK_BYTES));
  onProgress?.(pStart, 'Creating permanent cloud manifest...');

  const manifestRef = doc(db, 'media_assets', mediaId);
  await setDoc(manifestRef, {
    id: mediaId,
    filename,
    kind,
    mimeType: mimeType.slice(0, 64),
    byteSize: bytes.byteLength,
    chunkCount,
    createdByUid: user.uid,
    createdAt: serverTimestamp(),
  });

  const BATCH_CHUNK_LIMIT = 8;
  for (let startIdx = 0; startIdx < chunkCount; startIdx += BATCH_CHUNK_LIMIT) {
    const endIdx = Math.min(chunkCount, startIdx + BATCH_CHUNK_LIMIT);
    const batch = writeBatch(db);
    for (let i = startIdx; i < endIdx; i += 1) {
      const slice = bytes.subarray(i * FIRESTORE_CHUNK_BYTES, (i + 1) * FIRESTORE_CHUNK_BYTES);
      const chunkId = padChunkIndex(i);
      const chunkRef = doc(db, 'media_assets', mediaId, 'chunks', chunkId);
      batch.set(chunkRef, {
        id: chunkId,
        mediaId,
        chunkIndex: i,
        dataBase64: uint8ToBase64(slice),
      });
    }
    await batch.commit();
    const frac = endIdx / chunkCount;
    const pct = Math.round(pStart + frac * (pEnd - pStart));
    onProgress?.(
      pct,
      `Saving permanently to cloud (${endIdx}/${chunkCount} chunks)...`
    );
  }
}

async function tryUploadToFirebaseStorage(params: {
  storagePath: string;
  blob: Blob;
  contentType: string;
  onProgress?: UploadProgressCallback;
}): Promise<string | null> {
  const available = await isFirebaseStorageBucketAvailable();
  if (!available) return null;

  try {
    const storage = getStorage(getApp());
    const storageRef = ref(storage, params.storagePath);
    const task = uploadBytesResumable(storageRef, params.blob, {
      contentType: params.contentType,
      cacheControl: 'public, max-age=31536000, immutable',
    });

    await new Promise<void>((resolve, reject) => {
      task.on(
        'state_changed',
        (snap) => {
          if (snap.totalBytes > 0) {
            const pct = Math.round((snap.bytesTransferred / snap.totalBytes) * 90) + 5;
            params.onProgress?.(Math.min(95, pct), `Uploading to Firebase Storage (${pct}%)...`);
          }
        },
        (err) => reject(err),
        () => resolve()
      );
    });

    return await getDownloadURL(task.snapshot.ref);
  } catch {
    return null;
  }
}

export async function deleteMediaAssetByUrl(url: string): Promise<void> {
  const filename = extractMediaFilenameFromUrl(url);
  if (!filename) return;
  const mediaId = filenameToMediaId(filename);
  if (!/^[a-zA-Z0-9_-]{8,128}_(mp4|webm|mov|jpg|png|webp|gif)$/.test(mediaId)) {
    return;
  }
  try {
    const chunksSnap = await getDocs(
      query(collection(db, 'media_assets', mediaId, 'chunks'), limit(200))
    );
    for (let i = 0; i < chunksSnap.docs.length; i += 25) {
      const batch = writeBatch(db);
      for (const d of chunksSnap.docs.slice(i, i + 25)) {
        batch.delete(d.ref);
      }
      await batch.commit();
    }
    await deleteDoc(doc(db, 'media_assets', mediaId));
  } catch {
    // Non-fatal cleanup
  }
}

function dataUrlToBytesAndMime(dataUrl: string): { mimeType: string; bytes: Uint8Array } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { mimeType: match[1], bytes };
}

function readImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Selected file could not be decoded as an image.'));
    };
    img.src = objectUrl;
  });
}

async function compressAvatarToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  if (file.size > MAX_INPUT_FILE_BYTES) {
    throw new Error('Photo must be smaller than 60 MB.');
  }

  const img = await readImageElement(file);
  const canvas = document.createElement('canvas');
  canvas.width = TARGET_SIZE_PX;
  canvas.height = TARGET_SIZE_PX;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is unavailable in this browser.');
  }

  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = Math.max(0, Math.floor((img.naturalWidth - side) / 2));
  const sy = Math.max(0, Math.floor((img.naturalHeight - side) / 2));
  ctx.drawImage(img, sx, sy, side, side, 0, 0, TARGET_SIZE_PX, TARGET_SIZE_PX);

  let dataUrl = canvas.toDataURL('image/jpeg', 0.84);
  if (dataUrl.length > 300_000) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.68);
  }
  return dataUrl;
}

export async function uploadProfilePhoto(file: File): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in required to upload a profile photo.');
  }

  const imageDataUrl = await compressAvatarToDataUrl(file);
  const decoded = dataUrlToBytesAndMime(imageDataUrl);
  const idToken = await user.getIdToken();

  const resp = await fetch('/api/profile/avatar', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ imageDataUrl }),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    avatarUrl?: string;
    error?: string;
  };
  if (!resp.ok || !data.avatarUrl) {
    throw new Error(data.error || 'Failed to upload profile photo.');
  }

  const filename = extractMediaFilenameFromUrl(data.avatarUrl);
  if (filename && decoded) {
    try {
      await persistBinaryToFirestoreMediaStore({
        filename,
        kind: 'avatar',
        mimeType: decoded.mimeType,
        bytes: decoded.bytes,
      });
    } catch {
      // Best-effort cloud mirror for profile photos
    }
  }
  return data.avatarUrl;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

async function prepareCustomAssetDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file (PNG, WebP, GIF, or JPG).');
  }
  if (file.size > MAX_INPUT_FILE_BYTES) {
    throw new Error('Image must be smaller than 60 MB.');
  }

  if (file.type === 'image/gif') {
    if (file.size > 35 * 1024 * 1024) {
      throw new Error('Animated GIF must be 35 MB or smaller.');
    }
    return readFileAsDataUrl(file);
  }

  const img = await readImageElement(file);
  const maxDim = 512;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const targetW = Math.max(1, Math.round((img.naturalWidth || maxDim) * scale));
  const targetH = Math.max(1, Math.round((img.naturalHeight || maxDim) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is unavailable in this browser.');
  }

  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const keepAlpha = file.type === 'image/png' || file.type === 'image/webp';
  if (keepAlpha) {
    let dataUrl = canvas.toDataURL('image/png');
    if (dataUrl.length > 740_000) {
      const webp = canvas.toDataURL('image/webp', 0.9);
      if (webp.startsWith('data:image/webp')) {
        dataUrl = webp;
      }
    }
    if (dataUrl.length > 740_000) {
      const webpLow = canvas.toDataURL('image/webp', 0.72);
      if (webpLow.startsWith('data:image/webp')) {
        dataUrl = webpLow;
      }
    }
    return dataUrl;
  }

  let dataUrl = canvas.toDataURL('image/jpeg', 0.88);
  if (dataUrl.length > 500_000) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.72);
  }
  return dataUrl;
}

export async function uploadCustomAsset(
  file: File,
  onProgress?: UploadProgressCallback
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in required to upload custom artwork.');
  }

  onProgress?.(10, 'Preparing custom artwork...');
  const imageDataUrl = await prepareCustomAssetDataUrl(file);
  const decoded = dataUrlToBytesAndMime(imageDataUrl);

  // Primary: upload directly to Firebase Storage when enabled
  if (decoded) {
    const ext =
      decoded.mimeType === 'image/gif'
        ? 'gif'
        : decoded.mimeType === 'image/png'
          ? 'png'
          : decoded.mimeType === 'image/webp'
            ? 'webp'
            : 'jpg';
    const blob = new Blob([decoded.bytes.buffer as ArrayBuffer], { type: decoded.mimeType });
    const fbUrl = await tryUploadToFirebaseStorage({
      storagePath: `custom_gift_assets/asset-${Date.now()}-${Math.random().toString(16).slice(2, 10)}.${ext}`,
      blob,
      contentType: decoded.mimeType,
      onProgress,
    });
    if (fbUrl) {
      onProgress?.(100, 'Artwork saved permanently to Firebase Storage!');
      return fbUrl;
    }
  }

  onProgress?.(35, 'Uploading artwork to server cache...');
  const idToken = await user.getIdToken(true);
  const resp = await fetch('/api/assets/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ imageDataUrl }),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    assetUrl?: string;
    error?: string;
  };
  if (!resp.ok || !data.assetUrl) {
    throw new Error(data.error || 'Failed to upload custom artwork.');
  }

  const filename = extractMediaFilenameFromUrl(data.assetUrl);
  if (filename && decoded) {
    await persistBinaryToFirestoreMediaStore({
      filename,
      kind: 'image',
      mimeType: decoded.mimeType,
      bytes: decoded.bytes,
      progressStart: 50,
      progressEnd: 98,
      onProgress,
    });
  }
  onProgress?.(100, 'Artwork saved permanently in cloud database!');
  return data.assetUrl;
}

const MAX_VIDEO_UPLOAD_BYTES = 250 * 1024 * 1024;
const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

function probeVideoDurationSec(file: File): Promise<number> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute('src');
      video.load();
    };
    const fallbackTimer = window.setTimeout(() => {
      cleanup();
      resolve(10);
    }, 3500);
    video.onloadedmetadata = () => {
      window.clearTimeout(fallbackTimer);
      const rawSec =
        Number.isFinite(video.duration) && video.duration > 0 ? Math.round(video.duration) : 10;
      cleanup();
      resolve(rawSec);
    };
    video.onerror = () => {
      window.clearTimeout(fallbackTimer);
      cleanup();
      resolve(10);
    };
    video.src = objectUrl;
  });
}

/**
 * Extracts a crisp thumbnail image File from the uploaded gift video (~0.4s frame)
 * so custom gift cards always display a permanent thumbnail without extra manual steps.
 */
export function captureVideoThumbnailFile(file: File): Promise<File | null> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    let settled = false;
    const finish = (result: File | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute('src');
      video.load();
      resolve(result);
    };
    const timer = window.setTimeout(() => finish(null), 5000);

    video.onloadeddata = () => {
      try {
        const targetTime =
          Number.isFinite(video.duration) && video.duration > 0.6
            ? Math.min(0.6, video.duration * 0.25)
            : 0.05;
        video.currentTime = targetTime;
      } catch {
        finish(null);
      }
    };
    video.onseeked = () => {
      try {
        const w = Math.max(1, video.videoWidth || 360);
        const h = Math.max(1, video.videoHeight || 360);
        const scale = Math.min(1, 360 / Math.max(w, h));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              finish(null);
              return;
            }
            finish(new File([blob], 'gift-thumb.jpg', { type: 'image/jpeg' }));
          },
          'image/jpeg',
          0.86
        );
      } catch {
        finish(null);
      }
    };
    video.onerror = () => finish(null);
    video.src = objectUrl;
  });
}

/**
 * Permanently uploads a custom gift video (Firebase Storage when enabled, or
 * chunked Cloud Firestore + warm server streaming cache) so it survives new
 * app links, refreshes, rebuilds, redeployments, and cross-device playback.
 */
export async function uploadCustomGiftVideo(
  file: File,
  onProgress?: UploadProgressCallback
): Promise<{ videoUrl: string; detectedDurationSec: number }> {
  const mime =
    file.type ||
    (file.name.toLowerCase().endsWith('.webm')
      ? 'video/webm'
      : file.name.toLowerCase().endsWith('.mov')
        ? 'video/quicktime'
        : 'video/mp4');
  if (!ALLOWED_VIDEO_MIMES.has(mime)) {
    throw new Error('Please upload an MP4, WebM, or MOV video file.');
  }
  if (file.size === 0) {
    throw new Error('Selected video file is empty.');
  }
  if (file.size > MAX_VIDEO_UPLOAD_BYTES) {
    throw new Error('Video is too large. Please keep custom gift videos under 250 MB.');
  }

  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in as Super Admin before uploading gift videos.');
  }

  onProgress?.(5, 'Reading video duration...');
  const detectedDurationSec = await probeVideoDurationSec(file);

  // 1. Prefer Firebase Storage directly if bucket is active on this Firebase project
  const ext = mime === 'video/webm' ? 'webm' : mime === 'video/quicktime' ? 'mov' : 'mp4';
  const storageUrl = await tryUploadToFirebaseStorage({
    storagePath: `custom_gift_videos/video-${Date.now()}-${Math.random().toString(16).slice(2, 10)}.${ext}`,
    blob: file,
    contentType: mime,
    onProgress,
  });
  if (storageUrl) {
    onProgress?.(100, 'Video saved permanently to Firebase Storage!');
    return {
      videoUrl: storageUrl,
      detectedDurationSec,
    };
  }

  // 2. Permanent Cloud Firestore Storage (survives all app links, refreshes & redeploys)
  if (file.size > MAX_FIRESTORE_MEDIA_BYTES) {
    throw new Error(
      `Video is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Please compress custom gift videos under ${Math.floor(MAX_FIRESTORE_MEDIA_BYTES / (1024 * 1024))} MB or enable Firebase Storage in Firebase Console.`
    );
  }

  onProgress?.(12, 'Uploading video to server stream cache...');
  const idToken = await user.getIdToken(true);
  const resp = await fetch('/api/assets/upload-video', {
    method: 'POST',
    headers: {
      'Content-Type': mime,
      Authorization: `Bearer ${idToken}`,
    },
    body: file,
  });

  const data = (await resp.json().catch(() => ({}))) as {
    videoUrl?: string;
    error?: string;
  };
  if (!resp.ok || !data.videoUrl) {
    throw new Error(data.error || 'Failed to upload custom gift video.');
  }

  const filename = extractMediaFilenameFromUrl(data.videoUrl);
  if (!filename) {
    throw new Error('Unexpected permanent video path returned from server.');
  }

  onProgress?.(22, 'Reading binary for permanent cloud backup...');
  const bytes = new Uint8Array(await file.arrayBuffer());
  await persistBinaryToFirestoreMediaStore({
    filename,
    kind: 'video',
    mimeType: mime,
    bytes,
    progressStart: 25,
    progressEnd: 98,
    onProgress,
  });

  onProgress?.(100, 'Custom gift video saved permanently to cloud!');
  return {
    videoUrl: data.videoUrl,
    detectedDurationSec,
  };
}
