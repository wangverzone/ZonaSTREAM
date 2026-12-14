export const CS_SESSION_STORAGE_KEY = 'zonastream_cs_session_id_v1';
export const CS_MESSAGES_STORAGE_KEY = 'zonastream_cs_messages_v1';
export const CS_MESSAGES_UPDATED_EVENT = 'zonastream:cs-messages-updated';

export interface CsChatMessage {
  id: string;
  sender: 'user' | 'admin' | 'system';
  senderName?: string;
  category?: string;
  text: string;
  createdAt: string;
}

export function getOrCreateCsSessionId(): string {
  if (typeof window === 'undefined') return 'ZS-0001';
  try {
    const existing = window.localStorage.getItem(CS_SESSION_STORAGE_KEY);
    if (existing && /^ZS-[A-Z0-9]{4,12}$/.test(existing)) {
      return existing;
    }
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    const rand = new Uint8Array(6);
    if (window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(rand);
      for (let i = 0; i < 6; i++) suffix += chars[rand[i] % chars.length];
    } else {
      for (let i = 0; i < 6; i++) suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    const generated = `ZS-${suffix}`;
    window.localStorage.setItem(CS_SESSION_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `ZS-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  }
}

export function loadCachedCsMessages(): CsChatMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CS_MESSAGES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CsChatMessage[]) : [];
  } catch {
    return [];
  }
}

export function saveCachedCsMessages(messages: CsChatMessage[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CS_MESSAGES_STORAGE_KEY, JSON.stringify(messages.slice(-100)));
  } catch {
    // abaikan jika penyimpanan lokal penuh
  }
}

export function notifyCsMessagesUpdated() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(CS_MESSAGES_UPDATED_EVENT));
}
