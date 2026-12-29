// =========================================================
// Telugu Connect - Multiplayer Games Catalog & Content
// =========================================================

export const GAMES_CATALOG = [
  {
    id: "ludo",
    name: "Ludo",
    emoji: "🎲",
    category: "board",
    playersLabel: "2–4 Players",
    minPlayers: 2,
    maxPlayers: 4,
    durationLabel: "5–10 min",
    desc: "Classic 4-color board, captures, safe stars & bonus rolls.",
    gradient: "from-rose-500 via-pink-500 to-orange-400",
    supportsBot: true
  },
  {
    id: "snake",
    name: "Snake & Ladder",
    emoji: "🐍",
    category: "board",
    playersLabel: "2–4 Players",
    minPlayers: 2,
    maxPlayers: 4,
    durationLabel: "3–5 min",
    desc: "Race to 100! Climb ladders & dodge cheeky snakes.",
    gradient: "from-emerald-500 to-teal-500",
    supportsBot: true
  },
  {
    id: "carrom",
    name: "Carrom Board",
    emoji: "🎯",
    category: "board",
    playersLabel: "2 Players",
    minPlayers: 2,
    maxPlayers: 2,
    durationLabel: "4–6 min",
    desc: "Drag-and-aim striker physics with Queen cover rules!",
    gradient: "from-amber-600 to-orange-500",
    supportsBot: true
  },
  {
    id: "chess",
    name: "Chess",
    emoji: "♟️",
    category: "board",
    playersLabel: "2 Players",
    minPlayers: 2,
    maxPlayers: 2,
    durationLabel: "5–15 min",
    desc: "Full strategy chess with legal move guides & checkmate.",
    gradient: "from-slate-700 to-indigo-600",
    supportsBot: true
  },
  {
    id: "quiz",
    name: "Telugu Quiz Duel",
    emoji: "🎬",
    category: "party",
    playersLabel: "2–4 Players",
    minPlayers: 2,
    maxPlayers: 4,
    durationLabel: "2 min",
    desc: "Tollywood, biryani, cities & culture rapid-fire battle!",
    gradient: "from-violet-600 to-fuchsia-500",
    supportsBot: true
  },
  {
    id: "connect4",
    name: "Connect 4",
    emoji: "🔴",
    category: "quick",
    playersLabel: "2 Players",
    minPlayers: 2,
    maxPlayers: 2,
    durationLabel: "1–2 min",
    desc: "Drop discs to link 4 in a row before your opponent!",
    gradient: "from-blue-600 to-cyan-500",
    supportsBot: true
  },
  {
    id: "dots",
    name: "Dots & Boxes",
    emoji: "🟦",
    category: "quick",
    playersLabel: "2 Players",
    minPlayers: 2,
    maxPlayers: 2,
    durationLabel: "2 min",
    desc: "Chukkalu nostalgia! Claim boxes to win bonus turns.",
    gradient: "from-sky-500 to-indigo-500",
    supportsBot: true
  },
  {
    id: "tictactoe",
    name: "Tic-Tac-Toe",
    emoji: "❌",
    category: "quick",
    playersLabel: "2 Players",
    minPlayers: 2,
    maxPlayers: 2,
    durationLabel: "30 sec",
    desc: "Instant Best-of-3 X vs O icebreaker round.",
    gradient: "from-pink-500 to-purple-600",
    supportsBot: true
  },
  {
    id: "truthdare",
    name: "Truth or Dare",
    emoji: "🔥",
    category: "party",
    playersLabel: "2–4 Players",
    minPlayers: 2,
    maxPlayers: 4,
    durationLabel: "Unlimited",
    desc: "Live synced spinner with Chill, Funny & Flirty prompts!",
    gradient: "from-orange-500 to-red-500",
    supportsBot: true
  }
];

export const GAMES_BY_ID = Object.fromEntries(GAMES_CATALOG.map((g) => [g.id, g]));

export const TELUGU_QUIZ_BANK = [
  {
    q: "Which Hyderabad monument was built by Muhammad Quli Qutb Shah in 1591?",
    opts: ["Golconda Fort", "Charminar", "Falaknuma Palace", "Birla Mandir"],
    ans: 1
  },
  {
    q: "Who directed the global blockbuster RRR (2022)?",
    opts: ["Trivikram Srinivas", "Sukumar", "S. S. Rajamouli", "Koratala Siva"],
    ans: 2
  },
  {
    q: "Which iconic coastal beach in Visakhapatnam features the INS Kursura Submarine Museum?",
    opts: ["Rushikonda Beach", "RK Beach", "Bheemili Beach", "Yarada Beach"],
    ans: 1
  },
  {
    q: "In Telugu cuisine, what is 'Pesarattu' primarily made from?",
    opts: ["Black Urad Dal", "Green Moong Dal", "Ragi Flour", "Semolina"],
    ans: 1
  },
  {
    q: "Which Telugu film won the Academy Award for Best Original Song ('Naatu Naatu')?",
    opts: ["Baahubali 2", "Pushpa", "RRR", "Kalki 2898 AD"],
    ans: 2
  },
  {
    q: "What sweet is Bandaru (Machilipatnam) famous for across Andhra?",
    opts: ["Pootharekulu", "Bandar Laddu", "Kakinada Kaja", "Mysore Pak"],
    ans: 1
  },
  {
    q: "Who composed the unforgettable soundtrack of Bommarillu & Arya?",
    opts: ["M. M. Keeravani", "Devi Sri Prasad", "Thaman S", "Mani Sharma"],
    ans: 1
  },
  {
    q: "Which hill station near Visakhapatnam is nicknamed 'Andhra Ooty'?",
    opts: ["Horsley Hills", "Araku Valley", "Maredumilli", "Ananthagiri Hills"],
    ans: 1
  },
  {
    q: "What does 'Pootharekulu' translate to in English?",
    opts: ["Paper Sweets", "Coated Sheets", "Honey Rolls", "Silk Wraps"],
    ans: 1
  },
  {
    q: "Which famous dialogue goes 'Okka saari commit aithe naa maata nene vinanu'?",
    opts: ["Athadu", "Pokiri", "Magadheera", "Gabbar Singh"],
    ans: 1
  },
  {
    q: "Which river flows along Vijayawada beside the Kanaka Durga Temple?",
    opts: ["Godavari", "Krishna", "Penna", "Tungabhadra"],
    ans: 1
  },
  {
    q: "What is the traditional Telugu New Year called?",
    opts: ["Sankranti", "Ugadi", "Bathukamma", "Bonalu"],
    ans: 1
  },
  {
    q: "Which dish is traditionally eaten on Ugadi symbolizing life's 6 tastes?",
    opts: ["Pulihora", "Ugadi Pachadi", "Bobbatlu", "Payasam"],
    ans: 1
  },
  {
    q: "Who played the dual roles of Amarendra & Mahendra Baahubali?",
    opts: ["Mahesh Babu", "Prabhas", "Allu Arjun", "Jr. NTR"],
    ans: 1
  },
  {
    q: "Which town in East Godavari is legendary for Atreyapuram Pootharekulu?",
    opts: ["Atreyapuram", "Amalapuram", "Tuni", "Mandapeta"],
    ans: 0
  },
  {
    q: "What is Hyderabad's famous street-side spicy fried rice-flour snack from Andhra?",
    opts: ["Vada Pav", "Punugulu", "Chole Bhature", "Dhokla"],
    ans: 1
  },
  {
    q: "Which lake separates Hyderabad and Secunderabad with a Buddha statue at its heart?",
    opts: ["Durgam Cheruvu", "Osman Sagar", "Hussain Sagar", "Himayat Sagar"],
    ans: 2
  },
  {
    q: "In Pushpa: The Rise, what was Allu Arjun's character's iconic catchphrase?",
    opts: ["Thaggede Le", "Nenu Local", "Taggede Ledu Bro", "Vachadayyo Saami"],
    ans: 0
  },
  {
    q: "Which Telangana festival is celebrated with colorful floral stacks honoring Goddess Gauri?",
    opts: ["Sammakka Sarakka", "Bathukamma", "Bonalu", "Dasara"],
    ans: 1
  },
  {
    q: "Which IPL franchise represents Hyderabad?",
    opts: ["Deccan Lions", "Sunrisers Hyderabad", "Hyderabad Royals", "Nizam Strikers"],
    ans: 1
  },
  {
    q: "Who starred alongside Sai Pallavi in Sekhar Kammula's Love Story & Fidaa?",
    opts: ["Nani & Sharwanand", "Naga Chaitanya & Varun Tej", "Vijay Deverakonda & Ram", "Nithiin & Akhil"],
    ans: 1
  },
  {
    q: "What fiery red chutney made in Guntur/Rayalaseema goes inside Karam Dosa?",
    opts: ["Gongura", "Erra Karam", "Avakaya", "Palli Chutney"],
    ans: 1
  },
  {
    q: "Which temple in Telangana features intricate 13th-century Kakatiya star-shaped architecture & UNESCO status?",
    opts: ["Yadadri Temple", "Ramappa Temple", "Bhadrachalam", "Vemulawada"],
    ans: 1
  },
  {
    q: "What does 'Avakaya' traditionally star as its hero ingredient?",
    opts: ["Red Mirchi", "Raw Mango", "Tamarind", "Amla"],
    ans: 1
  }
];

export const TRUTH_DARE_PROMPTS = {
  chill: {
    truth: [
      "What's your comfort Telugu movie you can rewatch anytime?",
      "Biggest green flag you look for on a first hangout?",
      "What's a weird food combination you secretly love?",
      "Who was your first celebrity crush in Tollywood?",
      "If we went on a spontaneous road trip from Hyd right now, where are we driving?",
      "What's one hobby you picked up recently that surprised your friends?",
      "Morning Irani Chai person or late-night Drive-In person?"
    ],
    dare: [
      "Send a 5-second voice note in chat saying 'Namaskaram!' in your best hero style!",
      "Describe your weekend plans using only 3 emojis in chat!",
      "Share your current #1 song on repeat in chat!",
      "Write a 1-line cheesy Tollywood pickup line right now!",
      "Tell the other player one honest compliment based on their profile!"
    ],
    thisOrThat: [
      "Charminar Midnight Chai ☕ vs RK Beach Sunrise 🌅?",
      "Hyderabadi Dum Biryani 🍗 vs Bezawada Fry Piece Biryani 🔥?",
      "Long monsoon bike/car drive 🌧️ vs Cozy movie marathon 🍿?",
      "FDFS theatre craze 🎟️ vs Midnight Netflix chill 🛋️?",
      "S. P. Balasubrahmanyam Classics 🎵 vs Devi Sri Prasad Party Beats 💃?"
    ]
  },
  funny: {
    truth: [
      "What is the funniest excuse you ever used to cancel plans?",
      "Which Telugu meme dialogue describes your current mood?",
      "Have you ever laughed at the worst possible serious moment? Story time!",
      "What's your worst cooking disaster ever?",
      "Which app takes up way too much screen time on your phone?"
    ],
    dare: [
      "Type your next message in chat without using the letter 'E'!",
      "Tell the worst dad joke you know cleanly in chat!",
      "React to the previous message with 3 weird emojis!",
      "Rate biryani on a 10-point dramatic food-critic scale right now!"
    ],
    thisOrThat: [
      "Give up Biryani for 6 months 🍗 vs Give up Tea/Coffee for 6 months ☕?",
      "Always arrive 20 mins early ⏰ vs Always fashionably late 😎?",
      "Read everyone's mind 🧠 vs Become invisible 👻?",
      "Have Brahmanandam narrate your life 🎭 vs Sunil be your hype man 🤩?"
    ]
  },
  flirty: {
    truth: [
      "What immediately makes you swipe right on someone's profile?",
      "Ideal first date vibe: quiet cafe corner, street food walk, or bowling?",
      "What's the sweetest text someone has ever sent you?",
      "Are you a good texter or a late-night voice-note person?",
      "What song best fits a late-night drive with someone special?"
    ],
    dare: [
      "Drop your best smooth compliment in chat right now ✨",
      "Pick a date spot in Hyderabad/Vizag for us in 1 message!",
      "Send the emoji that best matches your vibe tonight 😉",
      "Ask your opponent one bold 'get to know you' question!"
    ],
    thisOrThat: [
      "Candlelight rooftop dinner 🕯️ vs Roadside Punugulu & rain 🌧️?",
      "Sweet handwritten note 💌 vs Surprise midnight ice cream 🍨?",
      "Cute nerdy humor 🤓 vs Confident filmy charm 😎?",
      "Sunset walk at Tank Bund 🌆 vs Stargazing in Araku ✨?"
    ]
  }
};
