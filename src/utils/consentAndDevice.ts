export type CookieConsentChoice = 'all' | 'essential';

export const COOKIE_CONSENT_KEY = 'zonastream_cookie_consent_v1';
export const COOKIE_CONSENT_EVENT = 'zonastream:consent-changed';

export interface DeviceTelemetry {
  device: 'HP' | 'Tablet' | 'Desktop';
  os: string;
  deviceModel: string;
  browser: string;
  screen: string;
  timezone: string;
}

export function getCookieConsent(): CookieConsentChoice | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    if (val === 'all' || val === 'essential') return val;
    return null;
  } catch {
    return null;
  }
}

export function setCookieConsent(choice: CookieConsentChoice): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COOKIE_CONSENT_KEY, choice);
  } catch {
    // Abaikan jika penyimpanan lokal dibatasi
  }
  window.dispatchEvent(new CustomEvent<CookieConsentChoice>(COOKIE_CONSENT_EVENT, { detail: choice }));
}

function parseOs(ua: string): string {
  const androidMatch = ua.match(/Android\s+([0-9._]+)/i);
  if (androidMatch) return `Android ${androidMatch[1].replace(/_/g, '.')}`;

  const iosMatch = ua.match(/(?:iPhone OS|CPU OS|CPU iPhone OS)\s+([0-9_]+)/i);
  if (iosMatch) return `iOS ${iosMatch[1].replace(/_/g, '.')}`;

  const winMatch = ua.match(/Windows NT\s+([0-9.]+)/i);
  if (winMatch) {
    const ver = winMatch[1];
    if (ver === '10.0') return 'Windows 10/11';
    if (ver === '6.3') return 'Windows 8.1';
    if (ver === '6.2') return 'Windows 8';
    if (ver === '6.1') return 'Windows 7';
    return `Windows NT ${ver}`;
  }

  const macMatch = ua.match(/Mac OS X\s+([0-9_]+)/i);
  if (macMatch) return `macOS ${macMatch[1].replace(/_/g, '.')}`;

  if (/CrOS/i.test(ua)) return 'ChromeOS';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Sistem Tidak Diketahui';
}

function parseDeviceModel(ua: string, device: 'HP' | 'Tablet' | 'Desktop'): string {
  if (/iPhone/i.test(ua)) return 'Apple iPhone';
  if (/iPad/i.test(ua)) return 'Apple iPad';
  if (/Macintosh/i.test(ua)) return 'Apple Mac';

  const androidModel = ua.match(/Android\s+[0-9._]+;\s*([^;)]+?)(?:\s+Build\/|[;)])/i);
  if (androidModel && androidModel[1]) {
    const cleaned = androidModel[1].trim();
    if (cleaned && cleaned.toLowerCase() !== 'k' && cleaned.length <= 40) {
      return cleaned;
    }
  }
  if (/Android/i.test(ua)) return device === 'Tablet' ? 'Tablet Android' : 'Ponsel Android';
  if (/Windows/i.test(ua)) return 'PC Windows';
  if (/CrOS/i.test(ua)) return 'Chromebook';
  if (/Linux/i.test(ua)) return 'PC Linux';
  return device === 'HP' ? 'Perangkat Mobile' : device === 'Tablet' ? 'Perangkat Tablet' : 'Komputer Desktop';
}

function parseBrowser(ua: string, isMobile: boolean): string {
  const edg = ua.match(/EdgA?\/([0-9]+)/i);
  if (edg) return `Edge${isMobile ? ' Mobile' : ''} ${edg[1]}`;

  const opr = ua.match(/(?:OPR|Opera)\/([0-9]+)/i);
  if (opr) return `Opera${isMobile ? ' Mobile' : ''} ${opr[1]}`;

  const samsung = ua.match(/SamsungBrowser\/([0-9]+)/i);
  if (samsung) return `Samsung Internet ${samsung[1]}`;

  const firefox = ua.match(/(?:Firefox|FxiOS)\/([0-9]+)/i);
  if (firefox) return `Firefox${isMobile ? ' Mobile' : ''} ${firefox[1]}`;

  const chrome = ua.match(/(?:Chrome|CriOS)\/([0-9]+)/i);
  if (chrome) return `Chrome${isMobile ? ' Mobile' : ''} ${chrome[1]}`;

  const safari = ua.match(/Version\/([0-9.]+).*Safari/i);
  if (safari) return `Safari${isMobile ? ' Mobile' : ''} ${safari[1].split('.')[0]}`;

  if (/Safari/i.test(ua)) return isMobile ? 'Safari Mobile' : 'Safari';
  return 'Browser Web';
}

export function collectDeviceTelemetry(): DeviceTelemetry {
  if (typeof window === 'undefined') {
    return {
      device: 'Desktop',
      os: 'Web',
      deviceModel: 'Komputer Desktop',
      browser: 'Browser Web',
      screen: '1280x720',
      timezone: 'Asia/Jakarta',
    };
  }

  const ua = navigator.userAgent || '';
  const isTablet =
    /iPad|Tablet|PlayBook|Silk/i.test(ua) ||
    (/Android/i.test(ua) && !/Mobile/i.test(ua)) ||
    (navigator.maxTouchPoints > 1 && /Macintosh/i.test(ua));
  const isPhone = !isTablet && (/Android|iPhone|iPod|Mobile|Opera Mini|IEMobile/i.test(ua) || window.innerWidth < 768);
  const device: 'HP' | 'Tablet' | 'Desktop' = isTablet ? 'Tablet' : isPhone ? 'HP' : 'Desktop';

  const screenW = Math.round(window.screen?.width || window.innerWidth || 0);
  const screenH = Math.round(window.screen?.height || window.innerHeight || 0);
  const screen = screenW > 0 && screenH > 0 ? `${screenW}x${screenH}` : 'Tidak diketahui';

  let timezone = 'Asia/Jakarta';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta';
  } catch {
    timezone = 'Asia/Jakarta';
  }

  return {
    device,
    os: parseOs(ua),
    deviceModel: parseDeviceModel(ua, device),
    browser: parseBrowser(ua, device !== 'Desktop'),
    screen,
    timezone,
  };
}
