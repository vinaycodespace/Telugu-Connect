// =========================================================
// Telugu Connect - Profile, Image & Live Presence Service
// =========================================================

import { IMAGE_CONFIG, PRESENCE_CONFIG } from "../utils/constants.js";
import { getInitialsAvatar } from "../utils/helpers.js";
import { db, doc, setDoc, getDoc, deleteDoc, serverTimestamp } from "../config/firebase.js";

/**
 * Compresses an image file using an off-screen HTML5 canvas to stay well under Firestore limits.
 * @param {File} file
 * @param {number} maxWidth
 * @param {number} maxHeight
 * @param {number} quality
 * @returns {Promise<string>} Base64 data URL
 */
export function compressImageFile(
  file,
  maxWidth = IMAGE_CONFIG.MAX_WIDTH,
  maxHeight = IMAGE_CONFIG.MAX_HEIGHT,
  quality = IMAGE_CONFIG.QUALITY
) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      return reject(new Error("Please select a valid image file."));
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        let compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
        const maxEncodedLen = Math.round(maxByteLimitFor(quality) * 1.37);

        if (compressedDataUrl.length > maxEncodedLen) {
          compressedDataUrl = canvas.toDataURL('image/jpeg', 0.68);
        }
        if (compressedDataUrl.length > maxEncodedLen) {
          compressedDataUrl = canvas.toDataURL('image/jpeg', 0.56);
        }
        resolve(compressedDataUrl);
      };
      img.onerror = () => reject(new Error("Failed to process image."));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.readAsDataURL(file);
  });
}

function maxByteLimitFor() {
  return IMAGE_CONFIG.MAX_BYTE_SIZE;
}

/**
 * Saves initial profile setup document.
 */
export async function saveInitialProfile(uid, data) {
  const profilePicUrl = data.profilePicUrl || getInitialsAvatar(data.name);

  const payload = {
    uid,
    name: data.name.trim().substring(0, 60),
    username: data.username.trim().toLowerCase().replace(/\s+/g, '_').substring(0, 30),
    age: Number(data.age),
    gender: data.gender,
    preferredGender: data.preferredGender || 'auto',
    lookingFor: (data.lookingFor || "New Friends 🤝").substring(0, 40),
    city: data.city.trim().substring(0, 60),
    interests: Array.isArray(data.interests) ? data.interests.slice(0, 5) : [],
    bio: (data.bio || "Namaskaram! I'm using Telugu Connect.").trim().substring(0, 300),
    profilePicUrl,
    photos: data.profilePicUrl ? [data.profilePicUrl] : [],
    prompts: [],
    isVerified: !!data.isVerified,
    online: true,
    lastActive: serverTimestamp()
  };

  await setDoc(doc(db, "Users", uid), payload, { merge: true });
  return payload;
}

/**
 * Updates profile details cleanly with backward-compatible optional fields.
 */
export async function updateProfile(uid, updates) {
  const cleanUpdates = {};
  if (updates.name) cleanUpdates.name = updates.name.trim().substring(0, 60);
  if (updates.city) cleanUpdates.city = updates.city.trim().substring(0, 60);
  if (updates.lookingFor !== undefined) cleanUpdates.lookingFor = String(updates.lookingFor).substring(0, 40);
  if (updates.preferredGender !== undefined) cleanUpdates.preferredGender = String(updates.preferredGender).substring(0, 20);
  if (updates.chatTheme !== undefined) cleanUpdates.chatTheme = String(updates.chatTheme).substring(0, 120);
  if (updates.bio !== undefined) cleanUpdates.bio = updates.bio.trim().substring(0, 300);
  if (updates.interests) cleanUpdates.interests = updates.interests.slice(0, 5);
  if (Array.isArray(updates.photos)) {
    cleanUpdates.photos = updates.photos.filter(Boolean).slice(0, 4);
    if (cleanUpdates.photos.length > 0) {
      cleanUpdates.profilePicUrl = cleanUpdates.photos[0];
    }
  }
  if (updates.profilePicUrl && !cleanUpdates.profilePicUrl) {
    cleanUpdates.profilePicUrl = updates.profilePicUrl;
  }
  if (Array.isArray(updates.prompts)) {
    cleanUpdates.prompts = updates.prompts
      .filter((p) => p && p.question && p.answer && p.answer.trim())
      .slice(0, 2)
      .map((p) => ({
        question: String(p.question).trim().substring(0, 120),
        answer: String(p.answer).trim().substring(0, 220)
      }));
  }
  if (updates.voiceIntroUrl !== undefined) {
    cleanUpdates.voiceIntroUrl = updates.voiceIntroUrl || '';
    cleanUpdates.voiceIntroDuration = Number(updates.voiceIntroDuration) || 0;
  }
  if (updates.isVerified === true) {
    cleanUpdates.isVerified = true;
  }

  await setDoc(doc(db, "Users", uid), cleanUpdates, { merge: true });
  return cleanUpdates;
}

/**
 * Persists user's preferred chat theme token to Firestore.
 */
export async function saveChatThemePreference(uid, themeToken) {
  if (!uid) return;
  try {
    await setDoc(doc(db, "Users", uid), {
      chatTheme: String(themeToken || 'emerald').substring(0, 120)
    }, { merge: true });
  } catch (e) {
    // Non-fatal; localStorage still holds preference
  }
}

/**
 * Retrieves a user document.
 */
export async function getUserProfile(uid) {
  const snap = await getDoc(doc(db, "Users", uid));
  return snap.exists() ? snap.data() : null;
}

/**
 * Sets online status flag and server timestamp.
 */
export async function setOnlineStatus(uid, isOnline) {
  if (!uid) return;
  try {
    await setDoc(doc(db, "Users", uid), {
      online: !!isOnline,
      lastActive: serverTimestamp()
    }, { merge: true });
  } catch (e) {
    // Non-fatal
  }
}

/**
 * Deletes user profile document.
 */
export async function deleteUserProfileDoc(uid) {
  await deleteDoc(doc(db, "Users", uid));
}

// =========================================================
// Live Activity Heartbeat Controller
// =========================================================
let heartbeatInterval = null;
let lastInteractionAt = Date.now();
let currentOnlineState = false;
let activityListenersBound = false;
let activeUidGetter = null;

function markUserInteraction() {
  const now = Date.now();
  const wasAway = !currentOnlineState && !document.hidden;
  lastInteractionAt = now;

  if (wasAway && activeUidGetter) {
    const uid = activeUidGetter();
    if (uid) {
      currentOnlineState = true;
      setOnlineStatus(uid, true);
    }
  }
}

function handleVisibilityOrHide() {
  if (!activeUidGetter) return;
  const uid = activeUidGetter();
  if (!uid) return;

  if (document.hidden) {
    if (currentOnlineState) {
      currentOnlineState = false;
      setOnlineStatus(uid, false);
    }
  } else {
    lastInteractionAt = Date.now();
    currentOnlineState = true;
    setOnlineStatus(uid, true);
  }
}

function handlePageLeave() {
  if (!activeUidGetter) return;
  const uid = activeUidGetter();
  if (uid && currentOnlineState) {
    currentOnlineState = false;
    setOnlineStatus(uid, false);
  }
}

export function startPresenceHeartbeat(getUid) {
  activeUidGetter = getUid;
  lastInteractionAt = Date.now();

  const uid = getUid();
  if (uid && !document.hidden) {
    currentOnlineState = true;
    setOnlineStatus(uid, true);
  }

  if (!activityListenersBound) {
    activityListenersBound = true;
    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    let throttleTimer = null;
    const onActivity = () => {
      if (throttleTimer) return;
      throttleTimer = setTimeout(() => { throttleTimer = null; }, 5000);
      markUserInteraction();
    };
    events.forEach((evt) => window.addEventListener(evt, onActivity, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibilityOrHide);
    window.addEventListener('pagehide', handlePageLeave);
    window.addEventListener('beforeunload', handlePageLeave);
  }

  if (heartbeatInterval) clearInterval(heartbeatInterval);
  heartbeatInterval = setInterval(() => {
    if (!activeUidGetter) return;
    const currentUid = activeUidGetter();
    if (!currentUid) return;

    const isActivelyInteracting = !document.hidden && (Date.now() - lastInteractionAt) <= PRESENCE_CONFIG.IDLE_TIMEOUT_MS;
    if (isActivelyInteracting) {
      currentOnlineState = true;
      setOnlineStatus(currentUid, true);
    } else if (currentOnlineState) {
      currentOnlineState = false;
      setOnlineStatus(currentUid, false);
    }
  }, PRESENCE_CONFIG.HEARTBEAT_INTERVAL_MS);
}

export function stopPresenceHeartbeat() {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = null;
  }
  currentOnlineState = false;
  activeUidGetter = null;
}
