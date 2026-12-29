// =========================================================
// Telugu Connect - Realtime Multiplayer & Queue Service
// =========================================================

import {
  db,
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  onSnapshot,
  runTransaction
} from "../config/firebase.js";
import { GAMES_BY_ID } from "../utils/gameCatalog.js";

const QUEUE_STALE_MS = 95 * 1000;

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function makePlayerStub(user) {
  return {
    uid: user.uid,
    name: (user.name || "Player").substring(0, 40),
    profilePicUrl: user.profilePicUrl || "",
    isVerified: !!user.isVerified,
    isBot: !!user.isBot
  };
}

export function createBotStub() {
  const botNames = ["TeluguBot", "ChaiBuddy", "HydKnight", "VizagStar"];
  const pick = botNames[Math.floor(Math.random() * botNames.length)];
  return {
    uid: `bot_${Date.now()}`,
    name: `${pick} 🤖`,
    profilePicUrl: "",
    isVerified: true,
    isBot: true
  };
}

export function formatGameInviteMarker(gameId, gameType, hostName) {
  const meta = GAMES_BY_ID[gameType] || { emoji: "🎮", name: "Game" };
  return `[[TC_GAME|${gameId}|${gameType}|${meta.emoji} ${meta.name}|${hostName || "Friend"}]]`;
}

export function parseGameInviteMarker(text) {
  if (!text || typeof text !== "string") return null;
  const match = text.trim().match(/^\[\[TC_GAME\|([^|\]]+)\|([^|\]]+)\|([^|\]]+)\|([^\]]*)\]\]$/);
  if (!match) return null;
  return {
    gameId: match[1],
    gameType: match[2],
    label: match[3],
    hostName: match[4]
  };
}

/**
 * Creates a brand new Firestore game session document.
 */
export async function createGameSession({
  gameType,
  mode = "friend", // 'friend' | 'random' | 'room' | 'bot'
  hostUser,
  invitedUid = null,
  invitedName = null,
  initialState,
  includeBot = false
}) {
  const meta = GAMES_BY_ID[gameType];
  if (!meta) throw new Error("Unsupported game type");

  const gameRef = doc(collection(db, "Games"));
  const players = [makePlayerStub(hostUser)];
  if (includeBot) {
    players.push(createBotStub());
  }

  const playerUids = players.map((p) => p.uid);
  const now = Date.now();

  const payload = {
    gameId: gameRef.id,
    roomCode: generateRoomCode(),
    gameType,
    mode,
    hostUid: hostUser.uid,
    invitedUid: invitedUid || null,
    invitedName: invitedName || null,
    minPlayers: meta.minPlayers,
    maxPlayers: meta.maxPlayers,
    players,
    playerUids,
    status: players.length >= meta.minPlayers ? "active" : "waiting",
    winnerUid: null,
    state: initialState,
    createdAt: now,
    updatedAt: now
  };

  await setDoc(gameRef, payload);
  return payload;
}

/**
 * Joins an existing game session safely inside a transaction.
 */
export async function joinGameSession(gameId, user, rebuildStateFn = null) {
  if (!gameId || !user?.uid) throw new Error("Missing game or user");
  const gameRef = doc(db, "Games", gameId);

  return await runTransaction(db, async (tx) => {
    const snap = await tx.get(gameRef);
    if (!snap.exists()) throw new Error("Game room not found or expired.");

    const data = snap.data();
    const existingUids = Array.isArray(data.playerUids) ? data.playerUids : [];
    if (existingUids.includes(user.uid)) {
      return { id: snap.id, ...data };
    }

    if (data.status === "finished") {
      throw new Error("This game has already finished.");
    }
    const maxP = Number(data.maxPlayers) || 2;
    if (existingUids.length >= maxP) {
      throw new Error("This game room is already full!");
    }

    const updatedPlayers = [...(data.players || []), makePlayerStub(user)];
    const updatedUids = [...existingUids, user.uid];
    const minP = Number(data.minPlayers) || 2;
    const nextStatus = updatedUids.length >= minP ? "active" : "waiting";

    const nextState = rebuildStateFn
      ? rebuildStateFn(data.state, updatedPlayers, data.gameType)
      : data.state;

    const patch = {
      players: updatedPlayers,
      playerUids: updatedUids,
      status: nextStatus,
      state: nextState,
      updatedAt: Date.now()
    };

    tx.update(gameRef, patch);
    return { ...data, ...patch };
  });
}

/**
 * Finds a game by 6-char room code and joins it.
 */
export async function joinGameByCode(roomCode, user, rebuildStateFn = null) {
  const cleanCode = (roomCode || "").trim().toUpperCase();
  if (cleanCode.length < 4) throw new Error("Enter a valid 6-character code.");

  const q = query(collection(db, "Games"), where("roomCode", "==", cleanCode));
  const snap = await getDocs(q);
  if (snap.empty) throw new Error(`No active game found with code ${cleanCode}.`);

  let targetGame = null;
  snap.forEach((d) => {
    const data = d.data();
    if (!targetGame || data.createdAt > targetGame.createdAt) {
      targetGame = { id: d.id, ...data };
    }
  });

  if (!targetGame) throw new Error("Game room not found.");
  return await joinGameSession(targetGame.gameId || targetGame.id, user, rebuildStateFn);
}

/**
 * Pairs two live users for a Random Match or places current user in GameQueue.
 */
export async function findOrEnqueueRandomMatch({
  gameType,
  currentUser,
  blockedUids = [],
  buildInitialState
}) {
  if (!currentUser?.uid) throw new Error("Login required to play online.");
  const meta = GAMES_BY_ID[gameType];
  if (!meta) throw new Error("Unknown game.");

  const blockedSet = new Set(blockedUids || []);
  const q = query(collection(db, "GameQueue"), where("gameType", "==", gameType));
  const snap = await getDocs(q);

  const now = Date.now();
  const candidates = [];
  snap.forEach((docSnap) => {
    const d = docSnap.data();
    if (
      d.status === "waiting" &&
      d.uid !== currentUser.uid &&
      !blockedSet.has(d.uid) &&
      (now - (d.createdAt || 0)) <= QUEUE_STALE_MS
    ) {
      candidates.push({ id: docSnap.id, ...d });
    }
  });

  // Try atomically pairing with the oldest live waiting player
  candidates.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

  for (const cand of candidates) {
    const ticketRef = doc(db, "GameQueue", cand.id);
    const newGameRef = doc(collection(db, "Games"));

    try {
      const pairedGame = await runTransaction(db, async (tx) => {
        const freshTicket = await tx.get(ticketRef);
        if (!freshTicket.exists()) return null;
        const td = freshTicket.data();
        if (td.status !== "waiting" || td.uid === currentUser.uid) return null;

        const hostStub = {
          uid: td.uid,
          name: td.name || "Player",
          profilePicUrl: td.profilePicUrl || "",
          isVerified: !!td.isVerified,
          isBot: false
        };
        const guestStub = makePlayerStub(currentUser);
        const players = [hostStub, guestStub];
        const initState = buildInitialState(gameType, players);

        const gamePayload = {
          gameId: newGameRef.id,
          roomCode: generateRoomCode(),
          gameType,
          mode: "random",
          hostUid: hostStub.uid,
          invitedUid: currentUser.uid,
          invitedName: currentUser.name || "Player",
          minPlayers: meta.minPlayers,
          maxPlayers: meta.maxPlayers,
          players,
          playerUids: [hostStub.uid, guestStub.uid],
          status: "active",
          winnerUid: null,
          state: initState,
          createdAt: now,
          updatedAt: now
        };

        tx.set(newGameRef, gamePayload);
        tx.update(ticketRef, {
          status: "matched",
          gameId: newGameRef.id,
          matchedBy: currentUser.uid,
          updatedAt: now
        });

        return gamePayload;
      });

      if (pairedGame) {
        return { matched: true, game: pairedGame, ticketId: null };
      }
    } catch (e) {
      // Another player grabbed this ticket; try next candidate
    }
  }

  // Nobody waiting right now: enqueue self
  const myTicketId = `${gameType}_${currentUser.uid}`;
  const myTicketRef = doc(db, "GameQueue", myTicketId);
  await setDoc(myTicketRef, {
    uid: currentUser.uid,
    name: (currentUser.name || "Player").substring(0, 40),
    profilePicUrl: currentUser.profilePicUrl || "",
    isVerified: !!currentUser.isVerified,
    gameType,
    status: "waiting",
    gameId: null,
    createdAt: now,
    updatedAt: now
  });

  return { matched: false, ticketId: myTicketId, game: null };
}

export function listenToQueueTicket(ticketId, onMatched, onError) {
  const ref = doc(db, "GameQueue", ticketId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      if (d.status === "matched" && d.gameId) {
        onMatched(d.gameId);
      }
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function cancelQueueTicket(ticketId) {
  if (!ticketId) return;
  try {
    await deleteDoc(doc(db, "GameQueue", ticketId));
  } catch (e) {}
}

export async function fetchGameSession(gameId) {
  const snap = await getDoc(doc(db, "Games", gameId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

export function listenToGameSession(gameId, onUpdate, onError) {
  const ref = doc(db, "Games", gameId);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onUpdate({ id: snap.id, ...snap.data() });
      }
    },
    (err) => {
      console.error("Game listener error:", err);
      if (onError) onError(err);
    }
  );
}

export async function commitGameState(gameId, { state, status, winnerUid, players, playerUids }) {
  const patch = {
    state,
    updatedAt: Date.now()
  };
  if (status !== undefined) patch.status = status;
  if (winnerUid !== undefined) patch.winnerUid = winnerUid;
  if (players !== undefined) patch.players = players;
  if (playerUids !== undefined) patch.playerUids = playerUids;

  await updateDoc(doc(db, "Games", gameId), patch);
}

/**
 * Performs granular dot-path Firestore updates inside a transaction for simultaneous rounds.
 */
export async function updateQuizAnswerTx(gameId, roundKey, uid, answerObj, { onAllAnswered } = {}) {
  const gameRef = doc(db, "Games", gameId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(gameRef);
    if (!snap.exists()) return;
    const data = snap.data();
    const st = data.state || {};
    const answers = { ...(st.answers || {}) };
    const roundAns = { ...(answers[roundKey] || {}) };
    if (roundAns[uid] !== undefined) return;
    roundAns[uid] = answerObj;
    answers[roundKey] = roundAns;

    let nextState = { ...st, answers };
    let nextStatus = data.status;
    let nextWinnerUid = data.winnerUid || null;

    if (onAllAnswered) {
      const res = onAllAnswered(nextState, data.players || []);
      if (res) {
        nextState = res.state;
        if (res.status) nextStatus = res.status;
        if (res.winnerUid !== undefined) nextWinnerUid = res.winnerUid;
      }
    }

    tx.update(gameRef, {
      state: nextState,
      status: nextStatus,
      winnerUid: nextWinnerUid,
      updatedAt: Date.now()
    });
  });
}

export async function addBotToWaitingGame(gameId, rebuildStateFn) {
  const gameRef = doc(db, "Games", gameId);
  return await runTransaction(db, async (tx) => {
    const snap = await tx.get(gameRef);
    if (!snap.exists()) throw new Error("Game not found");
    const data = snap.data();
    const bot = createBotStub();
    const players = [...(data.players || []), bot];
    const playerUids = [...(data.playerUids || []), bot.uid];
    const nextState = rebuildStateFn
      ? rebuildStateFn(data.state, players, data.gameType)
      : data.state;

    const patch = {
      players,
      playerUids,
      mode: "bot",
      status: "active",
      state: nextState,
      updatedAt: Date.now()
    };
    tx.update(gameRef, patch);
    return { ...data, ...patch };
  });
}
