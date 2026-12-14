import { useEffect, useMemo, useState } from 'react';
import tinycolor from 'tinycolor2';
import { useTheme } from '@/src/context/ThemeProvider';

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    const mql = window.matchMedia(query);
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches);
    setMatches(mql.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, [query]);

  return matches;
}

export function useColorDarkenLighten(color?: string) {
  const { resolvedTheme } = useTheme();
  const isDark = useMemo(() => {
    const darkTheme = [
      'dark',
      'synthwave',
      'dracula',
      'night',
      'halloween',
      'forest',
      'business',
      'coffee',
      'luxury',
      'aqua',
    ];
    return darkTheme.includes(resolvedTheme) || resolvedTheme.includes('dark');
  }, [resolvedTheme]);

  const safeColor = color || '#0072F5';
  const brightnessColor = (tinycolor(safeColor).getBrightness() / 255) * 100;

  const darkenLightenColor = useMemo(() => {
    if (isDark) {
      return brightnessColor > 70
        ? tinycolor(safeColor).darken(brightnessColor - 70).toString()
        : tinycolor(safeColor).lighten(70 - brightnessColor).toString();
    }
    return brightnessColor > 30
      ? tinycolor(safeColor).darken(brightnessColor - 30).toString()
      : tinycolor(safeColor).lighten(30 - brightnessColor).toString();
  }, [brightnessColor, safeColor, isDark]);

  const backgroundColor = useMemo(() => {
    if (isDark) {
      return brightnessColor > 30
        ? tinycolor(safeColor).darken(brightnessColor - 30).toString()
        : tinycolor(safeColor).lighten(30 - brightnessColor).toString();
    }
    return brightnessColor > 70
      ? tinycolor(safeColor).darken(brightnessColor - 70).toString()
      : tinycolor(safeColor).lighten(70 - brightnessColor).toString();
  }, [brightnessColor, safeColor, isDark]);

  const backgroundInvertColor = useMemo(
    () => tinycolor(backgroundColor).spin(180).toString(),
    [backgroundColor],
  );

  const saturatedColor = useMemo(
    () => tinycolor(darkenLightenColor).saturate(70).toString(),
    [darkenLightenColor],
  );

  const invertColor = useMemo(
    () => tinycolor(saturatedColor).spin(180).toString(),
    [saturatedColor],
  );

  return {
    isDark,
    darkenLightenColor,
    backgroundColor,
    backgroundInvertColor,
    saturatedColor,
    invertColor,
  };
}

export function useSplitArrayIntoPage<T>(array: T[], pageSize: number) {
  const [currentPage, setCurrentPage] = useState(1);
  const maxPage = Math.max(1, Math.ceil(array.length / pageSize));

  const currentData = useMemo(() => {
    const begin = (currentPage - 1) * pageSize;
    return array.slice(begin, begin + pageSize);
  }, [currentPage, pageSize, array]);

  const gotoPage = (page: number) => {
    setCurrentPage(Math.min(Math.max(1, page), maxPage));
  };

  return {
    next: () => gotoPage(currentPage + 1),
    previous: () => gotoPage(currentPage - 1),
    canNext: currentPage < maxPage,
    canPrevious: currentPage > 1,
    gotoPage,
    currentPage,
    maxPage,
    currentData,
  };
}
