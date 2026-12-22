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
  MAX_WIDTH: 320,
  MAX_HEIGHT: 320,
  QUALITY: 0.65,
  MAX_BYTE_SIZE: 60000 // 60KB max for safe Firestore storage without bloat
};

export const CHAT_CONFIG = {
  MESSAGE_EDIT_LIMIT_MS: 2 * 60 * 1000, // 2 minutes
  MAX_AUDIO_RECORD_SECONDS: 45, // 45s cap at 16kbps stays comfortably <140KB
  MAX_MEDIA_DATA_LENGTH: 185000,
  REACTION_EMOJIS: ["❤️", "😂", "😮", "😢", "👍", "🔥"]
};
