// =========================================================
// Telugu Connect - Profile & Image Service
// =========================================================

import { IMAGE_CONFIG } from "../utils/constants.js";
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

        if (compressedDataUrl.length > IMAGE_CONFIG.MAX_BYTE_SIZE * 1.37) {
          compressedDataUrl = canvas.toDataURL('image/jpeg', 0.48);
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
    online: true,
    lastActive: serverTimestamp()
  };

  await setDoc(doc(db, "Users", uid), payload, { merge: true });
  return payload;
}

/**
 * Updates profile details.
 */
export async function updateProfile(uid, updates) {
  const cleanUpdates = {};
  if (updates.name) cleanUpdates.name = updates.name.trim().substring(0, 60);
  if (updates.city) cleanUpdates.city = updates.city.trim().substring(0, 60);
  if (updates.lookingFor !== undefined) cleanUpdates.lookingFor = String(updates.lookingFor).substring(0, 40);
  if (updates.preferredGender !== undefined) cleanUpdates.preferredGender = String(updates.preferredGender).substring(0, 20);
  if (updates.bio !== undefined) cleanUpdates.bio = updates.bio.trim().substring(0, 300);
  if (updates.interests) cleanUpdates.interests = updates.interests.slice(0, 5);
  if (updates.profilePicUrl) cleanUpdates.profilePicUrl = updates.profilePicUrl;

  await setDoc(doc(db, "Users", uid), cleanUpdates, { merge: true });
  return cleanUpdates;
}

/**
 * Retrieves a user document.
 */
export async function getUserProfile(uid) {
  const snap = await getDoc(doc(db, "Users", uid));
  return snap.exists() ? snap.data() : null;
}

/**
 * Sets online status flag.
 */
export async function setOnlineStatus(uid, isOnline) {
  try {
    await setDoc(doc(db, "Users", uid), {
      online: isOnline,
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
