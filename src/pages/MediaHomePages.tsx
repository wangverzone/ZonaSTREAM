import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Spacer } from '@/src/components/ui/nextui';
import { MediaList } from '@/src/components/media/MediaList';
import {
  fetchDiscoverAnime,
  fetchDiscoverDonghua,
  fetchMovieCategory,
  fetchTvCategory,
} from '@/src/services/tmdb';
import type { IMedia } from '@/src/types/media';

const CategoryHomeSkeleton = () => (
  <div className="flex w-full flex-col bg-[#050507]">
    <div className="h-[80vh] min-h-[520px] max-h-[820px] w-full animate-pulse bg-[#0E0E15]" />
    <div className="mt-9 flex w-full flex-col gap-8 px-4 sm:px-8 xl:px-12">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-6">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="aspect-[2/3] animate-pulse rounded-xl border border-white/[0.06] bg-[#0E0E15]"
          />
        ))}
      </div>
    </div>
  </div>
);

export const MoviesHomePage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [popular, setPopular] = useState<IMedia[]>([]);
  const [nowPlaying, setNowPlaying] = useState<IMedia[]>([]);
  const [topRated, setTopRated] = useState<IMedia[]>([]);
  const [upcoming, setUpcoming] = useState<IMedia[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchMovieCategory('popular', 1),
      fetchMovieCategory('now-playing', 1),
      fetchMovieCategory('top-rated', 1),
      fetchMovieCategory('upcoming', 1),
    ])
      .then(([pop, now, top, up]) => {
        if (!active) return;
        setPopular(pop.items);
        setNowPlaying(now.items);
        setTopRated(top.items);
        setUpcoming(up.items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading && popular.length === 0) return <CategoryHomeSkeleton />;

  return (
    <div className="flex w-full flex-col items-center justify-center bg-[#050507]">
      <MediaList items={popular.slice(0, 5)} listType="slider-banner" />
      <div className="mt-9 flex w-full flex-col px-3 sm:px-6 xl:px-8">
        <MediaList
          items={popular}
          listName={t('popular-movies') || 'Film Populer'}
          listType="slider-card"
          navigationButtons
          showMoreList
          onClickViewMore={() => navigate('/movies/popular')}
        />
        <Spacer y={10} />
        <MediaList
          items={nowPlaying}
          listName={t('now-playing-movies') || 'Film Sedang Tayang'}
          listType="slider-card"
          navigationButtons
          showMoreList
          onClickViewMore={() => navigate('/movies/now-playing')}
        />
        <Spacer y={10} />
        <MediaList
          items={topRated}
          listName={t('top-rated-movies') || 'Film Rating Tertinggi'}
          listType="slider-card"
          navigationButtons
          showMoreList
          onClickViewMore={() => navigate('/movies/top-rated')}
        />
        <Spacer y={10} />
        <MediaList
          items={upcoming}
          listName={t('upcoming-movies') || 'Film Segera Tayang'}
          listType="slider-card"
          navigationButtons
          showMoreList
          onClickViewMore={() => navigate('/movies/upcoming')}
        />
        <Spacer y={12} />
      </div>
    </div>
  );
};

export const TvShowsHomePage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [popular, setPopular] = useState<IMedia[]>([]);
  const [airingToday, setAiringToday] = useState<IMedia[]>([]);
  const [onTheAir, setOnTheAir] = useState<IMedia[]>([]);
  const [topRated, setTopRated] = useState<IMedia[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchTvCategory('popular', 1),
      fetchTvCategory('airing-today', 1),
      fetchTvCategory('on-the-air', 1),
      fetchTvCategory('top-rated', 1),
    ])
      .then(([pop, today, air, top]) => {
        if (!active) return;
        setPopular(pop.items);
        setAiringToday(today.items);
        setOnTheAir(air.items);
        setTopRated(top.items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading && popular.length === 0) return <CategoryHomeSkeleton />;

  return (
    <div className="flex w-full flex-col items-center justify-center bg-[#050507]">
      <MediaList items={popular.slice(0, 5)} listType="slider-banner" />
      <div className="mt-9 flex w-full flex-col px-3 sm:px-6 xl:px-8">
        <MediaList
          items={popular}
          listName={t('popular-tv-shows') || 'Serial TV Populer'}
          listType="slider-card"
          navigationButtons
          showMoreList
          onClickViewMore={() => navigate('/tv-shows/popular')}
        />
        <Spacer y={10} />
        <MediaList
          items={airingToday}
          listName={t('airing-today-tv-shows') || 'Tayang Hari Ini'}
          listType="slider-card"
          navigationButtons
          showMoreList
          onClickViewMore={() => navigate('/tv-shows/airing-today')}
        />
        <Spacer y={10} />
        <MediaList
          items={onTheAir}
          listName={t('on-the-air-tv-shows') || 'Sedang Mengudara'}
          listType="slider-card"
          navigationButtons
          showMoreList
          onClickViewMore={() => navigate('/tv-shows/on-the-air')}
        />
        <Spacer y={10} />
        <MediaList
          items={topRated}
          listName={t('top-rated-tv-shows') || 'Serial TV Rating Tertinggi'}
          listType="slider-card"
          navigationButtons
          showMoreList
          onClickViewMore={() => navigate('/tv-shows/top-rated')}
        />
        <Spacer y={12} />
      </div>
    </div>
  );
};

export const AnimeHomePage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [trending, setTrending] = useState<IMedia[]>([]);
  const [popular, setPopular] = useState<IMedia[]>([]);
  const [recent, setRecent] = useState<IMedia[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchDiscoverAnime({ sort_by: 'popularity.desc', page: 1 }),
      fetchDiscoverAnime({ sort_by: 'vote_average.desc', 'vote_average.gte': 7.5, page: 1 }),
      fetchDiscoverAnime({ sort_by: 'first_air_date.desc', page: 1 }),
    ])
      .then(([pop, top, rec]) => {
        if (!active) return;
        setTrending(pop.items);
        setPopular(top.items);
        setRecent(rec.items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading && trending.length === 0) return <CategoryHomeSkeleton />;

  return (
    <div className="flex w-full flex-col items-center justify-center bg-[#050507]">
      <MediaList items={trending.slice(0, 5)} listType="slider-banner" />
      <div className="mt-9 flex w-full flex-col px-3 sm:px-6 xl:px-8">
        <MediaList
          items={trending}
          listName={t('trending-anime') || 'Anime Sedang Tren'}
          listType="slider-card"
          navigationButtons
          showMoreList
          onClickViewMore={() => navigate('/anime/trending')}
        />
        <Spacer y={10} />
        <MediaList
          items={popular}
          listName={t('popular-anime') || 'Anime Rating Tertinggi'}
          listType="slider-card"
          navigationButtons
          showMoreList
          onClickViewMore={() => navigate('/anime/popular')}
        />
        <Spacer y={10} />
        <MediaList
          items={recent}
          listName={t('recent-episodes') || 'Anime Rilisan Terbaru'}
          listType="slider-card"
          navigationButtons
          showMoreList
          onClickViewMore={() => navigate('/anime/recent-episodes')}
        />
        <Spacer y={12} />
      </div>
    </div>
  );
};

export const DonghuaHomePage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [trending, setTrending] = useState<IMedia[]>([]);
  const [popular, setPopular] = useState<IMedia[]>([]);
  const [recent, setRecent] = useState<IMedia[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchDiscoverDonghua({ sort_by: 'popularity.desc', page: 1 }),
      fetchDiscoverDonghua({ sort_by: 'vote_average.desc', page: 1 }),
      fetchDiscoverDonghua({ sort_by: 'first_air_date.desc', page: 1 }),
    ])
      .then(([pop, top, rec]) => {
        if (!active) return;
        setTrending(pop.items);
        setPopular(top.items);
        setRecent(rec.items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading && trending.length === 0) return <CategoryHomeSkeleton />;

  return (
    <div className="flex w-full flex-col items-center justify-center bg-[#050507]">
      <MediaList items={trending.slice(0, 5)} listType="slider-banner" />
      <div className="mt-9 flex w-full flex-col px-3 sm:px-6 xl:px-8">
        <MediaList
          items={trending}
          listName={t('trending-donghua') || 'Donghua Sedang Tren'}
          listType="slider-card"
          navigationButtons
          showMoreList
          onClickViewMore={() => navigate('/donghua/trending')}
        />
        <Spacer y={10} />
        <MediaList
          items={popular}
          listName={t('popular-donghua') || 'Donghua Populer'}
          listType="slider-card"
          navigationButtons
          showMoreList
          onClickViewMore={() => navigate('/donghua/popular')}
        />
        <Spacer y={10} />
        <MediaList
          items={recent}
          listName={t('recent-donghua-episodes') || 'Donghua Rilisan Terbaru'}
          listType="slider-card"
          navigationButtons
          showMoreList
          onClickViewMore={() => navigate('/donghua/recent-episodes')}
        />
        <Spacer y={12} />
      </div>
    </div>
  );
};
