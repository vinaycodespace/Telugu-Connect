// =========================================================
// Telugu Connect - Game Invite & Match Picker Modal
// =========================================================

import { GAMES_CATALOG, GAMES_BY_ID } from "../utils/gameCatalog.js";
import { fetchUserMatches } from "../services/chatService.js";
import { escapeHtml, sanitizeImageUrl, showToast } from "../utils/helpers.js";

export class GameInviteModal {
  constructor({ onLaunchWithMatch, onLaunchPrivateCode, onLaunchInRoom }) {
    this.onLaunchWithMatch = onLaunchWithMatch;
    this.onLaunchPrivateCode = onLaunchPrivateCode;
    this.onLaunchInRoom = onLaunchInRoom;

    this.modal = document.getElementById("game-invite-modal");
    this.titleEl = document.getElementById("game-invite-title");
    this.subEl = document.getElementById("game-invite-subtitle");
    this.bodyEl = document.getElementById("game-invite-body");
    this.closeBtn = document.getElementById("game-invite-close-btn");

    if (this.closeBtn) this.closeBtn.onclick = () => this.close();
    if (this.modal) {
      this.modal.onclick = (e) => {
        if (e.target === this.modal) this.close();
      };
    }
  }

  close() {
    if (this.modal) this.modal.style.display = "none";
  }

  /**
   * Opens picker to choose a game for an already-selected target (Match Chat or Community Room).
   */
  openGamePicker({ targetMatch = null, targetRoom = null } = {}) {
    if (!this.modal || !this.bodyEl) return;

    if (this.titleEl) {
      this.titleEl.textContent = targetRoom
        ? `Play in ${targetRoom.name} ${targetRoom.emoji}`
        : targetMatch
        ? `Play with ${targetMatch.name} 🎮`
        : "Choose a Game 🎮";
    }
    if (this.subEl) {
      this.subEl.textContent = targetRoom
        ? "Sends a live multiplayer game invite card to this room!"
        : "Sends a live playable game card directly into your chat!";
    }

    const availableGames = targetRoom
      ? GAMES_CATALOG.filter((g) => g.maxPlayers >= 2)
      : GAMES_CATALOG;

    this.bodyEl.innerHTML = `
      <div class="grid grid-cols-2 gap-2.5">
        ${availableGames.map((g) => `
          <button type="button" data-pick-game="${escapeHtml(g.id)}"
            class="bg-gray-50 dark:bg-gray-900/60 hover:bg-pink-50 dark:hover:bg-pink-950/30 border border-gray-200 dark:border-gray-700 hover:border-pink-400 rounded-2xl p-3 text-left transition active:scale-95 flex flex-col gap-1">
            <div class="flex items-center justify-between">
              <span class="text-2xl">${g.emoji}</span>
              <span class="text-[10px] font-bold text-gray-400">${escapeHtml(g.playersLabel)}</span>
            </div>
            <p class="font-black text-xs text-gray-800 dark:text-white">${escapeHtml(g.name)}</p>
            <p class="text-[10px] text-gray-500 dark:text-gray-400 line-clamp-2">${escapeHtml(g.desc)}</p>
          </button>
        `).join("")}
      </div>
    `;

    this.bodyEl.querySelectorAll("[data-pick-game]").forEach((btn) => {
      btn.onclick = () => {
        const gameType = btn.dataset.pickGame;
        this.close();
        if (targetRoom && this.onLaunchInRoom) {
          this.onLaunchInRoom(gameType, targetRoom);
        } else if (targetMatch && this.onLaunchWithMatch) {
          this.onLaunchWithMatch(gameType, targetMatch);
        }
      };
    });

    this.modal.style.display = "flex";
  }

  /**
   * Opens friend/match selector when clicking "Play with Friend" from Games Hub.
   */
  async openFriendPicker(gameType, currentUser, blockedUids = []) {
    if (!this.modal || !this.bodyEl || !currentUser) return;
    const meta = GAMES_BY_ID[gameType] || { emoji: "🎮", name: "Game" };

    if (this.titleEl) this.titleEl.textContent = `${meta.emoji} Play ${meta.name} with Friend`;
    if (this.subEl) this.subEl.textContent = "Invite a match directly or create a shareable Room Code.";

    this.bodyEl.innerHTML = `
      <button type="button" id="invite-create-code-btn" class="w-full bg-gradient-to-r from-pink-500 to-orange-400 text-white font-bold py-3 px-4 rounded-2xl shadow-md active:scale-95 transition text-xs flex items-center justify-center gap-2 mb-4">
        <i class="fa-solid fa-key"></i>
        <span>Create Private Room Code (Share with Anyone)</span>
      </button>
      <p class="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">Or Invite a Match</p>
      <div id="invite-matches-list" class="space-y-2 max-h-60 overflow-y-auto">
        <div class="text-center py-6 text-xs text-gray-400">
          <i class="fa-solid fa-spinner fa-spin mr-1 text-pink-500"></i> Loading matches...
        </div>
      </div>
    `;

    this.bodyEl.querySelector("#invite-create-code-btn")?.addEventListener("click", () => {
      this.close();
      if (this.onLaunchPrivateCode) this.onLaunchPrivateCode(gameType);
    });

    this.modal.style.display = "flex";

    try {
      const matches = await fetchUserMatches(currentUser.uid, blockedUids);
      const listEl = this.bodyEl.querySelector("#invite-matches-list");
      if (!listEl) return;

      if (matches.length === 0) {
        listEl.innerHTML = `<p class="text-xs text-gray-400 text-center py-4">No 1-on-1 matches yet — create a Private Room Code above to play with any friend!</p>`;
        return;
      }

      listEl.innerHTML = matches.map((m) => {
        const tp = m.targetProfile;
        const safePic = sanitizeImageUrl(tp.profilePicUrl, tp.name);
        return `
          <button type="button" data-invite-match-uid="${escapeHtml(tp.uid)}"
            class="w-full flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-gray-50 dark:bg-gray-900/60 hover:bg-pink-50 dark:hover:bg-gray-700 border border-gray-100 dark:border-gray-700 transition active:scale-[0.98] text-left">
            <div class="flex items-center gap-2.5 min-w-0">
              <img src="${safePic}" alt="${escapeHtml(tp.name)}" class="w-9 h-9 rounded-full object-cover shrink-0" />
              <div class="min-w-0">
                <p class="font-bold text-xs text-gray-800 dark:text-white truncate">${escapeHtml(tp.name)}</p>
                <p class="text-[10px] text-gray-400 truncate">${escapeHtml(tp.city || "")}</p>
              </div>
            </div>
            <span class="bg-pink-500 text-white text-[10px] font-bold px-3 py-1 rounded-full shrink-0">Invite 🎮</span>
          </button>
        `;
      }).join("");

      listEl.querySelectorAll("[data-invite-match-uid]").forEach((btn) => {
        btn.onclick = () => {
          const matchObj = matches.find((x) => x.targetProfile.uid === btn.dataset.inviteMatchUid);
          if (!matchObj) return;
          this.close();
          if (this.onLaunchWithMatch) {
            this.onLaunchWithMatch(gameType, matchObj.targetProfile);
          }
        };
      });
    } catch (err) {
      showToast("Could not load matches", "error");
    }
  }
}
