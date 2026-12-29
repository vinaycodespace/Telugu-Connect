// =========================================================
// Telugu Connect - Dots & Boxes ("Chukkalu" 4x4 Boxes)
// =========================================================

import { escapeHtml, triggerHaptic } from "../utils/helpers.js";

const N = 4; // 4x4 boxes = 5x5 dots; 20 horiz lines + 20 vert lines

export function initState() {
  return {
    hEdges: Array((N + 1) * N).fill(null), // (r * N + c) r:0..4, c:0..3
    vEdges: Array(N * (N + 1)).fill(null), // (r * (N+1) + c) r:0..3, c:0..4
    boxes: Array(N * N).fill(null),        // (r * N + c) => null | 0 | 1
    scores: [0, 0],
    turnIndex: 0,
    lastEdge: null,
    winnerIndex: null
  };
}

export function syncPlayersState(state) {
  return state || initState();
}

function edgeCompleteBoxes(hEdges, vEdges, boxes, type, r, c, playerIdx) {
  const newBoxes = [...boxes];
  let gained = 0;

  const checkBox = (br, bc) => {
    if (br < 0 || br >= N || bc < 0 || bc >= N) return;
    const bi = br * N + bc;
    if (newBoxes[bi] !== null) return;
    const top = hEdges[br * N + bc] !== null;
    const bot = hEdges[(br + 1) * N + bc] !== null;
    const left = vEdges[br * (N + 1) + bc] !== null;
    const right = vEdges[br * (N + 1) + (bc + 1)] !== null;
    if (top && bot && left && right) {
      newBoxes[bi] = playerIdx;
      gained++;
    }
  };

  if (type === "h") {
    checkBox(r - 1, c);
    checkBox(r, c);
  } else {
    checkBox(r, c - 1);
    checkBox(r, c);
  }
  return { newBoxes, gained };
}

function applyEdgeMove(state, playerIndex, type, r, c) {
  if (state.winnerIndex !== null || state.turnIndex !== playerIndex) return null;

  const hEdges = [...state.hEdges];
  const vEdges = [...state.vEdges];
  if (type === "h") {
    const idx = r * N + c;
    if (hEdges[idx] !== null) return null;
    hEdges[idx] = playerIndex;
  } else {
    const idx = r * (N + 1) + c;
    if (vEdges[idx] !== null) return null;
    vEdges[idx] = playerIndex;
  }

  const { newBoxes, gained } = edgeCompleteBoxes(hEdges, vEdges, state.boxes, type, r, c, playerIndex);
  const scores = [...state.scores];
  scores[playerIndex] = (scores[playerIndex] || 0) + gained;

  const allFilled = newBoxes.every((b) => b !== null);
  let winnerIndex = null;
  if (allFilled) {
    winnerIndex = scores[0] === scores[1] ? "draw" : (scores[0] > scores[1] ? 0 : 1);
  }

  const nextTurn = gained > 0 && !allFilled ? playerIndex : (playerIndex === 0 ? 1 : 0);

  return {
    nextState: {
      hEdges,
      vEdges,
      boxes: newBoxes,
      scores,
      turnIndex: nextTurn,
      lastEdge: `${type}-${r}-${c}`,
      winnerIndex
    },
    finished: allFilled,
    winnerIndex
  };
}

function countBoxSides(hEdges, vEdges, br, bc) {
  let cnt = 0;
  if (hEdges[br * N + bc] !== null) cnt++;
  if (hEdges[(br + 1) * N + bc] !== null) cnt++;
  if (vEdges[br * (N + 1) + bc] !== null) cnt++;
  if (vEdges[br * (N + 1) + (bc + 1)] !== null) cnt++;
  return cnt;
}

function chooseBotEdge(state, botIdx) {
  const candidates = [];
  for (let r = 0; r <= N; r++) {
    for (let c = 0; c < N; c++) {
      if (state.hEdges[r * N + c] === null) candidates.push({ type: "h", r, c });
    }
  }
  for (let r = 0; r < N; r++) {
    for (let c = 0; c <= N; c++) {
      if (state.vEdges[r * (N + 1) + c] === null) candidates.push({ type: "v", r, c });
    }
  }
  if (candidates.length === 0) return null;

  // 1. Capture any box immediately
  for (const m of candidates) {
    const res = applyEdgeMove(state, botIdx, m.type, m.r, m.c);
    if (res && res.nextState.scores[botIdx] > state.scores[botIdx]) return m;
  }
  // 2. Avoid giving opponent a 3-sided box
  const safe = candidates.filter((m) => {
    const h = [...state.hEdges];
    const v = [...state.vEdges];
    if (m.type === "h") h[m.r * N + m.c] = botIdx;
    else v[m.r * (N + 1) + m.c] = botIdx;
    const adj = m.type === "h" ? [[m.r - 1, m.c], [m.r, m.c]] : [[m.r, m.c - 1], [m.r, m.c]];
    return adj.every(([br, bc]) => {
      if (br < 0 || br >= N || bc < 0 || bc >= N) return true;
      return countBoxSides(h, v, br, bc) < 3;
    });
  });

  const pool = safe.length > 0 ? safe : candidates;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function maybeRunBotTurn(session, { onCommitState }) {
  if (!session || session.status !== "active") return;
  const st = session.state;
  if (!st || st.winnerIndex !== null) return;
  const p = session.players?.[st.turnIndex];
  if (!p?.isBot) return;

  const move = chooseBotEdge(st, st.turnIndex);
  if (!move) return;
  const res = applyEdgeMove(st, st.turnIndex, move.type, move.r, move.c);
  if (!res) return;

  const winnerUid = res.winnerIndex === 0 || res.winnerIndex === 1
    ? session.players[res.winnerIndex]?.uid
    : (res.winnerIndex === "draw" ? "draw" : null);

  onCommitState({
    state: res.nextState,
    status: res.finished ? "finished" : "active",
    winnerUid
  });
}

export function renderGame(containerEl, session, currentUser, { onCommitState }) {
  const st = session.state || initState();
  const myIndex = session.players.findIndex((p) => p.uid === currentUser.uid);
  const isActive = session.status === "active";
  const isMyTurn = isActive && myIndex === st.turnIndex && st.winnerIndex === null;

  let banner = "Waiting for opponent...";
  if (st.winnerIndex === "draw") banner = `Tie Game (${st.scores[0]}–${st.scores[1]})! 🤝`;
  else if (st.winnerIndex === 0 || st.winnerIndex === 1) {
    banner = `🏆 ${session.players[st.winnerIndex]?.name} wins (${st.scores[0]}–${st.scores[1]})!`;
  } else if (isActive) {
    banner = isMyTurn ? "Your Turn — Tap a dashed line!" : `${session.players[st.turnIndex]?.name}'s Turn`;
  }

  // Interactive SVG board (320 x 320 coordinate space)
  const pad = 28;
  const step = (320 - pad * 2) / N; // 66px per box

  let svgContent = "";

  // Boxes
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const owner = st.boxes[r * N + c];
      const x = pad + c * step + 5;
      const y = pad + r * step + 5;
      const size = step - 10;
      if (owner !== null) {
        const fill = owner === 0 ? "rgba(236,72,153,0.22)" : "rgba(14,165,233,0.22)";
        const stroke = owner === 0 ? "#ec4899" : "#0ea5e9";
        const initial = (session.players[owner]?.name || (owner === 0 ? "P1" : "P2"))[0].toUpperCase();
        svgContent += `
          <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />
          <text x="${x + size / 2}" y="${y + size / 2 + 6}" text-anchor="middle" font-size="18" font-weight="900" fill="${stroke}">${escapeHtml(initial)}</text>
        `;
      }
    }
  }

  // Horizontal edges
  for (let r = 0; r <= N; r++) {
    for (let c = 0; c < N; c++) {
      const owner = st.hEdges[r * N + c];
      const x1 = pad + c * step;
      const y1 = pad + r * step;
      const x2 = x1 + step;
      const isLast = st.lastEdge === `h-${r}-${c}`;
      if (owner !== null) {
        const color = owner === 0 ? "#ec4899" : "#0ea5e9";
        svgContent += `<line x1="${x1 + 6}" y1="${y1}" x2="${x2 - 6}" y2="${y1}" stroke="${color}" stroke-width="${isLast ? 8 : 6}" stroke-linecap="round" />`;
      } else {
        svgContent += `
          <line x1="${x1 + 8}" y1="${y1}" x2="${x2 - 8}" y2="${y1}" stroke="rgba(148,163,184,0.4)" stroke-width="3" stroke-dasharray="4 4" stroke-linecap="round" />
          ${isMyTurn ? `<rect x="${x1 + 6}" y="${y1 - 15}" width="${step - 12}" height="30" fill="transparent" class="cursor-pointer" data-dot-edge="h:${r}:${c}" />` : ""}
        `;
      }
    }
  }

  // Vertical edges
  for (let r = 0; r < N; r++) {
    for (let c = 0; c <= N; c++) {
      const owner = st.vEdges[r * (N + 1) + c];
      const x1 = pad + c * step;
      const y1 = pad + r * step;
      const y2 = y1 + step;
      const isLast = st.lastEdge === `v-${r}-${c}`;
      if (owner !== null) {
        const color = owner === 0 ? "#ec4899" : "#0ea5e9";
        svgContent += `<line x1="${x1}" y1="${y1 + 6}" x2="${x1}" y2="${y2 - 6}" stroke="${color}" stroke-width="${isLast ? 8 : 6}" stroke-linecap="round" />`;
      } else {
        svgContent += `
          <line x1="${x1}" y1="${y1 + 8}" x2="${x1}" y2="${y2 - 8}" stroke="rgba(148,163,184,0.4)" stroke-width="3" stroke-dasharray="4 4" stroke-linecap="round" />
          ${isMyTurn ? `<rect x="${x1 - 15}" y="${y1 + 6}" width="30" height="${step - 12}" fill="transparent" class="cursor-pointer" data-dot-edge="v:${r}:${c}" />` : ""}
        `;
      }
    }
  }

  // Dots
  for (let r = 0; r <= N; r++) {
    for (let c = 0; c <= N; c++) {
      const cx = pad + c * step;
      const cy = pad + r * step;
      svgContent += `<circle cx="${cx}" cy="${cy}" r="6" fill="#475569" stroke="#ffffff" stroke-width="2" />`;
    }
  }

  containerEl.innerHTML = `
    <div class="w-full max-w-sm mx-auto flex flex-col items-center gap-3">
      <div class="w-full bg-white dark:bg-gray-800 rounded-2xl p-3 shadow-sm border border-gray-100 dark:border-gray-700 flex items-center justify-between text-xs font-bold">
        <span class="text-pink-500 flex items-center gap-1.5">
          <span class="w-3 h-3 rounded-full bg-pink-500"></span>
          ${escapeHtml(session.players[0]?.name || "P1")}: <strong>${st.scores[0]}</strong>
        </span>
        <span class="text-sky-500 flex items-center gap-1.5">
          <strong>${st.scores[1]}</strong> : ${escapeHtml(session.players[1]?.name || "Opponent")}
          <span class="w-3 h-3 rounded-full bg-sky-500"></span>
        </span>
      </div>

      <div class="text-sm font-black text-center ${isMyTurn ? "text-pink-500" : "text-gray-700 dark:text-gray-200"}">
        ${escapeHtml(banner)}
      </div>

      <div class="bg-white dark:bg-gray-800 rounded-3xl p-2 shadow-xl border border-gray-100 dark:border-gray-700 w-full max-w-[336px]">
        <svg viewBox="0 0 320 320" class="w-full h-auto select-none touch-manipulation">
          ${svgContent}
        </svg>
      </div>
    </div>
  `;

  containerEl.querySelectorAll("[data-dot-edge]").forEach((el) => {
    el.onclick = () => {
      if (!isMyTurn) return;
      const [type, rs, cs] = el.dataset.dotEdge.split(":");
      const res = applyEdgeMove(st, myIndex, type, Number(rs), Number(cs));
      if (!res) return;
      triggerHaptic([10]);
      const winnerUid = res.winnerIndex === 0 || res.winnerIndex === 1
        ? session.players[res.winnerIndex]?.uid
        : (res.winnerIndex === "draw" ? "draw" : null);
      onCommitState({
        state: res.nextState,
        status: res.finished ? "finished" : "active",
        winnerUid
      });
    };
  });
}
