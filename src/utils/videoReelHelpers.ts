import { Product, Reel } from '../types';

export const FIRESTORE_SAFE_REEL_MAX_BYTES = 900_000;

/**
 * Deduplicate any array of objects by their `id` property.
 * Guarantees that no duplicate records can exist in React state or arrays.
 */
export function dedupeById<T extends { id: string }>(items: T[]): T[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    if (!item || !item.id) continue;
    if (!seen.has(item.id)) {
      seen.add(item.id);
      result.push(item);
    }
  }
  return result;
}

/**
 * Reconciles incoming Firestore reel snapshots/prefetches with in-flight deletions
 * and pending local upserts so newly uploaded reels immediately stay visible and deleted
 * reels never flicker back from stale cache.
 */
export function reconcileIncomingReels(params: {
  incoming: Reel[];
  deletedIds?: ReadonlySet<string> | null;
  pendingUpserts?: ReadonlyMap<string, Reel> | null;
}): Reel[] {
  const { incoming, deletedIds, pendingUpserts } = params;
  const filtered = dedupeById(Array.isArray(incoming) ? incoming : []).filter(
    r => !deletedIds?.has(r.id)
  );

  const byId = new Map<string, Reel>();
  for (const r of filtered) {
    byId.set(r.id, r);
  }
  if (pendingUpserts && pendingUpserts.size > 0) {
    for (const [id, pending] of pendingUpserts.entries()) {
      if (!deletedIds?.has(id)) {
        byId.set(id, pending);
      }
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0)
  );
}

/**
 * Extracts YouTube Video ID from standard YouTube URLs, Shorts, Live, Embed, or shortened youtu.be links.
 */
export function extractYouTubeVideoId(url: string): string | null {
  if (!url || typeof url !== 'string') return null;
  const clean = url.trim();

  // 1. YouTube Shorts / Live: youtube.com/shorts/ID or youtube.com/live/ID
  const pathMatch = clean.match(/(?:youtube\.com\/(?:shorts|live)\/)([a-zA-Z0-9_-]{11})/i);
  if (pathMatch && pathMatch[1]) return pathMatch[1];

  // 2. youtu.be/VIDEO_ID
  const youtuBeMatch = clean.match(/(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/i);
  if (youtuBeMatch && youtuBeMatch[1]) return youtuBeMatch[1];

  // 3. youtube.com/watch?v=VIDEO_ID or embed/ or v/
  const watchMatch = clean.match(/(?:youtube\.com\/(?:watch\?.*v=|embed\/|v\/))([a-zA-Z0-9_-]{11})/i);
  if (watchMatch && watchMatch[1]) return watchMatch[1];

  return null;
}

/**
 * Generates official high-quality YouTube thumbnail URL from a YouTube Video ID.
 */
export function getYouTubeThumbnailUrl(videoId: string): string {
  if (!videoId) return '';
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
}

/**
 * Checks if a URL is a direct video link (MP4, WebM, OGG, MOV, Blob, Data URL, Firebase Storage, Cloudinary)
 */
export function isDirectVideoUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const lower = url.trim().toLowerCase();
  return (
    lower.startsWith('data:video/') ||
    lower.startsWith('blob:') ||
    /\.(mp4|webm|ogg|mov|m4v)(\?.*)?(#.*)?$/i.test(lower) ||
    lower.includes('assets.mixkit.co/videos') ||
    lower.includes('firebasestorage.googleapis.com') ||
    lower.includes('cloudinary.com')
  );
}

export type ReelEmbedKind =
  | 'youtube'
  | 'facebook'
  | 'instagram'
  | 'vimeo'
  | 'google_drive'
  | 'direct';

export interface ResolvedReelEmbed {
  kind: ReelEmbedKind;
  embedUrl: string;
  rawUrl: string;
}

/**
 * Resolves any video URL (YouTube/Shorts, Facebook Reel/Video, Instagram Reel/Post,
 * Google Drive share link, Vimeo, or direct MP4/WebM/data:video URL) into a playable embed spec.
 */
export function resolveReelVideoEmbed(url: string): ResolvedReelEmbed | null {
  if (!url || typeof url !== 'string') return null;
  const cleanUrl = url.trim();
  if (!cleanUrl) return null;

  // 1. YouTube / Shorts / Live
  const ytId = extractYouTubeVideoId(cleanUrl);
  if (ytId) {
    return {
      kind: 'youtube',
      embedUrl: `https://www.youtube.com/embed/${ytId}?autoplay=1&mute=0&rel=0&playsinline=1`,
      rawUrl: cleanUrl,
    };
  }

  // 2. Facebook Reels / Watch / Videos
  if (/^(https?:\/\/)?(www\.|m\.|web\.)?(facebook\.com|fb\.watch)\//i.test(cleanUrl)) {
    return {
      kind: 'facebook',
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(cleanUrl)}&show_text=false&autoplay=true`,
      rawUrl: cleanUrl,
    };
  }

  // 3. Instagram Reel / Post / TV
  const igMatch = cleanUrl.match(/instagram\.com\/(reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/i);
  if (igMatch && igMatch[2]) {
    const igType = igMatch[1].toLowerCase() === 'reels' ? 'reel' : igMatch[1].toLowerCase();
    return {
      kind: 'instagram',
      embedUrl: `https://www.instagram.com/${igType}/${igMatch[2]}/embed/`,
      rawUrl: cleanUrl,
    };
  }

  // 4. Vimeo
  const vimeoMatch = cleanUrl.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeoMatch && vimeoMatch[1]) {
    return {
      kind: 'vimeo',
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1`,
      rawUrl: cleanUrl,
    };
  }

  // 5. Google Drive
  const driveMatch =
    cleanUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i) ||
    cleanUrl.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/i);
  if (driveMatch && driveMatch[1]) {
    return {
      kind: 'google_drive',
      embedUrl: `https://drive.google.com/file/d/${driveMatch[1]}/preview`,
      rawUrl: cleanUrl,
    };
  }

  // 6. Direct MP4 / WebM / Firebase Storage / Data URL
  return {
    kind: 'direct',
    embedUrl: cleanUrl,
    rawUrl: cleanUrl,
  };
}

/**
 * Appends `#t=0.1` to HTTP(S) direct video URLs lacking a fragment so browsers
 * render a visible preview frame when no separate thumbnail image is set.
 */
export function appendVideoFrameFragment(url: string): string {
  if (!url || typeof url !== 'string') return '';
  const clean = url.trim();
  if (!clean) return '';
  if (clean.startsWith('http://') || clean.startsWith('https://')) {
    return clean.includes('#') ? clean : `${clean}#t=0.1`;
  }
  return clean;
}

/**
 * Estimates UTF-8 JSON payload size in bytes to guard against Firestore's 1 MiB document cap.
 */
export function estimateFirestoreJsonBytes(payload: unknown): number {
  const serialized = JSON.stringify(payload ?? {});
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(serialized).length;
  }
  return serialized.length * 2;
}

/**
 * Filters a list of products by search query matching title, author, category, publisher, or SKU.
 */
export function searchProductsForReel(products: Product[], query: string): Product[] {
  if (!Array.isArray(products)) return [];
  if (!query || !query.trim()) return products;

  const normalized = query.trim().toLowerCase();
  return products.filter(p => {
    const title = (p.title || '').toLowerCase();
    const author = (p.author || '').toLowerCase();
    const category = (p.category || '').toLowerCase();
    const sku = (p.sku || '').toLowerCase();
    const publisher = (p.publisher || '').toLowerCase();

    return (
      title.includes(normalized) ||
      author.includes(normalized) ||
      category.includes(normalized) ||
      sku.includes(normalized) ||
      publisher.includes(normalized)
    );
  });
}

/**
 * Reads a File/Blob cleanly into a Base64 Data URL.
 */
export function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      return reject(new Error('FileReader is not supported in this environment'));
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file as Data URL'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read video file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Automatically captures a thumbnail frame from an HTML5 video source (URL or File).
 * Returns a compressed JPEG Data URL.
 */
export function captureVideoFrame(videoSource: string | File, seekTimeSeconds = 0.5): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return reject(new Error('captureVideoFrame requires a browser environment'));
    }

    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    let objectUrlToRevoke: string | null = null;
    if (typeof videoSource === 'string') {
      video.src = videoSource;
    } else {
      objectUrlToRevoke = URL.createObjectURL(videoSource);
      video.src = objectUrlToRevoke;
    }

    const cleanUp = () => {
      if (objectUrlToRevoke) {
        URL.revokeObjectURL(objectUrlToRevoke);
      }
      video.removeAttribute('src');
      video.load();
    };

    const timeout = setTimeout(() => {
      cleanUp();
      reject(new Error('Video thumbnail extraction timed out.'));
    }, 12000);

    video.onloadedmetadata = () => {
      const duration = video.duration || 1;
      video.currentTime = Math.min(seekTimeSeconds, duration > 0.3 ? duration / 2 : 0.1);
    };

    video.onseeked = () => {
      clearTimeout(timeout);
      try {
        const width = video.videoWidth || 640;
        const height = video.videoHeight || 360;

        const maxDim = 540;
        let targetW = width;
        let targetH = height;
        if (targetW > maxDim) {
          targetH = Math.round((targetH * maxDim) / targetW);
          targetW = maxDim;
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          cleanUp();
          return reject(new Error('Canvas 2D context not available'));
        }

        ctx.drawImage(video, 0, 0, targetW, targetH);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        cleanUp();
        resolve(dataUrl);
      } catch (err) {
        cleanUp();
        reject(err);
      }
    };

    video.onerror = () => {
      clearTimeout(timeout);
      cleanUp();
      reject(new Error('Failed to load video for thumbnail extraction.'));
    };
  });
}

/**
 * Compresses a browser video File via Canvas + MediaRecorder into compact WebM/MP4
 * so short clips fit safely inside Firestore when Firebase Storage upload is unavailable.
 */
export function compressVideoFileForFirestore(
  file: File,
  onProgress?: (pct: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (
      typeof window === 'undefined' ||
      typeof document === 'undefined' ||
      typeof MediaRecorder === 'undefined'
    ) {
      return reject(new Error('Browser video compression is not supported here.'));
    }

    const mimeCandidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
      'video/mp4',
    ];
    const supportedMime =
      mimeCandidates.find(m => MediaRecorder.isTypeSupported(m)) || '';

    const video = document.createElement('video');
    const objectUrl = URL.createObjectURL(file);
    video.src = objectUrl;
    video.muted = false;
    video.volume = 0;
    video.playsInline = true;
    video.preload = 'auto';

    let settled = false;
    const cleanUp = () => {
      URL.revokeObjectURL(objectUrl);
      video.pause();
      video.removeAttribute('src');
      video.load();
    };

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanUp();
      reject(err);
    };

    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 10;
      const maxDurationSec = Math.min(duration, 24);
      const rawW = video.videoWidth || 360;
      const rawH = video.videoHeight || 640;
      const maxEdge = 360;
      let targetW = rawW;
      let targetH = rawH;
      if (Math.max(targetW, targetH) > maxEdge) {
        if (targetW >= targetH) {
          targetH = Math.round((targetH * maxEdge) / targetW);
          targetW = maxEdge;
        } else {
          targetW = Math.round((targetW * maxEdge) / targetH);
          targetH = maxEdge;
        }
      }
      // Keep dimensions even for video encoders
      targetW = Math.max(120, targetW - (targetW % 2));
      targetH = Math.max(120, targetH - (targetH % 2));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return fail(new Error('Canvas context unavailable for video compression.'));
      }

      const canvasStream = canvas.captureStream(24);
      try {
        const videoStream =
          (video as any).captureStream?.() || (video as any).mozCaptureStream?.();
        if (videoStream) {
          for (const track of videoStream.getAudioTracks()) {
            canvasStream.addTrack(track);
          }
        }
      } catch {
        // Proceed with video-only stream if audio capture fails
      }

      const targetBitsPerSecond = Math.min(
        280_000,
        Math.max(90_000, Math.floor((520_000 * 8) / maxDurationSec))
      );

      let recorder: MediaRecorder;
      try {
        recorder = supportedMime
          ? new MediaRecorder(canvasStream, {
              mimeType: supportedMime,
              videoBitsPerSecond: targetBitsPerSecond,
            })
          : new MediaRecorder(canvasStream, {
              videoBitsPerSecond: targetBitsPerSecond,
            });
      } catch {
        return fail(new Error('Unable to initialize MediaRecorder for compression.'));
      }

      const chunks: Blob[] = [];
      recorder.ondataavailable = ev => {
        if (ev.data && ev.data.size > 0) {
          chunks.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        if (settled) return;
        try {
          const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
          const dataUrl = await readFileAsDataUrl(blob);
          settled = true;
          cleanUp();
          onProgress?.(100);
          resolve(dataUrl);
        } catch (err: any) {
          fail(new Error(err?.message || 'Failed to encode compressed video'));
        }
      };

      let rafId = 0;
      const drawFrame = () => {
        if (settled) return;
        ctx.drawImage(video, 0, 0, targetW, targetH);
        const pct = Math.min(95, Math.round(((video.currentTime || 0) / maxDurationSec) * 95));
        onProgress?.(pct);
        if (video.currentTime >= maxDurationSec || video.ended) {
          cancelAnimationFrame(rafId);
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
          return;
        }
        rafId = requestAnimationFrame(drawFrame);
      };

      video.onended = () => {
        cancelAnimationFrame(rafId);
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      };

      recorder.start(250);
      video
        .play()
        .then(() => {
          rafId = requestAnimationFrame(drawFrame);
        })
        .catch(() => {
          if (recorder.state !== 'inactive') recorder.stop();
          fail(new Error('Video playback blocked during compression.'));
        });
    };

    video.onerror = () => {
      fail(new Error('Unsupported video format for browser compression.'));
    };
  });
}
