// =========================================================
// Telugu Connect - Full Rules Chess Engine (2 Players)
// =========================================================

import { escapeHtml, triggerHaptic } from "../utils/helpers.js";

const INITIAL_BOARD = [
  "bR", "bN", "bB", "bQ", "bK", "bB", "bN", "bR",
  "bP", "bP", "bP", "bP", "bP", "bP", "bP", "bP",
  null, null, null, null, null, null, null, null,
  null, null, null, null, null, null, null, null,
  null, null, null, null, null, null, null, null,
  null, null, null, null, null, null, null, null,
  "wP", "wP", "wP", "wP", "wP", "wP", "wP", "wP",
  "wR", "wN", "wB", "wQ", "wK", "wB", "wN", "wR"
];

const PIECE_UNICODE = {
  wK: "♔", wQ: "♕", wR: "♖", wB: "♗", wN: "♘", wP: "♙",
  bK: "♚", bQ: "♛", bR: "♜", bB: "♝", bN: "♞", bP: "♟"
};

const PIECE_VALUE = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 100 };

export function initState() {
  return {
    board: [...INITIAL_BOARD],
    turn: "w", // 'w' (player 0) | 'b' (player 1)
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    ep: null, // En passant target square index
    capturedW: [],
    capturedB: [],
    lastFrom: null,
    lastTo: null,
    inCheck: false,
    winnerIndex: null, // null | 0 | 1 | 'draw'
    resultText: ""
  };
}

export function syncPlayersState(state) {
  return state || initState();
}

function colorOf(p) {
  return p ? p[0] : null;
}

function typeOf(p) {
  return p ? p[1] : null;
}

function isInside(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function isSquareAttacked(board, sq, byColor) {
  const tr = Math.floor(sq / 8);
  const tc = sq % 8;

  // Pawns
  const pawnDir = byColor === "w" ? 1 : -1; // Attacker comes from tr + pawnDir
  for (const dc of [-1, 1]) {
    const r = tr + pawnDir;
    const c = tc + dc;
    if (isInside(r, c) && board[r * 8 + c] === `${byColor}P`) return true;
  }

  // Knights
  const knightSteps = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  for (const [dr, dc] of knightSteps) {
    const r = tr + dr;
    const c = tc + dc;
    if (isInside(r, c) && board[r * 8 + c] === `${byColor}N`) return true;
  }

  // King
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const r = tr + dr;
      const c = tc + dc;
      if (isInside(r, c) && board[r * 8 + c] === `${byColor}K`) return true;
    }
  }

  // Orthogonal rays (R / Q)
  for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    let r = tr + dr;
    let c = tc + dc;
    while (isInside(r, c)) {
      const p = board[r * 8 + c];
      if (p) {
        if (colorOf(p) === byColor && (typeOf(p) === "R" || typeOf(p) === "Q")) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Diagonal rays (B / Q)
  for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    let r = tr + dr;
    let c = tc + dc;
    while (isInside(r, c)) {
      const p = board[r * 8 + c];
      if (p) {
        if (colorOf(p) === byColor && (typeOf(p) === "B" || typeOf(p) === "Q")) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return false;
}

function findKing(board, color) {
  return board.findIndex((p) => p === `${color}K`);
}

function generatePseudoMoves(board, from, turn, castling, ep) {
  const piece = board[from];
  if (!piece || colorOf(piece) !== turn) return [];
  const t = typeOf(piece);
  const r = Math.floor(from / 8);
  const c = from % 8;
  const opp = turn === "w" ? "b" : "w";
  const moves = [];

  if (t === "P") {
    const dir = turn === "w" ? -1 : 1;
    const startRow = turn === "w" ? 6 : 1;
    const promoRow = turn === "w" ? 0 : 7;

    if (isInside(r + dir, c) && !board[(r + dir) * 8 + c]) {
      const to = (r + dir) * 8 + c;
      moves.push({ from, to, isPromo: (r + dir) === promoRow });
      if (r === startRow && !board[(r + dir * 2) * 8 + c]) {
        moves.push({ from, to: (r + dir * 2) * 8 + c, epSet: to });
      }
    }
    for (const dc of [-1, 1]) {
      const nr = r + dir;
      const nc = c + dc;
      if (!isInside(nr, nc)) continue;
      const to = nr * 8 + nc;
      const target = board[to];
      if (target && colorOf(target) === opp) {
        moves.push({ from, to, isPromo: nr === promoRow });
      } else if (ep !== null && to === ep) {
        moves.push({ from, to, isEnPassant: true });
      }
    }
  } else if (t === "N") {
    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (!isInside(nr, nc)) continue;
      const to = nr * 8 + nc;
      if (colorOf(board[to]) !== turn) moves.push({ from, to });
    }
  } else if (t === "B" || t === "R" || t === "Q") {
    const rays = t === "B"
      ? [[1, 1], [1, -1], [-1, 1], [-1, -1]]
      : t === "R"
      ? [[1, 0], [-1, 0], [0, 1], [0, -1]]
      : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (const [dr, dc] of rays) {
      let nr = r + dr;
      let nc = c + dc;
      while (isInside(nr, nc)) {
        const to = nr * 8 + nc;
        const p = board[to];
        if (!p) {
          moves.push({ from, to });
        } else {
          if (colorOf(p) === opp) moves.push({ from, to });
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (t === "K") {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (!isInside(nr, nc)) continue;
        const to = nr * 8 + nc;
        if (colorOf(board[to]) !== turn) moves.push({ from, to });
      }
    }
    // Castling
    if (!isSquareAttacked(board, from, opp)) {
      if (turn === "w" && from === 60) {
        if (castling.wK && !board[61] && !board[62] && board[63] === "wR" &&
            !isSquareAttacked(board, 61, "b") && !isSquareAttacked(board, 62, "b")) {
          moves.push({ from: 60, to: 62, castle: "wK" });
        }
        if (castling.wQ && !board[59] && !board[58] && !board[57] && board[56] === "wR" &&
            !isSquareAttacked(board, 59, "b") && !isSquareAttacked(board, 58, "b")) {
          moves.push({ from: 60, to: 58, castle: "wQ" });
        }
      } else if (turn === "b" && from === 4) {
        if (castling.bK && !board[5] && !board[6] && board[7] === "bR" &&
            !isSquareAttacked(board, 5, "w") && !isSquareAttacked(board, 6, "w")) {
          moves.push({ from: 4, to: 6, castle: "bK" });
        }
        if (castling.bQ && !board[3] && !board[2] && !board[1] && board[0] === "bR" &&
            !isSquareAttacked(board, 3, "w") && !isSquareAttacked(board, 2, "w")) {
          moves.push({ from: 4, to: 2, castle: "bQ" });
        }
      }
    }
  }
  return moves;
}

function executeOnBoard(board, move, castling, promoPiece = "Q") {
  const nb = [...board];
  const nc = { ...castling };
  const moved = nb[move.from];
  const turn = colorOf(moved);
  let captured = nb[move.to];

  nb[move.to] = move.isPromo ? `${turn}${promoPiece}` : moved;
  nb[move.from] = null;

  if (move.isEnPassant) {
    const capSq = (turn === "w" ? Math.floor(move.to / 8) + 1 : Math.floor(move.to / 8) - 1) * 8 + (move.to % 8);
    captured = nb[capSq];
    nb[capSq] = null;
  }

  if (move.castle === "wK") { nb[61] = "wR"; nb[63] = null; }
  if (move.castle === "wQ") { nb[59] = "wR"; nb[56] = null; }
  if (move.castle === "bK") { nb[5] = "bR"; nb[7] = null; }
  if (move.castle === "bQ") { nb[3] = "bR"; nb[0] = null; }

  if (moved === "wK") { nc.wK = false; nc.wQ = false; }
  if (moved === "bK") { nc.bK = false; nc.bQ = false; }
  if (move.from === 63 || move.to === 63) nc.wK = false;
  if (move.from === 56 || move.to === 56) nc.wQ = false;
  if (move.from === 7 || move.to === 7) nc.bK = false;
  if (move.from === 0 || move.to === 0) nc.bQ = false;

  return { board: nb, castling: nc, ep: move.epSet ?? null, captured };
}

function getAllLegalMoves(state) {
  const moves = [];
  const opp = state.turn === "w" ? "b" : "w";
  for (let i = 0; i < 64; i++) {
    if (colorOf(state.board[i]) !== state.turn) continue;
    const pseudo = generatePseudoMoves(state.board, i, state.turn, state.castling, state.ep);
    for (const m of pseudo) {
      const { board: nb } = executeOnBoard(state.board, m, state.castling);
      const kSq = findKing(nb, state.turn);
      if (kSq >= 0 && !isSquareAttacked(nb, kSq, opp)) {
        moves.push(m);
      }
    }
  }
  return moves;
}

function isInsufficientMaterial(board) {
  const pieces = board.filter(Boolean);
  if (pieces.length <= 2) return true;
  if (pieces.length === 3 && pieces.some((p) => typeOf(p) === "N" || typeOf(p) === "B")) return true;
  return false;
}

function applyChessMove(state, move, promoPiece = "Q") {
  const { board, castling, ep, captured } = executeOnBoard(state.board, move, state.castling, promoPiece);
  const nextTurn = state.turn === "w" ? "b" : "w";
  const oppOfNext = state.turn;

  const capturedW = [...(state.capturedW || [])];
  const capturedB = [...(state.capturedB || [])];
  if (captured) {
    if (colorOf(captured) === "w") capturedB.push(captured);
    else capturedW.push(captured);
  }

  const nextState = {
    board,
    turn: nextTurn,
    castling,
    ep,
    capturedW,
    capturedB,
    lastFrom: move.from,
    lastTo: move.to,
    inCheck: false,
    winnerIndex: null,
    resultText: ""
  };

  const kingSq = findKing(board, nextTurn);
  const inCheck = kingSq >= 0 && isSquareAttacked(board, kingSq, oppOfNext);
  nextState.inCheck = inCheck;

  const nextLegal = getAllLegalMoves(nextState);
  if (nextLegal.length === 0) {
    if (inCheck) {
      nextState.winnerIndex = state.turn === "w" ? 0 : 1;
      nextState.resultText = "Checkmate!";
    } else {
      nextState.winnerIndex = "draw";
      nextState.resultText = "Stalemate Draw!";
    }
  } else if (isInsufficientMaterial(board)) {
    nextState.winnerIndex = "draw";
    nextState.resultText = "Draw (Insufficient Material)";
  }

  return nextState;
}

function evaluateBoard(board, forColor) {
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p) continue;
    const val = PIECE_VALUE[typeOf(p)] || 0;
    const r = Math.floor(i / 8);
    const c = i % 8;
    const centerBonus = (3.5 - Math.abs(3.5 - r)) * 0.05 + (3.5 - Math.abs(3.5 - c)) * 0.05;
    score += (colorOf(p) === forColor ? 1 : -1) * (val + centerBonus);
  }
  return score;
}

function chooseBotChessMove(state) {
  const legal = getAllLegalMoves(state);
  if (legal.length === 0) return null;
  const botColor = state.turn;
  let bestScore = -99999;
  let bestMoves = [];

  for (const m of legal) {
    const st1 = applyChessMove(state, m, "Q");
    let score;
    if (st1.winnerIndex !== null && st1.winnerIndex !== "draw") {
      score = 9999;
    } else {
      // 1-ply opponent reply lookahead
      const oppLegal = getAllLegalMoves(st1);
      let worstReply = 99999;
      if (oppLegal.length === 0) {
        worstReply = 0;
      } else {
        for (const om of oppLegal) {
          const st2 = applyChessMove(st1, om, "Q");
          const ev = st2.winnerIndex !== null && st2.winnerIndex !== "draw" ? -9000 : evaluateBoard(st2.board, botColor);
          if (ev < worstReply) worstReply = ev;
        }
      }
      score = worstReply;
    }
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [m];
    } else if (Math.abs(score - bestScore) < 0.02) {
      bestMoves.push(m);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

export function maybeRunBotTurn(session, { onCommitState }) {
  if (!session || session.status !== "active") return;
  const st = syncPlayersState(session.state);
  if (st.winnerIndex !== null) return;
  const turnIdx = st.turn === "w" ? 0 : 1;
  const p = session.players?.[turnIdx];
  if (!p?.isBot) return;

  const move = chooseBotChessMove(st);
  if (!move) return;
  const nextState = applyChessMove(st, move, "Q");
  const finished = nextState.winnerIndex !== null;
  const winnerUid = nextState.winnerIndex === 0 || nextState.winnerIndex === 1
    ? session.players[nextState.winnerIndex]?.uid
    : (nextState.winnerIndex === "draw" ? "draw" : null);

  onCommitState({
    state: nextState,
    status: finished ? "finished" : "active",
    winnerUid
  });
}

// Local UI state per game
let uiSelectedSq = null;
let uiPendingPromoMove = null;
let uiLastGameId = null;

export function renderGame(containerEl, session, currentUser, { onCommitState }) {
  const gId = session.gameId || session.id;
  if (uiLastGameId !== gId) {
    uiLastGameId = gId;
    uiSelectedSq = null;
    uiPendingPromoMove = null;
  }

  const st = syncPlayersState(session.state);
  const myIndex = session.players.findIndex((p) => p.uid === currentUser.uid);
  const myColor = myIndex === 1 ? "b" : "w";
  const isActive = session.status === "active";
  const turnIndex = st.turn === "w" ? 0 : 1;
  const isMyTurn = isActive && myIndex === turnIndex && st.winnerIndex === null;

  const legalMoves = isMyTurn ? getAllLegalMoves(st) : [];
  if (uiSelectedSq !== null && !legalMoves.some((m) => m.from === uiSelectedSq)) {
    uiSelectedSq = null;
  }
  const selectedTargets = new Map();
  if (uiSelectedSq !== null) {
    legalMoves.filter((m) => m.from === uiSelectedSq).forEach((m) => selectedTargets.set(m.to, m));
  }

  const flipBoard = myColor === "b";
  let squaresHtml = "";
  for (let vr = 0; vr < 8; vr++) {
    for (let vc = 0; vc < 8; vc++) {
      const r = flipBoard ? 7 - vr : vr;
      const c = flipBoard ? 7 - vc : vc;
      const idx = r * 8 + c;
      const isLight = (r + c) % 2 === 0;
      const piece = st.board[idx];
      const isSelected = uiSelectedSq === idx;
      const isTarget = selectedTargets.has(idx);
      const isLast = st.lastFrom === idx || st.lastTo === idx;
      const isKingInCheck = st.inCheck && piece === `${st.turn}K`;

      let bg = isLight ? "bg-[#f0d9b5]" : "bg-[#b58863]";
      if (isKingInCheck) bg = "bg-red-500/85";
      else if (isSelected) bg = "bg-yellow-300";
      else if (isLast) bg = isLight ? "bg-[#cdd26a]" : "bg-[#aaa23a]";

      const pieceColorClass = piece && colorOf(piece) === "w"
        ? "text-white drop-shadow-[0_1.5px_1.5px_rgba(0,0,0,0.85)]"
        : "text-gray-900 drop-shadow-[0_1px_0.5px_rgba(255,255,255,0.4)]";

      squaresHtml += `
        <button type="button" data-chess-sq="${idx}"
          class="aspect-square flex items-center justify-center relative select-none ${bg} transition-colors">
          ${isTarget && !piece ? '<span class="w-3 h-3 rounded-full bg-black/25 pointer-events-none"></span>' : ""}
          ${isTarget && piece ? '<span class="absolute inset-0.5 rounded-full border-4 border-black/30 pointer-events-none"></span>' : ""}
          ${piece ? `<span class="text-2xl sm:text-3xl leading-none font-bold ${pieceColorClass}">${PIECE_UNICODE[piece]}</span>` : ""}
        </button>
      `;
    }
  }

  let statusText = "Waiting for opponent...";
  if (st.winnerIndex === "draw") statusText = st.resultText || "Draw Game 🤝";
  else if (st.winnerIndex === 0 || st.winnerIndex === 1) {
    statusText = `🏆 ${session.players[st.winnerIndex]?.name} wins by ${st.resultText || "Checkmate"}!`;
  } else if (isActive) {
    const checkSuffix = st.inCheck ? " · CHECK!" : "";
    statusText = isMyTurn
      ? `Your Turn (${myColor === "w" ? "White" : "Black"})${checkSuffix}`
      : `${session.players[turnIndex]?.name}'s Turn (${st.turn === "w" ? "White" : "Black"})${checkSuffix}`;
  }

  const topPlayer = flipBoard ? session.players[0] : session.players[1];
  const botPlayer = flipBoard ? session.players[1] : session.players[0];
  const topCaps = flipBoard ? st.capturedW : st.capturedB;
  const botCaps = flipBoard ? st.capturedB : st.capturedW;

  containerEl.innerHTML = `
    <div class="w-full max-w-sm mx-auto flex flex-col items-center gap-2">
      <!-- Top Player + Captures -->
      <div class="w-full flex items-center justify-between px-2 py-1 text-xs font-bold">
        <span class="truncate max-w-[130px] text-gray-700 dark:text-gray-200">${escapeHtml(topPlayer?.name || "Opponent")}</span>
        <span class="text-sm tracking-tight text-gray-700 dark:text-gray-200">${(topCaps || []).map((p) => PIECE_UNICODE[p]).join("")}</span>
      </div>

      <div class="text-xs font-black text-center px-3 py-1 rounded-full ${
        st.inCheck ? "bg-red-500 text-white" : isMyTurn ? "bg-pink-500 text-white" : "bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200"
      }">
        ${escapeHtml(statusText)}
      </div>

      ${uiPendingPromoMove ? `
        <div class="w-full bg-white dark:bg-gray-800 rounded-2xl p-2 shadow-lg border border-pink-400 flex items-center justify-around">
          <span class="text-xs font-bold text-pink-500">Promote:</span>
          ${["Q", "R", "B", "N"].map((pr) => `
            <button type="button" data-chess-promo="${pr}" class="w-10 h-10 rounded-xl bg-gray-100 dark:bg-gray-700 text-2xl font-bold hover:bg-pink-100 active:scale-90 transition">
              ${PIECE_UNICODE[`${myColor}${pr}`]}
            </button>
          `).join("")}
        </div>
      ` : ""}

      <!-- 8x8 Chess Board -->
      <div class="w-full max-w-[356px] aspect-square grid grid-cols-8 rounded-xl overflow-hidden shadow-2xl border-4 border-[#5c4033]">
        ${squaresHtml}
      </div>

      <!-- Bottom Player + Captures -->
      <div class="w-full flex items-center justify-between px-2 py-1 text-xs font-bold">
        <span class="truncate max-w-[130px] text-gray-700 dark:text-gray-200">${escapeHtml(botPlayer?.name || "You")}</span>
        <span class="text-sm tracking-tight text-gray-700 dark:text-gray-200">${(botCaps || []).map((p) => PIECE_UNICODE[p]).join("")}</span>
      </div>
    </div>
  `;

  const commitChosenMove = (move, promo = "Q") => {
    uiSelectedSq = null;
    uiPendingPromoMove = null;
    triggerHaptic([12]);
    const nextState = applyChessMove(st, move, promo);
    const finished = nextState.winnerIndex !== null;
    const winnerUid = nextState.winnerIndex === 0 || nextState.winnerIndex === 1
      ? session.players[nextState.winnerIndex]?.uid
      : (nextState.winnerIndex === "draw" ? "draw" : null);
    onCommitState({
      state: nextState,
      status: finished ? "finished" : "active",
      winnerUid
    });
  };

  containerEl.querySelectorAll("[data-chess-promo]").forEach((btn) => {
    btn.onclick = () => {
      if (!uiPendingPromoMove) return;
      commitChosenMove(uiPendingPromoMove, btn.dataset.chessPromo);
    };
  });

  containerEl.querySelectorAll("[data-chess-sq]").forEach((btn) => {
    btn.onclick = () => {
      if (!isMyTurn) return;
      const sq = Number(btn.dataset.chessSq);

      if (uiSelectedSq !== null && selectedTargets.has(sq)) {
        const move = selectedTargets.get(sq);
        if (move.isPromo) {
          uiPendingPromoMove = move;
          renderGame(containerEl, session, currentUser, { onCommitState });
          return;
        }
        commitChosenMove(move, "Q");
        return;
      }

      if (colorOf(st.board[sq]) === myColor) {
        uiSelectedSq = uiSelectedSq === sq ? null : sq;
        uiPendingPromoMove = null;
        renderGame(containerEl, session, currentUser, { onCommitState });
      } else if (uiSelectedSq !== null) {
        uiSelectedSq = null;
        renderGame(containerEl, session, currentUser, { onCommitState });
      }
    };
  });
}
