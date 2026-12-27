// =========================================================
// Telugu Connect - Chat List / Matches Component
// =========================================================

import { fetchUserMatches, listenToUnreadCount } from "../services/chatService.js";
import { escapeHtml, sanitizeImageUrl, formatChatListTime, isUserLiveActive } from "../utils/helpers.js";

export class ChatListView {
  constructor({ onSelectChat, onBack, onTotalUnreadChange }) {
    this.onSelectChat = onSelectChat;
    this.onBack = onBack;
    this.onTotalUnreadChange = onTotalUnreadChange;

    this.container = document.getElementById('chat-list-container');
    this.searchInput = document.getElementById('chat-list-search');
    this.unreadUnsubscribers = [];
    this.unreadCounts = new Map();
    this.cachedMatches = [];
    this.currentUser = null;

    if (this.searchInput) {
      this.searchInput.oninput = () => {
        this.renderMatches(this.searchInput.value.trim().toLowerCase());
      };
    }
  }

  cleanup() {
    this.unreadUnsubscribers.forEach((unsub) => {
      if (typeof unsub === 'function') unsub();
    });
    this.unreadUnsubscribers = [];
    this.unreadCounts.clear();
  }

  updateTotalUnread() {
    let total = 0;
    this.unreadCounts.forEach((c) => { total += c; });
    if (this.onTotalUnreadChange) {
      this.onTotalUnreadChange(total);
    }
  }

  async load(currentUser, blockedUids = []) {
    if (!this.container) return;
    this.currentUser = currentUser;
    this.cleanup();
    if (this.searchInput) this.searchInput.value = '';

    this.container.innerHTML = `
      <div class="p-12 text-center text-gray-400 text-sm flex flex-col items-center justify-center">
        <i class="fa-solid fa-spinner fa-spin text-2xl text-pink-500 mb-3"></i>
        <span>Loading conversations...</span>
      </div>
    `;

    try {
      this.cachedMatches = await fetchUserMatches(currentUser.uid, blockedUids);

      // Attach live unread listeners for all matches
      this.cachedMatches.forEach((item) => {
        const unsub = listenToUnreadCount(item.chatId, currentUser.uid, item.targetProfile.uid, (count) => {
          this.unreadCounts.set(item.chatId, count);
          this.updateTotalUnread();

          const badgeEl = document.getElementById(`badge-${item.chatId}`);
          if (badgeEl) {
            if (count > 0) {
              badgeEl.textContent = count;
              badgeEl.classList.remove('hidden');
            } else {
              badgeEl.classList.add('hidden');
            }
          }
        });
        this.unreadUnsubscribers.push(unsub);
      });

      this.renderMatches('');
    } catch (err) {
      console.error(err);
      this.container.innerHTML = `<div class="p-8 text-center text-red-500 text-sm">Failed to load matches.</div>`;
    }
  }

  renderMatches(searchQuery = '') {
    if (!this.container) return;

    const filtered = searchQuery
      ? this.cachedMatches.filter((m) =>
          (m.targetProfile.name || '').toLowerCase().includes(searchQuery) ||
          (m.targetProfile.city || '').toLowerCase().includes(searchQuery)
        )
      : this.cachedMatches;

    if (this.cachedMatches.length === 0) {
      this.container.innerHTML = `
        <div class="p-12 text-center text-gray-400 text-sm flex flex-col items-center justify-center">
          <div class="w-16 h-16 rounded-full bg-pink-50 dark:bg-gray-800 flex items-center justify-center text-2xl mb-3">
            💖
          </div>
          <p class="font-bold text-gray-700 dark:text-gray-300 text-base mb-1">No Matches Yet</p>
          <p class="text-xs text-gray-400 max-w-xs mb-5">Keep swiping on the discovery feed to match with Telugu youth around you!</p>
          <button id="chat-list-find-btn" class="bg-gradient-to-r from-pink-500 to-orange-400 text-white font-bold py-2.5 px-6 rounded-full text-xs shadow-md active:scale-95 transition">
            Start Swiping 🔥
          </button>
        </div>
      `;
      const findBtn = document.getElementById('chat-list-find-btn');
      if (findBtn) {
        findBtn.onclick = () => {
          if (this.onBack) this.onBack();
        };
      }
      return;
    }

    if (filtered.length === 0) {
      this.container.innerHTML = `
        <div class="p-10 text-center text-gray-400 text-sm">
          No matches found for "${escapeHtml(searchQuery)}".
        </div>
      `;
      return;
    }

    this.container.innerHTML = '';

    filtered.forEach((item) => {
      const { targetProfile, chatId, lastMessage, lastMessageTime, lastSenderId } = item;
      const row = document.createElement('div');
      row.className = "flex items-center gap-3.5 p-4 hover:bg-gray-50 dark:hover:bg-gray-800/60 cursor-pointer border-b border-gray-100 dark:border-gray-800 transition-colors select-none";

      row.onclick = () => {
        if (this.onSelectChat) {
          this.onSelectChat({ targetProfile, chatId });
        }
      };

      const safePic = sanitizeImageUrl(targetProfile.profilePicUrl, targetProfile.name);
      const timeText = lastMessageTime ? formatChatListTime(lastMessageTime) : '';
      const previewPrefix = lastMessage && lastSenderId === this.currentUser?.uid ? 'You: ' : '';
      const previewText = lastMessage ? `${previewPrefix}${lastMessage}` : 'Matched! Say Namaskaram 👋';
      const unreadCount = this.unreadCounts.get(chatId) || 0;

      row.innerHTML = `
        <div class="avatar-pic w-14 h-14 rounded-full bg-gray-200 dark:bg-gray-700 bg-cover bg-center relative shadow-sm shrink-0">
          ${isUserLiveActive(targetProfile) ? '<div class="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-white dark:border-gray-900 shadow-sm"></div>' : ''}
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex justify-between items-baseline mb-0.5 gap-2">
            <h3 class="font-bold text-gray-800 dark:text-white text-base truncate">${escapeHtml(targetProfile.name)}</h3>
            <span class="text-[11px] ${unreadCount > 0 ? 'text-green-500 font-bold' : 'text-gray-400'} shrink-0">${escapeHtml(timeText)}</span>
          </div>
          <div class="flex justify-between items-center gap-2">
            <p class="text-xs ${lastMessage ? 'text-gray-600 dark:text-gray-300' : 'text-pink-500 font-semibold'} truncate">${escapeHtml(previewText)}</p>
            <span id="badge-${escapeHtml(chatId)}" class="${unreadCount > 0 ? '' : 'hidden'} bg-green-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-sm shrink-0">${unreadCount > 0 ? unreadCount : ''}</span>
          </div>
        </div>
      `;

      const avatarEl = row.querySelector('.avatar-pic');
      if (avatarEl) avatarEl.style.backgroundImage = `url("${safePic}")`;

      this.container.appendChild(row);
    });
  }
}
