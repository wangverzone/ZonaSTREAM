import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type Artplayer from 'artplayer';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { Button, Chip, cn } from '@/src/components/ui/nextui';
import { AspectRatio } from '@/src/components/elements/Primitives';
import { ArtPlayer } from '@/src/components/elements/player/ArtPlayer';
import { AddSubtitleDialog, SearchSubtitleDialog } from '@/src/components/elements/Dialogs';
import { usePlayerState } from '@/src/store/player/usePlayerState';
import { useWatchHistory } from '@/src/store/history/useWatchHistory';
import { useSoraSettings } from '@/src/hooks/useLocalStorage';
import { useMediaQuery } from '@/src/hooks/useHelpers';
import ExpandIcon from '@/src/assets/icons/ExpandIcon';
import PlayIcon from '@/src/assets/icons/PlayIcon';
import PauseIcon from '@/src/assets/icons/PauseIcon';

export const GlobalPlayer = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isSm = useMediaQuery('(max-width: 650px)');

  const {
    shouldShowPlayer,
    setShouldShowPlayer,
    isMini,
    setIsMini,
    playerData,
    setPlayerData,
    subtitleSelector,
    updateSubtitleSelector,
  } = usePlayerState();

  const { upsertHistory } = useWatchHistory();
  const {
    isAutoSize,
    isAutoPlay,
    isAutoMini,
    isLoop,
    isMuted,
    isPicInPic,
    isScreenshot,
    isMiniProgressBar,
    isAutoPlayback,
    isAutoPlayNextEpisode,
    isShowSkipOpEdButton,
    isAutoSkipOpEd,
    isFastForward,
    autoShowSubtitle,
  } = useSoraSettings();

  const artInstanceRef = useRef<Artplayer | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [skipPrompt, setSkipPrompt] = useState<{ text: string; end: number } | null>(null);
  const [addSubOpen, setAddSubOpen] = useState(false);
  const [searchSubOpen, setSearchSubOpen] = useState(false);

  const isWatchRoute = location.pathname.endsWith('/watch');
  const startTimeParam = Number(searchParams.get('t') || 0);

  useEffect(() => {
    if (!shouldShowPlayer || !playerData) return;
    if (isWatchRoute) {
      setIsMini(false);
    } else {
      setIsMini(true);
    }
  }, [isWatchRoute, shouldShowPlayer, playerData, setIsMini]);

  const primarySource = playerData?.sources?.[0];
  const defaultSub = playerData?.subtitles?.[0];

  const artOption = useMemo(() => {
    if (!playerData || !primarySource) return null;

    const qualityList = playerData.sources.map((src, idx) => ({
      default: idx === 0,
      html: src.quality || `Server ${idx + 1}`,
      url: src.url,
    }));

    const subList = [
      { html: 'Nonaktif', url: '' },
      ...(playerData.subtitles || []).map((s, idx) => ({
        default: autoShowSubtitle.value && idx === 0,
        html: s.lang,
        url: s.url,
      })),
      ...subtitleSelector,
    ];

    return {
      url: primarySource.url,
      poster: playerData.posterPlayer,
      title: playerData.titlePlayer,
      volume: 0.85,
      isLive: false,
      muted: isMuted.value,
      autoplay: isAutoPlay.value,
      pip: isPicInPic.value,
      autoSize: isAutoSize.value,
      autoMini: isAutoMini.value,
      fastForward: isFastForward.value,
      lock: true,
      gesture: true,
      screenshot: isScreenshot.value,
      setting: true,
      loop: isLoop.value,
      flip: true,
      playbackRate: true,
      aspectRatio: true,
      fullscreen: true,
      fullscreenWeb: true,
      subtitleOffset: true,
      miniProgressBar: isMiniProgressBar.value,
      mutex: true,
      backdrop: true,
      playsInline: true,
      autoPlayback: isAutoPlayback.value,
      airplay: true,
      theme: '#E11D48',
      quality: qualityList,
      subtitle:
        defaultSub && autoShowSubtitle.value
          ? {
              url: defaultSub.url,
              type: 'vtt',
              encoding: 'utf-8',
              escape: true,
            }
          : undefined,
      settings: [
        {
          width: 220,
          html: 'Subtitle',
          tooltip: autoShowSubtitle.value && defaultSub ? defaultSub.lang : 'Nonaktif',
          selector: subList,
          onSelect: (item: { html: string; url?: string }) => {
            const art = artInstanceRef.current;
            if (!art) return item.html;
            if (!item.url) {
              art.subtitle.show = false;
            } else {
              art.subtitle.switch(item.url, { name: item.html });
              art.subtitle.show = true;
            }
            return item.html;
          },
        },
      ],
      highlight:
        playerData.highlights?.map((h) => ({
          time: h.start,
          text: h.text,
        })) || [],
    };
  }, [
    playerData,
    primarySource,
    defaultSub,
    subtitleSelector,
    isAutoSize.value,
    isAutoMini.value,
    isFastForward.value,
    isMuted.value,
    isAutoPlay.value,
    isPicInPic.value,
    isScreenshot.value,
    isLoop.value,
    isMiniProgressBar.value,
    isAutoPlayback.value,
    autoShowSubtitle.value,
  ]);

  const handleClosePlayer = () => {
    setShouldShowPlayer(false);
    setPlayerData(undefined);
    setIsMini(false);
  };

  if (!shouldShowPlayer || !playerData || !artOption) return null;

  return (
    <>
      <div
        className={cn(
          'transition-all duration-300',
          isMini
            ? 'fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-3 z-[900] w-[min(calc(100vw-24px),360px)] overflow-hidden rounded-large border border-white/15 bg-[#111116] shadow-2xl sm:bottom-6 sm:right-6 sm:w-[360px]'
            : 'relative z-20 mx-auto w-full max-w-screen-2xl px-0 pt-2 sm:px-6 xl:px-8',
        )}
      >
        {/* Bar Aksi Pemutar Penuh */}
        {!isMini ? (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-0">
            <div className="flex items-center gap-2">
              <h1 className="line-clamp-1 text-lg font-bold text-foreground sm:text-xl">
                {playerData.titlePlayer}
              </h1>
              {playerData.provider ? (
                <Chip size="sm" color="primary" variant="flat">
                  {playerData.provider}
                </Chip>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="flat" onPress={() => setSearchSubOpen(true)}>
                Cari Subtitle
              </Button>
              <Button size="sm" variant="flat" onPress={() => setAddSubOpen(true)}>
                + Unggah Subtitle
              </Button>
              {playerData.hasNextEpisode && playerData.nextEpisodeRoute ? (
                <Button
                  size="sm"
                  color="primary"
                  onPress={() => navigate(playerData.nextEpisodeRoute!)}
                  className="bg-gradient-to-r from-[#E11D48] to-[#F97316] font-semibold text-white"
                >
                  Episode Berikutnya →
                </Button>
              ) : null}
            </div>
          </div>
        ) : (
          /* Header Pemutar Mini */
          <div className="flex items-center justify-between gap-2 bg-[#111116]/95 px-3 py-2 backdrop-blur-md">
            <p className="line-clamp-1 flex-1 text-xs font-bold text-foreground">
              {playerData.titlePlayer}
            </p>
            <div className="flex items-center gap-1">
              <Button
                isIconOnly
                size="sm"
                variant="light"
                onPress={() => artInstanceRef.current?.toggle()}
                aria-label="Putar atau jeda"
              >
                {isPlaying ? <PauseIcon width={14} height={14} /> : <PlayIcon width={14} height={14} />}
              </Button>
              <Button
                isIconOnly
                size="sm"
                variant="light"
                onPress={() => navigate(playerData.routePlayer)}
                aria-label="Perbesar pemutar"
              >
                <ExpandIcon width={14} height={14} />
              </Button>
              <Button
                isIconOnly
                size="sm"
                variant="light"
                color="danger"
                onPress={handleClosePlayer}
                aria-label="Tutup pemutar mini"
              >
                ✕
              </Button>
            </div>
          </div>
        )}

        {/* Wadah Video */}
        <AspectRatio ratio={isSm && !isMini ? 16 / 10 : 16 / 9} className="relative w-full bg-black">
          <ArtPlayer
            option={artOption}
            startTime={startTimeParam}
            getInstance={(art) => {
              artInstanceRef.current = art;
              art.on('play', () => setIsPlaying(true));
              art.on('pause', () => setIsPlaying(false));
              art.on('video:timeupdate', () => {
                if (!playerData.highlights?.length) return;
                const t = art.currentTime;
                const activeH = playerData.highlights.find((h) => t >= h.start && t < h.end);
                if (activeH) {
                  if (isAutoSkipOpEd.value) {
                    art.seek = activeH.end;
                    toast.info(`Melewati otomatis ${activeH.text}`);
                  } else if (isShowSkipOpEdButton.value) {
                    setSkipPrompt({ text: `Lewati ${activeH.text}`, end: activeH.end });
                  }
                } else {
                  setSkipPrompt(null);
                }
              });
            }}
            onTimeUpdate={(watched, duration) => {
              const historyId =
                playerData.typeVideo === 'movie'
                  ? `movie-${playerData.id}`
                  : playerData.typeVideo === 'tv'
                    ? `tv-${playerData.id}-s${playerData.seasonNumber || 1}-e${playerData.episodeNumber || 1}`
                    : `${playerData.typeVideo}-${playerData.id}-e${playerData.episodeNumber || 1}`;
              upsertHistory({
                id: historyId,
                media_id: String(playerData.id),
                media_type: playerData.typeVideo,
                title: playerData.titlePlayer,
                poster: playerData.posterPlayer,
                route: playerData.routePlayer,
                watched,
                duration,
                season: playerData.seasonNumber ? String(playerData.seasonNumber) : undefined,
                episode: playerData.episodeNumber ? String(playerData.episodeNumber) : undefined,
              });
            }}
            onEnded={() => {
              if (
                isAutoPlayNextEpisode.value &&
                playerData.hasNextEpisode &&
                playerData.nextEpisodeRoute
              ) {
                toast.info('Memutar episode berikutnya...');
                navigate(playerData.nextEpisodeRoute);
              }
            }}
          />

          {/* Tombol Lewati Pembuka / Penutup */}
          <AnimatePresence>
            {skipPrompt && !isMini ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="absolute bottom-16 right-4 z-30"
              >
                <Button
                  color="primary"
                  variant="shadow"
                  size="sm"
                  onPress={() => {
                    if (artInstanceRef.current) {
                      artInstanceRef.current.seek = skipPrompt.end;
                    }
                    setSkipPrompt(null);
                  }}
                >
                  {skipPrompt.text} →
                </Button>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </AspectRatio>
      </div>

      {/* Dialog Subtitle */}
      <AddSubtitleDialog
        visible={addSubOpen}
        closeHandler={() => setAddSubOpen(false)}
        onAddSubtitle={(sub) => {
          updateSubtitleSelector([sub]);
          if (artInstanceRef.current) {
            artInstanceRef.current.subtitle.switch(sub.url, { name: sub.html });
            artInstanceRef.current.subtitle.show = true;
          }
        }}
      />
      <SearchSubtitleDialog
        visible={searchSubOpen}
        closeHandler={() => setSearchSubOpen(false)}
        onSelectSubtitle={(sub) => {
          updateSubtitleSelector([sub]);
          if (artInstanceRef.current) {
            artInstanceRef.current.subtitle.switch(sub.url, { name: sub.html });
            artInstanceRef.current.subtitle.show = true;
          }
        }}
      />
    </>
  );
};

export default GlobalPlayer;
