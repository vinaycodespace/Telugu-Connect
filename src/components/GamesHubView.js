// =========================================================
// Telugu Connect - Games Hub View Component
// =========================================================

import { GAMES_CATALOG, GAMES_BY_ID } from "../utils/gameCatalog.js";
import {
  findOrEnqueueRandomMatch,
  listenToQueueTicket,
  cancelQueueTicket,
  createGameSession,
  joinGameByCode
} from "../services/gameService.js";
import {
  buildInitialGameState,
  rebuildGameStateOnJoin
} from "../games/engineRegistry.js";
import { escapeHtml, showToast, triggerHaptic } from "../utils/helpers.js";

export class GamesHubView {
  constructor({ onOpenGame, onOpenFriendPicker }) {
    this.onOpenGame = onOpenGame;
    this.onOpenFriendPicker = onOpenFriendPicker;

    this.currentUser = null;
    this.blockedUids = [];
    this.activeCategory = "all";

    // Queue state
    this.activeTicketId = null;
    this.queueGameType = null;
    this.queueUnsub = null;
    this.queueTimer = null;
    this.queueSeconds = 0;

    this.initDOM();
  }

  initDOM() {
    this.gridEl = document.getElementById("games-catalog-grid");
    this.tabsWrap = document.getElementById("games-category-tabs");
    this.codeInput = document.getElementById("games-join-code-input");
    this.joinCodeBtn = document.getElementById("games-join-code-btn");

    this.queueBanner = document.getElementById("games-queue-banner");
    this.queueTitle = document.getElementById("games-queue-title");
    this.queueTimerEl = document.getElementById("games-queue-timer");
    this.queueBotBtn = document.getElementById("games-queue-bot-btn");
    this.queueCancelBtn = document.getElementById("games-queue-cancel-btn");

    if (this.tabsWrap) {
      this.tabsWrap.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-game-cat]");
        if (!btn) return;
        this.activeCategory = btn.dataset.gameCat;
        this.renderCategories();
        this.renderCatalog();
      });
    }

    if (this.joinCodeBtn) {
      this.joinCodeBtn.onclick = () => this.handleJoinByCode();
    }
    if (this.codeInput) {
      this.codeInput.onkeydown = (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          this.handleJoinByCode();
        }
      };
    }

    if (this.queueCancelBtn) {
      this.queueCancelBtn.onclick = () => this.cancelQueue();
    }
    if (this.queueBotBtn) {
      this.queueBotBtn.onclick = async () => {
        const gType = this.queueGameType;
        await this.cancelQueue(true);
        if (gType) await this.startBotGame(gType);
      };
    }

    if (this.gridEl) {
      this.gridEl.addEventListener("click", (e) => {
        const randomBtn = e.target.closest("[data-play-random]");
        if (randomBtn) {
          this.startRandomMatch(randomBtn.dataset.playRandom);
          return;
        }
        const friendBtn = e.target.closest("[data-play-friend]");
        if (friendBtn) {
          if (this.onOpenFriendPicker) {
            this.onOpenFriendPicker(friendBtn.dataset.playFriend);
          }
          return;
        }
        const botBtn = e.target.closest("[data-play-bot]");
        if (botBtn) {
          this.startBotGame(botBtn.dataset.playBot);
        }
      });
    }
  }

  load(currentUser, blockedUids = []) {
    this.currentUser = currentUser;
    this.blockedUids = blockedUids;
    this.renderCategories();
    this.renderCatalog();
  }

  renderCategories() {
    if (!this.tabsWrap) return;
    const cats = [
      { id: "all", label: "All Games 🎮" },
      { id: "board", label: "Board Classics 🎲" },
      { id: "quick", label: "Quick 1v1 ⚡" },
      { id: "party", label: "Quiz & Party 🔥" }
    ];
    this.tabsWrap.innerHTML = cats.map((c) => `
      <button type="button" data-game-cat="${c.id}" class="px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition border ${
        this.activeCategory === c.id
          ? "bg-gradient-to-r from-pink-500 to-orange-400 text-white border-transparent shadow-sm"
          : "bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700"
      }">
        ${c.label}
      </button>
    `).join("");
  }

  renderCatalog() {
    if (!this.gridEl) return;
    const items = this.activeCategory === "all"
      ? GAMES_CATALOG
      : GAMES_CATALOG.filter((g) => g.category === this.activeCategory);

    this.gridEl.innerHTML = items.map((g) => `
      <div class="bg-white dark:bg-gray-800 rounded-3xl p-4 shadow-md border border-gray-100 dark:border-gray-700 flex flex-col justify-between gap-3">
        <div>
          <div class="flex items-start justify-between gap-2 mb-2">
            <div class="flex items-center gap-2.5">
              <div class="w-11 h-11 rounded-2xl bg-gradient-to-br ${g.gradient} text-white flex items-center justify-center text-2xl shadow-sm shrink-0">
                ${g.emoji}
              </div>
              <div>
                <h3 class="font-black text-base text-gray-800 dark:text-white leading-tight">${escapeHtml(g.name)}</h3>
                <div class="flex items-center gap-1.5 mt-0.5">
                  <span class="text-[10px] font-extrabold bg-pink-50 dark:bg-pink-950/50 text-pink-600 dark:text-pink-300 px-2 py-0.5 rounded-full">${escapeHtml(g.playersLabel)}</span>
                  <span class="text-[10px] font-semibold text-gray-400">${escapeHtml(g.durationLabel)}</span>
                </div>
              </div>
            </div>
          </div>
          <p class="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">${escapeHtml(g.desc)}</p>
        </div>

        <div class="grid grid-cols-3 gap-1.5 pt-1">
          <button type="button" data-play-random="${escapeHtml(g.id)}" class="bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-bold py-2 px-2 rounded-xl text-[11px] shadow-sm active:scale-95 transition flex items-center justify-center gap-1">
            <span>🌐</span><span>Random</span>
          </button>
          <button type="button" data-play-friend="${escapeHtml(g.id)}" class="bg-gradient-to-r from-pink-500 to-orange-400 text-white font-bold py-2 px-2 rounded-xl text-[11px] shadow-sm active:scale-95 transition flex items-center justify-center gap-1">
            <span>👥</span><span>Friend</span>
          </button>
          <button type="button" data-play-bot="${escapeHtml(g.id)}" class="bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 font-bold py-2 px-2 rounded-xl text-[11px] active:scale-95 transition flex items-center justify-center gap-1">
            <span>🤖</span><span>Bot</span>
          </button>
        </div>
      </div>
    `).join("");
  }

  async handleJoinByCode() {
    if (!this.codeInput || !this.currentUser) return;
    const code = this.codeInput.value.trim().toUpperCase();
    if (!code) return showToast("Enter a 6-character room code", "warning");

    if (this.joinCodeBtn) {
      this.joinCodeBtn.disabled = true;
      this.joinCodeBtn.textContent = "Joining...";
    }
    try {
      const game = await joinGameByCode(code, this.currentUser, rebuildGameStateOnJoin);
      this.codeInput.value = "";
      showToast("Joined game room!");
      if (this.onOpenGame) this.onOpenGame(game.gameId || game.id);
    } catch (err) {
      showToast(err.message || "Could not join room code", "error");
    } finally {
      if (this.joinCodeBtn) {
        this.joinCodeBtn.disabled = false;
        this.joinCodeBtn.textContent = "Join Code";
      }
    }
  }

  async startBotGame(gameType) {
    if (!this.currentUser) return;
    triggerHaptic([12]);
    try {
      const meta = GAMES_BY_ID[gameType];
      const dummyPlayers = [
        { uid: this.currentUser.uid, name: this.currentUser.name },
        { uid: "bot_temp", name: "TeluguBot 🤖", isBot: true }
      ];
      const initialState = buildInitialGameState(gameType, dummyPlayers);
      const session = await createGameSession({
        gameType,
        mode: "bot",
        hostUser: this.currentUser,
        initialState,
        includeBot: true
      });
      showToast(`Started ${meta?.name || "Game"} vs Smart Bot!`);
      if (this.onOpenGame) this.onOpenGame(session.gameId);
    } catch (err) {
      showToast(err.message || "Could not start bot game. Check Firestore rules.", "error");
    }
  }

  async startRandomMatch(gameType) {
    if (!this.currentUser) return;
    await this.cancelQueue(true);

    triggerHaptic([12]);
    const meta = GAMES_BY_ID[gameType];
    this.queueGameType = gameType;
    this.queueSeconds = 0;

    if (this.queueBanner) this.queueBanner.classList.remove("hidden");
    if (this.queueTitle) this.queueTitle.textContent = `Finding random player for ${meta?.emoji || ""} ${meta?.name || gameType}...`;
    if (this.queueTimerEl) this.queueTimerEl.textContent = "0s";

    try {
      const res = await findOrEnqueueRandomMatch({
        gameType,
        currentUser: this.currentUser,
        blockedUids: this.blockedUids,
        buildInitialState: (gType, players) => buildInitialGameState(gType, players)
      });

      if (res.matched && res.game) {
        await this.cancelQueue(true);
        showToast("Random opponent found! 🎮");
        if (this.onOpenGame) this.onOpenGame(res.game.gameId);
        return;
      }

      this.activeTicketId = res.ticketId;
      this.queueTimer = setInterval(() => {
        this.queueSeconds++;
        if (this.queueTimerEl) this.queueTimerEl.textContent = `${this.queueSeconds}s`;
      }, 1000);

      this.queueUnsub = listenToQueueTicket(
        res.ticketId,
        async (matchedGameId) => {
          await this.cancelQueue(true);
          showToast("Opponent matched! Starting game 🎮");
          if (this.onOpenGame) this.onOpenGame(matchedGameId);
        },
        () => {
          this.cancelQueue(true);
          showToast("Matchmaking interrupted", "error");
        }
      );
    } catch (err) {
      await this.cancelQueue(true);
      showToast(err.message || "Matchmaking failed. Check Firestore rules.", "error");
    }
  }

  async cancelQueue(silent = false) {
    if (this.queueTimer) {
      clearInterval(this.queueTimer);
      this.queueTimer = null;
    }
    if (typeof this.queueUnsub === "function") {
      this.queueUnsub();
      this.queueUnsub = null;
    }
    const tid = this.activeTicketId;
    this.activeTicketId = null;
    if (this.queueBanner) this.queueBanner.classList.add("hidden");
    if (tid) await cancelQueueTicket(tid);
    if (!silent) showToast("Cancelled matchmaking");
  }
}
