import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Card, CardBody, Chip } from '@/src/components/ui/nextui';
import { AspectRatio } from '@/src/components/elements/Primitives';
import { MediaDetail } from '@/src/components/media/MediaDetail';
import { PeopleDetail } from '@/src/components/media/PeopleDetail';
import { ListEpisodes } from '@/src/components/elements/shared/ListEpisodes';
import { MediaList } from '@/src/components/media/MediaList';
import {
  fetchMediaDetail,
  fetchPersonDetail,
  fetchTvSeasonEpisodes,
} from '@/src/services/tmdb';
import { getMediaTitle, type IEpisodeItem, type IMedia, type IPersonDetail } from '@/src/types/media';

const DetailLoadingSkeleton = () => (
  <div className="min-h-screen w-full bg-[#050507]">
    <div className="relative h-[420px] w-full animate-pulse bg-[#0E0E14] sm:h-[500px]" />
    <div className="mx-auto -mt-[260px] flex w-full max-w-screen-2xl flex-col gap-6 px-4 sm:flex-row sm:items-end sm:px-8">
      <div className="h-[310px] w-[210px] shrink-0 animate-pulse self-center rounded-xl border border-white/10 bg-[#15151E] sm:self-end" />
      <div className="flex flex-1 flex-col gap-3 pb-4">
        <div className="h-4 w-24 animate-pulse rounded bg-white/10" />
        <div className="h-10 w-2/3 animate-pulse rounded-lg bg-white/12" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-white/10" />
        <div className="mt-3 flex gap-3">
          <div className="h-11 w-40 animate-pulse rounded-xl bg-[#E11D48]/30" />
          <div className="h-11 w-32 animate-pulse rounded-xl bg-white/10" />
        </div>
      </div>
    </div>
  </div>
);

function sanitizeNumericId(raw: string | undefined, fallback: string): string {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  return digits && Number(digits) > 0 ? digits : fallback;
}

const DynamicMediaDetailPage = ({
  type,
  mediaId,
  tab,
}: {
  type: 'movie' | 'tv' | 'anime' | 'donghua';
  mediaId: string;
  tab: string;
}) => {
  const [media, setMedia] = useState<IMedia | null>(null);
  const [recommendations, setRecommendations] = useState<IMedia[]>([]);
  const [similar, setSimilar] = useState<IMedia[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setMedia(null);
    setRecommendations([]);
    setSimilar([]);
    setLoadFailed(false);

    fetchMediaDetail(type, mediaId)
      .then((res) => {
        if (!active) return;
        setMedia(res.media);
        setRecommendations(res.recommendations);
        setSimilar(res.similar);
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, [type, mediaId]);

  if (loadFailed) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-base font-bold text-white">Gagal memuat informasi tayangan.</p>
        <p className="text-xs text-zinc-400">Periksa koneksi internet Anda lalu coba kembali ke beranda.</p>
        <Link
          to="/"
          className="mt-2 rounded-xl bg-white px-4 py-2 text-xs font-bold text-black transition hover:bg-zinc-200"
        >
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  if (!media) {
    return <DetailLoadingSkeleton />;
  }

  return (
    <MediaDetail
      key={`${type}-${media.id}`}
      media={media}
      type={type}
      activeTab={tab}
      recommendations={recommendations}
      similar={similar}
    />
  );
};

export const MovieDetailPage = ({ tab = 'overview' }: { tab?: string }) => {
  const params = useParams();
  return <DynamicMediaDetailPage type="movie" mediaId={sanitizeNumericId(params.movieId, '693134')} tab={tab} />;
};

export const TvDetailPage = ({ tab = 'overview' }: { tab?: string }) => {
  const params = useParams();
  return <DynamicMediaDetailPage type="tv" mediaId={sanitizeNumericId(params.tvId, '94997')} tab={tab} />;
};

export const AnimeDetailPage = ({ tab = 'overview' }: { tab?: string }) => {
  const params = useParams();
  return <DynamicMediaDetailPage type="anime" mediaId={sanitizeNumericId(params.animeId, '209867')} tab={tab} />;
};

export const DonghuaDetailPage = ({ tab = 'overview' }: { tab?: string }) => {
  const params = useParams();
  return <DynamicMediaDetailPage type="donghua" mediaId={sanitizeNumericId(params.donghuaId, '79481')} tab={tab} />;
};

export const TvSeasonDetailPage = ({ tab = 'episodes' }: { tab?: string }) => {
  const params = useParams();
  const tvId = sanitizeNumericId(params.tvId, '94997');
  const seasonNum = Math.max(1, Number.parseInt(String(params.seasonId || ''), 10) || 1);

  const [show, setShow] = useState<IMedia | null>(null);
  const [episodes, setEpisodes] = useState<IEpisodeItem[]>([]);

  useEffect(() => {
    let active = true;
    setShow(null);
    setEpisodes([]);
    fetchMediaDetail('tv', tvId)
      .then(async (res) => {
        if (!active) return;
        setShow(res.media);
        const eps = await fetchTvSeasonEpisodes(
          tvId,
          seasonNum,
          res.media.backdropPath || res.media.posterPath,
        );
        if (active) setEpisodes(eps);
      })
      .catch(() => {
        // abaikan gangguan jaringan sementara
      });
    return () => {
      active = false;
    };
  }, [tvId, seasonNum]);

  if (!show) {
    return <DetailLoadingSkeleton />;
  }

  const season =
    show.seasons?.find((s) => s.seasonNumber === seasonNum) || show.seasons?.[0];

  const castAsMedia: IMedia[] = (show.cast || []).map((c) => ({
    id: c.id,
    title: c.name,
    character: c.character,
    posterPath: c.profilePath,
    mediaType: 'people',
  }));

  const crewAsMedia: IMedia[] = (show.crew || []).map((c) => ({
    id: c.id,
    title: c.name,
    job: c.job,
    posterPath: c.profilePath,
    mediaType: 'people',
  }));

  return (
    <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-8 px-4 py-6 sm:px-8">
      {/* Header Musim */}
      <Card shadow="sm" className="border border-white/[0.08] bg-[#111116]">
        <CardBody className="flex flex-col gap-5 p-5 sm:flex-row">
          <div className="w-[140px] shrink-0 self-center sm:self-start">
            <AspectRatio ratio={2 / 3} className="overflow-hidden rounded-medium">
              <img
                src={season?.posterPath || show.posterPath}
                alt={season?.name || getMediaTitle(show.title)}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </AspectRatio>
          </div>
          <div className="flex flex-1 flex-col justify-center gap-2">
            <Link
              to={`/tv-shows/${show.id}`}
              className="text-xs font-semibold uppercase tracking-wide text-primary hover:underline"
            >
              ← {getMediaTitle(show.title)}
            </Link>
            <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
              {season?.name || `Musim ${seasonNum}`}
            </h1>
            <div className="flex flex-wrap gap-2">
              {season?.airDate ? (
                <Chip size="sm" variant="flat">
                  {season.airDate}
                </Chip>
              ) : null}
              <Chip size="sm" color="primary" variant="flat">
                {episodes.length || season?.episodeCount || 0} Episode
              </Chip>
            </div>
            {season?.overview ? (
              <p className="mt-1 text-sm text-foreground/80">{season.overview}</p>
            ) : null}
          </div>
        </CardBody>
      </Card>

      {tab === 'episodes' && (
        <ListEpisodes
          type="tv"
          id={show.id}
          seasons={show.seasons}
          seasonNumber={seasonNum}
          episodes={episodes}
          fallbackBackdrop={show.backdropPath || show.posterPath}
        />
      )}
      {tab === 'cast' && <MediaList items={castAsMedia} listName="Pemeran Musim Ini" listType="grid" />}
      {tab === 'crew' && <MediaList items={crewAsMedia} listName="Kru Musim Ini" listType="grid" />}
      {tab === 'videos' && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {(show.videos || []).map((v) => (
            <Card key={v.id} shadow="sm" className="overflow-hidden border border-white/[0.08] bg-[#111116]">
              <AspectRatio ratio={16 / 9} className="bg-black">
                <iframe
                  title={v.name}
                  src={`https://www.youtube.com/embed/${encodeURIComponent(v.key)}`}
                  className="h-full w-full"
                  allowFullScreen
                />
              </AspectRatio>
              <CardBody className="p-3">
                <p className="text-sm font-bold text-foreground">{v.name}</p>
              </CardBody>
            </Card>
          ))}
        </div>
      )}
      {tab === 'photos' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[season?.posterPath, show.backdropPath, show.posterPath]
            .filter(Boolean)
            .map((src, idx) => (
              <AspectRatio
                key={`${src}-${idx}`}
                ratio={16 / 9}
                className="overflow-hidden rounded-large border border-white/[0.08]"
              >
                <img
                  src={src}
                  alt="Cuplikan musim"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </AspectRatio>
            ))}
        </div>
      )}
    </div>
  );
};

export const PersonDetailPage = ({ tab = 'overview' }: { tab?: string }) => {
  const params = useParams();
  const peopleId = sanitizeNumericId(params.peopleId, '1190668');
  const [person, setPerson] = useState<IPersonDetail | null>(null);

  useEffect(() => {
    let active = true;
    setPerson(null);
    fetchPersonDetail(peopleId)
      .then((data) => {
        if (active) setPerson(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [peopleId]);

  if (!person) {
    return <DetailLoadingSkeleton />;
  }

  return <PeopleDetail person={person} activeTab={tab} />;
};
