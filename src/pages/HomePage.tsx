import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Spacer } from '@/src/components/ui/nextui';
import { MediaList } from '@/src/components/media/MediaList';
import { TopTenRow } from '@/src/components/media/TopTenRow';
import { ContinueWatchingRow } from '@/src/components/media/ContinueWatchingRow';
import { GenreBrowseStrip } from '@/src/components/media/GenreBrowseStrip';
import { useWatchlistStore } from '@/src/store/watchlistStore';
import {
  fetchDiscoverAnime,
  fetchDiscoverDonghua,
  fetchDiscoverMovies,
  fetchDiscoverTv,
  fetchPopularPeople,
  fetchTrending,
} from '@/src/services/tmdb';
import featuredList from '@/src/constants/featuredList';
import type { IMedia } from '@/src/types/media';

const FEATURED_AS_MEDIA: IMedia[] = featuredList.map((item) => ({
  id: item.id,
  title: item.name,
  backdropPath: item.backdropPath,
  posterPath: item.backdropPath,
  mediaType: 'movie',
}));

const HeroSkeleton = () => (
  <div className="relative h-[80vh] min-h-[540px] max-h-[860px] w-full animate-pulse bg-gradient-to-b from-[#101018] via-[#0B0B11] to-[#050507]">
    <div className="absolute bottom-14 left-5 flex max-w-xl flex-col gap-3 sm:left-10 lg:left-14">
      <div className="h-5 w-44 rounded-md bg-white/10" />
      <div className="h-12 w-80 rounded-lg bg-white/12 sm:w-[420px]" />
      <div className="h-4 w-72 rounded bg-white/10" />
      <div className="mt-2 flex gap-3">
        <div className="h-12 w-44 rounded-xl bg-[#E11D48]/30" />
        <div className="h-12 w-36 rounded-xl bg-white/10" />
      </div>
    </div>
  </div>
);

const RowSkeleton = () => (
  <div className="flex w-full flex-col gap-4">
    <div className="h-7 w-48 animate-pulse rounded-md bg-white/10" />
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="aspect-[2/3] animate-pulse rounded-xl border border-white/[0.06] bg-[#0E0E15]"
        />
      ))}
    </div>
  </div>
);

export const HomePage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { items: watchlistItems } = useWatchlistStore();

  const [loading, setLoading] = useState(true);
  const [trending, setTrending] = useState<IMedia[]>([]);
  const [movies, setMovies] = useState<IMedia[]>([]);
  const [anime, setAnime] = useState<IMedia[]>([]);
  const [donghua, setDonghua] = useState<IMedia[]>([]);
  const [tvShows, setTvShows] = useState<IMedia[]>([]);
  const [people, setPeople] = useState<IMedia[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchTrending('all', 'day', 1),
      fetchDiscoverMovies({ page: 1 }),
      fetchDiscoverAnime({ page: 1 }),
      fetchDiscoverDonghua({ page: 1 }),
      fetchDiscoverTv({ page: 1 }),
      fetchPopularPeople(1),
    ])
      .then(([tr, mv, an, dh, tv, ppl]) => {
        if (!active) return;
        setTrending(tr.items.slice(0, 12));
        setMovies(mv.items);
        setAnime(an.items);
        setDonghua(dh.items);
        setTvShows(tv.items);
        setPeople(ppl.items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex w-full min-w-0 max-w-full flex-col items-center justify-start overflow-x-hidden bg-[#050507]">
      {/* Hero Banner 80vh Full-Screen Sinematik (5 Tayangan Unggulan Teratas) */}
      {loading && trending.length === 0 ? (
        <HeroSkeleton />
      ) : (
        <MediaList items={trending.slice(0, 5)} listType="slider-banner" />
      )}

      {/* Katalog Lengkap Otomatis */}
      <div className="relative z-10 mt-6 flex w-full flex-col items-center justify-start px-4 sm:px-8 xl:px-12">
        {loading && trending.length === 0 ? (
          <div className="flex w-full flex-col gap-10">
            <RowSkeleton />
            <RowSkeleton />
            <RowSkeleton />
          </div>
        ) : (
          <>
            {/* Lanjutkan Menonton (otomatis muncul jika ada riwayat) */}
            <ContinueWatchingRow />
            <Spacer y={8} />

            {/* Bagian Khusus Top 10 Hari Ini (Angka Outline Raksasa) */}
            <TopTenRow items={trending} title="Top 10 Hari Ini" />
            <Spacer y={10} />

            {/* Jelajahi Cepat Berdasarkan Genre */}
            <GenreBrowseStrip />
            <Spacer y={10} />

            {/* Daftar Saya (tampil otomatis saat pengguna menyimpan tayangan) */}
            {watchlistItems.length > 0 ? (
              <>
                <MediaList
                  items={watchlistItems}
                  listName="Daftar Saya"
                  listType="slider-card"
                  navigationButtons
                  showMoreList
                  onClickViewMore={() => navigate('/daftar-saya')}
                />
                <Spacer y={10} />
              </>
            ) : null}

            <MediaList
              items={movies}
              listName={t('popular-movies') || 'Film Populer'}
              listType="slider-card"
              navigationButtons
              showMoreList
              onClickViewMore={() => navigate('/movies/popular')}
            />
            <Spacer y={10} />

            <MediaList
              items={anime}
              listName={t('popular-anime') || 'Anime Populer'}
              listType="slider-card"
              navigationButtons
              showMoreList
              onClickViewMore={() => navigate('/anime/popular')}
            />
            <Spacer y={10} />

            <MediaList
              items={donghua}
              listName={t('popular-donghua') || 'Donghua Populer'}
              listType="slider-card"
              navigationButtons
              showMoreList
              onClickViewMore={() => navigate('/donghua/popular')}
            />
            <Spacer y={10} />

            <MediaList
              items={tvShows}
              listName={t('popular-tv-shows') || 'Serial TV Populer'}
              listType="slider-card"
              navigationButtons
              showMoreList
              onClickViewMore={() => navigate('/tv-shows/popular')}
            />
            <Spacer y={10} />

            <MediaList
              items={FEATURED_AS_MEDIA.slice(0, 10)}
              listName={t('featured-lists') || 'Koleksi Pilihan'}
              listType="slider-card"
              isCoverCard
              navigationButtons
              showMoreList
              onClickViewMore={() => navigate('/lists')}
            />
            <Spacer y={10} />

            <MediaList
              items={people}
              listName={t('popular-people') || 'Pemeran Populer'}
              listType="slider-card"
              navigationButtons
              showMoreList
              onClickViewMore={() => navigate('/people')}
            />
          </>
        )}
        <Spacer y={14} />
      </div>
    </div>
  );
};

export default HomePage;
