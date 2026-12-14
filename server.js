import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import nodemailer from 'nodemailer';
import { Bot } from 'node-telegram-bot-api';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const IS_VERCEL = Boolean(process.env.VERCEL);

const OTP_TTL_MS = 5 * 60 * 1000; // 5 menit
const MAX_OTP_ATTEMPTS = 5; // Maksimal 5 kali salah
const EMAIL_RATE_WINDOW_MS = 10 * 60 * 1000; // 10 menit
const MAX_OTP_PER_WINDOW = 3; // Maksimal 3 permintaan / 10 menit

/** @type {Map<string, { hash: Buffer; salt: string; expiresAt: number; attempts: number }>} */
const otpStore = new Map();

/** @type {Map<string, number[]>} */
const emailRequestHistory = new Map();

function sanitizeText(value, maxLength = 500) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[<>"'`]/g, '')
    .replace(/\b(?:javascript|vbscript|data):/gi, '')
    .trim()
    .slice(0, maxLength);
}

function normalizeEmail(raw) {
  const cleaned = sanitizeText(raw).toLowerCase();
  if (!cleaned || cleaned.length > 254) return null;
  const emailRegex = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
  return emailRegex.test(cleaned) ? cleaned : null;
}

function hashOtp(code, salt) {
  return crypto.scryptSync(code, salt, 32);
}

const EPHEMERAL_OTP_SECRET = crypto.randomBytes(32);

function getOtpSigningKey() {
  const seed =
    process.env.OTP_SECRET?.trim() ||
    process.env.TURNSTILE_SECRET_KEY?.trim() ||
    process.env.TELEGRAM_BOT_TOKEN?.trim() ||
    process.env.VERCEL_DEPLOYMENT_ID?.trim() ||
    process.env.VERCEL_PROJECT_ID?.trim();
  if (seed) {
    return crypto.createHash('sha256').update(seed).digest();
  }
  return EPHEMERAL_OTP_SECRET;
}

function createSignedOtpToken({ email, salt, hashHex, expiresAt }) {
  const payload = Buffer.from(
    JSON.stringify({ e: email, s: salt, h: hashHex, x: expiresAt }),
    'utf8',
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getOtpSigningKey()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedOtpToken(token) {
  if (typeof token !== 'string' || !token.includes('.') || token.length > 1024) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', getOtpSigningKey())
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (
      !parsed ||
      typeof parsed.e !== 'string' ||
      typeof parsed.s !== 'string' ||
      typeof parsed.h !== 'string' ||
      typeof parsed.x !== 'number'
    ) {
      return null;
    }
    return {
      email: parsed.e,
      salt: parsed.s,
      hash: Buffer.from(parsed.h, 'hex'),
      expiresAt: parsed.x,
    };
  } catch {
    return null;
  }
}

function checkEmailRateLimit(email) {
  const now = Date.now();
  const timestamps = (emailRequestHistory.get(email) || []).filter(
    (ts) => now - ts < EMAIL_RATE_WINDOW_MS,
  );
  if (timestamps.length >= MAX_OTP_PER_WINDOW) {
    const oldest = timestamps[0];
    const retryAfterSec = Math.ceil((EMAIL_RATE_WINDOW_MS - (now - oldest)) / 1000);
    return { allowed: false, retryAfterSec };
  }
  timestamps.push(now);
  emailRequestHistory.set(email, timestamps);
  return { allowed: true, retryAfterSec: 0 };
}

// Pembersihan otomatis OTP & riwayat kedaluwarsa tiap 2 menit (hanya untuk server persisten)
if (!IS_VERCEL) {
  setInterval(() => {
    const now = Date.now();
    for (const [email, record] of otpStore.entries()) {
      if (now > record.expiresAt) otpStore.delete(email);
    }
    for (const [email, times] of emailRequestHistory.entries()) {
      const valid = times.filter((ts) => now - ts < EMAIL_RATE_WINDOW_MS);
      if (valid.length === 0) emailRequestHistory.delete(email);
      else emailRequestHistory.set(email, valid);
    }
  }, 2 * 60 * 1000).unref();
}

function buildAllowedOrigins() {
  const origins = new Set([
    `http://localhost:${PORT}`,
    `http://127.0.0.1:${PORT}`,
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);
  for (const envHost of [
    process.env.APP_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
    process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : '',
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : '',
  ]) {
    if (envHost && envHost !== 'MY_APP_URL') {
      origins.add(envHost.replace(/\/$/, ''));
    }
  }
  if (process.env.ALLOWED_ORIGINS) {
    for (const item of process.env.ALLOWED_ORIGINS.split(',')) {
      const trimmed = item.trim().replace(/\/$/, '');
      if (trimmed) origins.add(trimmed);
    }
  }
  return origins;
}

function createTransporter() {
  const user = process.env.EMAIL_USER?.trim();
  const pass = process.env.EMAIL_PASS?.trim();
  if (!user || !pass || user === 'email-anda@gmail.com' || pass === 'app-password-gmail-anda') {
    return null;
  }
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });
}

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

function getTurnstileSecretKey() {
  const key = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!key || key === 'YOUR_TURNSTILE_SECRET_KEY') return null;
  return key;
}

function isPreviewOrLocalHost(req) {
  const host = String(req.hostname || '').toLowerCase();
  return (
    !IS_PROD ||
    IS_VERCEL ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.vercel.app') ||
    host.endsWith('.run.app')
  );
}

/**
 * Verifikasi token Cloudflare Turnstile ke endpoint resmi siteverify.
 * Jika TURNSTILE_SECRET_KEY belum dipasang (deploy zero-config / preview), izinkan mode simulasi
 * secara otomatis selama klien mengirim token verifikasi yang valid.
 */
async function verifyTurnstileToken(token, req) {
  const cleanToken = typeof token === 'string' ? token.trim() : '';
  if (!cleanToken || cleanToken.length > 2048) {
    return {
      ok: false,
      status: 400,
      error: 'Centang verifikasi keamanan terlebih dahulu.',
    };
  }

  const secretKey = getTurnstileSecretKey();
  const isSimToken = cleanToken.startsWith('preview-sim-');

  if (!secretKey) {
    return { ok: true, mode: 'simulation' };
  }

  if (isSimToken) {
    if (isPreviewOrLocalHost(req)) {
      return { ok: true, mode: 'simulation' };
    }
    return {
      ok: false,
      status: 403,
      error: 'Verifikasi keamanan tidak valid. Silakan ulangi verifikasi.',
    };
  }

  try {
    const formData = new URLSearchParams();
    formData.set('secret', secretKey);
    formData.set('response', cleanToken);
    if (req.ip) {
      formData.set('remoteip', req.ip);
    }

    const resp = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formData.toString(),
      signal: AbortSignal.timeout(8000),
    });

    if (!resp.ok) {
      return {
        ok: false,
        status: 502,
        error: 'Gagal menghubungi layanan verifikasi keamanan. Silakan coba lagi.',
      };
    }

    const data = await resp.json();
    if (data && data.success === true) {
      return { ok: true, mode: 'live' };
    }

    return {
      ok: false,
      status: 403,
      error: 'Verifikasi keamanan gagal atau kedaluwarsa. Silakan ulangi verifikasi.',
      errorCodes: Array.isArray(data?.['error-codes']) ? data['error-codes'] : [],
    };
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'Koneksi verifikasi keamanan terputus. Silakan ulangi verifikasi.',
    };
  }
}

function buildOtpEmailHtml(code) {
  return `
    <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; background:#09090B; color:#F4F4F5; padding:32px; border-radius:16px; max-width:480px; margin:0 auto; border:1px solid #27272A;">
      <div style="font-size:22px; font-weight:800; letter-spacing:-0.02em; margin-bottom:16px; color:#FFFFFF;">
        Zona<span style="color:#F97316;">STREAM</span>
      </div>
      <h2 style="font-size:18px; margin:0 0 12px; color:#FFFFFF;">Kode Verifikasi Akun Anda</h2>
      <p style="font-size:14px; line-height:1.6; color:#A1A1AA; margin:0 0 24px;">
        Gunakan kode verifikasi 6 angka berikut untuk menyelesaikan pendaftaran akun ZonaSTREAM Anda. Jangan bagikan kode ini kepada siapa pun.
      </p>
      <div style="background:#141418; border:1px solid #F97316; border-radius:12px; padding:18px; text-align:center; font-size:32px; font-weight:800; letter-spacing:10px; color:#FFFFFF;">
        ${code}
      </div>
      <p style="font-size:12px; color:#71717A; margin-top:20px;">
        Kode ini hanya berlaku selama 5 menit dan dapat digunakan satu kali. Jika Anda tidak meminta kode ini, abaikan email ini.
      </p>
    </div>
  `;
}

export async function createApp({ isServerless = IS_VERCEL, enablePolling = !IS_VERCEL } = {}) {
  const app = express();
  app.set('trust proxy', 1);

  // Keamanan Header dengan Helmet & Content Security Policy ketat
  // Tetap mengizinkan iframe pemutar video (vidsrc.sh, vidlink.pro, 2embed.cc, vidsrc.to, vidsrc.me) & widget Cloudflare Turnstile
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: [
            "'self'",
            "'unsafe-inline'",
            ...(!IS_PROD ? ["'unsafe-eval'"] : []),
            'https://challenges.cloudflare.com',
            'https://apis.google.com',
            'https://www.gstatic.com',
          ],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          mediaSrc: ["'self'", 'blob:', 'data:', 'https:'],
          workerSrc: ["'self'", 'blob:'],
          childSrc: ["'self'", 'blob:'],
          connectSrc: [
            "'self'",
            'blob:',
            'data:',
            'https:',
            'ws:',
            'wss:',
          ],
          frameSrc: [
            "'self'",
            'https://vidsrc.sh',
            'https://*.vidsrc.sh',
            'https://vidsrc.xyz',
            'https://*.vidsrc.xyz',
            'https://vidlink.pro',
            'https://*.vidlink.pro',
            'https://www.2embed.cc',
            'https://*.2embed.cc',
            'https://vidfast.pro',
            'https://*.vidfast.pro',
            'https://player.vidfast.vc',
            'https://*.vidfast.vc',
            'https://www.2embed.skin',
            'https://*.2embed.skin',
            'https://vidsrc.buzz',
            'https://*.vidsrc.buzz',
            'https://vidsrc.pm',
            'https://*.vidsrc.pm',
            'https://vidprime.top',
            'https://*.vidprime.top',
            'https://vidsrc.to',
            'https://*.vidsrc.to',
            'https://vidsrc.me',
            'https://*.vidsrc.me',
            'https://vidsrc.cc',
            'https://*.vidsrc.cc',
            'https://multiembed.mov',
            'https://*.multiembed.mov',
            'https://embed.su',
            'https://*.embed.su',
            'https://www.youtube.com',
            'https://www.youtube-nocookie.com',
            'https://challenges.cloudflare.com',
            'https://*.firebaseapp.com',
            'https://accounts.google.com',
          ],
          frameAncestors: [
            "'self'",
            'https://aistudio.google.com',
            'https://*.google.com',
            'https://*.run.app',
          ],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          upgradeInsecureRequests: null,
        },
      },
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      frameguard: false,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );

  // Izinkan kamera, mikrofon, dan berbagi layar untuk panggilan WebRTC di /chat
  app.use((_req, res, next) => {
    res.setHeader(
      'Permissions-Policy',
      'camera=*, microphone=*, display-capture=*',
    );
    next();
  });

  // Pembatasan CORS hanya untuk domain resmi, *.vercel.app, *.run.app & host preview aktif
  const allowedOrigins = buildAllowedOrigins();
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const clean = origin.replace(/\/$/, '');
        if (
          allowedOrigins.has(clean) ||
          /^https:\/\/[a-z0-9.-]+\.run\.app$/i.test(clean) ||
          /^https:\/\/[a-z0-9.-]+\.vercel\.app$/i.test(clean) ||
          /^http:\/\/localhost:\d+$/i.test(clean) ||
          /^http:\/\/127\.0\.0\.1:\d+$/i.test(clean)
        ) {
          return callback(null, true);
        }
        return callback(new Error('CORS_DENIED'));
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    }),
  );

  // Skip batas 16kb pada endpoint webhook Telegram serta body yang sudah diparse runtime serverless (Vercel)
  const defaultJsonParser = express.json({ limit: '16kb' });
  app.use((req, res, next) => {
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      return next();
    }
    if (req.path === '/api/telegram/webhook') return next();
    return defaultJsonParser(req, res, next);
  });

  // Rate Limiter global pelindung seluruh jalur /api/* (kecuali webhook Telegram yang punya limiter sendiri)
  const apiGlobalLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 180,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path === '/telegram/webhook',
    message: {
      ok: false,
      error: 'Terlalu banyak permintaan. Silakan tunggu sejenak sebelum mencoba lagi.',
    },
  });
  app.use('/api', apiGlobalLimiter);

  // Rate Limiter: Maksimal 3 permintaan kirim OTP per 10 menit per IP
  const otpSendLimiter = rateLimit({
    windowMs: EMAIL_RATE_WINDOW_MS,
    max: MAX_OTP_PER_WINDOW,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      ok: false,
      error: 'Terlalu banyak permintaan kode OTP. Silakan coba lagi dalam 10 menit.',
    },
  });

  // Rate Limiter tambahan pada endpoint verifikasi untuk mencegah brute-force
  const otpVerifyLimiter = rateLimit({
    windowMs: EMAIL_RATE_WINDOW_MS,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      ok: false,
      error: 'Terlalu banyak percobaan verifikasi. Silakan tunggu beberapa menit.',
    },
  });

  // Rate Limiter untuk proxy TMDB API
  const tmdbLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      ok: false,
      error: 'Terlalu banyak permintaan katalog. Silakan coba beberapa detik lagi.',
    },
  });

  const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
  const TMDB_CACHE_TTL_MS = 5 * 60 * 1000;
  const TMDB_MAX_CACHE_ENTRIES = 400;
  /** @type {Map<string, { data: unknown; expiresAt: number }>} */
  const tmdbCache = new Map();

  const TMDB_ALLOWED_PATHS = [
    /^\/trending\/(all|movie|tv|person)\/(day|week)$/,
    /^\/discover\/(movie|tv)$/,
    /^\/movie\/(popular|now_playing|upcoming|top_rated)$/,
    /^\/tv\/(popular|airing_today|on_the_air|top_rated)$/,
    /^\/movie\/\d+(\/(recommendations|similar|credits|videos|images))?$/,
    /^\/tv\/\d+(\/(recommendations|similar|credits|videos|images))?$/,
    /^\/tv\/\d+\/season\/\d+$/,
    /^\/person\/popular$/,
    /^\/person\/\d+(\/(combined_credits|images))?$/,
    /^\/search\/(multi|movie|tv|person)$/,
    /^\/genre\/(movie|tv)\/list$/,
  ];

  const TMDB_ALLOWED_QUERY_KEYS = new Set([
    'page',
    'language',
    'query',
    'with_genres',
    'without_genres',
    'with_origin_country',
    'sort_by',
    'primary_release_year',
    'first_air_date_year',
    'primary_release_date.lte',
    'first_air_date.lte',
    'vote_average.gte',
    'vote_count.gte',
    'with_status',
    'include_adult',
    'append_to_response',
  ]);

  function getTmdbApiKey() {
    const key = process.env.TMDB_API_KEY?.trim();
    if (!key || key === 'YOUR_TMDB_API_KEY') return null;
    return key;
  }

  async function fetchTmdbUpstream(endpointPath, paramsObj, apiKey) {
    const url = new URL(`${TMDB_BASE_URL}${endpointPath}`);
    url.searchParams.set('api_key', apiKey);
    for (const [k, v] of Object.entries(paramsObj)) {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        url.searchParams.set(k, String(v));
      }
    }
    const resp = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(9000),
    });
    if (!resp.ok) {
      throw new Error(`TMDB_HTTP_${resp.status}`);
    }
    return resp.json();
  }

  function hasNoLatinChars(str) {
    const clean = String(str || '').trim();
    if (!clean) return true;
    return !/[A-Za-z]/.test(clean);
  }

  function needsEnglishFallback(data) {
    if (!data || typeof data !== 'object') return false;
    if (Array.isArray(data.results)) {
      return data.results.some(
        (item) =>
          item &&
          typeof item === 'object' &&
          item.media_type !== 'person' &&
          (!String(item.overview || '').trim() ||
            hasNoLatinChars(item.title || item.name || '')),
      );
    }
    if ('overview' in data && !String(data.overview || '').trim()) return true;
    if (('title' in data || 'name' in data) && hasNoLatinChars(data.title || data.name || '')) {
      return true;
    }
    if ('biography' in data && !String(data.biography || '').trim()) return true;
    if (Array.isArray(data.episodes) && data.episodes.some((ep) => !String(ep?.overview || '').trim())) {
      return true;
    }
    if (Array.isArray(data.seasons) && data.seasons.some((s) => !String(s?.overview || '').trim())) {
      return true;
    }
    return false;
  }

  function mergeEnglishFallback(idData, enData) {
    if (!idData || !enData || typeof idData !== 'object' || typeof enData !== 'object') {
      return idData;
    }
    if (Array.isArray(idData.results) && Array.isArray(enData.results)) {
      const enById = new Map(enData.results.map((item) => [item.id, item]));
      return {
        ...idData,
        results: idData.results.map((item) => {
          const enItem = enById.get(item.id);
          if (!enItem) return item;
          return {
            ...item,
            title:
              item.title && hasNoLatinChars(item.title) && enItem.title
                ? enItem.title
                : item.title,
            name:
              item.name && hasNoLatinChars(item.name) && enItem.name
                ? enItem.name
                : item.name,
            overview: String(item.overview || '').trim() ? item.overview : enItem.overview || '',
          };
        }),
      };
    }

    const merged = { ...idData };
    if (merged.title && hasNoLatinChars(merged.title) && enData.title) {
      merged.title = enData.title;
    }
    if (merged.name && hasNoLatinChars(merged.name) && enData.name) {
      merged.name = enData.name;
    }
    if (!String(merged.overview || '').trim() && enData.overview) {
      merged.overview = enData.overview;
    }
    if (!String(merged.tagline || '').trim() && enData.tagline) {
      merged.tagline = enData.tagline;
    }
    if (!String(merged.biography || '').trim() && enData.biography) {
      merged.biography = enData.biography;
    }
    if (Array.isArray(merged.episodes) && Array.isArray(enData.episodes)) {
      const enEpMap = new Map(enData.episodes.map((ep) => [ep.episode_number, ep]));
      merged.episodes = merged.episodes.map((ep) => {
        const enEp = enEpMap.get(ep.episode_number);
        if (!enEp) return ep;
        return {
          ...ep,
          name:
            !String(ep.name || '').trim() || hasNoLatinChars(ep.name)
              ? enEp.name || ep.name
              : ep.name,
          overview: String(ep.overview || '').trim() ? ep.overview : enEp.overview || '',
        };
      });
    }
    if (Array.isArray(merged.seasons) && Array.isArray(enData.seasons)) {
      const enSeasonMap = new Map(enData.seasons.map((s) => [s.season_number, s]));
      merged.seasons = merged.seasons.map((s) => {
        const enSeason = enSeasonMap.get(s.season_number);
        if (!enSeason) return s;
        return {
          ...s,
          overview: String(s.overview || '').trim() ? s.overview : enSeason.overview || '',
        };
      });
    }
    if ((!merged.videos?.results || merged.videos.results.length === 0) && enData.videos?.results?.length) {
      merged.videos = enData.videos;
    }
    return merged;
  }

  /* ─── Live Monitoring Pengunjung & Kontrol Situs Admin ──────────────────── */
  const serverStartedAt = Date.now();
  const VISITOR_TTL_MS = 45 * 1000;
  const MAX_ACTIVE_VISITORS = 5000;

  const ALLOWED_DEFAULT_SERVERS = new Set([
    'artplayer',
    'server1',
    'server2',
    'server3',
    'server4',
  ]);
  const SERVER_LABELS = {
    artplayer: 'ArtPlayer HD',
    server1: 'Server 1 (VidSrc)',
    server2: 'Server 2 (VidLink)',
    server3: 'Server 3 (2Embed)',
    server4: 'Server 4 (VidFast)',
  };

  const siteControl = {
    /** @type {'online' | 'busy'} */
    csStatus: 'online',
    announcement: '',
    maintenanceMode: false,
    /** @type {'artplayer' | 'server1' | 'server2' | 'server3' | 'server4'} */
    defaultServer: 'artplayer',
    liveChatEnabled: true,
    registrationOpen: true,
    autoFallbackServer: true,
  };

  /** @type {Map<string, { mode: 'announcement' | 'reply'; sessionId?: string; expiresAt: number }>} */
  const adminPromptState = new Map();

  function getPublicSiteControlPayload() {
    return {
      csStatus: siteControl.csStatus,
      announcement: siteControl.announcement,
      maintenanceMode: siteControl.maintenanceMode,
      defaultServer: siteControl.defaultServer,
      liveChatEnabled: siteControl.liveChatEnabled,
      registrationOpen: siteControl.registrationOpen,
      autoFallbackServer: siteControl.autoFallbackServer,
    };
  }

  function setAdminPrompt(chatId, state) {
    if (chatId == null) return;
    adminPromptState.set(String(chatId), {
      ...state,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });
  }

  function clearAdminPrompt(chatId) {
    if (chatId == null) return;
    adminPromptState.delete(String(chatId));
  }

  function getActiveAdminPrompt(chatId) {
    if (chatId == null) return null;
    const key = String(chatId);
    const entry = adminPromptState.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      adminPromptState.delete(key);
      return null;
    }
    return entry;
  }

  /**
   * @type {Map<string, {
   *   sessionId: string;
   *   csSessionId: string;
   *   pagePath: string;
   *   pageTitle: string;
   *   userType: 'Member' | 'Tamu';
   *   userLabel: string;
   *   device: 'HP' | 'Tablet' | 'Desktop';
   *   os: string;
   *   deviceModel: string;
   *   browser: string;
   *   screen: string;
   *   timezone: string;
   *   lastSeen: number;
   *   ip: string;
   *   geo: { city: string; region: string; country: string; isp: string } | null;
   * }>}
   */
  const activeVisitors = new Map();

  /** @type {Set<string>} */
  const blockedSessions = new Set();
  /** @type {Set<string>} */
  const blockedIps = new Set();

  /* ─── GeoIP Lookup Aman (ip-api.com + cadangan ipapi.co) ────────────────── */
  const GEOIP_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
  const GEOIP_MAX_CACHE = 1000;
  /** @type {Map<string, { data: { city: string; region: string; country: string; isp: string }; expiresAt: number }>} */
  const geoIpCache = new Map();
  /** @type {Map<string, Promise<{ city: string; region: string; country: string; isp: string }>>} */
  const geoIpInFlight = new Map();

  function isPublicIp(ip) {
    if (!ip || typeof ip !== 'string') return false;
    const ipVer = net.isIP(ip);
    if (ipVer === 4) {
      const parts = ip.split('.').map(Number);
      if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return false;
      const [a, b] = parts;
      if (a === 0 || a === 10 || a === 127) return false;
      if (a === 169 && b === 254) return false;
      if (a === 172 && b >= 16 && b <= 31) return false;
      if (a === 192 && b === 168) return false;
      if (a === 100 && b >= 64 && b <= 127) return false;
      if (a >= 224) return false;
      return true;
    }
    if (ipVer === 6) {
      const low = ip.toLowerCase();
      if (low === '::1' || low === '::' || low.startsWith('fe80:') || low.startsWith('fc') || low.startsWith('fd')) {
        return false;
      }
      return true;
    }
    return false;
  }

  function formatGeoFull(geo) {
    if (!geo) return 'Tidak diketahui';
    const locParts = [geo.city, geo.region, geo.country].filter(Boolean);
    const loc = locParts.length > 0 ? locParts.join(', ') : 'Tidak diketahui';
    return geo.isp ? `${loc} (${geo.isp})` : loc;
  }

  function formatGeoShort(geo) {
    if (!geo) return 'Wilayah tidak diketahui';
    const locParts = [geo.city, geo.country].filter(Boolean);
    return locParts.length > 0 ? locParts.join(', ') : 'Wilayah tidak diketahui';
  }

  async function fetchJsonWithTimeout(url, timeoutMs = 3500) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        redirect: 'error',
        headers: { Accept: 'application/json', 'User-Agent': 'ZonaSTREAM/1.0' },
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function lookupGeoIp(ip) {
    const fallbackLocal = {
      city: 'Lokal',
      region: 'Jaringan Internal',
      country: 'Localhost',
      isp: 'Jaringan Lokal',
    };
    const fallbackUnknown = {
      city: '',
      region: '',
      country: 'Tidak diketahui',
      isp: '',
    };

    if (!ip || !isPublicIp(ip)) return fallbackLocal;

    const cached = geoIpCache.get(ip);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const existingPromise = geoIpInFlight.get(ip);
    if (existingPromise) return existingPromise;

    const promise = (async () => {
      try {
        let result = null;
        const primary = await fetchJsonWithTimeout(
          `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,regionName,city,isp`,
        );
        if (primary && primary.status === 'success') {
          result = {
            city: sanitizeText(primary.city || '', 60),
            region: sanitizeText(primary.regionName || '', 60),
            country: sanitizeText(primary.country || '', 60),
            isp: sanitizeText(primary.isp || '', 80),
          };
        } else {
          const secondary = await fetchJsonWithTimeout(
            `https://ipapi.co/${encodeURIComponent(ip)}/json/`,
          );
          if (secondary && !secondary.error) {
            result = {
              city: sanitizeText(secondary.city || '', 60),
              region: sanitizeText(secondary.region || '', 60),
              country: sanitizeText(secondary.country_name || secondary.country || '', 60),
              isp: sanitizeText(secondary.org || secondary.asn || '', 80),
            };
          }
        }

        const finalGeo = result || fallbackUnknown;
        if (geoIpCache.size >= GEOIP_MAX_CACHE) {
          const firstKey = geoIpCache.keys().next().value;
          if (firstKey) geoIpCache.delete(firstKey);
        }
        geoIpCache.set(ip, { data: finalGeo, expiresAt: Date.now() + GEOIP_CACHE_TTL_MS });
        return finalGeo;
      } finally {
        geoIpInFlight.delete(ip);
      }
    })();

    geoIpInFlight.set(ip, promise);
    return promise;
  }

  function getTodayDateKey() {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function formatWibClock(ts = Date.now()) {
    try {
      return new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date(ts));
    } catch {
      return new Date(ts).toISOString().slice(11, 19);
    }
  }

  let dailyAnalytics = {
    dateKey: getTodayDateKey(),
    totalPings: 0,
    uniqueSessions: new Set(),
    peakOnline: 0,
    titleViews: new Map(),
    deviceSessions: { HP: new Set(), Tablet: new Set(), Desktop: new Set() },
    ticketsToday: 0,
    blockedHits: 0,
  };

  function ensureDailyAnalyticsFresh() {
    const today = getTodayDateKey();
    if (dailyAnalytics.dateKey !== today) {
      dailyAnalytics = {
        dateKey: today,
        totalPings: 0,
        uniqueSessions: new Set(),
        peakOnline: 0,
        titleViews: new Map(),
        deviceSessions: { HP: new Set(), Tablet: new Set(), Desktop: new Set() },
        ticketsToday: 0,
        blockedHits: 0,
      };
    }
  }

  function pruneInactiveVisitors() {
    const now = Date.now();
    for (const [sid, visitor] of activeVisitors.entries()) {
      if (now - visitor.lastSeen > VISITOR_TTL_MS) {
        activeVisitors.delete(sid);
      }
    }
  }

  function getClientIp(req) {
    const xff = req.headers?.['x-forwarded-for'];
    let candidate = '';
    if (typeof xff === 'string' && xff.trim()) {
      candidate = xff.split(',')[0].trim();
    } else if (Array.isArray(xff) && xff.length > 0) {
      candidate = String(xff[0] || '').split(',')[0].trim();
    } else if (typeof req.ip === 'string' && req.ip) {
      candidate = req.ip.trim();
    } else if (typeof req.socket?.remoteAddress === 'string') {
      candidate = req.socket.remoteAddress.trim();
    }
    const stripped = candidate.replace(/^::ffff:/i, '').slice(0, 64);
    return net.isIP(stripped) ? stripped : '';
  }

  function parseDeviceFromUa(uaRaw) {
    const ua = typeof uaRaw === 'string' ? uaRaw : '';
    const isTablet = /iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua));
    const isPhone = !isTablet && /Android|iPhone|iPod|Mobile|Opera Mini|IEMobile/i.test(ua);
    const device = isTablet ? 'Tablet' : isPhone ? 'HP' : 'Desktop';

    let os = 'Tidak diketahui';
    const androidMatch = ua.match(/Android\s+([0-9._]+)/i);
    const iosMatch = ua.match(/(?:iPhone OS|CPU OS|CPU iPhone OS)\s+([0-9_]+)/i);
    if (androidMatch) os = `Android ${androidMatch[1].replace(/_/g, '.')}`;
    else if (iosMatch) os = `iOS ${iosMatch[1].replace(/_/g, '.')}`;
    else if (/Windows NT 10\.0/i.test(ua)) os = 'Windows 10/11';
    else if (/Windows/i.test(ua)) os = 'Windows';
    else if (/Mac OS X/i.test(ua)) os = 'macOS';
    else if (/Linux/i.test(ua)) os = 'Linux';

    let browser = 'Browser Web';
    if (/EdgA?\//i.test(ua)) browser = isPhone ? 'Edge Mobile' : 'Edge';
    else if (/OPR\/|Opera/i.test(ua)) browser = isPhone ? 'Opera Mobile' : 'Opera';
    else if (/Firefox|FxiOS/i.test(ua)) browser = isPhone ? 'Firefox Mobile' : 'Firefox';
    else if (/Chrome|CriOS/i.test(ua)) browser = isPhone ? 'Chrome Mobile' : 'Chrome';
    else if (/Safari/i.test(ua)) browser = isPhone ? 'Safari Mobile' : 'Safari';

    const deviceModel = /iPhone/i.test(ua)
      ? 'Apple iPhone'
      : /iPad/i.test(ua)
        ? 'Apple iPad'
        : /Android/i.test(ua)
          ? isTablet
            ? 'Tablet Android'
            : 'Ponsel Android'
          : /Macintosh/i.test(ua)
            ? 'Apple Mac'
            : 'PC Desktop';

    return { device, os, deviceModel, browser, screen: 'Tidak diketahui', timezone: 'Asia/Jakarta' };
  }

  function formatDuration(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (days > 0) return `${days}h ${hours}j ${mins}m`;
    if (hours > 0) return `${hours}j ${mins}m ${secs}d`;
    if (mins > 0) return `${mins}m ${secs}d`;
    return `${secs} detik`;
  }

  function getLiveAnalyticsSnapshot() {
    ensureDailyAnalyticsFresh();
    pruneInactiveVisitors();

    const visitors = Array.from(activeVisitors.values());
    let members = 0;
    let guests = 0;
    let mobile = 0;
    let tablet = 0;
    let desktop = 0;
    const liveTitleMap = new Map();

    for (const v of visitors) {
      if (v.userType === 'Member') members += 1;
      else guests += 1;
      if (v.device === 'HP') mobile += 1;
      else if (v.device === 'Tablet') tablet += 1;
      else desktop += 1;

      const label = v.pageTitle || v.pagePath || 'Beranda ZonaSTREAM';
      liveTitleMap.set(label, (liveTitleMap.get(label) || 0) + 1);
    }

    const topLiveTitles = Array.from(liveTitleMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const topDailyTitles = Array.from(dailyAnalytics.titleViews.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return {
      totalOnline: visitors.length,
      members,
      guests,
      mobile,
      tablet,
      desktop,
      visitors,
      topLiveTitles,
      topDailyTitles,
      dailyUnique: dailyAnalytics.uniqueSessions.size,
      dailyPeak: Math.max(dailyAnalytics.peakOnline, visitors.length),
      dailyPings: dailyAnalytics.totalPings,
      dailyHp: dailyAnalytics.deviceSessions.HP.size + dailyAnalytics.deviceSessions.Tablet.size,
      dailyDesktop: dailyAnalytics.deviceSessions.Desktop.size,
      ticketsToday: dailyAnalytics.ticketsToday,
      blockedHits: dailyAnalytics.blockedHits,
      dateKey: dailyAnalytics.dateKey,
    };
  }

  // Bersihkan sesi pengunjung tidak aktif setiap 15 detik (hanya pada server persisten)
  if (!isServerless) {
    setInterval(() => {
      pruneInactiveVisitors();
    }, 15 * 1000).unref();
  }

  /* ─── Live Chat Customer Service <-> Bot Telegram Pusat Kendali Admin ──── */
  const CS_ALLOWED_CATEGORIES = new Set([
    'Video Rusak / Error',
    'Request Film & Anime',
    'Kendala Akun',
    'Pertanyaan Umum',
  ]);
  const CS_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
  const CS_MAX_SESSIONS = 500;
  const CS_MAX_MESSAGES_PER_SESSION = 100;

  /**
   * @type {Map<string, {
   *   id: string;
   *   userLabel: string;
   *   category: string;
   *   pageUrl: string;
   *   ip: string;
   *   status: 'open' | 'checking' | 'resolved';
   *   messages: Array<{ id: string; sender: 'user' | 'admin' | 'system'; senderName?: string; category?: string; text: string; createdAt: string }>;
   *   createdAt: number;
   *   updatedAt: number;
   * }>}
   */
  const csSessions = new Map();
  /** @type {Map<number, { sessionId: string; buttonUrl: string | null }>} */
  const telegramMessageMap = new Map();

  function escapeTelegramHtml(input) {
    return String(input || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeSessionId(raw) {
    const clean = typeof raw === 'string' ? raw.trim().replace(/^#/, '').toUpperCase() : '';
    if (/^ZS-[A-Z0-9]{4,12}$/.test(clean)) return clean;
    return null;
  }

  function sanitizeHttpUrl(raw) {
    if (typeof raw !== 'string') return '';
    const trimmed = raw.trim().slice(0, 500);
    if (!trimmed) return '';
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
      return parsed.toString();
    } catch {
      return '';
    }
  }

  function getTelegramButtonUrl(safePageUrl) {
    const candidates = [safePageUrl, sanitizeHttpUrl(process.env.APP_URL || '')];
    for (const candidate of candidates) {
      if (!candidate) continue;
      try {
        const u = new URL(candidate);
        const host = u.hostname.toLowerCase();
        const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0';
        if (u.protocol === 'https:' && !isLocal) {
          return u.toString();
        }
      } catch {
        // lanjutkan kandidat berikutnya
      }
    }
    return null;
  }

  function getTelegramCredentials() {
    const token = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
    const rawAdmin = process.env.TELEGRAM_ADMIN_ID?.trim() || '';
    if (
      !token ||
      !rawAdmin ||
      token === 'YOUR_TELEGRAM_BOT_TOKEN' ||
      rawAdmin === 'YOUR_TELEGRAM_ADMIN_ID'
    ) {
      return null;
    }
    const adminIds = rawAdmin
      .split(',')
      .map((id) => id.trim())
      .filter((id) => /^-?\d{5,20}$/.test(id));
    if (adminIds.length === 0) return null;
    return { token, adminId: adminIds[0], adminIds };
  }

  function getTelegramWebhookSecret(token) {
    const explicit = process.env.TELEGRAM_WEBHOOK_SECRET?.trim() || '';
    if (explicit && /^[A-Za-z0-9_-]{8,256}$/.test(explicit)) {
      return explicit;
    }
    if (!token) return '';
    return crypto
      .createHmac('sha256', token)
      .update('zonastream-tg-webhook-v1')
      .digest('hex')
      .slice(0, 48);
  }

  function resolvePublicBaseUrl(req) {
    const reqCandidate = (() => {
      if (!req) return '';
      const forwardedHost = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '')
        .split(',')[0]
        .trim();
      const forwardedProto = String(req.headers?.['x-forwarded-proto'] || req.protocol || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
      if (
        forwardedHost &&
        (forwardedProto === 'https' ||
          forwardedHost.endsWith('.vercel.app') ||
          forwardedHost.endsWith('.run.app'))
      ) {
        return `https://${forwardedHost}`;
      }
      return '';
    })();

    const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/^https?:\/\//i, '')}`
      : '';
    const vercelPreview = process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL.replace(/^https?:\/\//i, '')}`
      : '';

    const candidates = isServerless
      ? [vercelProd, reqCandidate, process.env.APP_URL, vercelPreview]
      : [process.env.APP_URL, reqCandidate, vercelProd, vercelPreview];

    for (const raw of candidates) {
      const clean = sanitizeHttpUrl(raw || '');
      if (!clean) continue;
      try {
        const u = new URL(clean);
        const host = u.hostname.toLowerCase();
        const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0';
        if (u.protocol === 'https:' && !isLocal) {
          return `${u.protocol}//${u.host}`;
        }
      } catch {
        // lanjut kandidat berikutnya
      }
    }
    return null;
  }

  function buildCsInlineKeyboard(sessionId, status, buttonUrl, isBlocked = false) {
    const row1 = [
      {
        text: status === 'checking' ? '⚡ Sedang Dicek ✓' : '⚡ Sedang Dicek',
        callback_data: `cs:check:${sessionId}`,
      },
      {
        text: status === 'resolved' ? '✅ Sudah Selesai' : '✅ Tandai Selesai',
        callback_data: `cs:resolve:${sessionId}`,
      },
    ];
    const row2 = [
      {
        text: '🎬 Video Sudah Diperbaiki',
        callback_data: `cs:fixed:${sessionId}`,
      },
      {
        text: '⏳ Mohon Tunggu',
        callback_data: `cs:wait:${sessionId}`,
      },
    ];
    const row3 = [
      buttonUrl
        ? {
            text: '🔗 Buka Halaman',
            url: buttonUrl,
          }
        : {
            text: '🔗 Buka Halaman',
            callback_data: `cs:page:${sessionId}`,
          },
      {
        text: isBlocked ? '🚫 Spammer Diblokir ✓' : '🚫 Blokir Spammer',
        callback_data: `cs:block:${sessionId}`,
      },
    ];
    return { inline_keyboard: [row1, row2, row3] };
  }

  function buildTelegramReportHtml({
    sessionId,
    userLabel,
    category,
    ip,
    geo,
    deviceSummary,
    message,
  }) {
    const ipDisplay = ip ? `${ip} (${formatGeoShort(geo)})` : 'Tidak terdeteksi';
    return [
      '💎 <b>TIKET BANTUAN — ZONASTREAM</b>',
      '',
      '<blockquote>' +
        `🆔 <b>Tiket:</b> <code>#${escapeTelegramHtml(sessionId)}</code>\n` +
        `👤 <b>Pengguna:</b> ${escapeTelegramHtml(userLabel)}\n` +
        `📂 <b>Topik:</b> ${escapeTelegramHtml(category)}\n` +
        `🌐 <b>IP &amp; Wilayah:</b> ${escapeTelegramHtml(ipDisplay)}\n` +
        `📱 <b>Perangkat:</b> ${escapeTelegramHtml(deviceSummary || 'Tidak diketahui')}` +
        '</blockquote>',
      '',
      `<blockquote>💬 <b>Pesan:</b>\n<i>"${escapeTelegramHtml(message)}"</i></blockquote>`,
      '',
      '↩️ <i>Geser &amp; Balas (Reply) pesan ini untuk mengirim jawaban langsung ke layar pengunjung.</i>',
    ].join('\n');
  }

  function buildMainPanelView() {
    const snap = getLiveAnalyticsSnapshot();
    const activeTickets = Array.from(csSessions.values()).filter((s) => s.status !== 'resolved').length;
    const csBadge = siteControl.csStatus === 'online' ? '🟢 Online' : '🔴 Sibuk';
    const maintBadge = siteControl.maintenanceMode ? '🔒 AKTIF' : '🔓 OFF';
    const srvBadge = SERVER_LABELS[siteControl.defaultServer] || siteControl.defaultServer;
    const chatBadge = siteControl.liveChatEnabled ? '🟢 ON' : '🔴 OFF';
    const regBadge = siteControl.registrationOpen ? '🟢 BUKA' : '🔴 TUTUP';
    const annText = siteControl.announcement
      ? `"${escapeTelegramHtml(siteControl.announcement.slice(0, 80))}${siteControl.announcement.length > 80 ? '…' : ''}"`
      : '<i>Tidak ada pengumuman aktif</i>';

    const text = [
      '🎛️ <b>PUSAT KENDALI ADMIN — ZONASTREAM</b>',
      '',
      '<blockquote>' +
        `👥 <b>Pengunjung Online:</b> <b>${snap.totalOnline}</b> (${snap.members} Member • ${snap.guests} Tamu)\n` +
        `📋 <b>Tiket CS Aktif:</b> <b>${activeTickets}</b> tiket menunggu • 🚫 Blokir: <b>${blockedSessions.size + blockedIps.size}</b>\n` +
        `🎬 <b>Server Default:</b> ${escapeTelegramHtml(srvBadge)} • ⚡ Fallback: ${siteControl.autoFallbackServer ? 'ON' : 'OFF'}\n` +
        `💬 <b>Live Chat Web:</b> ${chatBadge} (${csBadge}) • 📝 <b>Daftar Akun:</b> ${regBadge}\n` +
        `🛠️ <b>Mode Maintenance:</b> ${maintBadge}\n` +
        `📢 <b>Pengumuman:</b> ${annText}` +
        '</blockquote>',
      '',
      `🕒 <i>Diperbarui: ${formatWibClock()} WIB</i>`,
      '<i>Semua kontrol tersedia penuh lewat tombol di bawah.</i>',
    ].join('\n');

    const reply_markup = {
      inline_keyboard: [
        [
          { text: '📊 Live Monitoring', callback_data: 'adm:mon:overview' },
          { text: '🔍 User & IP', callback_data: 'adm:users:list:0' },
        ],
        [
          { text: '📋 Tiket CS Aktif', callback_data: 'adm:tickets' },
          { text: '⚙️ Kontrol Fitur & Server', callback_data: 'adm:ctrl:menu' },
        ],
        [
          { text: '📢 Pengumuman Web', callback_data: 'adm:ann:menu' },
          { text: `🚫 Daftar Blokir (${blockedSessions.size + blockedIps.size})`, callback_data: 'adm:blocked:list:0' },
        ],
        [
          {
            text: siteControl.csStatus === 'online' ? '🟢 CS: Online ✓' : '🟢 CS: Online',
            callback_data: 'adm:cs:online',
          },
          {
            text: siteControl.csStatus === 'busy' ? '🔴 CS: Sibuk ✓' : '🔴 CS: Sibuk',
            callback_data: 'adm:cs:busy',
          },
        ],
        [
          {
            text: siteControl.maintenanceMode ? '🔒 Maintenance: ON' : '🔒 Maintenance: OFF',
            callback_data: 'adm:maint:toggle',
          },
          { text: '🔄 Refresh Panel', callback_data: 'adm:panel' },
        ],
      ],
    };

    return { text, reply_markup };
  }

  function buildSiteControlsView() {
    const srvLabel = SERVER_LABELS[siteControl.defaultServer] || siteControl.defaultServer;
    const text = [
      '⚙️ <b>KONTROL FITUR &amp; SERVER — ZONASTREAM</b>',
      '',
      '<blockquote>' +
        `🎬 <b>Server Pemutar Default:</b> ${escapeTelegramHtml(srvLabel)}\n` +
        `⚡ <b>Auto-Fallback Server:</b> ${siteControl.autoFallbackServer ? '🟢 AKTIF' : '🔴 NONAKTIF'}\n` +
        `💬 <b>Widget Live Chat Web:</b> ${siteControl.liveChatEnabled ? '🟢 TAMPIL' : '🔴 DISEMBUNYIKAN'}\n` +
        `📝 <b>Pendaftaran Akun Baru:</b> ${siteControl.registrationOpen ? '🟢 DIBUKA' : '🔴 DITUTUP'}\n` +
        `🗂️ <b>Entri Cache TMDB:</b> ${tmdbCache.size} entri` +
        '</blockquote>',
      '',
      `🕒 <i>Sinkron otomatis ke seluruh perangkat: ${formatWibClock()} WIB</i>`,
    ].join('\n');

    const srvBtn = (id, shortLabel) => ({
      text: siteControl.defaultServer === id ? `${shortLabel} ✓` : shortLabel,
      callback_data: `adm:ctrl:srv:${id}`,
    });

    return {
      text,
      reply_markup: {
        inline_keyboard: [
          [srvBtn('artplayer', '🎬 ArtPlayer HD'), srvBtn('server1', 'S1 VidSrc')],
          [srvBtn('server2', 'S2 VidLink'), srvBtn('server3', 'S3 2Embed'), srvBtn('server4', 'S4 VidFast')],
          [
            {
              text: siteControl.liveChatEnabled ? '💬 Live Chat: ON ✓' : '💬 Live Chat: OFF',
              callback_data: 'adm:ctrl:chat',
            },
            {
              text: siteControl.registrationOpen ? '📝 Daftar Akun: BUKA' : '📝 Daftar Akun: TUTUP',
              callback_data: 'adm:ctrl:reg',
            },
          ],
          [
            {
              text: siteControl.autoFallbackServer ? '⚡ Auto-Fallback: ON ✓' : '⚡ Auto-Fallback: OFF',
              callback_data: 'adm:ctrl:fb',
            },
            { text: '🧹 Bersihkan Cache TMDB', callback_data: 'adm:ctrl:cleartmdb' },
          ],
          [
            { text: '🔗 Sinkron Webhook', callback_data: 'adm:ctrl:sync' },
            { text: '🔄 Refresh', callback_data: 'adm:ctrl:menu' },
          ],
          [{ text: '🔙 Menu Utama', callback_data: 'adm:panel' }],
        ],
      },
    };
  }

  function buildBlockedListView(page = 0) {
    const entries = [
      ...Array.from(blockedSessions).map((sid) => ({ kind: 's', value: sid, label: `🎫 Sesi #${sid}` })),
      ...Array.from(blockedIps).map((ip) => ({ kind: 'i', value: ip, label: `🌐 IP ${ip}` })),
    ];
    const pageSize = 6;
    const totalPages = Math.max(1, Math.ceil(entries.length / pageSize));
    const safePage = Math.max(0, Math.min(page, totalPages - 1));
    const slice = entries.slice(safePage * pageSize, (safePage + 1) * pageSize);

    const lines = [
      '🚫 <b>DAFTAR SESI &amp; IP DIBLOKIR — ZONASTREAM</b>',
      '',
    ];

    const keyboard = [];
    if (entries.length === 0) {
      lines.push('<blockquote>✅ <i>Tidak ada sesi atau IP yang sedang diblokir saat ini.</i></blockquote>');
    } else {
      lines.push(
        `<blockquote>Total diblokir: <b>${blockedSessions.size}</b> sesi • <b>${blockedIps.size}</b> IP\n<i>Ketuk tombol di bawah untuk langsung membuka blokir (Unblock).</i></blockquote>`,
      );
      slice.forEach((item) => {
        keyboard.push([
          {
            text: `🔓 Buka Blokir ${item.label.slice(0, 26)}`,
            callback_data: `adm:unblk:${item.kind}:${item.value}`,
          },
        ]);
      });
      if (totalPages > 1) {
        const nav = [];
        if (safePage > 0) nav.push({ text: '⬅️ Sebelumnya', callback_data: `adm:blocked:list:${safePage - 1}` });
        if (safePage < totalPages - 1) nav.push({ text: 'Berikutnya ➡️', callback_data: `adm:blocked:list:${safePage + 1}` });
        if (nav.length > 0) keyboard.push(nav);
      }
      keyboard.push([{ text: '🧹 Buka Semua Blokir', callback_data: 'adm:blocked:clear' }]);
    }

    lines.push('');
    lines.push(`🕒 <i>Diperbarui: ${formatWibClock()} WIB</i>`);

    keyboard.push([
      { text: '🔄 Refresh', callback_data: `adm:blocked:list:${safePage}` },
      { text: '🔙 Menu Utama', callback_data: 'adm:panel' },
    ]);

    return { text: lines.join('\n'), reply_markup: { inline_keyboard: keyboard } };
  }

  function buildAnnouncementMenuView() {
    const currentAnn = siteControl.announcement
      ? `<i>"${escapeTelegramHtml(siteControl.announcement)}"</i>`
      : '<i>Belum ada pengumuman aktif saat ini.</i>';

    return {
      text: [
        '📢 <b>KELOLA PENGUMUMAN WEB — ZONASTREAM</b>',
        '',
        `<blockquote>📌 <b>Status Aktif:</b>\n${currentAnn}</blockquote>`,
        '',
        '<i>Pilih tombol preset instan di bawah atau tulis pengumuman kustom.</i>',
      ].join('\n'),
      reply_markup: {
        inline_keyboard: [
          [
            { text: '✍️ Tulis Kustom', callback_data: 'adm:ann:prompt' },
            { text: '🧹 Hapus Pengumuman', callback_data: 'adm:ann:clear' },
          ],
          [
            { text: '⚡ Preset: Update Server', callback_data: 'adm:ann:preset:update' },
            { text: '🎬 Preset: Rilis Baru', callback_data: 'adm:ann:preset:new' },
          ],
          [
            { text: '🛠️ Preset: Perbaikan', callback_data: 'adm:ann:preset:maint' },
            { text: '🔙 Menu Utama', callback_data: 'adm:panel' },
          ],
        ],
      },
    };
  }

  function buildMonitorKeyboard(currentTab) {
    return {
      inline_keyboard: [
        [
          { text: '🔍 Cek Detail User & IP', callback_data: 'adm:users:list:0' },
          {
            text: currentTab === 'titles' ? '🎬 Top Tayangan Live ✓' : '🎬 Top Tayangan Live',
            callback_data: 'adm:mon:titles',
          },
        ],
        [
          {
            text: currentTab === 'devices' ? '📱 Perangkat (HP/PC) ✓' : '📱 Perangkat (HP/PC)',
            callback_data: 'adm:mon:devices',
          },
          {
            text: currentTab === 'daily' ? '📈 Rekap Hari Ini ✓' : '📈 Rekap Hari Ini',
            callback_data: 'adm:mon:daily',
          },
        ],
        [
          { text: '🔄 Perbarui Data', callback_data: `adm:mon:${currentTab}` },
          { text: '🔙 Menu Utama', callback_data: 'adm:panel' },
        ],
      ],
    };
  }

  function buildMonitorView(subtab = 'overview') {
    const snap = getLiveAnalyticsSnapshot();
    const lines = [
      '📊 <b>LIVE MONITORING — ZONASTREAM</b>',
      '',
      '<blockquote>' +
        `🟢 <b>Online Sekarang:</b> <b>${snap.totalOnline}</b> pengunjung\n` +
        `👤 <b>Komposisi:</b> ${snap.members} Member • ${snap.guests} Tamu\n` +
        `📈 <b>Kunjungan Hari Ini:</b> ${snap.dailyUnique} unik (Puncak: ${snap.dailyPeak})` +
        '</blockquote>',
      '',
    ];

    const detailLines = [];
    if (subtab === 'titles') {
      detailLines.push('🎬 <b>TOP 5 TAYANGAN &amp; HALAMAN LIVE</b>');
      if (snap.topLiveTitles.length === 0) {
        detailLines.push('<i>Belum ada tayangan yang sedang ditonton saat ini.</i>');
      } else {
        snap.topLiveTitles.forEach(([title, count], idx) => {
          detailLines.push(`${idx + 1}. <b>${escapeTelegramHtml(title.slice(0, 48))}</b> — ${count} penonton`);
        });
      }
      if (snap.topDailyTitles.length > 0) {
        detailLines.push('');
        detailLines.push('🔥 <b>TERPOPULER HARI INI</b>');
        snap.topDailyTitles.forEach(([title, hits], idx) => {
          detailLines.push(`${idx + 1}. ${escapeTelegramHtml(title.slice(0, 48))} (${hits}x aktivitas)`);
        });
      }
    } else if (subtab === 'devices') {
      const total = snap.totalOnline || 1;
      const mobileAll = snap.mobile + snap.tablet;
      const hpPct = snap.totalOnline ? Math.round((mobileAll / total) * 100) : 0;
      const pcPct = snap.totalOnline ? 100 - hpPct : 0;
      const dailyTotal = snap.dailyHp + snap.dailyDesktop || 1;
      const dailyHpPct = snap.dailyHp + snap.dailyDesktop ? Math.round((snap.dailyHp / dailyTotal) * 100) : 0;
      const dailyPcPct = snap.dailyHp + snap.dailyDesktop ? 100 - dailyHpPct : 0;

      detailLines.push('📱 <b>DISTRIBUSI PERANGKAT LIVE</b>');
      detailLines.push(`• 📱 <b>HP / Tablet:</b> ${mobileAll} (${hpPct}%)`);
      detailLines.push(`• 💻 <b>Desktop / PC:</b> ${snap.desktop} (${pcPct}%)`);
      detailLines.push('');
      detailLines.push('📅 <b>PERANGKAT UNIK HARI INI</b>');
      detailLines.push(`• 📱 HP / Tablet: ${snap.dailyHp} (${dailyHpPct}%)`);
      detailLines.push(`• 💻 Desktop / PC: ${snap.dailyDesktop} (${dailyPcPct}%)`);
    } else if (subtab === 'daily') {
      detailLines.push(`📈 <b>REKAP AKTIVITAS HARI INI (${escapeTelegramHtml(snap.dateKey)})</b>`);
      detailLines.push(`• 👤 Pengunjung Unik: <b>${snap.dailyUnique}</b>`);
      detailLines.push(`• 🚀 Puncak Online Bersamaan: <b>${snap.dailyPeak}</b>`);
      detailLines.push(`• 💓 Total Sinyal Aktivitas: <b>${snap.dailyPings}</b>`);
      detailLines.push(`• 🎫 Tiket CS Masuk Hari Ini: <b>${snap.ticketsToday}</b>`);
      detailLines.push(`• 🚫 Percobaan Spam Diblokir: <b>${snap.blockedHits}</b>`);
    } else {
      detailLines.push('🎬 <b>TOP 5 SEDANG DITONTON LIVE</b>');
      if (snap.topLiveTitles.length === 0) {
        detailLines.push('<i>Belum ada tayangan aktif saat ini.</i>');
      } else {
        snap.topLiveTitles.forEach(([title, count], idx) => {
          detailLines.push(`${idx + 1}. <b>${escapeTelegramHtml(title.slice(0, 46))}</b> (${count} online)`);
        });
      }
    }

    lines.push(`<blockquote>${detailLines.join('\n')}</blockquote>`);
    lines.push('');
    lines.push(`🕒 <i>Live update: ${formatWibClock()} WIB</i>`);

    return {
      text: lines.join('\n'),
      reply_markup: buildMonitorKeyboard(subtab),
    };
  }

  /**
   * Gabungkan daftar pengunjung aktif & tiket CS aktif agar Admin bisa memilih
   * setiap user/tiket lewat tombol Inline Keyboard (maksimal 2 tombol per baris).
   */
  function collectSelectableUsers() {
    pruneInactiveVisitors();
    const list = [];
    const seenTicketIds = new Set();

    for (const v of activeVisitors.values()) {
      const ticketId = v.csSessionId || '';
      if (ticketId) seenTicketIds.add(ticketId);
      const shortDev = v.device === 'Desktop' ? 'PC' : v.device;
      const cleanName =
        v.userType === 'Member' && v.userLabel && v.userLabel !== 'Tamu'
          ? v.userLabel.split('(')[0].trim().slice(0, 14)
          : ticketId
            ? `User #${ticketId.slice(0, 7)}`
            : `User #${v.sessionId.slice(-4)}`;

      list.push({
        key: `v:${v.sessionId}`,
        sessionId: ticketId || v.sessionId,
        visitorSid: v.sessionId,
        csSessionId: ticketId,
        label: `👤 ${cleanName} (${shortDev})`,
        account: v.userLabel || (v.userType === 'Member' ? 'Member' : 'Tamu'),
        ip: v.ip || '',
        geo: v.geo || null,
        device: v.device,
        os: v.os || 'Tidak diketahui',
        deviceModel: v.deviceModel || v.device,
        browser: v.browser || 'Browser Web',
        screen: v.screen || 'Tidak diketahui',
        timezone: v.timezone || 'Asia/Jakarta',
        activity: v.pageTitle || v.pagePath || 'Beranda ZonaSTREAM',
        lastSeen: v.lastSeen,
        isOnline: true,
      });
    }

    for (const s of csSessions.values()) {
      if (seenTicketIds.has(s.id)) continue;
      const shortDev = s.device === 'Desktop' ? 'PC' : s.device || 'Web';
      const cleanName =
        s.userLabel && s.userLabel !== 'Tamu ZonaSTREAM'
          ? s.userLabel.split('(')[0].trim().slice(0, 14)
          : `User #${s.id.slice(0, 7)}`;

      list.push({
        key: `t:${s.id}`,
        sessionId: s.id,
        visitorSid: '',
        csSessionId: s.id,
        label: `🎫 ${cleanName} (${shortDev})`,
        account: s.userLabel || 'Tamu ZonaSTREAM',
        ip: s.ip || '',
        geo: s.geo || null,
        device: s.device || 'Desktop',
        os: s.os || 'Tidak diketahui',
        deviceModel: s.deviceModel || s.device || 'Tidak diketahui',
        browser: s.browser || 'Browser Web',
        screen: s.screen || 'Tidak diketahui',
        timezone: s.timezone || 'Asia/Jakarta',
        activity: s.pageUrl ? `Halaman: ${s.pageUrl}` : `Tiket CS (${s.category})`,
        lastSeen: s.updatedAt,
        isOnline: false,
      });
    }

    list.sort((a, b) => b.lastSeen - a.lastSeen);
    return list;
  }

  function findSelectableUserByKey(key) {
    const all = collectSelectableUsers();
    const direct = all.find((u) => u.key === key);
    if (direct) return direct;
    if (typeof key === 'string' && key.startsWith('t:')) {
      const targetSid = key.slice(2);
      return all.find((u) => u.csSessionId === targetSid || u.sessionId === targetSid) || null;
    }
    return null;
  }

  function buildUsersListView(page = 0) {
    const users = collectSelectableUsers();
    const pageSize = 8;
    const totalPages = Math.max(1, Math.ceil(users.length / pageSize));
    const safePage = Math.max(0, Math.min(page, totalPages - 1));
    const slice = users.slice(safePage * pageSize, (safePage + 1) * pageSize);

    const lines = [
      '🔍 <b>CEK DETAIL USER &amp; IP — ZONASTREAM</b>',
      '',
      '<blockquote>' +
        `🟢 <b>Total Terdeteksi:</b> <b>${users.length}</b> pengguna / tiket\n` +
        '<i>Klik tombol nama/sesi di bawah untuk melihat IP, lokasi, perangkat &amp; aktivitas lengkapnya.</i>' +
        '</blockquote>',
      '',
      `🕒 <i>Diperbarui: ${formatWibClock()} WIB</i>`,
    ];

    const keyboard = [];
    for (let i = 0; i < slice.length; i += 2) {
      const row = [
        { text: slice[i].label.slice(0, 28), callback_data: `adm:u:${slice[i].key}` },
      ];
      if (slice[i + 1]) {
        row.push({
          text: slice[i + 1].label.slice(0, 28),
          callback_data: `adm:u:${slice[i + 1].key}`,
        });
      }
      keyboard.push(row);
    }

    if (totalPages > 1) {
      const navRow = [];
      if (safePage > 0) {
        navRow.push({ text: '⬅️ Sebelumnya', callback_data: `adm:users:list:${safePage - 1}` });
      }
      if (safePage < totalPages - 1) {
        navRow.push({ text: 'Berikutnya ➡️', callback_data: `adm:users:list:${safePage + 1}` });
      }
      if (navRow.length > 0) keyboard.push(navRow);
    }

    keyboard.push([
      { text: '🔄 Muat Ulang Daftar', callback_data: `adm:users:list:${safePage}` },
      { text: '🔙 Menu Utama', callback_data: 'adm:panel' },
    ]);

    return {
      text: lines.join('\n'),
      reply_markup: { inline_keyboard: keyboard },
    };
  }

  async function buildUserDetailView(userKey) {
    const entry = findSelectableUserByKey(userKey);
    if (!entry) {
      return {
        text: [
          '🔍 <b>DETAIL PERANGKAT &amp; LOKASI PENGGUNA</b>',
          '',
          '<blockquote><i>Sesi pengguna ini sudah tidak aktif atau tidak ditemukan.</i></blockquote>',
        ].join('\n'),
        reply_markup: {
          inline_keyboard: [
            [
              { text: '🔙 Daftar User', callback_data: 'adm:users:list:0' },
              { text: '🏠 Menu Utama', callback_data: 'adm:panel' },
            ],
          ],
        },
      };
    }

    let geo = entry.geo;
    if (!geo && entry.ip) {
      geo = await lookupGeoIp(entry.ip);
      if (entry.visitorSid && activeVisitors.has(entry.visitorSid)) {
        activeVisitors.get(entry.visitorSid).geo = geo;
      }
      if (entry.csSessionId && csSessions.has(entry.csSessionId)) {
        csSessions.get(entry.csSessionId).geo = geo;
      }
    }

    const isBlocked =
      (entry.csSessionId && blockedSessions.has(entry.csSessionId)) ||
      (entry.visitorSid && blockedSessions.has(entry.visitorSid)) ||
      (entry.ip && blockedIps.has(entry.ip));

    const regionText = formatGeoFull(geo);
    const deviceOsText = `${entry.os} / ${entry.deviceModel}`;
    const browserScreenText = `${entry.browser} (${entry.screen})`;

    const text = [
      '🔍 <b>DETAIL PERANGKAT &amp; LOKASI PENGGUNA</b>',
      '',
      '<blockquote>' +
        `🆔 <b>Sesi / Tiket:</b> <code>#${escapeTelegramHtml(entry.sessionId)}</code>${isBlocked ? ' 🚫 <b>[DIBLOKIR]</b>' : ''}\n` +
        `👤 <b>Akun:</b> ${escapeTelegramHtml(entry.account)}\n` +
        `🌐 <b>Alamat IP:</b> <code>${escapeTelegramHtml(entry.ip || 'Tidak terdeteksi')}</code>\n` +
        `📍 <b>Estimasi Wilayah:</b> ${escapeTelegramHtml(regionText)}\n` +
        `📱 <b>Perangkat &amp; OS:</b> ${escapeTelegramHtml(deviceOsText)}\n` +
        `🧭 <b>Browser &amp; Layar:</b> ${escapeTelegramHtml(browserScreenText)}\n` +
        `🎬 <b>Aktivitas Saat Ini:</b> ${escapeTelegramHtml(entry.activity)}` +
        '</blockquote>',
      '',
      `🕒 <i>Zona Waktu: ${escapeTelegramHtml(entry.timezone)} • Update: ${formatWibClock()} WIB</i>`,
    ].join('\n');

    const detailKeyboard = [
      [
        { text: '🔄 Refresh Info User', callback_data: `adm:u:${entry.key}` },
        {
          text: isBlocked ? '🔓 Buka Blokir IP/Sesi' : '🚫 Blokir IP / Sesi Ini',
          callback_data: `adm:ublk:${entry.key}`,
        },
      ],
    ];
    if (entry.csSessionId) {
      detailKeyboard.push([
        { text: `📋 Kelola Tiket #${entry.csSessionId}`, callback_data: `adm:t:${entry.csSessionId}` },
      ]);
    }
    detailKeyboard.push([
      { text: '🔙 Daftar User', callback_data: 'adm:users:list:0' },
      { text: '🏠 Menu Utama', callback_data: 'adm:panel' },
    ]);

    return {
      text,
      reply_markup: {
        inline_keyboard: detailKeyboard,
      },
    };
  }

  function buildTicketDetailView(sessionId) {
    const session = csSessions.get(sessionId);
    if (!session) {
      return {
        text: `📋 <b>TIKET #${escapeTelegramHtml(sessionId)}</b>\n\n<blockquote><i>Tiket tidak ditemukan atau sudah kedaluwarsa.</i></blockquote>`,
        reply_markup: {
          inline_keyboard: [
            [
              { text: '🔙 Daftar Tiket', callback_data: 'adm:tickets' },
              { text: '🏠 Menu Utama', callback_data: 'adm:panel' },
            ],
          ],
        },
      };
    }

    const isBlocked =
      blockedSessions.has(sessionId) || (session.ip ? blockedIps.has(session.ip) : false);
    const statusLabel =
      session.status === 'resolved'
        ? '✅ Selesai'
        : session.status === 'checking'
          ? '⚡ Sedang Dicek'
          : '🆕 Baru';
    const recentMsgs = session.messages.slice(-5);
    const msgLines = recentMsgs.map((m) => {
      const who = m.sender === 'admin' ? '🛡️ Admin' : m.sender === 'system' ? '⚙️ Sistem' : '👤 User';
      return `${who}: <i>"${escapeTelegramHtml((m.text || '').slice(0, 110))}"</i>`;
    });

    const text = [
      `📋 <b>KELOLA TIKET #${escapeTelegramHtml(sessionId)}</b>${isBlocked ? ' 🚫 <b>[DIBLOKIR]</b>' : ''}`,
      '',
      '<blockquote>' +
        `👤 <b>Pengguna:</b> ${escapeTelegramHtml(session.userLabel)}\n` +
        `📂 <b>Topik:</b> ${escapeTelegramHtml(session.category)}\n` +
        `📌 <b>Status:</b> ${statusLabel}\n` +
        `🌐 <b>IP:</b> <code>${escapeTelegramHtml(session.ip || 'Tidak diketahui')}</code>` +
        '</blockquote>',
      '',
      `<blockquote>💬 <b>Riwayat Terbaru:</b>\n${msgLines.join('\n') || '<i>Belum ada pesan.</i>'}</blockquote>`,
      '',
      `🕒 <i>Diperbarui: ${formatWibClock()} WIB</i>`,
    ].join('\n');

    return {
      text,
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: session.status === 'checking' ? '⚡ Sedang Dicek ✓' : '⚡ Sedang Dicek',
              callback_data: `adm:ta:check:${sessionId}`,
            },
            {
              text: session.status === 'resolved' ? '✅ Sudah Selesai' : '✅ Tandai Selesai',
              callback_data: `adm:ta:resolve:${sessionId}`,
            },
          ],
          [
            { text: '🎬 Video Diperbaiki', callback_data: `adm:ta:fixed:${sessionId}` },
            { text: '⏳ Mohon Tunggu', callback_data: `adm:ta:wait:${sessionId}` },
          ],
          [
            { text: '💬 Balas Kustom', callback_data: `adm:treply:${sessionId}` },
            {
              text: isBlocked ? '🔓 Buka Blokir' : '🚫 Blokir Spammer',
              callback_data: `adm:ta:block:${sessionId}`,
            },
          ],
          [
            { text: '🔍 Detail User & IP', callback_data: `adm:u:t:${sessionId}` },
            { text: '🔙 Daftar Tiket', callback_data: 'adm:tickets' },
          ],
          [{ text: '🏠 Menu Utama', callback_data: 'adm:panel' }],
        ],
      },
    };
  }

  function buildActiveTicketsView() {
    const allTickets = Array.from(csSessions.values())
      .filter((s) => s.status !== 'resolved')
      .sort((a, b) => b.updatedAt - a.updatedAt);

    const lines = [
      '📋 <b>DAFTAR TIKET CS AKTIF — ZONASTREAM</b>',
      '',
    ];

    const keyboard = [];
    if (allTickets.length === 0) {
      lines.push('<blockquote>✅ <i>Semua tiket bantuan telah ditangani. Tidak ada antrean aktif.</i></blockquote>');
    } else {
      const shown = allTickets.slice(0, 6);
      const cardLines = [];
      shown.forEach((t, idx) => {
        const statusIcon = t.status === 'checking' ? '⚡ Dicek' : '🆕 Baru';
        const lastUserMsg = [...t.messages].reverse().find((m) => m.sender === 'user');
        const snippet = escapeTelegramHtml((lastUserMsg?.text || '-').slice(0, 55));
        cardLines.push(
          `${idx + 1}. <code>#${escapeTelegramHtml(t.id)}</code> [${statusIcon}] — <b>${escapeTelegramHtml(t.userLabel)}</b>`,
        );
        cardLines.push(`   📂 ${escapeTelegramHtml(t.category)} • <i>"${snippet}"</i>`);
      });

      lines.push(`<blockquote>${cardLines.join('\n')}</blockquote>`);

      for (let i = 0; i < shown.length; i += 2) {
        const row = [
          { text: `💬 Kelola #${shown[i].id}`, callback_data: `adm:t:${shown[i].id}` },
        ];
        if (shown[i + 1]) {
          row.push({
            text: `💬 Kelola #${shown[i + 1].id}`,
            callback_data: `adm:t:${shown[i + 1].id}`,
          });
        }
        keyboard.push(row);
      }

      if (allTickets.length > 6) {
        lines.push(`<i>…dan ${allTickets.length - 6} tiket aktif lainnya.</i>`);
      }
      lines.push('');
      lines.push('💡 <i>Klik tiket di atas untuk balas instan lewat tombol penuh.</i>');
    }

    lines.push('');
    lines.push(`🕒 <i>Diperbarui: ${formatWibClock()} WIB</i>`);

    keyboard.push([
      { text: '🔄 Perbarui Tiket', callback_data: 'adm:tickets' },
      { text: '🔙 Menu Utama', callback_data: 'adm:panel' },
    ]);

    return {
      text: lines.join('\n'),
      reply_markup: { inline_keyboard: keyboard },
    };
  }

  function getOrCreateCsSession(sessionId, defaults = {}) {
    let session = csSessions.get(sessionId);
    const now = Date.now();
    if (!session) {
      if (csSessions.size >= CS_MAX_SESSIONS) {
        const oldestKey = csSessions.keys().next().value;
        if (oldestKey) csSessions.delete(oldestKey);
      }
      session = {
        id: sessionId,
        userLabel: defaults.userLabel || 'Tamu ZonaSTREAM',
        category: defaults.category || 'Pertanyaan Umum',
        pageUrl: defaults.pageUrl || '',
        ip: defaults.ip || '',
        geo: defaults.geo || null,
        device: defaults.device || 'Desktop',
        os: defaults.os || 'Tidak diketahui',
        deviceModel: defaults.deviceModel || 'Tidak diketahui',
        browser: defaults.browser || 'Browser Web',
        screen: defaults.screen || 'Tidak diketahui',
        timezone: defaults.timezone || 'Asia/Jakarta',
        status: 'open',
        messages: [],
        createdAt: now,
        updatedAt: now,
      };
      csSessions.set(sessionId, session);
    } else {
      if (defaults.userLabel) session.userLabel = defaults.userLabel;
      if (defaults.category) session.category = defaults.category;
      if (defaults.pageUrl) session.pageUrl = defaults.pageUrl;
      if (defaults.ip) session.ip = defaults.ip;
      if (defaults.geo) session.geo = defaults.geo;
      if (defaults.device) session.device = defaults.device;
      if (defaults.os) session.os = defaults.os;
      if (defaults.deviceModel) session.deviceModel = defaults.deviceModel;
      if (defaults.browser) session.browser = defaults.browser;
      if (defaults.screen) session.screen = defaults.screen;
      if (defaults.timezone) session.timezone = defaults.timezone;
      session.updatedAt = now;
    }
    return session;
  }

  function pushCsMessage(session, entry) {
    session.messages.push(entry);
    if (session.messages.length > CS_MAX_MESSAGES_PER_SESSION) {
      session.messages = session.messages.slice(-CS_MAX_MESSAGES_PER_SESSION);
    }
    session.updatedAt = Date.now();
  }

  // Pembersihan sesi CS kedaluwarsa tiap 15 menit (hanya pada server persisten)
  if (!isServerless) {
    setInterval(() => {
      const now = Date.now();
      for (const [sid, session] of csSessions.entries()) {
        if (now - session.updatedAt > CS_SESSION_TTL_MS) {
          csSessions.delete(sid);
        }
      }
      if (telegramMessageMap.size > 1500) {
        const keys = Array.from(telegramMessageMap.keys()).slice(0, 500);
        for (const k of keys) telegramMessageMap.delete(k);
      }
    }, 15 * 60 * 1000).unref();
  }

  /** @type {Bot | null} */
  let telegramBot = null;
  let telegramAdminId = null;
  /** @type {Set<string>} */
  const telegramAdminIds = new Set();
  let telegramWebhookSecret = '';
  /** @type {Promise<void> | null} */
  let telegramBotInitPromise = null;
  /** @type {Set<number>} */
  const processedTelegramUpdateIds = new Set();

  const telegramBotState = {
    /** @type {'disabled' | 'polling' | 'webhook'} */
    mode: 'disabled',
    pollingActive: false,
    /** @type {string | null} */
    webhookUrl: null,
    webhookRegistered: false,
    webhookLastAttemptAt: 0,
    /** @type {string | null} */
    botUsername: null,
    /** @type {string | null} */
    lastError: null,
  };

  function isAuthorizedTelegramAdmin(chatId, userId) {
    const cid = chatId != null ? String(chatId) : '';
    const uid = userId != null ? String(userId) : '';
    return (cid && telegramAdminIds.has(cid)) || (uid && telegramAdminIds.has(uid));
  }

  async function ensureTelegramBotInitialized() {
    if (!telegramBot) return;
    if (!telegramBotInitPromise) {
      telegramBotInitPromise = telegramBot
        .init()
        .then(() => {
          telegramBotState.botUsername = telegramBot?.botInfo?.username || null;
        })
        .catch((err) => {
          telegramBotInitPromise = null;
          telegramBotState.lastError = String(err?.message || err);
          throw err;
        });
    }
    await telegramBotInitPromise;
  }

  /** @type {Promise<boolean> | null} */
  let webhookSyncInFlight = null;

  async function ensureTelegramWebhookRegistered(req, { force = false } = {}) {
    if (!telegramBot || enablePolling || !telegramWebhookSecret) return false;
    const baseUrl = resolvePublicBaseUrl(req);
    if (!baseUrl) return false;
    const targetUrl = `${baseUrl}/api/telegram/webhook`;
    if (!force && telegramBotState.webhookRegistered && telegramBotState.webhookUrl === targetUrl) {
      return true;
    }
    const now = Date.now();
    if (!force && now - telegramBotState.webhookLastAttemptAt < 60 * 1000) {
      return telegramBotState.webhookRegistered;
    }
    if (webhookSyncInFlight) return webhookSyncInFlight;

    telegramBotState.webhookLastAttemptAt = now;
    webhookSyncInFlight = (async () => {
      try {
        await ensureTelegramBotInitialized().catch(() => {});
        await telegramBot.api.setWebhook({
          url: targetUrl,
          secret_token: telegramWebhookSecret,
          allowed_updates: ['message', 'callback_query'],
          drop_pending_updates: false,
        });
        telegramBotState.webhookUrl = targetUrl;
        telegramBotState.webhookRegistered = true;
        telegramBotState.lastError = null;
        return true;
      } catch (err) {
        telegramBotState.lastError = String(err?.message || err);
        console.warn('[CS Telegram] Gagal registrasi webhook otomatis:', telegramBotState.lastError);
        return false;
      } finally {
        webhookSyncInFlight = null;
      }
    })();
    return webhookSyncInFlight;
  }

  async function safeEditTelegramMessage(api, chatId, messageId, payload) {
    try {
      await api.editMessageText({
        chat_id: chatId,
        message_id: messageId,
        text: payload.text,
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: true },
        reply_markup: payload.reply_markup,
      });
    } catch (err) {
      const msg = String(err?.message || '');
      if (!msg.toLowerCase().includes('message is not modified')) {
        throw err;
      }
    }
  }

  async function safeEditTelegramMarkup(api, chatId, messageId, reply_markup) {
    try {
      await api.editMessageReplyMarkup({
        chat_id: chatId,
        message_id: messageId,
        reply_markup,
      });
    } catch (err) {
      const msg = String(err?.message || '');
      if (!msg.toLowerCase().includes('message is not modified')) {
        throw err;
      }
    }
  }

  const tgCreds = getTelegramCredentials();
  if (tgCreds) {
    try {
      telegramAdminId = tgCreds.adminId;
      for (const id of tgCreds.adminIds) {
        telegramAdminIds.add(id);
      }
      telegramWebhookSecret = getTelegramWebhookSecret(tgCreds.token);
      telegramBot = new Bot(tgCreds.token);
      telegramBotState.mode = enablePolling ? 'polling' : 'webhook';

      telegramBot.catch((err) => {
        telegramBotState.lastError = String(err?.message || err);
        console.warn('[CS Telegram] Handler error:', telegramBotState.lastError);
      });

      // Handler pesan masuk: khusus Admin terdaftar (100% kontrol manusia, tanpa AI auto-reply)
      telegramBot.on('message', async (ctx) => {
        try {
          const msg = ctx.message;
          if (!msg || !telegramAdminId) return;
          if (typeof msg.text !== 'string') return;

          const text = msg.text.trim();
          if (!text) return;

          const replyChatId = msg.chat?.id ?? telegramAdminId;
          if (!isAuthorizedTelegramAdmin(msg.chat?.id, msg.from?.id)) {
            if (/^\/(start|panel)(?:@\w+)?$/i.test(text)) {
              await ctx.api.sendMessage({
                chat_id: replyChatId,
                text: 'Halo! Bot ini adalah Pusat Kendali Admin ZonaSTREAM. Akses perintah dibatasi hanya untuk Admin terdaftar.',
              });
            }
            return;
          }

          // 1. /start atau /panel -> Tampilkan Panel Utama Admin
          if (/^\/(start|panel)(?:@\w+)?$/i.test(text)) {
            clearAdminPrompt(replyChatId);
            const view = buildMainPanelView();
            await ctx.api.sendMessage({
              chat_id: replyChatId,
              text: view.text,
              parse_mode: 'HTML',
              link_preview_options: { is_disabled: true },
              reply_markup: view.reply_markup,
            });
            return;
          }

          // 1b. /kontrol -> Buka Menu Kontrol Fitur & Server
          if (/^\/kontrol(?:@\w+)?$/i.test(text)) {
            clearAdminPrompt(replyChatId);
            const view = buildSiteControlsView();
            await ctx.api.sendMessage({
              chat_id: replyChatId,
              text: view.text,
              parse_mode: 'HTML',
              link_preview_options: { is_disabled: true },
              reply_markup: view.reply_markup,
            });
            return;
          }

          // 2. /pengumuman <teks> -> Pasang banner pengumuman real-time di web
          const annMatch = text.match(/^\/pengumuman(?:@\w+)?(?:\s+([\s\S]+))?$/i);
          if (annMatch) {
            const annBody = sanitizeText(annMatch[1] || '', 240);
            if (!annBody) {
              await ctx.api.sendMessage({
                chat_id: replyChatId,
                text: '📢 Format: <code>/pengumuman Teks pengumuman untuk pengunjung</code>\nAtau kelola langsung lewat tombol di /panel.',
                parse_mode: 'HTML',
              });
              return;
            }
            siteControl.announcement = annBody;
            clearAdminPrompt(replyChatId);
            await ctx.api.sendMessage({
              chat_id: replyChatId,
              text: `📢 <b>Pengumuman Live Diaktifkan!</b>\n\n<i>"${escapeTelegramHtml(annBody)}"</i>\n\nBanner otomatis tampil di bagian atas website untuk seluruh pengunjung.`,
              parse_mode: 'HTML',
              reply_markup: {
                inline_keyboard: [[{ text: '🔙 Buka Panel Utama', callback_data: 'adm:panel' }]],
              },
            });
            return;
          }

          // 3. /balas <ID_Tiket> <pesan> -> Balas manual ke tiket CS mana pun
          const balasMatch = text.match(/^\/balas(?:@\w+)?\s+(#?ZS-[A-Z0-9]{4,12})\s+([\s\S]+)$/i);
          if (balasMatch) {
            const targetSid = normalizeSessionId(balasMatch[1]);
            const replyBody = sanitizeText(balasMatch[2], 1800);
            if (!targetSid || !replyBody) {
              await ctx.api.sendMessage({
                chat_id: replyChatId,
                text: '⚠️ Format tidak valid. Contoh: <code>/balas ZS-12AB Halo, video sudah kami perbaiki.</code>',
                parse_mode: 'HTML',
              });
              return;
            }
            const session = getOrCreateCsSession(targetSid);
            pushCsMessage(session, {
              id: `adm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
              sender: 'admin',
              senderName: 'Admin ZonaSTREAM',
              text: replyBody,
              createdAt: new Date().toISOString(),
            });
            clearAdminPrompt(replyChatId);
            await ctx.api.sendMessage({
              chat_id: replyChatId,
              text: `✅ Balasan manual terkirim ke tiket <code>#${escapeTelegramHtml(targetSid)}</code>.`,
              parse_mode: 'HTML',
              reply_parameters: { message_id: msg.message_id },
              reply_markup: {
                inline_keyboard: [[{ text: `📋 Buka Tiket #${targetSid}`, callback_data: `adm:t:${targetSid}` }]],
              },
            });
            return;
          }

          // 4. /blokir <ID_Tiket> & /unblokir <ID_Tiket>
          const blokirMatch = text.match(/^\/blokir(?:@\w+)?\s+(#?ZS-[A-Z0-9]{4,12})$/i);
          if (blokirMatch) {
            const targetSid = normalizeSessionId(blokirMatch[1]);
            if (targetSid) {
              blockedSessions.add(targetSid);
              const existing = csSessions.get(targetSid);
              if (existing?.ip) blockedIps.add(existing.ip);
              await ctx.api.sendMessage({
                chat_id: replyChatId,
                text: `🚫 Tiket <code>#${escapeTelegramHtml(targetSid)}</code> berhasil diblokir dari layanan CS.`,
                parse_mode: 'HTML',
                reply_markup: {
                  inline_keyboard: [[{ text: '🚫 Lihat Daftar Blokir', callback_data: 'adm:blocked:list:0' }]],
                },
              });
            }
            return;
          }

          const unblokirMatch = text.match(/^\/unblokir(?:@\w+)?\s+(#?ZS-[A-Z0-9]{4,12})$/i);
          if (unblokirMatch) {
            const targetSid = normalizeSessionId(unblokirMatch[1]);
            if (targetSid) {
              blockedSessions.delete(targetSid);
              const existing = csSessions.get(targetSid);
              if (existing?.ip) blockedIps.delete(existing.ip);
              await ctx.api.sendMessage({
                chat_id: replyChatId,
                text: `🔓 Blokir tiket <code>#${escapeTelegramHtml(targetSid)}</code> telah dibuka kembali.`,
                parse_mode: 'HTML',
                reply_markup: {
                  inline_keyboard: [[{ text: '🔙 Buka Panel Utama', callback_data: 'adm:panel' }]],
                },
              });
            }
            return;
          }

          // 5. Balas (Reply) langsung ke kartu tiket CS -> diteruskan murni ke layar web pengunjung
          if (msg.reply_to_message) {
            let sessionId = telegramMessageMap.get(msg.reply_to_message.message_id)?.sessionId || null;
            if (!sessionId && typeof msg.reply_to_message.text === 'string') {
              const match = msg.reply_to_message.text.match(/#(ZS-[A-Z0-9]{4,12})/i);
              if (match) sessionId = match[1].toUpperCase();
            }
            if (!sessionId) return;

            const session = getOrCreateCsSession(sessionId);
            pushCsMessage(session, {
              id: `adm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
              sender: 'admin',
              senderName: 'Admin ZonaSTREAM',
              text: sanitizeText(text, 2000),
              createdAt: new Date().toISOString(),
            });

            await ctx.api.sendMessage({
              chat_id: replyChatId,
              text: `✅ Balasan terkirim ke pengunjung tiket <code>#${escapeTelegramHtml(sessionId)}</code>.`,
              parse_mode: 'HTML',
              reply_parameters: { message_id: msg.message_id },
            });
            return;
          }

          // 6. State per-Admin: balas pengumuman kustom atau balas tiket kustom via tombol
          const activePrompt = getActiveAdminPrompt(replyChatId);
          if (activePrompt && !text.startsWith('/')) {
            if (activePrompt.mode === 'announcement') {
              const annBody = sanitizeText(text, 240);
              if (annBody) {
                siteControl.announcement = annBody;
                clearAdminPrompt(replyChatId);
                await ctx.api.sendMessage({
                  chat_id: replyChatId,
                  text: `📢 <b>Pengumuman Live Diaktifkan!</b>\n\n<i>"${escapeTelegramHtml(annBody)}"</i>`,
                  parse_mode: 'HTML',
                  reply_markup: {
                    inline_keyboard: [[{ text: '🔙 Buka Panel Utama', callback_data: 'adm:panel' }]],
                  },
                });
              }
              return;
            }
            if (activePrompt.mode === 'reply' && activePrompt.sessionId) {
              const replyBody = sanitizeText(text, 1800);
              const targetSid = activePrompt.sessionId;
              if (replyBody) {
                const session = getOrCreateCsSession(targetSid);
                pushCsMessage(session, {
                  id: `adm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
                  sender: 'admin',
                  senderName: 'Admin ZonaSTREAM',
                  text: replyBody,
                  createdAt: new Date().toISOString(),
                });
                clearAdminPrompt(replyChatId);
                await ctx.api.sendMessage({
                  chat_id: replyChatId,
                  text: `✅ Balasan terkirim ke tiket <code>#${escapeTelegramHtml(targetSid)}</code>.`,
                  parse_mode: 'HTML',
                  reply_markup: {
                    inline_keyboard: [
                      [
                        { text: `📋 Kelola Tiket #${targetSid}`, callback_data: `adm:t:${targetSid}` },
                        { text: '🏠 Menu Utama', callback_data: 'adm:panel' },
                      ],
                    ],
                  },
                });
              }
              return;
            }
          }
        } catch (err) {
          console.warn('[CS Telegram] Gagal memproses pesan Admin:', err?.message || err);
        }
      });

      // Handler seluruh tombol Inline Keyboard (Panel Admin, Kontrol Fitur & Server, Monitoring, Blokir & Tiket CS)
      telegramBot.on('callback_query', async (ctx) => {
        try {
          const query = ctx.callbackQuery;
          if (!query || !telegramAdminId) return;
          if (!isAuthorizedTelegramAdmin(query.message?.chat?.id, query.from?.id)) {
            await ctx.answerCallbackQuery({
              text: 'Akses ditolak.',
              show_alert: true,
            });
            return;
          }

          const rawData = typeof query.data === 'string' && query.data.length <= 64 ? query.data : '';
          if (!rawData) return;
          const msgId = query.message?.message_id;
          const chatId = query.message?.chat?.id;

          // ── A. Tombol Pusat Kendali & Live Monitoring (adm:*) ────────────
          if (rawData.startsWith('adm:')) {
            if (!msgId || !chatId) return;

            if (rawData === 'adm:panel') {
              clearAdminPrompt(chatId);
              const view = buildMainPanelView();
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({ text: 'Dashboard diperbarui' });
              return;
            }

            if (rawData === 'adm:ctrl:menu') {
              clearAdminPrompt(chatId);
              const view = buildSiteControlsView();
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({ text: 'Kontrol fitur & server' });
              return;
            }

            if (rawData.startsWith('adm:ctrl:srv:')) {
              const targetSrv = rawData.slice('adm:ctrl:srv:'.length);
              if (ALLOWED_DEFAULT_SERVERS.has(targetSrv)) {
                siteControl.defaultServer = targetSrv;
                const view = buildSiteControlsView();
                await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
                await ctx.answerCallbackQuery({
                  text: `🎬 Server default diubah ke ${SERVER_LABELS[targetSrv] || targetSrv}`,
                });
              }
              return;
            }

            if (rawData === 'adm:ctrl:chat') {
              siteControl.liveChatEnabled = !siteControl.liveChatEnabled;
              const view = buildSiteControlsView();
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({
                text: siteControl.liveChatEnabled
                  ? '💬 Live Chat Web DIAKTIFKAN'
                  : '💬 Live Chat Web DISEMBUNYIKAN',
              });
              return;
            }

            if (rawData === 'adm:ctrl:reg') {
              siteControl.registrationOpen = !siteControl.registrationOpen;
              const view = buildSiteControlsView();
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({
                text: siteControl.registrationOpen
                  ? '📝 Pendaftaran akun baru DIBUKA'
                  : '📝 Pendaftaran akun baru DITUTUP',
              });
              return;
            }

            if (rawData === 'adm:ctrl:fb') {
              siteControl.autoFallbackServer = !siteControl.autoFallbackServer;
              const view = buildSiteControlsView();
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({
                text: siteControl.autoFallbackServer
                  ? '⚡ Auto-Fallback Server DIAKTIFKAN'
                  : '⚡ Auto-Fallback Server DIMATIKAN',
              });
              return;
            }

            if (rawData === 'adm:ctrl:cleartmdb') {
              const cleared = tmdbCache.size;
              tmdbCache.clear();
              const view = buildSiteControlsView();
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({
                text: `🧹 Cache TMDB dibersihkan (${cleared} entri)`,
                show_alert: true,
              });
              return;
            }

            if (rawData === 'adm:ctrl:sync') {
              if (enablePolling) {
                await ctx.answerCallbackQuery({
                  text: telegramBotState.pollingActive
                    ? '✅ Mode Polling Aktif & Terhubung'
                    : '⚠️ Mode Polling sedang siaga',
                  show_alert: true,
                });
              } else {
                const ok = await ensureTelegramWebhookRegistered(null, { force: true });
                await ctx.answerCallbackQuery({
                  text: ok ? '✅ Webhook Telegram tersinkron' : '⚠️ Sinkronisasi webhook tertunda',
                  show_alert: true,
                });
              }
              return;
            }

            if (rawData.startsWith('adm:mon:')) {
              const subtab = rawData.split(':')[2] || 'overview';
              const allowedTabs = new Set(['overview', 'titles', 'devices', 'daily']);
              const safeTab = allowedTabs.has(subtab) ? subtab : 'overview';
              const view = buildMonitorView(safeTab);
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({ text: 'Data monitoring diperbarui' });
              return;
            }

            if (rawData.startsWith('adm:users:list:')) {
              const pageNum = Math.max(0, Number.parseInt(rawData.split(':')[3] || '0', 10) || 0);
              const view = buildUsersListView(pageNum);
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({ text: 'Daftar user diperbarui' });
              return;
            }

            if (rawData.startsWith('adm:blocked:list:')) {
              const pageNum = Math.max(0, Number.parseInt(rawData.split(':')[3] || '0', 10) || 0);
              const view = buildBlockedListView(pageNum);
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({ text: 'Daftar blokir diperbarui' });
              return;
            }

            if (rawData === 'adm:blocked:clear') {
              blockedSessions.clear();
              blockedIps.clear();
              const view = buildBlockedListView(0);
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({ text: '🧹 Semua blokir telah dibuka' });
              return;
            }

            if (rawData.startsWith('adm:unblk:')) {
              const sub = rawData.slice('adm:unblk:'.length);
              if (sub.startsWith('s:')) {
                const sid = normalizeSessionId(sub.slice(2));
                if (sid) blockedSessions.delete(sid);
              } else if (sub.startsWith('i:')) {
                const ip = sub.slice(2).trim();
                if (net.isIP(ip)) blockedIps.delete(ip);
              }
              const view = buildBlockedListView(0);
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({ text: '🔓 Blokir berhasil dibuka' });
              return;
            }

            if (rawData.startsWith('adm:u:')) {
              const userKey = rawData.slice('adm:u:'.length);
              const view = await buildUserDetailView(userKey);
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({ text: 'Detail user & IP dimuat' });
              return;
            }

            if (rawData.startsWith('adm:ublk:')) {
              const userKey = rawData.slice('adm:ublk:'.length);
              const entry = findSelectableUserByKey(userKey);
              let wasBlocked = false;
              if (entry) {
                wasBlocked =
                  (entry.csSessionId && blockedSessions.has(entry.csSessionId)) ||
                  (entry.visitorSid && blockedSessions.has(entry.visitorSid)) ||
                  (entry.ip && blockedIps.has(entry.ip));
                if (wasBlocked) {
                  if (entry.csSessionId) blockedSessions.delete(entry.csSessionId);
                  if (entry.visitorSid) blockedSessions.delete(entry.visitorSid);
                  if (entry.ip) blockedIps.delete(entry.ip);
                } else {
                  if (entry.csSessionId) blockedSessions.add(entry.csSessionId);
                  if (entry.visitorSid) blockedSessions.add(entry.visitorSid);
                  if (entry.ip) blockedIps.add(entry.ip);
                }
              }
              const view = await buildUserDetailView(userKey);
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({
                text: !entry
                  ? 'Sesi tidak ditemukan'
                  : wasBlocked
                    ? '🔓 Blokir IP & sesi dibuka kembali'
                    : '🚫 IP & sesi pengguna telah diblokir',
                show_alert: true,
              });
              return;
            }

            if (rawData === 'adm:tickets') {
              clearAdminPrompt(chatId);
              const view = buildActiveTicketsView();
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({ text: 'Daftar tiket diperbarui' });
              return;
            }

            if (rawData.startsWith('adm:treply:')) {
              const sid = normalizeSessionId(rawData.slice('adm:treply:'.length));
              if (!sid) return;
              setAdminPrompt(chatId, { mode: 'reply', sessionId: sid });
              await safeEditTelegramMessage(ctx.api, chatId, msgId, {
                text: [
                  `💬 <b>BALAS TIKET #${escapeTelegramHtml(sid)}</b>`,
                  '',
                  '<blockquote>Ketik dan kirim pesan balasan Anda di chat ini. Pesan akan langsung masuk ke jendela Live Chat pengunjung.</blockquote>',
                ].join('\n'),
                reply_markup: {
                  inline_keyboard: [
                    [
                      { text: '❌ Batal', callback_data: `adm:t:${sid}` },
                      { text: '🏠 Menu Utama', callback_data: 'adm:panel' },
                    ],
                  ],
                },
              });
              await ctx.answerCallbackQuery({ text: `Kirim balasan untuk #${sid}` });
              return;
            }

            if (rawData.startsWith('adm:ta:')) {
              const parts = rawData.split(':');
              const act = parts[2];
              const sid = normalizeSessionId(parts[3]);
              if (!sid) return;
              const session = getOrCreateCsSession(sid);
              if (act === 'check') {
                session.status = 'checking';
                pushCsMessage(session, {
                  id: `sys-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
                  sender: 'system',
                  text: '⚡ Admin sedang memeriksa laporan Anda. Mohon tunggu sebentar...',
                  createdAt: new Date().toISOString(),
                });
              } else if (act === 'resolve') {
                session.status = 'resolved';
                pushCsMessage(session, {
                  id: `sys-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
                  sender: 'system',
                  text: '✅ Laporan Anda telah ditandai selesai oleh Admin. Terima kasih telah menghubungi ZonaSTREAM!',
                  createdAt: new Date().toISOString(),
                });
              } else if (act === 'fixed') {
                session.status = 'resolved';
                pushCsMessage(session, {
                  id: `adm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
                  sender: 'admin',
                  senderName: 'Admin ZonaSTREAM',
                  text: '🎬 Video dan server tayangan sudah diperbaiki. Silakan muat ulang pemutar atau beralih ke ArtPlayer HD / Server 1-4.',
                  createdAt: new Date().toISOString(),
                });
              } else if (act === 'wait') {
                session.status = 'checking';
                pushCsMessage(session, {
                  id: `adm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
                  sender: 'admin',
                  senderName: 'Admin ZonaSTREAM',
                  text: '⏳ Mohon tunggu sebentar ya, laporan Anda sedang dalam antrean penanganan tim kami.',
                  createdAt: new Date().toISOString(),
                });
              } else if (act === 'block') {
                const currentlyBlocked =
                  blockedSessions.has(sid) || (session.ip ? blockedIps.has(session.ip) : false);
                if (currentlyBlocked) {
                  blockedSessions.delete(sid);
                  if (session.ip) blockedIps.delete(session.ip);
                } else {
                  blockedSessions.add(sid);
                  if (session.ip) blockedIps.add(session.ip);
                }
              }
              const view = buildTicketDetailView(sid);
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({ text: `Tiket #${sid} diperbarui` });
              return;
            }

            if (rawData.startsWith('adm:t:')) {
              clearAdminPrompt(chatId);
              const sid = normalizeSessionId(rawData.slice('adm:t:'.length));
              if (!sid) return;
              const view = buildTicketDetailView(sid);
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({ text: `Tiket #${sid}` });
              return;
            }

            if (rawData === 'adm:ann:menu') {
              clearAdminPrompt(chatId);
              const view = buildAnnouncementMenuView();
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({ text: 'Menu pengumuman dibuka' });
              return;
            }

            if (rawData.startsWith('adm:ann:preset:')) {
              const presetKey = rawData.slice('adm:ann:preset:'.length);
              const presets = {
                update: '⚡ Server streaming baru saja ditingkatkan. Gunakan ArtPlayer HD untuk pemutaran tercepat & bebas kendala.',
                new: '🎬 Koleksi film, anime, dan donghua terbaru telah ditambahkan! Cek halaman Beranda & Populer.',
                maint: '🛠️ Sebagian server eksternal sedang dalam pemeliharaan. Gunakan ArtPlayer HD selama proses berlangsung.',
              };
              if (presets[presetKey]) {
                siteControl.announcement = presets[presetKey];
                clearAdminPrompt(chatId);
                const view = buildAnnouncementMenuView();
                await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
                await ctx.answerCallbackQuery({ text: '📢 Preset pengumuman diaktifkan!' });
              }
              return;
            }

            if (rawData === 'adm:cs:online') {
              siteControl.csStatus = 'online';
              const view = buildMainPanelView();
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({ text: '🟢 Status CS diubah ke Online' });
              return;
            }

            if (rawData === 'adm:cs:busy') {
              siteControl.csStatus = 'busy';
              const view = buildMainPanelView();
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({ text: '🔴 Status CS diubah ke Sibuk' });
              return;
            }

            if (rawData === 'adm:ann:prompt') {
              setAdminPrompt(chatId, { mode: 'announcement' });
              await safeEditTelegramMessage(ctx.api, chatId, msgId, {
                text: [
                  '📢 <b>PASANG PENGUMUMAN LIVE</b>',
                  '',
                  '<blockquote>' +
                    'Silakan kirim pesan teks pengumuman sekarang, atau gunakan perintah:\n' +
                    '<code>/pengumuman Server Anime baru saja diperbarui!</code>' +
                    '</blockquote>',
                  '',
                  '<i>Teks akan langsung muncul di bilah atas seluruh pengunjung ZonaSTREAM.</i>',
                ].join('\n'),
                reply_markup: {
                  inline_keyboard: [
                    [
                      { text: '❌ Batal', callback_data: 'adm:ann:menu' },
                      { text: '🔙 Menu Utama', callback_data: 'adm:panel' },
                    ],
                  ],
                },
              });
              await ctx.answerCallbackQuery({ text: 'Kirim teks pengumuman di chat ini' });
              return;
            }

            if (rawData === 'adm:ann:clear') {
              siteControl.announcement = '';
              clearAdminPrompt(chatId);
              const view = buildAnnouncementMenuView();
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({ text: '🧹 Pengumuman live telah dihapus' });
              return;
            }

            if (rawData === 'adm:maint:toggle') {
              siteControl.maintenanceMode = !siteControl.maintenanceMode;
              const view = buildMainPanelView();
              await safeEditTelegramMessage(ctx.api, chatId, msgId, view);
              await ctx.answerCallbackQuery({
                text: siteControl.maintenanceMode
                  ? '🔒 Mode Maintenance DIAKTIFKAN'
                  : '🔓 Mode Maintenance DIMATIKAN',
              });
              return;
            }
            return;
          }

          // ── B. Tombol Aksi Tiket CS (cs:action:sessionId) ────────────────
          const parts = rawData.split(':');
          if (parts.length !== 3 || parts[0] !== 'cs') return;

          const action = parts[1];
          const sessionId = normalizeSessionId(parts[2]);
          if (!sessionId) return;

          const session = getOrCreateCsSession(sessionId);
          const mappedButtonUrl =
            (msgId ? telegramMessageMap.get(msgId)?.buttonUrl : null) ||
            getTelegramButtonUrl(session.pageUrl);
          const isBlocked = blockedSessions.has(sessionId);

          if (action === 'check') {
            session.status = 'checking';
            pushCsMessage(session, {
              id: `sys-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
              sender: 'system',
              text: '⚡ Admin sedang memeriksa laporan Anda. Mohon tunggu sebentar...',
              createdAt: new Date().toISOString(),
            });
            if (msgId && chatId) {
              await safeEditTelegramMarkup(
                ctx.api,
                chatId,
                msgId,
                buildCsInlineKeyboard(sessionId, 'checking', mappedButtonUrl, isBlocked),
              );
            }
            await ctx.answerCallbackQuery({ text: `Tiket #${sessionId}: Sedang Dicek` });
          } else if (action === 'resolve') {
            session.status = 'resolved';
            pushCsMessage(session, {
              id: `sys-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
              sender: 'system',
              text: '✅ Laporan Anda telah ditandai selesai oleh Admin. Terima kasih telah menghubungi ZonaSTREAM!',
              createdAt: new Date().toISOString(),
            });
            if (msgId && chatId) {
              await safeEditTelegramMarkup(
                ctx.api,
                chatId,
                msgId,
                buildCsInlineKeyboard(sessionId, 'resolved', mappedButtonUrl, isBlocked),
              );
            }
            await ctx.answerCallbackQuery({ text: `Tiket #${sessionId}: Ditandai Selesai` });
          } else if (action === 'fixed') {
            session.status = 'resolved';
            pushCsMessage(session, {
              id: `adm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
              sender: 'admin',
              senderName: 'Admin ZonaSTREAM',
              text: '🎬 Video dan server tayangan sudah diperbaiki. Silakan muat ulang pemutar atau beralih ke ArtPlayer HD / Server 1-4 untuk menonton kembali!',
              createdAt: new Date().toISOString(),
            });
            if (msgId && chatId) {
              await safeEditTelegramMarkup(
                ctx.api,
                chatId,
                msgId,
                buildCsInlineKeyboard(sessionId, 'resolved', mappedButtonUrl, isBlocked),
              );
            }
            await ctx.answerCallbackQuery({ text: `Terkirim ke #${sessionId}: Video Sudah Diperbaiki` });
          } else if (action === 'wait') {
            session.status = 'checking';
            pushCsMessage(session, {
              id: `adm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
              sender: 'admin',
              senderName: 'Admin ZonaSTREAM',
              text: '⏳ Mohon tunggu sebentar ya, laporan Anda sedang dalam antrean penanganan tim kami.',
              createdAt: new Date().toISOString(),
            });
            if (msgId && chatId) {
              await safeEditTelegramMarkup(
                ctx.api,
                chatId,
                msgId,
                buildCsInlineKeyboard(sessionId, 'checking', mappedButtonUrl, isBlocked),
              );
            }
            await ctx.answerCallbackQuery({ text: `Terkirim ke #${sessionId}: Mohon Tunggu` });
          } else if (action === 'page') {
            await ctx.answerCallbackQuery({
              text: session.pageUrl
                ? `Halaman: ${session.pageUrl.slice(0, 160)}`
                : 'Pengunjung berada di Beranda ZonaSTREAM',
              show_alert: true,
            });
          } else if (action === 'block') {
            const nextBlocked = !isBlocked;
            if (nextBlocked) {
              blockedSessions.add(sessionId);
              if (session.ip) blockedIps.add(session.ip);
            } else {
              blockedSessions.delete(sessionId);
              if (session.ip) blockedIps.delete(session.ip);
            }
            if (msgId && chatId) {
              await safeEditTelegramMarkup(
                ctx.api,
                chatId,
                msgId,
                buildCsInlineKeyboard(sessionId, session.status, mappedButtonUrl, nextBlocked),
              );
            }
            await ctx.answerCallbackQuery({
              text: nextBlocked
                ? `🚫 Pengirim #${sessionId} telah diblokir`
                : `🔓 Blokir #${sessionId} telah dibuka`,
              show_alert: true,
            });
          }
        } catch (err) {
          console.warn('[CS Telegram] Gagal memproses tombol interaktif:', err?.message || err);
          await ctx.answerCallbackQuery({ text: '⚠️ Terjadi kendala sementara, silakan coba lagi.' }).catch(() => {});
        }
      });

      // Jalankan long-polling tangguh dengan pemulihan otomatis jika terputus / 409 Conflict
      if (enablePolling) {
        let pollingStopped = false;
        const stopPollingGracefully = () => {
          pollingStopped = true;
          try {
            telegramBot?.stop();
          } catch {
            // abaikan saat shutdown
          }
        };
        process.once('SIGTERM', stopPollingGracefully);
        process.once('SIGINT', stopPollingGracefully);

        (async () => {
          while (!pollingStopped) {
            try {
              await telegramBot.api.deleteWebhook({ drop_pending_updates: false }).catch(() => {});
              await ensureTelegramBotInitialized().catch(() => {});
              telegramBotState.pollingActive = true;
              telegramBotState.lastError = null;
              await telegramBot.startPolling(undefined, {
                timeout: 15,
                allowedUpdates: ['message', 'callback_query'],
                retry: true,
                maxConflictRetries: 6,
                conflictRetryDelayMs: 3000,
                onError: (err) => {
                  telegramBotState.lastError = String(err?.message || err);
                  console.warn('[CS Telegram] Polling error:', telegramBotState.lastError);
                },
              });
              telegramBotState.pollingActive = false;
            } catch (err) {
              telegramBotState.pollingActive = false;
              telegramBotState.lastError = String(err?.message || err);
              console.warn('[CS Telegram] Polling sementara terganggu, mencoba sambung ulang:', telegramBotState.lastError);
            }
            if (pollingStopped) break;
            await new Promise((r) => setTimeout(r, 5000));
          }
        })();
      }
    } catch (err) {
      telegramBotState.mode = 'disabled';
      telegramBotState.lastError = String(err?.message || err);
      console.warn('[CS Telegram] Gagal inisialisasi bot:', telegramBotState.lastError);
      telegramBot = null;
    }
  }

  const telegramWebhookLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
    message: { ok: false, error: 'Terlalu banyak pembaruan webhook.' },
  });

  const webhookJsonParser = express.json({ limit: '256kb' });

  // POST /api/telegram/webhook — Endpoint resmi penerima update Telegram pada mode serverless (Vercel)
  app.post(
    '/api/telegram/webhook',
    telegramWebhookLimiter,
    (req, res, next) => {
      if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
        return next();
      }
      return webhookJsonParser(req, res, next);
    },
    async (req, res) => {
      if (!telegramBot || !telegramWebhookSecret) {
        return res.status(503).json({ ok: false, error: 'Bot Telegram belum dikonfigurasi.' });
      }

      const incomingSecret = String(req.headers['x-telegram-bot-api-secret-token'] || '');
      const expectedBuf = Buffer.from(telegramWebhookSecret, 'utf8');
      const incomingBuf = Buffer.from(incomingSecret, 'utf8');
      if (
        incomingBuf.length !== expectedBuf.length ||
        !crypto.timingSafeEqual(incomingBuf, expectedBuf)
      ) {
        return res.status(401).json({ ok: false, error: 'Token webhook tidak valid.' });
      }

      const update = req.body;
      if (!update || typeof update !== 'object' || typeof update.update_id !== 'number') {
        return res.status(400).json({ ok: false, error: 'Payload update tidak valid.' });
      }

      if (processedTelegramUpdateIds.has(update.update_id)) {
        return res.json({ ok: true, duplicate: true });
      }
      processedTelegramUpdateIds.add(update.update_id);
      if (processedTelegramUpdateIds.size > 500) {
        const oldest = processedTelegramUpdateIds.values().next().value;
        if (oldest !== undefined) processedTelegramUpdateIds.delete(oldest);
      }

      try {
        await ensureTelegramBotInitialized();
        await telegramBot.handleUpdate(update);
        return res.json({ ok: true });
      } catch (err) {
        telegramBotState.lastError = String(err?.message || err);
        console.warn('[CS Telegram] Gagal memproses webhook update:', telegramBotState.lastError);
        return res.status(500).json({ ok: false, error: 'Gagal memproses pembaruan bot.' });
      }
    },
  );

  const webhookSyncLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 6,
    standardHeaders: true,
    legacyHeaders: false,
    message: { ok: false, error: 'Terlalu banyak permintaan sinkronisasi webhook.' },
  });

  // POST /api/telegram/webhook-sync — Sinkronisasi manual / otomatis webhook Telegram di Vercel
  app.post('/api/telegram/webhook-sync', webhookSyncLimiter, async (req, res) => {
    if (!telegramBot) {
      return res.status(503).json({
        ok: false,
        mode: 'disabled',
        error: 'Bot Telegram belum dikonfigurasi pada variabel lingkungan.',
      });
    }
    if (enablePolling) {
      return res.json({
        ok: true,
        mode: 'polling',
        pollingActive: telegramBotState.pollingActive,
        botUsername: telegramBotState.botUsername,
      });
    }
    const registered = await ensureTelegramWebhookRegistered(req, { force: true });
    return res.json({
      ok: registered,
      mode: telegramBotState.mode,
      webhookRegistered: telegramBotState.webhookRegistered,
      botUsername: telegramBotState.botUsername,
    });
  });

  const analyticsPingLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { ok: false, error: 'Terlalu banyak sinyal pembaruan.' },
  });

  const csSendLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 12,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      ok: false,
      error: 'Anda mengirim pesan terlalu cepat. Mohon tunggu sebentar sebelum mengirim lagi.',
    },
  });

  const csPollLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 90,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      ok: false,
      error: 'Permintaan pembaruan pesan terlalu sering. Coba lagi sebentar.',
    },
  });

  // POST /api/analytics/ping — Sinyal heartbeat ringan (tiap 15 detik) + GeoIP berbasis persetujuan
  app.post('/api/analytics/ping', analyticsPingLimiter, (req, res) => {
    try {
      ensureDailyAnalyticsFresh();
      pruneInactiveVisitors();

      const ip = getClientIp(req);
      const rawSidCheck = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
      const csSessionCheck = normalizeSessionId(req.body?.csSessionId || '') || '';
      if (
        (csSessionCheck && blockedSessions.has(csSessionCheck)) ||
        (rawSidCheck && blockedSessions.has(rawSidCheck)) ||
        (ip && blockedIps.has(ip))
      ) {
        dailyAnalytics.blockedHits += 1;
        return res.status(403).json({
          ok: false,
          blocked: true,
          error: 'Akses sesi ini telah dibatasi.',
        });
      }

      const consent = req.body?.consent === 'all' ? 'all' : 'essential';
      if (consent !== 'all') {
        return res.json({
          ok: true,
          site: getPublicSiteControlPayload(),
        });
      }

      const rawSid = rawSidCheck;
      if (!/^[a-zA-Z0-9_-]{6,64}$/.test(rawSid)) {
        return res.status(400).json({ ok: false, error: 'Sesi tidak valid.' });
      }

      const csSessionId = csSessionCheck;
      const pagePath = sanitizeText(req.body?.pagePath || '/', 160) || '/';
      const pageTitle = sanitizeText(req.body?.pageTitle || 'Beranda ZonaSTREAM', 140) || 'Beranda ZonaSTREAM';
      const userType = req.body?.userType === 'Member' ? 'Member' : 'Tamu';
      const userLabel = sanitizeText(req.body?.userLabel || '', 110) || userType;

      const rawDev = req.body?.device;
      const device = rawDev === 'HP' || rawDev === 'Tablet' || rawDev === 'Desktop' ? rawDev : 'Desktop';
      const os = sanitizeText(req.body?.os || '', 60) || 'Tidak diketahui';
      const deviceModel = sanitizeText(req.body?.deviceModel || '', 60) || device;
      const browser = sanitizeText(req.body?.browser || '', 60) || 'Browser Web';
      const screen = sanitizeText(req.body?.screen || '', 30) || 'Tidak diketahui';
      const timezone = sanitizeText(req.body?.timezone || '', 60) || 'Asia/Jakarta';

      const previous = activeVisitors.get(rawSid);
      if (!previous && activeVisitors.size >= MAX_ACTIVE_VISITORS) {
        const oldestKey = activeVisitors.keys().next().value;
        if (oldestKey) activeVisitors.delete(oldestKey);
      }

      const cachedGeo = ip && geoIpCache.get(ip)?.data ? geoIpCache.get(ip).data : previous?.geo || null;
      const record = {
        sessionId: rawSid,
        csSessionId,
        pagePath,
        pageTitle,
        userType,
        userLabel,
        device,
        os,
        deviceModel,
        browser,
        screen,
        timezone,
        lastSeen: Date.now(),
        ip,
        geo: cachedGeo,
      };
      activeVisitors.set(rawSid, record);

      if (ip && !cachedGeo) {
        void lookupGeoIp(ip).then((geo) => {
          const current = activeVisitors.get(rawSid);
          if (current && current.ip === ip) {
            current.geo = geo;
          }
        });
      }

      dailyAnalytics.totalPings += 1;
      dailyAnalytics.uniqueSessions.add(rawSid);
      dailyAnalytics.deviceSessions[device].add(rawSid);
      if (activeVisitors.size > dailyAnalytics.peakOnline) {
        dailyAnalytics.peakOnline = activeVisitors.size;
      }
      if (!previous || previous.pageTitle !== pageTitle) {
        dailyAnalytics.titleViews.set(pageTitle, (dailyAnalytics.titleViews.get(pageTitle) || 0) + 1);
      }

      return res.json({
        ok: true,
        site: getPublicSiteControlPayload(),
      });
    } catch {
      return res.status(500).json({ ok: false, error: 'Gagal memperbarui status sesi.' });
    }
  });

  // GET /api/site/status — Status pengumuman, maintenance, kontrol server & fitur real-time
  app.get('/api/site/status', (req, res) => {
    if (isServerless && telegramBot && !telegramBotState.webhookRegistered) {
      void ensureTelegramWebhookRegistered(req);
    }
    return res.json({
      ok: true,
      ...getPublicSiteControlPayload(),
    });
  });

  // POST /api/cs/send — Kirim pesan pengunjung ke Telegram Admin secara real-time
  app.post('/api/cs/send', csSendLimiter, async (req, res) => {
    try {
      ensureDailyAnalyticsFresh();
      const sessionId = normalizeSessionId(req.body?.sessionId);
      if (!sessionId) {
        return res.status(400).json({ ok: false, error: 'ID sesi percakapan tidak valid.' });
      }

      const clientIp = getClientIp(req);
      if (blockedSessions.has(sessionId) || (clientIp && blockedIps.has(clientIp))) {
        dailyAnalytics.blockedHits += 1;
        return res.status(403).json({
          ok: false,
          error: 'Akses layanan pelanggan dibatasi untuk perangkat ini.',
        });
      }

      const rawMessage = sanitizeText(req.body?.message, 1000);
      if (!rawMessage) {
        return res.status(400).json({
          ok: false,
          error: 'Pesan harus diisi (maksimal 1000 karakter).',
        });
      }

      const rawCategory = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
      const category = CS_ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : 'Pertanyaan Umum';

      const userLabel =
        sanitizeText(req.body?.userLabel || '', 120) || 'Tamu ZonaSTREAM';
      const safePageUrl = sanitizeHttpUrl(req.body?.pageUrl || '');

      const hasFullConsent = req.body?.consent === 'all';
      const clientDevice = req.body?.deviceInfo && typeof req.body.deviceInfo === 'object' ? req.body.deviceInfo : null;
      const parsedUa = parseDeviceFromUa(req.headers?.['user-agent'] || '');

      const devType =
        hasFullConsent && (clientDevice?.device === 'HP' || clientDevice?.device === 'Tablet' || clientDevice?.device === 'Desktop')
          ? clientDevice.device
          : parsedUa.device;
      const devOs = (hasFullConsent && sanitizeText(clientDevice?.os || '', 60)) || parsedUa.os;
      const devModel = (hasFullConsent && sanitizeText(clientDevice?.deviceModel || '', 60)) || parsedUa.deviceModel;
      const devBrowser = (hasFullConsent && sanitizeText(clientDevice?.browser || '', 60)) || parsedUa.browser;
      const devScreen = (hasFullConsent && sanitizeText(clientDevice?.screen || '', 30)) || 'Tidak dibagikan';
      const devTz = (hasFullConsent && sanitizeText(clientDevice?.timezone || '', 60)) || 'Asia/Jakarta';

      const geo = hasFullConsent && clientIp ? await lookupGeoIp(clientIp) : null;

      const isNewTicket = !csSessions.has(sessionId);
      const session = getOrCreateCsSession(sessionId, {
        userLabel,
        category,
        pageUrl: safePageUrl,
        ip: clientIp,
        geo,
        device: devType,
        os: devOs,
        deviceModel: devModel,
        browser: devBrowser,
        screen: devScreen,
        timezone: devTz,
      });
      if (isNewTicket) {
        dailyAnalytics.ticketsToday += 1;
      }

      const userMsg = {
        id: `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        sender: 'user',
        senderName: userLabel,
        category,
        text: rawMessage,
        createdAt: new Date().toISOString(),
      };
      pushCsMessage(session, userMsg);

      let telegramDelivered = false;
      let systemNotice = null;

      if (telegramBot && telegramAdminIds.size > 0) {
        if (isServerless && !telegramBotState.webhookRegistered) {
          void ensureTelegramWebhookRegistered(req);
        }
        const buttonUrl = getTelegramButtonUrl(safePageUrl);
        const htmlCard = buildTelegramReportHtml({
          sessionId,
          userLabel,
          category,
          ip: clientIp,
          geo: session.geo,
          deviceSummary: `${session.os} / ${session.browser}`,
          message: rawMessage,
        });

        for (const targetAdminId of telegramAdminIds) {
          try {
            let sent;
            try {
              sent = await telegramBot.api.sendMessage({
                chat_id: targetAdminId,
                text: htmlCard,
                parse_mode: 'HTML',
                link_preview_options: { is_disabled: true },
                reply_markup: buildCsInlineKeyboard(sessionId, session.status, buttonUrl, false),
              });
            } catch (firstErr) {
              // Fallback aman apabila URL tombol ditolak oleh validator Telegram
              if (buttonUrl) {
                sent = await telegramBot.api.sendMessage({
                  chat_id: targetAdminId,
                  text: htmlCard,
                  parse_mode: 'HTML',
                  link_preview_options: { is_disabled: true },
                  reply_markup: buildCsInlineKeyboard(sessionId, session.status, null, false),
                });
              } else {
                throw firstErr;
              }
            }
            if (sent?.message_id) {
              telegramMessageMap.set(sent.message_id, { sessionId, buttonUrl });
            }
            telegramDelivered = true;
          } catch (err) {
            telegramBotState.lastError = String(err?.message || err);
            console.warn('[CS Telegram] Gagal meneruskan pesan ke Admin:', telegramBotState.lastError);
          }
        }
      }

      if (!telegramDelivered) {
        const hasStandbyNotice = session.messages.some(
          (m) => m.sender === 'system' && m.text.includes('ikon Telegram di bawah'),
        );
        if (!hasStandbyNotice) {
          systemNotice = {
            id: `sys-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
            sender: 'system',
            text: 'Pesan Anda telah tersimpan dan siap diteruskan saat layanan utama aktif. Untuk respon instan, klik ikon Telegram di bawah.',
            createdAt: new Date().toISOString(),
          };
          pushCsMessage(session, systemNotice);
        }
      }

      return res.json({
        ok: true,
        sessionId,
        status: session.status,
        csStatus: siteControl.csStatus,
        telegramConnected: telegramDelivered,
        message: userMsg,
        systemNotice,
        messages: session.messages,
      });
    } catch {
      return res.status(500).json({
        ok: false,
        error: 'Gagal mengirim pesan saat ini. Silakan coba beberapa saat lagi.',
      });
    }
  });

  // GET /api/cs/messages/:sessionId — Polling real-time balasan Admin & notifikasi status (tiap 2 detik)
  app.get('/api/cs/messages/:sessionId', csPollLimiter, (req, res) => {
    const sessionId = normalizeSessionId(req.params.sessionId);
    if (!sessionId) {
      return res.status(400).json({ ok: false, error: 'ID sesi tidak valid.' });
    }
    const clientIp = getClientIp(req);
    if (blockedSessions.has(sessionId) || (clientIp && blockedIps.has(clientIp))) {
      return res.status(403).json({
        ok: false,
        blocked: true,
        error: 'Akses layanan pelanggan dibatasi untuk perangkat ini.',
      });
    }
    const session = csSessions.get(sessionId);
    return res.json({
      ok: true,
      sessionId,
      status: session?.status || 'open',
      csStatus: siteControl.csStatus,
      telegramConnected: Boolean(telegramBot && telegramAdminId),
      messages: session?.messages || [],
    });
  });

  app.get('/api/health', async (req, res) => {
    pruneInactiveVisitors();
    if (isServerless && telegramBot && (!telegramBotState.webhookRegistered || req.query?.sync === '1')) {
      if (req.query?.sync === '1' && Date.now() - telegramBotState.webhookLastAttemptAt > 60 * 1000) {
        await ensureTelegramWebhookRegistered(req, { force: true }).catch(() => {});
      } else {
        void ensureTelegramWebhookRegistered(req);
      }
    }
    res.json({
      ok: true,
      service: 'ZonaSTREAM Server',
      smtpConfigured: Boolean(createTransporter()),
      tmdbConfigured: Boolean(getTmdbApiKey()),
      turnstileConfigured: Boolean(getTurnstileSecretKey()),
      telegramCsConfigured: Boolean(telegramBot && telegramAdminId),
      telegramAdminCount: telegramAdminIds.size,
      telegramMode: telegramBotState.mode,
      telegramPollingActive: telegramBotState.pollingActive,
      telegramWebhookRegistered: telegramBotState.webhookRegistered,
      telegramBotUsername: telegramBotState.botUsername,
      telegramLastError: telegramBotState.lastError ? telegramBotState.lastError.slice(0, 120) : null,
      onlineCount: activeVisitors.size,
      ...getPublicSiteControlPayload(),
    });
  });

  // GET /api/tmdb/* — Proxy katalog aman dengan fallback id-ID -> en-US (HTTP 200 fallback saat tanpa TMDB key)
  app.get('/api/tmdb/*', tmdbLimiter, async (req, res) => {
    const apiKey = getTmdbApiKey();
    if (!apiKey) {
      return res.json({
        ok: false,
        configured: false,
        fallback: true,
        results: [],
      });
    }

    const rawSuffix = req.params[0] ? `/${req.params[0]}` : '';
    if (!TMDB_ALLOWED_PATHS.some((re) => re.test(rawSuffix))) {
      return res.status(400).json({
        ok: false,
        error: 'Permintaan katalog tidak valid.',
      });
    }

    const safeParams = {
      language: 'id-ID',
      include_adult: 'false',
    };
    for (const [key, val] of Object.entries(req.query || {})) {
      if (!TMDB_ALLOWED_QUERY_KEYS.has(key)) continue;
      if (typeof val === 'string' && val.length <= 200) {
        safeParams[key] = val.trim();
      }
    }

    const cacheKey = `${rawSuffix}?${Object.entries(safeParams)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('&')}`;

    const cached = tmdbCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return res.json(cached.data);
    }

    try {
      let data = await fetchTmdbUpstream(rawSuffix, safeParams, apiKey);

      if (safeParams.language === 'id-ID' && needsEnglishFallback(data)) {
        try {
          const enData = await fetchTmdbUpstream(
            rawSuffix,
            { ...safeParams, language: 'en-US' },
            apiKey,
          );
          data = mergeEnglishFallback(data, enData);
        } catch {
          // Abaikan kegagalan fallback en-US dan gunakan hasil id-ID
        }
      }

      if (tmdbCache.size >= TMDB_MAX_CACHE_ENTRIES) {
        const firstKey = tmdbCache.keys().next().value;
        if (firstKey) tmdbCache.delete(firstKey);
      }
      tmdbCache.set(cacheKey, { data, expiresAt: Date.now() + TMDB_CACHE_TTL_MS });
      return res.json(data);
    } catch {
      return res.status(502).json({
        ok: false,
        error: 'Koneksi sedang tidak stabil, silakan coba lagi sebentar.',
      });
    }
  });

  // POST /api/otp/send & /api/send-otp — Verifikasi keamanan lalu generate & kirim kode OTP 6 angka
  app.post(['/api/otp/send', '/api/send-otp'], otpSendLimiter, async (req, res) => {
    try {
      const turnstileCheck = await verifyTurnstileToken(req.body?.turnstileToken, req);
      if (!turnstileCheck.ok) {
        return res.status(turnstileCheck.status || 403).json({
          ok: false,
          turnstileFailed: true,
          error: turnstileCheck.error,
        });
      }

      const email = normalizeEmail(req.body?.email);
      if (!email) {
        return res.status(400).json({
          ok: false,
          error: 'Format alamat email tidak valid.',
        });
      }

      const emailLimit = checkEmailRateLimit(email);
      if (!emailLimit.allowed) {
        return res.status(429).json({
          ok: false,
          error: `Batas maksimal 3 permintaan OTP per 10 menit untuk email ini tercapai. Coba lagi dalam ${emailLimit.retryAfterSec} detik.`,
        });
      }

      const code = crypto.randomInt(100000, 1000000).toString();
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = hashOtp(code, salt);
      const expiresAt = Date.now() + OTP_TTL_MS;

      otpStore.set(email, {
        hash,
        salt,
        expiresAt,
        attempts: 0,
      });

      const otpToken = createSignedOtpToken({
        email,
        salt,
        hashHex: hash.toString('hex'),
        expiresAt,
      });

      const transporter = createTransporter();
      if (transporter) {
        try {
          await transporter.sendMail({
            from: `"ZonaSTREAM" <${process.env.EMAIL_USER}>`,
            to: email,
            subject: 'Kode Verifikasi 6 Angka - ZonaSTREAM',
            text: `Kode verifikasi ZonaSTREAM Anda adalah ${code}. Berlaku selama 5 menit.`,
            html: buildOtpEmailHtml(code),
          });
          return res.json({
            ok: true,
            mode: 'email',
            otpToken,
            expiresInSeconds: 300,
            message: 'Kode verifikasi 6 angka telah dikirim ke email Anda.',
          });
        } catch {
          return res.json({
            ok: true,
            mode: 'preview',
            simulationOtp: code,
            otpToken,
            expiresInSeconds: 300,
            message: 'Gunakan kode verifikasi 6 angka yang tampil di layar untuk melanjutkan.',
          });
        }
      }

      return res.json({
        ok: true,
        mode: 'preview',
        simulationOtp: code,
        otpToken,
        expiresInSeconds: 300,
        message: 'Gunakan kode verifikasi 6 angka yang tampil di layar untuk melanjutkan.',
      });
    } catch {
      return res.status(500).json({
        ok: false,
        error: 'Gagal memproses permintaan OTP. Silakan coba lagi.',
      });
    }
  });

  // POST /api/otp/verify & /api/verify-otp — Validasi kode OTP 6 angka (in-memory + stateless Vercel token)
  app.post(['/api/otp/verify', '/api/verify-otp'], otpVerifyLimiter, (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const code = sanitizeText(req.body?.code);
    const rawOtpToken = req.body?.otpToken;

    if (!email) {
      return res.status(400).json({ ok: false, error: 'Alamat email tidak valid.' });
    }
    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ ok: false, error: 'Kode OTP harus terdiri dari tepat 6 angka.' });
    }

    const memoryRecord = otpStore.get(email);
    if (memoryRecord) {
      if (Date.now() > memoryRecord.expiresAt) {
        otpStore.delete(email);
        return res.status(400).json({
          ok: false,
          expired: true,
          error: 'Kode OTP sudah kedaluwarsa (melebihi 5 menit). Silakan minta kode baru.',
        });
      }

      const candidateHash = hashOtp(code, memoryRecord.salt);
      const isMatch =
        candidateHash.length === memoryRecord.hash.length &&
        crypto.timingSafeEqual(candidateHash, memoryRecord.hash);

      if (!isMatch) {
        memoryRecord.attempts += 1;
        const remaining = MAX_OTP_ATTEMPTS - memoryRecord.attempts;
        if (remaining <= 0) {
          otpStore.delete(email);
          return res.status(400).json({
            ok: false,
            expired: true,
            error: 'Anda salah memasukkan kode sebanyak 5 kali. Kode OTP hangus, silakan minta kode baru.',
          });
        }
        return res.status(400).json({
          ok: false,
          remainingAttempts: remaining,
          error: `Kode OTP salah. Sisa percobaan: ${remaining} kali.`,
        });
      }

      otpStore.delete(email);
      return res.json({
        ok: true,
        message: 'Kode OTP berhasil diverifikasi.',
      });
    }

    // Stateless fallback ketika serverless Vercel berganti container antara send -> verify
    const tokenRecord = verifySignedOtpToken(rawOtpToken);
    if (!tokenRecord || tokenRecord.email !== email) {
      return res.status(400).json({
        ok: false,
        expired: true,
        error: 'Kode OTP tidak ditemukan atau sudah hangus. Silakan minta kode baru.',
      });
    }

    if (Date.now() > tokenRecord.expiresAt) {
      return res.status(400).json({
        ok: false,
        expired: true,
        error: 'Kode OTP sudah kedaluwarsa (melebihi 5 menit). Silakan minta kode baru.',
      });
    }

    const tokenCandidateHash = hashOtp(code, tokenRecord.salt);
    const tokenMatch =
      tokenCandidateHash.length === tokenRecord.hash.length &&
      crypto.timingSafeEqual(tokenCandidateHash, tokenRecord.hash);

    if (!tokenMatch) {
      return res.status(400).json({
        ok: false,
        error: 'Kode OTP salah. Periksa kembali 6 angka kode verifikasi Anda.',
      });
    }

    return res.json({
      ok: true,
      message: 'Kode OTP berhasil diverifikasi.',
    });
  });

  // Handler error global: dilarang membocorkan detail error server / stack trace ke browser
  app.use((err, _req, res, next) => {
    if (err) {
      const isCors = err?.message === 'CORS_DENIED';
      const isBadJson = err?.type === 'entity.parse.failed';
      return res.status(isCors ? 403 : isBadJson ? 400 : 500).json({
        ok: false,
        error: isCors
          ? 'Permintaan tidak diizinkan.'
          : isBadJson
            ? 'Format data yang dikirim tidak valid.'
            : 'Terjadi gangguan sementara pada layanan. Silakan coba beberapa saat lagi.',
      });
    }
    return next();
  });

  // Tangkap rute /api/* yang tidak terdaftar agar selalu membalas JSON bersih
  app.all('/api/*', (_req, res) => {
    res.status(404).json({
      ok: false,
      error: 'Layanan tidak ditemukan.',
    });
  });

  // Integrasi Vite Middleware (dev) atau Static Dist/Build (production VPS)
  if (!isServerless) {
    if (!IS_PROD) {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distPath = path.resolve(__dirname, 'dist');
      const buildPath = path.resolve(__dirname, 'build');
      const staticDir = fs.existsSync(distPath) ? distPath : buildPath;
      if (fs.existsSync(staticDir)) {
        app.use(express.static(staticDir));
        app.get('*', (_req, res) => {
          res.sendFile(path.join(staticDir, 'index.html'));
        });
      }
    }
  }

  return app;
}

export async function startServer() {
  const app = await createApp({ isServerless: false, enablePolling: true });
  return app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZonaSTREAM server aktif di http://0.0.0.0:${PORT}`);
  });
}

const isMainEntry =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === __filename;

if (isMainEntry && !IS_VERCEL) {
  startServer();
}

