import { useEffect, useState } from 'react';

const transparentUrlCache = new Map<string, string>();
const inFlightCache = new Map<string, Promise<string>>();

/**
 * Strips solid black studio backgrounds from same-origin crest/ride JPEGs using
 * an edge-connected flood-fill + inner pure-black pocket cleanup, returning a
 * crisp alpha-transparent PNG object URL without washing out interior dark shading.
 */
export function getTransparentCrestUrl(src: string): Promise<string> {
  if (!src || typeof window === 'undefined') return Promise.resolve(src);

  const cached = transparentUrlCache.get(src);
  if (cached) return Promise.resolve(cached);

  const existing = inFlightCache.get(src);
  if (existing) return existing;

  const job = new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const maxDim = 512;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || maxDim, img.naturalHeight || maxDim));
        const w = Math.max(1, Math.round((img.naturalWidth || maxDim) * scale));
        const h = Math.max(1, Math.round((img.naturalHeight || maxDim) * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(src);
          return;
        }

        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;
        const total = w * h;

        const isOuterBlack = new Uint8Array(total);
        const visited = new Uint8Array(total);
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        const maxChanAt = (idx: number) => {
          const p = idx * 4;
          return Math.max(data[p], data[p + 1], data[p + 2]);
        };

        const enqueueIfBlack = (idx: number) => {
          if (visited[idx]) return;
          visited[idx] = 1;
          if (maxChanAt(idx) <= 46) {
            isOuterBlack[idx] = 1;
            queue[tail++] = idx;
          }
        };

        // Seed flood-fill from all 4 outer edges
        for (let x = 0; x < w; x++) {
          enqueueIfBlack(x);
          enqueueIfBlack((h - 1) * w + x);
        }
        for (let y = 1; y < h - 1; y++) {
          enqueueIfBlack(y * w);
          enqueueIfBlack(y * w + (w - 1));
        }

        while (head < tail) {
          const curr = queue[head++];
          const cx = curr % w;
          const cy = (curr - cx) / w;
          if (cx > 0) enqueueIfBlack(curr - 1);
          if (cx + 1 < w) enqueueIfBlack(curr + 1);
          if (cy > 0) enqueueIfBlack(curr - w);
          if (cy + 1 < h) enqueueIfBlack(curr + w);
        }

        // Clear outer flood-filled background + feather boundary + tiny enclosed pure-black gaps
        for (let idx = 0; idx < total; idx++) {
          const p = idx * 4;
          const m = Math.max(data[p], data[p + 1], data[p + 2]);

          if (isOuterBlack[idx]) {
            data[p + 3] = 0;
            continue;
          }

          // Check 1px neighbor of outer background for smooth anti-aliased edge feathering
          const x = idx % w;
          const y = (idx - x) / w;
          const touchesBg =
            (x > 0 && isOuterBlack[idx - 1]) ||
            (x + 1 < w && isOuterBlack[idx + 1]) ||
            (y > 0 && isOuterBlack[idx - w]) ||
            (y + 1 < h && isOuterBlack[idx + w]);

          if (touchesBg && m < 72) {
            data[p + 3] = Math.round(((m - 12) / 60) * 255);
          } else if (m <= 16) {
            // Enclosed pure-black gaps between wings / feathers / crown scrolls
            const t = Math.max(0, (m - 6) / 10);
            data[p + 3] = Math.round(t * 255);
          }
        }

        ctx.putImageData(imageData, 0, 0);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(src);
              return;
            }
            const objUrl = URL.createObjectURL(blob);
            transparentUrlCache.set(src, objUrl);
            resolve(objUrl);
          },
          'image/png'
        );
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });

  inFlightCache.set(src, job);
  return job;
}

export function useTransparentCrestSrc(src: string): {
  resolvedSrc: string;
  isTransparentReady: boolean;
} {
  const cached = transparentUrlCache.get(src);
  const [resolvedSrc, setResolvedSrc] = useState<string>(() => cached || src);
  const [isReady, setIsReady] = useState<boolean>(() => Boolean(cached));

  useEffect(() => {
    const hit = transparentUrlCache.get(src);
    if (hit) {
      setResolvedSrc(hit);
      setIsReady(true);
      return;
    }

    let cancelled = false;
    setResolvedSrc(src);
    setIsReady(false);

    void getTransparentCrestUrl(src).then((nextUrl) => {
      if (cancelled) return;
      setResolvedSrc(nextUrl);
      setIsReady(nextUrl !== src || Boolean(transparentUrlCache.get(src)));
    });

    return () => {
      cancelled = true;
    };
  }, [src]);

  return { resolvedSrc, isTransparentReady: isReady };
}
