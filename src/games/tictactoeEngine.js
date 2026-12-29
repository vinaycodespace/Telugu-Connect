// =========================================================
// Telugu Connect - Tic-Tac-Toe Engine (Best of 3)
// =========================================================

import { escapeHtml, triggerHaptic } from "../utils/helpers.js";

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

export function initState(players = []) {
  return {
    board: Array(9).fill(null), // null | 0 | 1
    turnIndex: 0,
    scores: [0, 0],
    round: 1,
    roundWinner: null, // null | 0 | 1 | 'draw'
    winLine: [],
    lastMove: null,
    winnerIndex: null
  };
}

export function syncPlayersState(state) {
  return state || initState();
}

function findWin(board) {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] !== null && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: "draw", line: [] };
  }
  return null;
}

function applyCellMove(state, playerIndex, idx) {
  if (state.roundWinner !== null || state.winnerIndex !== null) return null;
  if (state.turnIndex !== playerIndex || state.board[idx] !== null) return null;

  const board = [...state.board];
  board[idx] = playerIndex;
  const scores = [...(state.scores || [0, 0])];
  const res = findWin(board);

  let roundWinner = null;
  let winLine = [];
  let winnerIndex = null;
  let turnIndex = playerIndex === 0 ? 1 : 0;

  if (res) {
    roundWinner = res.winner;
    winLine = res.line;
    if (res.winner === 0 || res.winner === 1) {
      scores[res.winner] = (scores[res.winner] || 0) + 1;
      if (scores[res.winner] >= 2 || state.round >= 3) {
        winnerIndex = scores[0] === scores[1] ? "draw" : (scores[0] > scores[1] ? 0 : 1);
      }
    } else if (state.round >= 3) {
      winnerIndex = scores[0] === scores[1] ? "draw" : (scores[0] > scores[1] ? 0 : 1);
    }
  }

  return {
    nextState: {
      ...state,
      board,
      scores,
      turnIndex,
      roundWinner,
      winLine,
      lastMove: idx,
      winnerIndex
    },
    finished: winnerIndex !== null,
    winnerIndex
  };
}

function computeBotCell(board, botIdx) {
  const humanIdx = botIdx === 0 ? 1 : 0;
  for (let i = 0; i < 9; i++) {
    if (board[i] === null) {
      const b = [...board];
      b[i] = botIdx;
      if (findWin(b)?.winner === botIdx) return i;
    }
  }
  for (let i = 0; i < 9; i++) {
    if (board[i] === null) {
      const b = [...board];
      b[i] = humanIdx;
      if (findWin(b)?.winner === humanIdx) return i;
    }
  }
  if (board[4] === null) return 4;
  const order = [0, 2, 6, 8, 1, 3, 5, 7].filter((i) => board[i] === null);
  return order[0] ?? null;
}

export function maybeRunBotTurn(session, { onCommitState }) {
  if (!session || session.status !== "active") return;
  const st = session.state;
  if (!st || st.winnerIndex !== null) return;
  const currentPlayer = session.players?.[st.turnIndex];

  if (st.roundWinner !== null) {
    // Auto advance round if host has bot opponent
    return;
  }

  if (!currentPlayer?.isBot) return;
  const cell = computeBotCell(st.board, st.turnIndex);
  if (cell === null) return;

  const res = applyCellMove(st, st.turnIndex, cell);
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
  const st = session.state || initState(session.players);
  const myIndex = session.players.findIndex((p) => p.uid === currentUser.uid);
  const isActive = session.status === "active";
  const isMyTurn = isActive && myIndex === st.turnIndex && st.roundWinner === null && st.winnerIndex === null;
  const scores = st.scores || [0, 0];

  const symbols = ["✕", "◯"];
  const p0Name = session.players[0]?.name || "Player 1";
  const p1Name = session.players[1]?.name || "Waiting...";

  let statusMsg = "Waiting for opponent to join...";
  if (st.winnerIndex === "draw") statusMsg = "Match Draw! Well played 🤝";
  else if (st.winnerIndex === 0 || st.winnerIndex === 1) {
    statusMsg = `🏆 ${session.players[st.winnerIndex]?.name || "Winner"} wins Best-of-3!`;
  } else if (st.roundWinner !== null) {
    statusMsg = st.roundWinner === "draw"
      ? `Round ${st.round} Draw! Ready for next round`
      : `${session.players[st.roundWinner]?.name} won Round ${st.round}!`;
  } else if (isActive) {
    statusMsg = isMyTurn ? `Your Turn (${symbols[myIndex]})` : `${session.players[st.turnIndex]?.name}'s Turn (${symbols[st.turnIndex]})`;
  }

  containerEl.innerHTML = `
    <div class="w-full max-w-sm mx-auto flex flex-col items-center gap-4">
      <!-- Round & Best-of-3 Scoreboard -->
      <div class="w-full bg-white dark:bg-gray-800 rounded-2xl p-3 shadow-sm border border-gray-100 dark:border-gray-700 flex items-center justify-between text-xs font-bold">
        <div class="flex items-center gap-1.5 ${st.turnIndex === 0 ? 'text-pink-500' : 'text-gray-600 dark:text-gray-300'}">
          <span class="text-base font-black">✕</span>
          <span class="truncate max-w-[90px]">${escapeHtml(p0Name)}</span>
          <span class="bg-pink-100 dark:bg-pink-950/50 text-pink-600 dark:text-pink-300 px-2 py-0.5 rounded-full">${scores[0]}</span>
        </div>
        <span class="text-[10px] uppercase tracking-wider text-gray-400">Rd ${st.round}/3</span>
        <div class="flex items-center gap-1.5 ${st.turnIndex === 1 ? 'text-sky-500' : 'text-gray-600 dark:text-gray-300'}">
          <span class="bg-sky-100 dark:bg-sky-950/50 text-sky-600 dark:text-sky-300 px-2 py-0.5 rounded-full">${scores[1]}</span>
          <span class="truncate max-w-[90px]">${escapeHtml(p1Name)}</span>
          <span class="text-base font-black">◯</span>
        </div>
      </div>

      <div class="text-sm font-black text-center ${isMyTurn ? 'text-pink-500 animate-pulse' : 'text-gray-700 dark:text-gray-200'}">
        ${escapeHtml(statusMsg)}
      </div>

      <!-- 3x3 Board -->
      <div class="grid grid-cols-3 gap-2.5 w-72 h-72 bg-gray-200 dark:bg-gray-800 p-3 rounded-3xl shadow-inner border border-gray-200 dark:border-gray-700">
        ${st.board.map((val, idx) => {
          const isWin = (st.winLine || []).includes(idx);
          const isLast = st.lastMove === idx;
          let symHtml = "";
          if (val === 0) symHtml = `<span class="text-pink-500 text-5xl font-black drop-shadow-sm">✕</span>`;
          else if (val === 1) symHtml = `<span class="text-sky-500 text-4xl font-black drop-shadow-sm">◯</span>`;
          return `
            <button type="button" data-ttt-cell="${idx}" ${val !== null || !isMyTurn ? "disabled" : ""}
              class="rounded-2xl flex items-center justify-center transition active:scale-95 shadow-sm border-2 ${
                isWin
                  ? "bg-emerald-100 dark:bg-emerald-900/50 border-emerald-400 scale-[1.03]"
                  : isLast
                  ? "bg-white dark:bg-gray-700 border-pink-300 dark:border-pink-600"
                  : "bg-white dark:bg-gray-900 border-transparent hover:border-pink-200"
              }">
              ${symHtml}
            </button>
          `;
        }).join("")}
      </div>

      ${st.roundWinner !== null && st.winnerIndex === null ? `
        <button type="button" id="ttt-next-round-btn" class="bg-gradient-to-r from-pink-500 to-orange-400 text-white font-bold px-6 py-2.5 rounded-full shadow-lg active:scale-95 transition text-sm">
          Start Round ${st.round + 1} →
        </button>
      ` : ""}
    </div>
  `;

  containerEl.querySelectorAll("[data-ttt-cell]").forEach((btn) => {
    btn.onclick = () => {
      if (!isMyTurn) return;
      const idx = Number(btn.dataset.tttCell);
      triggerHaptic([12]);
      const res = applyCellMove(st, myIndex, idx);
      if (!res) return;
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

  const nextBtn = containerEl.querySelector("#ttt-next-round-btn");
  if (nextBtn) {
    nextBtn.onclick = () => {
      const nextStarter = (st.round % 2);
      onCommitState({
        state: {
          ...st,
          board: Array(9).fill(null),
          round: st.round + 1,
          roundWinner: null,
          winLine: [],
          lastMove: null,
          turnIndex: nextStarter
        },
        status: "active"
      });
    };
  }
}
