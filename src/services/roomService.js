// =========================================================
// Telugu Connect - Community Hangout Rooms Service
// =========================================================

import {
  db,
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from "../config/firebase.js";
import { registerSubscription } from "./chatService.js";
import { filterProfanity, hasProfanity } from "./safetyService.js";
import { playMessageSentSound } from "../utils/helpers.js";

export function listenToRoomMessages(roomId, onMessagesUpdate, onError) {
  const q = query(
    collection(db, "Rooms", roomId, "Messages"),
    orderBy("timestamp", "asc"),
    limit(60)
  );

  const unsub = onSnapshot(
    q,
    (snapshot) => {
      const messages = [];
      snapshot.forEach((docSnap) => {
        messages.push({ id: docSnap.id, ...docSnap.data() });
      });
      onMessagesUpdate(messages);
    },
    (err) => {
      console.error("Room listener error:", err);
      if (onError) onError(err);
    }
  );

  registerSubscription(`room_${roomId}`, unsub);
  return unsub;
}

export async function sendRoomMessage(roomId, currentUser, text) {
  if (!roomId || !currentUser?.uid) throw new Error("Missing room or user");
  const cleanText = filterProfanity(text.trim());
  if (!cleanText) return { hadBadWords: false };

  await addDoc(collection(db, "Rooms", roomId, "Messages"), {
    senderId: currentUser.uid,
    senderName: (currentUser.name || "Telugu Member").substring(0, 60),
    senderPic: currentUser.profilePicUrl || "",
    isVerified: !!currentUser.isVerified,
    text: cleanText.substring(0, 1000),
    timestamp: serverTimestamp(),
    rawTimestamp: Date.now()
  });

  playMessageSentSound();
  return { hadBadWords: hasProfanity(text) };
}

export async function deleteRoomMessage(roomId, msgId) {
  await deleteDoc(doc(db, "Rooms", roomId, "Messages", msgId));
}
