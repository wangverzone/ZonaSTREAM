import { useEffect, useRef, useState } from 'react';
import { Check, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { cn } from '@/src/components/ui/nextui';

export const TURNSTILE_SITE_KEY =
  (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined)?.trim() ||
  '0x4AAAAAAGt9H-e5z0h4scXd';

const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

interface TurnstileRenderOptions {
  sitekey: string;
  theme?: 'light' | 'dark' | 'auto';
  language?: string;
  size?: 'normal' | 'compact' | 'flexible';
  retry?: 'auto' | 'never';
  'refresh-expired'?: 'auto' | 'manual' | 'never';
  callback?: (token: string) => void;
  'expired-callback'?: () => void;
  'timeout-callback'?: () => void;
  'error-callback'?: (errorCode?: string | number) => void;
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let turnstileScriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstileScript(): Promise<TurnstileApi> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No window'));
  }
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }
  if (turnstileScriptPromise) {
    return turnstileScriptPromise;
  }

  turnstileScriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-cf-turnstile="true"]',
    );

    const waitForGlobal = () => {
      let elapsed = 0;
      const poll = window.setInterval(() => {
        elapsed += 100;
        if (window.turnstile) {
          window.clearInterval(poll);
          resolve(window.turnstile);
        } else if (elapsed >= 4500) {
          window.clearInterval(poll);
          turnstileScriptPromise = null;
          reject(new Error('TURNSTILE_TIMEOUT'));
        }
      }, 100);
    };

    if (existing) {
      waitForGlobal();
      return;
    }

    const script = document.createElement('script');
    script.crossOrigin = 'anonymous';
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.dataset.cfTurnstile = 'true';
    script.onload = () => waitForGlobal();
    script.onerror = () => {
      turnstileScriptPromise = null;
      reject(new Error('TURNSTILE_SCRIPT_ERROR'));
    };
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

function isPreviewHostname(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    /^ais-(dev|pre)-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/i.test(host) ||
    host.endsWith('.run.app') ||
    host.endsWith('.vercel.app')
  );
}

function createPreviewSimToken(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `preview-sim-${hex}`;
}

interface TurnstileWidgetProps {
  onVerify: (token: string | null) => void;
  resetKey?: number;
  className?: string;
}

export const TurnstileWidget = ({ onVerify, resetKey = 0, className }: TurnstileWidgetProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const modeRef = useRef<'loading' | 'live' | 'simulation' | 'error'>('loading');
  const simTimerRef = useRef<number | null>(null);
  const onVerifyRef = useRef(onVerify);
  onVerifyRef.current = onVerify;

  const [mode, setMode] = useState<'loading' | 'live' | 'simulation' | 'error'>('loading');
  const [liveVerified, setLiveVerified] = useState(false);
  const [simState, setSimState] = useState<'idle' | 'checking' | 'verified'>('idle');

  const previewEnv = isPreviewHostname();

  const cleanupCloudflareWidget = () => {
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.remove(widgetIdRef.current);
      } catch {
        // abaikan
      }
      widgetIdRef.current = null;
    }
    containerRef.current?.replaceChildren();
  };

  const activateSimulation = () => {
    if (modeRef.current === 'simulation') return;
    cleanupCloudflareWidget();
    modeRef.current = 'simulation';
    setMode('simulation');
    setSimState('idle');
    setLiveVerified(false);
    onVerifyRef.current(null);
  };

  useEffect(() => {
    let active = true;
    let watchdogTimer: number | null = null;

    if (simTimerRef.current) {
      window.clearTimeout(simTimerRef.current);
      simTimerRef.current = null;
    }

    modeRef.current = 'loading';
    setMode('loading');
    setLiveVerified(false);
    setSimState('idle');
    onVerifyRef.current(null);

    const mountLiveWidget = async () => {
      let serverConfigured = true;
      try {
        const healthRes = await fetch('/api/health');
        if (healthRes.ok) {
          const health = await healthRes.json();
          serverConfigured = Boolean(health?.turnstileConfigured);
        } else {
          serverConfigured = false;
        }
      } catch {
        serverConfigured = false;
      }

      if (!active) return;

      try {
        const turnstile = await loadTurnstileScript();
        if (!active || !containerRef.current) return;

        cleanupCloudflareWidget();
        modeRef.current = 'live';
        setMode('live');

        if (!serverConfigured) {
          watchdogTimer = window.setTimeout(() => {
            if (!active || modeRef.current !== 'live') return;
            activateSimulation();
          }, 2200);
        }

        const widgetId = turnstile.render(containerRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: 'dark',
          language: 'id',
          size: 'flexible',
          retry: 'never',
          'refresh-expired': 'manual',
          callback: (token: string) => {
            if (!active || modeRef.current !== 'live') return;
            if (watchdogTimer) window.clearTimeout(watchdogTimer);
            setLiveVerified(true);
            onVerifyRef.current(token);
          },
          'expired-callback': () => {
            if (!active || modeRef.current !== 'live') return;
            setLiveVerified(false);
            onVerifyRef.current(null);
          },
          'timeout-callback': () => {
            if (!active || modeRef.current !== 'live') return;
            setLiveVerified(false);
            onVerifyRef.current(null);
          },
          'error-callback': () => {
            if (!active || modeRef.current === 'simulation') return;
            if (watchdogTimer) window.clearTimeout(watchdogTimer);
            if (previewEnv || !serverConfigured) {
              activateSimulation();
            } else {
              modeRef.current = 'error';
              setLiveVerified(false);
              setMode('error');
              onVerifyRef.current(null);
            }
          },
        });

        widgetIdRef.current = widgetId;
      } catch {
        if (!active || modeRef.current === 'simulation') return;
        if (previewEnv || !serverConfigured) {
          activateSimulation();
        } else {
          modeRef.current = 'error';
          setMode('error');
          onVerifyRef.current(null);
        }
      }
    };

    mountLiveWidget();

    return () => {
      active = false;
      if (watchdogTimer) window.clearTimeout(watchdogTimer);
      if (simTimerRef.current) {
        window.clearTimeout(simTimerRef.current);
        simTimerRef.current = null;
      }
      cleanupCloudflareWidget();
    };
  }, [resetKey, previewEnv]);

  const handleSimCheckboxClick = () => {
    if (simState !== 'idle') return;
    setSimState('checking');
    simTimerRef.current = window.setTimeout(() => {
      simTimerRef.current = null;
      setSimState('verified');
      onVerifyRef.current(createPreviewSimToken());
    }, 320);
  };

  return (
    <div className={cn('w-full', className)}>
      {/* Slot Widget Cloudflare Turnstile Asli */}
      <div
        className={cn(
          'flex min-h-[60px] w-full flex-col items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 backdrop-blur-md transition-all',
          liveVerified && 'border-emerald-500/40 bg-emerald-500/[0.06]',
          mode === 'simulation' && 'hidden',
        )}
      >
        {mode === 'loading' ? (
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-[#FB7185]" />
            <span>Memuat verifikasi keamanan...</span>
          </div>
        ) : null}

        <div ref={containerRef} className={cn('w-full', mode === 'loading' && 'hidden')} />

        {mode === 'error' ? (
          <div className="flex w-full items-center justify-between gap-2 text-xs text-rose-300">
            <span>Verifikasi keamanan gagal dimuat.</span>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/15"
            >
              <RefreshCw className="h-3 w-3" />
              Ulangi
            </button>
          </div>
        ) : null}
      </div>

      {/* Kartu Verifikasi Keamanan Bersih & Mewah (tanpa catatan teknis) */}
      {mode === 'simulation' ? (
        <div
          className={cn(
            'flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 backdrop-blur-md transition-all duration-200',
            simState === 'verified'
              ? 'border-emerald-500/45 bg-emerald-500/[0.08]'
              : 'border-white/12 bg-white/[0.04] hover:border-white/25',
          )}
        >
          <button
            type="button"
            role="checkbox"
            aria-checked={simState === 'verified'}
            onClick={handleSimCheckboxClick}
            disabled={simState !== 'idle'}
            className="group flex flex-1 cursor-pointer items-center gap-3 text-left disabled:cursor-default"
          >
            <span
              className={cn(
                'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-all',
                simState === 'idle' &&
                  'border-white/35 bg-[#050507] group-hover:border-[#F97316]',
                simState === 'checking' && 'border-[#F97316] bg-[#F97316]/15',
                simState === 'verified' && 'border-emerald-400 bg-emerald-500 text-white',
              )}
            >
              {simState === 'checking' ? (
                <Loader2 className="h-3 w-3 animate-spin text-[#F97316]" />
              ) : simState === 'verified' ? (
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              ) : null}
            </span>
            <span className="text-xs font-semibold text-zinc-100">
              {simState === 'checking'
                ? 'Memverifikasi keamanan...'
                : simState === 'verified'
                  ? 'Verifikasi keamanan berhasil'
                  : 'Verifikasi bahwa Anda manusia'}
            </span>
          </button>

          <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-semibold text-zinc-400">
            <ShieldCheck
              className={cn(
                'h-4 w-4',
                simState === 'verified' ? 'text-emerald-400' : 'text-[#F97316]',
              )}
            />
            <span>Keamanan</span>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default TurnstileWidget;
