import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Swiper, SwiperSlide } from 'swiper/react';
import { FreeMode, Navigation } from 'swiper/modules';
import type { Swiper as SwiperType } from 'swiper';
import { Check, Film, Play, Plus, Star } from 'lucide-react';
import { Button } from '@/src/components/ui/nextui';
import { AspectRatio } from '@/src/components/elements/Primitives';
import { useWatchlistStore } from '@/src/store/watchlistStore';
import { formatTmdbScore, getItemLink, getQuickWatchLink } from '@/src/components/media/CardItem';
import { getMediaTitle, type IMedia } from '@/src/types/media';
import ChevronLeft from '@/src/assets/icons/ChevronLeftIcon';
import ChevronRight from '@/src/assets/icons/ChevronRightIcon';

interface TopTenRowProps {
  items: IMedia[];
  title?: string;
}

export const TopTenRow = ({ items, title = 'Top 10 Hari Ini' }: TopTenRowProps) => {
  const navigate = useNavigate();
  const swiperRef = useRef<SwiperType | null>(null);
  const [slideProgress, setSlideProgress] = useState({ isBeginning: true, isEnd: false });
  const { toggleWatchlist, isInWatchlist } = useWatchlistStore();

  const topTen = items.filter((item) => item.mediaType !== 'people').slice(0, 10);
  if (topTen.length === 0) return null;

  return (
    <section className="flex w-full min-w-0 flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h2 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
            {title}
          </h2>
          <span className="hidden text-xs font-medium text-zinc-400 sm:inline">
            Paling banyak ditonton hari ini di ZonaSTREAM
          </span>
        </div>

        <div className="hidden items-center gap-1.5 sm:flex">
          <Button
            isIconOnly
            size="sm"
            radius="full"
            variant="flat"
            isDisabled={slideProgress.isBeginning}
            onPress={() => swiperRef.current?.slidePrev()}
            aria-label="Sebelumnya"
            className="border border-white/10 bg-white/[0.06] text-white hover:bg-white/15"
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
            className="border border-white/10 bg-white/[0.06] text-white hover:bg-white/15"
          >
            <ChevronRight width={18} height={18} />
          </Button>
        </div>
      </div>

      {/* Horizontal Top 10 Slider */}
      <Swiper
        modules={[FreeMode, Navigation]}
        spaceBetween={18}
        slidesPerView="auto"
        freeMode
        onSwiper={(sw) => {
          swiperRef.current = sw;
          setSlideProgress({ isBeginning: sw.isBeginning, isEnd: sw.isEnd });
        }}
        onSlideChange={(sw) => {
          setSlideProgress({ isBeginning: sw.isBeginning, isEnd: sw.isEnd });
        }}
        className="w-full !py-3"
      >
        {topTen.map((item, idx) => {
          const rank = idx + 1;
          const titleItem = getMediaTitle(item.title);
          const poster = item.posterPath || item.backdropPath;
          const rating = formatTmdbScore(item.voteAverage);
          const year = item.releaseDate ? String(item.releaseDate).slice(0, 4) : '';
          const saved = isInWatchlist(item.id, item.mediaType);

          return (
            <SwiperSlide key={`top10-${item.mediaType}-${item.id}`} className="!w-auto">
              <Link
                to={getItemLink(item)}
                className="group relative flex items-end pl-1 pr-1"
              >
                {/* Giant Outline Rank Number (Netflix-style) */}
                <span
                  aria-hidden="true"
                  className={`top10-rank-outline pointer-events-none z-0 select-none font-black leading-[0.78] tracking-tighter tabular-nums ${
                    rank === 10
                      ? '-mr-5 text-[104px] sm:-mr-6 sm:text-[132px]'
                      : '-mr-4 text-[118px] sm:-mr-6 sm:text-[148px]'
                  }`}
                >
                  {rank}
                </span>

                {/* Poster Card */}
                <div className="relative z-10 w-[148px] overflow-hidden rounded-xl border border-white/10 bg-[#0B0B10] transition-all duration-300 ease-out group-hover:-translate-y-1.5 group-hover:border-[#E11D48]/65 group-hover:shadow-[0_22px_48px_-12px_rgba(225,29,72,0.55)] sm:w-[168px] md:w-[180px]">
                  <AspectRatio ratio={2 / 3} className="w-full overflow-hidden bg-[#121218]">
                    {poster ? (
                      <img
                        src={poster}
                        alt={titleItem}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.08]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#121218]">
                        <Film size={26} className="text-zinc-600" />
                      </div>
                    )}
                  </AspectRatio>

                  {/* Hover Interactive Overlay */}
                  <div className="absolute inset-0 z-10 flex flex-col justify-between bg-gradient-to-t from-[#050507]/95 via-[#050507]/50 to-transparent p-2.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    <div className="flex items-center justify-between gap-1">
                      {rating ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-bold text-amber-400 backdrop-blur-md tabular-nums">
                          <Star size={10} className="fill-amber-400" />
                          {rating}
                        </span>
                      ) : (
                        <span />
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          toggleWatchlist(item);
                        }}
                        aria-label={saved ? 'Hapus dari Daftar Tonton' : '+ Daftar Tonton'}
                        className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md transition hover:scale-110 ${
                          saved
                            ? 'border-emerald-400/60 bg-emerald-500/85 text-white'
                            : 'border-white/25 bg-black/65 text-white hover:bg-white/20'
                        }`}
                      >
                        {saved ? <Check size={13} strokeWidth={3} /> : <Plus size={14} />}
                      </button>
                    </div>

                    <div className="flex items-center justify-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          navigate(getQuickWatchLink(item));
                        }}
                        aria-label={`Putar ${titleItem}`}
                        className="flex h-12 w-12 scale-90 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[#E11D48] to-[#F97316] text-white shadow-[0_0_28px_rgba(225,29,72,0.85)] ring-4 ring-white/15 transition-transform duration-200 group-hover:scale-100"
                      >
                        <Play size={20} className="ml-0.5 fill-white" />
                      </button>
                    </div>

                    <div className="flex flex-col gap-0.5">
                      <p className="line-clamp-1 text-xs font-bold text-white">{titleItem}</p>
                      <span className="text-[10px] text-zinc-300 tabular-nums">
                        {year ? `${year} · ` : ''}Peringkat #{rank}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            </SwiperSlide>
          );
        })}
      </Swiper>
    </section>
  );
};

export default TopTenRow;
