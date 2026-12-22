// =========================================================
// Telugu Connect - Modern WhatsApp-Style Chat Component
// =========================================================

import {
  sendMessage,
  editMessage,
  deleteMessage,
  toggleEmojiReaction,
  listenToMessages,
  listenToUserStatus,
  listenToTypingStatus,
  sendTypingSignal
} from "../services/chatService.js";
import {
  startRecording,
  stopRecording,
  cancelRecording,
  togglePlayAudio,
  stopCurrentAudio
} from "../services/audioService.js";
import { compressImageFile } from "../services/profileService.js";
import {
  escapeHtml,
  sanitizeImageUrl,
  formatMessageTime,
  formatDateDivider,
  formatLastSeen,
  copyToClipboard,
  triggerHaptic,
  showToast
} from "../utils/helpers.js";
import { CHAT_CONFIG, TELUGU_ICEBREAKERS } from "../utils/constants.js";

export class ChatView {
  constructor({ onBack, onOpenProfile, onBlock, onReport }) {
    this.onBack = onBack;
    this.onOpenProfile = onOpenProfile;
    this.onBlock = onBlock;
    this.onReport = onReport;

    this.currentUser = null;
    this.targetUser = null;
    this.chatId = null;

    this.isTargetOnline = false;
    this.targetLastActive = null;
    this.isTargetTyping = false;

    this.isRecordingAudio = false;
    this.messagesMap = new Map();
    this.replyingTo = null;
    this.editingMsg = null;
    this.activeActionMsgId = null;

    this.initDOMElements();
  }

  initDOMElements() {
    this.screen = document.getElementById('chat-screen');
    this.headerPic = document.getElementById('chat-header-pic');
    this.headerName = document.getElementById('chat-header-name');
    this.headerStatus = document.getElementById('chat-header-status');
    this.messagesContainer = document.getElementById('chat-messages-container');
    this.msgInput = document.getElementById('msg-input');
    this.sendBtn = document.getElementById('chat-send-btn');
    this.micBtn = document.getElementById('chat-mic-btn');
    this.imgInput = document.getElementById('chat-image-input');
    this.recordBar = document.getElementById('chat-recording-bar');
    this.recordTimer = document.getElementById('chat-recording-timer');
    this.recordCancelBtn = document.getElementById('chat-cancel-record');
    this.recordSendBtn = document.getElementById('chat-send-record');

    // Reply / Edit Banner
    this.contextBar = document.getElementById('chat-context-bar');
    this.contextTitle = document.getElementById('chat-context-title');
    this.contextPreview = document.getElementById('chat-context-preview');
    this.contextCancelBtn = document.getElementById('chat-context-cancel');

    // Message Action Bottom Sheet
    this.actionSheet = document.getElementById('msg-action-sheet');
    this.actionReactionRow = document.getElementById('msg-action-reactions');
    this.actionReplyBtn = document.getElementById('msg-action-reply');
    this.actionCopyBtn = document.getElementById('msg-action-copy');
    this.actionEditBtn = document.getElementById('msg-action-edit');
    this.actionDeleteBtn = document.getElementById('msg-action-delete');
    this.actionCloseBtn = document.getElementById('msg-action-close');

    this.bindDOMEvents();
  }

  bindDOMEvents() {
    const backBtn = document.getElementById('chat-back-btn');
    if (backBtn) {
      backBtn.onclick = (e) => {
        e.stopPropagation();
        this.close();
      };
    }

    const headerInfo = document.getElementById('chat-header-info');
    if (headerInfo) {
      headerInfo.onclick = () => {
        if (this.targetUser && this.onOpenProfile) {
          this.onOpenProfile(this.targetUser);
        }
      };
    }

    const blockBtn = document.getElementById('chat-block-btn');
    if (blockBtn) {
      blockBtn.onclick = (e) => {
        e.stopPropagation();
        if (this.targetUser && this.onBlock) this.onBlock(this.targetUser);
      };
    }

    const reportBtn = document.getElementById('chat-report-btn');
    if (reportBtn) {
      reportBtn.onclick = (e) => {
        e.stopPropagation();
        if (this.targetUser && this.onReport) this.onReport(this.targetUser);
      };
    }

    if (this.sendBtn) {
      this.sendBtn.onclick = () => this.handleSendText();
    }

    if (this.msgInput) {
      this.msgInput.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.handleSendText();
        }
      };
      this.msgInput.oninput = () => {
        if (this.chatId && this.currentUser && !this.editingMsg) {
          sendTypingSignal(this.chatId, this.currentUser.uid);
        }
      };
    }

    if (this.imgInput) {
      this.imgInput.onchange = (e) => this.handleImageAttachment(e);
    }

    if (this.micBtn) {
      this.micBtn.onclick = () => this.startVoiceNote();
    }
    if (this.recordCancelBtn) {
      this.recordCancelBtn.onclick = () => this.cancelVoiceNote();
    }
    if (this.recordSendBtn) {
      this.recordSendBtn.onclick = () => this.finishAndSendVoiceNote();
    }
    if (this.contextCancelBtn) {
      this.contextCancelBtn.onclick = () => this.clearContextBar();
    }

    // Event delegation on messages container (avoids inline JS & escaping bugs)
    if (this.messagesContainer) {
      this.bindMessageContainerEvents();
    }

    // Action Sheet bindings
    this.bindActionSheetEvents();
  }

  bindMessageContainerEvents() {
    let longPressTimer = null;
    let touchMoved = false;

    this.messagesContainer.addEventListener('touchstart', (e) => {
      const bubble = e.target.closest('[data-msg-id]');
      if (!bubble) return;
      touchMoved = false;
      const msgId = bubble.dataset.msgId;
      longPressTimer = setTimeout(() => {
        if (!touchMoved) {
          triggerHaptic([20]);
          this.openActionSheet(msgId);
        }
      }, 480);
    }, { passive: true });

    this.messagesContainer.addEventListener('touchmove', () => {
      touchMoved = true;
      clearTimeout(longPressTimer);
    }, { passive: true });

    this.messagesContainer.addEventListener('touchend', () => {
      clearTimeout(longPressTimer);
    });

    this.messagesContainer.addEventListener('contextmenu', (e) => {
      const bubble = e.target.closest('[data-msg-id]');
      if (!bubble) return;
      e.preventDefault();
      this.openActionSheet(bubble.dataset.msgId);
    });

    this.messagesContainer.addEventListener('click', (e) => {
      // Check Icebreaker click
      const iceBtn = e.target.closest('[data-icebreaker]');
      if (iceBtn) {
        this.sendQuickIcebreaker(iceBtn.dataset.icebreaker);
        return;
      }

      // Check Menu Dots click
      const menuBtn = e.target.closest('[data-msg-menu]');
      if (menuBtn) {
        e.stopPropagation();
        this.openActionSheet(menuBtn.dataset.msgMenu);
        return;
      }

      // Check Reaction Pill click
      const reactPill = e.target.closest('[data-reaction-emoji]');
      if (reactPill) {
        e.stopPropagation();
        const msgId = reactPill.dataset.msgId;
        const emoji = reactPill.dataset.reactionEmoji;
        this.handleReactionClick(msgId, emoji);
        return;
      }

      // Check Audio Play button click
      const audioBtn = e.target.closest('[data-audio-msg-id]');
      if (audioBtn) {
        e.stopPropagation();
        const msg = this.messagesMap.get(audioBtn.dataset.audioMsgId);
        if (msg && msg.mediaUrl) {
          this.toggleAudio(msg.id, msg.mediaUrl);
        }
        return;
      }

      // Check Image Lightbox click
      const imgWrap = e.target.closest('[data-lightbox-msg-id]');
      if (imgWrap) {
        e.stopPropagation();
        const msg = this.messagesMap.get(imgWrap.dataset.lightboxMsgId);
        if (msg && msg.mediaUrl) {
          this.openLightbox(msg.mediaUrl);
        }
      }
    });
  }

  bindActionSheetEvents() {
    if (this.actionReactionRow) {
      this.actionReactionRow.innerHTML = CHAT_CONFIG.REACTION_EMOJIS.map((emoji) => `
        <button type="button" data-sheet-emoji="${emoji}" class="text-2xl p-2 hover:scale-125 active:scale-95 transition">
          ${emoji}
        </button>
      `).join('');

      this.actionReactionRow.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-sheet-emoji]');
        if (btn && this.activeActionMsgId) {
          this.handleReactionClick(this.activeActionMsgId, btn.dataset.sheetEmoji);
          this.closeActionSheet();
        }
      });
    }

    if (this.actionSheet) {
      this.actionSheet.onclick = (e) => {
        if (e.target === this.actionSheet) this.closeActionSheet();
      };
    }

    if (this.actionCloseBtn) {
      this.actionCloseBtn.onclick = () => this.closeActionSheet();
    }

    if (this.actionReplyBtn) {
      this.actionReplyBtn.onclick = () => {
        const msg = this.messagesMap.get(this.activeActionMsgId);
        this.closeActionSheet();
        if (!msg) return;
        this.clearContextBar();
        this.replyingTo = {
          id: msg.id,
          senderId: msg.senderId,
          senderName: msg.senderId === this.currentUser.uid ? 'You' : (this.targetUser?.name || 'User'),
          text: msg.type === 'image' ? '📷 Photo' : msg.type === 'audio' ? '🎙️ Voice note' : msg.text,
          type: msg.type || 'text'
        };
        this.showContextBar(`Replying to ${this.replyingTo.senderName}`, this.replyingTo.text);
        this.msgInput?.focus();
      };
    }

    if (this.actionCopyBtn) {
      this.actionCopyBtn.onclick = async () => {
        const msg = this.messagesMap.get(this.activeActionMsgId);
        this.closeActionSheet();
        if (msg && msg.text) {
          const ok = await copyToClipboard(msg.text);
          showToast(ok ? "Copied to clipboard!" : "Could not copy", ok ? "success" : "error");
        }
      };
    }

    if (this.actionEditBtn) {
      this.actionEditBtn.onclick = () => {
        const msg = this.messagesMap.get(this.activeActionMsgId);
        this.closeActionSheet();
        if (!msg) return;
        this.clearContextBar();
        this.editingMsg = msg;
        this.showContextBar("Editing message", msg.text);
        if (this.msgInput) {
          this.msgInput.value = msg.text || '';
          this.msgInput.focus();
        }
      };
    }

    if (this.actionDeleteBtn) {
      this.actionDeleteBtn.onclick = async () => {
        const msgId = this.activeActionMsgId;
        this.closeActionSheet();
        if (!msgId) return;
        if (confirm("Unsend this message for everyone?")) {
          try {
            await deleteMessage(this.chatId, msgId);
            showToast("Message deleted");
          } catch (err) {
            showToast("Failed to delete message", "error");
          }
        }
      };
    }
  }

  openActionSheet(msgId) {
    const msg = this.messagesMap.get(msgId);
    if (!msg || !this.actionSheet) return;
    this.activeActionMsgId = msgId;

    const isMe = msg.senderId === this.currentUser?.uid;
    const elapsed = Date.now() - (msg.rawTimestamp || 0);
    const canEdit = isMe && (!msg.type || msg.type === 'text') && elapsed <= CHAT_CONFIG.MESSAGE_EDIT_LIMIT_MS;

    if (this.actionCopyBtn) {
      this.actionCopyBtn.classList.toggle('hidden', !msg.text);
    }
    if (this.actionEditBtn) {
      this.actionEditBtn.classList.toggle('hidden', !canEdit);
    }
    if (this.actionDeleteBtn) {
      this.actionDeleteBtn.classList.toggle('hidden', !isMe);
    }

    this.actionSheet.style.display = 'flex';
  }

  closeActionSheet() {
    if (this.actionSheet) this.actionSheet.style.display = 'none';
    this.activeActionMsgId = null;
  }

  showContextBar(title, preview) {
    if (!this.contextBar) return;
    if (this.contextTitle) this.contextTitle.textContent = title;
    if (this.contextPreview) this.contextPreview.textContent = preview;
    this.contextBar.classList.remove('hidden');
  }

  clearContextBar() {
    this.replyingTo = null;
    this.editingMsg = null;
    if (this.contextBar) this.contextBar.classList.add('hidden');
  }

  updateHeaderStatus() {
    if (!this.headerStatus) return;
    if (this.isTargetTyping) {
      this.headerStatus.textContent = '... is typing';
      this.headerStatus.className = 'text-xs text-pink-300 font-bold italic animate-pulse h-4 truncate';
    } else if (this.isTargetOnline) {
      this.headerStatus.textContent = 'Online';
      this.headerStatus.className = 'text-xs text-green-400 font-bold h-4 truncate';
    } else {
      this.headerStatus.textContent = formatLastSeen(this.targetLastActive);
      this.headerStatus.className = 'text-xs text-gray-300 font-medium h-4 truncate';
    }
  }

  open(currentUser, targetUser, chatId) {
    this.currentUser = currentUser;
    this.targetUser = targetUser;
    this.chatId = chatId;

    this.isTargetOnline = !!targetUser.online;
    this.targetLastActive = targetUser.lastActive || null;
    this.isTargetTyping = false;
    this.clearContextBar();

    if (this.headerName) this.headerName.textContent = targetUser.name;
    if (this.headerPic) {
      const safePic = sanitizeImageUrl(targetUser.profilePicUrl, targetUser.name);
      this.headerPic.style.backgroundImage = `url("${safePic}")`;
    }
    this.updateHeaderStatus();

    if (this.msgInput) this.msgInput.value = '';
    this.hideRecordingBar();

    listenToUserStatus(targetUser.uid, (status) => {
      this.isTargetOnline = status.online;
      this.targetLastActive = status.lastActive;
      this.updateHeaderStatus();
    });

    listenToTypingStatus(chatId, targetUser.uid, (isTyping) => {
      this.isTargetTyping = isTyping;
      this.updateHeaderStatus();
    });

    listenToMessages(chatId, currentUser.uid, (messages) => {
      this.renderMessages(messages);
    });
  }

  close() {
    stopCurrentAudio();
    this.cancelVoiceNote();
    this.clearContextBar();
    this.closeActionSheet();
    if (this.onBack) this.onBack();
  }

  async sendQuickIcebreaker(text) {
    if (!text || !this.chatId || !this.currentUser) return;
    try {
      await sendMessage(this.chatId, this.currentUser.uid, { text, type: 'text' });
    } catch (err) {
      showToast("Failed to send icebreaker", "error");
    }
  }

  async handleSendText() {
    if (!this.msgInput) return;
    const text = this.msgInput.value.trim();
    if (!text || !this.chatId || !this.currentUser) return;

    this.msgInput.value = '';

    // Handle Edit Mode
    if (this.editingMsg) {
      const targetMsg = this.editingMsg;
      this.clearContextBar();
      if (text === targetMsg.text) return;

      try {
        const res = await editMessage(this.chatId, targetMsg.id, text, targetMsg.rawTimestamp);
        showToast("Message updated!");
        if (res.hadBadWords) {
          alert("⚠️ WARNING SYSTEM:\nDon't use abusive or disrespectful words with community members!");
        }
      } catch (err) {
        showToast(err.message || "Edit failed", "error");
      }
      return;
    }

    // Normal Send (with optional Reply)
    const replyPayload = this.replyingTo ? { ...this.replyingTo } : null;
    this.clearContextBar();

    try {
      const result = await sendMessage(this.chatId, this.currentUser.uid, {
        text,
        type: 'text',
        replyTo: replyPayload
      });

      if (result.hadBadWords) {
        alert("⚠️ WARNING SYSTEM:\nDon't use abusive or disrespectful words with community members!");
      }
    } catch (err) {
      showToast("Failed to send message", "error");
    }
  }

  async handleImageAttachment(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    showToast("Compressing photo...", "success");

    try {
      const compressedBase64 = await compressImageFile(file, 400, 400, 0.62);
      const replyPayload = this.replyingTo ? { ...this.replyingTo } : null;
      this.clearContextBar();

      await sendMessage(this.chatId, this.currentUser.uid, {
        type: 'image',
        mediaUrl: compressedBase64,
        text: '',
        replyTo: replyPayload
      });
      showToast("Photo sent!", "success");
    } catch (err) {
      showToast(err.message || "Failed to attach image", "error");
    } finally {
      event.target.value = '';
    }
  }

  async startVoiceNote() {
    try {
      this.isRecordingAudio = true;
      if (this.recordBar) this.recordBar.classList.remove('hidden');
      if (this.recordTimer) this.recordTimer.textContent = '00:00';

      await startRecording(
        (seconds) => {
          if (this.recordTimer) {
            const m = String(Math.floor(seconds / 60)).padStart(2, '0');
            const s = String(seconds % 60).padStart(2, '0');
            this.recordTimer.textContent = `${m}:${s}`;
          }
        },
        () => {
          // Auto-send cleanly when max duration reached
          showToast("Max recording limit reached, sending...", "warning");
          this.finishAndSendVoiceNote();
        }
      );
    } catch (err) {
      this.hideRecordingBar();
      showToast(err.message || "Microphone access denied", "error");
    }
  }

  cancelVoiceNote() {
    if (this.isRecordingAudio) {
      cancelRecording();
      this.hideRecordingBar();
      showToast("Recording cancelled");
    }
  }

  async finishAndSendVoiceNote() {
    if (!this.isRecordingAudio) return;

    try {
      showToast("Sending audio...", "success");
      const { audioDataUrl, duration } = await stopRecording();
      this.hideRecordingBar();

      const replyPayload = this.replyingTo ? { ...this.replyingTo } : null;
      this.clearContextBar();

      await sendMessage(this.chatId, this.currentUser.uid, {
        type: 'audio',
        mediaUrl: audioDataUrl,
        mediaDuration: duration,
        text: '',
        replyTo: replyPayload
      });
      showToast("Voice note sent!", "success");
    } catch (err) {
      this.hideRecordingBar();
      showToast(err.message || "Failed to send audio", "error");
    }
  }

  hideRecordingBar() {
    this.isRecordingAudio = false;
    if (this.recordBar) this.recordBar.classList.add('hidden');
  }

  renderMessages(messages) {
    if (!this.messagesContainer) return;

    this.messagesMap.clear();

    if (!messages || messages.length === 0) {
      const icebreakersHtml = TELUGU_ICEBREAKERS.map((phrase) => `
        <button type="button" data-icebreaker="${escapeHtml(phrase)}" class="bg-white dark:bg-gray-800 hover:bg-pink-50 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 text-xs font-semibold px-3.5 py-2 rounded-full shadow-sm border border-pink-100 dark:border-gray-700 transition active:scale-95">
          ${escapeHtml(phrase)}
        </button>
      `).join('');

      this.messagesContainer.innerHTML = `
        <div class="text-center text-gray-600 dark:text-gray-300 bg-yellow-100/90 dark:bg-yellow-900/40 mx-auto px-4 py-2 rounded-xl text-xs mt-4 shadow-sm font-medium max-w-xs">
          <i class="fa-solid fa-lock mr-1 text-yellow-600"></i> Messages are private between you and ${escapeHtml(this.targetUser?.name || 'match')}.
        </div>
        <div class="mt-auto mb-4 text-center px-3">
          <p class="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">Break the Ice ✨</p>
          <div class="flex flex-wrap justify-center gap-2">
            ${icebreakersHtml}
          </div>
        </div>
      `;
      return;
    }

    let html = `
      <div class="text-center text-gray-600 dark:text-gray-300 bg-yellow-100/90 dark:bg-yellow-900/40 mx-auto px-4 py-2 rounded-xl text-xs mt-3 mb-1 shadow-sm font-medium">
        <i class="fa-solid fa-lock mr-1 text-yellow-600"></i> End-to-end private chat
      </div>
    `;

    let lastDateLabel = '';

    messages.forEach((msg) => {
      this.messagesMap.set(msg.id, msg);

      const dateLabel = formatDateDivider(msg.timestamp || msg.rawTimestamp);
      if (dateLabel && dateLabel !== lastDateLabel) {
        lastDateLabel = dateLabel;
        html += `
          <div class="self-center my-2 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm text-gray-600 dark:text-gray-300 text-[11px] font-bold px-3 py-1 rounded-full shadow-sm">
            ${escapeHtml(dateLabel)}
          </div>
        `;
      }

      const isMe = msg.senderId === this.currentUser.uid;
      const timeStr = formatMessageTime(msg.timestamp || msg.rawTimestamp);

      let ticks = '';
      if (isMe) {
        ticks = msg.status === 'read'
          ? '<span class="text-blue-500 font-bold ml-1 text-xs">✓✓</span>'
          : '<span class="text-gray-400 font-bold ml-1 text-xs">✓✓</span>';
      }

      let replyHtml = '';
      if (msg.replyTo) {
        replyHtml = `
          <div class="bg-black/5 dark:bg-black/25 border-l-4 border-pink-500 rounded-md px-2.5 py-1.5 mb-1.5 text-xs">
            <p class="font-bold text-pink-600 dark:text-pink-400 text-[11px] truncate">${escapeHtml(msg.replyTo.senderName || 'User')}</p>
            <p class="text-gray-600 dark:text-gray-300 truncate">${escapeHtml(msg.replyTo.text || '')}</p>
          </div>
        `;
      }

      let reactionsHtml = '';
      if (msg.reactions && Object.keys(msg.reactions).length > 0) {
        const counts = {};
        Object.values(msg.reactions).forEach((emoji) => {
          counts[emoji] = (counts[emoji] || 0) + 1;
        });
        reactionsHtml = `
          <div class="flex gap-1 mt-1.5 flex-wrap">
            ${Object.entries(counts).map(([emoji, count]) => `
              <span data-msg-id="${escapeHtml(msg.id)}" data-reaction-emoji="${escapeHtml(emoji)}" class="inline-flex items-center gap-0.5 bg-white/95 dark:bg-gray-800 shadow-sm border border-gray-200 dark:border-gray-700 px-1.5 py-0.5 rounded-full text-xs cursor-pointer active:scale-90 transition">
                <span>${escapeHtml(emoji)}</span>
                ${count > 1 ? `<span class="text-[10px] text-gray-500 font-bold">${count}</span>` : ''}
              </span>
            `).join('')}
          </div>
        `;
      }

      let contentHtml = '';
      if (msg.type === 'image' && msg.mediaUrl) {
        const safeMedia = sanitizeImageUrl(msg.mediaUrl);
        contentHtml = `
          <div data-lightbox-msg-id="${escapeHtml(msg.id)}" class="rounded-lg overflow-hidden cursor-pointer my-1 max-w-xs">
            <img src="${safeMedia}" alt="Attachment" class="w-full max-h-60 object-cover rounded-lg hover:opacity-95 transition" loading="lazy" />
          </div>
        `;
      } else if (msg.type === 'audio' && msg.mediaUrl) {
        contentHtml = `
          <div class="flex items-center gap-3 py-1 min-w-[195px]">
            <button type="button" id="audio-btn-${escapeHtml(msg.id)}" data-audio-msg-id="${escapeHtml(msg.id)}" class="w-10 h-10 rounded-full bg-pink-500 text-white flex items-center justify-center shadow-md active:scale-90 transition shrink-0">
              <i class="fa-solid fa-play text-sm pointer-events-none"></i>
            </button>
            <div class="flex-1 flex flex-col justify-center">
              <div class="h-1.5 bg-gray-300 dark:bg-gray-700 rounded-full overflow-hidden w-full">
                <div id="audio-progress-${escapeHtml(msg.id)}" class="h-full bg-pink-500 w-0 transition-all"></div>
              </div>
              <span class="text-[10px] text-gray-500 dark:text-gray-400 mt-1 font-semibold">
                ${msg.mediaDuration ? `${Number(msg.mediaDuration)}s Voice Note` : 'Voice Note'}
              </span>
            </div>
          </div>
        `;
      } else {
        contentHtml = `<span class="leading-relaxed break-words whitespace-pre-wrap">${escapeHtml(msg.text)}</span>`;
      }

      const bubbleClass = isMe
        ? "group bg-[#dcf8c6] dark:bg-[#005c4b] text-gray-800 dark:text-white rounded-2xl rounded-tr-none self-end max-w-[85%] shadow-sm text-sm p-2.5 px-3.5 relative select-none transition-colors"
        : "group bg-white dark:bg-[#202c33] text-gray-800 dark:text-white rounded-2xl rounded-tl-none self-start max-w-[85%] shadow-sm text-sm p-2.5 px-3.5 relative select-none transition-colors";

      html += `
        <div id="msg-${escapeHtml(msg.id)}" data-msg-id="${escapeHtml(msg.id)}" class="${bubbleClass}">
          <button type="button" data-msg-menu="${escapeHtml(msg.id)}" class="opacity-60 hover:opacity-100 float-right ml-2 -mt-0.5 text-gray-500 dark:text-gray-300 text-xs px-1" title="Message options">
            <i class="fa-solid fa-ellipsis-vertical pointer-events-none"></i>
          </button>
          ${replyHtml}
          ${contentHtml}
          ${reactionsHtml}
          <div class="flex items-center justify-end gap-1 text-[10px] text-gray-500 dark:text-gray-300 mt-1 font-semibold clear-both">
            <span>${escapeHtml(timeStr)}</span>
            ${msg.edited ? '<span class="italic text-[9px] text-gray-400">(edited)</span>' : ''}
            ${ticks}
          </div>
        </div>
      `;
    });

    this.messagesContainer.innerHTML = html;
    setTimeout(() => {
      this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
    }, 60);
  }

  toggleAudio(messageId, audioUrl) {
    const btn = document.getElementById(`audio-btn-${messageId}`);
    const progress = document.getElementById(`audio-progress-${messageId}`);

    const isPlaying = togglePlayAudio(
      messageId,
      audioUrl,
      (current, total) => {
        if (progress && total > 0) {
          progress.style.width = `${(current / total) * 100}%`;
        }
      },
      () => {
        if (btn) btn.innerHTML = '<i class="fa-solid fa-play text-sm pointer-events-none"></i>';
        if (progress) progress.style.width = '0%';
      }
    );

    if (btn) {
      btn.innerHTML = isPlaying
        ? '<i class="fa-solid fa-pause text-sm pointer-events-none"></i>'
        : '<i class="fa-solid fa-play text-sm pointer-events-none"></i>';
    }
  }

  openLightbox(imageUrl) {
    const modal = document.getElementById('image-lightbox-modal');
    const img = document.getElementById('lightbox-img');
    if (modal && img) {
      img.src = sanitizeImageUrl(imageUrl);
      modal.style.display = 'flex';
    }
  }

  handleReactionClick(messageId, emoji) {
    if (!this.chatId || !this.currentUser) return;
    triggerHaptic([10]);
    toggleEmojiReaction(this.chatId, messageId, this.currentUser.uid, emoji);
  }
}
