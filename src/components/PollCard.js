// =========================================================
// Telugu Connect - Daily Poll Card Helper
// =========================================================

import { escapeHtml, triggerHaptic } from "../utils/helpers.js";
import { castPollVote } from "../services/pollService.js";

export function renderPollCardHtml(poll, state) {
  if (!poll) return '';
  const { votesA = 0, votesB = 0, total = 0, userVote = null } = state || {};
  const hasVoted = userVote === 'A' || userVote === 'B';
  const pctA = total > 0 ? Math.round((votesA / total) * 100) : 50;
  const pctB = total > 0 ? 100 - pctA : 50;

  return `
    <div id="daily-poll-card" class="bg-white dark:bg-gray-800 w-full rounded-3xl p-5 shadow-xl border border-pink-100 dark:border-gray-700">
      <div class="flex items-center justify-between mb-2">
        <span class="bg-gradient-to-r from-pink-500 to-orange-400 text-white text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-sm">
          Daily Telugu Poll 🔥
        </span>
        <span class="text-[11px] font-semibold text-gray-400" id="poll-total-votes">
          ${hasVoted ? `${total} vote${total === 1 ? '' : 's'}` : 'Tap to vote'}
        </span>
      </div>

      <h3 class="text-base font-black text-gray-800 dark:text-white mb-3.5">${escapeHtml(poll.question)}</h3>

      <div class="space-y-2.5">
        <button type="button" data-poll-option="A" class="w-full relative overflow-hidden rounded-2xl border-2 p-3 text-left transition active:scale-[0.98] ${
          userVote === 'A'
            ? 'border-pink-500 bg-pink-50/70 dark:bg-pink-950/30'
            : 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40 hover:border-pink-300'
        }">
          ${hasVoted ? `<div class="absolute inset-y-0 left-0 bg-pink-500/15 dark:bg-pink-500/25 transition-all duration-500" style="width: ${pctA}%"></div>` : ''}
          <div class="relative flex items-center justify-between gap-2 text-xs font-bold text-gray-800 dark:text-white">
            <span>${escapeHtml(poll.optionA)} ${userVote === 'A' ? '✓' : ''}</span>
            ${hasVoted ? `<span class="text-pink-600 dark:text-pink-300 font-black">${pctA}%</span>` : ''}
          </div>
        </button>

        <button type="button" data-poll-option="B" class="w-full relative overflow-hidden rounded-2xl border-2 p-3 text-left transition active:scale-[0.98] ${
          userVote === 'B'
            ? 'border-orange-400 bg-orange-50/70 dark:bg-orange-950/30'
            : 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40 hover:border-orange-300'
        }">
          ${hasVoted ? `<div class="absolute inset-y-0 left-0 bg-orange-400/20 dark:bg-orange-500/25 transition-all duration-500" style="width: ${pctB}%"></div>` : ''}
          <div class="relative flex items-center justify-between gap-2 text-xs font-bold text-gray-800 dark:text-white">
            <span>${escapeHtml(poll.optionB)} ${userVote === 'B' ? '✓' : ''}</span>
            ${hasVoted ? `<span class="text-orange-500 dark:text-orange-300 font-black">${pctB}%</span>` : ''}
          </div>
        </button>
      </div>
    </div>
  `;
}

export function bindPollCardEvents(containerEl, poll, uid, onVoted) {
  const card = containerEl?.querySelector('#daily-poll-card');
  if (!card || !poll) return;

  card.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-poll-option]');
    if (!btn) return;
    const option = btn.dataset.pollOption;
    triggerHaptic([12]);

    card.querySelectorAll('[data-poll-option]').forEach((b) => { b.disabled = true; });
    const nextState = await castPollVote(poll.dateKey, uid, option);
    if (onVoted) onVoted(nextState);
  });
}
