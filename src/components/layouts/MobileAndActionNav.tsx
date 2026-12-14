import { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion, useTransform } from 'framer-motion';
import {
  Flame,
  Sparkles,
  Compass,
  Home as HomeLucide,
  Menu as MenuLucide,
  Search as SearchLucide,
  Film,
  Tv,
  History as HistoryLucide,
  Settings as SettingsLucide,
  User as UserLucide,
  Bookmark,
  Calendar,
  Clapperboard,
  Shuffle,
  MessageCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { tv } from 'tailwind-variants';
import { Button } from '@/src/components/ui/nextui';
import { Sheet, SheetContent, SheetTrigger } from '@/src/components/elements/Sheet';
import { useHeaderOptions } from '@/src/hooks/useRouteMeta';
import { useAuthStore, useHeaderStyle, useHistoryStack, useLayout, type SoraUser } from '@/src/store/layoutStore';
import { pickRandomTitle } from '@/src/services/randomTitle';
import Arrow from '@/src/assets/icons/ArrowIcon';

export const ActionButtons = () => {
  const location = useLocation();
  const { scrollY, viewportRef } = useLayout();
  const opacity = useTransform(scrollY, [0, 80], [0, 1]);
  const y = useTransform(scrollY, [0, 80], [100, 0]);
  const isWatch = location.pathname.includes('/watch');
  return (
    <motion.div
      style={{ opacity, y }}
      className={`fixed right-4 z-[3999] flex flex-col items-center sm:bottom-24 sm:right-6 ${
        isWatch
          ? 'bottom-[calc(5.25rem+env(safe-area-inset-bottom))]'
          : 'bottom-[calc(8.75rem+env(safe-area-inset-bottom))]'
      }`}
    >
      <Button
        size="md"
        radius="full"
        isIconOnly
        onPress={() => viewportRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
        className="bg-gradient-to-r from-[#E11D48] to-[#F97316] text-white shadow-xl shadow-[#E11D48]/30"
        aria-label="Kembali ke atas"
      >
        <Arrow direction="up" />
      </Button>
    </motion.div>
  );
};

export const MobileHeader = ({ hasTopBanner = false }: { hasTopBanner?: boolean }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, openAuthModal } = useAuthStore();
  const { historyBack } = useHistoryStack();
  const { scrollY, scrollDirection } = useLayout();
  const { startChangeScrollPosition } = useHeaderStyle();
  const {
    isShowMobileHeader,
    isShowTabLink,
    hideTabLinkWithLocation,
    currentMiniTitle,
    customHeaderChangeColorOnScroll,
  } = useHeaderOptions();

  const opacity = useTransform(
    scrollY,
    [0, startChangeScrollPosition, startChangeScrollPosition + 80],
    [0.4, 0.7, customHeaderChangeColorOnScroll ? (startChangeScrollPosition ? 1 : 0.9) : 1],
  );
  const y = useTransform(
    scrollY,
    [0, startChangeScrollPosition, startChangeScrollPosition + 80],
    [60, 60, customHeaderChangeColorOnScroll ? (startChangeScrollPosition ? 0 : 60) : 0],
  );

  if (!isShowMobileHeader) return null;

  const topOffsetClass = hasTopBanner ? 'top-9' : 'top-0';

  if (location.pathname === '/') {
    return (
      <motion.div
        initial={{ y: 0 }}
        animate={{ y: scrollDirection === 'down' ? -68 : 0 }}
        transition={{ duration: 0.35 }}
        className={`fixed ${topOffsetClass} z-[1000] flex h-[60px] w-full flex-row items-center justify-between border-b border-white/[0.07] bg-[#09090B]/85 px-4 backdrop-blur-2xl transition-[top] duration-200 sm:hidden`}
      >
        <NavLink
          to="/"
          aria-label="Beranda ZonaSTREAM"
          className="font-display text-xl font-extrabold tracking-tight text-white"
        >
          Zona<span className="bg-gradient-to-r from-[#E11D48] to-[#F97316] bg-clip-text text-transparent">STREAM</span>
        </NavLink>
        <div className="flex items-center gap-2">
          <Button
            variant="light"
            isIconOnly
            size="sm"
            onPress={() => navigate('/search/all')}
            aria-label="Cari tayangan"
            className="h-10 w-10 text-zinc-200"
          >
            <SearchLucide size={19} />
          </Button>
          {user ? (
            <button
              type="button"
              onClick={() => navigate('/profil')}
              aria-label="Profil pengguna"
              className="flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-white/20 bg-white/10 text-xs font-bold text-white"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt="Avatar profil"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{(user.name || user.email || 'Z').trim().charAt(0).toUpperCase()}</span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('sign-in')}
              aria-label="Masuk ke akun"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/10 text-white"
            >
              <UserLucide size={17} />
            </button>
          )}
        </div>
      </motion.div>
    );
  }

  return (
    <div
      className={`fixed ${topOffsetClass} inset-x-0 z-[1000] flex h-[60px] w-full flex-row items-center justify-between gap-x-2 px-3 py-2 transition-[top] duration-200 sm:hidden`}
    >
      <motion.div
        className="absolute left-0 top-0 z-[-1] w-full border-b border-white/[0.07] bg-[#09090B]/85 backdrop-blur-2xl"
        style={{
          opacity,
          height: isShowTabLink && !hideTabLinkWithLocation ? 108 : 60,
        }}
      />
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <Button
          variant="faded"
          radius="full"
          size="sm"
          isIconOnly
          onPress={() => (historyBack.length > 1 ? navigate(-1) : navigate('/'))}
          aria-label="Kembali"
          className="h-9 w-9 shrink-0 border-white/10 bg-white/[0.06]"
        >
          <Arrow direction="left" />
        </Button>
        {currentMiniTitle ? (
          <motion.div style={{ opacity, y }} className="flex min-w-0 flex-col items-start justify-center">
            <span className="line-clamp-1 text-sm font-semibold text-white">{currentMiniTitle.title}</span>
            {currentMiniTitle.subtitle ? (
              <span className="line-clamp-1 text-[11px] font-medium text-zinc-400">
                {currentMiniTitle.subtitle}
              </span>
            ) : null}
          </motion.div>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          variant="light"
          isIconOnly
          size="sm"
          onPress={() => navigate('/search/all')}
          aria-label="Cari tayangan"
          className="h-9 w-9 text-zinc-200"
        >
          <SearchLucide size={18} />
        </Button>
        {user ? (
          <button
            type="button"
            onClick={() => navigate('/profil')}
            aria-label="Profil pengguna"
            className="flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-white/20 bg-white/10 text-xs font-bold text-white"
          >
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt="Avatar profil"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <span>{(user.name || user.email || 'Z').trim().charAt(0).toUpperCase()}</span>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => openAuthModal('sign-in')}
            aria-label="Masuk ke akun"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/10 text-white"
          >
            <UserLucide size={16} />
          </button>
        )}
      </div>
    </div>
  );
};

const bottomNavItemStyles = tv({
  base: 'flex flex-col items-center justify-center gap-y-1 rounded-lg bg-transparent text-[11px] font-medium text-zinc-400 cursor-pointer min-w-[54px] min-h-[44px]',
  variants: {
    active: {
      true: 'text-[#F97316] font-semibold',
      false: '',
    },
  },
});

export const BottomNav = ({ user }: { user?: SoraUser | null }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [openMore, setOpenMore] = useState(false);
  const [pickingRandom, setPickingRandom] = useState(false);
  const { scrollDirection } = useLayout();
  const { openAuthModal } = useAuthStore();

  // Sembunyikan bilah bawah otomatis di halaman tonton & halaman autentikasi
  const shouldHide =
    location.pathname.includes('/watch') ||
    location.pathname.startsWith('/sign-in') ||
    location.pathname.startsWith('/sign-up');

  if (shouldHide) return null;

  const handleRandom = async () => {
    if (pickingRandom) return;
    setPickingRandom(true);
    try {
      const picked = await pickRandomTitle();
      if (picked) {
        setOpenMore(false);
        navigate(picked.route);
      } else {
        toast.error('Gagal memilih tayangan acak.');
      }
    } finally {
      setPickingRandom(false);
    }
  };

  const moreNavItems = [
    { label: 'Anime', icon: Sparkles, path: '/anime' },
    { label: 'Donghua', icon: Flame, path: '/donghua' },
    { label: 'Film', icon: Film, path: '/movies' },
    { label: 'Serial TV', icon: Tv, path: '/tv-shows' },
    { label: 'Jadwal', icon: Calendar, path: '/jadwal' },
    { label: 'Obrolan', icon: MessageCircle, path: '/chat' },
    { label: 'Trailer', icon: Clapperboard, path: '/shorts' },
    { label: 'Riwayat', icon: HistoryLucide, path: '/watch-history' },
    { label: 'Pengaturan', icon: SettingsLucide, path: '/settings' },
  ];

  return (
    <motion.nav
      initial={{ y: 0 }}
      animate={{ y: scrollDirection === 'down' ? 96 : 0 }}
      transition={{ duration: 0.35 }}
      className="fixed bottom-0 z-[4000] flex min-h-[calc(4rem+env(safe-area-inset-bottom))] w-full flex-row flex-nowrap items-center justify-around border-t border-white/[0.08] bg-[#09090B]/92 pb-[env(safe-area-inset-bottom)] pt-1.5 backdrop-blur-2xl sm:hidden"
    >
      <NavLink to="/" end className={({ isActive }) => bottomNavItemStyles({ active: isActive })}>
        <HomeLucide size={19} />
        <span>Beranda</span>
      </NavLink>
      <NavLink to="/discover" className={({ isActive }) => bottomNavItemStyles({ active: isActive })}>
        <Compass size={19} />
        <span>Jelajahi</span>
      </NavLink>
      <button
        type="button"
        onClick={handleRandom}
        disabled={pickingRandom}
        className={bottomNavItemStyles()}
      >
        <Shuffle size={19} className={pickingRandom ? 'animate-spin text-rose-400' : ''} />
        <span>Acak</span>
      </button>
      <NavLink to="/daftar-saya" className={({ isActive }) => bottomNavItemStyles({ active: isActive })}>
        <Bookmark size={19} />
        <span>Daftar Saya</span>
      </NavLink>
      <Sheet open={openMore} onOpenChange={setOpenMore}>
        <SheetTrigger asChild>
          <button type="button" className={bottomNavItemStyles()}>
            <MenuLucide size={19} />
            <span>Lainnya</span>
          </button>
        </SheetTrigger>
        <SheetContent
          side="bottom"
          size="content"
          hideCloseButton
          swipeDownToClose
          open={openMore}
          onOpenChange={() => setOpenMore(!openMore)}
          className="border-t border-white/10 bg-[#111116] pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          <div className="my-4 grid grid-cols-3 xs:grid-cols-4 items-center justify-center gap-3 p-2">
            {moreNavItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) => bottomNavItemStyles({ active: isActive })}
                onClick={() => setOpenMore(false)}
              >
                <item.icon size={20} />
                <span>{item.label}</span>
              </NavLink>
            ))}
            {user ? (
              <NavLink
                to="/profil"
                className={({ isActive }) => bottomNavItemStyles({ active: isActive })}
                onClick={() => setOpenMore(false)}
              >
                <UserLucide size={20} />
                <span>Profil</span>
              </NavLink>
            ) : (
              <button
                type="button"
                className={bottomNavItemStyles()}
                onClick={() => {
                  setOpenMore(false);
                  openAuthModal('sign-in');
                }}
              >
                <UserLucide size={20} />
                <span>Masuk</span>
              </button>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </motion.nav>
  );
};
