import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import idAuth from '@/src/locales/id/auth.json';
import idCommon from '@/src/locales/id/common.json';
import idDiscover from '@/src/locales/id/discover.json';
import idGenres from '@/src/locales/id/genres.json';
import idHeader from '@/src/locales/id/header.json';
import idSettings from '@/src/locales/id/settings.json';
import idSidebar from '@/src/locales/id/sidebar.json';

import enAuth from '@/src/locales/en/auth.json';
import enCommon from '@/src/locales/en/common.json';
import enDiscover from '@/src/locales/en/discover.json';
import enGenres from '@/src/locales/en/genres.json';
import enHeader from '@/src/locales/en/header.json';
import enSettings from '@/src/locales/en/settings.json';
import enSidebar from '@/src/locales/en/sidebar.json';

import frAuth from '@/src/locales/fr/auth.json';
import frCommon from '@/src/locales/fr/common.json';
import frDiscover from '@/src/locales/fr/discover.json';
import frGenres from '@/src/locales/fr/genres.json';
import frHeader from '@/src/locales/fr/header.json';
import frSettings from '@/src/locales/fr/settings.json';
import frSidebar from '@/src/locales/fr/sidebar.json';

import viAuth from '@/src/locales/vi/auth.json';
import viCommon from '@/src/locales/vi/common.json';
import viDiscover from '@/src/locales/vi/discover.json';
import viGenres from '@/src/locales/vi/genres.json';
import viHeader from '@/src/locales/vi/header.json';
import viSettings from '@/src/locales/vi/settings.json';
import viSidebar from '@/src/locales/vi/sidebar.json';

const savedLang =
  typeof window !== 'undefined' ? localStorage.getItem('zonastream-lang') || 'id' : 'id';

i18n.use(initReactI18next).init({
  lng: savedLang,
  fallbackLng: 'id',
  defaultNS: 'common',
  ns: ['common', 'sidebar', 'header', 'settings', 'discover', 'genres', 'auth'],
  resources: {
    id: {
      common: idCommon,
      sidebar: idSidebar,
      header: idHeader,
      settings: idSettings,
      discover: idDiscover,
      genres: idGenres,
      auth: idAuth,
    },
    en: {
      common: enCommon,
      sidebar: enSidebar,
      header: enHeader,
      settings: enSettings,
      discover: enDiscover,
      genres: enGenres,
      auth: enAuth,
    },
    fr: {
      common: frCommon,
      sidebar: frSidebar,
      header: frHeader,
      settings: frSettings,
      discover: frDiscover,
      genres: frGenres,
      auth: frAuth,
    },
    vi: {
      common: viCommon,
      sidebar: viSidebar,
      header: viHeader,
      settings: viSettings,
      discover: viDiscover,
      genres: viGenres,
      auth: viAuth,
    },
  },
  interpolation: {
    escapeValue: false,
  },
});

export const changeLanguage = (lng: string) => {
  i18n.changeLanguage(lng);
  try {
    localStorage.setItem('zonastream-lang', lng);
  } catch {
    // ignore
  }
};

export default i18n;
