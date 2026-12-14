import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from '@/src/components/layouts/Layout';
import HomePage from '@/src/pages/HomePage';
import {
  AnimeHomePage,
  DonghuaHomePage,
  MoviesHomePage,
  TvShowsHomePage,
} from '@/src/pages/MediaHomePages';
import {
  AnimeCategoryPage,
  DonghuaCategoryPage,
  FeaturedListsPage,
  GenresPage,
  ListDetailPage,
  MoviesCategoryPage,
  PeopleListPage,
  TrendingPage,
  TvCategoryPage,
} from '@/src/pages/MediaListPage';
import {
  DiscoverIndexPage,
  DiscoverMediaPage,
  SearchPage,
} from '@/src/pages/DiscoverAndSearchPages';
import {
  AnimeDetailPage,
  DonghuaDetailPage,
  MovieDetailPage,
  PersonDetailPage,
  TvDetailPage,
  TvSeasonDetailPage,
} from '@/src/pages/DetailPages';
import {
  AnimeWatchPage,
  DonghuaWatchPage,
  MovieWatchPage,
  TvWatchPage,
} from '@/src/pages/WatchPages';
import SettingsPage from '@/src/pages/SettingsPage';
import WatchHistoryPage from '@/src/pages/WatchHistoryPage';
import ProfilePage from '@/src/pages/ProfilePage';
import DaftarSayaPage from '@/src/pages/DaftarSayaPage';
import SchedulePage from '@/src/pages/SchedulePage';
import ShortsPage from '@/src/pages/ShortsPage';
import ChatPage from '@/src/pages/ChatPage';
import { SignInPage, SignUpPage } from '@/src/pages/AuthPages';
import { FirebaseAuthSync } from '@/src/components/auth/FirebaseAuthSync';
import { Link } from 'react-router-dom';

import { Film } from 'lucide-react';

const NotFoundPage = () => (
  <div className="flex min-h-[70vh] w-full flex-col items-center justify-center px-4 text-center">
    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05] text-zinc-300">
      <Film className="h-7 w-7" />
    </div>
    <h1 className="font-display text-2xl font-bold text-white">Halaman Tidak Ditemukan</h1>
    <p className="mt-2 max-w-md text-sm text-zinc-400">
      Tautan yang Anda buka mungkin telah dipindahkan atau tayangan sedang tidak tersedia di
      ZonaSTREAM.
    </p>
    <Link
      to="/"
      className="mt-6 inline-flex items-center rounded-xl bg-white px-6 py-2.5 text-sm font-bold text-black transition hover:bg-zinc-200"
    >
      Kembali ke Beranda
    </Link>
  </div>
);

export default function App() {
  return (
    <BrowserRouter>
      <FirebaseAuthSync />
      <Routes>
        {/* Area Terpisah Penuh: Obrolan WhatsApp Clone (/chat) */}
        <Route path="/chat" element={<ChatPage />} />

        <Route element={<Layout />}>
          {/* Beranda */}
          <Route index element={<HomePage />} />

          {/* Film */}
          <Route path="movies">
            <Route index element={<MoviesHomePage />} />
            <Route path="popular" element={<MoviesCategoryPage category="popular" />} />
            <Route path="now-playing" element={<MoviesCategoryPage category="now-playing" />} />
            <Route path="upcoming" element={<MoviesCategoryPage category="upcoming" />} />
            <Route path="top-rated" element={<MoviesCategoryPage category="top-rated" />} />
            <Route path=":movieId">
              <Route index element={<MovieDetailPage tab="overview" />} />
              <Route path="cast" element={<MovieDetailPage tab="cast" />} />
              <Route path="crew" element={<MovieDetailPage tab="crew" />} />
              <Route path="videos" element={<MovieDetailPage tab="videos" />} />
              <Route path="photos" element={<MovieDetailPage tab="photos" />} />
              <Route path="recommendations" element={<MovieDetailPage tab="recommendations" />} />
              <Route path="similar" element={<MovieDetailPage tab="similar" />} />
              <Route path="watch" element={<MovieWatchPage />} />
            </Route>
          </Route>

          {/* Serial TV */}
          <Route path="tv-shows">
            <Route index element={<TvShowsHomePage />} />
            <Route path="popular" element={<TvCategoryPage category="popular" />} />
            <Route path="airing-today" element={<TvCategoryPage category="airing-today" />} />
            <Route path="on-the-air" element={<TvCategoryPage category="on-the-air" />} />
            <Route path="top-rated" element={<TvCategoryPage category="top-rated" />} />
            <Route path=":tvId">
              <Route index element={<TvDetailPage tab="overview" />} />
              <Route path="cast" element={<TvDetailPage tab="cast" />} />
              <Route path="crew" element={<TvDetailPage tab="crew" />} />
              <Route path="videos" element={<TvDetailPage tab="videos" />} />
              <Route path="photos" element={<TvDetailPage tab="photos" />} />
              <Route path="recommendations" element={<TvDetailPage tab="recommendations" />} />
              <Route path="similar" element={<TvDetailPage tab="similar" />} />
              <Route path="season/:seasonId">
                <Route index element={<TvSeasonDetailPage tab="episodes" />} />
                <Route path="cast" element={<TvSeasonDetailPage tab="cast" />} />
                <Route path="crew" element={<TvSeasonDetailPage tab="crew" />} />
                <Route path="videos" element={<TvSeasonDetailPage tab="videos" />} />
                <Route path="photos" element={<TvSeasonDetailPage tab="photos" />} />
                <Route path="episode/:episodeId/watch" element={<TvWatchPage />} />
              </Route>
            </Route>
          </Route>

          {/* Anime */}
          <Route path="anime">
            <Route index element={<AnimeHomePage />} />
            <Route path="popular" element={<AnimeCategoryPage category="popular" />} />
            <Route path="trending" element={<AnimeCategoryPage category="trending" />} />
            <Route path="recent-episodes" element={<AnimeCategoryPage category="recent-episodes" />} />
            <Route path=":animeId">
              <Route index element={<AnimeDetailPage tab="overview" />} />
              <Route path="overview" element={<AnimeDetailPage tab="overview" />} />
              <Route path="episodes" element={<AnimeDetailPage tab="episodes" />} />
              <Route path="characters" element={<AnimeDetailPage tab="characters" />} />
              <Route path="staff" element={<AnimeDetailPage tab="staff" />} />
              <Route path="episode/:episodeId/watch" element={<AnimeWatchPage />} />
              <Route path="season/:seasonId/episode/:episodeId/watch" element={<AnimeWatchPage />} />
            </Route>
          </Route>

          {/* Donghua */}
          <Route path="donghua">
            <Route index element={<DonghuaHomePage />} />
            <Route path="popular" element={<DonghuaCategoryPage category="popular" />} />
            <Route path="trending" element={<DonghuaCategoryPage category="trending" />} />
            <Route path="recent-episodes" element={<DonghuaCategoryPage category="recent-episodes" />} />
            <Route path=":donghuaId">
              <Route index element={<DonghuaDetailPage tab="overview" />} />
              <Route path="overview" element={<DonghuaDetailPage tab="overview" />} />
              <Route path="episodes" element={<DonghuaDetailPage tab="episodes" />} />
              <Route path="characters" element={<DonghuaDetailPage tab="characters" />} />
              <Route path="staff" element={<DonghuaDetailPage tab="staff" />} />
              <Route path="episode/:episodeId/watch" element={<DonghuaWatchPage />} />
              <Route path="season/:seasonId/episode/:episodeId/watch" element={<DonghuaWatchPage />} />
            </Route>
          </Route>

          {/* Jelajahi */}
          <Route path="discover">
            <Route index element={<DiscoverIndexPage />} />
            <Route path="movies" element={<DiscoverMediaPage mediaType="movie" />} />
            <Route path="tv-shows" element={<DiscoverMediaPage mediaType="tv" />} />
            <Route path="anime" element={<DiscoverMediaPage mediaType="anime" />} />
            <Route path="donghua" element={<DiscoverMediaPage mediaType="donghua" />} />
          </Route>

          {/* Pencarian Real-Time (/search/multi) */}
          <Route path="search">
            <Route index element={<Navigate to="/search/all" replace />} />
            <Route path="all" element={<SearchPage searchType="all" />} />
            <Route path="all/:query" element={<SearchPage searchType="all" />} />
            <Route path="movie" element={<SearchPage searchType="movie" />} />
            <Route path="movie/:query" element={<SearchPage searchType="movie" />} />
            <Route path="tv" element={<SearchPage searchType="tv" />} />
            <Route path="tv/:query" element={<SearchPage searchType="tv" />} />
            <Route path="anime" element={<SearchPage searchType="anime" />} />
            <Route path="anime/:query" element={<SearchPage searchType="anime" />} />
            <Route path="donghua" element={<SearchPage searchType="donghua" />} />
            <Route path="donghua/:query" element={<SearchPage searchType="donghua" />} />
            <Route path="people" element={<SearchPage searchType="people" />} />
            <Route path="people/:query" element={<SearchPage searchType="people" />} />
          </Route>

          {/* Tren, Genre, Koleksi, Pemeran */}
          <Route path="trending">
            <Route index element={<Navigate to="/trending/all/today" replace />} />
            <Route path=":mediaType" element={<TrendingPage />} />
            <Route path=":mediaType/:timeWindow" element={<TrendingPage />} />
          </Route>

          <Route path="genres">
            <Route index element={<Navigate to="/genres/movie" replace />} />
            <Route path=":type" element={<GenresPage />} />
          </Route>

          <Route path="lists">
            <Route index element={<FeaturedListsPage />} />
            <Route path=":listId" element={<ListDetailPage />} />
          </Route>

          <Route path="people">
            <Route index element={<PeopleListPage />} />
            <Route path=":peopleId">
              <Route index element={<PersonDetailPage tab="overview" />} />
              <Route path="overview" element={<PersonDetailPage tab="overview" />} />
              <Route path="credits" element={<PersonDetailPage tab="credits" />} />
              <Route path="media" element={<PersonDetailPage tab="media" />} />
            </Route>
          </Route>

          {/* Halaman Pengguna & Fitur Baru */}
          <Route path="daftar-saya" element={<DaftarSayaPage />} />
          <Route path="my-list" element={<DaftarSayaPage />} />
          <Route path="jadwal" element={<SchedulePage />} />
          <Route path="schedule" element={<SchedulePage />} />
          <Route path="shorts" element={<ShortsPage />} />
          <Route path="profil" element={<ProfilePage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="watch-history" element={<WatchHistoryPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="sign-in" element={<SignInPage />} />
          <Route path="sign-up" element={<SignUpPage />} />

          {/* Rute lainnya */}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
