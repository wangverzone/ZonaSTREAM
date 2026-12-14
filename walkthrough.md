# Security Summary

**Reviewed Files**: 178
**Issues Resolved**: 7

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Hardcoded API Key | `server.js` | 517 | A fallback TMDB API key literal was embedded directly in backend source code. | Medium | Needs Follow-Up | Removed the literal fallback key so `getTmdbApiKey()` strictly reads `process.env.TMDB_API_KEY`; set `TMDB_API_KEY` in environment variables for live TMDB syncing (curated fallback catalog remains active when unset). |
| Predictable Signing Fallback | `server.js` | 54 | OTP token signing fell back to a fixed static string literal when `OTP_SECRET` was unset. | High | Fixed | Replaced the static fallback string with a per-boot cryptographic secret (`EPHEMERAL_OTP_SECRET = crypto.randomBytes(32)`) and documented `OTP_SECRET=` in `.env.example`. |
| Production Script Policy | `server.js` | 314 | Helmet Content Security Policy included `'unsafe-eval'` unconditionally across environments. | Medium | Fixed | Restricted `'unsafe-eval'` to non-production development mode (`!IS_PROD`) so production builds enforce stricter script execution rules. |
| Outbound Redirects & Timeouts | `server.js` | 533 | Outbound TMDB and GeoIP `fetch` requests allowed automatic HTTP redirects without explicit redirect denial. | Medium | Fixed | Enforced `redirect: 'error'` and strict request timeouts (`AbortSignal.timeout(9000)` / `AbortController`) on `fetchTmdbUpstream` and `fetchJsonWithTimeout`. |
| Shared Bot Prompt State & Unthrottled Sync | `server.js` | 682 | A single global boolean tracked admin announcement input across chats, and `/api/telegram/webhook-sync` lacked rate limiting. | Low | Fixed | Replaced the global flag with per-admin `adminPromptState` entries expiring after 5 minutes, added `webhookSyncLimiter` (6 requests per 10 minutes), and throttled `?sync=1` health checks. |
| Blocklist Bypass on Polling & Analytics | `server.js` | 3057 | Blocked visitor sessions or IPs were rejected on `/api/cs/send` but could still poll `/api/cs/messages/:sessionId` or send `/api/analytics/ping`. | Low | Fixed | Enforced `blockedSessions` and `blockedIps` checks across `/api/analytics/ping` (line 3057) and `/api/cs/messages/:sessionId` (line 3313) returning HTTP `403`. |
| Avatar & Subtitle Input Hardening | `src/utils/profilePreferences.ts`, `src/components/elements/Dialogs.tsx` | 112, 162 | Profile avatar validation needed strict allowlisting against arbitrary SVG data URIs, and custom subtitle uploads lacked size limits and text sanitization. | Medium | Fixed | Restricted `data:image/svg+xml` avatars strictly to curated preset avatars (`PRESET_AVATAR_URL_SET`) while allowing verified raster base64/HTTPS images, sanitized subtitle labels via `sanitizePlainText`, enforced a 5 MB upload cap and `.vtt`/`.srt`/`.ass` whitelist, and revoked object URLs on unmount. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Dependency Audit | `bun.lock` | `bun audit` checked 431 packages with 0 known vulnerabilities found. |
| Path Validation & Session Safety | `server.js` | `normalizeSessionId` and strict TMDB endpoint path segments reject traversal characters (`..`, `%`, query characters) before querying state or proxying upstream requests. |
| Rate Limiting & Header Security | `server.js` | `express-rate-limit` limits OTP verification, Live Chat sends/polls, analytics pings, and webhook syncs; `helmet` applies security headers and frame/connect directives. |
| Firebase & Turnstile Integration | `src/lib/firebase.ts`, `server.js` | Firebase client configuration uses scoped public project identifiers enforced by Firebase Auth & Firestore rules, while Turnstile and Telegram secrets remain strictly on the server in `process.env`. |
| Safe Text Rendering | `src/utils/sanitize.ts`, `src/components/elements/LiveChatWidget.tsx` | All chat messages, track titles, and profile metadata render through React escaping and `sanitizePlainText` without raw HTML injection. |

---

## PoC Verification

### 1. Predictable OTP Token Signing Fallback
#### Summary
| Field | Value |
|---|---|
| Issue Type | Static Cryptographic Signing Fallback |
| Impact | High |
| Affected File | `server.js:54` |
| Test Scenario | `POST /api/otp/verify` with a forged HMAC-SHA256 token signed using the legacy hardcoded string when `OTP_SECRET` is unset |

#### How It Was Fixed
Removed the fixed literal fallback string `'zonastream-stateless-otp-v1'` and replaced it with a 32-byte cryptographic random secret generated at startup (`EPHEMERAL_OTP_SECRET = crypto.randomBytes(32)`) whenever `OTP_SECRET` or deployment environment secrets are not provided.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request with a forged OTP token reaches `/api/otp/verify` | Enters OTP token verification handler |
| 2 | `getOtpSigningKey()` at `server.js:56-67` reads `process.env` secrets or falls back to `EPHEMERAL_OTP_SECRET` (`server.js:54`) | Returns server-only random key |
| 3 | `crypto.timingSafeEqual` compares token signature against expected HMAC digest | **Handled Safely (HTTP 400 Rejected)** |

#### Conclusion
**Fix Verified** - Tokens forged using static source strings cannot match the server's cryptographic signing key even when `OTP_SECRET` is unconfigured.

---

### 2. Arbitrary SVG Data-URI Avatar Injection
#### Summary
| Field | Value |
|---|---|
| Issue Type | Permissive Avatar URL Validation |
| Impact | Medium |
| Affected File | `src/utils/profilePreferences.ts:112` |
| Test Scenario | User profile save attempt with `avatarUrl = "data:image/svg+xml,<svg onload=alert(1)>"` |

#### How It Was Fixed
Updated `validateAvatarUrl` so `data:image/svg+xml` URLs are rejected unless the string is an exact match in `PRESET_AVATAR_URL_SET` (the application's built-in SVG preset list). Custom uploaded images are restricted to raster formats (`png`, `jpeg`, `jpg`, `webp`, `gif`) via base64 or valid `http:`/`https:` URLs.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unverified `data:image/svg+xml,...` string is passed to `validateAvatarUrl(raw)` at `src/utils/profilePreferences.ts:112` | Trims input |
| 2 | Checked against `PRESET_AVATAR_URL_SET.has(trimmed)` (`line 115`) and raster regex `/^data:image\/(png\|jpeg\|jpg\|webp\|gif);base64,/i` (`line 118`) | Does not match preset set or raster MIME types |
| 3 | `new URL(trimmed)` check (`line 122`) rejects `data:` protocol because protocol is not `http:` or `https:` | **Handled Safely (Returns `null`, Rejected)** |

#### Conclusion
**Fix Verified** - Custom SVG data URIs containing embedded scripts are blocked by the allowlist check before saving or rendering.

---

### 3. Subtitle Upload File Validation & Label Sanitization
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unbounded File Upload & Unsanitized Track Label |
| Impact | Medium |
| Affected File | `src/components/elements/Dialogs.tsx:162` |
| Test Scenario | Upload a `12 MB` `.html` file renamed or submitted with label `<script>alert(1)</script>` |

#### How It Was Fixed
Added a 5 MB byte-size check (`MAX_SUBTITLE_FILE_BYTES`), a strict extension whitelist (`ALLOWED_SUB_EXTENSIONS` for `.vtt`, `.srt`, `.ass`), `sanitizePlainText(label, 60)` before adding tracks, and automatic `URL.revokeObjectURL` cleanup on unmount.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | File input triggers `handleFileChange` at `src/components/elements/Dialogs.tsx:162` | Reads selected file metadata |
| 2 | Checks `file.size > MAX_SUBTITLE_FILE_BYTES` (`line 167`) and `ALLOWED_SUB_EXTENSIONS.has(ext)` (`line 173`) | Oversized or non-subtitle files abort with error toast |
| 3 | Valid subtitle label passes through `sanitizePlainText(label, 60)` (`line 178`) before creating object URL | **Handled Safely (Stripped & Whitelisted)** |

#### Conclusion
**Fix Verified** - Non-subtitle files, oversized payloads, and HTML tags in custom track labels are blocked or stripped prior to entering ArtPlayer.

---

### 4. Outbound Request Redirect & Timeout Protection
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unconstrained Outbound Request Redirects |
| Impact | Medium |
| Affected File | `server.js:531` |
| Test Scenario | Upstream TMDB or GeoIP endpoint responding with a `302` redirect toward an unintended internal address |

#### How It Was Fixed
Added `redirect: 'error'` and explicit abort timeouts to `fetchTmdbUpstream` (`server.js:533-534`) and `fetchJsonWithTimeout` (`server.js:797-800`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Backend invokes `fetchTmdbUpstream` (`server.js:523`) or `fetchJsonWithTimeout` (`server.js:793`) | Sends HTTPS request to upstream host |
| 2 | Upstream returns HTTP redirect or hangs past timeout | Node `fetch` immediately aborts due to `redirect: 'error'` or `AbortSignal.timeout` |
| 3 | Route handler catches error and serves cached/fallback catalog without following redirects | **Handled Safely** |

#### Conclusion
**Fix Verified** - Upstream redirects are refused at the fetch layer and stalled connections abort cleanly within bounded timeouts.

---

### 5. Blocked Session Enforcement Across Polling & Analytics
#### Summary
| Field | Value |
|---|---|
| Issue Type | Incomplete Access Block Enforcement |
| Impact | Low |
| Affected File | `server.js:3057`, `server.js:3313` |
| Test Scenario | Visitor session blocked via Telegram Bot admin button attempts to call `GET /api/cs/messages/:sessionId` or `POST /api/analytics/ping` |

#### How It Was Fixed
Added checks against `blockedSessions` and `blockedIps` on `/api/analytics/ping` and `/api/cs/messages/:sessionId`, matching `/api/cs/send`, so blocked visitors immediately receive HTTP `403`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request from a blocked session ID or IP hits `/api/analytics/ping` (`line 3049`) or `/api/cs/messages/:sessionId` (`line 3307`) | Extracts normalized `sessionId` and `clientIp` |
| 2 | Evaluates `blockedSessions.has(...)` and `blockedIps.has(...)` (`line 3058` / `line 3313`) | Matches active block entry |
| 3 | Handler returns HTTP `403` JSON `{ ok: false, blocked: true }` | **Handled Safely (Access Denied)** |

#### Conclusion
**Fix Verified** - Sessions or IPs blocked by an admin in Telegram are denied across chat sending, chat polling, and analytics pings.
