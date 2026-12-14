export type SupportedLanguageCode = 'id' | 'en' | 'fr' | 'vi';

export interface LanguageOption {
  code: SupportedLanguageCode;
  label: string;
  nativeName: string;
  shortTag: string;
  region: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    code: 'id',
    label: 'Bahasa Indonesia',
    nativeName: 'Bahasa Indonesia',
    shortTag: 'ID',
    region: 'Indonesia',
  },
  {
    code: 'en',
    label: 'English',
    nativeName: 'English',
    shortTag: 'EN',
    region: 'International',
  },
  {
    code: 'fr',
    label: 'Français',
    nativeName: 'Français',
    shortTag: 'FR',
    region: 'France',
  },
  {
    code: 'vi',
    label: 'Tiếng Việt',
    nativeName: 'Tiếng Việt',
    shortTag: 'VI',
    region: 'Việt Nam',
  },
];

export const PROFILE_PRESET_AVATARS = [
  {
    label: 'Global Emerald',
    url:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#10b981"/><stop offset="100%" stop-color="#0284c7"/></linearGradient></defs><rect width="128" height="128" rx="64" fill="url(#g)"/><circle cx="64" cy="64" r="34" fill="none" stroke="#fff" stroke-width="5"/><ellipse cx="64" cy="64" rx="16" ry="34" fill="none" stroke="#fff" stroke-width="4.5"/><path d="M30 64h68M36 46h56M36 82h56" stroke="#fff" stroke-width="4.5"/></svg>`,
      ),
  },
  {
    label: 'Cinema Crimson',
    url:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e11d48"/><stop offset="100%" stop-color="#f97316"/></linearGradient></defs><rect width="128" height="128" rx="64" fill="url(#g)"/><polygon points="52,40 94,64 52,88" fill="#fff"/></svg>`,
      ),
  },
  {
    label: 'Neon Indigo',
    url:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#6366f1"/><stop offset="100%" stop-color="#a855f7"/></linearGradient></defs><rect width="128" height="128" rx="64" fill="url(#g)"/><path d="M64 30l8 22 24 2-19 15 6 23-19-13-19 13 6-23-19-15 24-2z" fill="#fff"/></svg>`,
      ),
  },
  {
    label: 'Gold Crown',
    url:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#dc2626"/></linearGradient></defs><rect width="128" height="128" rx="64" fill="url(#g)"/><path d="M32 82l8-34 24 18 24-18 8 34z" fill="#fff"/><rect x="32" y="86" width="64" height="8" rx="4" fill="#fff"/></svg>`,
      ),
  },
  {
    label: 'Obsidian Z',
    url:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#18181b"/><stop offset="100%" stop-color="#3f3f46"/></linearGradient></defs><rect width="128" height="128" rx="64" fill="url(#g)"/><text x="64" y="82" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="56" fill="#f97316">Z</text></svg>`,
      ),
  },
  {
    label: 'Ocean Wave',
    url:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#06b6d4"/><stop offset="100%" stop-color="#2563eb"/></linearGradient></defs><rect width="128" height="128" rx="64" fill="url(#g)"/><circle cx="64" cy="50" r="16" fill="#fff"/><path d="M36 92c4-16 14-24 28-24s24 8 28 24" fill="#fff"/></svg>`,
      ),
  },
];

export function isSupportedLanguage(code: string): code is SupportedLanguageCode {
  return code === 'id' || code === 'en' || code === 'fr' || code === 'vi';
}

export function normalizeUsernameInput(raw: string, fallbackSeed = 'user'): string {
  const cleaned = raw
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '');
  if (cleaned.length >= 3) {
    return cleaned.slice(0, 24);
  }
  const seed = fallbackSeed.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) || 'user';
  return `${cleaned || 'pengguna'}_${seed}`.slice(0, 24);
}

const PRESET_AVATAR_URL_SET = new Set(PROFILE_PRESET_AVATARS.map((a) => a.url));

export function validateAvatarUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (PRESET_AVATAR_URL_SET.has(trimmed)) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // invalid URL
  }
  return null;
}

export function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('INVALID_MIME'));
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      reject(new Error('FILE_TOO_LARGE'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('READ_FAILED'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('IMAGE_INVALID'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('CANVAS_FAILED'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        try {
          const webp = canvas.toDataURL('image/webp', 0.82);
          if (webp.startsWith('data:image/webp') && webp.length < 180_000) {
            resolve(webp);
            return;
          }
        } catch {
          // fallback to JPEG
        }
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function readStoredProfileAvatar(uid: string): string | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    return window.localStorage.getItem(`zonastream_avatar_user_${uid}`);
  } catch {
    return null;
  }
}

export function writeStoredProfileAvatar(uid: string, photoUrl: string) {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(`zonastream_avatar_user_${uid}`, photoUrl);
  } catch {
    // ignore storage quota errors
  }
}

export function readStoredProfileUsername(uid: string): string | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    return window.localStorage.getItem(`zonastream_username_${uid}`);
  } catch {
    return null;
  }
}

export function writeStoredProfileUsername(uid: string, username: string) {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(`zonastream_username_${uid}`, username);
  } catch {
    // ignore storage quota errors
  }
}
