import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ALLOWED_REEL_HOSTS = new Set<string>([
  'facebook.com',
  'fb.watch',
  'fb.com',
  'instagram.com',
  'youtube.com',
  'youtu.be',
  'vimeo.com',
]);

const PRIVATE_HOST_REGEX =
  /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|169\.254\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|\[::1\]|0\.0\.0\.0)$/i;

function isAllowedHost(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!lower || PRIVATE_HOST_REGEX.test(lower)) return false;
  if (ALLOWED_REEL_HOSTS.has(lower)) return true;
  for (const allowed of ALLOWED_REEL_HOSTS) {
    if (lower.endsWith(`.${allowed}`)) return true;
  }
  return false;
}

function parseSafeExternalUrl(rawUrl: string): URL | null {
  try {
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    if (!isAllowedHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#x27;|&#039;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n >= 32 && n < 1114111 ? String.fromCodePoint(n) : '';
    });
}

function detectPlatform(urlStr: string): string {
  const lower = urlStr.toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
  if (lower.includes('facebook.com') || lower.includes('fb.watch') || lower.includes('fb.com')) return 'facebook';
  if (lower.includes('instagram.com')) return 'instagram';
  if (lower.includes('vimeo.com')) return 'vimeo';
  return 'direct';
}

function isFacebookShareUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    const host = parsed.hostname.toLowerCase();
    if (host === 'fb.watch' || host.endsWith('.fb.watch')) return true;
    if (host.includes('facebook.com') || host === 'fb.com') {
      return /^\/share(\/|$)/i.test(parsed.pathname);
    }
    return false;
  } catch {
    return false;
  }
}

function canonicalizeFacebook(urlStr: string): { canonicalUrl: string; videoId: string | null } {
  try {
    const parsed = new URL(urlStr);
    const host = parsed.hostname.toLowerCase();
    if (!host.includes('facebook.com') && host !== 'fb.com' && !host.includes('fb.watch')) {
      return { canonicalUrl: urlStr, videoId: null };
    }

    const reelMatch = parsed.pathname.match(/\/reel\/(\d+)/i);
    if (reelMatch && reelMatch[1]) {
      return {
        canonicalUrl: `https://www.facebook.com/reel/${reelMatch[1]}/`,
        videoId: reelMatch[1],
      };
    }

    const videosMatch = parsed.pathname.match(/\/videos\/(?:[^/]+\/)?(\d+)/i);
    if (videosMatch && videosMatch[1]) {
      const cleanedPath = parsed.pathname.replace(/\/+$/, '');
      return {
        canonicalUrl: `https://www.facebook.com${cleanedPath}/`,
        videoId: videosMatch[1],
      };
    }

    const vParam = parsed.searchParams.get('v');
    if (vParam && /^\d+$/.test(vParam)) {
      return {
        canonicalUrl: `https://www.facebook.com/watch/?v=${vParam}`,
        videoId: vParam,
      };
    }

    const nextParam = parsed.searchParams.get('next');
    if (nextParam) {
      try {
        const nextUrl = new URL(nextParam);
        if (isAllowedHost(nextUrl.hostname)) {
          return canonicalizeFacebook(nextUrl.toString());
        }
      } catch {
        // Ignore malformed next query parameter
      }
    }

    // Strip noisy Facebook share tracking params while preserving non-share canonical paths
    if (!/^\/share(\/|$)/i.test(parsed.pathname) && !host.includes('fb.watch')) {
      const clean = new URL(`https://www.facebook.com${parsed.pathname}`);
      const keepParams = ['v', 'story_fbid', 'id'];
      for (const k of keepParams) {
        const val = parsed.searchParams.get(k);
        if (val) clean.searchParams.set(k, val);
      }
      return { canonicalUrl: clean.toString(), videoId: null };
    }

    return { canonicalUrl: urlStr, videoId: null };
  } catch {
    return { canonicalUrl: urlStr, videoId: null };
  }
}

function extractMetaTag(html: string, key: string): string {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
    'i'
  );
  const match1 = html.match(pattern1);
  if (match1 && match1[1]) return decodeHtmlEntities(match1[1]).trim();

  const pattern2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
    'i'
  );
  const match2 = html.match(pattern2);
  if (match2 && match2[1]) return decodeHtmlEntities(match2[1]).trim();

  return '';
}

function extractCanonicalLink(html: string): string {
  const pattern1 = /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i;
  const match1 = html.match(pattern1);
  if (match1 && match1[1]) return decodeHtmlEntities(match1[1]).trim();

  const pattern2 = /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i;
  const match2 = html.match(pattern2);
  if (match2 && match2[1]) return decodeHtmlEntities(match2[1]).trim();

  return '';
}

function extractVideoIdFromHtml(html: string): string | null {
  const patterns = [
    /facebook\.com\\?\/reel\\?\/(\d{8,25})/i,
    /facebook\.com\\?\/watch\\?\/\?v=(\d{8,25})/i,
    /\/videos\\?\/(\d{8,25})/i,
    /"video_id":"(\d{8,25})"/i,
  ];
  for (const pat of patterns) {
    const m = html.match(pat);
    if (m && m[1]) return m[1];
  }
  return null;
}

async function readBodyCapped(response: globalThis.Response, maxBytes = 256 * 1024): Promise<string> {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let total = 0;
  let result = '';

  try {
    while (total < maxBytes) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        result += decoder.decode(value, { stream: true });
        if (result.includes('</head>')) break;
      }
    }
    result += decoder.decode();
  } finally {
    try {
      await reader.cancel();
    } catch {
      // Ignore stream cancel errors
    }
  }
  return result;
}

function isSafeImageUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

interface ResolveResultPayload {
  ok: boolean;
  platform: string;
  originalUrl: string;
  canonicalUrl: string;
  thumbnailUrl: string;
  title: string;
  isShareLink: boolean;
  resolved: boolean;
  warning: string;
}

async function resolveExternalReelUrl(rawUrl: string): Promise<ResolveResultPayload> {
  const initialUrl = parseSafeExternalUrl(rawUrl);
  if (!initialUrl) {
    return {
      ok: false,
      platform: 'direct',
      originalUrl: rawUrl,
      canonicalUrl: rawUrl,
      thumbnailUrl: '',
      title: '',
      isShareLink: false,
      resolved: false,
      warning: 'Invalid or unsupported video host.',
    };
  }

  const platform = detectPlatform(initialUrl.toString());
  const isShareLink = platform === 'facebook' && isFacebookShareUrl(initialUrl.toString());

  // Fast path for non-share Facebook links with an explicit video/reel ID
  if (platform === 'facebook' && !isShareLink) {
    const fast = canonicalizeFacebook(initialUrl.toString());
    if (fast.videoId) {
      // Still try a quick metadata fetch for thumbnail/title, but never fail resolution
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        let resp: globalThis.Response;
        try {
          resp = await fetch(fast.canonicalUrl, {
            method: 'GET',
            redirect: 'manual',
            signal: controller.signal,
            headers: {
              'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
              'Accept-Language': 'en-US,en;q=0.9',
            },
          });
        } finally {
          clearTimeout(timer);
        }
        if (resp.ok && (resp.headers.get('content-type') || '').includes('text/html')) {
          const html = await readBodyCapped(resp, 180 * 1024);
          const ogImage = extractMetaTag(html, 'og:image') || extractMetaTag(html, 'twitter:image');
          const ogTitle = extractMetaTag(html, 'og:title');
          return {
            ok: true,
            platform,
            originalUrl: rawUrl,
            canonicalUrl: fast.canonicalUrl,
            thumbnailUrl: isSafeImageUrl(ogImage) ? ogImage : '',
            title: ogTitle.slice(0, 120),
            isShareLink: false,
            resolved: true,
            warning: '',
          };
        }
      } catch {
        // Return canonical URL even if metadata fetch was skipped/blocked
      }
      return {
        ok: true,
        platform,
        originalUrl: rawUrl,
        canonicalUrl: fast.canonicalUrl,
        thumbnailUrl: '',
        title: '',
        isShareLink: false,
        resolved: true,
        warning: '',
      };
    }
  }

  let currentUrl = initialUrl;
  let lastHtml = '';
  const maxHops = 6;
  const overallStart = Date.now();
  const maxTotalMs = 9000;

  try {
    for (let hop = 0; hop < maxHops; hop++) {
      if (Date.now() - overallStart > maxTotalMs) break;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      let resp: globalThis.Response;
      try {
        resp = await fetch(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            'User-Agent':
              platform === 'facebook'
                ? 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)'
                : 'Mozilla/5.0 (compatible; LinkPreviewBot/1.0)',
            Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
          },
        });
      } finally {
        clearTimeout(timer);
      }

      if (resp.status >= 300 && resp.status < 400) {
        const location = resp.headers.get('location');
        if (!location) break;
        let nextParsed: URL | null = null;
        try {
          const resolvedNext = new URL(location, currentUrl);
          nextParsed = parseSafeExternalUrl(resolvedNext.toString());
        } catch {
          nextParsed = null;
        }
        if (!nextParsed) {
          // Stop on login redirects or disallowed hosts, but check if login `next=` encodes the reel ID
          try {
            const loginUrl = new URL(location, currentUrl);
            const fbCheck = canonicalizeFacebook(loginUrl.toString());
            if (fbCheck.videoId) {
              return {
                ok: true,
                platform,
                originalUrl: rawUrl,
                canonicalUrl: fbCheck.canonicalUrl,
                thumbnailUrl: '',
                title: '',
                isShareLink,
                resolved: true,
                warning: '',
              };
            }
          } catch {
            // Ignore
          }
          break;
        }
        currentUrl = nextParsed;
        // Stop redirecting once Facebook lands on a login gate that embeds `next=`
        if (platform === 'facebook' && /\/login/i.test(currentUrl.pathname)) {
          const fbFromLogin = canonicalizeFacebook(currentUrl.toString());
          if (fbFromLogin.videoId) {
            return {
              ok: true,
              platform,
              originalUrl: rawUrl,
              canonicalUrl: fbFromLogin.canonicalUrl,
              thumbnailUrl: '',
              title: '',
              isShareLink,
              resolved: true,
              warning: '',
            };
          }
          break;
        }
        continue;
      }

      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (resp.ok && contentType.includes('text/html')) {
        lastHtml = await readBodyCapped(resp, 240 * 1024);
      }
      break;
    }
  } catch {
    // Graceful fallback below
  }

  let canonicalUrl = currentUrl.toString();
  let thumbnailUrl = '';
  let title = '';
  let foundVideoId: string | null = null;

  if (lastHtml) {
    const ogUrl = extractMetaTag(lastHtml, 'og:url');
    const canonicalLink = extractCanonicalLink(lastHtml);
    const ogImage = extractMetaTag(lastHtml, 'og:image') || extractMetaTag(lastHtml, 'twitter:image');
    const ogTitle = extractMetaTag(lastHtml, 'og:title') || extractMetaTag(lastHtml, 'twitter:title');

    if (isSafeImageUrl(ogImage)) {
      thumbnailUrl = ogImage;
    }
    if (ogTitle) {
      title = ogTitle.replace(/\s*\|\s*Facebook\s*$/i, '').trim().slice(0, 120);
    }

    const candidates = [ogUrl, canonicalLink, currentUrl.toString()].filter(Boolean);
    for (const candidate of candidates) {
      const safeCandidate = parseSafeExternalUrl(candidate);
      if (!safeCandidate) continue;
      if (platform === 'facebook') {
        const fbInfo = canonicalizeFacebook(safeCandidate.toString());
        if (fbInfo.videoId) {
          canonicalUrl = fbInfo.canonicalUrl;
          foundVideoId = fbInfo.videoId;
          break;
        }
      } else {
        canonicalUrl = safeCandidate.toString();
        break;
      }
    }

    if (platform === 'facebook' && !foundVideoId) {
      const htmlVid = extractVideoIdFromHtml(lastHtml);
      if (htmlVid) {
        canonicalUrl = `https://www.facebook.com/reel/${htmlVid}/`;
        foundVideoId = htmlVid;
      }
    }
  }

  if (platform === 'facebook') {
    const normalized = canonicalizeFacebook(canonicalUrl);
    canonicalUrl = normalized.canonicalUrl;
    if (normalized.videoId) foundVideoId = normalized.videoId;
  }

  const stillUnresolvedShare =
    platform === 'facebook' && isFacebookShareUrl(canonicalUrl) && !foundVideoId;

  return {
    ok: true,
    platform,
    originalUrl: rawUrl,
    canonicalUrl,
    thumbnailUrl,
    title,
    isShareLink,
    resolved: !stillUnresolvedShare,
    warning: stillUnresolvedShare
      ? 'Facebook শেয়ার লিংক থেকে সরাসরি এমবেড লিংক পাওয়া যায়নি। ভিডিওটি Public কিনা যাচাই করুন অথবা Facebook থেকে সরাসরি Reel/Video লিংক (facebook.com/reel/...) কপি করে দিন।'
      : '',
  };
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers matching vite.config.ts
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.get('/api/resolve-reel', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({ ok: false, error: 'Missing or invalid url query parameter.' });
      return;
    }

    const parsed = parseSafeExternalUrl(rawUrl);
    if (!parsed) {
      res.status(400).json({
        ok: false,
        error: 'Only public video links from Facebook, Instagram, YouTube, or Vimeo can be resolved.',
      });
      return;
    }

    const result = await resolveExternalReelUrl(parsed.toString());
    res.setHeader('Cache-Control', result.resolved ? 'public, max-age=1800' : 'no-store');
    res.json(result);
  });

  if (!isProduction) {
    // HMR/WebSocket is disabled in this proxy environment; serve a lightweight
    // Vite client shim before vite.middlewares so styles and React modules load
    // without opening a failing HMR WebSocket on port 24678.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();
function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
  }
  sheetsMap.delete(id);
}
function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
class ErrorOverlay extends HTMLElement {}
export { ErrorOverlay, createHotContext, injectQuery, removeStyle, updateStyle };
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: false,
        hmr: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    } else {
      app.get('*', (_req, res) => {
        res.status(503).send('Build output not found. Run npm run build first.');
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

createServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
