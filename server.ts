import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import zlib from 'zlib';
import express, { type Request, type Response, type NextFunction } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Load Firebase config from provisioned config (never hardcode private secrets)
const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
let FIREBASE_PROJECT_ID = '';
let FIRESTORE_DATABASE_ID = '(default)';
let FIREBASE_API_KEY = '';
try {
  if (fs.existsSync(firebaseConfigPath)) {
    const parsed = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));
    FIREBASE_PROJECT_ID = typeof parsed.projectId === 'string' ? parsed.projectId : '';
    FIRESTORE_DATABASE_ID =
      typeof parsed.firestoreDatabaseId === 'string' && parsed.firestoreDatabaseId.trim()
        ? parsed.firestoreDatabaseId.trim()
        : '(default)';
    FIREBASE_API_KEY = typeof parsed.apiKey === 'string' ? parsed.apiKey : '';
  }
} catch {
  FIREBASE_PROJECT_ID = '';
  FIRESTORE_DATABASE_ID = '(default)';
  FIREBASE_API_KEY = '';
}
const SUPER_ADMIN_EMAIL = 'pujans305@gmail.com';
function isSuperAdminUser(user: VerifiedUser | undefined): boolean {
  return Boolean(
    user &&
      user.email.toLowerCase() === SUPER_ADMIN_EMAIL &&
      user.emailVerified
  );
}

// ==================== FIREBASE ID TOKEN VERIFIER (NO IAM REQUIRED) ====================
interface CachedCerts {
  certs: Record<string, string>;
  expiresAt: number;
}

let cachedCerts: CachedCerts | null = null;

async function getGoogleCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAt > now) {
    return cachedCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase public verification certificates');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Math.min(Number(maxAgeMatch[1]), 3600) : 1800;
  const certs = (await resp.json()) as Record<string, string>;
  cachedCerts = { certs, expiresAt: now + maxAgeSec * 1000 };
  return certs;
}

function decodeBase64Url(str: string): Buffer {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedUser> {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error('Firebase project ID is not configured');
  }
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed token');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm or missing key ID');
  }

  const certs = await getGoogleCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Unknown signing key ID');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signature = decodeBase64Url(sigB64);
  if (!verifier.verify(certPem, signature)) {
    throw new Error('Invalid token signature');
  }

  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Token audience mismatch');
  }
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error('Token issuer mismatch');
  }
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) {
    throw new Error('Invalid token subject');
  }
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Token expired');
  }
  if (!payload.iat || payload.iat > nowSec + 300) {
    throw new Error('Token issued-at invalid');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : '',
    emailVerified: Boolean(payload.email_verified),
  };
}

// ==================== SERVER-SIDE RTC TOKEN GENERATORS ====================
// Standard Agora AccessToken2 HMAC-SHA256 Token Builder (server-side only)
function packUint16(v: number): Buffer {
  const b = Buffer.alloc(2);
  b.writeUInt16LE(v, 0);
  return b;
}

function packUint32(v: number): Buffer {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(v >>> 0, 0);
  return b;
}

function packBytes(buf: Buffer): Buffer {
  return Buffer.concat([packUint16(buf.length), buf]);
}

function buildAgoraRtcToken(
  appId: string,
  appCertificate: string,
  channelName: string,
  uidAccount: string,
  role: 'publisher' | 'subscriber',
  expireSeconds: number
): string {
  const issueTs = Math.floor(Date.now() / 1000);
  const salt = crypto.randomInt(1, 99999999);
  const serviceTypeRtc = 1;

  // Privileges: 1 = JoinChannel, 2 = PublishAudioStream
  const privEntries: Buffer[] = [
    packUint16(1),
    packUint32(expireSeconds),
  ];
  if (role === 'publisher') {
    privEntries.push(packUint16(2), packUint32(expireSeconds));
  }
  const privCount = role === 'publisher' ? 2 : 1;
  const servicePayload = Buffer.concat([
    packUint16(serviceTypeRtc),
    packUint16(privCount),
    ...privEntries,
    packBytes(Buffer.from(channelName, 'utf8')),
    packBytes(Buffer.from(uidAccount, 'utf8')),
  ]);

  const signingBuf = Buffer.concat([
    packBytes(Buffer.from(appId, 'utf8')),
    packUint32(issueTs),
    packUint32(expireSeconds),
    packUint32(salt),
    packUint16(1),
    servicePayload,
  ]);

  const k1 = crypto
    .createHmac('sha256', packUint32(issueTs))
    .update(appCertificate, 'utf8')
    .digest();
  const signingKey = crypto
    .createHmac('sha256', packUint32(salt))
    .update(k1)
    .digest();
  const signature = crypto
    .createHmac('sha256', signingKey)
    .update(signingBuf)
    .digest();

  const rawToken = Buffer.concat([packBytes(signature), signingBuf]);
  const compressed = zlib.deflateSync(rawToken);
  return `007${compressed.toString('base64')}`;
}

// Standard Tencent TRTC TLSSigAPIv2 UserSig Builder (server-side only)
function buildTrtcUserSig(
  sdkAppId: number,
  secretKey: string,
  userId: string,
  expireSeconds: number
): string {
  const currTime = Math.floor(Date.now() / 1000);
  const sigDoc: Record<string, string | number> = {
    'TLS.ver': '2.0',
    'TLS.identifier': userId,
    'TLS.sdkappid': sdkAppId,
    'TLS.expire': expireSeconds,
    'TLS.time': currTime,
  };
  const contentToSign =
    `TLS.identifier:${userId}\n` +
    `TLS.sdkappid:${sdkAppId}\n` +
    `TLS.time:${currTime}\n` +
    `TLS.expire:${expireSeconds}\n`;

  sigDoc['TLS.sig'] = crypto
    .createHmac('sha256', secretKey)
    .update(contentToSign, 'utf8')
    .digest('base64');

  const compressed = zlib.deflateSync(Buffer.from(JSON.stringify(sigDoc), 'utf8'));
  return compressed
    .toString('base64')
    .replace(/\+/g, '*')
    .replace(/\//g, '-')
    .replace(/=/g, '_');
}

// ==================== EXPRESS APP & AUTH MIDDLEWARE ====================
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});
const defaultJsonParser = express.json({ limit: '64kb' });
app.use((req: Request, res: Response, next: NextFunction) => {
  if (
    req.path === '/api/profile/avatar' ||
    req.path === '/api/assets/upload' ||
    req.path === '/api/assets/upload-video'
  ) {
    next();
    return;
  }
  defaultJsonParser(req, res, next);
});

interface AuthenticatedRequest extends Request {
  authUser?: VerifiedUser;
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 4096) {
    res.status(401).json({ error: 'Invalid Bearer token' });
    return;
  }
  try {
    req.authUser = await verifyFirebaseIdToken(token);
    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Unauthorized',
    });
  }
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_AVATAR_FILENAME_REGEX = /^[a-zA-Z0-9_-]{1,128}-[a-f0-9]{12}\.(jpg|png|webp)$/;
const VALID_ASSET_FILENAME_REGEX = /^asset-[0-9]{10,16}-[a-f0-9]{12}\.(jpg|png|webp|gif)$/;
const VALID_VIDEO_FILENAME_REGEX = /^video-[0-9]{10,16}-[a-f0-9]{12}\.(mp4|webm|mov)$/;
const AVATARS_DIR = path.resolve(process.cwd(), 'uploads', 'avatars');
const ASSETS_DIR = path.resolve(process.cwd(), 'uploads', 'assets');
const VIDEOS_DIR = path.resolve(process.cwd(), 'uploads', 'videos');
const MAX_AVATAR_BYTES = 15 * 1024 * 1024;
const MAX_ASSET_BYTES = 45 * 1024 * 1024;
const MAX_VIDEO_BYTES = 250 * 1024 * 1024;

fs.mkdirSync(AVATARS_DIR, { recursive: true });
fs.mkdirSync(ASSETS_DIR, { recursive: true });
fs.mkdirSync(VIDEOS_DIR, { recursive: true });

// ==================== FIRESTORE PERMANENT MEDIA HYDRATION ====================
// Restores uploaded gift videos, artwork thumbnails, and profile photos from Cloud Firestore
// onto local disk cache automatically after container restarts, new app links, or redeployments.
const hydrationInFlight = new Map<string, Promise<boolean>>();

interface FirestoreMediaFieldValue {
  stringValue?: string;
  integerValue?: string | number;
}

interface FirestoreDocJson {
  fields?: Record<string, FirestoreMediaFieldValue>;
}

async function fetchFirestoreMediaDoc(docPath: string): Promise<FirestoreDocJson | null> {
  if (!FIREBASE_PROJECT_ID || !FIREBASE_API_KEY) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15_000);
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      FIREBASE_PROJECT_ID
    )}/databases/${encodeURIComponent(FIRESTORE_DATABASE_ID)}/documents/${docPath}?key=${encodeURIComponent(
      FIREBASE_API_KEY
    )}`;
    const resp = await fetch(url, { method: 'GET', signal: ctrl.signal });
    if (!resp.ok) return null;
    return (await resp.json()) as FirestoreDocJson;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function hydrateMediaFromFirestore(filename: string, targetPath: string): Promise<boolean> {
  if (fs.existsSync(targetPath)) return true;
  const existingPromise = hydrationInFlight.get(targetPath);
  if (existingPromise) return existingPromise;

  const job = (async () => {
    try {
      const mediaId = filename.trim().replace(/\.([a-z0-9]+)$/i, '_$1');
      if (!/^[a-zA-Z0-9_-]{8,128}_(mp4|webm|mov|jpg|png|webp|gif)$/.test(mediaId)) {
        return false;
      }
      const manifest = await fetchFirestoreMediaDoc(`media_assets/${mediaId}`);
      if (!manifest?.fields) return false;
      const chunkCount = Number(manifest.fields.chunkCount?.integerValue || 0);
      if (!Number.isInteger(chunkCount) || chunkCount < 1 || chunkCount > 250) {
        return false;
      }

      const buffers: Array<Buffer | null> = new Array(chunkCount).fill(null);
      const CONCURRENCY = 8;
      for (let start = 0; start < chunkCount; start += CONCURRENCY) {
        const indices: number[] = [];
        for (let i = start; i < Math.min(chunkCount, start + CONCURRENCY); i += 1) {
          indices.push(i);
        }
        const results = await Promise.all(
          indices.map(async (idx) => {
            const chunkId = String(idx).padStart(4, '0');
            const chunkDoc = await fetchFirestoreMediaDoc(`media_assets/${mediaId}/chunks/${chunkId}`);
            const b64 = chunkDoc?.fields?.dataBase64?.stringValue;
            if (!b64) return null;
            return Buffer.from(b64, 'base64');
          })
        );
        for (let k = 0; k < indices.length; k += 1) {
          const buf = results[k];
          if (!buf) return false;
          buffers[indices[k]] = buf;
        }
      }

      const complete = Buffer.concat(buffers as Buffer[]);
      if (complete.length === 0) return false;

      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      const tmpPath = `${targetPath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
      fs.writeFileSync(tmpPath, complete);
      fs.renameSync(tmpPath, targetPath);
      return true;
    } catch {
      return false;
    } finally {
      hydrationInFlight.delete(targetPath);
    }
  })();

  hydrationInFlight.set(targetPath, job);
  return job;
}

function detectVideoExtension(
  buf: Buffer
): { ext: 'mp4' | 'webm' | 'mov'; mime: string } | null {
  if (buf.length >= 12 && buf.toString('ascii', 4, 8) === 'ftyp') {
    const brand = buf.toString('ascii', 8, 12);
    if (brand === 'qt  ') {
      return { ext: 'mov', mime: 'video/quicktime' };
    }
    return { ext: 'mp4', mime: 'video/mp4' };
  }
  if (
    buf.length >= 4 &&
    buf[0] === 0x1a &&
    buf[1] === 0x45 &&
    buf[2] === 0xdf &&
    buf[3] === 0xa3
  ) {
    return { ext: 'webm', mime: 'video/webm' };
  }
  return null;
}

function detectImageExtension(
  buf: Buffer,
  allowGif = false
): { ext: 'jpg' | 'png' | 'webp' | 'gif'; mime: string } | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  if (
    allowGif &&
    buf.length >= 6 &&
    (buf.toString('ascii', 0, 6) === 'GIF87a' || buf.toString('ascii', 0, 6) === 'GIF89a')
  ) {
    return { ext: 'gif', mime: 'image/gif' };
  }
  return null;
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'yari-server', serverTimeMs: Date.now() });
});

app.post(
  '/api/profile/avatar',
  express.json({ limit: '24mb' }),
  requireFirebaseAuth,
  (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser;
    if (!user || !VALID_ID_REGEX.test(user.uid)) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { imageDataUrl } = (req.body || {}) as { imageDataUrl?: unknown };
    if (typeof imageDataUrl !== 'string') {
      res.status(400).json({ error: 'Missing imageDataUrl payload' });
      return;
    }

    const match = imageDataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Only JPEG, PNG, and WebP images are supported' });
      return;
    }

    const decoded = Buffer.from(match[2], 'base64');
    if (decoded.length === 0 || decoded.length > MAX_AVATAR_BYTES) {
      res.status(413).json({ error: 'Image must be 15 MB or smaller after compression' });
      return;
    }

    const detected = detectImageExtension(decoded);
    if (!detected) {
      res.status(400).json({ error: 'Invalid image binary signature' });
      return;
    }

    const randHex = crypto.randomBytes(6).toString('hex');
    const filename = `${user.uid}-${randHex}.${detected.ext}`;
    const targetPath = path.resolve(AVATARS_DIR, filename);
    if (!targetPath.startsWith(AVATARS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path' });
      return;
    }

    try {
      // Remove previous avatars owned by this user to keep storage bounded
      const prefix = `${user.uid}-`;
      for (const existingFile of fs.readdirSync(AVATARS_DIR)) {
        if (existingFile.startsWith(prefix)) {
          const oldPath = path.resolve(AVATARS_DIR, existingFile);
          if (oldPath.startsWith(AVATARS_DIR + path.sep)) {
            fs.rmSync(oldPath, { force: true });
          }
        }
      }
      fs.writeFileSync(targetPath, decoded);
      res.json({ avatarUrl: `/api/avatars/${filename}` });
    } catch {
      res.status(500).json({ error: 'Failed to store profile photo' });
    }
  }
);

app.get('/api/avatars/:filename', async (req: Request, res: Response) => {
  const filename = typeof req.params.filename === 'string' ? req.params.filename : '';
  if (!VALID_AVATAR_FILENAME_REGEX.test(filename)) {
    res.status(400).json({ error: 'Invalid avatar filename' });
    return;
  }

  const resolvedPath = path.resolve(AVATARS_DIR, filename);
  if (!resolvedPath.startsWith(AVATARS_DIR + path.sep)) {
    res.status(404).json({ error: 'Avatar not found' });
    return;
  }
  if (!fs.existsSync(resolvedPath)) {
    const hydrated = await hydrateMediaFromFirestore(filename, resolvedPath);
    if (!hydrated || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Avatar not found' });
      return;
    }
  }

  const ext = path.extname(filename).toLowerCase();
  const contentType =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  res.setHeader('Content-Type', contentType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(resolvedPath);
});

app.post(
  '/api/assets/upload',
  express.json({ limit: '68mb' }),
  requireFirebaseAuth,
  (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser;
    if (!user || !VALID_ID_REGEX.test(user.uid)) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { imageDataUrl } = (req.body || {}) as { imageDataUrl?: unknown };
    if (typeof imageDataUrl !== 'string') {
      res.status(400).json({ error: 'Missing imageDataUrl payload' });
      return;
    }

    const match = imageDataUrl.match(
      /^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=]+)$/
    );
    if (!match) {
      res.status(400).json({ error: 'Only PNG, WebP, JPG, and animated GIF images are supported' });
      return;
    }

    const decoded = Buffer.from(match[2], 'base64');
    if (decoded.length === 0 || decoded.length > MAX_ASSET_BYTES) {
      res.status(413).json({ error: 'Image must be 45 MB or smaller' });
      return;
    }

    const detected = detectImageExtension(decoded, true);
    if (!detected) {
      res.status(400).json({ error: 'Invalid image binary signature' });
      return;
    }

    const randHex = crypto.randomBytes(6).toString('hex');
    const filename = `asset-${Date.now()}-${randHex}.${detected.ext}`;
    const targetPath = path.resolve(ASSETS_DIR, filename);
    if (!targetPath.startsWith(ASSETS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path' });
      return;
    }

    try {
      fs.writeFileSync(targetPath, decoded);
      res.json({ assetUrl: `/api/assets/${filename}` });
    } catch {
      res.status(500).json({ error: 'Failed to store uploaded artwork' });
    }
  }
);

app.post(
  '/api/assets/upload-video',
  requireFirebaseAuth,
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!isSuperAdminUser(req.authUser)) {
      res.status(403).json({
        error: 'Only Super Admin (pujans305@gmail.com) can upload custom gift videos.',
      });
      return;
    }
    next();
  },
  express.raw({
    type: ['video/mp4', 'video/webm', 'video/quicktime', 'application/octet-stream'],
    limit: '260mb',
  }),
  (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser;
    if (!user || !VALID_ID_REGEX.test(user.uid)) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const rawBody = req.body;
    if (!Buffer.isBuffer(rawBody) || rawBody.length === 0) {
      res.status(400).json({ error: 'Missing video binary payload' });
      return;
    }

    if (rawBody.length > MAX_VIDEO_BYTES) {
      res.status(413).json({ error: 'Video must be 250 MB or smaller' });
      return;
    }

    const detected = detectVideoExtension(rawBody);
    if (!detected) {
      res.status(400).json({ error: 'Only MP4, WebM, and MOV video files are supported' });
      return;
    }

    const randHex = crypto.randomBytes(6).toString('hex');
    const filename = `video-${Date.now()}-${randHex}.${detected.ext}`;
    const targetPath = path.resolve(VIDEOS_DIR, filename);
    if (!targetPath.startsWith(VIDEOS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path' });
      return;
    }

    try {
      fs.writeFileSync(targetPath, rawBody);
      res.json({ videoUrl: `/api/assets/video/${filename}` });
    } catch {
      res.status(500).json({ error: 'Failed to store uploaded video' });
    }
  }
);

app.get('/api/assets/video/:filename', async (req: Request, res: Response) => {
  const filename = typeof req.params.filename === 'string' ? req.params.filename : '';
  if (!VALID_VIDEO_FILENAME_REGEX.test(filename)) {
    res.status(400).json({ error: 'Invalid video filename' });
    return;
  }

  const resolvedPath = path.resolve(VIDEOS_DIR, filename);
  if (!resolvedPath.startsWith(VIDEOS_DIR + path.sep)) {
    res.status(404).json({ error: 'Video not found' });
    return;
  }
  if (!fs.existsSync(resolvedPath)) {
    const hydrated = await hydrateMediaFromFirestore(filename, resolvedPath);
    if (!hydrated || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Video not found' });
      return;
    }
  }

  const ext = path.extname(filename).toLowerCase();
  const contentType =
    ext === '.webm' ? 'video/webm' : ext === '.mov' ? 'video/quicktime' : 'video/mp4';

  const stat = fs.statSync(resolvedPath);
  const fileSize = stat.size;
  const range = req.headers.range;

  res.setHeader('Content-Type', contentType);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

  if (typeof range === 'string' && range.startsWith('bytes=')) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = Number.parseInt(parts[0] || '0', 10);
    const requestedEnd = parts[1] ? Number.parseInt(parts[1], 10) : Math.min(fileSize - 1, start + 2 * 1024 * 1024 - 1);
    const end = Math.min(fileSize - 1, Number.isFinite(requestedEnd) ? requestedEnd : fileSize - 1);

    if (!Number.isFinite(start) || start < 0 || start >= fileSize || end < start) {
      res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
      return;
    }

    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
    res.setHeader('Content-Length', String(end - start + 1));
    const stream = fs.createReadStream(resolvedPath, { start, end });
    stream.on('error', () => {
      if (!res.headersSent) res.status(500).end();
      else res.destroy();
    });
    res.on('close', () => stream.destroy());
    stream.pipe(res);
    return;
  }

  res.setHeader('Content-Length', String(fileSize));
  const stream = fs.createReadStream(resolvedPath);
  stream.on('error', () => {
    if (!res.headersSent) res.status(500).end();
    else res.destroy();
  });
  res.on('close', () => stream.destroy());
  stream.pipe(res);
});

app.get('/api/assets/:filename', async (req: Request, res: Response) => {
  const filename = typeof req.params.filename === 'string' ? req.params.filename : '';
  if (!VALID_ASSET_FILENAME_REGEX.test(filename)) {
    res.status(400).json({ error: 'Invalid asset filename' });
    return;
  }

  const resolvedPath = path.resolve(ASSETS_DIR, filename);
  if (!resolvedPath.startsWith(ASSETS_DIR + path.sep)) {
    res.status(404).json({ error: 'Asset not found' });
    return;
  }
  if (!fs.existsSync(resolvedPath)) {
    const hydrated = await hydrateMediaFromFirestore(filename, resolvedPath);
    if (!hydrated || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Asset not found' });
      return;
    }
  }

  const ext = path.extname(filename).toLowerCase();
  const contentType =
    ext === '.png'
      ? 'image/png'
      : ext === '.webp'
        ? 'image/webp'
        : ext === '.gif'
          ? 'image/gif'
          : 'image/jpeg';
  res.setHeader('Content-Type', contentType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(resolvedPath);
});

app.get(
  '/api/integrations/status',
  requireFirebaseAuth,
  (_req: AuthenticatedRequest, res: Response) => {
    const agoraConfigured = Boolean(
      process.env.AGORA_APP_ID?.trim() && process.env.AGORA_APP_CERTIFICATE?.trim()
    );
    const trtcConfigured = Boolean(
      process.env.TRTC_SDK_APP_ID?.trim() && process.env.TRTC_SECRET_KEY?.trim()
    );
    const fcmPushConfigured = Boolean(process.env.VITE_FIREBASE_VAPID_KEY?.trim());

    res.json({
      firebaseProjectId: FIREBASE_PROJECT_ID || null,
      firebaseGoogleAuth: Boolean(FIREBASE_PROJECT_ID),
      firebaseFirestore: Boolean(FIREBASE_PROJECT_ID),
      firebasePhoneOtp: {
        clientImplemented: true,
        requiresConsoleEnable: true,
        note: 'Enable Phone sign-in provider and authorized domain in Firebase Console Authentication settings to send real SMS OTP codes.',
      },
      webrtcVoiceMesh: {
        ready: true,
        transport: 'Built-in WebRTC + WebSocket signaling (/ws/voice)',
      },
      agoraRtc: {
        configured: agoraConfigured,
        missingSecrets: agoraConfigured ? [] : ['AGORA_APP_ID', 'AGORA_APP_CERTIFICATE'],
      },
      tencentTrtc: {
        configured: trtcConfigured,
        missingSecrets: trtcConfigured ? [] : ['TRTC_SDK_APP_ID', 'TRTC_SECRET_KEY'],
      },
      webPushFcm: {
        configured: fcmPushConfigured,
        missingSecrets: fcmPushConfigured ? [] : ['VITE_FIREBASE_VAPID_KEY'],
      },
    });
  }
);

function getIceServersConfig(): Array<{
  urls: string | string[];
  username?: string;
  credential?: string;
}> {
  const servers: Array<{
    urls: string | string[];
    username?: string;
    credential?: string;
  }> = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ];
  const turnUrlsRaw = process.env.TURN_URLS?.trim();
  const turnUsername = process.env.TURN_USERNAME?.trim();
  const turnCredential = process.env.TURN_CREDENTIAL?.trim();
  if (turnUrlsRaw) {
    const urls = turnUrlsRaw
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);
    if (urls.length > 0) {
      servers.push({
        urls,
        ...(turnUsername ? { username: turnUsername } : {}),
        ...(turnCredential ? { credential: turnCredential } : {}),
      });
    }
  }
  return servers;
}

app.post(
  '/api/rtc/token',
  requireFirebaseAuth,
  (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser;
    if (!user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { roomId, provider, role } = req.body as {
      roomId?: unknown;
      provider?: unknown;
      role?: unknown;
    };

    if (typeof roomId !== 'string' || !VALID_ID_REGEX.test(roomId)) {
      res.status(400).json({ error: 'Invalid roomId format' });
      return;
    }
    const safeRole: 'publisher' | 'subscriber' =
      role === 'publisher' ? 'publisher' : 'subscriber';
    const selectedProvider = provider === 'trtc' ? 'trtc' : 'agora';
    const expireSeconds = 3600;
    const iceServers = getIceServersConfig();

    if (selectedProvider === 'agora') {
      const appId = process.env.AGORA_APP_ID?.trim();
      const appCert = process.env.AGORA_APP_CERTIFICATE?.trim();
      if (!appId || !appCert) {
        res.status(200).json({
          provider: 'webrtc_mesh',
          sdkConfigured: false,
          requestedProvider: 'agora',
          iceServers,
          message:
            'AGORA_APP_ID and AGORA_APP_CERTIFICATE are not configured in server secrets. Active audio uses built-in WebRTC signaling + WS audio relay (/ws/voice).',
          missingSecrets: ['AGORA_APP_ID', 'AGORA_APP_CERTIFICATE'],
        });
        return;
      }

      const token = buildAgoraRtcToken(
        appId,
        appCert,
        roomId,
        user.uid,
        safeRole,
        expireSeconds
      );
      res.json({
        provider: 'agora',
        sdkConfigured: true,
        iceServers,
        appId,
        channel: roomId,
        uid: user.uid,
        role: safeRole,
        token,
        expiresInSeconds: expireSeconds,
      });
      return;
    }

    const sdkAppIdRaw = process.env.TRTC_SDK_APP_ID?.trim();
    const secretKey = process.env.TRTC_SECRET_KEY?.trim();
    const sdkAppId = sdkAppIdRaw ? Number(sdkAppIdRaw) : NaN;
    if (!sdkAppIdRaw || !secretKey || !Number.isFinite(sdkAppId)) {
      res.status(200).json({
        provider: 'webrtc_mesh',
        sdkConfigured: false,
        requestedProvider: 'trtc',
        iceServers,
        message:
          'TRTC_SDK_APP_ID and TRTC_SECRET_KEY are not configured in server secrets. Active audio uses built-in WebRTC signaling + WS audio relay (/ws/voice).',
        missingSecrets: ['TRTC_SDK_APP_ID', 'TRTC_SECRET_KEY'],
      });
      return;
    }

    const userSig = buildTrtcUserSig(sdkAppId, secretKey, user.uid, expireSeconds);
    res.json({
      provider: 'trtc',
      sdkConfigured: true,
      iceServers,
      sdkAppId,
      roomId,
      userId: user.uid,
      role: safeRole,
      userSig,
      expiresInSeconds: expireSeconds,
    });
  }
);

// ==================== ONLINE PAYMENT GATEWAY (RAZORPAY SERVER ROUTES) ====================
app.get(
  '/api/payments/config',
  requireFirebaseAuth,
  (_req: AuthenticatedRequest, res: Response) => {
    const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
    const razorpayConfigured = Boolean(keyId && keySecret);
    res.json({
      razorpayConfigured,
      razorpayKeyId: razorpayConfigured ? keyId : '',
    });
  }
);

app.post(
  '/api/payments/razorpay/create-order',
  requireFirebaseAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser;
    if (!user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
    if (!keyId || !keySecret) {
      res.status(400).json({
        error: 'RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are not configured in server environment variables.',
      });
      return;
    }

    const { amountInr, receiptId } = (req.body || {}) as {
      amountInr?: unknown;
      receiptId?: unknown;
    };
    const safeInr = Math.floor(Number(amountInr));
    if (!Number.isFinite(safeInr) || safeInr < 1 || safeInr > 500000) {
      res.status(400).json({ error: 'Invalid INR amount (must be between ₹1 and ₹500,000).' });
      return;
    }
    const cleanReceipt =
      typeof receiptId === 'string' && VALID_ID_REGEX.test(receiptId)
        ? receiptId.slice(0, 40)
        : `yari_${Date.now()}`;

    try {
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: safeInr * 100,
          currency: 'INR',
          receipt: cleanReceipt,
          notes: {
            uid: user.uid,
            service: 'yari-coins',
          },
        }),
      });
      const rzpBody = (await rzpRes.json()) as {
        id?: string;
        amount?: number;
        currency?: string;
        error?: { description?: string };
      };
      if (!rzpRes.ok || !rzpBody.id) {
        res.status(502).json({
          error: rzpBody.error?.description || 'Failed to create Razorpay order.',
        });
        return;
      }

      res.json({
        keyId,
        razorpayOrderId: rzpBody.id,
        amountPaise: rzpBody.amount ?? safeInr * 100,
        currency: rzpBody.currency ?? 'INR',
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to reach Razorpay Orders API.',
      });
    }
  }
);

app.post(
  '/api/payments/razorpay/verify',
  requireFirebaseAuth,
  (req: AuthenticatedRequest, res: Response) => {
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
    if (!keySecret) {
      res.status(400).json({ error: 'Razorpay secret is not configured on server.' });
      return;
    }

    const {
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    } = (req.body || {}) as {
      razorpayOrderId?: unknown;
      razorpayPaymentId?: unknown;
      razorpaySignature?: unknown;
    };

    if (
      typeof razorpayOrderId !== 'string' ||
      typeof razorpayPaymentId !== 'string' ||
      typeof razorpaySignature !== 'string' ||
      !razorpayOrderId.startsWith('order_') ||
      !razorpayPaymentId.startsWith('pay_') ||
      !/^[a-f0-9]{64}$/i.test(razorpaySignature)
    ) {
      res.status(400).json({ error: 'Invalid Razorpay verification payload.' });
      return;
    }

    const expectedHex = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    const a = Buffer.from(expectedHex, 'hex');
    const b = Buffer.from(razorpaySignature.toLowerCase(), 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(400).json({ error: 'Razorpay signature mismatch.' });
      return;
    }

    res.json({
      verified: true,
      razorpayOrderId,
      razorpayPaymentId,
    });
  }
);

// ==================== GEMINI AI AUTO-HEAL GUARDIAN & SYSTEM CAPACITY ====================
type AutoHealAction =
  | 'clear_stale_room'
  | 'reset_audio'
  | 'trim_queues'
  | 'refresh_catalog'
  | 'reconnect_realtime'
  | 'clear_corrupt_cache';

const AI_HEAL_RATE_LIMIT = new Map<string, { windowStart: number; count: number }>();

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function deterministicAutoHealFallback(errSummary: string, route: string): {
  source: 'guardian';
  severity: 'low' | 'medium' | 'high';
  diagnosis: string;
  fixSummary: string;
  actions: AutoHealAction[];
} {
  const low = `${errSummary} ${route}`.toLowerCase();
  const actions: AutoHealAction[] = [];
  if (low.includes('audio') || low.includes('webrtc') || low.includes('ws') || low.includes('mic')) {
    actions.push('reset_audio', 'reconnect_realtime');
  }
  if (low.includes('gift') || low.includes('catalog') || low.includes('permission') || low.includes('index')) {
    actions.push('refresh_catalog', 'trim_queues');
  }
  if (low.includes('room') || low.includes('banner') || low.includes('queue')) {
    actions.push('clear_stale_room', 'trim_queues');
  }
  if (low.includes('json') || low.includes('storage') || low.includes('syntax') || low.includes('chunk')) {
    actions.push('clear_corrupt_cache');
  }
  if (actions.length === 0) {
    actions.push('trim_queues', 'refresh_catalog', 'reconnect_realtime');
  }
  return {
    source: 'guardian',
    severity: low.includes('fatal') || low.includes('crash') ? 'high' : 'medium',
    diagnosis: errSummary.slice(0, 180) || 'Transient runtime anomaly detected.',
    fixSummary: 'Applied automatic cache, queue, catalog, and realtime recovery.',
    actions: Array.from(new Set(actions)),
  };
}

app.get(
  '/api/system/health-metrics',
  requireFirebaseAuth,
  (_req: AuthenticatedRequest, res: Response) => {
    let activeVoicePeers = 0;
    for (const peers of roomPeers.values()) {
      activeVoicePeers += peers.size;
    }
    const mem = process.memoryUsage();
    res.json({
      status: 'healthy',
      uptimeSec: Math.round(process.uptime()),
      activeVoiceRooms: roomPeers.size,
      activeVoicePeers,
      rssMb: Math.round(mem.rss / (1024 * 1024)),
      heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
      limits: {
        avatarMb: Math.round(MAX_AVATAR_BYTES / (1024 * 1024)),
        assetMb: Math.round(MAX_ASSET_BYTES / (1024 * 1024)),
        videoMb: Math.round(MAX_VIDEO_BYTES / (1024 * 1024)),
      },
      aiReady: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  }
);

app.post(
  '/api/ai/auto-heal',
  requireFirebaseAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser;
    if (!user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const now = Date.now();
    const bucket = AI_HEAL_RATE_LIMIT.get(user.uid);
    if (!bucket || now - bucket.windowStart > 60_000) {
      AI_HEAL_RATE_LIMIT.set(user.uid, { windowStart: now, count: 1 });
      if (AI_HEAL_RATE_LIMIT.size > 5000) {
        for (const [k, v] of AI_HEAL_RATE_LIMIT.entries()) {
          if (now - v.windowStart > 60_000) AI_HEAL_RATE_LIMIT.delete(k);
        }
      }
    } else if (bucket.count >= 12) {
      const { error = '', route = '' } = (req.body || {}) as { error?: string; route?: string };
      res.json(deterministicAutoHealFallback(String(error), String(route)));
      return;
    } else {
      bucket.count += 1;
    }

    const body = (req.body || {}) as {
      error?: unknown;
      route?: unknown;
      context?: unknown;
    };
    const errorMsg = typeof body.error === 'string' ? body.error.slice(0, 600) : 'Routine health audit';
    const route = typeof body.route === 'string' ? body.route.slice(0, 120) : 'app';
    const context = typeof body.context === 'string' ? body.context.slice(0, 800) : '';

    const ai = getGeminiClient();
    if (!ai) {
      res.json(deterministicAutoHealFallback(errorMsg, route));
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction:
          'You are the DOSTI production reliability AI guardian. Diagnose runtime issues concisely and pick ONLY safe automatic recovery actions from the enum.',
        input: `Error: ${errorMsg}\nScreen: ${route}\nContext: ${context}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              severity: { type: 'string', enum: ['low', 'medium', 'high'] },
              diagnosis: { type: 'string' },
              fixSummary: { type: 'string' },
              actions: {
                type: 'array',
                items: {
                  type: 'string',
                  enum: [
                    'clear_stale_room',
                    'reset_audio',
                    'trim_queues',
                    'refresh_catalog',
                    'reconnect_realtime',
                    'clear_corrupt_cache',
                  ],
                },
              },
            },
            required: ['severity', 'diagnosis', 'fixSummary', 'actions'],
          },
        },
      });

      const rawText = typeof interaction.output_text === 'string' ? interaction.output_text : '';
      if (!rawText) {
        res.json(deterministicAutoHealFallback(errorMsg, route));
        return;
      }

      const parsed = JSON.parse(rawText) as {
        severity?: 'low' | 'medium' | 'high';
        diagnosis?: string;
        fixSummary?: string;
        actions?: AutoHealAction[];
      };
      const validActions = new Set<AutoHealAction>([
        'clear_stale_room',
        'reset_audio',
        'trim_queues',
        'refresh_catalog',
        'reconnect_realtime',
        'clear_corrupt_cache',
      ]);
      const safeActions = Array.isArray(parsed.actions)
        ? parsed.actions.filter((a): a is AutoHealAction => validActions.has(a))
        : (['trim_queues', 'refresh_catalog'] as AutoHealAction[]);

      res.json({
        source: 'gemini',
        severity: parsed.severity === 'high' || parsed.severity === 'low' ? parsed.severity : 'medium',
        diagnosis: String(parsed.diagnosis || errorMsg).slice(0, 240),
        fixSummary: String(parsed.fixSummary || 'Auto-healed safely.').slice(0, 240),
        actions: safeActions.length > 0 ? safeActions : (['trim_queues', 'refresh_catalog'] as AutoHealAction[]),
      });
    } catch {
      res.json(deterministicAutoHealFallback(errorMsg, route));
    }
  }
);

// ==================== WEBSOCKET REAL-TIME WEBRTC VOICE SIGNALING ====================
interface VoicePeer {
  ws: WebSocket;
  uid: string;
  roomId: string | null;
  displayName: string;
  isOnMic: boolean;
}

const roomPeers = new Map<string, Map<string, VoicePeer>>();

function sendJson(ws: WebSocket, data: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function removePeerFromRoom(peer: VoicePeer): void {
  if (!peer.roomId) return;
  const peersInRoom = roomPeers.get(peer.roomId);
  if (peersInRoom) {
    const activeEntry = peersInRoom.get(peer.uid);
    if (!activeEntry || activeEntry === peer) {
      peersInRoom.delete(peer.uid);
      for (const other of peersInRoom.values()) {
        sendJson(other.ws, { type: 'peer-left', uid: peer.uid });
      }
      if (peersInRoom.size === 0) {
        roomPeers.delete(peer.roomId);
      }
    }
  }
  peer.roomId = null;
  peer.isOnMic = false;
}

async function startServer(): Promise<void> {
  const server = http.createServer(app);
  // 24/7 continuous voice & upload streams must NEVER trigger 5-minute requestTimeout disconnects
  server.requestTimeout = 0;
  server.timeout = 0;
  server.headersTimeout = 65_000;
  server.keepAliveTimeout = 65_000;

  // Attach WebSocket server to same port (3000) under /ws/voice
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 64 * 1024,
  });

  server.on('upgrade', (req, socket, head) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname === '/ws/voice') {
      if ('setTimeout' in socket && typeof socket.setTimeout === 'function') {
        socket.setTimeout(0);
      }
      if ('setKeepAlive' in socket && typeof socket.setKeepAlive === 'function') {
        socket.setKeepAlive(true, 15_000);
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } else {
      socket.destroy();
    }
  });

  // Keepalive heartbeat every 20s with 3-missed-ping tolerance (60s+) so 24/7 mobile/Cloud Run sessions never drop prematurely
  const missedPings = new WeakMap<WebSocket, number>();
  const heartbeatInterval = setInterval(() => {
    for (const client of wss.clients) {
      const missed = missedPings.get(client) ?? 0;
      if (missed >= 3) {
        try {
          client.terminate();
        } catch {
          // ignore
        }
        continue;
      }
      missedPings.set(client, missed + 1);
      try {
        client.ping();
      } catch {
        // ignore
      }
    }
  }, 20_000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  wss.on('connection', (ws) => {
    let peer: VoicePeer | null = null;
    let msgWindowStart = Date.now();
    let msgWindowCount = 0;
    let audioWindowStart = Date.now();
    let audioWindowCount = 0;
    missedPings.set(ws, 0);

    ws.on('error', () => {
      if (peer) removePeerFromRoom(peer);
    });

    ws.on('pong', () => {
      missedPings.set(ws, 0);
    });

    ws.on('message', async (raw) => {
      missedPings.set(ws, 0);
      const nowMs = Date.now();
      try {
        const msg = JSON.parse(raw.toString('utf8')) as Record<string, unknown>;
        const type = typeof msg.type === 'string' ? msg.type : '';

        if (type === 'relay-audio') {
          if (nowMs - audioWindowStart > 10_000) {
            audioWindowStart = nowMs;
            audioWindowCount = 1;
          } else {
            audioWindowCount += 1;
            if (audioWindowCount > 350) {
              return;
            }
          }
          if (!peer || !peer.roomId) {
            return;
          }
          const pcm16 = typeof msg.pcm16 === 'string' ? msg.pcm16 : '';
          if (!pcm16 || pcm16.length > 24_000) {
            return;
          }
          const sampleRateRaw = Number(msg.sampleRate);
          const sampleRate =
            Number.isFinite(sampleRateRaw) && sampleRateRaw >= 8000 && sampleRateRaw <= 48000
              ? Math.floor(sampleRateRaw)
              : 16000;
          const seq = typeof msg.seq === 'number' && Number.isFinite(msg.seq) ? msg.seq : 0;
          const targetUid = typeof msg.targetUid === 'string' ? msg.targetUid : '';
          const peersInRoom = roomPeers.get(peer.roomId);
          if (!peersInRoom) return;
          if (targetUid) {
            const target = peersInRoom.get(targetUid);
            if (target && target.uid !== peer.uid) {
              sendJson(target.ws, {
                type: 'relay-audio',
                fromUid: peer.uid,
                sampleRate,
                pcm16,
                seq,
              });
            }
          } else {
            for (const other of peersInRoom.values()) {
              if (other.uid !== peer.uid) {
                sendJson(other.ws, {
                  type: 'relay-audio',
                  fromUid: peer.uid,
                  sampleRate,
                  pcm16,
                  seq,
                });
              }
            }
          }
          return;
        }

        if (nowMs - msgWindowStart > 10_000) {
          msgWindowStart = nowMs;
          msgWindowCount = 1;
        } else {
          msgWindowCount += 1;
          if (msgWindowCount > 200) {
            sendJson(ws, { type: 'error', message: 'Signaling rate limit exceeded' });
            return;
          }
        }

        if (type === 'ping') {
          sendJson(ws, { type: 'pong', ts: Date.now() });
          return;
        }

        if (type === 'auth') {
          const idToken = typeof msg.idToken === 'string' ? msg.idToken : '';
          const displayName =
            typeof msg.displayName === 'string'
              ? msg.displayName.slice(0, 40)
              : 'User';
          const verified = await verifyFirebaseIdToken(idToken);
          peer = {
            ws,
            uid: verified.uid,
            roomId: null,
            displayName,
            isOnMic: false,
          };
          sendJson(ws, { type: 'auth-ok', uid: verified.uid });
          return;
        }

        if (type === 'refresh-auth') {
          const idToken = typeof msg.idToken === 'string' ? msg.idToken : '';
          const verified = await verifyFirebaseIdToken(idToken);
          if (peer && peer.uid !== verified.uid) {
            sendJson(ws, { type: 'error', message: 'Token UID mismatch' });
            return;
          }
          sendJson(ws, { type: 'auth-refreshed', uid: verified.uid });
          return;
        }

        if (!peer) {
          sendJson(ws, { type: 'error', message: 'Authenticate before signaling' });
          return;
        }

        if (type === 'join-room') {
          const roomId = typeof msg.roomId === 'string' ? msg.roomId : '';
          if (!VALID_ID_REGEX.test(roomId)) {
            sendJson(ws, { type: 'error', message: 'Invalid roomId' });
            return;
          }
          removePeerFromRoom(peer);
          peer.roomId = roomId;
          peer.isOnMic = Boolean(msg.isOnMic);

          let peersInRoom = roomPeers.get(roomId);
          if (!peersInRoom) {
            peersInRoom = new Map<string, VoicePeer>();
            roomPeers.set(roomId, peersInRoom);
          }

          // Replace stale socket for same uid if reconnecting
          const existing = peersInRoom.get(peer.uid);
          if (existing && existing.ws !== ws) {
            removePeerFromRoom(existing);
            try {
              existing.ws.close();
            } catch {
              // ignore
            }
          }

          const existingPeersList = Array.from(peersInRoom.values())
            .filter((p) => p.uid !== peer!.uid)
            .map((p) => ({
              uid: p.uid,
              displayName: p.displayName,
              isOnMic: p.isOnMic,
            }));

          peersInRoom.set(peer.uid, peer);

          sendJson(ws, {
            type: 'room-peers',
            roomId,
            peers: existingPeersList,
          });

          for (const other of peersInRoom.values()) {
            if (other.uid !== peer.uid) {
              sendJson(other.ws, {
                type: 'peer-joined',
                uid: peer.uid,
                displayName: peer.displayName,
                isOnMic: peer.isOnMic,
              });
            }
          }
          return;
        }

        if (type === 'leave-room') {
          removePeerFromRoom(peer);
          return;
        }

        if (type === 'mic-state') {
          peer.isOnMic = Boolean(msg.isOnMic);
          if (peer.roomId) {
            const peersInRoom = roomPeers.get(peer.roomId);
            if (peersInRoom) {
              for (const other of peersInRoom.values()) {
                if (other.uid !== peer.uid) {
                  sendJson(other.ws, {
                    type: 'peer-mic-state',
                    uid: peer.uid,
                    isOnMic: peer.isOnMic,
                  });
                }
              }
            }
          }
          return;
        }

        if (type === 'speaking') {
          if (peer.roomId) {
            const peersInRoom = roomPeers.get(peer.roomId);
            if (peersInRoom) {
              for (const other of peersInRoom.values()) {
                if (other.uid !== peer.uid) {
                  sendJson(other.ws, {
                    type: 'peer-speaking',
                    uid: peer.uid,
                    level: typeof msg.level === 'number' ? Math.max(0, Math.min(1, msg.level)) : 0,
                  });
                }
              }
            }
          }
          return;
        }

        if (type === 'webrtc-offer' || type === 'webrtc-answer' || type === 'webrtc-ice') {
          const targetUid = typeof msg.targetUid === 'string' ? msg.targetUid : '';
          if (!peer.roomId || !targetUid) return;
          const peersInRoom = roomPeers.get(peer.roomId);
          const target = peersInRoom?.get(targetUid);
          if (target) {
            sendJson(target.ws, {
              type,
              fromUid: peer.uid,
              payload: msg.payload,
            });
          }
        }
      } catch (err) {
        sendJson(ws, {
          type: 'error',
          message: err instanceof Error ? err.message : 'Signaling error',
        });
      }
    });

    ws.on('close', () => {
      if (peer) {
        removePeerFromRoom(peer);
      }
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    // Suppress @vite/client's WebSocket HMR connection when HMR is disabled in this environment
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const safeCode = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR disabled: WebSocket connection suppressed */'
        );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(safeCode);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');
    const cachedIndexHtml = fs.existsSync(indexHtmlPath)
      ? fs.readFileSync(indexHtmlPath, 'utf8')
      : '';

    const escapeHtmlAttr = (val: string) =>
      val
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      if (!cachedIndexHtml) {
        return res.sendFile(indexHtmlPath);
      }

      const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
      const proto = forwardedProto || req.protocol || 'https';
      const host = req.get('host') || '';
      const origin = host ? `${proto}://${host}` : '';

      const rawRoom = typeof req.query.room === 'string' ? req.query.room.trim().replace(/[^0-9A-Za-z_-]/g, '').slice(0, 16) : '';
      const ogTitle = rawRoom
        ? `DOSTI — Join Live Voice Room #${rawRoom}`
        : 'DOSTI — Social Voice Chat';
      const ogDesc = rawRoom
        ? `Tap to join live voice party Room #${rawRoom} on DOSTI and install the DOSTI App on your phone.`
        : 'Join live voice rooms, chat with up to 20 speakers, send virtual gifts, and install the DOSTI App on your phone.';

      let html = cachedIndexHtml;
      if (origin) {
        const absoluteOgImg = escapeHtmlAttr(`${origin}/dosti-og-card.png`);
        const fullUrl = escapeHtmlAttr(`${origin}${req.originalUrl || '/'}`);
        html = html
          .replace(/content="\/dosti-og-card\.png"/g, `content="${absoluteOgImg}"`)
          .replace(
            /<meta property="og:site_name" content="DOSTI" \/>/,
            `<meta property="og:site_name" content="DOSTI" />\n    <meta property="og:url" content="${fullUrl}" />`
          );
      }
      if (rawRoom) {
        const safeTitle = escapeHtmlAttr(ogTitle);
        const safeDesc = escapeHtmlAttr(ogDesc);
        html = html
          .replace(/<title>.*?<\/title>/, `<title>${safeTitle}</title>`)
          .replace(
            /<meta property="og:title" content="[^"]*" \/>/,
            `<meta property="og:title" content="${safeTitle}" />`
          )
          .replace(
            /<meta property="og:description" content="[^"]*" \/>/,
            `<meta property="og:description" content="${safeDesc}" />`
          )
          .replace(
            /<meta name="twitter:title" content="[^"]*" \/>/,
            `<meta name="twitter:title" content="${safeTitle}" />`
          )
          .replace(
            /<meta name="twitter:description" content="[^"]*" \/>/,
            `<meta name="twitter:description" content="${safeDesc}" />`
          );
      }

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.send(html);
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`DOSTI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DOSTI server:', err);
  process.exit(1);
});
