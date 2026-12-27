// =========================================================
// Telugu Connect - Customizable Chat Theme Studio Modal
// =========================================================

import { CHAT_THEMES, BUBBLE_ACCENTS, BUBBLE_STYLES } from "../utils/constants.js";
import { compressImageFile, saveChatThemePreference } from "../services/profileService.js";
import { escapeHtml, sanitizeImageUrl, showToast, triggerHaptic } from "../utils/helpers.js";

const DEFAULT_CONFIG = {
  themeId: 'sunset',
  accentId: 'default',
  bubbleStyle: 'rounded',
  customWallpaper: ''
};

export function parseThemeToken(token) {
  if (!token || typeof token !== 'string') return { ...DEFAULT_CONFIG };
  const [themeId, accentId, bubbleStyle] = token.split('|');
  return {
    themeId: CHAT_THEMES[themeId] ? themeId : DEFAULT_CONFIG.themeId,
    accentId: BUBBLE_ACCENTS.some((a) => a.id === accentId) ? accentId : 'default',
    bubbleStyle: BUBBLE_STYLES.some((b) => b.id === bubbleStyle) ? bubbleStyle : 'rounded',
    customWallpaper: ''
  };
}

export function getStoredChatTheme(uid, chatId = null, remoteThemeToken = null) {
  const userKey = `tc_chat_theme_${uid || 'guest'}`;
  const chatKey = chatId ? `${userKey}_chat_${chatId}` : null;

  // Check per-chat override first
  if (chatKey) {
    try {
      const rawChat = localStorage.getItem(chatKey);
      if (rawChat) {
        return { ...DEFAULT_CONFIG, ...JSON.parse(rawChat), _isPerChat: true };
      }
    } catch (e) {}
  }

  // Check user's local preference
  try {
    const rawUser = localStorage.getItem(userKey);
    if (rawUser) {
      return { ...DEFAULT_CONFIG, ...JSON.parse(rawUser), _isPerChat: false };
    }
  } catch (e) {}

  // Fallback to Firestore user preference token
  if (remoteThemeToken) {
    return { ...parseThemeToken(remoteThemeToken), _isPerChat: false };
  }

  return { ...DEFAULT_CONFIG, _isPerChat: false };
}

export class ChatThemeModal {
  constructor({ onThemeApplied }) {
    this.onThemeApplied = onThemeApplied;
    this.uid = null;
    this.chatId = null;
    this.draft = { ...DEFAULT_CONFIG };
    this.applyScope = 'global'; // 'global' | 'chat'

    this.initDOM();
  }

  initDOM() {
    this.modal = document.getElementById('chat-theme-modal');
    this.closeBtn = document.getElementById('chat-theme-close-btn');
    this.previewBox = document.getElementById('chat-theme-preview');
    this.previewRecv = document.getElementById('chat-theme-preview-recv');
    this.previewSent = document.getElementById('chat-theme-preview-sent');
    this.presetsGrid = document.getElementById('chat-theme-presets');
    this.accentsRow = document.getElementById('chat-theme-accents');
    this.stylesRow = document.getElementById('chat-theme-styles');
    this.scopeWrap = document.getElementById('chat-theme-scope-wrap');
    this.scopeGlobalBtn = document.getElementById('theme-scope-global');
    this.scopeChatBtn = document.getElementById('theme-scope-chat');
    this.wallpaperInput = document.getElementById('chat-theme-wallpaper-input');
    this.wallpaperClearBtn = document.getElementById('chat-theme-wallpaper-clear');
    this.saveBtn = document.getElementById('chat-theme-save-btn');
    this.resetBtn = document.getElementById('chat-theme-reset-btn');

    this.bindEvents();
  }

  bindEvents() {
    if (this.closeBtn) this.closeBtn.onclick = () => this.close();
    if (this.modal) {
      this.modal.onclick = (e) => {
        if (e.target === this.modal) this.close();
      };
    }

    if (this.scopeGlobalBtn && this.scopeChatBtn) {
      this.scopeGlobalBtn.onclick = () => {
        this.applyScope = 'global';
        this.updateScopeButtons();
      };
      this.scopeChatBtn.onclick = () => {
        this.applyScope = 'chat';
        this.updateScopeButtons();
      };
    }

    if (this.presetsGrid) {
      this.presetsGrid.addEventListener('click', (e) => {
        const card = e.target.closest('[data-theme-id]');
        if (!card) return;
        triggerHaptic([10]);
        this.draft.themeId = card.dataset.themeId;
        this.renderPickers();
        this.renderPreview();
      });
    }

    if (this.accentsRow) {
      this.accentsRow.addEventListener('click', (e) => {
        const dot = e.target.closest('[data-accent-id]');
        if (!dot) return;
        triggerHaptic([10]);
        this.draft.accentId = dot.dataset.accentId;
        this.renderPickers();
        this.renderPreview();
      });
    }

    if (this.stylesRow) {
      this.stylesRow.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-style-id]');
        if (!btn) return;
        triggerHaptic([10]);
        this.draft.bubbleStyle = btn.dataset.styleId;
        this.renderPickers();
        this.renderPreview();
      });
    }

    if (this.wallpaperInput) {
      this.wallpaperInput.onchange = async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          showToast("Optimizing wallpaper...", "success");
          const dataUrl = await compressImageFile(file, 540, 960, 0.56);
          this.draft.customWallpaper = dataUrl;
          this.renderPreview();
          this.updateWallpaperClearBtn();
          showToast("Custom wallpaper applied to preview!");
        } catch (err) {
          showToast(err.message || "Could not load wallpaper", "error");
        } finally {
          e.target.value = '';
        }
      };
    }

    if (this.wallpaperClearBtn) {
      this.wallpaperClearBtn.onclick = () => {
        this.draft.customWallpaper = '';
        this.renderPreview();
        this.updateWallpaperClearBtn();
        showToast("Custom photo removed");
      };
    }

    if (this.resetBtn) {
      this.resetBtn.onclick = () => {
        this.draft = { ...DEFAULT_CONFIG };
        if (this.chatId && this.applyScope === 'chat') {
          localStorage.removeItem(`tc_chat_theme_${this.uid || 'guest'}_chat_${this.chatId}`);
        }
        this.renderPickers();
        this.renderPreview();
        this.updateWallpaperClearBtn();
        showToast("Reset to default theme");
      };
    }

    if (this.saveBtn) {
      this.saveBtn.onclick = () => this.save();
    }
  }

  open(uid, chatId = null, remoteThemeToken = null) {
    if (!this.modal) return;
    this.uid = uid || 'guest';
    this.chatId = chatId;

    const current = getStoredChatTheme(this.uid, chatId, remoteThemeToken);
    this.draft = {
      themeId: current.themeId || DEFAULT_CONFIG.themeId,
      accentId: current.accentId || 'default',
      bubbleStyle: current.bubbleStyle || 'rounded',
      customWallpaper: current.customWallpaper || ''
    };

    if (this.scopeWrap) {
      this.scopeWrap.classList.toggle('hidden', !chatId);
    }
    this.applyScope = (chatId && current._isPerChat) ? 'chat' : 'global';
    this.updateScopeButtons();
    this.renderPickers();
    this.renderPreview();
    this.updateWallpaperClearBtn();

    this.modal.style.display = 'flex';
  }

  close() {
    if (this.modal) this.modal.style.display = 'none';
  }

  updateScopeButtons() {
    if (!this.scopeGlobalBtn || !this.scopeChatBtn) return;
    const isGlobal = this.applyScope === 'global';
    this.scopeGlobalBtn.className = isGlobal
      ? 'flex-1 py-2 text-xs font-bold rounded-lg bg-pink-500 text-white shadow-sm transition'
      : 'flex-1 py-2 text-xs font-bold rounded-lg text-gray-600 dark:text-gray-300 transition';
    this.scopeChatBtn.className = !isGlobal
      ? 'flex-1 py-2 text-xs font-bold rounded-lg bg-pink-500 text-white shadow-sm transition'
      : 'flex-1 py-2 text-xs font-bold rounded-lg text-gray-600 dark:text-gray-300 transition';
  }

  updateWallpaperClearBtn() {
    if (this.wallpaperClearBtn) {
      this.wallpaperClearBtn.classList.toggle('hidden', !this.draft.customWallpaper);
    }
  }

  renderPickers() {
    if (this.presetsGrid) {
      this.presetsGrid.innerHTML = Object.values(CHAT_THEMES).map((theme) => {
        const selected = this.draft.themeId === theme.id;
        return `
          <button type="button" data-theme-id="${escapeHtml(theme.id)}" class="flex flex-col items-center p-2 rounded-2xl border-2 transition active:scale-95 ${
            selected
              ? 'border-pink-500 bg-pink-50/70 dark:bg-pink-950/30 shadow-md'
              : 'border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/70 hover:border-gray-300'
          }">
            <div class="w-full h-11 rounded-xl shadow-inner mb-1.5 flex items-center justify-center text-lg" style="background: ${theme.swatch}">
              <span class="drop-shadow">${theme.emoji}</span>
            </div>
            <span class="text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate w-full text-center">${escapeHtml(theme.name)}</span>
          </button>
        `;
      }).join('');
    }

    if (this.accentsRow) {
      this.accentsRow.innerHTML = BUBBLE_ACCENTS.map((acc) => {
        const selected = this.draft.accentId === acc.id;
        const swatchStyle = acc.bg || (CHAT_THEMES[this.draft.themeId]?.sentBg || '#ec4899');
        return `
          <button type="button" data-accent-id="${escapeHtml(acc.id)}" title="${escapeHtml(acc.label)}" class="w-8 h-8 rounded-full border-2 flex items-center justify-center transition active:scale-90 shrink-0 ${
            selected ? 'border-gray-900 dark:border-white scale-110 shadow-md' : 'border-white dark:border-gray-700'
          }" style="background: ${swatchStyle}">
            ${selected ? '<i class="fa-solid fa-check text-white text-[10px] drop-shadow"></i>' : ''}
          </button>
        `;
      }).join('');
    }

    if (this.stylesRow) {
      this.stylesRow.innerHTML = BUBBLE_STYLES.map((st) => {
        const selected = this.draft.bubbleStyle === st.id;
        return `
          <button type="button" data-style-id="${escapeHtml(st.id)}" class="flex-1 py-2 px-2 rounded-xl text-[11px] font-bold border transition ${
            selected
              ? 'bg-pink-500 text-white border-pink-500 shadow-sm'
              : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-600'
          }">
            ${escapeHtml(st.label)}
          </button>
        `;
      }).join('');
    }
  }

  renderPreview() {
    const theme = CHAT_THEMES[this.draft.themeId] || CHAT_THEMES.sunset;
    const accent = BUBBLE_ACCENTS.find((a) => a.id === this.draft.accentId);
    const isDark = document.documentElement.classList.contains('dark');

    if (this.previewBox) {
      if (this.draft.customWallpaper) {
        const safeBg = sanitizeImageUrl(this.draft.customWallpaper);
        this.previewBox.style.background = `linear-gradient(rgba(0,0,0,0.22), rgba(0,0,0,0.22)), url("${safeBg}")`;
        this.previewBox.style.backgroundSize = 'cover';
        this.previewBox.style.backgroundPosition = 'center';
      } else {
        this.previewBox.style.background = isDark ? theme.wallpaperDark : theme.wallpaperLight;
        this.previewBox.style.backgroundSize = theme.wallpaperSize || '100% 100%';
      }
    }

    const radius =
      this.draft.bubbleStyle === 'pill' ? '1.35rem' : this.draft.bubbleStyle === 'classic' ? '0.55rem' : '1rem';

    if (this.previewRecv) {
      this.previewRecv.style.background = isDark ? theme.recvBgDark : theme.recvBg;
      this.previewRecv.style.color = isDark ? theme.recvTextDark : theme.recvText;
      this.previewRecv.style.borderRadius = radius;
      this.previewRecv.style.borderTopLeftRadius = '0.2rem';
    }

    if (this.previewSent) {
      const sentBg = (accent && accent.bg) ? accent.bg : (isDark ? theme.sentBgDark : theme.sentBg);
      const sentText = (accent && accent.bg) ? '#ffffff' : (isDark ? theme.sentTextDark : theme.sentText);
      this.previewSent.style.background = sentBg;
      this.previewSent.style.color = sentText;
      this.previewSent.style.borderRadius = radius;
      this.previewSent.style.borderTopRightRadius = '0.2rem';
    }
  }

  async save() {
    const userKey = `tc_chat_theme_${this.uid || 'guest'}`;
    const payload = {
      themeId: this.draft.themeId,
      accentId: this.draft.accentId,
      bubbleStyle: this.draft.bubbleStyle,
      customWallpaper: this.draft.customWallpaper || ''
    };

    try {
      if (this.applyScope === 'chat' && this.chatId) {
        localStorage.setItem(`${userKey}_chat_${this.chatId}`, JSON.stringify(payload));
      } else {
        // Clear per-chat override if applying globally while inside a chat
        if (this.chatId) {
          localStorage.removeItem(`${userKey}_chat_${this.chatId}`);
        }
        localStorage.setItem(userKey, JSON.stringify(payload));
        const token = `${payload.themeId}|${payload.accentId}|${payload.bubbleStyle}`;
        await saveChatThemePreference(this.uid, token);
      }
    } catch (e) {
      showToast("Storage quota full. Try a smaller wallpaper.", "error");
      return;
    }

    this.close();
    showToast("Chat theme updated! ✨");
    if (this.onThemeApplied) {
      this.onThemeApplied({ ...payload, _isPerChat: this.applyScope === 'chat' });
    }
  }
}
