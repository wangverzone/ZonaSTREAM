import { useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  updateProfile,
} from 'firebase/auth';
import { toast } from 'sonner';
import { ShieldCheck, Mail, Lock, User, KeyRound, ArrowLeft, Sparkles, Clock } from 'lucide-react';
import { Button, Divider, Input, cn } from '@/src/components/ui/nextui';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/src/components/elements/Dialog';
import { auth, googleProvider } from '@/src/lib/firebase';
import { useAuthStore } from '@/src/store/layoutStore';
import { useSiteStatusStore } from '@/src/store/siteStatusStore';
import { TurnstileWidget } from '@/src/components/auth/TurnstileWidget';
import { fetchTrending } from '@/src/services/tmdb';
import { sanitizeEmailInput, sanitizePersonName } from '@/src/utils/sanitize';

let cachedCollagePosters: string[] | null = null;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* Fallback local simulation store (dipakai hanya jika backend Express tidak aktif di preview statis) */
interface LocalSimOtpRecord {
  code: string;
  expiresAt: number;
  attempts: number;
  maxAttempts: number;
}
const localSimStore = new Map<string, LocalSimOtpRecord>();
const localSimRate = new Map<string, number[]>();

function generateClientOtp(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

function mapFirebaseError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau kata sandi salah. Silakan periksa kembali.';
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan masuk menggunakan akun tersebut.';
    case 'auth/weak-password':
      return 'Kata sandi terlalu lemah. Gunakan minimal 6 karakter.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.';
    case 'auth/popup-closed-by-user':
      return 'Jendela masuk Google ditutup sebelum selesai.';
    case 'auth/popup-blocked':
      return 'Pop-up Google diblokir oleh peramban. Izinkan pop-up lalu coba lagi.';
    case 'auth/unauthorized-domain':
      return 'Masuk dengan Google sedang tidak tersedia di alamat ini. Silakan masuk atau daftar menggunakan Email & Kata Sandi.';
    case 'auth/operation-not-allowed':
      return 'Metode masuk ini belum tersedia saat ini. Silakan gunakan Email & Kata Sandi.';
    case 'auth/network-request-failed':
      return 'Gagal terhubung ke server autentikasi. Periksa koneksi internet Anda.';
    default:
      return 'Terjadi kesalahan autentikasi. Silakan periksa email/kata sandi atau daftar akun baru terlebih dahulu.';
  }
}

interface AuthPanelProps {
  initialTab?: 'sign-in' | 'sign-up';
  onSuccess?: () => void;
}

export const AuthPanel = ({ initialTab = 'sign-in', onSuccess }: AuthPanelProps) => {
  const { setUser } = useAuthStore();
  const registrationOpen = useSiteStatusStore((s) => s.registrationOpen);
  const [tab, setTab] = useState<'sign-in' | 'sign-up'>(initialTab);
  const [step, setStep] = useState<'form' | 'otp'>('form');

  // Form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // OTP state
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpMode, setOtpMode] = useState<'email' | 'simulation'>('email');
  const [simCode, setSimCode] = useState<string | null>(null);
  const [otpToken, setOtpToken] = useState<string | null>(null);
  const [isLocalFallback, setIsLocalFallback] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [attemptsLeft, setAttemptsLeft] = useState<number | null>(5);
  const [otpInvalidated, setOtpInvalidated] = useState(false);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Cloudflare Turnstile state
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [showResendTurnstile, setShowResendTurnstile] = useState(false);
  const isTurnstileVerified = Boolean(turnstileToken);

  const resetTurnstile = () => {
    setTurnstileToken(null);
    setTurnstileResetKey((prev) => prev + 1);
  };

  useEffect(() => {
    setTab(initialTab);
    setStep('form');
    setErrorMsg('');
    setShowResendTurnstile(false);
    setTurnstileToken(null);
    setTurnstileResetKey((prev) => prev + 1);
  }, [initialTab]);

  // Countdown timer untuk masa berlaku OTP (5 menit)
  useEffect(() => {
    if (step !== 'otp' || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, secondsLeft]);

  // Cooldown tombol kirim ulang OTP
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const resetOtpInputs = () => {
    setOtpDigits(['', '', '', '', '', '']);
    window.setTimeout(() => otpRefs.current[0]?.focus(), 40);
  };

  /* ─── Masuk dengan Google ─────────────────────────────────────────────── */
  const handleGoogleSignIn = async () => {
    if (!turnstileToken) {
      setErrorMsg('Centang verifikasi keamanan di atas terlebih dahulu.');
      return;
    }
    setErrorMsg('');
    setGoogleLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const u = result.user;
      setUser({
        id: u.uid,
        email: u.email || '',
        name: u.displayName || u.email?.split('@')[0] || 'Pengguna ZonaSTREAM',
        photoURL: u.photoURL,
        emailVerified: u.emailVerified,
        provider: 'google',
        createdAt: u.metadata.creationTime,
      });
      toast.success(`Selamat datang, ${u.displayName || 'Penonton'}!`);
      onSuccess?.();
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const isTopWindow = typeof window !== 'undefined' && window.self === window.top;
      if (code === 'auth/popup-blocked' && isTopWindow) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch {
          // lanjut ke pesan error standar
        }
      }
      const msg = mapFirebaseError(err);
      setErrorMsg(msg);
      toast.error(msg, { id: 'auth-google-error' });
    } finally {
      setGoogleLoading(false);
    }
  };

  /* ─── Masuk dengan Email & Kata Sandi ─────────────────────────────────── */
  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!turnstileToken) {
      setErrorMsg('Centang verifikasi keamanan di atas terlebih dahulu.');
      return;
    }
    const normalizedEmail = sanitizeEmailInput(email);
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      setErrorMsg('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Kata sandi minimal terdiri dari 6 karakter.');
      return;
    }

    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
      const u = cred.user;
      setUser({
        id: u.uid,
        email: u.email || normalizedEmail,
        name: u.displayName || normalizedEmail.split('@')[0],
        photoURL: u.photoURL,
        emailVerified: u.emailVerified,
        provider: 'password',
        createdAt: u.metadata.creationTime,
      });
      toast.success(`Berhasil masuk sebagai ${u.displayName || normalizedEmail}`);
      onSuccess?.();
    } catch (err) {
      const msg = mapFirebaseError(err);
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  /* ─── Kirim OTP 6 Angka (Verifikasi Turnstile + Backend Express + Fallback Preview) ─── */
  const requestOtpCode = async (
    targetEmail: string,
    targetName: string,
    tokenOverride?: string | null,
  ) => {
    const activeToken = tokenOverride ?? turnstileToken;
    if (!activeToken) {
      setErrorMsg('Centang verifikasi keamanan di atas terlebih dahulu.');
      return false;
    }

    setErrorMsg('');
    setOtpInvalidated(false);
    setLoading(true);

    try {
      const res = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: targetEmail,
          name: targetName,
          turnstileToken: activeToken,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('BACKEND_UNAVAILABLE');
      }

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || data.message || 'Gagal mengirim kode verifikasi.');
        if (data.turnstileFailed) {
          resetTurnstile();
        }
        return false;
      }

      setTurnstileToken(null);
      setShowResendTurnstile(false);

      const isSimMode =
        data.mode === 'simulation' || data.mode === 'preview' || Boolean(data.simulationOtp);
      setIsLocalFallback(false);
      setOtpMode(isSimMode ? 'simulation' : 'email');
      setSimCode(data.simulationOtp || null);
      setOtpToken(typeof data.otpToken === 'string' ? data.otpToken : null);
      setSecondsLeft(data.expiresInSeconds || 300);
      setAttemptsLeft(5);
      setResendCooldown(30);
      setStep('otp');
      resetOtpInputs();

      if (isSimMode) {
        toast.info('Kode verifikasi 6 angka telah siap digunakan.');
      } else {
        toast.success(`Kode verifikasi 6 angka telah dikirim ke ${targetEmail}`);
      }
      return true;
    } catch {
      const now = Date.now();
      const history = (localSimRate.get(targetEmail) || []).filter((ts) => now - ts < 10 * 60 * 1000);
      if (history.length >= 3) {
        setErrorMsg(
          'Batas maksimal 3 permintaan kode per 10 menit telah tercapai. Silakan tunggu beberapa menit.',
        );
        return false;
      }
      history.push(now);
      localSimRate.set(targetEmail, history);

      const code = generateClientOtp();
      localSimStore.set(targetEmail, {
        code,
        expiresAt: now + 5 * 60 * 1000,
        attempts: 0,
        maxAttempts: 5,
      });

      setTurnstileToken(null);
      setShowResendTurnstile(false);
      setIsLocalFallback(true);
      setOtpMode('simulation');
      setSimCode(code);
      setOtpToken(null);
      setSecondsLeft(300);
      setAttemptsLeft(5);
      setResendCooldown(30);
      setStep('otp');
      resetOtpInputs();
      toast.info('Kode verifikasi 6 angka telah siap digunakan.');
      return true;
    } finally {
      setLoading(false);
    }
  };

  /* ─── Daftar Langkah 1: Validasi & Minta OTP ──────────────────────────── */
  const handleSignUpStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!registrationOpen) {
      setErrorMsg('Pendaftaran akun baru sedang ditutup sementara oleh Admin.');
      return;
    }

    if (!turnstileToken) {
      setErrorMsg('Centang verifikasi keamanan di atas terlebih dahulu.');
      return;
    }

    const cleanName = sanitizePersonName(name, 80);
    const normalizedEmail = sanitizeEmailInput(email);

    if (cleanName.length < 2) {
      setErrorMsg('Nama lengkap minimal terdiri dari 2 karakter.');
      return;
    }
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      setErrorMsg('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Kata sandi minimal terdiri dari 6 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    await requestOtpCode(normalizedEmail, cleanName, turnstileToken);
  };

  /* ─── Daftar Langkah 2: Verifikasi OTP 6 Angka → Buat Akun Firebase ──── */
  const handleVerifyOtpAndRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const normalizedEmail = sanitizeEmailInput(email);
    const code = otpDigits.join('').replace(/\D/g, '').slice(0, 6);

    if (!/^\d{6}$/.test(code)) {
      setErrorMsg('Masukkan lengkap 6 angka kode verifikasi OTP.');
      return;
    }
    if (secondsLeft <= 0) {
      setErrorMsg('Kode OTP sudah kedaluwarsa. Silakan kirim ulang kode baru.');
      setOtpInvalidated(true);
      return;
    }

    setLoading(true);
    try {
      let verified = false;

      if (isLocalFallback) {
        const record = localSimStore.get(normalizedEmail);
        if (!record) {
          setErrorMsg('Kode OTP tidak ditemukan atau sudah hangus. Minta kode baru.');
          setOtpInvalidated(true);
          return;
        }
        if (Date.now() > record.expiresAt) {
          localSimStore.delete(normalizedEmail);
          setErrorMsg('Kode OTP telah kedaluwarsa (lebih dari 5 menit). Minta kode baru.');
          setOtpInvalidated(true);
          return;
        }
        if (record.code !== code) {
          record.attempts += 1;
          const remaining = record.maxAttempts - record.attempts;
          if (remaining <= 0) {
            localSimStore.delete(normalizedEmail);
            setAttemptsLeft(0);
            setOtpInvalidated(true);
            setErrorMsg(
              'Salah memasukkan OTP sebanyak 5 kali. Kode langsung hangus, silakan minta kode baru.',
            );
          } else {
            setAttemptsLeft(remaining);
            setErrorMsg(`Kode OTP salah. Sisa percobaan: ${remaining} kali.`);
          }
          return;
        }
        localSimStore.delete(normalizedEmail);
        verified = true;
      } else {
        const res = await fetch('/api/otp/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: normalizedEmail, code, otpToken }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || data.message || 'Kode OTP tidak valid.');
          const remaining = data.remainingAttempts ?? data.attemptsRemaining;
          if (typeof remaining === 'number') {
            setAttemptsLeft(remaining);
          }
          if (
            data.expired ||
            data.code === 'OTP_LOCKED' ||
            data.code === 'OTP_EXPIRED' ||
            data.code === 'OTP_NOT_FOUND'
          ) {
            setOtpInvalidated(true);
          }
          return;
        }
        verified = true;
      }

      if (!verified) return;

      // OTP lolos verifikasi -> Buat akun asli di Firebase Auth
      const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
      const cleanName = sanitizePersonName(name, 80);
      if (cleanName) {
        await updateProfile(cred.user, { displayName: cleanName });
      }
      setUser({
        id: cred.user.uid,
        email: cred.user.email || normalizedEmail,
        name: cleanName || normalizedEmail.split('@')[0],
        photoURL: cred.user.photoURL,
        emailVerified: true,
        provider: 'password',
        createdAt: cred.user.metadata.creationTime,
      });

      toast.success('Verifikasi OTP berhasil! Akun ZonaSTREAM Anda telah aktif.');
      onSuccess?.();
    } catch (err) {
      const msg = mapFirebaseError(err);
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  /* ─── Handler Input 6 Kotak OTP ───────────────────────────────────────── */
  const handleOtpChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }

    if (cleaned.length > 1) {
      const next = ['', '', '', '', '', ''];
      cleaned
        .slice(0, 6)
        .split('')
        .forEach((ch, idx) => {
          next[idx] = ch;
        });
      setOtpDigits(next);
      const focusIdx = Math.min(5, cleaned.length - 1);
      otpRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = cleaned;
    setOtpDigits(next);
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleFillSimulationCode = () => {
    if (!simCode || simCode.length !== 6) return;
    setOtpDigits(simCode.split(''));
    otpRefs.current[5]?.focus();
  };

  /* ─── Render Langkah Verifikasi OTP 6 Angka ──────────────────────────── */
  if (step === 'otp') {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setStep('form');
              setErrorMsg('');
              setShowResendTurnstile(false);
              resetTurnstile();
            }}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/80 transition hover:bg-white/[0.1]"
            aria-label="Kembali ke formulir"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h3 className="text-lg font-bold text-white">Verifikasi Kode OTP 6 Angka</h3>
            <p className="text-xs text-white/60">
              Kode dikirim ke <span className="font-semibold text-white">{email.trim()}</span>
            </p>
          </div>
        </div>

        {/* Kode Verifikasi Cepat (saat SMTP belum aktif) */}
        {otpMode === 'simulation' && simCode ? (
          <div className="flex flex-col gap-2 rounded-xl border border-white/12 bg-white/[0.04] p-3.5 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                <Sparkles className="h-3.5 w-3.5 text-[#F97316]" />
                Kode Verifikasi Anda
              </span>
              <button
                type="button"
                onClick={handleFillSimulationCode}
                className="cursor-pointer rounded-lg bg-gradient-to-r from-[#E11D48]/25 to-[#F97316]/25 px-2.5 py-1 text-[11px] font-bold text-[#FDBA74] transition hover:brightness-125"
              >
                Isi Otomatis
              </button>
            </div>
            <div className="flex items-center justify-center rounded-lg bg-black/50 py-2 font-mono text-2xl font-extrabold tracking-[0.35em] text-white tabular-nums">
              {simCode}
            </div>
          </div>
        ) : null}

        <form onSubmit={handleVerifyOtpAndRegister} className="flex flex-col gap-4">
          <div className="flex items-center justify-between text-xs text-white/65">
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#FB7185]" />
              Masa berlaku:{' '}
              <strong className={secondsLeft <= 60 ? 'text-rose-400' : 'text-white'}>
                {formatClock(secondsLeft)}
              </strong>
            </span>
            {attemptsLeft !== null ? (
              <span>
                Sisa percobaan: <strong className="text-white">{attemptsLeft}/5</strong>
              </span>
            ) : null}
          </div>

          {/* 6 Kotak Input OTP */}
          <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
            {otpDigits.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => {
                  otpRefs.current[idx] = el;
                }}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={digit}
                disabled={otpInvalidated || loading}
                onChange={(e) => handleOtpChange(idx, e.target.value)}
                onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                aria-label={`Digit OTP ke-${idx + 1}`}
                className={cn(
                  'h-12 w-full rounded-medium border bg-[#09090B] text-center font-mono text-xl font-extrabold text-white outline-none transition-all sm:h-14',
                  digit
                    ? 'border-[#E11D48] shadow-[0_0_16px_rgba(225,29,72,0.28)]'
                    : 'border-white/15 focus:border-[#F97316]',
                  otpInvalidated && 'opacity-45',
                )}
              />
            ))}
          </div>

          {errorMsg ? (
            <div className="rounded-medium border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300">
              {errorMsg}
            </div>
          ) : null}

          <Button
            type="submit"
            fullWidth
            size="lg"
            isDisabled={loading || otpInvalidated || otpDigits.join('').length < 6}
            className="bg-gradient-to-r from-[#E11D48] to-[#F97316] font-bold text-white shadow-[0_10px_28px_rgba(225,29,72,0.38)]"
          >
            {loading ? 'Memverifikasi & Membuat Akun...' : 'Verifikasi & Buat Akun'}
          </Button>

          <div className="flex items-center justify-between text-xs text-white/60">
            <span>Belum menerima kode?</span>
            <button
              type="button"
              disabled={resendCooldown > 0 || loading}
              onClick={() => {
                if (turnstileToken) {
                  requestOtpCode(email.trim().toLowerCase(), name.trim(), turnstileToken);
                } else {
                  setShowResendTurnstile(true);
                  setTurnstileResetKey((prev) => prev + 1);
                }
              }}
              className="cursor-pointer font-semibold text-[#FB7185] hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              {resendCooldown > 0
                ? `Kirim ulang dalam ${resendCooldown}d`
                : 'Kirim Ulang Kode OTP'}
            </button>
          </div>

          {showResendTurnstile ? (
            <div className="flex flex-col gap-2 rounded-medium border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[11px] font-medium text-white/75">
                Centang verifikasi keamanan di bawah untuk mengirim ulang kode:
              </p>
              <TurnstileWidget
                resetKey={turnstileResetKey}
                onVerify={(token) => {
                  setTurnstileToken(token);
                  if (token) {
                    requestOtpCode(email.trim().toLowerCase(), name.trim(), token);
                  }
                }}
              />
            </div>
          ) : null}
        </form>
      </div>
    );
  }

  /* ─── Render Formulir Masuk / Daftar ─────────────────────────────────── */
  return (
    <div className="flex flex-col gap-4">
      {/* Switcher Tab Masuk / Daftar */}
      <div className="grid grid-cols-2 rounded-large border border-white/10 bg-[#09090B]/90 p-1">
        <button
          type="button"
          onClick={() => {
            setTab('sign-in');
            setErrorMsg('');
            resetTurnstile();
          }}
          className={cn(
            'cursor-pointer rounded-medium py-2 text-sm font-bold transition-all',
            tab === 'sign-in'
              ? 'bg-gradient-to-r from-[#E11D48] to-[#F97316] text-white shadow-md'
              : 'text-white/60 hover:text-white',
          )}
        >
          Masuk
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('sign-up');
            setErrorMsg('');
            resetTurnstile();
          }}
          className={cn(
            'cursor-pointer rounded-medium py-2 text-sm font-bold transition-all',
            tab === 'sign-up'
              ? 'bg-gradient-to-r from-[#E11D48] to-[#F97316] text-white shadow-md'
              : 'text-white/60 hover:text-white',
          )}
        >
          Daftar Akun
        </button>
      </div>

      {/* Form Email */}
      <form
        onSubmit={tab === 'sign-in' ? handleSignInSubmit : handleSignUpStart}
        className="flex flex-col gap-3.5"
      >
        {tab === 'sign-up' ? (
          <Input
            label="Nama Lengkap"
            placeholder="Contoh: Arga Pratama"
            value={name}
            onValueChange={setName}
            variant="bordered"
            required
            startContent={<User className="h-4 w-4 text-white/45" />}
          />
        ) : null}

        <Input
          type="email"
          label="Alamat Email"
          placeholder="nama@email.com"
          value={email}
          onValueChange={setEmail}
          variant="bordered"
          required
          startContent={<Mail className="h-4 w-4 text-white/45" />}
        />

        <Input
          type="password"
          label="Kata Sandi"
          placeholder="Minimal 6 karakter"
          value={password}
          onValueChange={setPassword}
          variant="bordered"
          required
          startContent={<Lock className="h-4 w-4 text-white/45" />}
        />

        {tab === 'sign-up' ? (
          <Input
            type="password"
            label="Konfirmasi Kata Sandi"
            placeholder="Ulangi kata sandi Anda"
            value={confirmPassword}
            onValueChange={setConfirmPassword}
            variant="bordered"
            required
            startContent={<KeyRound className="h-4 w-4 text-white/45" />}
          />
        ) : null}

        {/* Widget Verifikasi Keamanan */}
        <TurnstileWidget
          resetKey={turnstileResetKey}
          onVerify={(token) => {
            setTurnstileToken(token);
            if (token && errorMsg.toLowerCase().includes('verifikasi keamanan')) {
              setErrorMsg('');
            }
          }}
        />

        {errorMsg ? (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-200">
            {errorMsg}
          </div>
        ) : null}

        {tab === 'sign-up' && !registrationOpen ? (
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/12 px-3.5 py-2.5 text-xs font-medium text-amber-200">
            Pendaftaran akun baru sedang ditutup sementara oleh Admin. Silakan masuk dengan akun yang
            sudah terdaftar.
          </div>
        ) : null}

        {tab === 'sign-up' ? (
          <div className="flex items-start gap-2 rounded-medium border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-[11px] text-white/65">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FB7185]" />
            <span>
              Pendaftaran akun baru dilindungi verifikasi keamanan &amp; kode 6 angka yang berlaku
              selama 5 menit.
            </span>
          </div>
        ) : null}

        <Button
          type="submit"
          fullWidth
          size="lg"
          isDisabled={
            loading ||
            googleLoading ||
            !isTurnstileVerified ||
            (tab === 'sign-up' && !registrationOpen)
          }
          className="mt-0.5 bg-gradient-to-r from-[#E11D48] to-[#F97316] font-bold text-white shadow-[0_10px_28px_rgba(225,29,72,0.38)] hover:brightness-110"
        >
          {loading
            ? tab === 'sign-in'
              ? 'Sedang Masuk...'
              : 'Mengirim Kode Verifikasi...'
            : tab === 'sign-in'
              ? 'Masuk ke ZonaSTREAM'
              : 'Kirim Kode Verifikasi'}
        </Button>
      </form>

      <div className="flex items-center gap-3">
        <Divider className="flex-1 bg-white/10" />
        <span className="text-[11px] font-medium uppercase tracking-wider text-white/45">
          atau lanjutkan dengan
        </span>
        <Divider className="flex-1 bg-white/10" />
      </div>

      {/* Tombol Masuk dengan Google */}
      <button
        type="button"
        disabled={googleLoading || loading || !isTurnstileVerified}
        onClick={handleGoogleSignIn}
        title={
          !isTurnstileVerified
            ? 'Centang verifikasi keamanan terlebih dahulu'
            : 'Masuk dengan Google'
        }
        className="flex h-11 w-full cursor-pointer items-center justify-center gap-3 rounded-medium border border-white/15 bg-white/[0.05] px-4 text-sm font-semibold text-white transition-all hover:border-white/30 hover:bg-white/[0.1] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-white/15 disabled:hover:bg-white/[0.05]"
      >
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
          />
        </svg>
        <span>{googleLoading ? 'Menghubungkan ke Google...' : 'Lanjutkan dengan Google'}</span>
      </button>

      {!isTurnstileVerified ? (
        <p className="-mt-2 text-center text-[11px] text-white/45">
          Centang verifikasi keamanan di atas untuk melanjutkan.
        </p>
      ) : null}
    </div>
  );
};

/* ─── Kolase Poster Sinematik untuk Panel Kiri Split-Screen ─────────────────── */
const CollagePosterTile = ({ src, offset }: { src?: string; offset: boolean }) => {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={cn(
        'h-44 overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-[#181822] via-[#101018] to-[#09090E]',
        offset && 'translate-y-6',
      )}
    >
      {src && !failed ? (
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="h-full w-full bg-gradient-to-br from-[#E11D48]/18 via-[#12121A] to-[#F97316]/12" />
      )}
    </div>
  );
};

export const AuthCinemaShowcase = () => {
  const [posters, setPosters] = useState<string[]>(() => cachedCollagePosters || []);

  useEffect(() => {
    if (cachedCollagePosters && cachedCollagePosters.length >= 6) return;
    let active = true;
    fetchTrending('all', 'day').then((res) => {
      if (!active) return;
      const urls = res.items
        .map((item) => item.posterPath || item.backdropPath || '')
        .filter((u) => u.startsWith('https://image.tmdb.org/'))
        .slice(0, 6);
      if (urls.length > 0) {
        cachedCollagePosters = urls;
        setPosters(urls);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const slots = Array.from({ length: 6 }, (_, i) => posters[i]);

  return (
    <div className="relative hidden w-[44%] shrink-0 flex-col justify-between overflow-hidden border-r border-white/[0.08] bg-[#050507] p-7 md:flex">
      {/* Angled Dark Poster Collage */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 grid -rotate-6 grid-cols-2 gap-3 opacity-50"
      >
        {slots.map((src, idx) => (
          <CollagePosterTile key={`collage-${idx}-${src || 'empty'}`} src={src} offset={idx % 2 === 1} />
        ))}
      </div>

      {/* Cinematic Dark Vignette & Crimson Aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050507] via-[#050507]/78 to-[#050507]/50"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#E11D48]/25 blur-[90px]"
      />

      {/* Brand Wordmark */}
      <div className="relative z-10">
        <span className="font-display text-2xl font-extrabold tracking-tight text-white">
          Zona
          <span className="bg-gradient-to-r from-[#E11D48] to-[#F97316] bg-clip-text text-transparent">
            STREAM
          </span>
        </span>
      </div>

      {/* Editorial Cinema Copy */}
      <div className="relative z-10 flex flex-col gap-3">
        <h3 className="text-balance text-2xl font-extrabold leading-tight tracking-tight text-white">
          Bioskop Pribadi Tanpa Batas.
        </h3>
        <p className="text-xs leading-relaxed text-zinc-300/90">
          Nikmati koleksi Film Bioskop, Serial TV, Anime, dan Donghua dalam kualitas 4K Ultra HD
          dengan pilihan server tercepat dan sinkronisasi Daftar Tonton.
        </p>
        <div className="mt-1 flex flex-col gap-1.5 border-t border-white/10 pt-3 text-[11px] font-medium text-zinc-300">
          <span>4K Ultra HD • Dolby Atmos • Sub Indo</span>
          <span>Update Episode Setiap Hari • Tanpa Iklan Mengganggu</span>
        </div>
      </div>
    </div>
  );
};

/* ─── Global Split-Screen Luxury Cinema Auth Modal ─────────────────────────── */
export const AuthModal = () => {
  const { isAuthModalOpen, authModalTab, closeAuthModal } = useAuthStore();

  return (
    <Dialog open={isAuthModalOpen} onOpenChange={(open) => !open && closeAuthModal()}>
      <DialogContent className="max-h-[92dvh] w-[calc(100vw-24px)] max-w-[820px] overflow-hidden rounded-2xl border border-white/12 bg-[#0B0B10]/95 p-0 shadow-[0_30px_100px_rgba(0,0,0,0.92)] backdrop-blur-2xl">
        <div className="flex max-h-[92dvh] w-full flex-col md:flex-row">
          {/* Sisi Kiri: Kolase Poster Anime/Film Sinematik */}
          <AuthCinemaShowcase />

          {/* Sisi Kanan: Formulir Kaca Mewah */}
          <div className="flex flex-1 flex-col overflow-y-auto bg-gradient-to-b from-white/[0.03] to-transparent p-5 sm:p-6">
            <DialogHeader className="text-left">
              <div className="mb-1 flex items-center gap-2 md:hidden">
                <span className="font-display text-lg font-extrabold tracking-tight text-white">
                  Zona
                  <span className="bg-gradient-to-r from-[#E11D48] to-[#F97316] bg-clip-text text-transparent">
                    STREAM
                  </span>
                </span>
              </div>
              <DialogTitle className="text-xl font-extrabold tracking-tight text-white">
                {authModalTab === 'sign-up' ? 'Buat Akun ZonaSTREAM' : 'Selamat Datang Kembali'}
              </DialogTitle>
              <DialogDescription className="text-xs text-zinc-400">
                Masuk untuk menyinkronkan profil, riwayat tontonan, dan daftar tonton Anda.
              </DialogDescription>
            </DialogHeader>

            <div className="mt-3.5">
              <AuthPanel initialTab={authModalTab} onSuccess={closeAuthModal} />
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AuthModal;
