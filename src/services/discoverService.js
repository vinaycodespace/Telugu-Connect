// =========================================================
// Telugu Connect - Discovery, Filtering & Swiping Service
// =========================================================

import { db, collection, query, where, getDocs, doc, getDoc, setDoc, deleteDoc } from "../config/firebase.js";
import { playMatchSound, isUserLiveActive } from "../utils/helpers.js";

/**
 * Resolves effective gender filter given user preference.
 */
function resolveTargetGender(currentUser, filterGender) {
  const pref = filterGender || currentUser.preferredGender || 'auto';
  if (pref === 'Everyone') return null;
  if (pref === 'Male' || pref === 'Female') return pref;

  // 'auto' default behavior
  if (currentUser.gender === "Male") return "Female";
  if (currentUser.gender === "Female") return "Male";
  return null;
}

/**
 * Fetches discovery candidates applying gender, city, and age filters,
 * excluding swiped/blocked profiles, and ranks by shared interests + city match.
 */
export async function fetchDiscoveryProfiles(
  currentUser,
  blockedUids = [],
  swipedUids = [],
  filters = { gender: 'auto', city: 'All', minAge: 18, maxAge: 99 }
) {
  try {
    const targetGender = resolveTargetGender(currentUser, filters.gender);

    const q = targetGender
      ? query(collection(db, "Users"), where("gender", "==", targetGender))
      : query(collection(db, "Users"));

    const snap = await getDocs(q);
    const profiles = [];
    const blockedSet = new Set(blockedUids);
    const swipedSet = new Set(swipedUids);
    const myInterests = new Set(currentUser.interests || []);
    const myCityLower = (currentUser.city || '').trim().toLowerCase();
    const filterCityLower = (filters.city && filters.city !== 'All') ? filters.city.trim().toLowerCase() : null;
    const minAge = Number(filters.minAge) || 18;
    const maxAge = Number(filters.maxAge) || 99;

    snap.forEach((d) => {
      const data = d.data();
      const uid = d.id;
      if (uid === currentUser.uid || blockedSet.has(uid) || swipedSet.has(uid)) {
        return;
      }

      const age = Number(data.age) || 18;
      if (age < minAge || age > maxAge) return;

      const candCityLower = (data.city || '').trim().toLowerCase();
      if (filterCityLower && !candCityLower.includes(filterCityLower)) return;

      const sharedInterests = (data.interests || []).filter((tag) => myInterests.has(tag));
      const sameCityBonus = myCityLower && candCityLower === myCityLower ? 2 : 0;
      const onlineBonus = isUserLiveActive(data) ? 1 : 0;
      const matchScore = sharedInterests.length * 3 + sameCityBonus + onlineBonus;

      profiles.push({
        ...data,
        uid,
        _sharedInterests: sharedInterests,
        _matchScore: matchScore
      });
    });

    // Rank highest compatibility first
    profiles.sort((a, b) => b._matchScore - a._matchScore);
    return profiles;
  } catch (err) {
    console.error("Error fetching discover profiles:", err);
    return [];
  }
}

/**
 * Loads list of previously swiped target UIDs.
 */
export async function fetchSwipedUids(myUid) {
  try {
    const q = query(collection(db, "Likes"), where("from", "==", myUid));
    const snap = await getDocs(q);
    const swiped = [];
    snap.forEach((d) => swiped.push(d.data().to));
    return swiped;
  } catch (e) {
    return [];
  }
}

/**
 * Fetches incoming un-swiped likes count ("Admirers") to show on home badge.
 */
export async function fetchIncomingLikesCount(myUid, swipedUids = [], blockedUids = []) {
  try {
    const q = query(collection(db, "Likes"), where("to", "==", myUid));
    const snap = await getDocs(q);
    const swipedSet = new Set(swipedUids);
    const blockedSet = new Set(blockedUids);
    let count = 0;

    snap.forEach((d) => {
      const data = d.data();
      if ((data.type === 'like' || data.type === 'superlike') && !swipedSet.has(data.from) && !blockedSet.has(data.from)) {
        count++;
      }
    });
    return count;
  } catch (e) {
    return 0;
  }
}

/**
 * Records a swipe action (like, superlike, or pass).
 * If mutual like is found, creates a Match document and returns the matched user.
 */
export async function recordSwipe(myProfile, targetProfile, actionType) {
  const myUid = myProfile.uid;
  const targetUid = targetProfile.uid;
  const likeDocId = `${myUid}_${targetUid}`;

  await setDoc(doc(db, "Likes", likeDocId), {
    from: myUid,
    to: targetUid,
    type: actionType,
    timestamp: Date.now()
  });

  if (actionType === 'like' || actionType === 'superlike') {
    const reverseSnap = await getDoc(doc(db, "Likes", `${targetUid}_${myUid}`));
    if (reverseSnap.exists() && (reverseSnap.data().type === 'like' || reverseSnap.data().type === 'superlike')) {
      const matchId = myUid < targetUid ? `${myUid}_${targetUid}` : `${targetUid}_${myUid}`;
      await setDoc(doc(db, "Matches", matchId), {
        users: [myUid, targetUid],
        timestamp: Date.now()
      });

      playMatchSound();
      return { isMatch: true, matchedProfile: targetProfile };
    }
  }

  return { isMatch: false, matchedProfile: null };
}

/**
 * Rewinds/deletes the user's previous swipe decision so they can view the card again.
 */
export async function undoSwipe(myUid, targetUid) {
  const likeDocId = `${myUid}_${targetUid}`;
  await deleteDoc(doc(db, "Likes", likeDocId));
}
