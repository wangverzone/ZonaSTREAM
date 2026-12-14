import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search as SearchIcon } from 'lucide-react';
import { Button, Card, CardBody, Chip, Input } from '@/src/components/ui/nextui';
import { MediaList } from '@/src/components/media/MediaList';
import {
  ANIME_LIST,
  DONGHUA_LIST,
  GENRES_MOVIE,
  GENRES_TV,
  MOVIES,
  TV_SHOWS,
} from '@/src/data/catalog';
import {
  fetchDiscoverAnime,
  fetchDiscoverDonghua,
  fetchDiscoverMovies,
  fetchDiscoverTv,
  searchMultiTmdb,
} from '@/src/services/tmdb';
import { type IMedia } from '@/src/types/media';
import { sanitizeSearchQuery } from '@/src/utils/sanitize';

const ANIME_GENRE_TO_TMDB_TV_ID: Record<string, string> = {
  Action: '10759',
  Adventure: '10759',
  Comedy: '35',
  Drama: '18',
  Fantasy: '10765',
  Mystery: '9648',
  'Sci-Fi': '10765',
  Supernatural: '10765',
};

export const DiscoverIndexPage = () => {
  const { t } = useTranslation('discover');
  const cards = [
    {
      title: t('discover-movies') || 'Jelajahi Film',
      subtitle: 'Saring berdasarkan genre, tahun rilis, rating, dan popularitas',
      to: '/discover/movies',
      backdrop: MOVIES[0]?.backdropPath,
    },
    {
      title: t('discover-tv') || 'Jelajahi Serial TV',
      subtitle: 'Temukan serial unggulan, sedang tayang, dan populer global',
      to: '/discover/tv-shows',
      backdrop: TV_SHOWS[0]?.backdropPath,
    },
    {
      title: t('discover-anime') || 'Jelajahi Anime',
      subtitle: 'Koleksi anime Jepang terpopuler dan rilisan musim terbaru',
      to: '/discover/anime',
      backdrop: ANIME_LIST[0]?.backdropPath,
    },
    {
      title: t('discover-donghua') || 'Jelajahi Donghua',
      subtitle: 'Koleksi animasi Tiongkok aksi, fantasi, dan kultivasi terbaik',
      to: '/discover/donghua',
      backdrop: DONGHUA_LIST[0]?.backdropPath,
    },
  ];

  return (
    <div className="flex w-full flex-col gap-6 px-3 py-6 sm:px-6 xl:px-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold text-foreground">{t('discover') || 'Jelajahi Katalog'}</h1>
        <p className="text-sm text-foreground/70">
          Pilih kategori untuk menyaring Film, Serial TV, Anime, dan Donghua favorit Anda.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.to} to={c.to} className="group block">
            <Card
              isPressable
              isHoverable
              shadow="md"
              className="relative h-[220px] overflow-hidden border border-white/[0.08] bg-[#111116] transition-all group-hover:border-[#E11D48]"
            >
              <CardBody className="p-0">
                <img
                  src={c.backdrop}
                  alt={c.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover opacity-45 transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-[#09090B] via-[#09090B]/55 to-transparent p-5">
                  <h3 className="text-xl font-bold text-white">{c.title}</h3>
                  <p className="mt-1 text-xs text-white/75">{c.subtitle}</p>
                </div>
              </CardBody>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
};

export const DiscoverMediaPage = ({
  mediaType,
}: {
  mediaType: 'movie' | 'tv' | 'anime' | 'donghua';
}) => {
  const { t } = useTranslation('discover');
  const [searchParams, setSearchParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<IMedia[]>(
    mediaType === 'movie'
      ? MOVIES
      : mediaType === 'tv'
        ? TV_SHOWS
        : mediaType === 'donghua'
          ? DONGHUA_LIST
          : ANIME_LIST,
  );
  const [totalPages, setTotalPages] = useState(1);

  const isAsianAnim = mediaType === 'anime' || mediaType === 'donghua';

  const sortParam =
    searchParams.get('sort_by') ||
    searchParams.get('sort') ||
    (isAsianAnim ? 'popularity_desc' : 'popularity.desc');

  const activeGenres = useMemo(
    () =>
      isAsianAnim
        ? (searchParams.get('genres') || '').split(',').filter(Boolean)
        : (searchParams.get('with_genres') || '').split(',').filter(Boolean),
    [isAsianAnim, searchParams],
  );

  const minVote = Number(searchParams.get('vote_average.gte') || 0);
  const yearFilter =
    searchParams.get('year') || searchParams.get('primary_release_year') || '';

  useEffect(() => {
    let active = true;
    const mapSortToTmdb = (s: string) => {
      if (s === 'score_desc') return 'vote_average.desc';
      if (s === 'start_date_desc') return mediaType === 'movie' ? 'primary_release_date.desc' : 'first_air_date.desc';
      if (s === 'popularity_desc') return 'popularity.desc';
      return s;
    };

    const tmdbParams: Record<string, string | number | undefined> = {
      page,
      sort_by: mapSortToTmdb(sortParam),
    };
    if (minVote > 0) tmdbParams['vote_average.gte'] = minVote;
    if (yearFilter) {
      if (mediaType === 'movie') tmdbParams.primary_release_year = yearFilter;
      else tmdbParams.first_air_date_year = yearFilter;
    }

    if (activeGenres.length > 0) {
      if (isAsianAnim) {
        const mapped = activeGenres
          .map((g) => ANIME_GENRE_TO_TMDB_TV_ID[g])
          .filter(Boolean);
        if (mapped.length) tmdbParams.with_genres = mapped.join(',');
      } else {
        tmdbParams.with_genres = activeGenres.join(',');
      }
    }

    const fetcher =
      mediaType === 'movie'
        ? fetchDiscoverMovies
        : mediaType === 'tv'
          ? fetchDiscoverTv
          : mediaType === 'donghua'
            ? fetchDiscoverDonghua
            : fetchDiscoverAnime;

    fetcher(tmdbParams).then((res) => {
      if (!active) return;
      setItems(res.items);
      setTotalPages(res.totalPages);
    });

    return () => {
      active = false;
    };
  }, [mediaType, isAsianAnim, activeGenres, minVote, yearFilter, sortParam, page]);

  const handleSortChange = (nextSort: string) => {
    const next = new URLSearchParams(searchParams);
    if (isAsianAnim) next.set('sort', nextSort);
    else next.set('sort_by', nextSort);
    setSearchParams(next);
    setPage(1);
  };

  const titleLabel =
    mediaType === 'movie'
      ? t('discover-movies') || 'Jelajahi Film'
      : mediaType === 'tv'
        ? t('discover-tv') || 'Jelajahi Serial TV'
        : mediaType === 'donghua'
          ? t('discover-donghua') || 'Jelajahi Donghua'
          : t('discover-anime') || 'Jelajahi Anime';

  return (
    <div className="flex w-full flex-col gap-4 px-3 py-4 sm:px-6 xl:px-8">
      {activeGenres.length > 0 || minVote > 0 || yearFilter ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-foreground/60">Filter aktif:</span>
          {activeGenres.map((g) => (
            <Chip key={g} size="sm" color="primary" variant="flat">
              {isAsianAnim
                ? g
                : mediaType === 'movie'
                  ? GENRES_MOVIE[g] || g
                  : GENRES_TV[g] || g}
            </Chip>
          ))}
          {minVote > 0 ? (
            <Chip size="sm" color="warning" variant="flat">
              Rating &ge; {minVote}
            </Chip>
          ) : null}
          {yearFilter ? (
            <Chip size="sm" color="secondary" variant="flat">
              Tahun: {yearFilter}
            </Chip>
          ) : null}
          <Button
            size="sm"
            variant="light"
            color="danger"
            onPress={() => {
              setSearchParams(new URLSearchParams());
              setPage(1);
            }}
          >
            Hapus Filter
          </Button>
        </div>
      ) : null}

      <MediaList
        items={items}
        listName={titleLabel}
        listType="grid"
        mediaType={mediaType}
        showFilterButton
        showListTypeChangeButton
        sortValue={sortParam}
        onSortChange={handleSortChange}
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </div>
  );
};

/* ─── Real-Time TMDB /search/multi Page ────────────────────────────────────── */
const SEARCH_TABS: { id: 'all' | 'movie' | 'tv' | 'anime' | 'donghua' | 'people'; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'movie', label: 'Film' },
  { id: 'tv', label: 'Serial TV' },
  { id: 'anime', label: 'Anime' },
  { id: 'donghua', label: 'Donghua' },
  { id: 'people', label: 'Pemeran' },
];

export const SearchPage = ({
  searchType = 'all',
}: {
  searchType?: 'all' | 'movie' | 'tv' | 'anime' | 'donghua' | 'people';
}) => {
  const { query = '' } = useParams();
  const navigate = useNavigate();
  const decodedQuery = sanitizeSearchQuery(decodeURIComponent(query));

  const [inputValue, setInputValue] = useState(decodedQuery);
  const [activeFilter, setActiveFilter] = useState<typeof searchType>(searchType);
  const [page, setPage] = useState(1);
  const [rawItems, setRawItems] = useState<IMedia[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setInputValue(decodedQuery);
  }, [decodedQuery]);

  useEffect(() => {
    setActiveFilter(searchType);
  }, [searchType]);

  // Pencarian real-time ke katalog (debounce 280ms)
  useEffect(() => {
    let active = true;
    const cleaned = sanitizeSearchQuery(inputValue);
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchMultiTmdb(cleaned, page);
        if (!active) return;
        setRawItems(res.items);
        setTotalPages(res.totalPages);
      } finally {
        if (active) setLoading(false);
      }
    }, 280);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [inputValue, page]);

  const filteredItems = useMemo(() => {
    if (activeFilter === 'all') return rawItems;
    return rawItems.filter((item) => item.mediaType === activeFilter);
  }, [rawItems, activeFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeSearchQuery(inputValue);
    setPage(1);
    if (!cleaned) {
      navigate(`/search/${activeFilter}`);
    } else {
      navigate(`/search/${activeFilter}/${encodeURIComponent(cleaned)}`);
    }
  };

  return (
    <div className="flex w-full flex-col items-center px-3 py-4 sm:px-6 xl:px-8">
      <form
        onSubmit={handleSubmit}
        className="mb-4 mt-4 flex w-full max-w-3xl flex-row items-center gap-2 sm:gap-3"
      >
        <Input
          value={inputValue}
          onValueChange={(v) => {
            setInputValue(v);
            setPage(1);
          }}
          isClearable
          onClear={() => {
            setInputValue('');
            setPage(1);
          }}
          placeholder="Cari Film, Serial TV, Anime, Donghua, atau Pemeran..."
          variant="bordered"
          size="lg"
          startContent={<SearchIcon className="h-4 w-4 text-white/50" />}
        />
        <Button
          color="primary"
          type="submit"
          size="lg"
          className="h-12 shrink-0 bg-gradient-to-r from-[#E11D48] to-[#F97316] px-4 sm:px-6 font-bold text-white"
        >
          Cari
        </Button>
      </form>

      {/* Filter Cepat Hasil Multi-Pencarian */}
      <div className="mb-6 flex w-full max-w-3xl flex-wrap items-center justify-center gap-2">
        {SEARCH_TABS.map((tab) => (
          <Button
            key={tab.id}
            size="sm"
            radius="full"
            color={activeFilter === tab.id ? 'primary' : 'default'}
            variant={activeFilter === tab.id ? 'solid' : 'flat'}
            onPress={() => setActiveFilter(tab.id)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      <div className="w-full">
        {loading && rawItems.length === 0 ? (
          <div className="grid w-full grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {Array.from({ length: 12 }).map((_, idx) => (
              <div
                key={idx}
                className="aspect-[2/3] animate-pulse rounded-large border border-white/[0.06] bg-[#111116]"
              />
            ))}
          </div>
        ) : (
          <MediaList
            items={filteredItems}
            listName={
              inputValue.trim()
                ? `Hasil Pencarian "${inputValue.trim()}" (${filteredItems.length})`
                : 'Sedang Tren di ZonaSTREAM'
            }
            listType="grid"
            showListTypeChangeButton={activeFilter !== 'people'}
            currentPage={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        )}
      </div>
    </div>
  );
};
