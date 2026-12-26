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
 * Normalizes createdAt timestamps across numbers, numeric strings, ISO strings,
 * and Firestore Timestamp-like objects ({ seconds, nanoseconds }).
 */
export function normalizeReelTimestamp(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return 0;
    const asNum = Number(trimmed);
    if (Number.isFinite(asNum)) return asNum;
    const parsedDate = Date.parse(trimmed);
    return Number.isFinite(parsedDate) ? parsedDate : 0;
  }
  if (value && typeof value === 'object') {
    const maybeTs = value as { toMillis?: () => number; seconds?: number; _seconds?: number };
    if (typeof maybeTs.toMillis === 'function') {
      try {
        const ms = maybeTs.toMillis();
        return Number.isFinite(ms) ? ms : 0;
      } catch {
        return 0;
      }
    }
    const secs =
      typeof maybeTs.seconds === 'number'
        ? maybeTs.seconds
        : typeof maybeTs._seconds === 'number'
        ? maybeTs._seconds
        : NaN;
    if (Number.isFinite(secs)) return secs * 1000;
  }
  return 0;
}

/**
 * Reconciles incoming Firestore reel snapshots/prefetches with in-flight deletions
 * and pending local upserts so newly uploaded reels immediately stay visible and deleted
 * reels never flicker back from stale cache. Legacy reels missing `createdAt` are
 * preserved rather than dropped.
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
    byId.set(r.id, {
      ...r,
      createdAt: normalizeReelTimestamp(r.createdAt),
    });
  }
  if (pendingUpserts && pendingUpserts.size > 0) {
    for (const [id, pending] of pendingUpserts.entries()) {
      if (!deletedIds?.has(id)) {
        byId.set(id, {
          ...pending,
          createdAt: normalizeReelTimestamp(pending.createdAt),
        });
      }
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => normalizeReelTimestamp(b.createdAt) - normalizeReelTimestamp(a.createdAt)
  );
}

/**
 * Ensures external URLs only use safe http:/https: schemes (blocking javascript:, vbscript:, etc.).
 */
export function isSafeExternalHttpUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const RESOLVABLE_REEL_HOSTS = [
  'facebook.com',
  'fb.watch',
  'fb.com',
  'instagram.com',
  'youtube.com',
  'youtu.be',
  'vimeo.com',
];

/**
 * Returns true if the URL points to a supported external social video host
 * that our /api/resolve-reel endpoint allows.
 */
export function isAllowedReelResolverHost(urlOrHost: string): boolean {
  if (!urlOrHost || typeof urlOrHost !== 'string') return false;
  let host = urlOrHost.trim().toLowerCase();
  if (host.includes('://')) {
    try {
      const parsed = new URL(host);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
      host = parsed.hostname.toLowerCase();
    } catch {
      return false;
    }
  }
  host = host.replace(/\.$/, '');
  return RESOLVABLE_REEL_HOSTS.some(allowed => host === allowed || host.endsWith(`.${allowed}`));
}

/**
 * Detects Facebook share/redirect links (/share/r/, /share/v/, /share/, fb.watch/)
 * which Facebook's video plugin cannot embed directly without resolving first.
 */
export function isFacebookShareLink(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const clean = url.trim();
  if (!clean) return false;
  try {
    const withScheme = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
    const parsed = new URL(withScheme);
    const host = parsed.hostname.toLowerCase();
    if (host === 'fb.watch' || host.endsWith('.fb.watch')) return true;
    if (host === 'fb.com' || host.endsWith('.fb.com') || host === 'facebook.com' || host.endsWith('.facebook.com')) {
      return /^\/share(\/|$)/i.test(parsed.pathname);
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Extracts a numeric Facebook reel/video ID from canonical Facebook URLs.
 */
export function extractFacebookVideoId(url: string): string | null {
  if (!url || typeof url !== 'string') return null;
  const clean = url.trim();
  try {
    const withScheme = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
    const parsed = new URL(withScheme);
    const host = parsed.hostname.toLowerCase();
    if (!host.includes('facebook.com') && host !== 'fb.com') return null;

    const reelMatch = parsed.pathname.match(/\/reel\/(\d+)/i);
    if (reelMatch && reelMatch[1]) return reelMatch[1];

    const videosMatch = parsed.pathname.match(/\/videos\/(?:[^/]+\/)?(\d+)/i);
    if (videosMatch && videosMatch[1]) return videosMatch[1];

    const vParam = parsed.searchParams.get('v');
    if (vParam && /^\d+$/.test(vParam)) return vParam;

    const nextParam = parsed.searchParams.get('next');
    if (nextParam) {
      return extractFacebookVideoId(nextParam);
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Normalizes mobile/tracking Facebook URLs into clean canonical embed-ready URLs.
 */
export function canonicalizeFacebookUrl(url: string): string {
  if (!url || typeof url !== 'string') return '';
  const clean = url.trim();
  if (!clean) return '';
  try {
    const withScheme = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
    const parsed = new URL(withScheme);
    const host = parsed.hostname.toLowerCase();
    if (!host.includes('facebook.com') && host !== 'fb.com' && !host.includes('fb.watch')) {
      return clean;
    }

    const reelMatch = parsed.pathname.match(/\/reel\/(\d+)/i);
    if (reelMatch && reelMatch[1]) {
      return `https://www.facebook.com/reel/${reelMatch[1]}/`;
    }

    const videosMatch = parsed.pathname.match(/\/videos\/(?:[^/]+\/)?(\d+)/i);
    if (videosMatch && videosMatch[1]) {
      return `https://www.facebook.com${parsed.pathname.replace(/\/+$/, '')}/`;
    }

    const vParam = parsed.searchParams.get('v');
    if (vParam && /^\d+$/.test(vParam)) {
      return `https://www.facebook.com/watch/?v=${vParam}`;
    }

    const nextParam = parsed.searchParams.get('next');
    if (nextParam) {
      const nestedId = extractFacebookVideoId(nextParam);
      if (nestedId) {
        if (/\/reel\//i.test(nextParam)) {
          return `https://www.facebook.com/reel/${nestedId}/`;
        }
        return `https://www.facebook.com/watch/?v=${nestedId}`;
      }
    }

    if (!/^\/share(\/|$)/i.test(parsed.pathname) && !host.includes('fb.watch')) {
      const out = new URL(`https://www.facebook.com${parsed.pathname}`);
      for (const keep of ['v', 'story_fbid', 'id']) {
        const val = parsed.searchParams.get(keep);
        if (val) out.searchParams.set(keep, val);
      }
      return out.toString();
    }

    return withScheme;
  } catch {
    return clean;
  }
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

/**
 * Repairs inline `data:video/...;codecs=vp9,opus;base64,...` URLs where a comma
 * inside MIME codec parameters breaks RFC 2397 data URL parsing in browsers.
 */
export function sanitizeVideoDataUrl(url: string): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed.toLowerCase().startsWith('data:video/')) return trimmed;
  const marker = ';base64,';
  const markerIdx = trimmed.toLowerCase().indexOf(marker);
  if (markerIdx === -1) return trimmed;
  const header = trimmed.slice(0, markerIdx);
  const rawPayload = trimmed.slice(markerIdx + marker.length).replace(/\s+/g, '');
  const rawMime = header.slice('data:'.length).split(';')[0].trim().toLowerCase();
  const safeMime = /^video\/[a-z0-9.+-]+$/.test(rawMime) ? rawMime : 'video/webm';
  return `data:${safeMime};base64,${rawPayload}`;
}

/**
 * Decodes an inline `data:video/...;base64,...` URL into a Blob so `<video>`
 * playback, seeking, and duration metadata work reliably across browsers.
 */
export function videoDataUrlToBlob(dataUrl: string): Blob | null {
  const clean = sanitizeVideoDataUrl(dataUrl);
  if (!clean.toLowerCase().startsWith('data:video/')) return null;
  const marker = ';base64,';
  const markerIdx = clean.toLowerCase().indexOf(marker);
  if (markerIdx === -1) return null;
  const mime =
    clean.slice('data:'.length, markerIdx).split(';')[0].trim().toLowerCase() || 'video/webm';
  const b64 = clean.slice(markerIdx + marker.length);
  if (!b64) return null;
  try {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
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
  canonicalUrl: string;
  openUrl: string;
  platformLabel: string;
  isUnresolvedShareLink: boolean;
}

/**
 * Detects the video source platform from a URL.
 */
export function detectReelPlatform(url: string): ReelEmbedKind {
  if (!url || typeof url !== 'string') return 'direct';
  const clean = url.trim();
  if (extractYouTubeVideoId(clean)) return 'youtube';
  if (/^(https?:\/\/)?([a-z0-9-]+\.)?(facebook\.com|fb\.watch|fb\.com)\//i.test(clean)) return 'facebook';
  if (/instagram\.com\/(reel|reels|p|tv)\//i.test(clean)) return 'instagram';
  if (/vimeo\.com\/(?:video\/)?\d+/i.test(clean)) return 'vimeo';
  if (/drive\.google\.com\/(?:file\/d\/|open\?id=)/i.test(clean)) return 'google_drive';
  return 'direct';
}

/**
 * Returns a clean, human-readable label for a reel platform or URL.
 */
export function getReelPlatformLabel(kindOrUrl: ReelEmbedKind | string): string {
  if (typeof kindOrUrl === 'string' && kindOrUrl.trim().toLowerCase().startsWith('data:video/')) {
    return 'Uploaded Video';
  }
  const kind: ReelEmbedKind =
    kindOrUrl === 'youtube' ||
    kindOrUrl === 'facebook' ||
    kindOrUrl === 'instagram' ||
    kindOrUrl === 'vimeo' ||
    kindOrUrl === 'google_drive' ||
    kindOrUrl === 'direct'
      ? kindOrUrl
      : detectReelPlatform(kindOrUrl);

  switch (kind) {
    case 'facebook':
      return 'Facebook';
    case 'youtube':
      return 'YouTube';
    case 'instagram':
      return 'Instagram';
    case 'vimeo':
      return 'Vimeo';
    case 'google_drive':
      return 'Google Drive';
    default:
      return typeof kindOrUrl === 'string' && kindOrUrl.includes('firebasestorage.googleapis.com')
        ? 'Uploaded Video'
        : 'Video';
  }
}

/**
 * Builds a clean short display subtitle for a reel source URL in the Admin Manager.
 */
export function formatReelSourceSubtitle(url: string, canonicalUrl?: string): string {
  if (!url) return 'No source';
  const trimmed = url.trim();
  if (trimmed.startsWith('data:video/')) return 'Uploaded clip · Stored inline';
  if (trimmed.includes('firebasestorage.googleapis.com')) return 'Uploaded clip · Cloud storage';

  const effective = (canonicalUrl && canonicalUrl.trim()) || trimmed;
  const kind = detectReelPlatform(effective);
  const label = getReelPlatformLabel(kind);

  if (kind === 'facebook') {
    if (isFacebookShareLink(effective) && !extractFacebookVideoId(effective)) {
      return 'Facebook · Share link (auto-resolve needed)';
    }
    if (/\/reel\//i.test(effective)) return 'Facebook Reel';
    if (/\/watch\//i.test(effective) || /\/videos\//i.test(effective)) return 'Facebook Video';
    return 'Facebook';
  }
  if (kind === 'youtube') {
    return /\/shorts\//i.test(effective) ? 'YouTube Shorts' : 'YouTube Video';
  }
  if (kind === 'instagram') {
    return /\/reels?\//i.test(effective) ? 'Instagram Reel' : 'Instagram Post';
  }
  if (kind === 'google_drive') return 'Google Drive Video';
  if (kind === 'vimeo') return 'Vimeo Video';
  if (isDirectVideoUrl(effective)) return 'Direct MP4 / Video Link';
  return label;
}

/**
 * Resolves any video URL (YouTube/Shorts, Facebook Reel/Video/Share link, Instagram Reel/Post,
 * Google Drive share link, Vimeo, or direct MP4/WebM/data:video URL) into a playable embed spec.
 * Prefers `canonicalUrl` when already resolved from the backend.
 */
export function resolveReelVideoEmbed(
  url: string,
  canonicalUrlOverride?: string
): ResolvedReelEmbed | null {
  if (!url || typeof url !== 'string') return null;
  const rawUrl = url.trim();
  if (!rawUrl) return null;

  const candidate =
    canonicalUrlOverride && canonicalUrlOverride.trim()
      ? canonicalUrlOverride.trim()
      : rawUrl;
  const safeOpenUrl = isSafeExternalHttpUrl(candidate)
    ? candidate
    : isSafeExternalHttpUrl(rawUrl)
    ? rawUrl
    : '';

  // 1. YouTube / Shorts / Live
  const ytId = extractYouTubeVideoId(candidate) || extractYouTubeVideoId(rawUrl);
  if (ytId) {
    return {
      kind: 'youtube',
      embedUrl: `https://www.youtube.com/embed/${ytId}?autoplay=1&mute=0&rel=0&playsinline=1`,
      rawUrl,
      canonicalUrl: `https://www.youtube.com/shorts/${ytId}`,
      openUrl: safeOpenUrl || `https://www.youtube.com/watch?v=${ytId}`,
      platformLabel: 'YouTube',
      isUnresolvedShareLink: false,
    };
  }

  // 2. Facebook Reels / Watch / Videos / Share links
  if (
    /^(https?:\/\/)?([a-z0-9-]+\.)?(facebook\.com|fb\.watch|fb\.com)\//i.test(candidate) ||
    /^(https?:\/\/)?([a-z0-9-]+\.)?(facebook\.com|fb\.watch|fb\.com)\//i.test(rawUrl)
  ) {
    const preferred = canonicalizeFacebookUrl(
      extractFacebookVideoId(candidate) || !isFacebookShareLink(candidate) ? candidate : rawUrl
    );
    const hasVideoId = Boolean(extractFacebookVideoId(preferred));
    const unresolvedShare = isFacebookShareLink(preferred) && !hasVideoId;
    return {
      kind: 'facebook',
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(preferred)}&show_text=false&t=0`,
      rawUrl,
      canonicalUrl: preferred,
      openUrl: safeOpenUrl || preferred,
      platformLabel: 'Facebook',
      isUnresolvedShareLink: unresolvedShare,
    };
  }

  // 3. Instagram Reel / Post / TV
  const igMatch =
    candidate.match(/instagram\.com\/(reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/i) ||
    rawUrl.match(/instagram\.com\/(reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/i);
  if (igMatch && igMatch[2]) {
    const igType = igMatch[1].toLowerCase() === 'reels' ? 'reel' : igMatch[1].toLowerCase();
    const canonicalIg = `https://www.instagram.com/${igType}/${igMatch[2]}/`;
    return {
      kind: 'instagram',
      embedUrl: `${canonicalIg}embed/`,
      rawUrl,
      canonicalUrl: canonicalIg,
      openUrl: safeOpenUrl || canonicalIg,
      platformLabel: 'Instagram',
      isUnresolvedShareLink: false,
    };
  }

  // 4. Vimeo
  const vimeoMatch =
    candidate.match(/vimeo\.com\/(?:video\/)?(\d+)/i) ||
    rawUrl.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeoMatch && vimeoMatch[1]) {
    const canonicalVimeo = `https://vimeo.com/${vimeoMatch[1]}`;
    return {
      kind: 'vimeo',
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1`,
      rawUrl,
      canonicalUrl: canonicalVimeo,
      openUrl: safeOpenUrl || canonicalVimeo,
      platformLabel: 'Vimeo',
      isUnresolvedShareLink: false,
    };
  }

  // 5. Google Drive
  const driveMatch =
    candidate.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i) ||
    candidate.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/i) ||
    rawUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i) ||
    rawUrl.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/i);
  if (driveMatch && driveMatch[1]) {
    const canonicalDrive = `https://drive.google.com/file/d/${driveMatch[1]}/view`;
    return {
      kind: 'google_drive',
      embedUrl: `https://drive.google.com/file/d/${driveMatch[1]}/preview`,
      rawUrl,
      canonicalUrl: canonicalDrive,
      openUrl: safeOpenUrl || canonicalDrive,
      platformLabel: 'Google Drive',
      isUnresolvedShareLink: false,
    };
  }

  // 6. Direct MP4 / WebM / Firebase Storage / Data URL
  const sanitizedDirectUrl = sanitizeVideoDataUrl(rawUrl);
  return {
    kind: 'direct',
    embedUrl: sanitizedDirectUrl,
    rawUrl,
    canonicalUrl: sanitizedDirectUrl,
    openUrl: safeOpenUrl,
    platformLabel: sanitizedDirectUrl.toLowerCase().startsWith('data:video/') ? 'Uploaded Video' : 'Video',
    isUnresolvedShareLink: false,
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
  if (clean.toLowerCase().startsWith('data:video/')) {
    return sanitizeVideoDataUrl(clean);
  }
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
          const baseMime =
            (recorder.mimeType || 'video/webm').split(';')[0].trim().toLowerCase() || 'video/webm';
          const blob = new Blob(chunks, { type: baseMime });
          const rawDataUrl = await readFileAsDataUrl(blob);
          const dataUrl = sanitizeVideoDataUrl(rawDataUrl);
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
