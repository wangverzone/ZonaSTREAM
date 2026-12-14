/**
 * Utilitas sanitasi input sisi klien untuk mencegah injeksi HTML/XSS
 * dan membersihkan karakter kontrol sebelum diproses atau dikirim ke server.
 */

const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const HTML_TAGS_RE = /<[^>]*>/g;
const DANGEROUS_PROTOCOL_RE = /\b(?:javascript|vbscript|data):/gi;

export function sanitizePlainText(input: string, maxLength = 500): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(CONTROL_CHARS_RE, '')
    .replace(HTML_TAGS_RE, '')
    .replace(/[<>]/g, '')
    .replace(DANGEROUS_PROTOCOL_RE, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeSearchQuery(input: string, maxLength = 120): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(CONTROL_CHARS_RE, '')
    .replace(HTML_TAGS_RE, '')
    .replace(/[<>"'`\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizePersonName(input: string, maxLength = 80): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(CONTROL_CHARS_RE, '')
    .replace(HTML_TAGS_RE, '')
    .replace(/[<>"'`{}[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeEmailInput(input: string): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(CONTROL_CHARS_RE, '')
    .replace(/[<>"'`\s]/g, '')
    .toLowerCase()
    .slice(0, 254);
}
