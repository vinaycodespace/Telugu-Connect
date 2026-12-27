// =========================================================
// Telugu Connect - Daily Icebreaker Polls Service
// =========================================================

import { db, collection, doc, getDocs, setDoc } from "../config/firebase.js";
import { DAILY_POLLS } from "../utils/constants.js";

function getTodayDateKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodaysPoll() {
  const dateKey = getTodayDateKey();
  const dayNum = Math.floor(Date.now() / 86400000);
  const poll = DAILY_POLLS[dayNum % DAILY_POLLS.length];
  return { ...poll, dateKey };
}

export async function fetchPollState(dateKey, uid) {
  const localKey = `tc_poll_${dateKey}_${uid || 'guest'}`;
  const localVote = localStorage.getItem(localKey);

  try {
    const snapPromise = getDocs(collection(db, "Polls", dateKey, "Votes"));
    const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 4500));
    const snap = await Promise.race([snapPromise, timeoutPromise]);

    let votesA = 0;
    let votesB = 0;
    let userVote = localVote || null;

    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (data.option === 'A') votesA++;
      else if (data.option === 'B') votesB++;
      if (uid && docSnap.id === uid) {
        userVote = data.option;
      }
    });

    if (userVote) localStorage.setItem(localKey, userVote);

    return {
      votesA,
      votesB,
      total: votesA + votesB,
      userVote
    };
  } catch (err) {
    // Graceful local fallback if rules aren't deployed or offline
    const votesA = localVote === 'A' ? 1 : 0;
    const votesB = localVote === 'B' ? 1 : 0;
    return {
      votesA,
      votesB,
      total: votesA + votesB,
      userVote: localVote || null
    };
  }
}

export async function castPollVote(dateKey, uid, option) {
  const localKey = `tc_poll_${dateKey}_${uid || 'guest'}`;
  localStorage.setItem(localKey, option);

  if (uid) {
    try {
      await setDoc(doc(db, "Polls", dateKey, "Votes", uid), {
        option,
        timestamp: Date.now()
      });
    } catch (e) {
      // Non-fatal fallback kept locally
    }
  }

  return fetchPollState(dateKey, uid);
}
