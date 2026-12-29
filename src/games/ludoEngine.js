// =========================================================
// Telugu Connect - Ludo Engine (2-4 Players, Full Rules)
// =========================================================

import { escapeHtml, triggerHaptic } from "../utils/helpers.js";

// Clockwise 52-cell outer loop [row, col] on 15x15 grid
const OUTER_TRACK = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7],
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14],
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7],
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0],
  [6, 0]
];

const START_INDEX_BY_COLOR = [0, 13, 26, 39];
const SAFE_TRACK_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

// 5 home lane cells + center goal cell for each color [Red, Green, Yellow, Blue]
const HOME_LANES = [
  [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
  [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
  [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]]
];

// Yard slot [row, col] (center points in 0..15 unit space)
const YARD_COORDS = [
  [[1.8, 1.8], [1.8, 3.8], [3.8, 1.8], [3.8, 3.8]],     // Red top-left
  [[1.8, 10.8], [1.8, 12.8], [3.8, 10.8], [3.8, 12.8]], // Green top-right
  [[10.8, 10.8], [10.8, 12.8], [12.8, 10.8], [12.8, 12.8]], // Yellow bottom-right
  [[10.8, 1.8], [10.8, 3.8], [12.8, 1.8], [12.8, 3.8]]  // Blue bottom-left
];

const COLOR_HEX = ["#e11d48", "#16a34a", "#eab308", "#2563eb"];
const COLOR_NAME = ["Red", "Green", "Yellow", "Blue"];

function getColorForPlayer(playerIdx, totalPlayers) {
  if (totalPlayers <= 2) return playerIdx === 0 ? 0 : 2; // Red vs Yellow diagonal
  return playerIdx % 4;
}

export function initState(players = []) {
  const count = Math.max(1, players.length || 1);
  return {
    tokens: Array.from({ length: count }, () => [-1, -1, -1, -1]),
    turnIndex: 0,
    phase: "roll", // 'roll' | 'move'
    dice: null,
    consecutiveSixes: 0,
    log: "Roll the dice to bring out a token (need 6)!",
    winnerIndex: null
  };
}

export function syncPlayersState(state, players = []) {
  const st = state || initState(players);
  const tokens = [...(st.tokens || [])];
  while (tokens.length < players.length) {
    tokens.push([-1, -1, -1, -1]);
  }
  return { ...st, tokens };
}

function getLegalTokens(playerTokens, dice) {
  const indices = [];
  playerTokens.forEach((p, idx) => {
    if (p === -1) {
      if (dice === 6) indices.push(idx);
    } else if (p < 56 && p + dice <= 56) {
      indices.push(idx);
    }
  });
  return indices;
}

function getGlobalTrackIndex(colorIdx, progress) {
  if (progress < 0 || progress > 50) return -1;
  return (START_INDEX_BY_COLOR[colorIdx] + progress) % 52;
}

function rollDiceForPlayer(state, playerIndex, playerCount, playerName) {
  if (state.winnerIndex !== null || state.turnIndex !== playerIndex || state.phase !== "roll") return null;

  const dice = Math.floor(Math.random() * 6) + 1;
  const tokens = state.tokens.map((arr) => [...arr]);
  const sixCount = dice === 6 ? (state.consecutiveSixes || 0) + 1 : 0;

  if (sixCount >= 3) {
    const nextTurn = (playerIndex + 1) % playerCount;
    return {
      ...state,
      tokens,
      dice,
      turnIndex: nextTurn,
      phase: "roll",
      consecutiveSixes: 0,
      log: `${playerName} rolled three 6s in a row — turn passed!`
    };
  }

  const legal = getLegalTokens(tokens[playerIndex], dice);
  if (legal.length === 0) {
    const nextTurn = (playerIndex + 1) % playerCount;
    return {
      ...state,
      tokens,
      dice,
      turnIndex: nextTurn,
      phase: "roll",
      consecutiveSixes: 0,
      log: `${playerName} rolled ${dice} (no moves left)`
    };
  }

  return {
    ...state,
    tokens,
    dice,
    phase: "move",
    consecutiveSixes: sixCount,
    log: `${playerName} rolled ${dice} — pick a glowing token!`
  };
}

function moveTokenForPlayer(state, playerIndex, tokenIdx, playerCount, playerName) {
  if (state.winnerIndex !== null || state.turnIndex !== playerIndex || state.phase !== "move") return null;
  const dice = state.dice;
  const legal = getLegalTokens(state.tokens[playerIndex], dice);
  if (!legal.includes(tokenIdx)) return null;

  const tokens = state.tokens.map((arr) => [...arr]);
  const oldPos = tokens[playerIndex][tokenIdx];
  const newPos = oldPos === -1 ? 0 : oldPos + dice;
  tokens[playerIndex][tokenIdx] = newPos;

  const myColor = getColorForPlayer(playerIndex, playerCount);
  const landedGlobal = getGlobalTrackIndex(myColor, newPos);
  let captured = false;

  if (landedGlobal >= 0 && !SAFE_TRACK_INDICES.has(landedGlobal)) {
    for (let otherIdx = 0; otherIdx < playerCount; otherIdx++) {
      if (otherIdx === playerIndex) continue;
      const oppColor = getColorForPlayer(otherIdx, playerCount);
      tokens[otherIdx].forEach((opPos, opTokIdx) => {
        if (getGlobalTrackIndex(oppColor, opPos) === landedGlobal) {
          tokens[otherIdx][opTokIdx] = -1;
          captured = true;
        }
      });
    }
  }

  const won = tokens[playerIndex].every((pos) => pos === 56);
  const reachedHome = newPos === 56;
  const bonusTurn = !won && (dice === 6 || captured || reachedHome);
  const nextTurn = won ? playerIndex : (bonusTurn ? playerIndex : (playerIndex + 1) % playerCount);

  let log = `${playerName} moved token`;
  if (oldPos === -1) log = `${playerName} unlocked a token!`;
  if (captured) log = `💥 ${playerName} captured an opponent & earned a bonus roll!`;
  else if (reachedHome) log = `🏠 ${playerName} got a token home! Bonus roll!`;
  else if (dice === 6) log += " (Bonus roll for 6!)";
  if (won) log = `🏆 ${playerName} brought all 4 tokens home and WON!`;

  return {
    nextState: {
      ...state,
      tokens,
      turnIndex: nextTurn,
      phase: "roll",
      dice,
      consecutiveSixes: bonusTurn ? state.consecutiveSixes : 0,
      log,
      winnerIndex: won ? playerIndex : null
    },
    finished: won,
    winnerIndex: won ? playerIndex : null
  };
}

function chooseBotToken(state, botIdx, playerCount) {
  const legal = getLegalTokens(state.tokens[botIdx], state.dice);
  if (legal.length === 0) return null;
  const myColor = getColorForPlayer(botIdx, playerCount);

  // 1. Capture if possible, 2. Reach home, 3. Unlock yard, 4. Furthest progress
  let best = legal[0];
  let bestScore = -999;

  for (const tid of legal) {
    const cur = state.tokens[botIdx][tid];
    const next = cur === -1 ? 0 : cur + state.dice;
    let score = next;
    if (cur === -1) score += 45;
    if (next === 56) score += 120;
    const gIdx = getGlobalTrackIndex(myColor, next);
    if (gIdx >= 0 && SAFE_TRACK_INDICES.has(gIdx)) score += 25;
    if (gIdx >= 0 && !SAFE_TRACK_INDICES.has(gIdx)) {
      for (let o = 0; o < playerCount; o++) {
        if (o === botIdx) continue;
        const oc = getColorForPlayer(o, playerCount);
        if (state.tokens[o].some((p) => getGlobalTrackIndex(oc, p) === gIdx)) {
          score += 150;
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = tid;
    }
  }
  return best;
}

export function maybeRunBotTurn(session, { onCommitState }) {
  if (!session || session.status !== "active") return;
  const st = syncPlayersState(session.state, session.players);
  if (st.winnerIndex !== null) return;
  const p = session.players?.[st.turnIndex];
  if (!p?.isBot) return;

  if (st.phase === "roll") {
    const nextState = rollDiceForPlayer(st, st.turnIndex, session.players.length, p.name);
    if (nextState) {
      onCommitState({ state: nextState, status: "active" });
    }
    return;
  }

  if (st.phase === "move") {
    const tid = chooseBotToken(st, st.turnIndex, session.players.length);
    if (tid === null) return;
    const res = moveTokenForPlayer(st, st.turnIndex, tid, session.players.length, p.name);
    if (!res) return;
    const winnerUid = res.finished ? session.players[res.winnerIndex]?.uid : null;
    onCommitState({
      state: res.nextState,
      status: res.finished ? "finished" : "active",
      winnerUid
    });
  }
}

function tokenCenter(colorIdx, progress, tokIdx) {
  if (progress === -1) {
    const [r, c] = YARD_COORDS[colorIdx][tokIdx];
    return { x: c * 24 + 12, y: r * 24 + 12 };
  }
  if (progress >= 51) {
    const laneIdx = Math.min(5, progress - 51);
    const [r, c] = HOME_LANES[colorIdx][laneIdx];
    return { x: c * 24 + 12, y: r * 24 + 12 };
  }
  const gIdx = getGlobalTrackIndex(colorIdx, progress);
  const [r, c] = OUTER_TRACK[gIdx];
  return { x: c * 24 + 12, y: r * 24 + 12 };
}

export function renderGame(containerEl, session, currentUser, { onCommitState }) {
  const st = syncPlayersState(session.state, session.players);
  const playerCount = session.players.length;
  const myIndex = session.players.findIndex((p) => p.uid === currentUser.uid);
  const isActive = session.status === "active";
  const isMyTurn = isActive && myIndex === st.turnIndex && st.winnerIndex === null;
  const canRoll = isMyTurn && st.phase === "roll";
  const legalMoveTokens = isMyTurn && st.phase === "move"
    ? new Set(getLegalTokens(st.tokens[myIndex], st.dice))
    : new Set();

  // Build crisp 360x360 SVG Ludo Board (15 cells x 24px = 360)
  let svg = `<rect x="0" y="0" width="360" height="360" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="2" />`;

  // Track cells grid
  for (let r = 0; r < 15; r++) {
    for (let c = 0; c < 15; c++) {
      if ((r < 6 && c < 6) || (r < 6 && c > 8) || (r > 8 && c < 6) || (r > 8 && c > 8)) continue;
      if (r >= 6 && r <= 8 && c >= 6 && c <= 8) continue;

      let fill = "#ffffff";
      if (r === 7 && c >= 1 && c <= 5) fill = "#fda4af"; // Red home lane
      else if (c === 7 && r >= 1 && r <= 5) fill = "#86efac"; // Green home lane
      else if (r === 7 && c >= 9 && c <= 13) fill = "#fde047"; // Yellow home lane
      else if (c === 7 && r >= 9 && r <= 13) fill = "#93c5fd"; // Blue home lane
      else if (r === 6 && c === 1) fill = "#e11d48";
      else if (r === 1 && c === 8) fill = "#16a34a";
      else if (r === 8 && c === 13) fill = "#eab308";
      else if (r === 13 && c === 6) fill = "#2563eb";

      svg += `<rect x="${c * 24}" y="${r * 24}" width="24" height="24" fill="${fill}" stroke="#cbd5e1" stroke-width="0.8" />`;
    }
  }

  // Safe Stars
  [8, 21, 34, 47].forEach((idx) => {
    const [r, c] = OUTER_TRACK[idx];
    svg += `<text x="${c * 24 + 12}" y="${r * 24 + 16}" text-anchor="middle" font-size="13" fill="#64748b">★</text>`;
  });

  // Home Yards (Top-Left Red, Top-Right Green, Bottom-Right Yellow, Bottom-Left Blue)
  const yardBoxes = [
    { x: 0, y: 0, color: COLOR_HEX[0] },
    { x: 9 * 24, y: 0, color: COLOR_HEX[1] },
    { x: 9 * 24, y: 9 * 24, color: COLOR_HEX[2] },
    { x: 0, y: 9 * 24, color: COLOR_HEX[3] }
  ];
  yardBoxes.forEach((yb, ci) => {
    svg += `
      <rect x="${yb.x}" y="${yb.y}" width="144" height="144" fill="${yb.color}" stroke="#1e293b" stroke-width="0.8" />
      <rect x="${yb.x + 20}" y="${yb.y + 20}" width="104" height="104" rx="14" fill="#ffffff" />
    `;
    YARD_COORDS[ci].forEach(([r, c]) => {
      svg += `<circle cx="${c * 24 + 12}" cy="${r * 24 + 12}" r="13" fill="#f1f5f9" stroke="${yb.color}" stroke-width="2" />`;
    });
  });

  // Center Winner Home Triangles
  svg += `
    <polygon points="144,144 180,180 144,216" fill="${COLOR_HEX[0]}" stroke="#ffffff" stroke-width="1" />
    <polygon points="144,144 216,144 180,180" fill="${COLOR_HEX[1]}" stroke="#ffffff" stroke-width="1" />
    <polygon points="216,144 216,216 180,180" fill="${COLOR_HEX[2]}" stroke="#ffffff" stroke-width="1" />
    <polygon points="144,216 216,216 180,180" fill="${COLOR_HEX[3]}" stroke="#ffffff" stroke-width="1" />
    <text x="180" y="185" text-anchor="middle" font-size="14">🏆</text>
  `;

  // Group overlapping board tokens slightly so stacked pieces are all clickable
  const coordCounts = new Map();
  const tokenRenderList = [];
  for (let pIdx = 0; pIdx < playerCount; pIdx++) {
    const colorIdx = getColorForPlayer(pIdx, playerCount);
    const pTokens = st.tokens[pIdx] || [-1, -1, -1, -1];
    pTokens.forEach((prog, tid) => {
      const base = tokenCenter(colorIdx, prog, tid);
      const key = `${Math.round(base.x)},${Math.round(base.y)}`;
      const seen = coordCounts.get(key) || 0;
      coordCounts.set(key, seen + 1);
      tokenRenderList.push({ pIdx, colorIdx, tid, prog, base, seen });
    });
  }

  const stackOffsets = [[0, 0], [-4, -4], [4, -4], [-4, 4], [4, 4]];
  tokenRenderList.forEach(({ pIdx, colorIdx, tid, base, seen }) => {
    const [ox, oy] = stackOffsets[seen % stackOffsets.length];
    const cx = base.x + ox;
    const cy = base.y + oy;
    const isSelectable = pIdx === myIndex && legalMoveTokens.has(tid);
    const hex = COLOR_HEX[colorIdx];

    svg += `
      <g ${isSelectable ? `data-ludo-tok="${tid}" class="cursor-pointer"` : ""}>
        ${isSelectable ? `<circle cx="${cx}" cy="${cy}" r="13.5" fill="rgba(255,255,255,0.6)" stroke="#111827" stroke-width="2" class="animate-pulse" />` : ""}
        <circle cx="${cx}" cy="${cy}" r="9" fill="${hex}" stroke="#ffffff" stroke-width="2.2" />
        <circle cx="${cx}" cy="${cy}" r="3.5" fill="#ffffff" opacity="0.85" />
      </g>
    `;
  });

  const diceFaces = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

  containerEl.innerHTML = `
    <div class="w-full max-w-sm mx-auto flex flex-col items-center gap-2.5">
      <!-- Player Turn Chips -->
      <div class="w-full flex flex-wrap justify-center gap-1.5">
        ${session.players.map((p, idx) => {
          const ci = getColorForPlayer(idx, playerCount);
          const homeCount = (st.tokens[idx] || []).filter((t) => t === 56).length;
          return `
            <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
              st.turnIndex === idx && st.winnerIndex === null
                ? "bg-white dark:bg-gray-800 border-pink-500 shadow ring-2 ring-pink-200 dark:ring-pink-900"
                : "bg-white/75 dark:bg-gray-800/75 border-gray-200 dark:border-gray-700"
            }">
              <span class="w-2.5 h-2.5 rounded-full" style="background:${COLOR_HEX[ci]}"></span>
              <span class="truncate max-w-[75px]">${escapeHtml(p.name)}</span>
              <span class="text-gray-400">${homeCount}/4</span>
            </div>
          `;
        }).join("")}
      </div>

      <!-- Ludo Board -->
      <div class="bg-white dark:bg-gray-800 rounded-2xl p-1.5 shadow-xl border border-gray-200 dark:border-gray-700 w-full max-w-[356px]">
        <svg viewBox="0 0 360 360" class="w-full h-auto select-none touch-manipulation">
          ${svg}
        </svg>
      </div>

      <!-- Turn Action Bar -->
      <div class="w-full bg-white dark:bg-gray-800 rounded-2xl p-3 shadow-sm border border-gray-100 dark:border-gray-700 flex items-center justify-between gap-3">
        <div class="min-w-0 flex-1">
          <p class="text-xs font-bold text-gray-800 dark:text-white truncate">${escapeHtml(st.log || "")}</p>
          <p class="text-[11px] text-gray-400 mt-0.5">
            ${st.winnerIndex !== null
              ? "Game Over!"
              : !isActive
              ? "Waiting for opponent..."
              : isMyTurn
              ? (st.phase === "move" ? `Select a highlighted ${COLOR_NAME[getColorForPlayer(myIndex, playerCount)]} token` : "Tap Roll Dice!")
              : `Waiting for ${escapeHtml(session.players[st.turnIndex]?.name)}`}
          </p>
        </div>

        <button type="button" id="ludo-roll-btn" ${!canRoll ? "disabled" : ""}
          class="px-4 py-2.5 rounded-xl font-black text-sm shadow-lg transition flex items-center gap-2 shrink-0 ${
            canRoll
              ? "bg-gradient-to-r from-rose-500 to-orange-400 text-white active:scale-95"
              : "bg-gray-200 dark:bg-gray-700 text-gray-400 cursor-not-allowed"
          }">
          <span class="text-xl leading-none">${st.dice ? diceFaces[st.dice] : "🎲"}</span>
          <span>${st.phase === "move" && isMyTurn ? "Move" : "Roll"}</span>
        </button>
      </div>
    </div>
  `;

  const rollBtn = containerEl.querySelector("#ludo-roll-btn");
  if (rollBtn) {
    rollBtn.onclick = () => {
      if (!canRoll) return;
      triggerHaptic([15]);
      const nextState = rollDiceForPlayer(st, myIndex, playerCount, currentUser.name);
      if (nextState) {
        onCommitState({ state: nextState, status: "active" });
      }
    };
  }

  containerEl.querySelectorAll("[data-ludo-tok]").forEach((el) => {
    el.onclick = () => {
      if (!isMyTurn || st.phase !== "move") return;
      const tid = Number(el.dataset.ludoTok);
      const res = moveTokenForPlayer(st, myIndex, tid, playerCount, currentUser.name);
      if (!res) return;
      triggerHaptic([14]);
      const winnerUid = res.finished ? session.players[res.winnerIndex]?.uid : null;
      onCommitState({
        state: res.nextState,
        status: res.finished ? "finished" : "active",
        winnerUid
      });
    };
  });
}
