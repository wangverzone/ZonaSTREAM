import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { tv } from 'tailwind-variants';
import {
  Flame,
  Film,
  Tv,
  Sparkles,
  Compass,
  TrendingUp as LucideTrend,
  Search as LucideSearch,
  Home as LucideHome,
  History as LucideHistory,
  Settings as LucideSettings,
  User as LucideUser,
  FolderHeart,
  Users,
  Bookmark,
  Calendar,
  Clapperboard,
} from 'lucide-react';
import { Button, Divider, cn } from '@/src/components/ui/nextui';
import { useSoraSettings } from '@/src/hooks/useLocalStorage';
import { ScrollArea, ScrollBar, ScrollCorner, ScrollViewport } from '@/src/components/elements/ScrollArea';
import { Popover, PopoverContent, PopoverTrigger } from '@/src/components/elements/Primitives';
import ChevronLeft from '@/src/assets/icons/ChevronLeftIcon';
import ChevronRight from '@/src/assets/icons/ChevronRightIcon';

const sidebarWrapperStyles = tv({
  base: 'fixed z-[1001] hidden flex-col justify-between bg-[#050507]/95 backdrop-blur-2xl border-r border-white/[0.06] transition-[width,_left,_top] duration-200 sm:flex',
  variants: {
    mini: {
      true: 'w-[80px]',
      false: 'w-[250px]',
    },
    boxed: {
      true: 'left-[15px] top-[15px] h-[calc(100vh_-_30px)] rounded-medium border border-white/[0.09] bg-[#0A0A0F]/95 shadow-2xl',
      false: 'left-0 top-0 h-screen',
    },
  },
  defaultVariants: {
    mini: false,
    boxed: false,
  },
});

const SideBar = () => {
  const { t } = useTranslation('sidebar');
  const location = useLocation();
  const { sidebarMiniMode, sidebarBoxedMode, sidebarHoverMode, sidebarStyleMode } = useSoraSettings();
  const [isHovering, setIsHovering] = useState(false);

  const isExpanded = !sidebarMiniMode.value || (sidebarHoverMode.value && isHovering);

  const getActiveClasses = (isActive: boolean) => {
    const style = sidebarStyleMode.value || 'rounded-all';
    const radiusClass =
      style === 'pill-all'
        ? 'rounded-full'
        : style === 'pill-one-side'
          ? 'rounded-r-full rounded-l-none'
          : style === 'rounded-one-side'
            ? 'rounded-r-medium rounded-l-none'
            : 'rounded-xl';

    return cn(
      'group relative flex h-11 w-full items-center gap-x-3 px-3 text-sm font-medium transition-all duration-150 whitespace-nowrap',
      radiusClass,
      isActive
        ? 'bg-gradient-to-r from-[#E11D48]/20 to-[#F97316]/10 text-white font-semibold ring-1 ring-[#E11D48]/30'
        : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100',
      !isExpanded && 'justify-center px-0',
    );
  };

  const mainLinks = [
    { name: 'home', label: t('home'), path: '/', icon: LucideHome, end: true },
    { name: 'discover', label: t('discover'), path: '/discover', icon: Compass, end: false },
    { name: 'trending', label: t('trending'), path: '/trending/all/today', icon: LucideTrend, end: false },
    { name: 'schedule', label: 'Jadwal Tayang', path: '/jadwal', icon: Calendar, end: false },
    { name: 'shorts', label: 'Trailer Singkat', path: '/shorts', icon: Clapperboard, end: false },
    { name: 'search', label: t('search'), path: '/search/movie', icon: LucideSearch, end: false },
  ];

  const mediaLinks = [
    {
      name: 'anime',
      path: '/anime',
      icon: Sparkles,
      subItems: [
        { label: t('anime-popular'), subtitle: t('anime-popular-subtitle'), to: '/anime/popular' },
        { label: t('anime-trending'), subtitle: t('anime-trending-subtitle'), to: '/anime/trending' },
        { label: t('anime-recent-episodes'), subtitle: t('anime-recent-episodes-subtitle'), to: '/anime/recent-episodes' },
      ],
    },
    {
      name: 'donghua',
      path: '/donghua',
      icon: Flame,
      subItems: [
        { label: t('donghua-popular'), subtitle: t('donghua-popular-subtitle'), to: '/donghua/popular' },
        { label: t('donghua-trending'), subtitle: t('donghua-trending-subtitle'), to: '/donghua/trending' },
        { label: t('donghua-recent-episodes'), subtitle: t('donghua-recent-episodes-subtitle'), to: '/donghua/recent-episodes' },
      ],
    },
    {
      name: 'movies',
      path: '/movies',
      icon: Film,
      subItems: [
        { label: t('movies-popular'), subtitle: t('movies-popular-subtitle'), to: '/movies/popular' },
        { label: t('movies-now-playing'), subtitle: t('movies-now-playing-subtitle'), to: '/movies/now-playing' },
        { label: t('movies-upcoming'), subtitle: t('movies-upcoming-subtitle'), to: '/movies/upcoming' },
        { label: t('movies-top-rated'), subtitle: t('movies-top-rated-subtitle'), to: '/movies/top-rated' },
      ],
    },
    {
      name: 'tv-shows',
      path: '/tv-shows',
      icon: Tv,
      subItems: [
        { label: t('tv-shows-popular'), subtitle: t('tv-shows-popular-subtitle'), to: '/tv-shows/popular' },
        { label: t('tv-shows-airing-today'), subtitle: t('tv-shows-airing-today-subtitle'), to: '/tv-shows/airing-today' },
        { label: t('tv-shows-on-the-air'), subtitle: t('tv-shows-on-the-air-subtitle'), to: '/tv-shows/on-the-air' },
        { label: t('tv-shows-top-rated'), subtitle: t('tv-shows-top-rated-subtitle'), to: '/tv-shows/top-rated' },
      ],
    },
  ];

  const libraryLinks = [
    { name: 'daftar-saya', label: 'Daftar Saya', path: '/daftar-saya', icon: Bookmark },
    { name: 'history', label: t('history'), path: '/watch-history', icon: LucideHistory },
    { name: 'profile', label: t('profile'), path: '/profil', icon: LucideUser },
    { name: 'collections', label: t('collections'), path: '/lists', icon: FolderHeart },
    { name: 'people', label: t('people'), path: '/people', icon: Users },
  ];

  return (
    <aside
      onMouseEnter={() => {
        if (sidebarHoverMode.value && sidebarMiniMode.value) setIsHovering(true);
      }}
      onMouseLeave={() => {
        if (sidebarHoverMode.value && sidebarMiniMode.value) setIsHovering(false);
      }}
      className={sidebarWrapperStyles({
        mini: !isExpanded,
        boxed: sidebarBoxedMode.value,
      })}
    >
      {/* Brand Wordmark */}
      <div
        className={cn(
          'flex h-[68px] shrink-0 items-center px-4 border-b border-white/[0.06]',
          isExpanded ? 'justify-between' : 'justify-center',
        )}
      >
        <NavLink
          to="/"
          aria-label="Beranda ZonaSTREAM"
          className="font-display text-xl font-extrabold tracking-tight select-none whitespace-nowrap"
        >
          {isExpanded ? (
            <span className="text-white">
              Zona<span className="bg-gradient-to-r from-[#E11D48] to-[#F97316] bg-clip-text text-transparent">STREAM</span>
            </span>
          ) : (
            <span className="bg-gradient-to-r from-[#E11D48] to-[#F97316] bg-clip-text text-2xl font-extrabold text-transparent">
              Z
            </span>
          )}
        </NavLink>
        {isExpanded ? (
          <Button
            isIconOnly
            size="sm"
            variant="light"
            radius="full"
            aria-label="Perkecil bilah samping"
            onPress={() => sidebarMiniMode.set(!sidebarMiniMode.value)}
            className="text-zinc-400 hover:text-white"
          >
            <ChevronLeft width={18} height={18} />
          </Button>
        ) : null}
      </div>

      {/* Navigation */}
      <ScrollArea type="hover" className="flex-1 px-3 py-3">
        <ScrollViewport>
          <div className="flex flex-col gap-y-1">
            {mainLinks.map((item) => (
              <NavLink
                key={item.name}
                to={item.path}
                end={item.end}
                className={({ isActive }) => getActiveClasses(isActive)}
                title={!isExpanded ? item.label : undefined}
              >
                {({ isActive }) => (
                  <>
                    <item.icon
                      size={19}
                      className={cn('shrink-0', isActive ? 'text-[#F97316]' : 'text-zinc-400 group-hover:text-zinc-200')}
                    />
                    {isExpanded ? <span className="truncate">{item.label}</span> : null}
                  </>
                )}
              </NavLink>
            ))}

            <Divider className="my-2.5 bg-white/[0.07]" />

            {isExpanded ? (
              <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-zinc-500">
                Kategori Tayangan
              </p>
            ) : null}

            {mediaLinks.map((item) => {
              const isSectionActive = location.pathname.startsWith(item.path);
              return (
                <div key={item.name} className="flex items-center gap-1">
                  <NavLink
                    to={item.path}
                    className={getActiveClasses(isSectionActive)}
                    title={!isExpanded ? t(item.name) : undefined}
                  >
                    <item.icon
                      size={19}
                      className={cn('shrink-0', isSectionActive ? 'text-[#F97316]' : 'text-zinc-400 group-hover:text-zinc-200')}
                    />
                    {isExpanded ? <span className="truncate flex-1">{t(item.name)}</span> : null}
                  </NavLink>
                  {isExpanded ? (
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Menu ${t(item.name)}`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/[0.06] hover:text-white cursor-pointer"
                        >
                          <ChevronRight width={16} height={16} />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent
                        side="right"
                        align="start"
                        sideOffset={12}
                        className="w-72 border border-white/10 bg-[#111116]/95 p-2 backdrop-blur-2xl shadow-2xl"
                      >
                        <div className="flex flex-col gap-1">
                          {item.subItems.map((sub) => (
                            <NavLink
                              key={sub.to}
                              to={sub.to}
                              className={({ isActive }) =>
                                cn(
                                  'flex flex-col rounded-xl px-3 py-2 transition-colors',
                                  isActive
                                    ? 'bg-[#E11D48]/15 text-white'
                                    : 'text-zinc-300 hover:bg-white/[0.06]',
                                )
                              }
                            >
                              <span className="text-sm font-semibold">{sub.label}</span>
                              <span className="line-clamp-1 text-xs text-zinc-400">
                                {sub.subtitle}
                              </span>
                            </NavLink>
                          ))}
                        </div>
                      </PopoverContent>
                    </Popover>
                  ) : null}
                </div>
              );
            })}

            <Divider className="my-2.5 bg-white/[0.07]" />

            {isExpanded ? (
              <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-zinc-500">
                Pustaka Anda
              </p>
            ) : null}

            {libraryLinks.map((item) => (
              <NavLink
                key={item.name}
                to={item.path}
                className={({ isActive }) => getActiveClasses(isActive)}
                title={!isExpanded ? item.label : undefined}
              >
                {({ isActive }) => (
                  <>
                    <item.icon
                      size={19}
                      className={cn('shrink-0', isActive ? 'text-[#F97316]' : 'text-zinc-400 group-hover:text-zinc-200')}
                    />
                    {isExpanded ? <span className="truncate">{item.label}</span> : null}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </ScrollViewport>
        <ScrollBar />
        <ScrollCorner />
      </ScrollArea>

      {/* Bottom Settings & Expand */}
      <div className="flex flex-col gap-1.5 border-t border-white/[0.07] p-3">
        {!isExpanded ? (
          <Button
            isIconOnly
            size="sm"
            variant="light"
            radius="full"
            aria-label="Perluas bilah samping"
            onPress={() => sidebarMiniMode.set(false)}
            className="mx-auto text-zinc-400 hover:text-white"
          >
            <ChevronRight width={18} height={18} />
          </Button>
        ) : null}
        <NavLink
          to="/settings"
          className={({ isActive }) => getActiveClasses(isActive)}
          title={!isExpanded ? t('settings') : undefined}
        >
          {({ isActive }) => (
            <>
              <LucideSettings
                size={19}
                className={cn('shrink-0', isActive ? 'text-[#F97316]' : 'text-zinc-400')}
              />
              {isExpanded ? <span className="truncate">{t('settings')}</span> : null}
            </>
          )}
        </NavLink>
      </div>
    </aside>
  );
};

export default SideBar;
