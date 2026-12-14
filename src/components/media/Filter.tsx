import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Chip, Divider, Input } from '@/src/components/ui/nextui';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Slider,
} from '@/src/components/elements/Primitives';
import {
  animeFormat,
  animeGenres,
  animeSeason,
  animeSort,
  animeStatus,
  sortMovieTvItems,
  tvStatus,
} from '@/src/constants/filterItems';
import { GENRES_MOVIE, GENRES_TV } from '@/src/data/catalog';

interface FilterProps {
  mediaType: 'movie' | 'tv' | 'anime' | 'donghua';
  onClose?: () => void;
}

const FORMAT_LABELS: Record<string, string> = {
  TV: 'Serial TV',
  TV_SHORT: 'Serial Pendek',
  MOVIE: 'Film Layar Lebar',
  SPECIAL: 'Spesial',
  OVA: 'OVA',
  ONA: 'ONA / Donghua',
  MUSIC: 'Musik',
};

const SEASON_LABELS: Record<string, string> = {
  WINTER: 'Musim Dingin',
  SPRING: 'Musim Semi',
  SUMMER: 'Musim Panas',
  FALL: 'Musim Gugur',
};

const STATUS_LABELS: Record<string, string> = {
  RELEASING: 'Sedang Tayang',
  FINISHED: 'Selesai Tayang',
  NOT_YET_RELEASED: 'Segera Hadir',
  CANCELLED: 'Dibatalkan',
  HIATUS: 'Hiatus',
};

const TV_STATUS_LABELS: Record<string, string> = {
  '0': 'Sedang Berjalan',
  '1': 'Direncanakan',
  '2': 'Dalam Produksi',
  '3': 'Selesai',
  '4': 'Dibatalkan',
  '5': 'Episode Perdana',
};

export const Filter = ({ mediaType, onClose }: FilterProps) => {
  const { t } = useTranslation('discover');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const isAsianAnim = mediaType === 'anime' || mediaType === 'donghua';

  const initialGenres = isAsianAnim
    ? (searchParams.get('genres') || '').split(',').filter(Boolean)
    : (searchParams.get('with_genres') || '').split(',').filter(Boolean);

  const [selectedGenres, setSelectedGenres] = useState<string[]>(initialGenres);
  const [sortBy, setSortBy] = useState<string>(
    searchParams.get('sort_by') ||
      searchParams.get('sort') ||
      (isAsianAnim ? 'popularity_desc' : 'popularity.desc'),
  );
  const [minRating, setMinRating] = useState<number[]>([
    Number(searchParams.get('vote_average.gte') || 0),
  ]);
  const [year, setYear] = useState<string>(
    searchParams.get('year') || searchParams.get('primary_release_year') || '',
  );
  const [format, setFormat] = useState<string>(searchParams.get('format') || 'ALL');
  const [season, setSeason] = useState<string>(searchParams.get('season') || 'ALL');
  const [status, setStatus] = useState<string>(searchParams.get('status') || 'ALL');

  const toggleGenre = (val: string) => {
    setSelectedGenres((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val],
    );
  };

  const getBaseDiscoverPath = () => {
    if (mediaType === 'movie') return '/discover/movies';
    if (mediaType === 'tv') return '/discover/tv-shows';
    if (mediaType === 'donghua') return '/discover/donghua';
    return '/discover/anime';
  };

  const handleApply = () => {
    const params = new URLSearchParams();
    if (isAsianAnim) {
      if (selectedGenres.length > 0) params.set('genres', selectedGenres.join(','));
      if (sortBy) params.set('sort', sortBy);
      if (year) params.set('year', year);
      if (format && format !== 'ALL') params.set('format', format);
      if (season && season !== 'ALL') params.set('season', season);
      if (status && status !== 'ALL') params.set('status', status);
      navigate(`${getBaseDiscoverPath()}?${params.toString()}`);
    } else {
      if (selectedGenres.length > 0) params.set('with_genres', selectedGenres.join(','));
      if (sortBy) params.set('sort_by', sortBy);
      if (minRating[0] > 0) params.set('vote_average.gte', String(minRating[0]));
      if (year) params.set('primary_release_year', year);
      if (mediaType === 'tv' && status && status !== 'ALL') params.set('with_status', status);
      navigate(`${getBaseDiscoverPath()}?${params.toString()}`);
    }
    onClose?.();
  };

  const handleReset = () => {
    setSelectedGenres([]);
    setSortBy(isAsianAnim ? 'popularity_desc' : 'popularity.desc');
    setMinRating([0]);
    setYear('');
    setFormat('ALL');
    setSeason('ALL');
    setStatus('ALL');
    navigate(getBaseDiscoverPath());
    onClose?.();
  };

  const genreEntries: [string, string][] = isAsianAnim
    ? animeGenres.map((g) => [g, g])
    : Object.entries(mediaType === 'movie' ? GENRES_MOVIE : GENRES_TV);

  return (
    <div className="flex h-full flex-col gap-5 py-2">
      {/* Urutkan */}
      <div className="flex flex-col gap-2">
        <h6 className="text-sm font-semibold text-foreground">
          {t('sort-by') || 'Urutkan Berdasarkan'}
        </h6>
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(isAsianAnim ? animeSort : sortMovieTvItems).map((item) => (
              <SelectItem key={item} value={item}>
                {t(item) || item}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Divider />

      {/* Genre */}
      <div className="flex flex-col gap-2.5">
        <h6 className="text-sm font-semibold text-foreground">{t('genres') || 'Genre'}</h6>
        <div className="flex flex-wrap gap-2">
          {genreEntries.map(([id, label]) => {
            const active = selectedGenres.includes(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => toggleGenre(id)}
                className="cursor-pointer"
              >
                <Chip color={active ? 'primary' : 'default'} variant={active ? 'solid' : 'flat'}>
                  {label}
                </Chip>
              </button>
            );
          })}
        </div>
      </div>

      <Divider />

      {/* Tahun Rilis */}
      <div className="flex flex-col gap-2">
        <h6 className="text-sm font-semibold text-foreground">
          {t('release-year') || 'Tahun Rilis'}
        </h6>
        <Input
          type="number"
          placeholder="mis. 2024"
          value={year}
          onValueChange={setYear}
          variant="bordered"
          size="sm"
        />
      </div>

      {/* Rating Slider untuk Film & Serial TV */}
      {!isAsianAnim ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h6 className="text-sm font-semibold text-foreground">
              {t('vote-average') || 'Rating Minimum'}
            </h6>
            <span className="text-xs font-semibold text-primary">{minRating[0]} / 10</span>
          </div>
          <Slider
            min={0}
            max={10}
            step={0.5}
            value={minRating}
            onValueChange={setMinRating}
            color="primary"
          />
        </div>
      ) : null}

      {/* Filter Khusus Anime & Donghua */}
      {isAsianAnim ? (
        <>
          <div className="flex flex-col gap-2">
            <h6 className="text-sm font-semibold text-foreground">{t('format') || 'Format'}</h6>
            <Select value={format} onValueChange={setFormat}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Format</SelectItem>
                {animeFormat.map((f) => (
                  <SelectItem key={f} value={f}>
                    {FORMAT_LABELS[f] || f}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <h6 className="text-sm font-semibold text-foreground">{t('season') || 'Musim'}</h6>
            <Select value={season} onValueChange={setSeason}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Musim</SelectItem>
                {animeSeason.map((s) => (
                  <SelectItem key={s} value={s}>
                    {SEASON_LABELS[s] || s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <h6 className="text-sm font-semibold text-foreground">{t('status') || 'Status'}</h6>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                {animeStatus.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABELS[s] || s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </>
      ) : null}

      {/* Status Serial TV */}
      {mediaType === 'tv' ? (
        <div className="flex flex-col gap-2">
          <h6 className="text-sm font-semibold text-foreground">
            {t('tv-status') || 'Status Penayangan'}
          </h6>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Status</SelectItem>
              {Object.entries(tvStatus).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {TV_STATUS_LABELS[k] || v}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}

      <div className="mt-auto flex items-center gap-3 pt-4">
        <Button variant="flat" fullWidth onPress={handleReset}>
          {t('reset') || 'Atur Ulang'}
        </Button>
        <Button
          color="primary"
          fullWidth
          onPress={handleApply}
          className="bg-gradient-to-r from-[#E11D48] to-[#F97316] font-semibold text-white"
        >
          {t('discover') || 'Terapkan'}
        </Button>
      </div>
    </div>
  );
};

export default Filter;
