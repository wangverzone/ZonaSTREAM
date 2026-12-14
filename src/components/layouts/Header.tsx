import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMotionValueEvent } from 'framer-motion';
import {
  Search as SearchIcon,
  LogOut,
  User as UserLucide,
  X,
  Star,
  Bookmark,
  History,
  Settings,
  Clapperboard,
  Compass,
} from 'lucide-react';
import { signOut as firebaseSignOut } from 'firebase/auth';
import { toast } from 'sonner';
import { Avatar, Button, Divider, Spacer } from '@/src/components/ui/nextui';
import { useTheme } from '@/src/context/ThemeProvider';
import { useColorDarkenLighten } from '@/src/hooks/useHelpers';
import { useSoraSettings } from '@/src/hooks/useLocalStorage';
import { useHeaderOptions } from '@/src/hooks/useRouteMeta';
import {
  useAuthStore,
  useLayout,
  type SoraUser,
} from '@/src/store/layoutStore';
import { Popover, PopoverContent, PopoverTrigger } from '@/src/components/elements/Primitives';
import {
  languages,
  listCustomThemeColors,
  listDefaultThemeColors,
} from '@/src/constants/settings';
import { changeLanguage } from '@/src/i18n';
import { auth } from '@/src/lib/firebase';
import { searchMultiTmdb } from '@/src/services/tmdb';
import { SHORTCUT_EVENTS } from '@/src/hooks/useGlobalShortcuts';
import { sanitizeSearchQuery } from '@/src/utils/sanitize';
import { getMediaTitle, type IMedia } from '@/src/types/media';
import Arrow from '@/src/assets/icons/ArrowIcon';
import Brush from '@/src/assets/icons/BrushIcon';
import GlobalIcon from '@/src/assets/icons/GlobalIcon';
import Tick from '@/src/assets/icons/TickIcon';

const MEDIA_BADGE_LABELS: Record<NonNullable<IMedia['mediaType']>, string> = {
  movie: 'Film',
  tv: 'Serial TV',
  anime: 'Anime',
  donghua: 'Donghua',
  people: 'Pemeran',
};

const TOP_NAV_LINKS = [
  { label: 'Beranda', to: '/', end: true },
  { label: 'Anime', to: '/anime', end: false },
  { label: 'Donghua', to: '/donghua', end: false },
  { label: 'Film', to: '/movies', end: false },
  { label: 'Serial TV', to: '/tv-shows', end: false },
  { label: 'Jadwal', to: '/jadwal', end: false },
  { label: 'Obrolan', to: '/chat', end: false },
] as const;

function getMediaDetailHref(item: IMedia): string {
  if (item.mediaType === 'movie') return `/movies/${item.id}`;
  if (item.mediaType === 'tv') return `/tv-shows/${item.id}`;
  if (item.mediaType === 'anime') return `/anime/${item.id}/overview`;
  if (item.mediaType === 'donghua') return `/donghua/${item.id}/overview`;
  return `/people/${item.id}/overview`;
}

/* ─── Ikon Kaca Pembesar yang Melebar Saat Diklik ────────────────────────── */
const ExpandingHeaderSearch = () => {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<IMedia[]>([]);
  const [loading, setLoading] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    const onFocusSearch = () => {
      setExpanded(true);
      window.setTimeout(() => inputRef.current?.focus(), 60);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener(SHORTCUT_EVENTS.FOCUS_SEARCH, onFocusSearch);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(SHORTCUT_EVENTS.FOCUS_SEARCH, onFocusSearch);
    };
  }, []);

  useEffect(() => {
    const cleaned = sanitizeSearchQuery(query);
    if (!cleaned) {
      setResults([]);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchMultiTmdb(cleaned, 1);
        if (active) setResults(res.items.slice(0, 7));
      } finally {
        if (active) setLoading(false);
      }
    }, 260);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  const handleOpenSearch = () => {
    setExpanded(true);
    window.setTimeout(() => inputRef.current?.focus(), 60);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeSearchQuery(query);
    setExpanded(false);
    if (cleaned) {
      navigate(`/search/all/${encodeURIComponent(cleaned)}`);
    } else {
      navigate('/search/all');
    }
  };

  return (
    <div ref={boxRef} className="relative flex items-center">
      {!expanded ? (
        <button
          type="button"
          onClick={handleOpenSearch}
          aria-label="Cari tayangan"
          title="Cari tayangan ( / )"
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-zinc-200 transition-colors hover:bg-white/10 hover:text-white"
        >
          <SearchIcon className="h-[19px] w-[19px]" />
        </button>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="absolute right-0 top-1/2 z-[1050] flex h-10 w-[min(calc(100vw-110px),320px)] -translate-y-1/2 items-center gap-2 rounded-full border border-white/20 bg-[#0B0B11]/95 px-3.5 shadow-[0_10px_32px_rgba(0,0,0,0.65)] backdrop-blur-xl transition-all duration-200 focus-within:border-white/40 lg:static lg:w-[270px] lg:translate-y-0 xl:w-[310px]"
        >
          <SearchIcon className="h-4 w-4 shrink-0 text-zinc-300" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            maxLength={120}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari Film, Anime, Donghua..."
            aria-label="Pencarian katalog tayangan"
            className="w-full min-w-0 bg-transparent text-xs text-white placeholder:text-zinc-400 outline-none sm:text-[13px]"
          />
          <button
            type="button"
            onClick={() => {
              if (query) {
                setQuery('');
                setResults([]);
                inputRef.current?.focus();
              } else {
                setExpanded(false);
              }
            }}
            aria-label={query ? 'Hapus pencarian' : 'Tutup pencarian'}
            className="cursor-pointer text-zinc-400 transition-colors hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </form>
      )}

      {expanded && sanitizeSearchQuery(query).length > 0 ? (
        <div className="absolute right-0 top-12 z-[1100] w-[min(calc(100vw-24px),380px)] overflow-hidden rounded-2xl border border-white/12 bg-[#0B0B10]/95 shadow-[0_24px_70px_rgba(0,0,0,0.92)] backdrop-blur-2xl">
          {loading ? (
            <div className="p-4 text-center text-xs text-zinc-400">Mencari tayangan...</div>
          ) : results.length === 0 ? (
            <div className="p-4 text-center text-xs text-zinc-400">
              Tidak ditemukan hasil untuk “{sanitizeSearchQuery(query)}”.
            </div>
          ) : (
            <div className="flex max-h-[420px] flex-col divide-y divide-white/[0.06] overflow-y-auto">
              {results.map((item) => (
                <Link
                  key={`${item.mediaType}-${item.id}`}
                  to={getMediaDetailHref(item)}
                  onClick={() => setExpanded(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-white/[0.07]"
                >
                  <div className="h-14 w-10 shrink-0 overflow-hidden rounded-lg bg-zinc-900">
                    {item.posterPath ? (
                      <img
                        src={item.posterPath}
                        alt={getMediaTitle(item.title)}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <p className="line-clamp-1 text-sm font-semibold text-white">
                      {getMediaTitle(item.title)}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                      <span className="font-medium text-zinc-300">
                        {MEDIA_BADGE_LABELS[item.mediaType ?? 'movie']}
                      </span>
                      {item.releaseDate ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{String(item.releaseDate).slice(0, 4)}</span>
                        </>
                      ) : null}
                      {item.voteAverage ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5 text-amber-400 tabular-nums">
                            <Star className="h-3 w-3 fill-amber-400" />
                            {Number(item.voteAverage).toFixed(1)}
                          </span>
                        </>
                      ) : null}
                    </div>
                  </div>
                </Link>
              ))}
              <button
                type="button"
                onClick={handleSubmit}
                className="w-full cursor-pointer bg-white/[0.03] py-2.5 text-center text-xs font-semibold text-white/90 transition hover:bg-white/[0.08]"
              >
                Lihat semua hasil untuk “{sanitizeSearchQuery(query)}” →
              </button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};

/* ─── Avatar Profil Privasi (Hanya Lingkaran Kecil / Inisial 1 Huruf) ────── */
export const MultiLevelDropdown = ({ user }: { user?: SoraUser | null }) => {
  const { t, i18n } = useTranslation('header');
  const { setTheme, theme: currentTheme } = useTheme();
  const { signOut, openAuthModal } = useAuthStore();
  const navigate = useNavigate();
  const [currentLevel, setCurrentLevel] = useState('general');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const { isLightDarkThemeOnly, currentThemeColor } = useSoraSettings();
  const { isDark } = useColorDarkenLighten();

  const locale = i18n.language || 'id';
  const displayName = user?.name || user?.email?.split('@')[0] || 'Pengguna';
  const initialLetter = displayName.trim().charAt(0).toUpperCase() || 'Z';

  const handleLogout = async () => {
    setIsDropdownOpen(false);
    try {
      await firebaseSignOut(auth);
    } catch {
      // abaikan jika sesi lokal
    }
    signOut();
    toast.success('Anda telah keluar dari akun ZonaSTREAM.');
  };

  type MenuItem = {
    id: string;
    title: string;
    showIcon?: boolean;
    icon?: React.ReactNode;
    action: () => void;
    currentValue?: string | null;
    isCurrent?: boolean;
  };

  const dropdownLevel = useMemo(() => {
    return [
      {
        id: 'general',
        showTitle: true,
        showAvatar: true,
        showBackButton: false,
        backButtonAction: () => {},
        title: user ? displayName : 'Akun ZonaSTREAM',
        subtitle: user?.email || undefined,
        isTitleClickable: true,
        titleAction: () => {
          setIsDropdownOpen(false);
          if (user) navigate('/profil');
          else openAuthModal('sign-in');
        },
        listItems: [
          ...(user
            ? [
                {
                  id: 'profile',
                  title: 'Profil Saya',
                  showIcon: true,
                  icon: <UserLucide size={17} />,
                  action: () => {
                    setIsDropdownOpen(false);
                    navigate('/profil');
                  },
                },
              ]
            : []),
          {
            id: 'daftar-saya',
            title: 'Daftar Saya',
            showIcon: true,
            icon: <Bookmark size={17} />,
            action: () => {
              setIsDropdownOpen(false);
              navigate('/daftar-saya');
            },
          },
          {
            id: 'watch-history',
            title: 'Riwayat Tontonan',
            showIcon: true,
            icon: <History size={17} />,
            action: () => {
              setIsDropdownOpen(false);
              navigate('/watch-history');
            },
          },
          {
            id: 'shorts',
            title: 'Trailer Singkat',
            showIcon: true,
            icon: <Clapperboard size={17} />,
            action: () => {
              setIsDropdownOpen(false);
              navigate('/shorts');
            },
          },
          {
            id: 'discover',
            title: 'Jelajahi Katalog',
            showIcon: true,
            icon: <Compass size={17} />,
            action: () => {
              setIsDropdownOpen(false);
              navigate('/discover');
            },
          },
          {
            id: 'settings',
            title: 'Pengaturan',
            showIcon: true,
            icon: <Settings size={17} />,
            action: () => {
              setIsDropdownOpen(false);
              navigate('/settings');
            },
          },
          {
            id: 'language',
            title: t('language') || 'Bahasa',
            showIcon: true,
            icon: <GlobalIcon width={18} height={18} />,
            action: () => setCurrentLevel('language'),
            currentValue: t(locale),
          },
          {
            id: 'display',
            title: t('display') || 'Tampilan',
            showIcon: true,
            icon: <Brush width={18} height={18} />,
            action: () => setCurrentLevel('display'),
          },
          {
            id: 'sign-up-log-out',
            title: user ? t('log-out') || 'Keluar' : t('sign-in') || 'Masuk / Daftar',
            showIcon: true,
            icon: user ? <LogOut size={17} className="text-[#E11D48]" /> : <UserLucide size={17} />,
            action: () => {
              if (user) {
                void handleLogout();
              } else {
                setIsDropdownOpen(false);
                openAuthModal('sign-in');
              }
            },
          },
        ] as MenuItem[],
      },
      {
        id: 'language',
        showTitle: true,
        showAvatar: false,
        showBackButton: true,
        backButtonAction: () => setCurrentLevel('general'),
        title: t('language') || 'Bahasa',
        isTitleClickable: false,
        titleAction: () => {},
        listItems: languages.map((lang) => ({
          id: lang,
          title: t(lang),
          showIcon: false,
          action: () => changeLanguage(lang),
          isCurrent: locale === lang,
        })) as MenuItem[],
      },
      {
        id: 'display',
        showTitle: true,
        showAvatar: false,
        showBackButton: true,
        backButtonAction: () => setCurrentLevel('general'),
        title: t('display') || 'Tampilan',
        isTitleClickable: false,
        titleAction: () => {},
        listItems: (isLightDarkThemeOnly.value
          ? [
              {
                id: 'theme',
                title: t('theme') || 'Tema',
                showIcon: true,
                icon: <Brush width={18} height={18} />,
                action: () => setCurrentLevel('theme'),
                currentValue:
                  currentTheme === 'system' ? t('system') : isDark ? t('dark') : t('light'),
              },
              {
                id: 'theme-color',
                title: t('theme-color') || 'Warna Tema',
                showIcon: true,
                icon: <Brush width={18} height={18} />,
                action: () => setCurrentLevel('theme-color'),
                currentValue: t(currentThemeColor.value || 'red'),
              },
            ]
          : listCustomThemeColors.map((themeName) => ({
              id: themeName,
              title: themeName,
              showIcon: false,
              action: () => setTheme(themeName),
              isCurrent: currentTheme === themeName,
            }))) as MenuItem[],
      },
      {
        id: 'theme',
        showTitle: true,
        showAvatar: false,
        showBackButton: true,
        backButtonAction: () => setCurrentLevel('display'),
        title: t('theme') || 'Tema',
        isTitleClickable: false,
        titleAction: () => {},
        listItems: [
          {
            id: 'dark',
            title: t('dark'),
            showIcon: false,
            action: () => setTheme('dark'),
            isCurrent: isDark && currentTheme !== 'system',
          },
          {
            id: 'light',
            title: t('light'),
            showIcon: false,
            action: () => setTheme('light'),
            isCurrent: !isDark && currentTheme !== 'system',
          },
          {
            id: 'system',
            title: t('system'),
            showIcon: false,
            action: () => setTheme('system'),
            isCurrent: currentTheme === 'system',
          },
        ] as MenuItem[],
      },
      {
        id: 'theme-color',
        showTitle: true,
        showAvatar: false,
        showBackButton: true,
        backButtonAction: () => setCurrentLevel('display'),
        title: t('theme-color') || 'Warna Tema',
        isTitleClickable: false,
        titleAction: () => {},
        listItems: listDefaultThemeColors.map((colorName) => ({
          id: colorName,
          title: t(colorName),
          showIcon: false,
          action: () => {
            currentThemeColor.set(colorName);
            const prefix = isDark ? 'dark' : 'light';
            setTheme(colorName === 'red' && isDark ? 'dark' : `${prefix}-${colorName}`);
          },
          isCurrent: (currentThemeColor.value || 'red') === colorName,
        })) as MenuItem[],
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    user,
    displayName,
    t,
    locale,
    isLightDarkThemeOnly.value,
    currentTheme,
    isDark,
    currentThemeColor,
    navigate,
    openAuthModal,
    setTheme,
  ]);

  const current = dropdownLevel.find((lvl) => lvl.id === currentLevel);

  return (
    <Popover
      open={isDropdownOpen}
      onOpenChange={(open) => {
        setIsDropdownOpen(open);
        if (!open) setCurrentLevel('general');
      }}
    >
      <PopoverTrigger asChild>
        {user ? (
          <button
            type="button"
            aria-label="Menu profil pengguna"
            className="flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-white/20 bg-white/10 text-sm font-bold text-white transition-all hover:scale-105 hover:border-white/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt="Avatar profil"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <span aria-hidden="true">{initialLetter}</span>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => openAuthModal('sign-in')}
            aria-label="Masuk atau daftar akun"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/[0.08] text-zinc-100 transition-all hover:border-white/40 hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <UserLucide className="h-[18px] w-[18px]" />
          </button>
        )}
      </PopoverTrigger>

      {user ? (
        <PopoverContent
          side="bottom"
          align="end"
          alignOffset={-2}
          className="z-[1100] max-h-[480px] min-w-[260px] overflow-y-auto rounded-2xl border border-white/12 bg-[#0E0E14]/96 p-2 shadow-[0_24px_70px_rgba(0,0,0,0.88)] backdrop-blur-2xl"
        >
          {current ? (
            <div className="flex w-full flex-col gap-y-1">
              <button
                type="button"
                onClick={current.isTitleClickable ? current.titleAction : current.backButtonAction}
                className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition hover:bg-white/[0.06]"
              >
                {current.showBackButton ? <Arrow direction="left" width={17} height={17} /> : null}
                {current.showAvatar ? (
                  <Avatar
                    size="sm"
                    src={user.photoURL || undefined}
                    name={initialLetter}
                    color="primary"
                  />
                ) : null}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">{current.title}</p>
                  {'subtitle' in current && current.subtitle ? (
                    <p className="truncate text-[11px] text-zinc-400">{current.subtitle}</p>
                  ) : null}
                </div>
              </button>

              <Divider className="my-1 bg-white/10" />

              <div className="flex w-full flex-col gap-y-0.5">
                {current.listItems.map((item) => (
                  <Button
                    key={item.id}
                    type="button"
                    fullWidth
                    variant="light"
                    onPress={item.action}
                    className="flex h-10 flex-row items-center justify-between gap-x-4 rounded-xl px-2.5 text-zinc-200 hover:bg-white/[0.07]"
                  >
                    <div className="flex items-center gap-x-2.5">
                      {item.showIcon ? (
                        item.icon
                      ) : item.isCurrent ? (
                        <Tick width={17} height={17} className="text-[#F97316]" />
                      ) : (
                        <Spacer x={4} />
                      )}
                      <span className="text-sm font-medium">{item.title}</span>
                    </div>
                    <div className="flex items-center gap-x-1.5 text-xs text-zinc-400">
                      {item.currentValue ? <span>{item.currentValue}</span> : null}
                      {item.id === 'language' || item.id === 'display' || item.id === 'theme' || item.id === 'theme-color' ? (
                        <Arrow direction="right" width={15} height={15} />
                      ) : null}
                    </div>
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
        </PopoverContent>
      ) : null}
    </Popover>
  );
};

/* ─── Single Floating Luxury Top Navbar (Netflix / Apple TV+ Style) ─────── */
export const Header = ({
  user,
  hasTopBanner = false,
}: {
  user?: SoraUser | null;
  hasTopBanner?: boolean;
}) => {
  const { scrollY } = useLayout();
  const [isScrolled, setIsScrolled] = useState(false);
  const { disableLayoutPadding } = useHeaderOptions();

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const next = latest > 24;
    if (next !== isScrolled) setIsScrolled(next);
  });

  const showGlassBackdrop = isScrolled || !disableLayoutPadding;

  return (
    <header
      className={`fixed inset-x-0 z-[1000] hidden h-[68px] w-full transition-[top] duration-200 sm:block ${
        hasTopBanner ? 'top-9' : 'top-0'
      }`}
    >
      {/* Background layer: transparan saat di atas hero, kaca gelap halus saat digulir */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-all duration-300 ${
          showGlassBackdrop
            ? 'border-b border-white/[0.08] bg-[#050507]/82 shadow-[0_12px_40px_rgba(0,0,0,0.65)] backdrop-blur-xl'
            : 'border-b border-transparent bg-gradient-to-b from-[#050507]/80 via-[#050507]/30 to-transparent'
        }`}
      />

      <div className="relative mx-auto flex h-full w-full max-w-[1600px] items-center justify-between gap-3 px-4 md:gap-5 md:px-6 lg:gap-8 lg:px-10 xl:px-14">
        {/* Zona 1: Wordmark Brand */}
        <Link
          to="/"
          aria-label="Beranda ZonaSTREAM"
          className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 md:text-xl lg:text-[22px]"
        >
          Zona
          <span className="bg-gradient-to-r from-[#E11D48] to-[#F97316] bg-clip-text text-transparent">
            STREAM
          </span>
        </Link>

        {/* Zona 2: Navigasi Utama Sebaris */}
        <nav
          aria-label="Navigasi utama"
          className="flex min-w-0 items-center gap-3 overflow-x-auto scrollbar-hide text-[12.5px] font-medium md:gap-5 md:text-[13.5px] lg:gap-7 lg:text-[14px]"
        >
          {TOP_NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'font-semibold text-white after:absolute after:inset-x-0 after:-bottom-1 after:h-[2px] after:rounded-full after:bg-white'
                    : 'text-zinc-300/85 hover:text-white'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        {/* Zona 3: Pencarian Melebar & Avatar Profil Privasi */}
        <div className="flex shrink-0 items-center justify-end gap-2 md:gap-3">
          <ExpandingHeaderSearch />
          <MultiLevelDropdown user={user} />
        </div>
      </div>
    </header>
  );
};
