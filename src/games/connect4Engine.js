// =========================================================
// Telugu Connect - Connect 4 Engine (7x6)
// =========================================================

import { escapeHtml, triggerHaptic } from "../utils/helpers.js";

const ROWS = 6;
const COLS = 7;

export function initState() {
  return {
    board: Array(ROWS * COLS).fill(null), // row * 7 + col => null | 0 | 1
    turnIndex: 0,
    lastCell: null,
    winCells: [],
    winnerIndex: null // null | 0 | 1 | 'draw'
  };
}

export function syncPlayersState(state) {
  return state || initState();
}

function getDropRow(board, col) {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r * COLS + col] === null) return r;
  }
  return -1;
}

function checkConnect4(board) {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const player = board[r * COLS + c];
      if (player === null) continue;
      for (const [dr, dc] of dirs) {
        const cells = [r * COLS + c];
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) break;
          if (board[nr * COLS + nc] !== player) break;
          cells.push(nr * COLS + nc);
        }
        if (cells.length === 4) return { winner: player, cells };
      }
    }
  }
  if (board.every((x) => x !== null)) return { winner: "draw", cells: [] };
  return null;
}

function applyDrop(state, playerIndex, col) {
  if (state.winnerIndex !== null || state.turnIndex !== playerIndex) return null;
  const row = getDropRow(state.board, col);
  if (row < 0) return null;

  const board = [...state.board];
  const cell = row * COLS + col;
  board[cell] = playerIndex;

  const res = checkConnect4(board);
  return {
    nextState: {
      board,
      turnIndex: playerIndex === 0 ? 1 : 0,
      lastCell: cell,
      winCells: res ? res.cells : [],
      winnerIndex: res ? res.winner : null
    },
    finished: res !== null,
    winnerIndex: res ? res.winner : null
  };
}

function chooseBotCol(board, botIdx) {
  const oppIdx = botIdx === 0 ? 1 : 0;
  const validCols = [];
  for (let c = 0; c < COLS; c++) {
    if (getDropRow(board, c) >= 0) validCols.push(c);
  }
  if (validCols.length === 0) return null;

  // Win if possible
  for (const c of validCols) {
    const r = getDropRow(board, c);
    const b = [...board];
    b[r * COLS + c] = botIdx;
    if (checkConnect4(b)?.winner === botIdx) return c;
  }
  // Block opponent win
  for (const c of validCols) {
    const r = getDropRow(board, c);
    const b = [...board];
    b[r * COLS + c] = oppIdx;
    if (checkConnect4(b)?.winner === oppIdx) return c;
  }
  // Prefer center columns
  const pref = [3, 2, 4, 1, 5, 0, 6].filter((c) => validCols.includes(c));
  return pref[0];
}

export function maybeRunBotTurn(session, { onCommitState }) {
  if (!session || session.status !== "active") return;
  const st = session.state;
  if (!st || st.winnerIndex !== null) return;
  const p = session.players?.[st.turnIndex];
  if (!p?.isBot) return;

  const col = chooseBotCol(st.board, st.turnIndex);
  if (col === null) return;
  const res = applyDrop(st, st.turnIndex, col);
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
  if (st.winnerIndex === "draw") banner = "Board Full — It's a Draw! 🤝";
  else if (st.winnerIndex === 0 || st.winnerIndex === 1) {
    banner = `🏆 ${session.players[st.winnerIndex]?.name || "Winner"} connected 4!`;
  } else if (isActive) {
    const color = st.turnIndex === 0 ? "🔴 Red" : "🟡 Gold";
    banner = isMyTurn ? `Your Turn (${color}) — Tap a column` : `${session.players[st.turnIndex]?.name}'s Turn (${color})`;
  }

  let gridHtml = "";
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const idx = r * COLS + c;
      const val = st.board[idx];
      const isWin = (st.winCells || []).includes(idx);
      const isLast = st.lastCell === idx;
      const discClass = val === 0
        ? "bg-gradient-to-br from-rose-500 to-red-600 shadow-inner"
        : val === 1
        ? "bg-gradient-to-br from-amber-300 to-yellow-500 shadow-inner"
        : "bg-gray-100 dark:bg-gray-900/90";

      gridHtml += `
        <button type="button" data-c4-col="${c}" ${!isMyTurn ? "disabled" : ""}
          class="aspect-square rounded-full p-0.5 flex items-center justify-center transition ${
            isWin ? "ring-4 ring-emerald-400 scale-105" : isLast ? "ring-2 ring-white" : ""
          }">
          <span class="w-full h-full rounded-full ${discClass} block transition-transform duration-200"></span>
        </button>
      `;
    }
  }

  containerEl.innerHTML = `
    <div class="w-full max-w-sm mx-auto flex flex-col items-center gap-3">
      <div class="text-sm font-black text-center ${isMyTurn ? "text-pink-500" : "text-gray-700 dark:text-gray-200"}">
        ${escapeHtml(banner)}
      </div>

      <div class="w-full bg-gradient-to-b from-blue-600 to-indigo-700 p-2.5 sm:p-3 rounded-3xl shadow-2xl border-4 border-blue-800 grid grid-cols-7 gap-1.5 sm:gap-2">
        ${gridHtml}
      </div>

      <div class="flex items-center justify-between w-full px-2 text-xs font-bold text-gray-500 dark:text-gray-400">
        <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-full bg-rose-500 inline-block"></span> ${escapeHtml(session.players[0]?.name || "P1")}</span>
        <span class="flex items-center gap-1.5">${escapeHtml(session.players[1]?.name || "Opponent")} <span class="w-3 h-3 rounded-full bg-amber-400 inline-block"></span></span>
      </div>
    </div>
  `;

  containerEl.querySelectorAll("[data-c4-col]").forEach((btn) => {
    btn.onclick = () => {
      if (!isMyTurn) return;
      const col = Number(btn.dataset.c4Col);
      const res = applyDrop(st, myIndex, col);
      if (!res) return;
      triggerHaptic([12]);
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
