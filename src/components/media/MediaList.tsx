import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, FreeMode, Navigation } from 'swiper/modules';
import type { Swiper as SwiperType } from 'swiper';
import { Button, Pagination, cn } from '@/src/components/ui/nextui';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/elements/Primitives';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/src/components/elements/Sheet';
import { ListViewChangeButton } from '@/src/components/elements/SharedElements';
import { BannerItem } from '@/src/components/media/BannerItem';
import { CardItem } from '@/src/components/media/CardItem';
import { Filter } from '@/src/components/media/Filter';
import { useSoraSettings } from '@/src/hooks/useLocalStorage';
import { animeSort, sortMovieTvItems } from '@/src/constants/filterItems';
import type { IMedia } from '@/src/types/media';
import { getMediaTitle } from '@/src/types/media';
import ChevronLeft from '@/src/assets/icons/ChevronLeftIcon';
import ChevronRight from '@/src/assets/icons/ChevronRightIcon';
import FilterIcon from '@/src/assets/icons/FilterIcon';

/* ─── MediaListBanner (80vh Hero + Dynamic Ambient Glow + 5-Slide Dock) ─────── */
export const MediaListBanner = ({
  items,
  isCompact = false,
}: {
  items: IMedia[];
  isCompact?: boolean;
}) => {
  const featuredItems = (items || []).slice(0, 5);
  const featuredKey = featuredItems.map((i) => `${i.mediaType}-${i.id}`).join('|');
  const mainSwiperRef = useRef<SwiperType | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [featuredKey]);

  if (featuredItems.length === 0) return null;

  const activeItem = featuredItems[activeIndex] || featuredItems[0];
  const ambientSrc = activeItem?.backdropPath || activeItem?.posterPath || '';

  return (
    <div className="relative w-full">
      {/* Dynamic Ambient Glow mengikuti warna dominan poster/backdrop aktif */}
      {!isCompact && ambientSrc ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 inset-x-0 z-0 h-56 overflow-hidden opacity-45 transition-opacity duration-700"
        >
          <img
            key={ambientSrc}
            src={ambientSrc}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full scale-125 object-cover blur-[110px] saturate-150 transition-all duration-700"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#050507]/60 to-[#050507]" />
        </div>
      ) : null}

      <div className="relative z-10 w-full">
        <Swiper
          key={featuredKey}
          onSwiper={(sw) => {
            mainSwiperRef.current = sw;
          }}
          modules={[Autoplay, Navigation]}
          autoplay={{ delay: 7000, disableOnInteraction: false }}
          loop={featuredItems.length > 1}
          speed={650}
          spaceBetween={0}
          slidesPerView={1}
          onSlideChange={(swiper) => setActiveIndex(swiper.realIndex)}
          className="w-full"
        >
          {featuredItems.map((item, idx) => (
            <SwiperSlide key={`${item.mediaType}-${item.id}`}>
              <BannerItem
                active={activeIndex === idx}
                backdropPath={item.backdropPath || ''}
                posterPath={item.posterPath || ''}
                genreIds={item.genreIds}
                genres={item.genres}
                genresAnime={item.genresAnime}
                id={item.id}
                mediaType={item.mediaType}
                overview={item.overview}
                releaseDate={item.releaseDate}
                title={item.title}
                trailer={item.trailer}
                voteAverage={item.voteAverage}
                isCompact={isCompact}
              />
            </SwiperSlide>
          ))}
        </Swiper>

        {/* Indikator Slide Interaktif di Pojok Kanan Bawah (5 Tayangan Unggulan) */}
        {featuredItems.length > 1 ? (
          <div className="absolute bottom-3.5 right-3.5 z-20 flex items-center gap-2.5 rounded-2xl border border-white/12 bg-black/55 px-3 py-2 shadow-[0_14px_40px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:bottom-10 sm:right-10 sm:gap-3 sm:px-3.5 sm:py-2.5 lg:right-14">
            <span className="hidden font-mono text-xs font-bold tabular-nums text-white/75 sm:inline">
              {String(activeIndex + 1).padStart(2, '0')} /{' '}
              {String(featuredItems.length).padStart(2, '0')}
            </span>

            <div className="flex items-center gap-1.5">
              {featuredItems.map((item, idx) => {
                const isCurrent = activeIndex === idx;
                return (
                  <button
                    key={`hero-ind-${item.id}`}
                    type="button"
                    onClick={() => mainSwiperRef.current?.slideToLoop(idx)}
                    aria-label={`Tampilkan tayangan unggulan ${idx + 1}: ${getMediaTitle(item.title)}`}
                    title={getMediaTitle(item.title)}
                    className={cn(
                      'h-2 cursor-pointer rounded-full transition-all duration-300',
                      isCurrent
                        ? 'w-9 bg-gradient-to-r from-[#E11D48] to-[#F97316] shadow-[0_0_14px_rgba(249,115,22,0.75)]'
                        : 'w-2.5 bg-white/25 hover:bg-white/55',
                    )}
                  />
                );
              })}
            </div>

            <div className="hidden items-center gap-1 border-l border-white/15 pl-2 sm:flex">
              <button
                type="button"
                onClick={() => mainSwiperRef.current?.slidePrev()}
                aria-label="Slide sebelumnya"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white/75 transition hover:bg-white/15 hover:text-white"
              >
                <ChevronLeft width={16} height={16} />
              </button>
              <button
                type="button"
                onClick={() => mainSwiperRef.current?.slideNext()}
                aria-label="Slide berikutnya"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white/75 transition hover:bg-white/15 hover:text-white"
              >
                <ChevronRight width={16} height={16} />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

/* ─── MediaListCard (Horizontal Slider) ────────────────────────────────────── */
export const MediaListCard = ({
  items,
  isCoverCard = false,
  isEpisodeCard = false,
  navigationButtonsTop,
  setSlideProgress,
  swiperRef,
}: {
  items: IMedia[];
  isCoverCard?: boolean;
  isEpisodeCard?: boolean;
  navigationButtonsTop?: string;
  setSlideProgress?: (val: { isBeginning: boolean; isEnd: boolean }) => void;
  swiperRef?: React.MutableRefObject<SwiperType | null>;
}) => {
  return (
    <div className={cn('relative w-full', navigationButtonsTop)}>
      <Swiper
        modules={[FreeMode, Navigation]}
        spaceBetween={16}
        slidesPerView="auto"
        freeMode
        onSwiper={(sw) => {
          if (swiperRef) swiperRef.current = sw;
          setSlideProgress?.({ isBeginning: sw.isBeginning, isEnd: sw.isEnd });
        }}
        onSlideChange={(sw) => {
          setSlideProgress?.({ isBeginning: sw.isBeginning, isEnd: sw.isEnd });
        }}
        className="w-full !py-2"
      >
        {items.map((item, idx) => (
          <SwiperSlide key={`${item.mediaType}-${item.id}-${idx}`} className="!w-auto">
            <CardItem
              item={item}
              linkTo={isCoverCard ? `/lists/${item.id}` : undefined}
              isCoverCard={isCoverCard}
              isEpisodeCard={isEpisodeCard}
              isSliderCard
            />
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
};

/* ─── MediaListGrid ────────────────────────────────────────────────────────── */
export const MediaListGrid = ({
  items,
  isCoverCard = false,
  isEpisodeCard = false,
}: {
  items: IMedia[];
  isCoverCard?: boolean;
  isEpisodeCard?: boolean;
}) => {
  const { listViewType } = useSoraSettings();
  const mode = isCoverCard ? 'cover' : listViewType.value || 'card';

  if (mode === 'cover') {
    return (
      <div className="grid w-full grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <CardItem
            key={`${item.id}`}
            item={item}
            linkTo={`/lists/${item.id}`}
            isCoverCard
          />
        ))}
      </div>
    );
  }

  if (mode === 'table') {
    return (
      <div className="flex w-full flex-col gap-4">
        {items.map((item, idx) => (
          <CardItem
            key={`${item.mediaType}-${item.id}-${idx}`}
            item={item}
            isEpisodeCard={isEpisodeCard}
            viewTypeOverride="table"
          />
        ))}
      </div>
    );
  }

  if (mode === 'detail') {
    return (
      <div className="grid w-full grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {items.map((item, idx) => (
          <CardItem
            key={`${item.mediaType}-${item.id}-${idx}`}
            item={item}
            isEpisodeCard={isEpisodeCard}
            viewTypeOverride="detail"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="grid w-full grid-cols-2 gap-4 xs:grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
      {items.map((item, idx) => (
        <CardItem
          key={`${item.mediaType}-${item.id}-${idx}`}
          item={item}
          isEpisodeCard={isEpisodeCard}
          viewTypeOverride="card"
        />
      ))}
    </div>
  );
};

/* ─── Main MediaList Wrapper ───────────────────────────────────────────────── */
export interface IMediaListProps {
  items: IMedia[];
  listName?: string;
  listType?: 'slider-card' | 'slider-banner' | 'grid';
  isCoverCard?: boolean;
  isEpisodeCard?: boolean;
  isCompactBanner?: boolean;
  showMoreList?: boolean;
  onClickViewMore?: () => void;
  navigationButtons?: boolean;
  showListTypeChangeButton?: boolean;
  showFilterButton?: boolean;
  mediaType?: 'movie' | 'tv' | 'anime' | 'donghua';
  sortValue?: string;
  onSortChange?: (val: string) => void;
  currentPage?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
}

export const MediaList = ({
  items,
  listName,
  listType = 'slider-card',
  isCoverCard = false,
  isEpisodeCard = false,
  isCompactBanner = false,
  showMoreList = false,
  onClickViewMore,
  navigationButtons = false,
  showListTypeChangeButton = false,
  showFilterButton = false,
  mediaType = 'movie',
  sortValue,
  onSortChange,
  currentPage = 1,
  totalPages = 1,
  onPageChange,
}: IMediaListProps) => {
  const { t } = useTranslation();
  const { isShowTopPagination } = useSoraSettings();
  const swiperRef = useRef<SwiperType | null>(null);
  const [slideProgress, setSlideProgress] = useState({ isBeginning: true, isEnd: false });
  const [filterOpen, setFilterOpen] = useState(false);

  if (listType === 'slider-banner') {
    return <MediaListBanner items={items} isCompact={isCompactBanner} />;
  }

  const isAsianAnim = mediaType === 'anime' || mediaType === 'donghua';

  return (
    <section className="flex w-full min-w-0 flex-col gap-3">
      {/* Header Row */}
      {listName || showMoreList || navigationButtons || showListTypeChangeButton || showFilterButton ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {listName ? (
            <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {listName}
            </h2>
          ) : (
            <div />
          )}

          <div className="flex flex-wrap items-center gap-2">
            {onSortChange ? (
              <div className="w-[190px]">
                <Select value={sortValue} onValueChange={onSortChange}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder={t('sort-by') || 'Urutkan'} />
                  </SelectTrigger>
                  <SelectContent>
                    {(isAsianAnim ? animeSort : sortMovieTvItems).map((opt) => (
                      <SelectItem key={opt} value={opt}>
                        {t(opt, { ns: 'discover' }) || opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            {showFilterButton ? (
              <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
                <SheetTrigger asChild>
                  <Button
                    variant="flat"
                    color="primary"
                    size="sm"
                    startContent={<FilterIcon width={16} height={16} />}
                  >
                    {t('filter') || 'Filter'}
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-[min(calc(100vw-24px),360px)] sm:w-[400px] overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle>{t('filter') || 'Filter Tayangan'}</SheetTitle>
                  </SheetHeader>
                  <Filter mediaType={mediaType} onClose={() => setFilterOpen(false)} />
                </SheetContent>
              </Sheet>
            ) : null}

            {showListTypeChangeButton ? <ListViewChangeButton /> : null}

            {showMoreList && onClickViewMore ? (
              <Button
                variant="flat"
                radius="full"
                size="sm"
                onPress={onClickViewMore}
                className="font-semibold"
              >
                {t('view-more') || 'Lihat Semua'}
              </Button>
            ) : null}

            {navigationButtons && listType === 'slider-card' ? (
              <div className="hidden items-center gap-1.5 sm:flex">
                <Button
                  isIconOnly
                  size="sm"
                  radius="full"
                  variant="flat"
                  isDisabled={slideProgress.isBeginning}
                  onPress={() => swiperRef.current?.slidePrev()}
                  aria-label="Sebelumnya"
                >
                  <ChevronLeft width={18} height={18} />
                </Button>
                <Button
                  isIconOnly
                  size="sm"
                  radius="full"
                  variant="flat"
                  isDisabled={slideProgress.isEnd}
                  onPress={() => swiperRef.current?.slideNext()}
                  aria-label="Berikutnya"
                >
                  <ChevronRight width={18} height={18} />
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Top Pagination */}
      {listType === 'grid' && isShowTopPagination.value && totalPages > 1 && onPageChange ? (
        <div className="my-2 flex justify-center">
          <Pagination total={totalPages} page={currentPage} onChange={onPageChange} />
        </div>
      ) : null}

      {/* List Content */}
      {items.length === 0 ? (
        <div className="flex min-h-[200px] w-full flex-col items-center justify-center rounded-large border border-white/[0.08] bg-[#111116]/70 p-8 text-center">
          <p className="text-base font-medium text-foreground/70">
            Tidak ada tayangan yang ditemukan.
          </p>
        </div>
      ) : listType === 'grid' ? (
        <MediaListGrid
          items={items}
          isCoverCard={isCoverCard}
          isEpisodeCard={isEpisodeCard}
        />
      ) : (
        <MediaListCard
          items={items}
          isCoverCard={isCoverCard}
          isEpisodeCard={isEpisodeCard}
          swiperRef={swiperRef}
          setSlideProgress={setSlideProgress}
        />
      )}

      {/* Bottom Pagination */}
      {listType === 'grid' && totalPages > 1 && onPageChange ? (
        <div className="mt-6 flex justify-center">
          <Pagination total={totalPages} page={currentPage} onChange={onPageChange} />
        </div>
      ) : null}
    </section>
  );
};

export default MediaList;
