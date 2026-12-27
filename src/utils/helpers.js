// =========================================================
// Telugu Connect - Helper Utilities
// =========================================================

import { PRESENCE_CONFIG, TELUGU_ICEBREAKERS, SHARED_INTEREST_ICEBREAKERS } from "./constants.js";

// Audio Context Singleton for synthesized UI chimes
let audioCtx = null;
function getAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

// 1. Synthesized Audio Chimes (Web Audio API)
export function playMessageSentSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08); // A5
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch (e) {}
}

export function playMessageReceivedSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(659.25, now); // E5
    osc2.frequency.setValueAtTime(987.77, now + 0.08); // B5
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.1);
    osc2.start(now + 0.08);
    osc2.stop(now + 0.28);
  } catch (e) {}
}

export function playMatchSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startTime = ctx.currentTime + idx * 0.09;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);
      gain.gain.setValueAtTime(0.16, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.2);
    });
  } catch (e) {}
}

// 2. Mobile Haptic Feedback
export function triggerHaptic(pattern = [15]) {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try {
      navigator.vibrate(pattern);
    } catch (e) {}
  }
}

// 3. Fallback SVG Avatar Generator (properly URI-encoded for CSS & img tags)
export function getInitialsAvatar(name = 'User') {
  const cleanName = (name || 'TC').trim();
  const initial = cleanName.charAt(0).toUpperCase().replace(/[<>&"']/g, 'T');
  const colors = [
    ['#ec4899', '#f43f5e'],
    ['#8b5cf6', '#6366f1'],
    ['#06b6d4', '#3b82f6'],
    ['#10b981', '#059669'],
    ['#f59e0b', '#d97706']
  ];
  const charCode = cleanName.charCodeAt(0) || 0;
  const [col1, col2] = colors[charCode % colors.length];

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${col1}"/><stop offset="100%" stop-color="${col2}"/></linearGradient></defs><rect width="128" height="128" fill="url(#g)" rx="64"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" fill="#ffffff" font-family="sans-serif" font-size="52" font-weight="bold">${initial}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// 4. Safe URL & HTML Escaping
export function sanitizeImageUrl(url, fallbackName = 'TC') {
  if (!url || typeof url !== 'string') {
    return getInitialsAvatar(fallbackName);
  }
  const trimmed = url.trim();
  const isSafeScheme =
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/');

  if (!isSafeScheme) {
    return getInitialsAvatar(fallbackName);
  }
  // Strip characters that could break CSS url(...) or attribute quotes
  return trimmed.replace(/['"()\\\n\r]/g, '');
}

export function escapeHtml(text = '') {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return String(text).replace(/[&<>"']/g, (m) => map[m]);
}

// 5. Date & Time Formatters
function toDateObj(timestamp) {
  if (!timestamp) return null;
  if (typeof timestamp.toDate === 'function') return timestamp.toDate();
  const d = new Date(timestamp);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatMessageTime(timestamp) {
  const date = toDateObj(timestamp);
  if (!date) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDateDivider(timestamp) {
  const date = toDateObj(timestamp);
  if (!date) return '';
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return 'Today';

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';

  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatChatListTime(timestamp) {
  const date = toDateObj(timestamp);
  if (!date) return '';
  const now = new Date();

  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return 'Yesterday';
  }

  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatLastSeen(timestamp) {
  const date = toDateObj(timestamp);
  if (!date) return 'Offline';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);

  if (mins < 1) return 'Last seen just now';
  if (mins < 60) return `Last seen ${mins}m ago`;

  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return `Last seen today at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  return `Last seen ${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
}

/**
 * Checks whether a user is genuinely active right now on the website.
 * Requires online === true AND a fresh lastActive heartbeat within ONLINE_STALE_WINDOW_MS.
 */
export function isUserLiveActive(userData) {
  if (!userData || userData.online !== true) return false;
  const lastDate = toDateObj(userData.lastActive);
  if (!lastDate) return false;
  return (Date.now() - lastDate.getTime()) <= PRESENCE_CONFIG.ONLINE_STALE_WINDOW_MS;
}

/**
 * Returns granular activity indicator:
 * - 'active': live on website right now (green dot: "Active now")
 * - 'today': active earlier today (soft badge: "Active today")
 * - 'offline': inactive longer than today
 */
export function getActivityStatus(userData) {
  if (!userData) return { state: 'offline', label: 'Offline' };
  if (isUserLiveActive(userData)) {
    return { state: 'active', label: 'Active now' };
  }
  const lastDate = toDateObj(userData.lastActive);
  if (lastDate) {
    const diffMs = Date.now() - lastDate.getTime();
    if (diffMs <= 24 * 60 * 60 * 1000) {
      return { state: 'today', label: 'Active today' };
    }
    return { state: 'offline', label: formatLastSeen(userData.lastActive) };
  }
  return { state: 'offline', label: 'Offline' };
}

/**
 * Computes profile completion percentage and actionable next step hint.
 */
export function calculateProfileCompletion(userData) {
  if (!userData) return { percent: 0, hint: "Complete your profile to start matching!" };

  let score = 0;
  const missing = [];

  const photos = Array.isArray(userData.photos) && userData.photos.length > 0
    ? userData.photos
    : (userData.profilePicUrl && !userData.profilePicUrl.startsWith('data:image/svg+xml') ? [userData.profilePicUrl] : []);

  if (photos.length >= 1) {
    score += 20;
  } else {
    missing.push("a profile photo");
  }

  if (photos.length >= 3) {
    score += 15;
  } else if (photos.length >= 1) {
    score += 5;
    missing.push(`${3 - photos.length} more photo${3 - photos.length > 1 ? 's' : ''}`);
  }

  if ((userData.bio || '').trim().length >= 15 && !userData.bio.startsWith("Namaskaram! I'm using")) {
    score += 15;
  } else {
    missing.push("a custom bio");
  }

  if (Array.isArray(userData.interests) && userData.interests.length >= 2) {
    score += 15;
  } else {
    missing.push("at least 2 interests");
  }

  if (Array.isArray(userData.prompts) && userData.prompts.some((p) => p && p.answer && p.answer.trim())) {
    score += 15;
  } else {
    missing.push("a Telugu prompt");
  }

  if (userData.voiceIntroUrl) {
    score += 20;
  } else {
    missing.push("a 15s voice intro");
  }

  const percent = Math.min(100, score);
  const hint = percent === 100
    ? "Your profile is 100% complete — looking great! ✨"
    : `Profile ${percent}% complete — add ${missing.slice(0, 2).join(" or ")} to get more matches!`;

  return { percent, hint, missing };
}

/**
 * Generates 3 smart conversation starters tailored to shared interests, prompts, and city.
 */
export function getSmartIcebreakers(currentUser, targetUser) {
  const suggestions = [];
  const myInterests = new Set(currentUser?.interests || []);
  const targetInterests = targetUser?.interests || [];
  const shared = targetInterests.filter((tag) => myInterests.has(tag));

  shared.forEach((tag) => {
    if (SHARED_INTEREST_ICEBREAKERS[tag] && suggestions.length < 2) {
      suggestions.push(SHARED_INTEREST_ICEBREAKERS[tag]);
    }
  });

  if (Array.isArray(targetUser?.prompts)) {
    const firstPrompt = targetUser.prompts.find((p) => p && p.question && p.answer);
    if (firstPrompt && suggestions.length < 3) {
      suggestions.push(`Loved your answer to "${firstPrompt.question}" — tell me more! 😄`);
    }
  }

  if (targetUser?.city && suggestions.length < 3) {
    suggestions.push(`Hey ${targetUser.name}! Best hangout spot in ${targetUser.city}? 📍`);
  }

  for (const fallback of TELUGU_ICEBREAKERS) {
    if (suggestions.length >= 3) break;
    if (!suggestions.includes(fallback)) suggestions.push(fallback);
  }

  return suggestions.slice(0, 3);
}

/**
 * Shows a PWA / Web Notification when enabled and supported.
 */
export async function showWebNotification(title, body) {
  try {
    if (localStorage.getItem('tc_push_enabled') !== 'true') return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    if (!document.hidden) return; // Only notify when user is away / backgrounded

    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          tag: 'telugu-connect-alert',
          renotify: true
        });
        return;
      }
    }
    new Notification(title, { body });
  } catch (e) {}
}

// 6. Clipboard Helper
export async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {}
  return false;
}

// 7. Toast Notification Manager
let toastTimer = null;
export function showToast(msg, type = 'success') {
  const toast = document.getElementById('toast-msg');
  if (!toast) return;

  if (toastTimer) clearTimeout(toastTimer);

  toast.textContent = msg;
  toast.className = `toast-animate fixed left-1/2 -translate-x-1/2 z-[999] px-5 py-2.5 rounded-full text-white text-sm font-semibold shadow-2xl text-center min-w-[220px] max-w-[90vw] transition-all flex items-center justify-center gap-2 ${
    type === 'error'
      ? 'bg-red-500'
      : type === 'warning'
      ? 'bg-amber-600'
      : 'bg-gray-900 dark:bg-gray-800 border border-gray-700'
  }`;
  toast.style.display = 'flex';

  toastTimer = setTimeout(() => {
    toast.style.display = 'none';
  }, 3200);
}
