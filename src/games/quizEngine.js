// =========================================================
// Telugu Connect - Tollywood & Telugu Quiz Duel Engine
// =========================================================

import { TELUGU_QUIZ_BANK } from "../utils/gameCatalog.js";
import { escapeHtml, triggerHaptic } from "../utils/helpers.js";
import { updateQuizAnswerTx } from "../services/gameService.js";

const TOTAL_ROUNDS = 5;

export function initState() {
  const pool = Array.from({ length: TELUGU_QUIZ_BANK.length }, (_, i) => i);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return {
    qIndices: pool.slice(0, TOTAL_ROUNDS),
    round: 0,
    answers: {}, // { r0: { [uid]: { choice, pts } } }
    winnerUid: null
  };
}

export function syncPlayersState(state) {
  return state || initState();
}

function computeScores(st, players) {
  const scores = {};
  (players || []).forEach((p) => { scores[p.uid] = 0; });
  for (let r = 0; r < TOTAL_ROUNDS; r++) {
    const rAns = st.answers?.[`r${r}`] || {};
    Object.entries(rAns).forEach(([uid, obj]) => {
      scores[uid] = (scores[uid] || 0) + (Number(obj?.pts) || 0);
    });
  }
  return scores;
}

export function maybeRunBotTurn(session, { onCommitState }) {
  if (!session || session.status !== "active") return;
  const st = session.state;
  if (!st || st.round >= TOTAL_ROUNDS) return;

  const botPlayer = (session.players || []).find((p) => p.isBot);
  if (!botPlayer) return;

  const roundKey = `r${st.round}`;
  const roundAns = st.answers?.[roundKey] || {};
  if (roundAns[botPlayer.uid]) return;

  const qIdx = st.qIndices?.[st.round] ?? 0;
  const qObj = TELUGU_QUIZ_BANK[qIdx] || TELUGU_QUIZ_BANK[0];
  const right = Math.random() < 0.65;
  let choice = qObj.ans;
  if (!right) {
    const wrong = [0, 1, 2, 3].filter((x) => x !== qObj.ans);
    choice = wrong[Math.floor(Math.random() * wrong.length)];
  }
  const pts = choice === qObj.ans ? 10 : 0;

  const answers = { ...(st.answers || {}) };
  answers[roundKey] = { ...roundAns, [botPlayer.uid]: { choice, pts } };

  onCommitState({
    state: { ...st, answers },
    status: "active"
  });
}

export function renderGame(containerEl, session, currentUser, { onCommitState }) {
  const st = session.state || initState();
  const players = session.players || [];
  const scores = computeScores(st, players);
  const isFinished = session.status === "finished" || st.round >= TOTAL_ROUNDS;

  if (isFinished) {
    const sorted = [...players].sort((a, b) => (scores[b.uid] || 0) - (scores[a.uid] || 0));
    const top = sorted[0];
    const isTie = sorted.length > 1 && (scores[sorted[0].uid] || 0) === (scores[sorted[1].uid] || 0);

    containerEl.innerHTML = `
      <div class="w-full max-w-sm mx-auto bg-white dark:bg-gray-800 rounded-3xl p-5 shadow-xl border border-gray-100 dark:border-gray-700 text-center space-y-4">
        <div class="text-4xl">${isTie ? "🤝" : "🏆"}</div>
        <h3 class="text-xl font-black text-gray-800 dark:text-white">
          ${isTie ? "It's a Quiz Tie!" : `${escapeHtml(top?.name || "Winner")} Wins!`}
        </h3>
        <div class="space-y-2 text-left">
          ${sorted.map((p, idx) => `
            <div class="flex items-center justify-between px-3.5 py-2.5 rounded-2xl ${
              idx === 0 ? "bg-pink-50 dark:bg-pink-950/40 border border-pink-200 dark:border-pink-800" : "bg-gray-50 dark:bg-gray-900/50"
            }">
              <span class="font-bold text-sm text-gray-800 dark:text-white">${idx + 1}. ${escapeHtml(p.name)}</span>
              <span class="font-black text-sm text-pink-500">${scores[p.uid] || 0} pts</span>
            </div>
          `).join("")}
        </div>
      </div>
    `;
    return;
  }

  const qIdx = st.qIndices?.[st.round] ?? 0;
  const qObj = TELUGU_QUIZ_BANK[qIdx] || TELUGU_QUIZ_BANK[0];
  const roundKey = `r${st.round}`;
  const roundAns = st.answers?.[roundKey] || {};
  const myAnswer = roundAns[currentUser.uid];
  const allAnswered = session.status === "active" && players.length >= 2 && players.every((p) => roundAns[p.uid] !== undefined);
  const showReveal = allAnswered;

  containerEl.innerHTML = `
    <div class="w-full max-w-sm mx-auto flex flex-col gap-3">
      <!-- Scoreboard -->
      <div class="flex flex-wrap justify-center gap-1.5">
        ${players.map((p) => {
          const done = roundAns[p.uid] !== undefined;
          return `
            <div class="px-2.5 py-1 rounded-full text-[11px] font-bold border bg-white dark:bg-gray-800 ${
              done ? "border-emerald-400 text-emerald-600 dark:text-emerald-300" : "border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300"
            }">
              ${escapeHtml(p.name)}: <strong>${scores[p.uid] || 0}</strong> ${done ? "✓" : "⏳"}
            </div>
          `;
        }).join("")}
      </div>

      <!-- Question Card -->
      <div class="bg-white dark:bg-gray-800 rounded-3xl p-5 shadow-xl border border-gray-100 dark:border-gray-700 space-y-4">
        <div class="flex items-center justify-between text-xs font-black">
          <span class="bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-300 px-3 py-1 rounded-full">
            Question ${st.round + 1} / ${TOTAL_ROUNDS}
          </span>
          <span class="text-gray-400">${myAnswer ? "Locked In ✓" : "Pick Answer (+10 pts)"}</span>
        </div>

        <h3 class="text-base font-black text-gray-800 dark:text-white leading-snug">
          ${escapeHtml(qObj.q)}
        </h3>

        <div class="space-y-2.5">
          ${qObj.opts.map((opt, idx) => {
            const picked = myAnswer?.choice === idx;
            const isCorrect = idx === qObj.ans;
            let cls = "border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 text-gray-800 dark:text-gray-100 hover:border-violet-400";
            if (showReveal) {
              if (isCorrect) cls = "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300";
              else if (picked) cls = "border-red-500 bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-300";
            } else if (picked) {
              cls = "border-violet-500 bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-200";
            }

            return `
              <button type="button" data-quiz-opt="${idx}" ${myAnswer || session.status !== "active" ? "disabled" : ""}
                class="w-full p-3.5 rounded-2xl border-2 text-left text-xs font-bold transition active:scale-[0.98] flex items-center justify-between gap-2 ${cls}">
                <span>${escapeHtml(opt)}</span>
                ${showReveal && isCorrect ? '<span>✓</span>' : picked ? '<span>●</span>' : ''}
              </button>
            `;
          }).join("")}
        </div>

        ${session.status !== "active" ? `
          <p class="text-center text-xs text-amber-500 font-bold">Waiting for opponent to join before starting...</p>
        ` : showReveal ? `
          <button type="button" id="quiz-next-btn" class="w-full bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white font-bold py-3 rounded-2xl shadow-lg active:scale-95 transition text-sm">
            ${st.round + 1 >= TOTAL_ROUNDS ? "See Final Standings 🏆" : `Next Question (${st.round + 2}/${TOTAL_ROUNDS}) →`}
          </button>
        ` : myAnswer ? `
          <p class="text-center text-xs text-gray-400 font-semibold animate-pulse">Waiting for other player(s) to answer...</p>
        ` : ""}
      </div>
    </div>
  `;

  containerEl.querySelectorAll("[data-quiz-opt]").forEach((btn) => {
    btn.onclick = async () => {
      if (myAnswer || session.status !== "active") return;
      const choice = Number(btn.dataset.quizOpt);
      const pts = choice === qObj.ans ? 10 : 0;
      triggerHaptic([12]);
      await updateQuizAnswerTx(session.gameId || session.id, roundKey, currentUser.uid, { choice, pts });
    };
  });

  const nextBtn = containerEl.querySelector("#quiz-next-btn");
  if (nextBtn) {
    nextBtn.onclick = () => {
      const nextRound = st.round + 1;
      const finished = nextRound >= TOTAL_ROUNDS;
      let winnerUid = null;
      if (finished) {
        const sorted = [...players].sort((a, b) => (scores[b.uid] || 0) - (scores[a.uid] || 0));
        const tie = sorted.length > 1 && (scores[sorted[0].uid] || 0) === (scores[sorted[1].uid] || 0);
        winnerUid = tie ? "draw" : sorted[0]?.uid;
      }
      onCommitState({
        state: { ...st, round: nextRound },
        status: finished ? "finished" : "active",
        winnerUid
      });
    };
  }
}
