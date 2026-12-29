// =========================================================
// Telugu Connect - Realtime Chat & Messaging Service
// =========================================================

import {
  db,
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc,
  serverTimestamp
} from "../config/firebase.js";
import { filterProfanity, hasProfanity } from "./safetyService.js";
import { parseGameInviteMarker } from "./gameService.js";
import { playMessageSentSound, playMessageReceivedSound } from "../utils/helpers.js";
import { CHAT_CONFIG } from "../utils/constants.js";

// Active listener registry for leak-free unsubscribe
const activeSubscriptions = new Map();

export function unsubscribeAllChatListeners() {
  activeSubscriptions.forEach((unsub) => {
    if (typeof unsub === 'function') unsub();
  });
  activeSubscriptions.clear();
}

export function registerSubscription(key, unsub) {
  if (activeSubscriptions.has(key)) {
    const prev = activeSubscriptions.get(key);
    if (typeof prev === 'function') prev();
  }
  activeSubscriptions.set(key, unsub);
}

/**
 * Computes deterministic chatId between two users.
 */
export function getChatId(uid1, uid2) {
  return uid1 < uid2 ? `${uid1}_${uid2}` : `${uid2}_${uid1}`;
}

function withTimeout(promise, ms = 8000, errorMessage = "Request timed out") {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(errorMessage)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

/**
 * Sends a message (text, image, or voice note) with optional quoted reply.
 */
export async function sendMessage(
  chatId,
  senderId,
  { text = "", type = "text", mediaUrl = null, mediaDuration = 0, replyTo = null }
) {
  if (!chatId || !senderId) throw new Error("Missing chatId or senderId");

  const now = Date.now();
  const sanitizedText = text ? filterProfanity(text) : "";

  const cleanReply = replyTo
    ? {
        id: String(replyTo.id || ''),
        senderId: String(replyTo.senderId || ''),
        senderName: String(replyTo.senderName || 'User').substring(0, 60),
        text: String(replyTo.text || '').substring(0, 120),
        type: String(replyTo.type || 'text')
      }
    : null;

  const payload = {
    senderId,
    type,
    text: sanitizedText,
    mediaUrl,
    mediaDuration,
    replyTo: cleanReply,
    timestamp: serverTimestamp(),
    rawTimestamp: now,
    status: 'sent',
    edited: false,
    reactions: {}
  };

  await addDoc(collection(db, "Chats", chatId, "Messages"), payload);
  playMessageSentSound();

  const parsedInvite = parseGameInviteMarker(sanitizedText);
  let preview = parsedInvite ? `🎮 ${parsedInvite.label} Invite` : sanitizedText;
  if (type === 'image') preview = "📷 Photo";
  else if (type === 'audio') preview = `🎙️ Voice note (${mediaDuration || 1}s)`;

  await setDoc(
    doc(db, "Chats", chatId),
    {
      [`typing_${senderId}`]: false,
      lastMessage: (preview || '').substring(0, 180),
      lastMessageType: type,
      lastMessageTime: now,
      lastSenderId: senderId
    },
    { merge: true }
  );

  return { sanitizedText, hadBadWords: hasProfanity(text) };
}

/**
 * Edits a previously sent text message if within the 2-minute window.
 */
export async function editMessage(chatId, messageId, newText, rawTimestamp) {
  const elapsed = Date.now() - (rawTimestamp || 0);
  if (elapsed > CHAT_CONFIG.MESSAGE_EDIT_LIMIT_MS) {
    throw new Error("Messages can only be edited within 2 minutes of sending.");
  }

  const cleanText = filterProfanity(newText.trim());
  await updateDoc(doc(db, "Chats", chatId, "Messages", messageId), {
    text: cleanText,
    edited: true
  });

  return { cleanText, hadBadWords: hasProfanity(newText) };
}

/**
 * Unsend / deletes a message sent by the user.
 */
export async function deleteMessage(chatId, messageId) {
  await deleteDoc(doc(db, "Chats", chatId, "Messages", messageId));
}

/**
 * Toggles an emoji reaction on a message.
 */
export async function toggleEmojiReaction(chatId, messageId, myUid, emoji) {
  const msgRef = doc(db, "Chats", chatId, "Messages", messageId);
  const snap = await getDoc(msgRef);
  if (!snap.exists()) return;

  const currentReactions = snap.data().reactions || {};
  const updatedReactions = { ...currentReactions };

  if (updatedReactions[myUid] === emoji) {
    delete updatedReactions[myUid];
  } else {
    updatedReactions[myUid] = emoji;
  }

  await updateDoc(msgRef, { reactions: updatedReactions });
}

/**
 * Subscribes to live messages in a chat.
 */
export function listenToMessages(chatId, currentUserId, onMessagesUpdate, onIncomingMessage) {
  const q = query(
    collection(db, "Chats", chatId, "Messages"),
    orderBy("timestamp", "asc")
  );

  let initialLoad = true;

  const unsub = onSnapshot(q, (snapshot) => {
    const messages = [];
    let latestIncoming = null;

    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      const isMe = data.senderId === currentUserId;

      if (!isMe && data.status !== 'read') {
        updateDoc(docSnap.ref, { status: 'read' }).catch(() => {});
        if (!initialLoad) latestIncoming = data;
      }

      messages.push({
        id: docSnap.id,
        ...data
      });
    });

    if (latestIncoming) {
      playMessageReceivedSound();
      if (onIncomingMessage) onIncomingMessage(latestIncoming);
    }

    initialLoad = false;
    onMessagesUpdate(messages);
  });

  registerSubscription(`messages_${chatId}`, unsub);
  return unsub;
}

/**
 * Listens to online & lastActive status of a target user.
 */
export function listenToUserStatus(targetUid, onStatusChange) {
  const unsub = onSnapshot(doc(db, "Users", targetUid), (docSnap) => {
    if (docSnap.exists()) {
      const data = docSnap.data();
      onStatusChange({
        online: !!data.online,
        lastActive: data.lastActive || null,
        isVerified: !!data.isVerified
      });
    }
  });

  registerSubscription(`status_${targetUid}`, unsub);
  return unsub;
}

/**
 * Listens to typing indicator of target user in a specific chat.
 */
export function listenToTypingStatus(chatId, targetUid, onTypingChange) {
  const unsub = onSnapshot(doc(db, "Chats", chatId), (docSnap) => {
    if (docSnap.exists()) {
      const isTyping = !!docSnap.data()[`typing_${targetUid}`];
      onTypingChange(isTyping);
    } else {
      onTypingChange(false);
    }
  });

  registerSubscription(`typing_${chatId}`, unsub);
  return unsub;
}

/**
 * Updates current user's typing indicator with auto-reset.
 */
let typingDebounceTimer = null;
export async function sendTypingSignal(chatId, myUid) {
  if (!chatId || !myUid) return;
  await setDoc(doc(db, "Chats", chatId), { [`typing_${myUid}`]: true }, { merge: true }).catch(() => {});

  clearTimeout(typingDebounceTimer);
  typingDebounceTimer = setTimeout(async () => {
    await setDoc(doc(db, "Chats", chatId), { [`typing_${myUid}`]: false }, { merge: true }).catch(() => {});
  }, 1800);
}

/**
 * Fetches all matches for the current user along with last message metadata,
 * guarded with a timeout and per-match settling so the Chats tab never hangs indefinitely.
 */
export async function fetchUserMatches(myUid, blockedUids = []) {
  if (!myUid) throw new Error("Not signed in");

  const q = query(collection(db, "Matches"), where("users", "array-contains", myUid));
  const snap = await withTimeout(getDocs(q), 8500, "Connection timed out while loading matches");
  const blockedSet = new Set(blockedUids);

  if (snap.empty) return [];

  const matchPromises = snap.docs.map(async (matchDoc) => {
    try {
      const matchData = matchDoc.data();
      const targetUid = Array.isArray(matchData.users)
        ? matchData.users.find((id) => id !== myUid)
        : null;

      if (!targetUid || blockedSet.has(targetUid)) return null;

      const chatId = getChatId(myUid, targetUid);
      const [targetSnap, chatMetaSnap] = await withTimeout(
        Promise.all([
          getDoc(doc(db, "Users", targetUid)).catch(() => null),
          getDoc(doc(db, "Chats", chatId)).catch(() => null)
        ]),
        6000,
        "Match detail timed out"
      );

      if (!targetSnap || !targetSnap.exists()) return null;

      const chatMeta = chatMetaSnap && chatMetaSnap.exists() ? chatMetaSnap.data() : {};

      return {
        matchId: matchDoc.id,
        targetProfile: { ...targetSnap.data(), uid: targetUid },
        chatId,
        lastMessage: chatMeta.lastMessage || null,
        lastMessageTime: chatMeta.lastMessageTime || matchData.timestamp || 0,
        lastSenderId: chatMeta.lastSenderId || null
      };
    } catch (innerErr) {
      console.warn("Skipping match due to fetch error:", innerErr);
      return null;
    }
  });

  const settled = await Promise.allSettled(matchPromises);
  const resolved = settled
    .filter((r) => r.status === 'fulfilled' && r.value)
    .map((r) => r.value);

  resolved.sort((a, b) => (b.lastMessageTime || 0) - (a.lastMessageTime || 0));
  return resolved;
}

/**
 * Listens to unread count for a given chat.
 */
export function listenToUnreadCount(chatId, myUid, targetUid, onCountChange) {
  const q = query(
    collection(db, "Chats", chatId, "Messages"),
    where("senderId", "==", targetUid),
    where("status", "==", "sent")
  );

  const unsub = onSnapshot(q, (snapshot) => {
    onCountChange(snapshot.size);
  }, () => {
    onCountChange(0);
  });

  registerSubscription(`unread_${chatId}`, unsub);
  return unsub;
}
