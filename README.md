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

### 2. 💬 Upgraded WhatsApp-Style Chat
- **Quoted Replies**: Reply directly to any specific message with a quoted snippet and dismissible reply bar.
- **Message Action Bottom Sheet**: Tap `⋮`, right-click, or long-press any message to **React**, **Reply**, **Copy Text**, **Edit (2-minute window)**, or **Unsend / Delete**.
- **Date Separator Pills**: Clean `Today`, `Yesterday`, and date group dividers.
- **One-Tap Telugu Icebreakers**: Quick conversation starters when opening a new match (`"Namaskaram! Ela unnav? 👋"`, `"Best Biryani spot in your city? 🍗"`, etc.).
- **Voice Notes (`MediaRecorder`)**: Record up to 45s voice notes at compact 16kbps Opus bitrate with live timer, auto-send at max duration, and in-chat playback bar.
- **In-Chat Image Sharing & Lightbox**: Canvas-compressed photo sharing with full-screen lightbox viewer.
- **Matches Search & Recent Previews**: Search matches by name/city, view last message previews/times, and see live unread counts.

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
├── index.html                  # Root entrypoint, modals, bottom nav, PWA tags
├── manifest.json               # Web App Manifest for Android/iOS installability
├── service-worker.js           # Offline shell caching (v2)
├── firestore.rules             # Audited Firestore security rules
├── README.md                   # Documentation
├── styles/
│   └── main.css                # Animations, WhatsApp wallpaper, bottom sheet, safe area
└── src/
    ├── app.js                  # Application coordinator & Android back-nav handler
    ├── config/
    │   └── firebase.js         # Firebase 10 SDK configuration
    ├── utils/
    │   ├── constants.js        # Telugu cities, interest tags, icebreakers, limits
    │   └── helpers.js          # Web Audio synth, URI-safe SVG avatars, date formatters
    ├── services/
    │   ├── authService.js      # Google & Email auth, logout, account deletion
    │   ├── profileService.js   # Canvas image compression & profile CRUD
    │   ├── discoverService.js  # Filtered & ranked discovery, undo, incoming likes
    │   ├── chatService.js      # Real-time messages, replies, unsend, reactions, previews
    │   ├── audioService.js     # Compact bitrate MediaRecorder & playback controller
    │   └── safetyService.js    # Word-boundary profanity filter, blocking & reporting
    └── components/
        ├── SwipeDeck.js        # Card deck with shared-interest badges, Super Connect, Rewind
        ├── ChatView.js         # Chat view with bottom action sheet, replies, voice, photos
        ├── ChatListView.js     # Searchable matches inbox with last-message previews
        ├── FilterModal.js      # City, age range & gender filter modal
        ├── ProfileModal.js     # Detailed profile inspector with online/last-seen status
        ├── MatchModal.js       # Mutual match celebration overlay
        └── SettingsView.js     # Profile editing, city autocomplete, blocked list & PWA install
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
