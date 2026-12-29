// =========================================================
// Telugu Connect - Community Room Group Chat View
// =========================================================

import {
  listenToRoomMessages,
  sendRoomMessage,
  deleteRoomMessage
} from "../services/roomService.js";
import { unsubscribeAllChatListeners } from "../services/chatService.js";
import { parseGameInviteMarker } from "../services/gameService.js";
import {
  escapeHtml,
  sanitizeImageUrl,
  formatMessageTime,
  showToast
} from "../utils/helpers.js";

export class RoomChatView {
  constructor({ onBack, onOpenGamePicker, onJoinGameInvite }) {
    this.onBack = onBack;
    this.onOpenGamePicker = onOpenGamePicker;
    this.onJoinGameInvite = onJoinGameInvite;
    this.currentUser = null;
    this.currentRoom = null;

    this.initDOM();
  }

  initDOM() {
    this.backBtn = document.getElementById('room-back-btn');
    this.gameBtn = document.getElementById('room-game-btn');
    this.headerEmoji = document.getElementById('room-header-emoji');
    this.headerName = document.getElementById('room-header-name');
    this.headerDesc = document.getElementById('room-header-desc');
    this.messagesContainer = document.getElementById('room-messages-container');
    this.msgInput = document.getElementById('room-msg-input');
    this.sendBtn = document.getElementById('room-send-btn');

    if (this.backBtn) {
      this.backBtn.onclick = () => this.close();
    }
    if (this.gameBtn) {
      this.gameBtn.onclick = () => {
        if (this.onOpenGamePicker && this.currentRoom) {
          this.onOpenGamePicker(this.currentRoom);
        }
      };
    }
    if (this.sendBtn) {
      this.sendBtn.onclick = () => this.handleSend();
    }
    if (this.msgInput) {
      this.msgInput.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.handleSend();
        }
      };
    }

    if (this.messagesContainer) {
      this.messagesContainer.addEventListener('click', async (e) => {
        const joinBtn = e.target.closest('[data-join-game-id]');
        if (joinBtn) {
          if (this.onJoinGameInvite) {
            this.onJoinGameInvite(joinBtn.dataset.joinGameId);
          }
          return;
        }
        const delBtn = e.target.closest('[data-delete-room-msg]');
        if (!delBtn || !this.currentRoom) return;
        const msgId = delBtn.dataset.deleteRoomMsg;
        if (confirm("Delete your message from this room?")) {
          try {
            await deleteRoomMessage(this.currentRoom.id, msgId);
            showToast("Message removed");
          } catch (err) {
            showToast("Could not delete message", "error");
          }
        }
      });
    }
  }

  open(currentUser, room) {
    this.currentUser = currentUser;
    this.currentRoom = room;

    if (this.headerEmoji) this.headerEmoji.textContent = room.emoji || '💬';
    if (this.headerName) this.headerName.textContent = room.name;
    if (this.headerDesc) this.headerDesc.textContent = room.desc;
    if (this.msgInput) this.msgInput.value = '';

    if (this.messagesContainer) {
      this.messagesContainer.innerHTML = `
        <div class="p-8 text-center text-gray-400 text-xs">
          <i class="fa-solid fa-spinner fa-spin text-pink-500 text-lg mb-2"></i>
          <p>Joining ${escapeHtml(room.name)}...</p>
        </div>
      `;
    }

    listenToRoomMessages(
      room.id,
      (messages) => this.renderMessages(messages),
      () => {
        if (this.messagesContainer) {
          this.messagesContainer.innerHTML = `
            <div class="p-6 text-center text-amber-500 text-xs bg-white/90 dark:bg-gray-800 rounded-2xl mx-auto mt-6 max-w-xs shadow">
              Could not load room messages. Check your connection or deploy updated Firestore rules.
            </div>
          `;
        }
      }
    );
  }

  close() {
    unsubscribeAllChatListeners();
    this.currentRoom = null;
    if (this.onBack) this.onBack();
  }

  async handleSend() {
    if (!this.msgInput || !this.currentRoom || !this.currentUser) return;
    const text = this.msgInput.value.trim();
    if (!text) return;

    this.msgInput.value = '';
    try {
      const res = await sendRoomMessage(this.currentRoom.id, this.currentUser, text);
      if (res.hadBadWords) {
        alert("⚠️ WARNING SYSTEM:\nPlease keep community rooms respectful for everyone!");
      }
    } catch (err) {
      showToast(err.message || "Could not send message", "error");
    }
  }

  renderMessages(messages) {
    if (!this.messagesContainer) return;

    if (!messages || messages.length === 0) {
      this.messagesContainer.innerHTML = `
        <div class="text-center text-gray-600 dark:text-gray-300 bg-white/85 dark:bg-gray-800/85 mx-auto px-4 py-3 rounded-2xl text-xs mt-6 shadow-sm max-w-xs">
          Welcome to <strong>${escapeHtml(this.currentRoom?.name || 'Room')}</strong>! Say Namaskaram and start the conversation 👋
        </div>
      `;
      return;
    }

    let html = `
      <div class="text-center text-gray-500 dark:text-gray-400 bg-white/75 dark:bg-gray-800/75 mx-auto px-3 py-1 rounded-full text-[11px] mt-2 mb-1 shadow-sm">
        ${escapeHtml(this.currentRoom?.desc || '')}
      </div>
    `;

    messages.forEach((msg) => {
      const isMe = msg.senderId === this.currentUser?.uid;
      const timeStr = formatMessageTime(msg.timestamp || msg.rawTimestamp);
      const safePic = sanitizeImageUrl(msg.senderPic, msg.senderName);
      const verifiedIcon = msg.isVerified
        ? `<i class="fa-solid fa-circle-check text-sky-400 text-[10px] ml-1" title="Verified"></i>`
        : '';

      const invite = parseGameInviteMarker(msg.text);
      const bodyHtml = invite
        ? `
          <div class="bg-black/10 dark:bg-black/25 rounded-2xl p-2.5 my-1 min-w-[195px] space-y-2">
            <div class="flex items-center gap-2">
              <span class="text-lg">🎮</span>
              <div class="min-w-0">
                <p class="font-black text-xs leading-tight truncate">${escapeHtml(invite.label)}</p>
                <p class="text-[10px] opacity-80">Multiplayer Game Invite</p>
              </div>
            </div>
            <button type="button" data-join-game-id="${escapeHtml(invite.gameId)}" class="w-full bg-white text-pink-600 font-bold py-1.5 rounded-xl text-xs shadow active:scale-95 transition">
              Join Game →
            </button>
          </div>
        `
        : `<span class="leading-relaxed break-words whitespace-pre-wrap">${escapeHtml(msg.text)}</span>`;

      if (isMe) {
        html += `
          <div class="self-end max-w-[85%] bg-gradient-to-br from-pink-500 to-rose-500 text-white rounded-2xl rounded-tr-none px-3.5 py-2 shadow text-sm">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1">${bodyHtml}</div>
              <button type="button" data-delete-room-msg="${escapeHtml(msg.id)}" class="opacity-70 hover:opacity-100 text-[10px] mt-0.5 shrink-0" title="Delete">
                <i class="fa-solid fa-trash-can pointer-events-none"></i>
              </button>
            </div>
            <div class="text-[10px] opacity-80 text-right mt-1 font-semibold">${escapeHtml(timeStr)}</div>
          </div>
        `;
      } else {
        html += `
          <div class="self-start max-w-[88%] flex items-end gap-2">
            <img src="${safePic}" alt="${escapeHtml(msg.senderName)}" class="w-7 h-7 rounded-full object-cover shadow shrink-0 mb-1" />
            <div class="bg-white dark:bg-gray-800 text-gray-800 dark:text-white rounded-2xl rounded-tl-none px-3.5 py-2 shadow text-sm">
              <p class="text-[11px] font-bold text-pink-500 dark:text-pink-400 mb-0.5">
                ${escapeHtml(msg.senderName)}${verifiedIcon}
              </p>
              <div class="leading-relaxed break-words whitespace-pre-wrap">${bodyHtml}</div>
              <p class="text-[10px] text-gray-400 text-right mt-1 font-semibold">${escapeHtml(timeStr)}</p>
            </div>
          </div>
        `;
      }
    });

    this.messagesContainer.innerHTML = html;
    setTimeout(() => {
      this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
    }, 60);
  }
}
