import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  animeDetailsPages,
  animePages,
  discoverPages,
  donghuaPages,
  genrePages,
  moviePages,
  movieTvDetailsPages,
  peopleDetailPages,
  searchPages,
  trendingPages,
  tvPages,
  tvSeasonDetailPages,
} from '@/src/constants/tabLinks';
import { useHeaderStyle } from '@/src/store/layoutStore';

export interface RouteMeta {
  breadcrumbs: { label: string; to: string }[];
  showTabLink: boolean;
  tabLinkPages?: { pageName: string; pageLink: string }[];
  tabLinkTo?: string;
  disableLayoutPadding: boolean;
  customHeaderBackgroundColor: boolean;
  customHeaderChangeColorOnScroll: boolean;
  showListViewChangeButton: boolean;
  hideSidebar: boolean;
  hideMobileHeader: boolean;
}

export function useRouteMeta(): RouteMeta {
  const { pathname } = useLocation();
  const { t } = useTranslation();

  return useMemo(() => {
    const segments = pathname.split('/').filter(Boolean);
    const breadcrumbs: { label: string; to: string }[] = [{ label: t('home'), to: '/' }];

    let showTabLink = false;
    let tabLinkPages: { pageName: string; pageLink: string }[] | undefined;
    let tabLinkTo: string | undefined;
    let disableLayoutPadding = false;
    let customHeaderBackgroundColor = false;
    let customHeaderChangeColorOnScroll = false;
    let showListViewChangeButton = false;
    const hideSidebar = false;
    const hideMobileHeader = false;

    const first = segments[0];
    const second = segments[1];
    const third = segments[2];
    const fourth = segments[3];
    const isWatchRoute = segments.includes('watch');

    if (pathname === '/') {
      disableLayoutPadding = true;
      customHeaderChangeColorOnScroll = true;
    } else if (first === 'movies') {
      breadcrumbs.push({ label: t('movies'), to: '/movies' });
      const listRoutes = ['popular', 'now-playing', 'upcoming', 'top-rated'];
      if (!second) {
        disableLayoutPadding = true;
        customHeaderChangeColorOnScroll = true;
      } else if (listRoutes.includes(second)) {
        breadcrumbs.push({ label: t(`${second}-movies`), to: `/movies/${second}` });
        showTabLink = true;
        tabLinkPages = moviePages;
        tabLinkTo = '/movies';
        showListViewChangeButton = true;
      } else {
        breadcrumbs.push({ label: `#${second}`, to: `/movies/${second}` });
        if (!isWatchRoute) {
          disableLayoutPadding = true;
          customHeaderBackgroundColor = true;
          customHeaderChangeColorOnScroll = true;
          showTabLink = true;
          tabLinkPages = movieTvDetailsPages;
          tabLinkTo = `/movies/${second}`;
        } else {
          breadcrumbs.push({ label: t('watch'), to: pathname });
        }
      }
    } else if (first === 'tv-shows') {
      breadcrumbs.push({ label: t('tv-shows'), to: '/tv-shows' });
      const listRoutes = ['popular', 'airing-today', 'on-the-air', 'top-rated'];
      if (!second) {
        disableLayoutPadding = true;
        customHeaderChangeColorOnScroll = true;
      } else if (listRoutes.includes(second)) {
        breadcrumbs.push({ label: t(`${second}-tv-shows`), to: `/tv-shows/${second}` });
        showTabLink = true;
        tabLinkPages = tvPages;
        tabLinkTo = '/tv-shows';
        showListViewChangeButton = true;
      } else if (third === 'season' && fourth) {
        breadcrumbs.push({ label: `#${second}`, to: `/tv-shows/${second}` });
        breadcrumbs.push({
          label: `${t('season')} ${fourth}`,
          to: `/tv-shows/${second}/season/${fourth}`,
        });
        if (!isWatchRoute) {
          disableLayoutPadding = true;
          customHeaderBackgroundColor = true;
          customHeaderChangeColorOnScroll = true;
          showTabLink = true;
          tabLinkPages = tvSeasonDetailPages;
          tabLinkTo = `/tv-shows/${second}/season/${fourth}`;
        } else {
          breadcrumbs.push({ label: t('watch'), to: pathname });
        }
      } else {
        breadcrumbs.push({ label: `#${second}`, to: `/tv-shows/${second}` });
        disableLayoutPadding = true;
        customHeaderBackgroundColor = true;
        customHeaderChangeColorOnScroll = true;
        showTabLink = true;
        tabLinkPages = movieTvDetailsPages;
        tabLinkTo = `/tv-shows/${second}`;
      }
    } else if (first === 'anime') {
      breadcrumbs.push({ label: t('anime'), to: '/anime' });
      const listRoutes = ['popular', 'trending', 'recent-episodes'];
      if (!second) {
        disableLayoutPadding = true;
        customHeaderChangeColorOnScroll = true;
      } else if (listRoutes.includes(second)) {
        breadcrumbs.push({
          label: second === 'recent-episodes' ? t('recent-episodes') : t(`${second}-anime`),
          to: `/anime/${second}`,
        });
        showTabLink = true;
        tabLinkPages = animePages;
        tabLinkTo = '/anime';
        showListViewChangeButton = true;
      } else {
        breadcrumbs.push({ label: `#${second}`, to: `/anime/${second}` });
        if (!isWatchRoute) {
          disableLayoutPadding = true;
          customHeaderBackgroundColor = true;
          customHeaderChangeColorOnScroll = true;
          showTabLink = true;
          tabLinkPages = animeDetailsPages;
          tabLinkTo = `/anime/${second}`;
        } else {
          breadcrumbs.push({ label: t('watch'), to: pathname });
        }
      }
    } else if (first === 'donghua') {
      breadcrumbs.push({ label: t('donghua'), to: '/donghua' });
      const listRoutes = ['popular', 'trending', 'recent-episodes'];
      if (!second) {
        disableLayoutPadding = true;
        customHeaderChangeColorOnScroll = true;
      } else if (listRoutes.includes(second)) {
        breadcrumbs.push({
          label: second === 'recent-episodes' ? t('recent-donghua') : t(`${second}-donghua`),
          to: `/donghua/${second}`,
        });
        showTabLink = true;
        tabLinkPages = donghuaPages;
        tabLinkTo = '/donghua';
        showListViewChangeButton = true;
      } else {
        breadcrumbs.push({ label: `#${second}`, to: `/donghua/${second}` });
        if (!isWatchRoute) {
          disableLayoutPadding = true;
          customHeaderBackgroundColor = true;
          customHeaderChangeColorOnScroll = true;
          showTabLink = true;
          tabLinkPages = animeDetailsPages;
          tabLinkTo = `/donghua/${second}`;
        } else {
          breadcrumbs.push({ label: t('watch'), to: pathname });
        }
      }
    } else if (first === 'discover') {
      breadcrumbs.push({ label: t('discover'), to: '/discover' });
      if (second) {
        breadcrumbs.push({ label: second, to: `/discover/${second}` });
        showTabLink = true;
        tabLinkPages = discoverPages;
        tabLinkTo = '/discover';
        showListViewChangeButton = true;
      }
    } else if (first === 'search') {
      breadcrumbs.push({ label: t('search.action'), to: '/search/movie' });
      showTabLink = true;
      tabLinkPages = searchPages;
      tabLinkTo = '/search';
      showListViewChangeButton = second !== 'people';
      if (second) {
        breadcrumbs.push({ label: t(`search.title.${second}`), to: `/search/${second}` });
      }
    } else if (first === 'trending') {
      breadcrumbs.push({ label: t('trending.title'), to: '/trending' });
      if (second && trendingPages[second]) {
        showTabLink = true;
        tabLinkPages = trendingPages[second];
        tabLinkTo = `/trending/${second}`;
        showListViewChangeButton = second !== 'people';
        breadcrumbs.push({ label: second, to: `/trending/${second}/today` });
      }
    } else if (first === 'genres') {
      breadcrumbs.push({ label: t('genres'), to: '/genres/movie' });
      showTabLink = true;
      tabLinkPages = genrePages;
      tabLinkTo = '/genres';
    } else if (first === 'lists') {
      breadcrumbs.push({ label: t('featured-lists'), to: '/lists' });
      if (second) {
        breadcrumbs.push({ label: `#${second}`, to: `/lists/${second}` });
        showListViewChangeButton = true;
      }
    } else if (first === 'people') {
      breadcrumbs.push({ label: t('people'), to: '/people' });
      if (second) {
        breadcrumbs.push({ label: `#${second}`, to: `/people/${second}` });
        showTabLink = true;
        tabLinkPages = peopleDetailPages;
        tabLinkTo = `/people/${second}`;
      }
    } else if (first === 'daftar-saya' || first === 'my-list') {
      breadcrumbs.push({ label: 'Daftar Saya', to: '/daftar-saya' });
    } else if (first === 'jadwal' || first === 'schedule') {
      breadcrumbs.push({ label: 'Jadwal Tayang', to: '/jadwal' });
    } else if (first === 'shorts') {
      breadcrumbs.push({ label: 'Trailer Singkat', to: '/shorts' });
    } else if (first === 'watch-history') {
      breadcrumbs.push({ label: t('watch-history'), to: '/watch-history' });
    } else if (first === 'settings') {
      breadcrumbs.push({ label: t('settings'), to: '/settings' });
    } else if (first === 'profil' || first === 'profile') {
      breadcrumbs.push({ label: t('profile'), to: '/profil' });
    } else if (first === 'sign-in') {
      breadcrumbs.push({ label: t('login'), to: '/sign-in' });
    } else if (first === 'sign-up') {
      breadcrumbs.push({ label: 'Daftar Akun', to: '/sign-up' });
    }

    return {
      breadcrumbs,
      showTabLink,
      tabLinkPages,
      tabLinkTo,
      disableLayoutPadding,
      customHeaderBackgroundColor,
      customHeaderChangeColorOnScroll,
      showListViewChangeButton,
      hideSidebar,
      hideMobileHeader,
    };
  }, [pathname, t]);
}

export function useHeaderOptions() {
  const meta = useRouteMeta();
  const { backgroundColor, miniTitle } = useHeaderStyle();

  const headerBackgroundColor = useMemo(() => {
    if (meta.customHeaderBackgroundColor && backgroundColor) {
      return backgroundColor;
    }
    return 'hsl(var(--theme-content1) / 0.6)';
  }, [meta.customHeaderBackgroundColor, backgroundColor]);

  return {
    ...meta,
    headerBackgroundColor,
    currentMiniTitle: miniTitle,
    hideTabLinkWithLocation: false,
    isShowMobileHeader: !meta.hideMobileHeader,
    isShowTabLink: meta.showTabLink,
    isHideSidebar: meta.hideSidebar,
    isShowListViewChangeButton: meta.showListViewChangeButton,
  };
}
