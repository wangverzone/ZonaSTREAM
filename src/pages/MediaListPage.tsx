import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Card, CardBody, Chip } from '@/src/components/ui/nextui';
import { MediaList } from '@/src/components/media/MediaList';
import {
  ALL_TRENDING,
  ANIME_LIST,
  DONGHUA_LIST,
  GENRES_MOVIE,
  GENRES_TV,
  MOVIES,
  PEOPLE_AS_MEDIA,
  TV_SHOWS,
} from '@/src/data/catalog';
import {
  fetchDiscoverAnime,
  fetchDiscoverDonghua,
  fetchMovieCategory,
  fetchPopularPeople,
  fetchTrending,
  fetchTvCategory,
} from '@/src/services/tmdb';
import { animeGenres } from '@/src/constants/filterItems';
import featuredList from '@/src/constants/featuredList';
import type { IMedia } from '@/src/types/media';

export const MoviesCategoryPage = ({ category: propCategory }: { category?: string }) => {
  const params = useParams();
  const category = (propCategory || params.category || 'popular') as
    | 'popular'
    | 'now-playing'
    | 'upcoming'
    | 'top-rated';
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<IMedia[]>(MOVIES);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [category]);

  useEffect(() => {
    let active = true;
    fetchMovieCategory(category, page).then((res) => {
      if (!active) return;
      setItems(res.items);
      setTotalPages(res.totalPages);
    });
    return () => {
      active = false;
    };
  }, [category, page]);

  const titleKey =
    category === 'now-playing'
      ? 'now-playing-movies'
      : category === 'upcoming'
        ? 'upcoming-movies'
        : category === 'top-rated'
          ? 'top-rated-movies'
          : 'popular-movies';

  return (
    <div className="flex w-full flex-col px-3 py-4 sm:px-6 xl:px-8">
      <MediaList
        items={items}
        listName={t(titleKey)}
        listType="grid"
        showListTypeChangeButton
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </div>
  );
};

export const TvCategoryPage = ({ category: propCategory }: { category?: string }) => {
  const params = useParams();
  const category = (propCategory || params.category || 'popular') as
    | 'popular'
    | 'airing-today'
    | 'on-the-air'
    | 'top-rated';
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<IMedia[]>(TV_SHOWS);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [category]);

  useEffect(() => {
    let active = true;
    fetchTvCategory(category, page).then((res) => {
      if (!active) return;
      setItems(res.items);
      setTotalPages(res.totalPages);
    });
    return () => {
      active = false;
    };
  }, [category, page]);

  const titleKey =
    category === 'airing-today'
      ? 'airing-today-tv-shows'
      : category === 'on-the-air'
        ? 'on-the-air-tv-shows'
        : category === 'top-rated'
          ? 'top-rated-tv-shows'
          : 'popular-tv-shows';

  return (
    <div className="flex w-full flex-col px-3 py-4 sm:px-6 xl:px-8">
      <MediaList
        items={items}
        listName={t(titleKey)}
        listType="grid"
        showListTypeChangeButton
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </div>
  );
};

export const AnimeCategoryPage = ({ category: propCategory }: { category?: string }) => {
  const params = useParams();
  const category = propCategory || params.category || 'popular';
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<IMedia[]>(ANIME_LIST);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [category]);

  useEffect(() => {
    let active = true;
    const sortBy =
      category === 'recent-episodes'
        ? 'first_air_date.desc'
        : category === 'trending'
          ? 'popularity.desc'
          : 'vote_average.desc';
    fetchDiscoverAnime({ sort_by: sortBy, page }).then((res) => {
      if (!active) return;
      setItems(res.items);
      setTotalPages(res.totalPages);
    });
    return () => {
      active = false;
    };
  }, [category, page]);

  const titleKey =
    category === 'trending'
      ? 'trending-anime'
      : category === 'recent-episodes'
        ? 'recent-episodes'
        : 'popular-anime';

  return (
    <div className="flex w-full flex-col px-3 py-4 sm:px-6 xl:px-8">
      <MediaList
        items={items}
        listName={t(titleKey)}
        listType="grid"
        showListTypeChangeButton
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </div>
  );
};

export const DonghuaCategoryPage = ({ category: propCategory }: { category?: string }) => {
  const params = useParams();
  const category = propCategory || params.category || 'popular';
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<IMedia[]>(DONGHUA_LIST);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [category]);

  useEffect(() => {
    let active = true;
    const sortBy =
      category === 'recent-episodes'
        ? 'first_air_date.desc'
        : category === 'trending'
          ? 'popularity.desc'
          : 'vote_average.desc';
    fetchDiscoverDonghua({ sort_by: sortBy, page }).then((res) => {
      if (!active) return;
      setItems(res.items);
      setTotalPages(res.totalPages);
    });
    return () => {
      active = false;
    };
  }, [category, page]);

  const titleLabel =
    category === 'trending'
      ? t('trending-donghua') || 'Donghua Sedang Tren'
      : category === 'recent-episodes'
        ? t('recent-donghua-episodes') || 'Donghua Rilisan Terbaru'
        : t('popular-donghua') || 'Donghua Populer';

  return (
    <div className="flex w-full flex-col px-3 py-4 sm:px-6 xl:px-8">
      <MediaList
        items={items}
        listName={titleLabel}
        listType="grid"
        showListTypeChangeButton
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </div>
  );
};

export const TrendingPage = () => {
  const { mediaType = 'all', timeWindow = 'today' } = useParams();
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<IMedia[]>(ALL_TRENDING);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    let active = true;
    const apiMedia =
      mediaType === 'movie'
        ? 'movie'
        : mediaType === 'tv'
          ? 'tv'
          : mediaType === 'people'
            ? 'person'
            : 'all';
    const apiWindow = timeWindow === 'week' ? 'week' : 'day';

    if (mediaType === 'anime') {
      fetchDiscoverAnime({ sort_by: 'popularity.desc', page }).then((res) => {
        if (!active) return;
        setItems(res.items);
        setTotalPages(res.totalPages);
      });
    } else if (mediaType === 'donghua') {
      fetchDiscoverDonghua({ sort_by: 'popularity.desc', page }).then((res) => {
        if (!active) return;
        setItems(res.items);
        setTotalPages(res.totalPages);
      });
    } else {
      fetchTrending(apiMedia, apiWindow, page).then((res) => {
        if (!active) return;
        setItems(res.items);
        setTotalPages(res.totalPages);
      });
    }
    return () => {
      active = false;
    };
  }, [mediaType, timeWindow, page]);

  return (
    <div className="flex w-full flex-col px-3 py-4 sm:px-6 xl:px-8">
      <MediaList
        items={items}
        listName={`${t('trending.title') || 'Sedang Tren'} — ${timeWindow === 'week' ? 'Minggu Ini' : 'Hari Ini'}`}
        listType="grid"
        showListTypeChangeButton={mediaType !== 'people'}
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </div>
  );
};

export const PeopleListPage = () => {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<IMedia[]>(PEOPLE_AS_MEDIA);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    let active = true;
    fetchPopularPeople(page).then((res) => {
      if (!active) return;
      setItems(res.items);
      setTotalPages(res.totalPages);
    });
    return () => {
      active = false;
    };
  }, [page]);

  return (
    <div className="flex w-full flex-col px-3 py-4 sm:px-6 xl:px-8">
      <MediaList
        items={items}
        listName={t('popular-people') || 'Pemeran Populer'}
        listType="grid"
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </div>
  );
};

export const FeaturedListsPage = () => {
  const { t } = useTranslation();
  const listAsMedia: IMedia[] = featuredList.map((f) => ({
    id: f.id,
    title: f.name,
    backdropPath: f.backdropPath,
    posterPath: f.backdropPath,
    mediaType: 'movie',
  }));

  return (
    <div className="flex w-full flex-col px-3 py-4 sm:px-6 xl:px-8">
      <MediaList
        items={listAsMedia}
        listName={t('featured-lists') || 'Koleksi Pilihan'}
        listType="grid"
        isCoverCard
      />
    </div>
  );
};

export const ListDetailPage = () => {
  const { listId } = useParams();
  const found = featuredList.find((l) => String(l.id) === String(listId)) || featuredList[0];

  const items: IMedia[] = useMemo(() => {
    if (found.name.toLowerCase().includes('anime')) return [...ANIME_LIST, ...DONGHUA_LIST.slice(0, 4)];
    if (found.name.toLowerCase().includes('tv') || found.name.toLowerCase().includes('drama')) {
      return [...TV_SHOWS, ...MOVIES.slice(0, 4)];
    }
    return [...MOVIES, ...TV_SHOWS.slice(0, 4)];
  }, [found]);

  return (
    <div className="flex w-full flex-col gap-6 px-3 py-4 sm:px-6 xl:px-8">
      <div className="relative h-[220px] w-full overflow-hidden rounded-large border border-white/[0.08]">
        <img
          src={found.backdropPath}
          alt={found.name}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-45"
        />
        <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-[#09090B] via-[#09090B]/40 to-transparent p-6">
          <Chip color="primary" size="sm" variant="flat" className="mb-2 w-fit">
            Koleksi Pilihan ZonaSTREAM
          </Chip>
          <h1 className="text-2xl font-bold text-white sm:text-4xl">{found.name}</h1>
        </div>
      </div>

      <MediaList items={items} listType="grid" showListTypeChangeButton />
    </div>
  );
};

export const GenresPage = () => {
  const { type = 'movie' } = useParams();
  const { t } = useTranslation('genres');

  const entries: { id: string; name: string; to: string }[] = useMemo(() => {
    if (type === 'anime') {
      return animeGenres.map((g) => ({
        id: g,
        name: g,
        to: `/discover/anime?genres=${encodeURIComponent(g)}`,
      }));
    }
    if (type === 'donghua') {
      return animeGenres.map((g) => ({
        id: g,
        name: g,
        to: `/discover/donghua?genres=${encodeURIComponent(g)}`,
      }));
    }
    if (type === 'tv') {
      return Object.entries(GENRES_TV).map(([id, name]) => ({
        id,
        name,
        to: `/discover/tv-shows?with_genres=${id}`,
      }));
    }
    return Object.entries(GENRES_MOVIE).map(([id, name]) => ({
      id,
      name,
      to: `/discover/movies?with_genres=${id}`,
    }));
  }, [type]);

  return (
    <div className="flex w-full flex-col gap-6 px-3 py-4 sm:px-6 xl:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold text-foreground">
          {type === 'anime'
            ? t('anime-genres') || 'Genre Anime'
            : type === 'donghua'
              ? t('donghua-genres') || 'Genre Donghua'
              : type === 'tv'
                ? t('tv-show-genres') || 'Genre Serial TV'
                : t('movie-genres') || 'Genre Film'}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button
            as={Link}
            to="/genres/movie"
            size="sm"
            color={type === 'movie' ? 'primary' : 'default'}
            variant={type === 'movie' ? 'solid' : 'flat'}
          >
            Film
          </Button>
          <Button
            as={Link}
            to="/genres/tv"
            size="sm"
            color={type === 'tv' ? 'primary' : 'default'}
            variant={type === 'tv' ? 'solid' : 'flat'}
          >
            Serial TV
          </Button>
          <Button
            as={Link}
            to="/genres/anime"
            size="sm"
            color={type === 'anime' ? 'primary' : 'default'}
            variant={type === 'anime' ? 'solid' : 'flat'}
          >
            Anime
          </Button>
          <Button
            as={Link}
            to="/genres/donghua"
            size="sm"
            color={type === 'donghua' ? 'primary' : 'default'}
            variant={type === 'donghua' ? 'solid' : 'flat'}
          >
            Donghua
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {entries.map((genre) => (
          <Link key={genre.id} to={genre.to}>
            <Card
              isPressable
              isHoverable
              shadow="sm"
              className="h-24 border border-white/[0.08] bg-[#111116] transition-all hover:border-[#E11D48]"
            >
              <CardBody className="flex items-center justify-center text-center">
                <h5 className="text-base font-bold text-foreground">{genre.name}</h5>
              </CardBody>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
};
