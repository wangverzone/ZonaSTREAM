import { useCallback, useEffect, useRef, useState } from 'react';
import Artplayer from 'artplayer';
import Hls from 'hls.js';
import {
  RefreshCw,
  AlertTriangle,
  Type,
  Palette,
  Square,
  Sparkles,
  RotateCcw,
  X,
  Check,
  Captions,
} from 'lucide-react';
import {
  SUBTITLE_COLOR_MAP,
  getSubtitleCssVars,
} from './playerStyles';
import {
  listSubtitleBackgroundColor,
  listSubtitleBackgroundOpacity,
  listSubtitleFontColor,
  listSubtitleFontSize,
  listSubtitleTextEffects,
} from '@/src/constants/settings';
import { useSoraSettings } from '@/src/hooks/useLocalStorage';

type ArtPlayerOption = Omit<ConstructorParameters<typeof Artplayer>[0], 'container'> & {
  container?: string | HTMLDivElement;
};

type ArtplayerWithHls = Artplayer & { hls?: Hls };

interface ArtPlayerProps {
  option: ArtPlayerOption;
  getInstance?: (art: Artplayer) => void;
  className?: string;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onEnded?: () => void;
  startTime?: number;
  showSubtitleStyleButton?: boolean;
}

const COLOR_LABELS_ID: Record<string, string> = {
  White: 'Putih',
  Blue: 'Biru',
  Purple: 'Ungu',
  Green: 'Hijau',
  Yellow: 'Kuning',
  Red: 'Merah',
  Cyan: 'Sian',
  Pink: 'Merah Muda',
  Black: 'Hitam',
};

const EFFECT_LABELS_ID: Record<string, string> = {
  None: 'Polos',
  'Drop Shadow': 'Bayangan',
  Raised: 'Timbul',
  Depressed: 'Cekung',
  Outline: 'Garis Tepi',
};

const PANEL_FONT_SIZES = listSubtitleFontSize.filter((s) => s !== '300%');

function isHlsSource(url?: string, explicitType?: string): boolean {
  if (explicitType === 'm3u8' || explicitType === 'hls') return true;
  if (!url) return false;
  return /\.m3u8(\?|#|$)/i.test(url) || url.toLowerCase().includes('.m3u8');
}

function destroyArtHls(artInstance: Artplayer | null | undefined) {
  if (!artInstance) return;
  const typed = artInstance as ArtplayerWithHls;
  if (typed.hls) {
    try {
      typed.hls.destroy();
    } catch {
      // abaikan error cleanup
    }
    typed.hls = undefined;
  }
}

export const ArtPlayer = ({
  option,
  getInstance,
  className,
  onTimeUpdate,
  onEnded,
  startTime = 0,
  showSubtitleStyleButton = true,
}: ArtPlayerProps) => {
  const artRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<Artplayer | null>(null);
  const lastSavedRef = useRef<number>(0);
  const failedUrlsRef = useRef<Set<string>>(new Set());

  const onTimeUpdateRef = useRef(onTimeUpdate);
  const onEndedRef = useRef(onEnded);
  const getInstanceRef = useRef(getInstance);
  const qualityListRef = useRef(option.quality);
  const startTimeRef = useRef(startTime);

  onTimeUpdateRef.current = onTimeUpdate;
  onEndedRef.current = onEnded;
  getInstanceRef.current = getInstance;
  qualityListRef.current = option.quality;
  startTimeRef.current = startTime;

  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const [stylePanelOpen, setStylePanelOpen] = useState(false);
  const [subtitleVisible, setSubtitleVisible] = useState(true);

  const {
    currentSubtitleFontColor,
    currentSubtitleFontSize,
    currentSubtitleBackgroundColor,
    currentSubtitleBackgroundOpacity,
    currentSubtitleWindowColor,
    currentSubtitleWindowOpacity,
    currentSubtitleTextEffects,
    autoShowSubtitle,
    isAutoSize,
    isFastForward,
  } = useSoraSettings();

  const subtitleSettingsRef = useRef({
    setFontColor: currentSubtitleFontColor.set,
    setFontSize: currentSubtitleFontSize.set,
    setBgColor: currentSubtitleBackgroundColor.set,
    setBgOpacity: currentSubtitleBackgroundOpacity.set,
  });
  subtitleSettingsRef.current = {
    setFontColor: currentSubtitleFontColor.set,
    setFontSize: currentSubtitleFontSize.set,
    setBgColor: currentSubtitleBackgroundColor.set,
    setBgOpacity: currentSubtitleBackgroundOpacity.set,
  };

  const handleManualRetry = useCallback(() => {
    failedUrlsRef.current.clear();
    setPlaybackError(null);
    setRetryToken((n) => n + 1);
  }, []);

  const handleResetSubtitleStyle = useCallback(() => {
    currentSubtitleFontColor.set('White');
    currentSubtitleFontSize.set('100%');
    currentSubtitleBackgroundColor.set('Black');
    currentSubtitleBackgroundOpacity.set('0%');
    currentSubtitleWindowColor.set('Black');
    currentSubtitleWindowOpacity.set('0%');
    currentSubtitleTextEffects.set('Outline');
    const art = instanceRef.current;
    if (art) {
      art.notice.show = 'Gaya subtitle dikembalikan ke standar';
    }
  }, [
    currentSubtitleFontColor,
    currentSubtitleFontSize,
    currentSubtitleBackgroundColor,
    currentSubtitleBackgroundOpacity,
    currentSubtitleWindowColor,
    currentSubtitleWindowOpacity,
    currentSubtitleTextEffects,
  ]);

  const handleToggleSubtitleTrack = useCallback(() => {
    const art = instanceRef.current;
    if (!art) return;
    const nextState = !art.subtitle.show;
    art.subtitle.show = nextState;
    setSubtitleVisible(nextState);
    autoShowSubtitle.set(nextState);
    art.notice.show = nextState ? 'Subtitle diaktifkan' : 'Subtitle dinonaktifkan';
  }, [autoShowSubtitle]);

  useEffect(() => {
    if (!artRef.current) return;

    failedUrlsRef.current.clear();
    setPlaybackError(null);

    const tryFallbackSource = (artInstance: Artplayer, failedUrl: string) => {
      if (failedUrl) {
        failedUrlsRef.current.add(failedUrl);
      }
      const candidates = qualityListRef.current || [];
      const nextSource = candidates.find(
        (item) => item?.url && !failedUrlsRef.current.has(item.url),
      );

      if (nextSource?.url) {
        destroyArtHls(artInstance);
        const nextType = isHlsSource(nextSource.url) ? 'm3u8' : '';
        artInstance.type = nextType;
        artInstance.option.type = nextType;
        if (!nextType && artInstance.video) {
          artInstance.video.removeAttribute('src');
          artInstance.video.load();
        }
        artInstance.notice.show = `Beralih ke sumber ${nextSource.html || 'cadangan'}...`;
        artInstance.switchUrl(nextSource.url).catch(() => {
          tryFallbackSource(artInstance, nextSource.url);
        });
        return true;
      }

      setPlaybackError(
        'Gagal memuat aliran video HD. Periksa koneksi internet Anda lalu coba muat ulang.',
      );
      return false;
    };

    const mountHlsStream = (
      video: HTMLVideoElement,
      url: string,
      artInstance: Artplayer,
      useWorker = true,
    ) => {
      destroyArtHls(artInstance);

      if (Hls.isSupported()) {
        let networkRetries = 0;
        let mediaRetries = 0;

        let hls: Hls;
        try {
          hls = new Hls({
            enableWorker: useWorker,
            lowLatencyMode: false,
            backBufferLength: 30,
            maxBufferLength: 30,
            maxMaxBufferLength: 60,
            maxBufferSize: 60 * 1000 * 1000,
            startLevel: -1,
            capLevelToPlayerSize: true,
            abrEwmaDefaultEstimate: 5_000_000,
            fragLoadingTimeOut: 20000,
            manifestLoadingTimeOut: 15000,
            levelLoadingTimeOut: 15000,
            fragLoadingMaxRetry: 4,
            manifestLoadingMaxRetry: 3,
            levelLoadingMaxRetry: 3,
          });
        } catch {
          if (useWorker) {
            mountHlsStream(video, url, artInstance, false);
            return;
          }
          tryFallbackSource(artInstance, url);
          return;
        }

        hls.loadSource(url);
        hls.attachMedia(video);
        (artInstance as ArtplayerWithHls).hls = hls;

        hls.on(Hls.Events.FRAG_BUFFERED, () => {
          networkRetries = 0;
        });

        hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
          setPlaybackError(null);

          if (data.levels && data.levels.length > 1) {
            const byHeight = new Map<number, number>();
            data.levels.forEach((lvl, index) => {
              if (!lvl.height) return;
              const prevIdx = byHeight.get(lvl.height);
              if (
                prevIdx === undefined ||
                (lvl.bitrate || 0) > (data.levels[prevIdx]?.bitrate || 0)
              ) {
                byHeight.set(lvl.height, index);
              }
            });

            const sortedHeights = Array.from(byHeight.entries()).sort((a, b) => b[0] - a[0]);
            if (sortedHeights.length > 1) {
              const hlsSetting = {
                name: 'hls-quality',
                width: 210,
                html: 'Resolusi HLS',
                tooltip: 'Otomatis',
                selector: [
                  { default: true, html: 'Otomatis (Adaptif)', levelIndex: -1 },
                  ...sortedHeights.map(([height, levelIndex]) => ({
                    html:
                      height >= 1080
                        ? `${height}p Full HD`
                        : height >= 720
                          ? `${height}p HD`
                          : `${height}p`,
                    levelIndex,
                  })),
                ],
                onSelect: (item: { html: string; levelIndex?: number }) => {
                  if (typeof item.levelIndex === 'number') {
                    hls.currentLevel = item.levelIndex;
                  }
                  return item.levelIndex === -1 ? 'Otomatis' : item.html;
                },
              };

              if (artInstance.setting.find('hls-quality')) {
                artInstance.setting.update(hlsSetting);
              } else {
                artInstance.setting.add(hlsSetting);
              }
            }
          }

          if (artInstance.option.autoplay) {
            video.play().catch(() => {
              // Autoplay bisa diblokir kebijakan browser
            });
          }
        });

        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (!data.fatal) return;

          if (data.type === Hls.ErrorTypes.NETWORK_ERROR && networkRetries < 3) {
            networkRetries += 1;
            artInstance.notice.show = 'Koneksi tidak stabil, memuat ulang aliran HD...';
            hls.startLoad();
            return;
          }

          if (data.type === Hls.ErrorTypes.MEDIA_ERROR && mediaRetries < 2) {
            mediaRetries += 1;
            if (mediaRetries === 2) {
              hls.swapAudioCodec();
            }
            hls.recoverMediaError();
            return;
          }

          destroyArtHls(artInstance);
          tryFallbackSource(artInstance, url);
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = url;
      } else {
        tryFallbackSource(artInstance, url);
      }
    };

    const resolvedType = isHlsSource(option.url, option.type) ? 'm3u8' : option.type;

    const subtitleSettingEntries = [
      {
        name: 'subtitle-font-size',
        width: 210,
        html: 'Ukuran Subtitle',
        tooltip: currentSubtitleFontSize.value,
        selector: PANEL_FONT_SIZES.map((sz) => ({
          default: sz === currentSubtitleFontSize.value,
          html: sz,
          value: sz,
        })),
        onSelect: (item: { html: string; value?: string }) => {
          if (item.value) subtitleSettingsRef.current.setFontSize(item.value);
          return item.html;
        },
      },
      {
        name: 'subtitle-font-color',
        width: 210,
        html: 'Warna Subtitle',
        tooltip: COLOR_LABELS_ID[currentSubtitleFontColor.value] || currentSubtitleFontColor.value,
        selector: listSubtitleFontColor.map((col) => ({
          default: col === currentSubtitleFontColor.value,
          html: COLOR_LABELS_ID[col] || col,
          value: col,
        })),
        onSelect: (item: { html: string; value?: string }) => {
          if (item.value) subtitleSettingsRef.current.setFontColor(item.value);
          return item.html;
        },
      },
      {
        name: 'subtitle-bg-opacity',
        width: 210,
        html: 'Latar Subtitle',
        tooltip: currentSubtitleBackgroundOpacity.value,
        selector: listSubtitleBackgroundOpacity.map((op) => ({
          default: op === currentSubtitleBackgroundOpacity.value,
          html: op === '0%' ? 'Transparan (0%)' : `Latar ${op}`,
          value: op,
        })),
        onSelect: (item: { html: string; value?: string }) => {
          if (item.value) subtitleSettingsRef.current.setBgOpacity(item.value);
          return item.value || item.html;
        },
      },
    ];

    const mergedSettings = [
      ...(option.settings || []),
      ...subtitleSettingEntries,
    ];

    const art = new Artplayer({
      playsInline: true,
      gesture: true,
      lock: true,
      autoSize: isAutoSize.value,
      fastForward: isFastForward.value,
      hotkey: false,
      ...option,
      settings: mergedSettings,
      type: resolvedType,
      container: artRef.current,
      moreVideoAttr: {
        playsInline: true,
        preload: 'auto',
        ...option.moreVideoAttr,
      },
      customType: {
        ...option.customType,
        m3u8: (video: HTMLVideoElement, url: string, artInstance: Artplayer) => {
          mountHlsStream(video, url, artInstance);
        },
        hls: (video: HTMLVideoElement, url: string, artInstance: Artplayer) => {
          mountHlsStream(video, url, artInstance);
        },
      },
    });

    art.video.setAttribute('webkit-playsinline', 'true');
    art.video.setAttribute('x5-playsinline', 'true');

    // Tambahkan tombol kontrol "Gaya Subtitle (Aa)" langsung ke bilah kontrol ArtPlayer
    if (showSubtitleStyleButton) {
      art.controls.add({
        name: 'subtitle-style',
        position: 'right',
        index: 15,
        tooltip: 'Gaya & Warna Subtitle',
        html: '<span style="display:inline-flex;align-items:center;gap:4px;padding:0 6px;height:22px;border-radius:6px;border:1px solid rgba(255,255,255,0.28);background:rgba(225,29,72,0.22);font-size:11px;font-weight:800;letter-spacing:0.02em;color:#fff;">Aa</span>',
        click: () => {
          setStylePanelOpen((prev) => !prev);
        },
      });
    }

    instanceRef.current = art;
    setSubtitleVisible(Boolean(art.subtitle?.show));

    art.once('ready', () => {
      if (startTimeRef.current > 0) {
        art.seek = startTimeRef.current;
      }
      setSubtitleVisible(Boolean(art.subtitle?.show));
    });

    art.on('subtitleShow', (show: unknown) => {
      setSubtitleVisible(Boolean(show));
    });

    art.on('video:canplay', () => {
      setPlaybackError(null);
    });

    art.on('video:error', () => {
      const activeHls = (art as ArtplayerWithHls).hls;
      if (!activeHls) {
        tryFallbackSource(art, art.url);
      }
    });

    art.on('restart', (nextUrl: string) => {
      setPlaybackError(null);
      if (isHlsSource(nextUrl)) {
        if (art.type !== 'm3u8') {
          art.type = 'm3u8';
          mountHlsStream(art.video, nextUrl, art);
        }
      } else {
        destroyArtHls(art);
        if (art.setting.find('hls-quality')) {
          art.setting.remove('hls-quality');
        }
        if (art.type === 'm3u8' || art.type === 'hls') {
          art.type = '';
          art.video.src = nextUrl;
        }
      }
    });

    art.on('video:timeupdate', () => {
      const now = Date.now();
      if (now - lastSavedRef.current > 4000 && art.duration > 0) {
        lastSavedRef.current = now;
        onTimeUpdateRef.current?.(art.currentTime, art.duration);
      }
    });

    art.on('video:ended', () => {
      onEndedRef.current?.();
    });

    art.on('destroy', () => {
      destroyArtHls(art);
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStylePanelOpen(false);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }
      if (!instanceRef.current) return;
      const isVisible =
        Boolean(artRef.current?.offsetParent) || art.fullscreen || art.fullscreenWeb;
      if (!isVisible) return;

      const key = e.key.toLowerCase();
      switch (key) {
        case ' ':
        case 'k':
          e.preventDefault();
          art.toggle();
          break;
        case 'f':
          art.fullscreen = !art.fullscreen;
          break;
        case 'm':
          art.muted = !art.muted;
          break;
        case 'c':
          art.subtitle.show = !art.subtitle.show;
          setSubtitleVisible(Boolean(art.subtitle.show));
          break;
        case 'arrowright':
        case 'l':
          art.forward = 10;
          break;
        case 'arrowleft':
        case 'j':
          art.backward = 10;
          break;
        case 'arrowup':
          e.preventDefault();
          art.volume = Math.min(1, art.volume + 0.1);
          break;
        case 'arrowdown':
          e.preventDefault();
          art.volume = Math.max(0, art.volume - 0.1);
          break;
        default:
          if (/^[0-9]$/.test(key) && art.duration > 0) {
            art.seek = (Number(key) / 10) * art.duration;
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    getInstanceRef.current?.(art);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      destroyArtHls(art);
      if (art && art.destroy) {
        art.destroy(false);
      }
      instanceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [option.url, retryToken]);

  useEffect(() => {
    const art = instanceRef.current;
    if (!art) return;
    if (typeof option.muted === 'boolean') {
      art.muted = option.muted;
    }
    if (typeof option.loop === 'boolean' && art.video) {
      art.video.loop = option.loop;
    }
  }, [option.muted, option.loop]);

  useEffect(() => {
    const art = instanceRef.current;
    if (!art) return;
    if (isAutoSize.value) {
      art.autoSize();
    }
  }, [isAutoSize.value]);

  const subtitleVars = getSubtitleCssVars({
    fontColor: currentSubtitleFontColor.value,
    fontSize: currentSubtitleFontSize.value,
    backgroundColor: currentSubtitleBackgroundColor.value,
    backgroundOpacity: currentSubtitleBackgroundOpacity.value,
    windowColor: currentSubtitleWindowColor.value,
    windowOpacity: currentSubtitleWindowOpacity.value,
    textEffect: currentSubtitleTextEffects.value,
  });

  return (
    <div
      style={subtitleVars}
      className={`sora-artplayer-container custom-player-subtitle custom-player-layer-auto-playback custom-player-contextmenus custom-player-notice-inner custom-player-volume-control custom-player-layer-lock custom-player-progress-tip custom-mini-player-hover relative h-full w-full overflow-hidden rounded-large bg-black ${className || ''}`}
    >
      <div ref={artRef} className="h-full w-full" />

      {/* Panel Pengaturan Ukuran Font, Warna Teks & Latar Subtitle Langsung di Pemutar */}
      {stylePanelOpen ? (
        <div
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-label="Pengaturan Tampilan Subtitle"
          className="absolute bottom-12 right-2 z-40 flex max-h-[calc(100%-64px)] w-[min(calc(100%-16px),390px)] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#09090F]/95 text-white shadow-[0_24px_70px_rgba(0,0,0,0.9)] backdrop-blur-2xl sm:bottom-14 sm:right-3"
        >
          {/* Header Panel */}
          <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#E11D48] to-[#F97316] text-white">
                <Captions className="h-3.5 w-3.5" />
              </span>
              <div>
                <p className="text-xs font-bold text-white">Gaya &amp; Tampilan Subtitle</p>
                <p className="text-[10px] text-zinc-400">Tersimpan otomatis ke preferensi pemutar</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleToggleSubtitleTrack}
                className={`cursor-pointer rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                  subtitleVisible
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10'
                }`}
              >
                {subtitleVisible ? 'Sub: ON' : 'Sub: OFF'}
              </button>
              <button
                type="button"
                onClick={handleResetSubtitleStyle}
                title="Kembalikan ke standar"
                aria-label="Reset gaya subtitle"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-zinc-300 transition hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setStylePanelOpen(false)}
                aria-label="Tutup panel subtitle"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-zinc-300 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Pratinjau Langsung */}
          <div className="border-b border-white/[0.08] bg-gradient-to-r from-[#14141F] via-[#0B0B12] to-[#17111A] px-3.5 py-2.5 text-center">
            <span
              className="inline-block rounded px-2 py-0.5 font-semibold transition-all"
              style={{
                color: 'var(--art-subtitle-color)',
                fontSize: `clamp(11px, calc(14px * ${parseInt(currentSubtitleFontSize.value, 10) / 100 || 1}), 24px)`,
                backgroundColor: 'var(--art-subtitle-bg-color)',
                textShadow: 'var(--art-subtitle-text-shadow)',
              }}
            >
              Contoh Teks Subtitle ZonaSTREAM
            </span>
          </div>

          {/* Isi Kontrol Penuh Tombol */}
          <div className="flex-1 space-y-3.5 overflow-y-auto p-3.5 text-xs">
            {/* Ukuran Font */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-300">
                <span className="flex items-center gap-1.5">
                  <Type className="h-3.5 w-3.5 text-[#FB7185]" />
                  Ukuran Font
                </span>
                <span className="tabular-nums text-amber-300">{currentSubtitleFontSize.value}</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
                {PANEL_FONT_SIZES.map((sz) => {
                  const active = currentSubtitleFontSize.value === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      aria-pressed={active}
                      onClick={() => currentSubtitleFontSize.set(sz)}
                      className={`h-7 cursor-pointer rounded-lg border text-[11px] font-bold tabular-nums transition ${
                        active
                          ? 'border-[#F97316] bg-gradient-to-r from-[#E11D48] to-[#F97316] text-white shadow-sm'
                          : 'border-white/12 bg-white/[0.04] text-zinc-300 hover:border-white/30 hover:text-white'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Warna Teks */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-300">
                <span className="flex items-center gap-1.5">
                  <Palette className="h-3.5 w-3.5 text-[#FB7185]" />
                  Warna Teks
                </span>
                <span className="text-zinc-400">
                  {COLOR_LABELS_ID[currentSubtitleFontColor.value] || currentSubtitleFontColor.value}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {listSubtitleFontColor.map((colorName) => {
                  const rgb = SUBTITLE_COLOR_MAP[colorName] || '255, 255, 255';
                  const active = currentSubtitleFontColor.value === colorName;
                  const isLight = colorName === 'White' || colorName === 'Yellow' || colorName === 'Cyan';
                  return (
                    <button
                      key={colorName}
                      type="button"
                      title={COLOR_LABELS_ID[colorName] || colorName}
                      aria-label={`Warna teks ${COLOR_LABELS_ID[colorName] || colorName}`}
                      aria-pressed={active}
                      onClick={() => currentSubtitleFontColor.set(colorName)}
                      style={{ backgroundColor: `rgb(${rgb})` }}
                      className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border transition hover:scale-105 ${
                        active
                          ? 'scale-105 border-white ring-2 ring-[#F97316] ring-offset-1 ring-offset-[#09090F]'
                          : 'border-white/25'
                      }`}
                    >
                      {active ? (
                        <Check className={`h-3.5 w-3.5 ${isLight ? 'text-black' : 'text-white'}`} />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Warna & Transparansi Latar Belakang */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-300">
                <span className="flex items-center gap-1.5">
                  <Square className="h-3.5 w-3.5 text-[#FB7185]" />
                  Latar Belakang Subtitle
                </span>
                <span className="text-zinc-400">
                  {COLOR_LABELS_ID[currentSubtitleBackgroundColor.value] ||
                    currentSubtitleBackgroundColor.value}{' '}
                  ({currentSubtitleBackgroundOpacity.value})
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {listSubtitleBackgroundColor.map((bgName) => {
                  const rgb = SUBTITLE_COLOR_MAP[bgName] || '0, 0, 0';
                  const active = currentSubtitleBackgroundColor.value === bgName;
                  const isLight = bgName === 'White' || bgName === 'Yellow' || bgName === 'Cyan';
                  return (
                    <button
                      key={bgName}
                      type="button"
                      title={COLOR_LABELS_ID[bgName] || bgName}
                      aria-label={`Warna latar ${COLOR_LABELS_ID[bgName] || bgName}`}
                      aria-pressed={active}
                      onClick={() => {
                        currentSubtitleBackgroundColor.set(bgName);
                        if (currentSubtitleBackgroundOpacity.value === '0%') {
                          currentSubtitleBackgroundOpacity.set('75%');
                        }
                      }}
                      style={{ backgroundColor: `rgb(${rgb})` }}
                      className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border transition hover:scale-105 ${
                        active
                          ? 'scale-105 border-white ring-2 ring-[#F97316] ring-offset-1 ring-offset-[#09090F]'
                          : 'border-white/25'
                      }`}
                    >
                      {active ? (
                        <Check className={`h-3.5 w-3.5 ${isLight ? 'text-black' : 'text-white'}`} />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {listSubtitleBackgroundOpacity.map((op) => {
                  const active = currentSubtitleBackgroundOpacity.value === op;
                  return (
                    <button
                      key={op}
                      type="button"
                      aria-pressed={active}
                      onClick={() => currentSubtitleBackgroundOpacity.set(op)}
                      className={`h-7 cursor-pointer rounded-lg border text-[11px] font-bold tabular-nums transition ${
                        active
                          ? 'border-[#F97316] bg-[#E11D48]/25 text-white'
                          : 'border-white/12 bg-white/[0.04] text-zinc-300 hover:border-white/30 hover:text-white'
                      }`}
                    >
                      {op === '0%' ? 'Mati' : op}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Efek Tepi Teks */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
                <Sparkles className="h-3.5 w-3.5 text-[#FB7185]" />
                <span>Efek Tepi Teks</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                {listSubtitleTextEffects.map((ef) => {
                  const active = currentSubtitleTextEffects.value === ef;
                  return (
                    <button
                      key={ef}
                      type="button"
                      aria-pressed={active}
                      onClick={() => currentSubtitleTextEffects.set(ef)}
                      className={`h-7 cursor-pointer rounded-lg border px-1.5 text-[10px] font-bold transition ${
                        active
                          ? 'border-[#F97316] bg-[#F97316]/25 text-amber-100'
                          : 'border-white/12 bg-white/[0.04] text-zinc-300 hover:border-white/30 hover:text-white'
                      }`}
                    >
                      {EFFECT_LABELS_ID[ef] || ef}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {playbackError ? (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#050507]/90 p-5 text-center backdrop-blur-md">
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-rose-500/35 bg-rose-500/15 text-rose-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <p className="max-w-sm text-xs font-medium text-zinc-200 sm:text-sm">{playbackError}</p>
          <button
            type="button"
            onClick={handleManualRetry}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D48] to-[#F97316] px-4 py-2 text-xs font-bold text-white shadow-lg transition hover:brightness-110"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Muat Ulang Video
          </button>
        </div>
      ) : null}
    </div>
  );
};

export default ArtPlayer;
