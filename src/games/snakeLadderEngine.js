// =========================================================
// Telugu Connect - Snake & Ladder Engine (2-4 Players)
// =========================================================

import { escapeHtml, triggerHaptic } from "../utils/helpers.js";

const LADDERS = {
  4: 25, 13: 46, 33: 49, 42: 63, 50: 69, 62: 81, 74: 92, 80: 98
};
const SNAKES = {
  27: 5, 40: 3, 43: 18, 54: 31, 66: 45, 76: 58, 89: 53, 99: 41
};
const PLAYER_COLORS = ["#ec4899", "#0ea5e9", "#10b981", "#f59e0b"];

export function initState(players = []) {
  const count = Math.max(1, players.length || 1);
  return {
    positions: Array(count).fill(1),
    turnIndex: 0,
    lastDice: null,
    log: "Roll the dice to begin the race to 100!",
    winnerIndex: null
  };
}

export function syncPlayersState(state, players = []) {
  const st = state || initState(players);
  const pos = [...(st.positions || [1])];
  while (pos.length < players.length) pos.push(1);
  return { ...st, positions: pos };
}

function squareToCoords(num) {
  const idx = Math.max(0, Math.min(99, num - 1));
  const rowFromBottom = Math.floor(idx / 10);
  const colRaw = idx % 10;
  const col = rowFromBottom % 2 === 0 ? colRaw : 9 - colRaw;
  const rowFromTop = 9 - rowFromBottom;
  return {
    x: col * 36 + 18,
    y: rowFromTop * 36 + 18,
    rowFromTop,
    col
  };
}

function applyDiceRoll(state, playerIndex, playerCount, playerName) {
  if (state.winnerIndex !== null || state.turnIndex !== playerIndex) return null;

  const dice = Math.floor(Math.random() * 6) + 1;
  const positions = [...state.positions];
  while (positions.length < playerCount) positions.push(1);

  const startPos = positions[playerIndex] || 1;
  let endPos = startPos + dice;
  let log = `${playerName} rolled ${dice}`;

  if (endPos > 100) {
    endPos = startPos;
    log += ` (needs ${100 - startPos} to finish)`;
  } else {
    if (LADDERS[endPos]) {
      const dest = LADDERS[endPos];
      log += ` → Ladder ${endPos} 🪜 ${dest}!`;
      endPos = dest;
    } else if (SNAKES[endPos]) {
      const dest = SNAKES[endPos];
      log += ` → Snake ${endPos} 🐍 ${dest}!`;
      endPos = dest;
    } else {
      log += ` → Tile ${endPos}`;
    }
  }

  positions[playerIndex] = endPos;
  const won = endPos === 100;
  const nextTurn = won ? playerIndex : (dice === 6 ? playerIndex : (playerIndex + 1) % playerCount);
  if (dice === 6 && !won) log += " (Bonus turn!)";
  if (won) log = `🏆 ${playerName} reached 100 and WON!`;

  return {
    nextState: {
      positions,
      turnIndex: nextTurn,
      lastDice: dice,
      log,
      winnerIndex: won ? playerIndex : null
    },
    finished: won,
    winnerIndex: won ? playerIndex : null
  };
}

export function maybeRunBotTurn(session, { onCommitState }) {
  if (!session || session.status !== "active") return;
  const st = syncPlayersState(session.state, session.players);
  if (st.winnerIndex !== null) return;
  const p = session.players?.[st.turnIndex];
  if (!p?.isBot) return;

  const res = applyDiceRoll(st, st.turnIndex, session.players.length, p.name);
  if (!res) return;

  const winnerUid = res.finished ? session.players[res.winnerIndex]?.uid : null;
  onCommitState({
    state: res.nextState,
    status: res.finished ? "finished" : "active",
    winnerUid
  });
}

export function renderGame(containerEl, session, currentUser, { onCommitState }) {
  const st = syncPlayersState(session.state, session.players);
  const myIndex = session.players.findIndex((p) => p.uid === currentUser.uid);
  const isActive = session.status === "active";
  const isMyTurn = isActive && myIndex === st.turnIndex && st.winnerIndex === null;

  // Build 10x10 SVG board (360 x 360)
  let tilesSvg = "";
  const palette = ["#fff1f2", "#fef3c7", "#ecfdf5", "#e0f2fe", "#f3e8ff"];

  for (let n = 1; n <= 100; n++) {
    const { rowFromTop, col } = squareToCoords(n);
    const x = col * 36;
    const y = rowFromTop * 36;
    const bg = n === 100 ? "#fde047" : palette[(rowFromTop + col) % palette.length];
    tilesSvg += `
      <rect x="${x}" y="${y}" width="36" height="36" fill="${bg}" stroke="#e2e8f0" stroke-width="0.6" />
      <text x="${x + 4}" y="${y + 11}" font-size="8.5" font-weight="800" fill="${n === 100 ? '#92400e' : '#64748b'}">${n === 100 ? '🏆' : n}</text>
    `;
  }

  // Draw Ladders
  Object.entries(LADDERS).forEach(([fromStr, toNum]) => {
    const a = squareToCoords(Number(fromStr));
    const b = squareToCoords(toNum);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * 5;
    const ny = (dx / len) * 5;

    tilesSvg += `
      <line x1="${a.x + nx}" y1="${a.y + ny}" x2="${b.x + nx}" y2="${b.y + ny}" stroke="#b45309" stroke-width="2.5" stroke-linecap="round" />
      <line x1="${a.x - nx}" y1="${a.y - ny}" x2="${b.x - nx}" y2="${b.y - ny}" stroke="#b45309" stroke-width="2.5" stroke-linecap="round" />
    `;
    const steps = Math.max(3, Math.floor(len / 14));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const rx = a.x + dx * t;
      const ry = a.y + dy * t;
      tilesSvg += `<line x1="${rx + nx}" y1="${ry + ny}" x2="${rx - nx}" y2="${ry - ny}" stroke="#d97706" stroke-width="2" />`;
    }
  });

  // Draw Snakes
  Object.entries(SNAKES).forEach(([fromStr, toNum]) => {
    const a = squareToCoords(Number(fromStr));
    const b = squareToCoords(toNum);
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const cx1 = mx + 22;
    const cy1 = (a.y + my) / 2;
    const cx2 = mx - 22;
    const cy2 = (my + b.y) / 2;
    tilesSvg += `
      <path d="M ${a.x} ${a.y} Q ${cx1} ${cy1}, ${mx} ${my} T ${b.x} ${b.y}" fill="none" stroke="#16a34a" stroke-width="4.5" stroke-linecap="round" opacity="0.88" />
      <circle cx="${a.x}" cy="${a.y}" r="5.5" fill="#15803d" />
      <circle cx="${a.x - 1.5}" cy="${a.y - 1}" r="1.2" fill="#fff" />
      <circle cx="${a.x + 1.5}" cy="${a.y - 1}" r="1.2" fill="#fff" />
    `;
  });

  // Draw Player Tokens (with slight offset when sharing a tile)
  const offsets = [[-6, -6], [6, -6], [-6, 6], [6, 6]];
  session.players.forEach((p, idx) => {
    const tileNum = st.positions[idx] || 1;
    const { x, y } = squareToCoords(tileNum);
    const [ox, oy] = offsets[idx % 4];
    const color = PLAYER_COLORS[idx % PLAYER_COLORS.length];
    const initial = (p.name || `P${idx + 1}`)[0].toUpperCase();
    tilesSvg += `
      <g>
        <circle cx="${x + ox}" cy="${y + oy}" r="9" fill="${color}" stroke="#ffffff" stroke-width="2" />
        <text x="${x + ox}" y="${y + oy + 3}" text-anchor="middle" font-size="8" font-weight="900" fill="#ffffff">${escapeHtml(initial)}</text>
      </g>
    `;
  });

  const diceFaces = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

  containerEl.innerHTML = `
    <div class="w-full max-w-sm mx-auto flex flex-col items-center gap-2.5">
      <!-- Players Pill Row -->
      <div class="w-full flex flex-wrap justify-center gap-1.5">
        ${session.players.map((p, idx) => `
          <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
            st.turnIndex === idx && st.winnerIndex === null
              ? "bg-white dark:bg-gray-800 border-pink-500 shadow ring-2 ring-pink-200 dark:ring-pink-900"
              : "bg-white/70 dark:bg-gray-800/70 border-gray-200 dark:border-gray-700"
          }">
            <span class="w-2.5 h-2.5 rounded-full" style="background:${PLAYER_COLORS[idx % 4]}"></span>
            <span class="truncate max-w-[72px]">${escapeHtml(p.name)}</span>
            <span class="text-gray-400">#${st.positions[idx] || 1}</span>
          </div>
        `).join("")}
      </div>

      <!-- Board SVG -->
      <div class="bg-white dark:bg-gray-800 rounded-2xl p-1.5 shadow-xl border border-gray-200 dark:border-gray-700 w-full max-w-[356px]">
        <svg viewBox="0 0 360 360" class="w-full h-auto rounded-xl overflow-hidden">
          ${tilesSvg}
        </svg>
      </div>

      <!-- Move Log & Dice Controls -->
      <div class="w-full bg-white dark:bg-gray-800 rounded-2xl p-3 shadow-sm border border-gray-100 dark:border-gray-700 flex items-center justify-between gap-3">
        <div class="min-w-0 flex-1">
          <p class="text-xs font-bold text-gray-800 dark:text-white truncate">${escapeHtml(st.log || "")}</p>
          <p class="text-[11px] text-gray-400 mt-0.5">
            ${isActive && st.winnerIndex === null
              ? (isMyTurn ? "Tap Roll Dice!" : `Waiting for ${escapeHtml(session.players[st.turnIndex]?.name)}`)
              : (st.winnerIndex !== null ? "Game Over" : "Waiting for players...")}
          </p>
        </div>

        <button type="button" id="snake-roll-btn" ${!isMyTurn ? "disabled" : ""}
          class="px-4 py-2.5 rounded-xl font-black text-sm shadow-lg transition flex items-center gap-2 shrink-0 ${
            isMyTurn
              ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white active:scale-95"
              : "bg-gray-200 dark:bg-gray-700 text-gray-400 cursor-not-allowed"
          }">
          <span class="text-xl leading-none">${st.lastDice ? diceFaces[st.lastDice] : "🎲"}</span>
          <span>Roll</span>
        </button>
      </div>
    </div>
  `;

  const rollBtn = containerEl.querySelector("#snake-roll-btn");
  if (rollBtn) {
    rollBtn.onclick = () => {
      if (!isMyTurn) return;
      triggerHaptic([15]);
      const res = applyDiceRoll(st, myIndex, session.players.length, currentUser.name);
      if (!res) return;
      const winnerUid = res.finished ? session.players[res.winnerIndex]?.uid : null;
      onCommitState({
        state: res.nextState,
        status: res.finished ? "finished" : "active",
        winnerUid
      });
    };
  }
}
