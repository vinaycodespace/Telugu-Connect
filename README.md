# 💖 Telugu Connect (Modern Android-First PWA v2)

A modernized, Android-friendly Progressive Web App (PWA) designed for Telugu youth to discover, connect, match, and chat in real-time.

---

## 🌟 Implemented Features & Upgrades

### 1. 🔍 Discovery Filters & Smart Compatibility
- **Filter Modal**: Filter discovery profiles by **Show Me** (Recommended / Women / Men / Everyone), **City** (`TELUGU_CITIES`), and **Age Range**.
- **Compatibility Ranking**: Ranks candidates by shared interests, same-city bonus, and online status, highlighting shared chips on cards (`✨ X Match(es)`).
- **Rewind / Undo Last Swipe**: Undo an accidental pass and bring the previous card back.
- **Super Connect (⭐)** & **Incoming Likes Pill** (`💖 X liked you`).
- **Looking For Badges**: Tag your intent (`Dating 💖`, `New Friends 🤝`, `Coffee & Vibes ☕`, `Networking 💼`, `Casual Chat 💬`).

### 2. 💬 Upgraded WhatsApp-Style Chat & Community Rooms
- **Theme Studio (`ChatThemeModal`)**: 8 custom chat backgrounds, custom bubble accent palettes, sharp/rounded bubble styles, and custom wallpaper image uploads (per-chat or global).
- **Community Hangout Rooms**: Switch between `Matches 💌` and `Rooms 💬` in the Chats tab to join group chats like *Hyderabad Techies*, *Tollywood Adda*, and *USA Telugu NRIs*.
- **Quoted Replies & Message Action Sheet**: Reply directly to any message or tap `⋮`/long-press to **React**, **Reply**, **Copy**, **Edit (2-min window)**, or **Unsend**.
- **Smart Interest-Based Match Icebreakers**: Dynamic one-tap conversation starters generated from shared interests, prompts, or city.
- **Voice Notes & 15s Voice Intros (`MediaRecorder`)**: Record 15s profile voice intros in Settings (playable on swipe cards and profile modals) and up to 45s voice notes in chat.
- **In-Chat Image Sharing & Lightbox**: High-res canvas compression (`720x900`) with crisp `object-cover` swipe card multi-photo carousels (up to 4 photos).

### 3. ✨ Profile Depth, Verification & Daily Engagement
- **Telugu Profile Prompts**: Up to 2 customizable prompts viewable on card expansion.
- **Profile Completion Meter & Verified Badge**: Live profile strength bar (`0–100%`) plus email verification (`Verified ✓`) badge across cards, profiles, and chat headers.
- **Daily Telugu Icebreaker Polls**: Interactive `"This or That"` community poll cards on Discover swipe breaks and empty-feed states with live percentage bars.
- **Granular Online / Activity Indicators**: Live active status heartbeat (`Active now` green dot / `Active today`) plus persistent bottom navigation across `Discover`, `Chats`, and `Profile`.
- **Opt-In PWA Notifications**: Alert toggle in Settings for new matches and incoming messages when the app is backgrounded.

### 4. 🎮 Live Multiplayer & 2-Player Games Arena
- **Play With Friends, Matches, Rooms, or Random Opponents**: Invite matches directly inside 1-on-1 chat, from the post-match overlay, via Community Hangout Rooms, via 6-char private room codes, or through live Random Opponent matchmaking (with Smart Bot fallback).
- **9 Playable Real-Time Games**:
  - **Board Classics (`2–4 Players`)**: **Ludo** (full 52-cell path, safe stars, captures, bonus 6s), **Snake & Ladder** (10x10 SVG snakes & ladders), **Carrom Board** (2D Canvas slingshot striker physics & Queen cover), and **Chess** (castling, en passant, promotion, checkmate).
  - **Quick 1v1 & Party Games**: **Tollywood & Telugu Quiz Duel**, **Connect 4**, **Dots & Boxes (Chukkalu)**, **Tic-Tac-Toe (Best-of-3)**, and live synced **Truth or Dare / This-or-That**.
- **Post-Game Social Connect**: Inspect random game opponents' profiles or tap `Like & Connect 💖` directly after a match.

### 3. 📱 Android-First Mobile PWA Polish
- **Hardware Back Button (`popstate`) Support**: Pressing Back closes open modals first and steps back cleanly from Chat -> Matches -> Discover.
- **Thumb-Friendly Bottom Navigation Bar**: Material-style navigation between `Discover`, `Chats` (with live unread badge), and `Profile`.
- **Install App Card (`beforeinstallprompt`)**: Prompts Android Chrome users to install Telugu Connect as a standalone app.
- **Overscroll Containment**: Prevents accidental pull-to-refresh while swiping cards or scrolling chats.

### 4. 🛡️ Security & Bug Fix Audit
- **Hardened `firestore.rules`**: Strict `isChatParticipant` length checks, scoped `Likes` reads (`from` or `to` only), future `rawTimestamp` spoofing prevention, `replyTo` schema validation, and 2-minute edit enforcement.
- **XSS & Data URI Fixes**: Properly URI-encoded fallback SVG avatars (`getInitialsAvatar`), safe image URL sanitization (`sanitizeImageUrl`), and DOM event delegation eliminating inline JS attribute escaping bugs.
- **Memory Leak Prevention**: Centralized `activeSubscriptions` registry plus `visibilitychange` / `beforeunload` online presence syncing.

---

## 📂 Project Structure

```
telugu-connect/
├── index.html                  # Root entrypoint, modals, rooms, persistent bottom nav, PWA tags
├── manifest.json               # Web App Manifest for Android/iOS installability
├── service-worker.js           # Offline shell caching (v7)
├── firestore.rules             # Audited Firestore security rules (Users, Polls, Rooms, Chats, Games, GameQueue)
├── README.md                   # Documentation
├── styles/
│   └── main.css                # Animations, themeable chat wallpapers, bottom sheet, safe area
└── src/
    ├── app.js                  # Application coordinator, daily polls, rooms, games & Android back-nav handler
    ├── config/
    │   └── firebase.js         # Firebase 10 SDK configuration
    ├── utils/
    │   ├── constants.js        # Telugu cities, interest tags, prompts, daily polls, rooms, themes
    │   ├── gameCatalog.js      # Catalog for 9 games, Telugu Quiz Duel bank & Truth/Dare decks
    │   └── helpers.js          # Activity status, completion meter, smart icebreakers, push helper
    ├── services/
    │   ├── authService.js      # Google & Email auth, email verification, reauth account deletion
    │   ├── profileService.js   # HD canvas image compression (720x900) & multi-photo profile CRUD
    │   ├── discoverService.js  # Filtered & ranked discovery, undo, incoming likes
    │   ├── chatService.js      # Timeout-guarded matches fetch, real-time messages & previews
    │   ├── pollService.js      # Daily Telugu icebreaker poll voting & fallback state
    │   ├── roomService.js      # Community hangout room real-time group messaging
    │   ├── gameService.js      # Live multiplayer Games CRUD, room codes, matchmaking queue & Bot fallback
    │   ├── audioService.js     # Compact bitrate MediaRecorder (15s intros & 45s chat voice notes)
    │   └── safetyService.js    # Word-boundary profanity filter, blocking & reporting
    ├── games/
    │   ├── engineRegistry.js   # Unified game engine registry & state initializers
    │   ├── ludoEngine.js       # Ludo (2–4 players)
    │   ├── snakeLadderEngine.js # Snake & Ladder (2–4 players)
    │   ├── carromEngine.js     # Carrom Board 2D Canvas physics (2 players)
    │   ├── chessEngine.js      # Full legal Chess (2 players)
    │   ├── quizEngine.js       # Tollywood & Telugu Quiz Duel (2–4 players)
    │   ├── connect4Engine.js   # Connect 4 (2 players)
    │   ├── dotsEngine.js       # Dots & Boxes Chukkalu (2 players)
    │   ├── tictactoeEngine.js  # Tic-Tac-Toe Best-of-3 (2 players)
    │   └── truthDareEngine.js  # Truth or Dare / This-or-That Live (2–4 players)
    └── components/
        ├── SwipeDeck.js        # Multi-photo HD carousel deck, voice intro, verified badge & poll cards
        ├── ChatView.js         # Themeable chat view with smart icebreakers, game invites, replies & voice
        ├── ChatListView.js     # Matches & Community Rooms tabs, unread badges & timeout error UI
        ├── RoomChatView.js     # Community hangout room group chat UI with group game invites
        ├── GamesHubView.js     # Games Arena hub with Random matchmaking, Friend invite & Bot modes
        ├── GameArenaView.js    # Live synchronized game table, player bar & post-game social connect
        ├── GameInviteModal.js  # Game picker & Matched Friend selector modal
        ├── PollCard.js         # Interactive Daily Telugu Poll card renderer & vote binder
        ├── ChatThemeModal.js   # Chat Theme Studio (presets, accents, bubble styles, custom wallpaper)
        ├── FilterModal.js      # City, age range & gender filter modal
        ├── ProfileModal.js     # Detailed multi-photo profile inspector, prompts & voice intro
        ├── MatchModal.js       # Mutual match celebration overlay
        └── SettingsView.js     # Profile completion meter, 4-photo grid, 15s voice, prompts & alerts
```

---

## 🚀 Running Locally

```powershell
python -m http.server 3000
# Open http://localhost:3000
```

## 🔒 Deploying Firestore Rules & Site

```bash
npx -y firebase-tools@latest deploy --only firestore:rules --project telugu-connect-64786
npx -y vercel --prod
```
