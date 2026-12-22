// =========================================================
// Telugu Connect - Safety & Moderation Service
// =========================================================

import { BAD_WORDS_LIST } from "../utils/constants.js";
import { db, doc, setDoc, deleteDoc, getDoc, getDocs, collection, query, where, addDoc, serverTimestamp } from "../config/firebase.js";

/**
 * Checks if the text contains inappropriate language using word boundaries.
 */
export function hasProfanity(text) {
  if (!text || typeof text !== 'string') return false;
  const lower = text.toLowerCase();
  return BAD_WORDS_LIST.some((word) => {
    const regex = new RegExp(`(^|\\s|[^a-zA-Z0-9])${word}($|\\s|[^a-zA-Z0-9])`, 'i');
    return regex.test(lower);
  });
}

/**
 * Replaces abusive words with asterisks while preserving surrounding punctuation.
 */
export function filterProfanity(text) {
  if (!text || typeof text !== 'string') return '';
  let sanitized = text;

  BAD_WORDS_LIST.forEach((word) => {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    sanitized = sanitized.replace(regex, '*'.repeat(word.length));
  });

  return sanitized;
}

/**
 * Adds a user to the block list.
 */
export async function blockUser(myUid, targetUid) {
  const blockId = `${myUid}_${targetUid}`;
  await setDoc(doc(db, "Blocks", blockId), {
    blocker: myUid,
    blocked: targetUid,
    timestamp: Date.now()
  });
}

/**
 * Removes a user from the block list.
 */
export async function unblockUser(myUid, targetUid) {
  const blockId = `${myUid}_${targetUid}`;
  await deleteDoc(doc(db, "Blocks", blockId));
}

/**
 * Fetches all UIDs blocked by the user.
 */
export async function fetchBlockedUids(myUid) {
  try {
    const q = query(collection(db, "Blocks"), where("blocker", "==", myUid));
    const snapshot = await getDocs(q);
    const blocked = [];
    snapshot.forEach((d) => blocked.push(d.data().blocked));
    return blocked;
  } catch (err) {
    console.error("Error fetching blocked list:", err);
    return [];
  }
}

/**
 * Submits a report against a user for inappropriate behavior.
 */
export async function reportUser(reporterId, reportedId, reason) {
  await addDoc(collection(db, "Reports"), {
    reporterId,
    reportedId,
    reason: (reason || "Inappropriate behavior").substring(0, 200),
    timestamp: serverTimestamp()
  });
}
