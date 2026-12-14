export const moviePages = [
  { pageName: 'popular-movies', pageLink: '/popular' },
  { pageName: 'now-playing-movies', pageLink: '/now-playing' },
  { pageName: 'upcoming-movies', pageLink: '/upcoming' },
  { pageName: 'top-rated-movies', pageLink: '/top-rated' },
];

export const tvPages = [
  { pageName: 'popular-tv-shows', pageLink: '/popular' },
  { pageName: 'airing-today-tv-shows', pageLink: '/airing-today' },
  { pageName: 'on-the-air-tv-shows', pageLink: '/on-the-air' },
  { pageName: 'top-rated-tv-shows', pageLink: '/top-rated' },
];

export const animePages = [
  { pageName: 'popular-anime', pageLink: '/popular' },
  { pageName: 'trending-anime', pageLink: '/trending' },
  { pageName: 'recent-episodes', pageLink: '/recent-episodes' },
];

export const donghuaPages = [
  { pageName: 'popular-donghua', pageLink: '/popular' },
  { pageName: 'trending-donghua', pageLink: '/trending' },
  { pageName: 'recent-donghua', pageLink: '/recent-episodes' },
];

export const discoverPages = [
  { pageName: 'discover-movies', pageLink: '/movies' },
  { pageName: 'discover-tv', pageLink: '/tv-shows' },
  { pageName: 'discover-anime', pageLink: '/anime' },
  { pageName: 'discover-donghua', pageLink: '/donghua' },
];

export const searchPages = [
  { pageName: 'search.title.movie', pageLink: 'movie' },
  { pageName: 'search.title.tv', pageLink: 'tv' },
  { pageName: 'search.title.anime', pageLink: 'anime' },
  { pageName: 'search.title.donghua', pageLink: 'donghua' },
  { pageName: 'search.title.people', pageLink: 'people' },
];

export const genrePages = [
  { pageName: 'movie-genres', pageLink: '/movie' },
  { pageName: 'tv-show-genres', pageLink: '/tv' },
  { pageName: 'anime-genres', pageLink: '/anime' },
  { pageName: 'donghua-genres', pageLink: '/donghua' },
];

export const movieTvDetailsPages = [
  { pageName: 'overview', pageLink: '/' },
  { pageName: 'cast', pageLink: '/cast' },
  { pageName: 'crew', pageLink: '/crew' },
  { pageName: 'videos', pageLink: '/videos' },
  { pageName: 'photos', pageLink: '/photos' },
  { pageName: 'recommendations', pageLink: '/recommendations' },
  { pageName: 'similar', pageLink: '/similar' },
];

export const animeDetailsPages = [
  { pageName: 'overview', pageLink: '/' },
  { pageName: 'episodes', pageLink: '/episodes' },
  { pageName: 'character', pageLink: '/characters' },
  { pageName: 'staff', pageLink: '/staff' },
];

export const peopleDetailPages = [
  { pageName: 'overview', pageLink: '/' },
  { pageName: 'credits', pageLink: '/credits' },
  { pageName: 'media', pageLink: '/media' },
];

export const tvSeasonDetailPages = [
  { pageName: 'episodes', pageLink: '/' },
  { pageName: 'cast', pageLink: '/cast' },
  { pageName: 'crew', pageLink: '/crew' },
  { pageName: 'videos', pageLink: '/videos' },
  { pageName: 'photos', pageLink: '/photos' },
];

export const trendingPages: Record<string, { pageName: string; pageLink: string }[]> = {
  all: [
    { pageName: 'trending.all.day', pageLink: '/today' },
    { pageName: 'trending.all.week', pageLink: '/week' },
  ],
  movie: [
    { pageName: 'trending.movie.day', pageLink: '/today' },
    { pageName: 'trending.movie.week', pageLink: '/week' },
  ],
  tv: [
    { pageName: 'trending.tv.day', pageLink: '/today' },
    { pageName: 'trending.tv.week', pageLink: '/week' },
  ],
  people: [
    { pageName: 'trending.people.day', pageLink: '/today' },
    { pageName: 'trending.people.week', pageLink: '/week' },
  ],
};
