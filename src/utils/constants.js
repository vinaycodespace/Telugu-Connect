// =========================================================
// Telugu Connect - Constants & Configuration
// =========================================================

export const TELUGU_CITIES = [
  "Hyderabad",
  "Visakhapatnam",
  "Vijayawada",
  "Guntur",
  "Tirupati",
  "Warangal",
  "Rajahmundry",
  "Nellore",
  "Kakinada",
  "Kurnool",
  "Karimnagar",
  "Nizamabad",
  "Khammam",
  "Anantapur",
  "Nalgonda",
  "Ongole",
  "Eluru",
  "Bengaluru (Telugu)",
  "Chennai (Telugu)",
  "USA / Global NRI"
];

export const LOOKING_FOR_OPTIONS = [
  "Dating 💖",
  "New Friends 🤝",
  "Coffee & Vibes ☕",
  "Networking 💼",
  "Casual Chat 💬"
];

export const INTEREST_TAGS = [
  { id: "tollywood", label: "Tollywood 🎬" },
  { id: "biryani", label: "Biryani Lover 🍗" },
  { id: "chai", label: "Chai Addict ☕" },
  { id: "cricket", label: "Cricket 🏏" },
  { id: "tech", label: "Software / Tech 💻" },
  { id: "memes", label: "Telugu Memes 😂" },
  { id: "music", label: "Telugu Melodies 🎵" },
  { id: "travel", label: "Travel & Trips ✈️" },
  { id: "foodie", label: "Street Food 🥘" },
  { id: "gym", label: "Fitness & Gym 🏋️" },
  { id: "photography", label: "Photography 📸" },
  { id: "gaming", label: "Gaming 🎮" }
];

export const TELUGU_ICEBREAKERS = [
  "Namaskaram! Ela unnav? 👋",
  "Best Biryani spot in your city? 🍗",
  "Recent favorite Tollywood movie? 🎬",
  "Irani Chai or Filter Coffee? ☕",
  "Weekend plans enti? ✨"
];

// Curated list of abusive / derogatory words (English & Telugu slang in English script)
export const BAD_WORDS_LIST = [
  "pichi", "boku", "lanja", "lanjodka", "puku", "guda", "munda", "dengu",
  "yedava", "bastard", "asshole", "bitch", "fuck", "shit", "dick", "pussy"
];

export const IMAGE_CONFIG = {
  MAX_WIDTH: 720,
  MAX_HEIGHT: 900,
  QUALITY: 0.80,
  MAX_BYTE_SIZE: 105000 // ~105KB per crisp photo; 4 photos stay well under 1MB Firestore limit
};

export const TELUGU_PROMPTS = [
  "Best biryani spot in Hyderabad?",
  "Unpopular Tollywood opinion?",
  "Weekend vibe: Tank Bund or Netflix?",
  "Go-to Telugu comfort food?",
  "Irani Chai or Filter Coffee — why?",
  "A Telugu song currently on repeat?"
];

export const DAILY_POLLS = [
  { id: "chai_coffee", question: "Morning fuel of choice?", optionA: "Irani Chai ☕", optionB: "Filter Coffee 🥛" },
  { id: "vizag_araku", question: "Ideal weekend getaway?", optionA: "Vizag Beach 🏖️", optionB: "Araku Valley ⛰️" },
  { id: "biryani_war", question: "Ultimate Biryani champion?", optionA: "Hyderabadi Dum 🍗", optionB: "Vijayawada Fry 🔥" },
  { id: "tollywood_dir", question: "Pick a Telugu cinema vibe!", optionA: "Rajamouli Epics ⚔️", optionB: "Trivikram Comedy ✍️" },
  { id: "tankbund_drive", question: "Saturday night in Hyd?", optionA: "Tank Bund Walk 🌆", optionB: "ORR Midnight Drive 🚗" },
  { id: "tiffin_pick", question: "Best Sunday breakfast?", optionA: "Ghee Masala Dosa 🥞", optionB: "Pesarattu Upma 🌿" },
  { id: "ipl_vibe", question: "Cricket match mood?", optionA: "Stadium Roar 🏟️", optionB: "Chai & Couch TV 📺" }
];

export const COMMUNITY_ROOMS = [
  { id: "hyd-techies", name: "Hyderabad Techies", emoji: "💻", desc: "IT, startups, Hitech City & weekend meetups" },
  { id: "tollywood-adda", name: "Tollywood Adda", emoji: "🎬", desc: "Movie reviews, FDFS hype & soundtrack talk" },
  { id: "biryani-club", name: "Biryani & Foodies", emoji: "🍗", desc: "Best Haleem, Mandi, street food & cafes" },
  { id: "vizag-coastal", name: "Vizag & Coastal Vibes", emoji: "🌊", desc: "RK Beach, Vijayawada, Guntur & Tirupati folks" },
  { id: "global-nri", name: "USA & Global NRIs", emoji: "🌎", desc: "Telugu youth abroad sharing memes & life" }
];

export const SHARED_INTEREST_ICEBREAKERS = {
  "Tollywood 🎬": "Fellow Tollywood fan! What's your favorite recent Telugu movie? 🎬",
  "Biryani Lover 🍗": "Important question: what's the best Biryani spot you've tried? 🍗",
  "Chai Addict ☕": "Chai first! Irani chai at Charminar or ginger chai anywhere? ☕",
  "Cricket 🏏": "Big cricket fan too! Are you team SRH or cheering for someone else? 🏏",
  "Software / Tech 💻": "Hey techie! How's the work/coding grind treating you this week? 💻",
  "Telugu Memes 😂": "Drop your favorite Telugu movie meme dialogue right now 😂",
  "Telugu Melodies 🎵": "Which Telugu melody is stuck in your head this week? 🎵",
  "Travel & Trips ✈️": "What's at the top of your travel bucket list right now? ✈️",
  "Street Food 🥘": "Panipuri, Punugulu, or Mirchi Bajji — pick one forever! 🥘",
  "Fitness & Gym 🏋️": "Morning workout or evening gym session? 🏋️",
  "Photography 📸": "What's your favorite spot for golden hour photos? 📸",
  "Gaming 🎮": "What games are you hooked on lately? 🎮"
};

export const CHAT_CONFIG = {
  MESSAGE_EDIT_LIMIT_MS: 2 * 60 * 1000, // 2 minutes
  MAX_AUDIO_RECORD_SECONDS: 45,
  MAX_MEDIA_DATA_LENGTH: 185000,
  REACTION_EMOJIS: ["❤️", "😂", "😮", "😢", "👍", "🔥"]
};

export const PRESENCE_CONFIG = {
  HEARTBEAT_INTERVAL_MS: 35 * 1000, // 35s heartbeat
  IDLE_TIMEOUT_MS: 2 * 60 * 1000,   // Mark away after 2m inactivity
  ONLINE_STALE_WINDOW_MS: 95 * 1000 // Only show Online if active within 95s
};

// =========================================================
// Customizable Chat Themes
// =========================================================
export const CHAT_THEMES = {
  emerald: {
    id: "emerald",
    name: "Classic Mint",
    emoji: "🌿",
    swatch: "linear-gradient(135deg, #075e54 0%, #128c7e 55%, #dcf8c6 100%)",
    headerBg: "linear-gradient(135deg, #075e54 0%, #128c7e 100%)",
    headerBgDark: "linear-gradient(135deg, #162329 0%, #202c33 100%)",
    wallpaperLight: "radial-gradient(circle at 20% 20%, rgba(18,140,126,0.08) 0%, transparent 45%), radial-gradient(#d3c6b2 0.85px, transparent 0.85px), #efeae2",
    wallpaperDark: "radial-gradient(circle at 80% 20%, rgba(0,168,132,0.08) 0%, transparent 45%), radial-gradient(#1f2c34 0.85px, transparent 0.85px), #0b141a",
    wallpaperSize: "100% 100%, 16px 16px, auto",
    sentBg: "linear-gradient(135deg, #d9fdd3 0%, #c8f7c5 100%)",
    sentBgDark: "linear-gradient(135deg, #005c4b 0%, #046c59 100%)",
    sentText: "#1f2937",
    sentTextDark: "#ffffff",
    recvBg: "#ffffff",
    recvBgDark: "#202c33",
    recvText: "#1f2937",
    recvTextDark: "#f3f4f6",
    accent: "#128C7E",
    isDarkWallpaper: false
  },
  sunset: {
    id: "sunset",
    name: "Telugu Sunset",
    emoji: "🌅",
    swatch: "linear-gradient(135deg, #ec4899 0%, #f43f5e 50%, #fb923c 100%)",
    headerBg: "linear-gradient(135deg, #be185d 0%, #ec4899 55%, #f97316 100%)",
    headerBgDark: "linear-gradient(135deg, #4c0519 0%, #831843 100%)",
    wallpaperLight: "radial-gradient(circle at 15% 15%, rgba(236,72,153,0.18) 0%, transparent 48%), radial-gradient(circle at 85% 80%, rgba(251,146,60,0.22) 0%, transparent 50%), linear-gradient(160deg, #fff1f2 0%, #fff7ed 100%)",
    wallpaperDark: "radial-gradient(circle at 20% 20%, rgba(236,72,153,0.16) 0%, transparent 45%), radial-gradient(circle at 80% 80%, rgba(249,115,22,0.14) 0%, transparent 50%), linear-gradient(160deg, #1a0b14 0%, #1f1215 100%)",
    wallpaperSize: "100% 100%",
    sentBg: "linear-gradient(135deg, #ec4899 0%, #fb7185 100%)",
    sentBgDark: "linear-gradient(135deg, #db2777 0%, #f43f5e 100%)",
    sentText: "#ffffff",
    sentTextDark: "#ffffff",
    recvBg: "rgba(255,255,255,0.92)",
    recvBgDark: "#2a1a24",
    recvText: "#1f2937",
    recvTextDark: "#fce7f3",
    accent: "#ec4899",
    isDarkWallpaper: false
  },
  midnight: {
    id: "midnight",
    name: "Midnight Neon",
    emoji: "🌌",
    swatch: "linear-gradient(135deg, #0f172a 0%, #312e81 55%, #7c3aed 100%)",
    headerBg: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)",
    headerBgDark: "linear-gradient(135deg, #090d16 0%, #1e1b4b 100%)",
    wallpaperLight: "radial-gradient(circle at 25% 20%, rgba(124,58,237,0.28) 0%, transparent 45%), radial-gradient(circle at 80% 75%, rgba(56,189,248,0.2) 0%, transparent 45%), radial-gradient(rgba(255,255,255,0.15) 1px, transparent 1px), linear-gradient(180deg, #0b1021 0%, #17153b 100%)",
    wallpaperDark: "radial-gradient(circle at 25% 20%, rgba(124,58,237,0.28) 0%, transparent 45%), radial-gradient(circle at 80% 75%, rgba(56,189,248,0.2) 0%, transparent 45%), radial-gradient(rgba(255,255,255,0.15) 1px, transparent 1px), linear-gradient(180deg, #070a15 0%, #12102b 100%)",
    wallpaperSize: "100% 100%, 100% 100%, 24px 24px, 100% 100%",
    sentBg: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
    sentBgDark: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
    sentText: "#ffffff",
    sentTextDark: "#ffffff",
    recvBg: "rgba(30, 41, 59, 0.92)",
    recvBgDark: "rgba(30, 41, 59, 0.95)",
    recvText: "#f1f5f9",
    recvTextDark: "#f1f5f9",
    accent: "#8b5cf6",
    isDarkWallpaper: true
  },
  ocean: {
    id: "ocean",
    name: "Vizag Breeze",
    emoji: "🌊",
    swatch: "linear-gradient(135deg, #0284c7 0%, #06b6d4 60%, #67e8f9 100%)",
    headerBg: "linear-gradient(135deg, #0369a1 0%, #0891b2 100%)",
    headerBgDark: "linear-gradient(135deg, #0c2d48 0%, #0e4d64 100%)",
    wallpaperLight: "radial-gradient(circle at 80% 15%, rgba(6,182,212,0.18) 0%, transparent 45%), radial-gradient(circle at 15% 85%, rgba(14,165,233,0.15) 0%, transparent 45%), linear-gradient(170deg, #ecfeff 0%, #eff6ff 100%)",
    wallpaperDark: "radial-gradient(circle at 80% 15%, rgba(6,182,212,0.15) 0%, transparent 45%), linear-gradient(170deg, #081c29 0%, #0c192c 100%)",
    wallpaperSize: "100% 100%",
    sentBg: "linear-gradient(135deg, #0284c7 0%, #06b6d4 100%)",
    sentBgDark: "linear-gradient(135deg, #0369a1 0%, #0891b2 100%)",
    sentText: "#ffffff",
    sentTextDark: "#ffffff",
    recvBg: "rgba(255,255,255,0.94)",
    recvBgDark: "#152b3c",
    recvText: "#0f172a",
    recvTextDark: "#e0f2fe",
    accent: "#06b6d4",
    isDarkWallpaper: false
  },
  royal: {
    id: "royal",
    name: "Charminar Gold",
    emoji: "✨",
    swatch: "linear-gradient(135deg, #78350f 0%, #b45309 50%, #fbbf24 100%)",
    headerBg: "linear-gradient(135deg, #78350f 0%, #b45309 100%)",
    headerBgDark: "linear-gradient(135deg, #3b1d0a 0%, #5c2d10 100%)",
    wallpaperLight: "radial-gradient(circle at 20% 30%, rgba(245,158,11,0.14) 0%, transparent 50%), radial-gradient(rgba(180,83,9,0.14) 1px, transparent 1px), linear-gradient(165deg, #fffbeb 0%, #fef3c7 100%)",
    wallpaperDark: "radial-gradient(circle at 20% 30%, rgba(245,158,11,0.12) 0%, transparent 50%), radial-gradient(rgba(251,191,36,0.12) 1px, transparent 1px), linear-gradient(165deg, #1b130a 0%, #24180d 100%)",
    wallpaperSize: "100% 100%, 20px 20px, 100% 100%",
    sentBg: "linear-gradient(135deg, #d97706 0%, #f59e0b 100%)",
    sentBgDark: "linear-gradient(135deg, #b45309 0%, #d97706 100%)",
    sentText: "#ffffff",
    sentTextDark: "#ffffff",
    recvBg: "rgba(255,255,255,0.94)",
    recvBgDark: "#2d2116",
    recvText: "#292524",
    recvTextDark: "#fef3c7",
    accent: "#d97706",
    isDarkWallpaper: false
  },
  rose: {
    id: "rose",
    name: "Rose Blossom",
    emoji: "🌸",
    swatch: "linear-gradient(135deg, #9d174d 0%, #e11d48 55%, #fbcfe8 100%)",
    headerBg: "linear-gradient(135deg, #9d174d 0%, #db2777 100%)",
    headerBgDark: "linear-gradient(135deg, #4a0e29 0%, #70143c 100%)",
    wallpaperLight: "radial-gradient(circle at 75% 25%, rgba(244,114,182,0.2) 0%, transparent 50%), linear-gradient(160deg, #fdf2f8 0%, #fce7f3 100%)",
    wallpaperDark: "radial-gradient(circle at 75% 25%, rgba(244,114,182,0.15) 0%, transparent 50%), linear-gradient(160deg, #210d18 0%, #2c1020 100%)",
    wallpaperSize: "100% 100%",
    sentBg: "linear-gradient(135deg, #db2777 0%, #e11d48 100%)",
    sentBgDark: "linear-gradient(135deg, #be185d 0%, #db2777 100%)",
    sentText: "#ffffff",
    sentTextDark: "#ffffff",
    recvBg: "rgba(255,255,255,0.94)",
    recvBgDark: "#331726",
    recvText: "#1f2937",
    recvTextDark: "#fce7f3",
    accent: "#db2777",
    isDarkWallpaper: false
  },
  lavender: {
    id: "lavender",
    name: "Lavender Aura",
    emoji: "💜",
    swatch: "linear-gradient(135deg, #5b21b6 0%, #8b5cf6 55%, #ddd6fe 100%)",
    headerBg: "linear-gradient(135deg, #5b21b6 0%, #7c3aed 100%)",
    headerBgDark: "linear-gradient(135deg, #241046 0%, #3b1972 100%)",
    wallpaperLight: "radial-gradient(circle at 20% 80%, rgba(139,92,246,0.18) 0%, transparent 50%), linear-gradient(165deg, #f5f3ff 0%, #ede9fe 100%)",
    wallpaperDark: "radial-gradient(circle at 20% 80%, rgba(139,92,246,0.16) 0%, transparent 50%), linear-gradient(165deg, #140f24 0%, #1d1536 100%)",
    wallpaperSize: "100% 100%",
    sentBg: "linear-gradient(135deg, #7c3aed 0%, #9333ea 100%)",
    sentBgDark: "linear-gradient(135deg, #6d28d9 0%, #7c3aed 100%)",
    sentText: "#ffffff",
    sentTextDark: "#ffffff",
    recvBg: "rgba(255,255,255,0.94)",
    recvBgDark: "#251c40",
    recvText: "#1f2937",
    recvTextDark: "#ede9fe",
    accent: "#7c3aed",
    isDarkWallpaper: false
  }
};

export const BUBBLE_ACCENTS = [
  { id: "default", label: "Theme Default", bg: null, hex: null },
  { id: "pink", label: "Hot Pink", bg: "linear-gradient(135deg, #ec4899 0%, #f43f5e 100%)", hex: "#ec4899" },
  { id: "indigo", label: "Neon Indigo", bg: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)", hex: "#6366f1" },
  { id: "ocean", label: "Aqua Blue", bg: "linear-gradient(135deg, #0284c7 0%, #06b6d4 100%)", hex: "#0284c7" },
  { id: "emerald", label: "Emerald", bg: "linear-gradient(135deg, #059669 0%, #10b981 100%)", hex: "#059669" },
  { id: "amber", label: "Sunset Gold", bg: "linear-gradient(135deg, #ea580c 0%, #f59e0b 100%)", hex: "#ea580c" },
  { id: "slate", label: "Graphite", bg: "linear-gradient(135deg, #334155 0%, #1e293b 100%)", hex: "#334155" }
];

export const BUBBLE_STYLES = [
  { id: "rounded", label: "Modern Rounded" },
  { id: "pill", label: "Soft Pill" },
  { id: "classic", label: "Classic Sharp" }
];
