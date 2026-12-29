// =========================================================
// Telugu Connect - Truth or Dare / This-or-That Live
// =========================================================

import { TRUTH_DARE_PROMPTS } from "../utils/gameCatalog.js";
import { escapeHtml, triggerHaptic } from "../utils/helpers.js";

export function initState() {
  return {
    vibe: "chill", // 'chill' | 'funny' | 'flirty'
    turnIndex: 0,
    roundCount: 1,
    currentPrompt: null, // { type: 'truth' | 'dare' | 'thisOrThat', text: string, targetIndex: number }
    history: []
  };
}

export function syncPlayersState(state) {
  return state || initState();
}

function pickPrompt(vibe, type) {
  const deck = TRUTH_DARE_PROMPTS[vibe] || TRUTH_DARE_PROMPTS.chill;
  const arr = deck[type] || deck.truth;
  return arr[Math.floor(Math.random() * arr.length)];
}

export function maybeRunBotTurn(session, { onCommitState }) {
  if (!session || session.status !== "active") return;
  const st = session.state || initState();
  const curPlayer = session.players?.[st.turnIndex];
  if (!curPlayer?.isBot) return;

  if (!st.currentPrompt) {
    const types = ["truth", "dare", "thisOrThat"];
    const t = types[Math.floor(Math.random() * types.length)];
    onCommitState({
      state: {
        ...st,
        currentPrompt: {
          type: t,
          text: pickPrompt(st.vibe, t),
          targetIndex: st.turnIndex
        }
      },
      status: "active"
    });
  } else {
    const nextTurn = (st.turnIndex + 1) % session.players.length;
    onCommitState({
      state: {
        ...st,
        turnIndex: nextTurn,
        roundCount: (st.roundCount || 1) + 1,
        currentPrompt: null
      },
      status: "active"
    });
  }
}

export function renderGame(containerEl, session, currentUser, { onCommitState }) {
  const st = session.state || initState();
  const players = session.players || [];
  const myIndex = players.findIndex((p) => p.uid === currentUser.uid);
  const isActive = session.status === "active";
  const targetPlayer = players[st.turnIndex] || players[0];
  const isMyTurn = isActive && myIndex === st.turnIndex;

  const typeBadge = st.currentPrompt?.type === "dare"
    ? { label: "🔥 DARE", cls: "bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-300" }
    : st.currentPrompt?.type === "thisOrThat"
    ? { label: "⚡ THIS OR THAT", cls: "bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-300" }
    : { label: "💬 TRUTH", cls: "bg-sky-100 dark:bg-sky-950/50 text-sky-600 dark:text-sky-300" };

  containerEl.innerHTML = `
    <div class="w-full max-w-sm mx-auto flex flex-col gap-3">
      <!-- Vibe Deck Selector -->
      <div class="flex gap-1.5 bg-white dark:bg-gray-800 p-1.5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
        ${[
          { id: "chill", label: "Chill 🌿" },
          { id: "funny", label: "Funny 😂" },
          { id: "flirty", label: "Flirty 😉" }
        ].map((v) => `
          <button type="button" data-td-vibe="${v.id}" class="flex-1 py-2 rounded-xl text-xs font-bold transition ${
            st.vibe === v.id
              ? "bg-gradient-to-r from-orange-500 to-pink-500 text-white shadow"
              : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
          }">${v.label}</button>
        `).join("")}
      </div>

      <!-- Active Player & Prompt Card -->
      <div class="bg-white dark:bg-gray-800 rounded-3xl p-6 shadow-xl border border-gray-100 dark:border-gray-700 text-center space-y-4">
        <div class="flex items-center justify-between text-xs font-bold text-gray-400">
          <span>Round ${st.roundCount || 1}</span>
          <span>Turn: <strong class="text-pink-500">${escapeHtml(targetPlayer?.name || "Player")}</strong></span>
        </div>

        ${st.currentPrompt ? `
          <span class="inline-block px-3.5 py-1 rounded-full text-xs font-black ${typeBadge.cls}">${typeBadge.label}</span>
          <p class="text-lg font-black text-gray-800 dark:text-white leading-relaxed py-2">
            "${escapeHtml(st.currentPrompt.text)}"
          </p>
          <p class="text-xs text-gray-400">Answer or complete it in chat / voice note, then tap Done!</p>
          ${isActive ? `
            <div class="flex gap-2 pt-2">
              <button type="button" id="td-reroll-btn" class="w-1/3 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 font-bold py-3 rounded-xl text-xs active:scale-95 transition">
                Re-spin 🔄
              </button>
              <button type="button" id="td-next-btn" class="w-2/3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-bold py-3 rounded-xl text-xs shadow-lg active:scale-95 transition">
                Done · Next Player →
              </button>
            </div>
          ` : ""}
        ` : `
          <div class="w-16 h-16 rounded-full bg-gradient-to-tr from-orange-500 to-pink-500 text-white flex items-center justify-center text-3xl mx-auto shadow-lg">
            🍾
          </div>
          <h3 class="text-lg font-black text-gray-800 dark:text-white">
            ${isActive
              ? (isMyTurn ? "Pick Truth, Dare, or Spin!" : `Waiting for ${escapeHtml(targetPlayer?.name)} to pick...`)
              : "Waiting for opponent to join..."}
          </h3>
          ${isActive ? `
            <div class="grid grid-cols-3 gap-2 pt-2">
              <button type="button" data-td-pick="truth" class="bg-sky-500 text-white font-bold py-3 rounded-2xl text-xs shadow active:scale-95 transition">
                💬 Truth
              </button>
              <button type="button" data-td-pick="dare" class="bg-rose-500 text-white font-bold py-3 rounded-2xl text-xs shadow active:scale-95 transition">
                🔥 Dare
              </button>
              <button type="button" data-td-pick="thisOrThat" class="bg-amber-500 text-white font-bold py-3 rounded-2xl text-xs shadow active:scale-95 transition">
                ⚡ Choice
              </button>
            </div>
          ` : ""}
        `}
      </div>
    </div>
  `;

  containerEl.querySelectorAll("[data-td-vibe]").forEach((btn) => {
    btn.onclick = () => {
      onCommitState({ state: { ...st, vibe: btn.dataset.tdVibe }, status: session.status });
    };
  });

  containerEl.querySelectorAll("[data-td-pick]").forEach((btn) => {
    btn.onclick = () => {
      if (!isActive) return;
      const type = btn.dataset.tdPick;
      triggerHaptic([12]);
      onCommitState({
        state: {
          ...st,
          currentPrompt: { type, text: pickPrompt(st.vibe, type), targetIndex: st.turnIndex }
        },
        status: "active"
      });
    };
  });

  const rerollBtn = containerEl.querySelector("#td-reroll-btn");
  if (rerollBtn && st.currentPrompt) {
    rerollBtn.onclick = () => {
      triggerHaptic([12]);
      onCommitState({
        state: {
          ...st,
          currentPrompt: {
            ...st.currentPrompt,
            text: pickPrompt(st.vibe, st.currentPrompt.type)
          }
        },
        status: "active"
      });
    };
  }

  const nextBtn = containerEl.querySelector("#td-next-btn");
  if (nextBtn) {
    nextBtn.onclick = () => {
      triggerHaptic([12]);
      const nextTurn = (st.turnIndex + 1) % players.length;
      onCommitState({
        state: {
          ...st,
          turnIndex: nextTurn,
          roundCount: (st.roundCount || 1) + 1,
          currentPrompt: null
        },
        status: "active"
      });
    };
  }
}
