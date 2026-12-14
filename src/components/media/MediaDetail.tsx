import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, Card, CardBody, Chip, Divider } from '@/src/components/ui/nextui';
import { AspectRatio } from '@/src/components/elements/Primitives';
import { Rating } from '@/src/components/elements/SharedElements';
import { SelectProviderDialog, WatchTrailerDialog } from '@/src/components/elements/Dialogs';
import { MediaList } from '@/src/components/media/MediaList';
import { ListEpisodes } from '@/src/components/elements/shared/ListEpisodes';
import { ListStatusPicker } from '@/src/components/elements/shared/ListStatusPicker';
import { Dialog, DialogContent } from '@/src/components/elements/Dialog';
import { GENRES_MOVIE, GENRES_TV, getRecommendations } from '@/src/data/catalog';
import { useColorDarkenLighten } from '@/src/hooks/useHelpers';
import type { IMedia } from '@/src/types/media';
import { getMediaTitle } from '@/src/types/media';
import PlayIcon from '@/src/assets/icons/PlayIcon';
import ShareIcon from '@/src/assets/icons/ShareIcon';
import PhotoIcon from '@/src/assets/icons/PhotoIcon';

interface MediaDetailProps {
  media: IMedia;
  type: 'movie' | 'tv' | 'anime' | 'donghua';
  activeTab: string;
  recommendations?: IMedia[];
  similar?: IMedia[];
}

const MEDIA_TYPE_LABELS: Record<MediaDetailProps['type'], string> = {
  movie: 'Film',
  tv: 'Serial TV',
  anime: 'Anime',
  donghua: 'Donghua',
};

export const MediaDetail = ({
  media,
  type,
  activeTab,
  recommendations: propRecommendations,
  similar: propSimilar,
}: MediaDetailProps) => {
  const { t } = useTranslation();
  const [providerOpen, setProviderOpen] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  const titleStr = getMediaTitle(media.title);
  const { backgroundColor } = useColorDarkenLighten(media.color);
  const isAsianAnim = type === 'anime' || type === 'donghua';

  const genreNames: string[] = isAsianAnim
    ? media.genresAnime || media.genres || []
    : media.genres?.length
      ? media.genres
      : (media.genreIds || [])
          .map((gid) => (type === 'movie' ? GENRES_MOVIE[gid] : GENRES_TV[gid]))
          .filter(Boolean);

  const trailerKey = media.trailer?.id || media.videos?.[0]?.key;
  const recommendations =
    propRecommendations && propRecommendations.length > 0
      ? propRecommendations
      : getRecommendations(type, media.id);
  const similarList =
    propSimilar && propSimilar.length > 0 ? propSimilar : [...recommendations].reverse();

  const defaultSeasonNumber =
    media.seasons?.find((s) => s.seasonNumber >= 1)?.seasonNumber ||
    media.seasons?.[0]?.seasonNumber ||
    1;
  const defaultSeasonEpisodes =
    media.seasons?.find((s) => s.seasonNumber === defaultSeasonNumber)?.episodes ||
    media.episodes ||
    [];

  const castAsMedia: IMedia[] = (media.cast || []).map((c) => ({
    id: c.id,
    title: c.name,
    character: c.character,
    posterPath: c.profilePath,
    mediaType: 'people',
    popularity: c.popularity,
  }));

  const crewAsMedia: IMedia[] = (media.crew || [])
    .map((c) => ({
      id: c.id,
      title: c.name,
      job: c.job,
      department: c.department,
      posterPath: c.profilePath,
    }))
    .map((c) => ({ ...c, mediaType: 'people' as const }));

  const handleShare = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
        toast.success('Tautan tayangan berhasil disalin');
      }
    } catch {
      toast.info(window.location.href);
    }
  };

  return (
    <div className="flex w-full flex-col">
      {/* Premium Cinema Backdrop Hero */}
      <div className="relative w-full overflow-hidden">
        <div
          className="absolute inset-0 opacity-30"
          style={{
            background: `linear-gradient(180deg, ${backgroundColor} 0%, transparent 100%)`,
          }}
        />
        <div className="relative h-[300px] w-full overflow-hidden bg-[#09090B] sm:h-[460px] lg:h-[520px]">
          <img
            src={media.backdropPath || media.posterPath}
            alt={titleStr}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-top opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/70 to-[#09090B]/20" />
        </div>

        {/* Hero Foreground */}
        <div className="relative z-10 mx-auto -mt-[210px] flex w-full max-w-screen-2xl flex-col gap-5 px-4 pb-6 sm:-mt-[340px] sm:flex-row sm:items-end sm:gap-6 sm:px-8">
          {/* Floating 2:3 Poster */}
          <div className="w-[156px] shrink-0 self-center sm:w-[220px] sm:self-end lg:w-[250px]">
            <AspectRatio
              ratio={2 / 3}
              className="overflow-hidden rounded-large border border-white/15 bg-[#111116] shadow-2xl"
            >
              <img
                src={media.posterPath}
                alt={titleStr}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </AspectRatio>
          </div>

          {/* Judul, Metadata & Tombol Aksi */}
          <div className="flex flex-1 flex-col items-center gap-4 text-center sm:items-start sm:text-left">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#FB7185]">
                {MEDIA_TYPE_LABELS[type]}
              </span>
              <h1 className="text-balance text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
                {titleStr}
              </h1>
              {media.tagline ? (
                <p className="text-sm italic text-white/70 sm:text-base">{media.tagline}</p>
              ) : null}
            </div>

            {/* Unboxed Metadata Row */}
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-sm text-white/80 sm:justify-start">
              {media.voteAverage ? (
                <Rating
                  rating={Number(media.voteAverage).toFixed(1)}
                  ratingType={type}
                />
              ) : null}
              {media.imdbRating ? (
                <>
                  <span className="text-white/30">·</span>
                  <span className="font-semibold text-amber-400">
                    IMDb {media.imdbRating.toFixed(1)}
                  </span>
                </>
              ) : null}
              {media.releaseDate ? (
                <>
                  <span className="text-white/30">·</span>
                  <span>{String(media.releaseDate).slice(0, 4)}</span>
                </>
              ) : null}
              {media.duration ? (
                <>
                  <span className="text-white/30">·</span>
                  <span>{media.duration} mnt</span>
                </>
              ) : null}
              {media.status ? (
                <>
                  <span className="text-white/30">·</span>
                  <span className="font-medium text-emerald-400">{media.status}</span>
                </>
              ) : null}
            </div>

            {genreNames.length > 0 ? (
              <p className="text-xs font-medium text-white/65 sm:text-sm">
                {genreNames.join('  ·  ')}
              </p>
            ) : null}

            {/* Tombol Aksi */}
            <div className="mt-1 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
              <Button
                color="primary"
                size="lg"
                startContent={<PlayIcon filled width={18} height={18} />}
                onPress={() => setProviderOpen(true)}
                className="bg-gradient-to-r from-[#E11D48] to-[#F97316] font-bold text-white shadow-[0_10px_28px_rgba(225,29,72,0.4)] hover:brightness-110"
              >
                {t('watch-now') || 'Tonton Sekarang'}
              </Button>
              {trailerKey ? (
                <Button
                  variant="bordered"
                  size="lg"
                  onPress={() => setTrailerOpen(true)}
                  className="border-white/20 bg-white/[0.06] font-semibold text-white backdrop-blur-md hover:bg-white/[0.12]"
                >
                  {t('watch-trailer') || 'Tonton Trailer'}
                </Button>
              ) : null}
              <ListStatusPicker media={media} type={type} size="md" />
              <Button
                isIconOnly
                variant="flat"
                size="lg"
                onPress={handleShare}
                aria-label="Bagikan"
                className="border border-white/15 bg-white/[0.06] text-white backdrop-blur-md"
              >
                <ShareIcon width={18} height={18} />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Konten Sub-Tab */}
      <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-8 px-4 py-8 sm:px-8">
        {/* TAB RINGKASAN */}
        {(activeTab === 'overview' || activeTab === '') && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Sidebar Detail Kiri */}
            <Card shadow="sm" className="h-fit border border-white/[0.08] bg-[#111116] lg:col-span-4">
              <CardBody className="flex flex-col gap-4 p-5 text-sm">
                <h4 className="text-base font-bold text-foreground">Informasi Detail</h4>
                <Divider />
                <div className="flex justify-between gap-2">
                  <span className="text-foreground/60">Jenis Tayangan</span>
                  <span className="font-semibold text-foreground">{MEDIA_TYPE_LABELS[type]}</span>
                </div>
                {media.releaseDate ? (
                  <div className="flex justify-between gap-2">
                    <span className="text-foreground/60">Tanggal Rilis</span>
                    <span className="font-semibold text-foreground">{media.releaseDate}</span>
                  </div>
                ) : null}
                {media.status ? (
                  <div className="flex justify-between gap-2">
                    <span className="text-foreground/60">Status</span>
                    <span className="font-semibold text-foreground">{media.status}</span>
                  </div>
                ) : null}
                {media.duration ? (
                  <div className="flex justify-between gap-2">
                    <span className="text-foreground/60">Durasi</span>
                    <span className="font-semibold text-foreground">{media.duration} menit</span>
                  </div>
                ) : null}
                {media.numberOfSeasons ? (
                  <div className="flex justify-between gap-2">
                    <span className="text-foreground/60">Jumlah Musim</span>
                    <span className="font-semibold text-foreground">{media.numberOfSeasons}</span>
                  </div>
                ) : null}
                {media.totalEpisodes || media.numberOfEpisodes ? (
                  <div className="flex justify-between gap-2">
                    <span className="text-foreground/60">Total Episode</span>
                    <span className="font-semibold text-foreground">
                      {media.totalEpisodes || media.numberOfEpisodes}
                    </span>
                  </div>
                ) : null}
                {media.studios?.length ? (
                  <div className="flex justify-between gap-2">
                    <span className="text-foreground/60">Studio</span>
                    <span className="text-right font-semibold text-foreground">
                      {media.studios.join(', ')}
                    </span>
                  </div>
                ) : null}
                {media.budget ? (
                  <div className="flex justify-between gap-2">
                    <span className="text-foreground/60">Anggaran</span>
                    <span className="font-semibold text-foreground">
                      ${media.budget.toLocaleString('id-ID')}
                    </span>
                  </div>
                ) : null}
                {media.revenue ? (
                  <div className="flex justify-between gap-2">
                    <span className="text-foreground/60">Pendapatan</span>
                    <span className="font-semibold text-foreground">
                      ${media.revenue.toLocaleString('id-ID')}
                    </span>
                  </div>
                ) : null}
              </CardBody>
            </Card>

            {/* Kanan: Sinopsis, Pemilih Musim & Episode Asli TMDB, Pemeran, Rekomendasi */}
            <div className="flex flex-col gap-8 lg:col-span-8">
              <div className="flex flex-col gap-2">
                <h3 className="text-xl font-bold text-foreground">Sinopsis</h3>
                <p className="text-sm leading-relaxed text-foreground/80 sm:text-base">
                  {media.overview || 'Sinopsis belum tersedia untuk tayangan ini.'}
                </p>
              </div>

              {/* Pemilih Musim & Episode interaktif langsung dari /tv/{id} TMDB untuk Serial TV, Anime, dan Donghua */}
              {type !== 'movie' &&
              (defaultSeasonEpisodes.length > 0 || (media.seasons && media.seasons.length > 0)) ? (
                <ListEpisodes
                  type={type}
                  id={media.id}
                  episodes={defaultSeasonEpisodes}
                  seasons={media.seasons}
                  seasonNumber={defaultSeasonNumber}
                  fallbackBackdrop={media.backdropPath || media.posterPath}
                />
              ) : null}

              {/* Daftar Ringkasan Musim untuk Serial TV */}
              {type === 'tv' && media.seasons && media.seasons.length > 0 ? (
                <div className="flex flex-col gap-4">
                  <h3 className="text-xl font-bold text-foreground">Semua Musim</h3>
                  <div className="flex flex-col gap-3">
                    {media.seasons.map((season) => (
                      <Link
                        key={season.id}
                        to={`/tv-shows/${media.id}/season/${season.seasonNumber}`}
                        className="group block"
                      >
                        <Card
                          isPressable
                          isHoverable
                          shadow="sm"
                          className="flex flex-row overflow-hidden border border-white/[0.08] bg-[#111116] transition-all group-hover:border-[#E11D48]/70"
                        >
                          <div className="h-[130px] w-[88px] shrink-0 overflow-hidden bg-default-100">
                            <img
                              src={season.posterPath || media.posterPath}
                              alt={season.name}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="flex flex-1 flex-col justify-center gap-1.5 p-4">
                            <div className="flex items-center justify-between gap-2">
                              <h5 className="text-base font-bold text-foreground group-hover:text-primary">
                                {season.name}
                              </h5>
                              <Chip size="sm" color="primary" variant="flat">
                                {season.episodeCount} Episode
                              </Chip>
                            </div>
                            <p className="text-xs text-foreground/60">{season.airDate}</p>
                            <p className="line-clamp-2 text-xs text-foreground/75">
                              {season.overview}
                            </p>
                          </div>
                        </Card>
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Pemeran Utama */}
              {castAsMedia.length > 0 ? (
                <MediaList
                  items={castAsMedia}
                  listName={isAsianAnim ? 'Karakter & Pengisi Suara' : 'Pemeran Utama'}
                  listType="slider-card"
                  navigationButtons
                />
              ) : null}

              {/* Rekomendasi */}
              <MediaList
                items={recommendations}
                listName="Rekomendasi Untuk Anda"
                listType="slider-card"
                navigationButtons
              />
            </div>
          </div>
        )}

        {/* TAB PEMERAN / KARAKTER */}
        {(activeTab === 'cast' || activeTab === 'characters') && (
          <MediaList
            items={castAsMedia}
            listName={activeTab === 'characters' ? 'Karakter' : 'Daftar Pemeran'}
            listType="grid"
          />
        )}

        {/* TAB KRU / STAF */}
        {(activeTab === 'crew' || activeTab === 'staff') && (
          <MediaList
            items={crewAsMedia}
            listName={activeTab === 'staff' ? 'Staf Produksi' : 'Kru Produksi'}
            listType="grid"
          />
        )}

        {/* TAB EPISODE (Anime & Donghua) */}
        {activeTab === 'episodes' && type !== 'movie' && (
          <ListEpisodes
            type={type}
            id={media.id}
            episodes={defaultSeasonEpisodes}
            seasons={media.seasons}
            seasonNumber={defaultSeasonNumber}
            fallbackBackdrop={media.backdropPath || media.posterPath}
          />
        )}

        {/* TAB VIDEO */}
        {activeTab === 'videos' && (
          <div className="flex flex-col gap-4">
            <h3 className="text-xl font-bold text-foreground">Video & Trailer</h3>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {(media.videos && media.videos.length > 0
                ? media.videos
                : trailerKey
                  ? [
                      {
                        id: 'main',
                        key: trailerKey,
                        name: `${titleStr} — Trailer Resmi`,
                        type: 'Trailer' as const,
                        site: 'YouTube' as const,
                      },
                    ]
                  : []
              ).map((v) => (
                <Card
                  key={v.id}
                  shadow="sm"
                  className="overflow-hidden border border-white/[0.08] bg-[#111116]"
                >
                  <AspectRatio ratio={16 / 9} className="w-full bg-black">
                    <iframe
                      title={v.name}
                      src={`https://www.youtube.com/embed/${encodeURIComponent(v.key)}`}
                      className="h-full w-full"
                      allowFullScreen
                    />
                  </AspectRatio>
                  <CardBody className="p-3">
                    <p className="line-clamp-1 text-sm font-bold text-foreground">{v.name}</p>
                    <span className="text-xs text-foreground/60">{v.type}</span>
                  </CardBody>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* TAB GALERI FOTO */}
        {activeTab === 'photos' && (
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <h3 className="flex items-center gap-2 text-xl font-bold text-foreground">
                <PhotoIcon width={20} height={20} /> Galeri & Poster
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ...(media.photos?.backdrops || []),
                  ...(media.backdropPath ? [media.backdropPath] : []),
                  ...(media.photos?.posters || []),
                  ...(media.posterPath ? [media.posterPath] : []),
                ]
                  .filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i)
                  .map((src, idx) => (
                    <button
                      key={`${src}-${idx}`}
                      type="button"
                      onClick={() => setLightboxImg(src)}
                      className="cursor-pointer overflow-hidden rounded-large border border-white/[0.08] transition-transform hover:scale-[1.02]"
                    >
                      <AspectRatio ratio={16 / 9}>
                        <img
                          src={src}
                          alt={`${titleStr} cuplikan ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </AspectRatio>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB REKOMENDASI */}
        {activeTab === 'recommendations' && (
          <MediaList
            items={recommendations}
            listName="Rekomendasi"
            listType="grid"
            showListTypeChangeButton
          />
        )}

        {/* TAB SERUPA */}
        {activeTab === 'similar' && (
          <MediaList
            items={similarList}
            listName="Tayangan Serupa"
            listType="grid"
            showListTypeChangeButton
          />
        )}
      </div>

      {/* Dialogs */}
      <SelectProviderDialog
        visible={providerOpen}
        closeHandler={() => setProviderOpen(false)}
        type={type}
        id={media.id}
        title={titleStr}
        season={defaultSeasonNumber}
        episode={1}
      />
      <WatchTrailerDialog
        visible={trailerOpen}
        closeHandler={() => setTrailerOpen(false)}
        trailerKey={trailerKey}
        title={titleStr}
      />
      <Dialog open={Boolean(lightboxImg)} onOpenChange={(o) => !o && setLightboxImg(null)}>
        <DialogContent className="max-w-5xl border border-white/10 bg-[#111116] p-2">
          {lightboxImg ? (
            <img
              src={lightboxImg}
              alt="Pratinjau ukuran penuh"
              referrerPolicy="no-referrer"
              className="max-h-[80vh] w-full rounded-medium object-contain"
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MediaDetail;
