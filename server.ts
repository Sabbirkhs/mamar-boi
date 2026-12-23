import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import fsPromises from 'fs/promises';
import crypto from 'crypto';
import dns from 'dns/promises';
import net from 'net';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'sabibirahmed9@gmail.com').toLowerCase();

const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
let FIREBASE_PROJECT_ID = '';
try {
  const cfg = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
  FIREBASE_PROJECT_ID = String(cfg.projectId || '');
} catch {
  // Optional if config missing during static check
}

const UPLOAD_ROOT = path.resolve(__dirname, 'uploads');
const IMAGE_DIR = path.resolve(UPLOAD_ROOT, 'images');
const PDF_DIR = path.resolve(UPLOAD_ROOT, 'pdfs');
fs.mkdirSync(IMAGE_DIR, { recursive: true });
fs.mkdirSync(PDF_DIR, { recursive: true });

// ---- Firebase ID Token Verification (Zero-IAM JWT verification via Google public certs) ----
let cachedCerts: Record<string, string> = {};
let certsExpireAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpireAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) throw new Error('Failed to fetch Firebase public certs');
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpireAt = Date.now() + maxAgeSec * 1000;
  return cachedCerts;
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseBearerToken(authHeader?: string): Promise<VerifiedFirebaseUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await getFirebasePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    const sig = Buffer.from(parts[2], 'base64url');
    if (!verifier.verify(cert, sig)) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;
    if (FIREBASE_PROJECT_ID) {
      if (payload.aud !== FIREBASE_PROJECT_ID) return null;
      if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    }
    if (!payload.sub || typeof payload.sub !== 'string') return null;

    return {
      uid: payload.sub,
      email: String(payload.email || '').toLowerCase(),
      emailVerified: Boolean(payload.email_verified),
    };
  } catch {
    return null;
  }
}

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user = await verifyFirebaseBearerToken(req.headers.authorization);
  if (!user || !user.emailVerified || user.email !== ADMIN_EMAIL) {
    return res.status(403).json({ error: 'Admin authorization required' });
  }
  return next();
}

// ---- SSRF Protection Helper ----
function isBlockedIp(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/i, '');
  if (net.isIPv4(clean)) {
    const [a, b] = clean.split('.').map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(clean)) {
    const lower = clean.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) return true;
    return false;
  }
  return true;
}

async function assertSafeExternalUrl(rawUrl: string, allowHosts?: string[]): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https URLs are allowed');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URL credentials are not allowed');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost')
  ) {
    throw new Error('Blocked hostname');
  }
  if (allowHosts && allowHosts.length > 0) {
    const ok = allowHosts.some((h) => hostname === h || hostname.endsWith(`.${h}`));
    if (!ok) throw new Error('Host not in allowlist');
  }
  if (net.isIP(hostname)) {
    if (isBlockedIp(hostname)) throw new Error('Blocked IP range');
    return parsed;
  }
  const records = await dns.lookup(hostname, { all: true });
  if (!records || records.length === 0) throw new Error('DNS lookup failed');
  for (const rec of records) {
    if (isBlockedIp(rec.address)) throw new Error('Resolved IP is in a blocked range');
  }
  return parsed;
}

async function safeFetchExternal(rawUrl: string, allowHosts?: string[], maxRedirects = 3): Promise<globalThis.Response> {
  let currentUrl = rawUrl;
  for (let i = 0; i <= maxRedirects; i++) {
    const safeUrl = await assertSafeExternalUrl(currentUrl, allowHosts);
    const resp = await fetch(safeUrl.toString(), {
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; MamarBoi/1.0)',
        'Accept-Language': 'bn,en;q=0.9',
      },
      signal: AbortSignal.timeout(15000),
    });
    if (resp.status >= 300 && resp.status < 400) {
      const loc = resp.headers.get('location');
      if (!loc) throw new Error('Redirect without location');
      currentUrl = new URL(loc, safeUrl).toString();
      continue;
    }
    return resp;
  }
  throw new Error('Too many redirects');
}

// ---- Magic Byte Detection ----
type AllowedImageExt = 'jpg' | 'png' | 'webp' | 'gif';
function detectImageType(buf: Buffer): { ext: AllowedImageExt; mime: string } | null {
  if (buf.length < 12) return null;
  // Block SVG / XML / HTML text payloads explicitly
  const headText = buf.subarray(0, 256).toString('utf8').trimStart().toLowerCase();
  if (headText.startsWith('<svg') || headText.startsWith('<?xml') || headText.startsWith('<!doctype') || headText.startsWith('<html')) {
    return null;
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // GIF: GIF8
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
    return { ext: 'gif', mime: 'image/gif' };
  }
  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function isPdfBuffer(buf: Buffer): boolean {
  if (buf.length < 5) return false;
  const idx = buf.subarray(0, 1024).indexOf('%PDF-');
  return idx !== -1;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function stripHtmlTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<\/(p|div|h1|h2|h3|h4|li|blockquote|br)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim();
}

function extractYouTubeIds(rawUrl: string): { videoId: string; playlistId: string } {
  try {
    const u = new URL(rawUrl);
    let videoId = '';
    const playlistId = u.searchParams.get('list') || '';
    if (u.hostname.includes('youtu.be')) {
      videoId = u.pathname.split('/').filter(Boolean)[0] || '';
    } else if (u.pathname.includes('/shorts/')) {
      videoId = u.pathname.split('/shorts/')[1]?.split('/')[0] || '';
    } else if (u.pathname.includes('/embed/')) {
      videoId = u.pathname.split('/embed/')[1]?.split('/')[0] || '';
    } else {
      videoId = u.searchParams.get('v') || '';
    }
    return {
      videoId: /^[a-zA-Z0-9_-]{6,20}$/.test(videoId) ? videoId : '',
      playlistId: /^[a-zA-Z0-9_-]{10,64}$/.test(playlistId) ? playlistId : '',
    };
  } catch {
    return { videoId: '', playlistId: '' };
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));

  const imageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
  });
  const pdfUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 25 * 1024 * 1024 },
  });

  // ============================================================
  // 1. Existing MAMAR BOI routes (100% preserved)
  // ============================================================
  app.get('/api/ping', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/share', (req, res) => {
    const qs = new URLSearchParams();
    if (req.query.b) qs.set('b', String(req.query.b));
    if (req.query.a) qs.set('a', String(req.query.a));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    res.redirect(`/${suffix}`);
  });

  app.get(['/sw.js', '/sw-mb.js'], (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Service-Worker-Allowed', '/');
    res.sendFile(path.join(__dirname, 'sw.js'));
  });

  app.get('/manifest.json', (_req, res) => {
    res.setHeader('Content-Type', 'application/manifest+json');
    res.sendFile(path.join(__dirname, 'manifest.json'));
  });

  // ============================================================
  // 2. Additive Media Upload & Retrieval Routes (MAMAR BOI Library)
  // ============================================================
  app.post('/api/upload-image', requireAdmin, imageUpload.single('file'), async (req, res) => {
    try {
      let buf: Buffer | null = null;
      if (req.file?.buffer) {
        buf = req.file.buffer;
      } else if (typeof req.body?.dataUrl === 'string') {
        const match = req.body.dataUrl.match(/^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=]+)$/i);
        if (!match) {
          return res.status(400).json({ error: 'Only JPG, PNG, WebP, or GIF images are allowed' });
        }
        buf = Buffer.from(match[2], 'base64');
      }
      if (!buf || buf.length === 0) {
        return res.status(400).json({ error: 'No image data provided' });
      }
      if (buf.length > 5 * 1024 * 1024) {
        return res.status(413).json({ error: 'Image size exceeds 5 MB limit' });
      }
      const detected = detectImageType(buf);
      if (!detected) {
        return res.status(400).json({ error: 'Invalid image signature. Only JPG, PNG, WebP, and GIF are permitted.' });
      }
      const fileId = `${crypto.randomUUID()}.${detected.ext}`;
      const destPath = path.resolve(IMAGE_DIR, fileId);
      if (!destPath.startsWith(IMAGE_DIR + path.sep)) {
        return res.status(400).json({ error: 'Invalid file path' });
      }
      await fsPromises.writeFile(destPath, buf);
      return res.json({ fileId, url: `/api/image-file/${fileId}`, mime: detected.mime, size: buf.length });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Image upload failed';
      return res.status(500).json({ error: message });
    }
  });

  app.get('/api/image-file/:fileId', async (req, res) => {
    const fileId = String(req.params.fileId || '');
    if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp|gif)$/.test(fileId)) {
      return res.status(400).json({ error: 'Invalid image file identifier' });
    }
    const targetPath = path.resolve(IMAGE_DIR, fileId);
    if (!targetPath.startsWith(IMAGE_DIR + path.sep)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    try {
      await fsPromises.access(targetPath);
      const ext = fileId.split('.').pop();
      const mimeMap: Record<string, string> = {
        jpg: 'image/jpeg',
        png: 'image/png',
        webp: 'image/webp',
        gif: 'image/gif',
      };
      res.setHeader('Content-Type', mimeMap[ext || 'jpg'] || 'application/octet-stream');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      return res.sendFile(targetPath);
    } catch {
      return res.status(404).json({ error: 'Image not found' });
    }
  });

  app.post('/api/upload-pdf', requireAdmin, pdfUpload.single('file'), async (req, res) => {
    try {
      const buf = req.file?.buffer;
      if (!buf || buf.length === 0) {
        return res.status(400).json({ error: 'No PDF file provided' });
      }
      if (buf.length > 25 * 1024 * 1024) {
        return res.status(413).json({ error: 'PDF size exceeds 25 MB limit' });
      }
      if (!isPdfBuffer(buf)) {
        return res.status(400).json({ error: 'Invalid PDF signature (%PDF- header missing)' });
      }
      const fileId = `${crypto.randomUUID()}.pdf`;
      const destPath = path.resolve(PDF_DIR, fileId);
      if (!destPath.startsWith(PDF_DIR + path.sep)) {
        return res.status(400).json({ error: 'Invalid file path' });
      }
      await fsPromises.writeFile(destPath, buf);
      const sizeMb = (buf.length / (1024 * 1024)).toFixed(2);
      return res.json({ fileId, url: `/api/pdf-file/${fileId}`, sizeMb });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'PDF upload failed';
      return res.status(500).json({ error: message });
    }
  });

  app.get('/api/pdf-file/:fileId', async (req, res) => {
    const fileId = String(req.params.fileId || '');
    if (!/^[a-zA-Z0-9_-]+\.pdf$/.test(fileId)) {
      return res.status(400).json({ error: 'Invalid PDF file identifier' });
    }
    const targetPath = path.resolve(PDF_DIR, fileId);
    if (!targetPath.startsWith(PDF_DIR + path.sep)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    try {
      await fsPromises.access(targetPath);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.sendFile(targetPath);
    } catch {
      return res.status(404).json({ error: 'PDF not found' });
    }
  });

  // SSRF-safe PDF proxy for external PDF links
  app.get('/api/pdf-proxy', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) return res.status(400).json({ error: 'Missing url parameter' });
    try {
      const resp = await safeFetchExternal(rawUrl);
      if (!resp.ok) {
        return res.status(502).json({ error: `Upstream PDF fetch failed (${resp.status})` });
      }
      const contentLength = Number(resp.headers.get('content-length') || 0);
      if (contentLength > 25 * 1024 * 1024) {
        return res.status(413).json({ error: 'Remote PDF exceeds 25 MB limit' });
      }
      const arrayBuf = await resp.arrayBuffer();
      const buf = Buffer.from(arrayBuf);
      if (buf.length > 25 * 1024 * 1024) {
        return res.status(413).json({ error: 'Remote PDF exceeds 25 MB limit' });
      }
      if (!isPdfBuffer(buf)) {
        return res.status(400).json({ error: 'Remote resource is not a valid PDF' });
      }
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(buf);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Proxy error';
      return res.status(400).json({ error: msg });
    }
  });

  // ============================================================
  // 3. YouTube Video & Playlist Metadata + External Blog Extractor
  // ============================================================
  app.get('/api/youtube-meta', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) return res.status(400).json({ error: 'Missing url parameter' });

    try {
      await assertSafeExternalUrl(rawUrl, ['youtube.com', 'youtu.be']);
      const { videoId, playlistId } = extractYouTubeIds(rawUrl);
      if (!videoId && !playlistId) {
        return res.status(400).json({ error: 'Invalid YouTube video or playlist URL' });
      }

      if (playlistId && !videoId) {
        const plResp = await safeFetchExternal(
          `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`,
          ['youtube.com']
        );
        const html = await plResp.text();
        const items: Array<{ videoId: string; title: string; thumbnailUrl: string; author: string }> = [];
        let playlistTitle = 'YouTube Playlist';
        let channelName = 'YouTube';

        const dataMatch = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
        if (dataMatch) {
          try {
            const ytData = JSON.parse(dataMatch[1]);
            playlistTitle =
              ytData?.metadata?.playlistMetadataRenderer?.title ||
              ytData?.header?.playlistHeaderRenderer?.title?.simpleText ||
              playlistTitle;
            channelName =
              ytData?.header?.playlistHeaderRenderer?.ownerText?.runs?.[0]?.text ||
              ytData?.sidebar?.playlistSidebarRenderer?.items?.[1]?.playlistSidebarSecondaryInfoRenderer?.videoOwner?.videoOwnerRenderer?.title?.runs?.[0]?.text ||
              channelName;

            const contents =
              ytData?.contents?.twoColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
                ?.sectionListRenderer?.contents?.[0]?.itemSectionRenderer?.contents?.[0]
                ?.playlistVideoListRenderer?.contents || [];

            for (const entry of contents) {
              const v = entry?.playlistVideoRenderer;
              if (v?.videoId && items.length < 50) {
                items.push({
                  videoId: String(v.videoId),
                  title: String(v.title?.runs?.[0]?.text || v.title?.simpleText || 'Untitled Video'),
                  thumbnailUrl: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
                  author: String(v.shortBylineText?.runs?.[0]?.text || channelName),
                });
              }
            }
          } catch {
            // Fallback below
          }
        }

        const firstThumb = items[0]?.thumbnailUrl || '';
        return res.json({
          title: playlistTitle,
          channelName,
          thumbnailUrl: firstThumb,
          youtubeId: items[0]?.videoId || '',
          playlistId,
          isPlaylist: true,
          playlistItems: items,
        });
      }

      const targetVideoUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
      const oembedResp = await safeFetchExternal(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(targetVideoUrl)}&format=json`,
        ['youtube.com']
      );
      if (!oembedResp.ok) {
        return res.json({
          title: 'YouTube Video',
          channelName: 'YouTube',
          thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          youtubeId: videoId,
          playlistId,
          isPlaylist: false,
          playlistItems: [],
        });
      }
      const meta = (await oembedResp.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
      return res.json({
        title: meta.title || 'YouTube Video',
        channelName: meta.author_name || 'YouTube',
        thumbnailUrl: meta.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        youtubeId: videoId,
        playlistId,
        isPlaylist: Boolean(playlistId),
        playlistItems: [],
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to extract YouTube metadata';
      return res.status(400).json({ error: msg });
    }
  });

  app.get('/api/blog-meta', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) return res.status(400).json({ error: 'Missing url parameter' });
    try {
      const resp = await safeFetchExternal(rawUrl);
      if (!resp.ok) {
        return res.status(502).json({ error: `Failed to fetch blog (${resp.status})` });
      }
      const ctype = (resp.headers.get('content-type') || '').toLowerCase();
      if (!ctype.includes('text/html') && !ctype.includes('application/xhtml')) {
        return res.status(400).json({ error: 'URL does not return an HTML article' });
      }
      const html = (await resp.text()).slice(0, 1_500_000);

      const metaTag = (prop: string): string => {
        const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i');
        const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i');
        const m = html.match(re1) || html.match(re2);
        return m ? decodeHtmlEntities(m[1]).trim() : '';
      };

      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const title = metaTag('og:title') || metaTag('twitter:title') || (titleMatch ? decodeHtmlEntities(titleMatch[1]).trim() : 'ব্লগ লেখা');
      const siteName = metaTag('og:site_name') || new URL(rawUrl).hostname;
      const author = metaTag('author') || metaTag('article:author') || siteName;
      const excerpt = metaTag('og:description') || metaTag('description') || '';
      const coverUrl = metaTag('og:image') || metaTag('twitter:image') || '';

      const articleMatch = html.match(/<article[\s\S]*?>([\s\S]*?)<\/article>/i) || html.match(/<main[\s\S]*?>([\s\S]*?)<\/main>/i);
      const bodySlice = articleMatch ? articleMatch[1] : html;
      const pMatches = [...bodySlice.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
        .map((m) => stripHtmlTags(m[1]))
        .filter((t) => t.length > 25);
      const content = pMatches.join('\n\n').slice(0, 80000) || excerpt;

      return res.json({
        title: title.slice(0, 240),
        siteName: siteName.slice(0, 120),
        author: author.slice(0, 120),
        excerpt: excerpt.slice(0, 1000),
        coverUrl: coverUrl.startsWith('http') ? coverUrl.slice(0, 2048) : '',
        content,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Blog extraction failed';
      return res.status(400).json({ error: msg });
    }
  });

  // ============================================================
  // 4. AI Cover Analysis (Server-side @google/genai Interactions API)
  // ============================================================
  app.post('/api/generate-cover-analysis', requireAdmin, async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ error: 'GEMINI_API_KEY is not configured in server environment.' });
    }
    const title = String(req.body?.title || '').trim().slice(0, 240);
    const content = String(req.body?.content || '').trim().slice(0, 4000);
    const category = String(req.body?.category || '').trim().slice(0, 64);

    if (!title) {
      return res.status(400).json({ error: 'Title is required for AI cover analysis.' });
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are an editorial Bengali book & literary cover art director. Analyze the title, category, and excerpt, then return tasteful, high-contrast color codes and a symbolic visual motif for an HTML Canvas book cover.',
        input: `Title: ${title}\nCategory: ${category || 'সাহিত্য'}\nExcerpt: ${content || title}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              theme: { type: 'string', description: 'Short literary theme in Bengali (2-5 words)' },
              mood: { type: 'string', description: 'Emotional mood in Bengali (1-3 words)' },
              motif: {
                type: 'string',
                enum: ['moon', 'lamp', 'waves', 'mountain', 'quill', 'lotus', 'geometric'],
                description: 'Visual centerpiece motif for canvas rendering',
              },
              characterSummary: { type: 'string', description: 'Character or atmosphere note in Bengali' },
              primaryColor: { type: 'string', description: 'Hex background start color e.g. #101a36' },
              secondaryColor: { type: 'string', description: 'Hex background end color e.g. #1e3a5f' },
              accentColor: { type: 'string', description: 'Hex gold/accent color e.g. #d4a94f' },
              textColor: { type: 'string', description: 'High-contrast hex text color e.g. #fbf7ee' },
              tagline: { type: 'string', description: 'Short poetic subtitle in Bengali (max 8 words)' },
            },
            required: [
              'theme',
              'mood',
              'motif',
              'characterSummary',
              'primaryColor',
              'secondaryColor',
              'accentColor',
              'textColor',
              'tagline',
            ],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        return res.status(502).json({ error: 'Gemini returned an empty response.' });
      }
      const parsed = JSON.parse(rawJson);
      return res.json(parsed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI cover analysis failed';
      return res.status(500).json({ error: msg });
    }
  });

  // ============================================================
  // 5. Mount Unified MAMAR BOI 3D React App directly at /
  //    Preserve untouched legacy MAMAR BOI app at /classic (full legacy Profile, Writer & 31-tab Admin)
  // ============================================================
  const redirectToUnified = (req: Request, res: Response) => {
    const qIdx = req.originalUrl.indexOf('?');
    const qs = qIdx >= 0 ? req.originalUrl.slice(qIdx) : '';
    res.redirect(301, `/${qs}`);
  };
  app.get(['/dhushor', '/dhushor/*', '/library', '/library/*'], redirectToUnified);

  // Untouched original MAMAR BOI Supabase app for full legacy Account/Writer/Admin parity
  app.get(['/classic', '/classic/'], (_req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
  });

  // Serve public static assets (icons, logo) cleanly in both dev & prod
  app.use(express.static(path.resolve(__dirname, 'public')));

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });

    const serveUnifiedHtml = async (req: Request, res: Response, next: NextFunction) => {
      if (req.path.includes('.') && !req.path.endsWith('.html')) {
        return next();
      }
      if (req.path.startsWith('/api/')) {
        return next();
      }
      try {
        const htmlPath = path.resolve(__dirname, 'app.html');
        const template = await fsPromises.readFile(htmlPath, 'utf-8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        return res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
      } catch (e) {
        return next(e);
      }
    };

    // Intercept / BEFORE vite.middlewares so legacy index.html never hijacks the unified app
    app.get('/', serveUnifiedHtml);
    app.use(vite.middlewares);
    app.get('*', serveUnifiedHtml);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'app.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`MAMAR BOI server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
