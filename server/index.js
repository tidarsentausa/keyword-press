import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { fetchSuggestions } from './lib/suggest.js';
import { getMarketIntel } from './lib/market.js';
import { RateLimiter } from './lib/rate-limit.js';
import { SERVICE_VALUES, LANGUAGE_VALUES } from './lib/locale.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const PORT = Number(process.env.PORT) || 8787;
const HOST = process.env.HOST || '127.0.0.1';
const TRUST_PROXY = /^(1|true|yes)$/i.test(process.env.TRUST_PROXY || '');
const QUIET = /^(1|true|yes)$/i.test(process.env.QUIET || '');
const RATE_LIMIT_SUGGEST = Number(process.env.RATE_LIMIT_SUGGEST) || 1200; // per minute, per IP
const RATE_LIMIT_MARKET = Number(process.env.RATE_LIMIT_MARKET) || 30; // per minute, per IP
const WINDOW_MS = 60 * 1000;
const VERSION = '1.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt', '.xml', '.webmanifest', '.map']);
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

const limiter = new RateLimiter();

function log(level, message) {
  if (QUIET && level === 'info') return;
  const stamp = new Date().toISOString();
  const line = `[${stamp}] [${level}] ${message}`;
  if (level === 'error') console.error(line);
  else console.log(line);
}

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.setHeader('Content-Security-Policy', CSP);
}

function acceptsGzip(req) {
  return /\bgzip\b/i.test(req.headers['accept-encoding'] || '');
}

function sendBody(req, res, status, body, headers = {}) {
  const buffer = Buffer.isBuffer(body) ? body : Buffer.from(String(body), 'utf8');
  const contentType = headers['Content-Type'] || 'text/plain; charset=utf-8';
  const finalHeaders = { ...headers };
  delete finalHeaders['Content-Type'];

  const compressible =
    /^text\/|json|javascript|svg|xml|manifest/i.test(contentType) && buffer.length > 1024;
  let payload = buffer;
  if (compressible && acceptsGzip(req)) {
    payload = zlib.gzipSync(buffer);
    finalHeaders['Content-Encoding'] = 'gzip';
    finalHeaders.Vary = 'Accept-Encoding';
  }

  res.writeHead(status, {
    'Content-Type': contentType,
    'Content-Length': payload.length,
    ...finalHeaders,
  });
  if (req.method === 'HEAD') res.end();
  else res.end(payload);
}

function sendJson(req, res, status, payload, headers = {}) {
  sendBody(req, res, status, JSON.stringify(payload), {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
}

function sendText(req, res, status, text, headers = {}) {
  sendBody(req, res, status, text, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
}

function getClientIp(req) {
  if (TRUST_PROXY) {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function validateCommonParams(url, { requireQ = true } = {}) {
  const q = (url.searchParams.get('q') || '').trim();
  if (requireQ && !q) return { error: "Missing 'q' parameter." };
  if (q.length > 200) return { error: "'q' is too long (max 200 characters)." };
  const lang = url.searchParams.get('lang') || 'en';
  if (!LANGUAGE_VALUES.includes(lang)) return { error: 'Unknown language.' };
  const country = (url.searchParams.get('country') || 'us').toLowerCase();
  if (!/^[a-z]{2}$/.test(country)) return { error: 'Invalid country code.' };
  return { q, lang, country };
}

async function handleApi(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendJson(req, res, 405, { error: 'Method not allowed.' }, { Allow: 'GET, HEAD' });
  }
  const ip = getClientIp(req);

  if (url.pathname === '/api/health') {
    return sendJson(req, res, 200, { ok: true, service: 'keyword-press', version: VERSION, uptime: Math.round(process.uptime()) });
  }

  if (url.pathname === '/api/suggest') {
    const limit = limiter.check(`suggest:${ip}`, RATE_LIMIT_SUGGEST, WINDOW_MS);
    if (!limit.allowed) {
      return sendJson(req, res, 429, { error: 'Too many requests. Please slow down.', suggestions: [] }, { 'Retry-After': String(limit.retryAfter) });
    }
    const params = validateCommonParams(url);
    if (params.error) return sendJson(req, res, 400, { error: params.error, suggestions: [] });
    const service = url.searchParams.get('service') || 'google';
    if (!SERVICE_VALUES.includes(service)) return sendJson(req, res, 400, { error: 'Unknown service.', suggestions: [] });

    try {
      const result = await fetchSuggestions({ q: params.q, service, lang: params.lang, country: params.country });
      return sendJson(req, res, 200, result);
    } catch (error) {
      log('warn', `suggest upstream failure: ${error.message}${error.cause ? ` (${error.cause.message})` : ''}`);
      if (error.code === 'rate_limited') {
        return sendJson(
          req,
          res,
          429,
          {
            error: 'The data source is rate-limiting requests right now. Please wait a moment and try again, or choose another data source.',
            code: 'rate_limited',
            suggestions: [],
          },
          { 'Retry-After': String(error.retryAfterSeconds || 30) }
        );
      }
      return sendJson(req, res, 502, { error: 'Suggestion service is temporarily unavailable.', suggestions: [] });
    }
  }

  if (url.pathname === '/api/market') {
    const limit = limiter.check(`market:${ip}`, RATE_LIMIT_MARKET, WINDOW_MS);
    if (!limit.allowed) {
      return sendJson(req, res, 429, { error: 'Too many requests. Please slow down.' }, { 'Retry-After': String(limit.retryAfter) });
    }
    const params = validateCommonParams(url);
    if (params.error) return sendJson(req, res, 400, { error: params.error });

    try {
      const result = await getMarketIntel({ q: params.q, lang: params.lang, country: params.country });
      return sendJson(req, res, 200, result);
    } catch (error) {
      log('warn', `market upstream failure: ${error.message}${error.cause ? ` (${error.cause.message})` : ''}`);
      return sendJson(req, res, error.statusCode || 502, { error: error.message || 'Unable to fetch external data.' });
    }
  }

  return sendJson(req, res, 404, { error: 'Not found.' });
}

async function serveStatic(req, res, pathname) {
  if (!fs.existsSync(DIST)) {
    return sendText(
      req,
      res,
      503,
      'The frontend has not been built yet.\n\nRun "npm run build" in the project folder, then restart the server (or use "npm run dev" together with "npm run dev:server" while developing).\n'
    );
  }

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return sendText(req, res, 404, 'Not found');
  }
  if (decoded.includes('\0')) return sendText(req, res, 400, 'Bad request');

  if (decoded === '/' || decoded === '') decoded = '/index.html';
  let filePath = path.resolve(DIST, `.${decoded}`);
  if (filePath !== DIST && !filePath.startsWith(DIST + path.sep)) {
    return sendText(req, res, 403, 'Forbidden');
  }

  let stat = null;
  try {
    stat = await fs.promises.stat(filePath);
    if (stat.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
      stat = await fs.promises.stat(filePath);
    }
  } catch {
    stat = null;
  }

  // Single-page app fallback: extension-less paths serve index.html
  if (!stat || !stat.isFile()) {
    if (!path.extname(decoded)) {
      filePath = path.join(DIST, 'index.html');
      try {
        stat = await fs.promises.stat(filePath);
      } catch {
        return sendText(req, res, 404, 'Not found');
      }
    } else {
      return sendText(req, res, 404, 'Not found');
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || 'application/octet-stream';
  const etag = `W/"${stat.size}-${Math.floor(stat.mtimeMs)}"`;
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, { ETag: etag });
    return res.end();
  }

  let content;
  try {
    content = await fs.promises.readFile(filePath);
  } catch {
    return sendText(req, res, 404, 'Not found');
  }

  const relPath = path.relative(DIST, filePath).split(path.sep).join('/');
  const cacheControl = relPath.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
  return sendBody(req, res, 200, content, {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    ETag: etag,
  });
}

const server = http.createServer(async (req, res) => {
  setSecurityHeaders(res);
  const started = Date.now();
  let url;
  try {
    url = new URL(req.url || '/', 'http://localhost');
  } catch {
    return sendJson(req, res, 400, { error: 'Bad request.' });
  }

  res.on('finish', () => {
    log('info', `${req.method} ${url.pathname} -> ${res.statusCode} (${Date.now() - started}ms)`);
  });

  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendText(req, res, 405, 'Method not allowed', { Allow: 'GET, HEAD' });
    }
    return await serveStatic(req, res, url.pathname);
  } catch (error) {
    log('error', error?.stack || String(error));
    if (!res.headersSent) return sendJson(req, res, 500, { error: 'Internal server error.' });
    return res.end();
  }
});

server.listen(PORT, HOST, () => {
  const shownHost = HOST === '0.0.0.0' || HOST === '::' ? 'localhost' : HOST;
  log('info', `Keyword Press listening on http://${shownHost}:${PORT} (bound to ${HOST})`);
});

function shutdown() {
  log('info', 'Shutting down...');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
