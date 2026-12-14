import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { listThemes } from '@/src/constants/settings';

interface ThemeContextValue {
  theme: string;
  resolvedTheme: string;
  setTheme: (theme: string) => void;
  themes: string[];
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark',
  resolvedTheme: 'dark',
  setTheme: () => {},
  themes: listThemes,
});

const DARK_THEMES = new Set([
  'dark',
  'dark-red',
  'dark-yellow',
  'dark-green',
  'dark-cyan',
  'dark-purple',
  'dark-pink',
  'synthwave',
  'halloween',
  'forest',
  'aqua',
  'luxury',
  'dracula',
  'business',
  'night',
  'coffee',
]);

export function ThemeProvider({
  children,
  defaultTheme = 'dark',
}: {
  children: React.ReactNode;
  defaultTheme?: string;
}) {
  const [theme, setThemeState] = useState<string>(() => {
    if (typeof window === 'undefined') return defaultTheme;
    return localStorage.getItem('sora-theme') || defaultTheme;
  });

  const resolvedTheme = useMemo(() => {
    if (theme === 'system') {
      if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
      return 'light';
    }
    return theme;
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    // Remove all known theme classes
    root.classList.remove('light', 'dark', ...listThemes);
    root.classList.add(resolvedTheme);
    if (DARK_THEMES.has(resolvedTheme)) {
      root.classList.add('dark');
    }
    root.setAttribute('data-theme', resolvedTheme);
  }, [resolvedTheme]);

  const setTheme = (nextTheme: string) => {
    setThemeState(nextTheme);
    try {
      localStorage.setItem('sora-theme', nextTheme);
    } catch {
      // ignore storage errors
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, themes: listThemes }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
