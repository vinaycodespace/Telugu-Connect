// =========================================================
// Telugu Connect - Live Multiplayer Game Arena View
// =========================================================

import { GAMES_BY_ID } from "../utils/gameCatalog.js";
import {
  fetchGameSession,
  joinGameSession,
  listenToGameSession,
  commitGameState,
  addBotToWaitingGame,
  createGameSession
} from "../services/gameService.js";
import {
  getGameEngine,
  buildInitialGameState,
  rebuildGameStateOnJoin
} from "../games/engineRegistry.js";
import { getUserProfile } from "../services/profileService.js";
import {
  escapeHtml,
  sanitizeImageUrl,
  copyToClipboard,
  showToast,
  triggerHaptic
} from "../utils/helpers.js";

export class GameArenaView {
  constructor({ onBack, onInspectProfile, onLikeOpponent }) {
    this.onBack = onBack;
    this.onInspectProfile = onInspectProfile;
    this.onLikeOpponent = onLikeOpponent;

    this.currentUser = null;
    this.session = null;
    this.gameUnsub = null;
    this.botTimer = null;
    this.likedUids = new Set();

    this.initDOM();
  }

  initDOM() {
    this.backBtn = document.getElementById("game-back-btn");
    this.titleEl = document.getElementById("game-header-title");
    this.subEl = document.getElementById("game-header-sub");
    this.codeBtn = document.getElementById("game-room-code-btn");
    this.rematchBtn = document.getElementById("game-rematch-btn");

    this.playersStrip = document.getElementById("game-players-strip");
    this.waitingBanner = document.getElementById("game-waiting-banner");
    this.waitingCode = document.getElementById("game-waiting-code");
    this.waitingCopyBtn = document.getElementById("game-waiting-copy-btn");
    this.waitingBotBtn = document.getElementById("game-waiting-bot-btn");
    this.stageEl = document.getElementById("game-stage");
    this.postBanner = document.getElementById("game-post-banner");
    this.postActions = document.getElementById("game-post-actions");

    if (this.backBtn) {
      this.backBtn.onclick = () => this.close();
    }

    const copyCode = async () => {
      const code = this.session?.roomCode;
      if (!code) return;
      const ok = await copyToClipboard(code);
      showToast(ok ? `Copied Room Code: ${code}` : `Room Code: ${code}`);
    };
    if (this.codeBtn) this.codeBtn.onclick = copyCode;
    if (this.waitingCopyBtn) this.waitingCopyBtn.onclick = copyCode;

    if (this.waitingBotBtn) {
      this.waitingBotBtn.onclick = async () => {
        if (!this.session) return;
        try {
          await addBotToWaitingGame(this.session.gameId || this.session.id, rebuildGameStateOnJoin);
          showToast("Smart Bot joined! Game On 🎮");
        } catch (err) {
          showToast(err.message || "Could not add Bot", "error");
        }
      };
    }

    if (this.rematchBtn) {
      this.rematchBtn.onclick = () => this.handleRematch();
    }
  }

  cleanupListeners() {
    if (typeof this.gameUnsub === "function") {
      this.gameUnsub();
      this.gameUnsub = null;
    }
    if (this.botTimer) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
  }

  async open(gameId, currentUser) {
    this.cleanupListeners();
    this.currentUser = currentUser;
    this.session = null;

    if (this.stageEl) {
      this.stageEl.innerHTML = `
        <div class="p-10 text-center text-gray-400 text-sm flex flex-col items-center">
          <i class="fa-solid fa-spinner fa-spin text-2xl text-pink-500 mb-3"></i>
          <span>Connecting to live game room...</span>
        </div>
      `;
    }

    try {
      let existing = await fetchGameSession(gameId);
      if (!existing) throw new Error("Game room not found.");

      const uids = existing.playerUids || [];
      if (!uids.includes(currentUser.uid)) {
        existing = await joinGameSession(gameId, currentUser, rebuildGameStateOnJoin);
      }

      this.session = existing;
      this.renderAll();

      this.gameUnsub = listenToGameSession(
        gameId,
        (updated) => {
          this.session = updated;
          this.renderAll();
        },
        (err) => {
          showToast(err?.message || "Lost live game connection", "error");
        }
      );
    } catch (err) {
      if (this.stageEl) {
        this.stageEl.innerHTML = `
          <div class="p-8 text-center max-w-xs mx-auto bg-white dark:bg-gray-800 rounded-3xl shadow border border-gray-100 dark:border-gray-700">
            <p class="font-bold text-red-500 mb-2">Unable to open game</p>
            <p class="text-xs text-gray-400 mb-4">${escapeHtml(err.message || "Room unavailable")}</p>
            <button type="button" id="game-error-back" class="bg-pink-500 text-white font-bold px-5 py-2 rounded-full text-xs">Go Back</button>
          </div>
        `;
        this.stageEl.querySelector("#game-error-back")?.addEventListener("click", () => this.close());
      }
    }
  }

  close() {
    this.cleanupListeners();
    this.session = null;
    if (this.onBack) this.onBack();
  }

  async handleRematch() {
    if (!this.session || !this.currentUser) return;
    const gType = this.session.gameType;
    const hasBot = (this.session.players || []).some((p) => p.isBot);

    if (hasBot) {
      const dummyPlayers = [
        { uid: this.currentUser.uid, name: this.currentUser.name },
        { uid: "bot_temp", name: "TeluguBot 🤖", isBot: true }
      ];
      const nextSession = await createGameSession({
        gameType: gType,
        mode: "bot",
        hostUser: this.currentUser,
        initialState: buildInitialGameState(gType, dummyPlayers),
        includeBot: true
      });
      this.open(nextSession.gameId, this.currentUser);
      return;
    }

    // Reset state in place so live opponent stays synced without leaving room!
    const freshState = buildInitialGameState(gType, this.session.players);
    await commitGameState(this.session.gameId || this.session.id, {
      state: freshState,
      status: (this.session.players?.length || 0) >= (this.session.minPlayers || 2) ? "active" : "waiting",
      winnerUid: null
    });
    showToast("Rematch started! 🔄");
  }

  renderAll() {
    if (!this.session || !this.currentUser) return;
    const meta = GAMES_BY_ID[this.session.gameType] || { name: "Game", emoji: "🎮" };

    if (this.titleEl) this.titleEl.textContent = `${meta.emoji} ${meta.name}`;
    if (this.subEl) {
      const modeLabel = this.session.mode === "random"
        ? "Random Match"
        : this.session.mode === "bot"
        ? "Solo vs Bot"
        : "Private Friend Match";
      this.subEl.textContent = `${modeLabel} · Code: ${this.session.roomCode || "------"}`;
    }
    if (this.codeBtn) {
      this.codeBtn.textContent = `Code: ${this.session.roomCode || "------"} 📋`;
    }

    if (this.waitingBanner) {
      const isWaiting = this.session.status === "waiting";
      this.waitingBanner.classList.toggle("hidden", !isWaiting);
      if (isWaiting && this.waitingCode) {
        this.waitingCode.textContent = this.session.roomCode || "------";
      }
    }

    if (this.rematchBtn) {
      this.rematchBtn.classList.toggle("hidden", this.session.status !== "finished");
    }

    this.renderPlayersStrip();
    this.renderPostGameSocial();

    if (this.stageEl) {
      const engine = getGameEngine(this.session.gameType);
      const gameId = this.session.gameId || this.session.id;

      engine.renderGame(this.stageEl, this.session, this.currentUser, {
        onCommitState: async (payload) => {
          try {
            await commitGameState(gameId, payload);
          } catch (err) {
            showToast(err.message || "Could not sync move", "error");
          }
        },
        onToast: showToast
      });

      // Schedule smart bot turn when it's Bot's turn & current user is host
      if (this.botTimer) clearTimeout(this.botTimer);
      if (this.session.status === "active" && typeof engine.maybeRunBotTurn === "function") {
        const isHost = this.session.hostUid === this.currentUser.uid;
        if (isHost) {
          this.botTimer = setTimeout(() => {
            if (!this.session || this.session.status !== "active") return;
            engine.maybeRunBotTurn(this.session, {
              onCommitState: async (payload) => {
                try {
                  await commitGameState(gameId, payload);
                } catch (e) {}
              }
            });
          }, 680);
        }
      }
    }
  }

  renderPlayersStrip() {
    if (!this.playersStrip) return;
    const players = this.session.players || [];

    this.playersStrip.innerHTML = players.map((p) => {
      const isMe = p.uid === this.currentUser.uid;
      const safePic = sanitizeImageUrl(p.profilePicUrl, p.name);
      return `
        <button type="button" data-arena-player="${escapeHtml(p.uid)}" ${isMe || p.isBot ? "disabled" : ""}
          class="flex items-center gap-1.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 px-2.5 py-1 rounded-full text-xs font-bold shadow-xs shrink-0 ${
            !isMe && !p.isBot ? "hover:border-pink-400 cursor-pointer active:scale-95 transition" : ""
          }">
          ${p.isBot
            ? '<span class="w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center text-[11px]">🤖</span>'
            : `<img src="${safePic}" alt="${escapeHtml(p.name)}" class="w-5 h-5 rounded-full object-cover" />`
          }
          <span class="truncate max-w-[90px] text-gray-800 dark:text-white">${isMe ? "You" : escapeHtml(p.name)}</span>
          ${p.isVerified && !p.isBot ? '<i class="fa-solid fa-circle-check text-sky-400 text-[10px]"></i>' : ""}
        </button>
      `;
    }).join("");

    this.playersStrip.querySelectorAll("[data-arena-player]").forEach((btn) => {
      btn.onclick = async () => {
        const targetUid = btn.dataset.arenaPlayer;
        if (!targetUid || targetUid === this.currentUser.uid || targetUid.startsWith("bot_")) return;
        const prof = await getUserProfile(targetUid);
        if (prof && this.onInspectProfile) {
          this.onInspectProfile(prof);
        }
      };
    });
  }

  renderPostGameSocial() {
    if (!this.postBanner || !this.postActions) return;
    const isFinished = this.session.status === "finished";
    const opponents = (this.session.players || []).filter(
      (p) => p.uid !== this.currentUser.uid && !p.isBot
    );

    if (!isFinished || opponents.length === 0) {
      this.postBanner.classList.add("hidden");
      return;
    }

    this.postBanner.classList.remove("hidden");
    this.postActions.innerHTML = opponents.map((opp) => {
      const liked = this.likedUids.has(opp.uid);
      return `
        <div class="flex items-center justify-between gap-2 bg-gray-50 dark:bg-gray-900/50 p-2.5 rounded-2xl">
          <span class="text-xs font-bold text-gray-800 dark:text-white truncate">${escapeHtml(opp.name)}</span>
          <div class="flex gap-1.5 shrink-0">
            <button type="button" data-post-view="${escapeHtml(opp.uid)}" class="bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 text-[11px] font-bold px-3 py-1.5 rounded-xl active:scale-95 transition">
              Profile 👤
            </button>
            <button type="button" data-post-like="${escapeHtml(opp.uid)}" ${liked ? "disabled" : ""}
              class="${liked ? "bg-emerald-500" : "bg-gradient-to-r from-pink-500 to-orange-400"} text-white text-[11px] font-bold px-3 py-1.5 rounded-xl shadow-sm active:scale-95 transition">
              ${liked ? "Liked ✓" : "Like & Connect 💖"}
            </button>
          </div>
        </div>
      `;
    }).join("");

    this.postActions.querySelectorAll("[data-post-view]").forEach((btn) => {
      btn.onclick = async () => {
        const prof = await getUserProfile(btn.dataset.postView);
        if (prof && this.onInspectProfile) this.onInspectProfile(prof);
      };
    });

    this.postActions.querySelectorAll("[data-post-like]").forEach((btn) => {
      btn.onclick = async () => {
        const uid = btn.dataset.postLike;
        triggerHaptic([15]);
        const prof = await getUserProfile(uid);
        if (prof && this.onLikeOpponent) {
          this.likedUids.add(uid);
          await this.onLikeOpponent(prof);
          this.renderPostGameSocial();
        }
      };
    });
  }
}
