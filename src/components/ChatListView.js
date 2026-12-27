// =========================================================
// Telugu Connect - Chat List / Matches & Rooms Component
// =========================================================

import { fetchUserMatches, listenToUnreadCount } from "../services/chatService.js";
import { COMMUNITY_ROOMS } from "../utils/constants.js";
import {
  escapeHtml,
  sanitizeImageUrl,
  getInitialsAvatar,
  formatChatListTime,
  getActivityStatus
} from "../utils/helpers.js";

export class ChatListView {
  constructor({ onSelectChat, onSelectRoom, onBack, onTotalUnreadChange }) {
    this.onSelectChat = onSelectChat;
    this.onSelectRoom = onSelectRoom;
    this.onBack = onBack;
    this.onTotalUnreadChange = onTotalUnreadChange;

    this.container = document.getElementById('chat-list-container');
    this.searchWrap = document.getElementById('chat-list-search-wrap');
    this.searchInput = document.getElementById('chat-list-search');
    this.tabMatchesBtn = document.getElementById('chats-tab-matches');
    this.tabRoomsBtn = document.getElementById('chats-tab-rooms');

    this.activeTab = 'matches'; // 'matches' | 'rooms'
    this.unreadUnsubscribers = [];
    this.unreadCounts = new Map();
    this.cachedMatches = [];
    this.currentUser = null;
    this.blockedUids = [];
    this.loadToken = 0;

    if (this.searchInput) {
      this.searchInput.oninput = () => {
        if (this.activeTab === 'matches') {
          this.renderMatches(this.searchInput.value.trim().toLowerCase());
        } else {
          this.renderRooms(this.searchInput.value.trim().toLowerCase());
        }
      };
    }

    if (this.tabMatchesBtn) {
      this.tabMatchesBtn.onclick = () => this.switchSubTab('matches');
    }
    if (this.tabRoomsBtn) {
      this.tabRoomsBtn.onclick = () => this.switchSubTab('rooms');
    }
  }

  switchSubTab(tab) {
    this.activeTab = tab;
    if (this.searchInput) {
      this.searchInput.value = '';
      this.searchInput.placeholder = tab === 'matches'
        ? 'Search matches by name or city...'
        : 'Search Telugu hangout rooms...';
    }

    if (this.tabMatchesBtn && this.tabRoomsBtn) {
      const isMatches = tab === 'matches';
      this.tabMatchesBtn.className = isMatches
        ? 'flex-1 py-2 text-xs font-bold rounded-xl bg-white dark:bg-gray-800 text-[#075e54] dark:text-[#00a884] shadow-sm transition'
        : 'flex-1 py-2 text-xs font-bold rounded-xl text-white/80 hover:text-white transition';
      this.tabRoomsBtn.className = !isMatches
        ? 'flex-1 py-2 text-xs font-bold rounded-xl bg-white dark:bg-gray-800 text-[#075e54] dark:text-[#00a884] shadow-sm transition'
        : 'flex-1 py-2 text-xs font-bold rounded-xl text-white/80 hover:text-white transition';
    }

    if (tab === 'rooms') {
      this.renderRooms('');
    } else {
      this.renderMatches('');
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
    this.blockedUids = blockedUids;
    const token = ++this.loadToken;

    if (!currentUser?.uid) {
      this.renderMatchesEmpty();
      return;
    }

    this.cleanup();
    if (this.searchInput) this.searchInput.value = '';

    if (this.activeTab === 'rooms') {
      this.renderRooms('');
      return;
    }

    this.container.innerHTML = `
      <div class="p-12 text-center text-gray-400 text-sm flex flex-col items-center justify-center">
        <i class="fa-solid fa-spinner fa-spin text-2xl text-pink-500 mb-3"></i>
        <span>Loading conversations...</span>
      </div>
    `;

    try {
      const matches = await fetchUserMatches(currentUser.uid, blockedUids);
      if (token !== this.loadToken) return; // Stale request guard

      this.cachedMatches = matches;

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

      if (this.activeTab === 'matches') {
        this.renderMatches('');
      }
    } catch (err) {
      if (token !== this.loadToken) return;
      console.error("Failed loading matches:", err);
      this.renderLoadError(err?.message || "Could not load your conversations.");
    }
  }

  renderLoadError(message) {
    if (!this.container) return;
    this.container.innerHTML = `
      <div class="p-10 text-center text-sm flex flex-col items-center justify-center">
        <div class="w-14 h-14 rounded-full bg-red-50 dark:bg-red-950/40 text-red-500 flex items-center justify-center text-xl mb-3">
          <i class="fa-solid fa-wifi"></i>
        </div>
        <p class="font-bold text-gray-800 dark:text-white mb-1">Unable to Load Chats</p>
        <p class="text-xs text-gray-400 max-w-xs mb-5">${escapeHtml(message)}</p>
        <div class="flex gap-2">
          <button id="chat-list-retry-btn" class="bg-pink-500 text-white font-bold py-2.5 px-5 rounded-full text-xs shadow active:scale-95 transition">
            Retry 🔄
          </button>
          <button id="chat-list-find-btn" class="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 font-bold py-2.5 px-5 rounded-full text-xs active:scale-95 transition">
            Discover 🔥
          </button>
        </div>
      </div>
    `;
    document.getElementById('chat-list-retry-btn')?.addEventListener('click', () => {
      this.load(this.currentUser, this.blockedUids);
    });
    document.getElementById('chat-list-find-btn')?.addEventListener('click', () => {
      if (this.onBack) this.onBack();
    });
  }

  renderMatchesEmpty() {
    if (!this.container) return;
    this.container.innerHTML = `
      <div class="p-12 text-center text-gray-400 text-sm flex flex-col items-center justify-center">
        <div class="w-16 h-16 rounded-full bg-pink-50 dark:bg-gray-800 flex items-center justify-center text-2xl mb-3">
          💖
        </div>
        <p class="font-bold text-gray-700 dark:text-gray-300 text-base mb-1">No matches yet — start discovering people!</p>
        <p class="text-xs text-gray-400 max-w-xs mb-5">Swipe right on Discover or join Community Rooms to hang out with Telugu youth right now.</p>
        <div class="flex gap-2 flex-wrap justify-center">
          <button id="chat-list-find-btn" class="bg-gradient-to-r from-pink-500 to-orange-400 text-white font-bold py-2.5 px-6 rounded-full text-xs shadow-md active:scale-95 transition">
            Discover People 🔥
          </button>
          <button id="chat-list-rooms-cta" class="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 font-bold py-2.5 px-5 rounded-full text-xs active:scale-95 transition">
            Explore Rooms 💬
          </button>
        </div>
      </div>
    `;
    document.getElementById('chat-list-find-btn')?.addEventListener('click', () => {
      if (this.onBack) this.onBack();
    });
    document.getElementById('chat-list-rooms-cta')?.addEventListener('click', () => {
      this.switchSubTab('rooms');
    });
  }

  renderMatches(searchQuery = '') {
    if (!this.container) return;

    if (this.cachedMatches.length === 0) {
      this.renderMatchesEmpty();
      return;
    }

    const filtered = searchQuery
      ? this.cachedMatches.filter((m) =>
          (m.targetProfile.name || '').toLowerCase().includes(searchQuery) ||
          (m.targetProfile.city || '').toLowerCase().includes(searchQuery)
        )
      : this.cachedMatches;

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
      const activity = getActivityStatus(targetProfile);
      const dotHtml = activity.state === 'active'
        ? '<div class="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-white dark:border-gray-900 shadow-sm" title="Active now"></div>'
        : activity.state === 'today'
        ? '<div class="absolute bottom-0 right-0 w-3 h-3 bg-emerald-300 rounded-full border-2 border-white dark:border-gray-900 shadow-sm" title="Active today"></div>'
        : '';

      const verifiedIcon = targetProfile.isVerified
        ? ' <i class="fa-solid fa-circle-check text-sky-400 text-xs" title="Verified"></i>'
        : '';

      row.innerHTML = `
        <div class="w-14 h-14 rounded-full bg-gray-200 dark:bg-gray-700 relative shadow-sm shrink-0">
          <img src="${safePic}" alt="${escapeHtml(targetProfile.name)}" class="avatar-img w-full h-full rounded-full object-cover" />
          ${dotHtml}
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex justify-between items-baseline mb-0.5 gap-2">
            <h3 class="font-bold text-gray-800 dark:text-white text-base truncate">${escapeHtml(targetProfile.name)}${verifiedIcon}</h3>
            <span class="text-[11px] ${unreadCount > 0 ? 'text-green-500 font-bold' : 'text-gray-400'} shrink-0">${escapeHtml(timeText)}</span>
          </div>
          <div class="flex justify-between items-center gap-2">
            <p class="text-xs ${lastMessage ? 'text-gray-600 dark:text-gray-300' : 'text-pink-500 font-semibold'} truncate">${escapeHtml(previewText)}</p>
            <span id="badge-${escapeHtml(chatId)}" class="${unreadCount > 0 ? '' : 'hidden'} bg-green-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-sm shrink-0">${unreadCount > 0 ? unreadCount : ''}</span>
          </div>
        </div>
      `;

      const imgEl = row.querySelector('.avatar-img');
      if (imgEl) {
        imgEl.onerror = () => { imgEl.src = getInitialsAvatar(targetProfile.name); };
      }

      this.container.appendChild(row);
    });
  }

  renderRooms(searchQuery = '') {
    if (!this.container) return;

    const rooms = searchQuery
      ? COMMUNITY_ROOMS.filter((r) =>
          r.name.toLowerCase().includes(searchQuery) ||
          r.desc.toLowerCase().includes(searchQuery)
        )
      : COMMUNITY_ROOMS;

    if (rooms.length === 0) {
      this.container.innerHTML = `<div class="p-10 text-center text-gray-400 text-sm">No hangout rooms match "${escapeHtml(searchQuery)}".</div>`;
      return;
    }

    this.container.innerHTML = `
      <div class="p-3 bg-pink-50/60 dark:bg-gray-800/40 border-b border-gray-100 dark:border-gray-800 text-[11px] font-semibold text-gray-600 dark:text-gray-300 flex items-center gap-2">
        <i class="fa-solid fa-users text-pink-500"></i>
        <span>Join live Telugu community hangout rooms anytime!</span>
      </div>
    `;

    rooms.forEach((room) => {
      const row = document.createElement('div');
      row.className = "flex items-center gap-3.5 p-4 hover:bg-gray-50 dark:hover:bg-gray-800/60 cursor-pointer border-b border-gray-100 dark:border-gray-800 transition-colors select-none";
      row.onclick = () => {
        if (this.onSelectRoom) this.onSelectRoom(room);
      };

      row.innerHTML = `
        <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-500/15 to-orange-400/20 border border-pink-200/60 dark:border-gray-700 flex items-center justify-center text-2xl shrink-0">
          ${room.emoji}
        </div>
        <div class="flex-1 min-w-0">
          <h3 class="font-bold text-gray-800 dark:text-white text-sm sm:text-base truncate">${escapeHtml(room.name)}</h3>
          <p class="text-xs text-gray-500 dark:text-gray-400 truncate">${escapeHtml(room.desc)}</p>
        </div>
        <span class="text-xs font-bold text-pink-500 bg-pink-50 dark:bg-pink-950/50 px-3 py-1.5 rounded-full shrink-0">
          Join
        </span>
      `;
      this.container.appendChild(row);
    });
  }
}
