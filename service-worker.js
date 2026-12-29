const CACHE_NAME = 'telugu-connect-v7';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './styles/main.css',
  './src/app.js',
  './src/config/firebase.js',
  './src/utils/constants.js',
  './src/utils/gameCatalog.js',
  './src/utils/helpers.js',
  './src/services/authService.js',
  './src/services/profileService.js',
  './src/services/discoverService.js',
  './src/services/chatService.js',
  './src/services/audioService.js',
  './src/services/safetyService.js',
  './src/services/pollService.js',
  './src/services/roomService.js',
  './src/services/gameService.js',
  './src/games/engineRegistry.js',
  './src/games/ludoEngine.js',
  './src/games/snakeLadderEngine.js',
  './src/games/carromEngine.js',
  './src/games/chessEngine.js',
  './src/games/quizEngine.js',
  './src/games/connect4Engine.js',
  './src/games/dotsEngine.js',
  './src/games/tictactoeEngine.js',
  './src/games/truthDareEngine.js',
  './src/components/SwipeDeck.js',
  './src/components/ChatView.js',
  './src/components/ChatListView.js',
  './src/components/RoomChatView.js',
  './src/components/GamesHubView.js',
  './src/components/GameArenaView.js',
  './src/components/GameInviteModal.js',
  './src/components/PollCard.js',
  './src/components/ProfileModal.js',
  './src/components/MatchModal.js',
  './src/components/SettingsView.js',
  './src/components/FilterModal.js',
  './src/components/ChatThemeModal.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('Pre-caching assets partially failed:', err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.location.origin)) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, networkResponse));
          }
        }).catch(() => {});
        return cachedResponse;
      }
      return fetch(event.request);
    })
  );
});
