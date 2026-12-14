import { useEffect, useRef } from 'react';
import Artplayer from 'artplayer';
import Hls from 'hls.js';
import { getSubtitleCssVars } from './playerStyles';
import { useSoraSettings } from '@/src/hooks/useLocalStorage';

type ArtPlayerOption = Omit<ConstructorParameters<typeof Artplayer>[0], 'container'> & {
  container?: string | HTMLDivElement;
};

interface ArtPlayerProps {
  option: ArtPlayerOption;
  getInstance?: (art: Artplayer) => void;
  className?: string;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onEnded?: () => void;
  startTime?: number;
}

export const ArtPlayer = ({
  option,
  getInstance,
  className,
  onTimeUpdate,
  onEnded,
  startTime = 0,
}: ArtPlayerProps) => {
  const artRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<Artplayer | null>(null);
  const lastSavedRef = useRef<number>(0);

  const {
    currentSubtitleFontColor,
    currentSubtitleFontSize,
    currentSubtitleBackgroundColor,
    currentSubtitleBackgroundOpacity,
    currentSubtitleWindowColor,
    currentSubtitleWindowOpacity,
    currentSubtitleTextEffects,
  } = useSoraSettings();

  useEffect(() => {
    if (!artRef.current) return;

    const art = new Artplayer({
      ...option,
      container: artRef.current,
      customType: {
        m3u8: (video: HTMLVideoElement, url: string, artInstance: Artplayer) => {
          if (Hls.isSupported()) {
            if ((artInstance as unknown as { hls?: Hls }).hls) {
              (artInstance as unknown as { hls?: Hls }).hls?.destroy();
            }
            const hls = new Hls();
            hls.loadSource(url);
            hls.attachMedia(video);
            (artInstance as unknown as { hls?: Hls }).hls = hls;
            artInstance.on('destroy', () => hls.destroy());
          } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
            video.src = url;
          }
        },
      },
    });

    instanceRef.current = art;

    if (startTime > 0) {
      art.once('ready', () => {
        art.seek = startTime;
      });
    }

    art.on('video:timeupdate', () => {
      const now = Date.now();
      if (now - lastSavedRef.current > 4000 && art.duration > 0) {
        lastSavedRef.current = now;
        onTimeUpdate?.(art.currentTime, art.duration);
      }
    });

    art.on('video:ended', () => {
      onEnded?.();
    });

    // Sora Keyboard Hotkeys
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable) {
        return;
      }
      if (!instanceRef.current) return;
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
    getInstance?.(art);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (art && art.destroy) {
        art.destroy(false);
      }
      instanceRef.current = null;
    };
    // Re-initialize when primary source URL changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [option.url]);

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
      className={`sora-artplayer-container relative h-full w-full overflow-hidden rounded-large bg-black ${className || ''}`}
    >
      <div ref={artRef} className="h-full w-full" />
    </div>
  );
};

export default ArtPlayer;
