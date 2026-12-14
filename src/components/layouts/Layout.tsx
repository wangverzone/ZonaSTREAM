import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { Toaster } from 'sonner';
import { tv } from 'tailwind-variants';
import NProgress from 'nprogress';
import { useTheme } from '@/src/context/ThemeProvider';
import { useMediaQuery } from '@/src/hooks/useHelpers';
import { useRouteMeta } from '@/src/hooks/useRouteMeta';
import { useGlobalShortcuts } from '@/src/hooks/useGlobalShortcuts';
import {
  useAuthStore,
  useHeaderStyle,
  useHistoryStack,
  useLayout,
} from '@/src/store/layoutStore';
import { ScrollArea, ScrollBar, ScrollCorner, ScrollViewport } from '@/src/components/elements/ScrollArea';
import { TabLink } from '@/src/components/elements/SharedElements';
import { AppErrorBoundary } from '@/src/components/elements/AppErrorBoundary';
import { ShortcutsModal } from '@/src/components/elements/ShortcutsModal';
import { LiveChatWidget } from '@/src/components/elements/LiveChatWidget';
import { CookieConsentBanner } from '@/src/components/elements/CookieConsentBanner';
import AuthModal from '@/src/components/auth/AuthModal';
import { Header } from './Header';
import { Footer } from './Footer';
import { ActionButtons, BottomNav, MobileHeader } from './MobileAndActionNav';
import GlobalPlayer from './GlobalPlayer';
import { AdminAnnouncementBanner, useVisitorHeartbeat } from './SiteStatusAndAnalytics';
import { useSiteStatusStore } from '@/src/store/siteStatusStore';

const scrollAreaViewportStyles = tv({
  base: 'flex min-h-screen min-h-[100dvh] w-full min-w-0 flex-col items-center justify-start',
  variants: {
    layoutPadding: {
      true: 'mb-[calc(4.5rem+env(safe-area-inset-bottom))] p-0 sm:mb-0 sm:px-6',
      false: 'mb-[calc(4.5rem+env(safe-area-inset-bottom))] p-0 sm:mb-0',
    },
    isShowTabLink: { true: 'mt-[116px] sm:mt-[124px]', false: 'mt-[64px] sm:mt-[72px]' },
  },
  compoundVariants: [
    { layoutPadding: false, isShowTabLink: false, class: 'mt-0' },
    { layoutPadding: true, isShowTabLink: false, class: 'mt-[64px] sm:mt-[72px]' },
  ],
  defaultVariants: { layoutPadding: true, isShowTabLink: false },
});

const Layout = () => {
  const { user } = useAuthStore();
  const location = useLocation();
  const navigationType = useNavigationType();
  const { resolvedTheme } = useTheme();
  const isSm = useMediaQuery('(max-width: 650px)');
  const viewportRef = useRef<HTMLDivElement>(null);

  const {
    setViewportRef,
    setScrollY,
    setScrollYProgress,
    scrollDirection,
    setScrollDirection,
    isShowOverlay,
  } = useLayout();

  const { scrollY, scrollYProgress } = useScroll({ container: viewportRef });

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const prev = scrollY.getPrevious() ?? 0;
    if (isSm) {
      const direction = latest > prev ? 'down' : 'up';
      if (direction !== scrollDirection && Math.abs(latest - prev) > 20) {
        setScrollDirection(direction);
      }
    }
  });

  const { historyBack, historyForward, setHistoryBack, setHistoryForward } = useHistoryStack();
  const { setBackgroundColor, setStartChangeScrollPosition, setMiniTitle } = useHeaderStyle();
  const meta = useRouteMeta();
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const toggleShortcuts = useCallback(() => setShortcutsOpen((prev) => !prev), []);
  useGlobalShortcuts(toggleShortcuts);
  useVisitorHeartbeat();

  const announcement = useSiteStatusStore((s) => s.announcement);
  const maintenanceMode = useSiteStatusStore((s) => s.maintenanceMode);
  const dismissedAnnouncement = useSiteStatusStore((s) => s.dismissedAnnouncement);
  const hasTopBanner =
    maintenanceMode || (Boolean(announcement) && announcement !== dismissedAnnouncement);

  useEffect(() => {
    setViewportRef(viewportRef);
    setScrollY(scrollY);
    setScrollYProgress(scrollYProgress);
    setHistoryBack([location.key]);
    setHistoryForward([location.key]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    NProgress.start();
    viewportRef.current?.scrollTo(0, 0);
    if (!meta.customHeaderBackgroundColor) {
      setBackgroundColor('');
    }
    if (!meta.customHeaderChangeColorOnScroll) {
      setStartChangeScrollPosition(0);
    }
    setMiniTitle(undefined);
    const timer = setTimeout(() => NProgress.done(), 180);
    return () => {
      clearTimeout(timer);
      NProgress.done();
    };
  }, [
    location.pathname,
    meta.customHeaderBackgroundColor,
    meta.customHeaderChangeColorOnScroll,
    setBackgroundColor,
    setStartChangeScrollPosition,
    setMiniTitle,
  ]);

  useEffect(() => {
    if (navigationType === 'PUSH') {
      setHistoryBack([...historyBack, location.key]);
      setHistoryForward([location.key]);
    } else if (navigationType === 'POP') {
      if (historyBack.length > 1 && historyBack[historyBack.length - 2] === location.key) {
        setHistoryBack(historyBack.slice(0, -1));
        setHistoryForward([...historyForward, location.key]);
      } else if (
        historyForward.length > 1 &&
        historyForward[historyForward.length - 2] === location.key
      ) {
        setHistoryForward(historyForward.slice(0, -1));
        setHistoryBack([...historyBack, location.key]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key, navigationType]);

  const toastTheme =
    resolvedTheme.includes('dark') ||
    ['synthwave', 'dracula', 'night', 'halloween', 'forest', 'business', 'coffee', 'luxury', 'aqua'].includes(
      resolvedTheme,
    )
      ? 'dark'
      : 'light';

  return (
    <div className="flex min-h-screen min-h-[100dvh] w-full max-w-full flex-col bg-[#050507]">
      <AdminAnnouncementBanner />
      {isShowOverlay ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, ease: 'easeInOut' }}
          className="fixed inset-0 z-[9998] bg-[rgba(0,_0,_0,_.90)]"
        />
      ) : null}

      <div className="flex w-full grow flex-col bg-[#050507]">
        {isSm ? <MobileHeader hasTopBanner={hasTopBanner} /> : <Header user={user} hasTopBanner={hasTopBanner} />}

        {meta.showTabLink && meta.tabLinkPages ? (
          <div
            className={`fixed left-0 right-0 z-[990] flex h-[52px] w-full items-end border-b border-white/[0.06] bg-[#050507]/85 px-4 shadow-md shadow-black/30 backdrop-blur-xl sm:px-8 ${
              hasTopBanner ? 'top-[96px] sm:top-[104px]' : 'top-[60px] sm:top-[68px]'
            }`}
          >
            <TabLink pages={meta.tabLinkPages} linkTo={meta.tabLinkTo} />
          </div>
        ) : null}

        <ActionButtons />

        <ScrollArea
          type={isSm ? 'scroll' : 'always'}
          scrollHideDelay={500}
          className="h-screen h-[100dvh] w-full"
        >
          <ScrollViewport ref={viewportRef}>
            <main
              className={scrollAreaViewportStyles({
                layoutPadding: !meta.disableLayoutPadding,
                isShowTabLink: meta.showTabLink,
              })}
            >
              <GlobalPlayer />
              <Toaster
                theme={toastTheme}
                position="bottom-right"
                richColors
                closeButton
                toastOptions={{
                  style: {
                    '--normal-bg': 'hsl(var(--theme-default))',
                    '--normal-text': 'hsl(var(--theme-default-foreground))',
                    '--normal-border': 'hsl(var(--theme-border))',
                  } as CSSProperties,
                }}
              />
              <AppErrorBoundary resetKey={location.pathname}>
                <Outlet />
              </AppErrorBoundary>
              <Footer />
            </main>
            {isSm ? <BottomNav user={user} /> : null}
          </ScrollViewport>
          <ScrollBar />
          <ScrollCorner />
        </ScrollArea>
      </div>

      {/* Modal Masuk, Daftar & OTP 6 Angka Global */}
      <AuthModal />
      {/* Modal Pintasan Keyboard Global */}
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      {/* Banner Preferensi Cookie & Privasi */}
      <CookieConsentBanner />
      {/* Widget Live Chat CS Minimalis */}
      <LiveChatWidget />
    </div>
  );
};

export default Layout;
