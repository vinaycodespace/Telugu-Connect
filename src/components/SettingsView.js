// =========================================================
// Telugu Connect - Settings & Profile View Component (v2)
// =========================================================

import { updateProfile, compressImageFile, getUserProfile } from "../services/profileService.js";
import { fetchBlockedUids, unblockUser } from "../services/safetyService.js";
import {
  getUserAuthProviders,
  getCurrentAuthEmail,
  isCurrentAuthEmailVerified,
  sendUserEmailVerification,
  refreshAuthUserVerified
} from "../services/authService.js";
import {
  startRecording,
  stopRecording,
  cancelRecording,
  togglePlayAudio,
  stopCurrentAudio
} from "../services/audioService.js";
import { INTEREST_TAGS, LOOKING_FOR_OPTIONS, TELUGU_PROMPTS } from "../utils/constants.js";
import {
  escapeHtml,
  sanitizeImageUrl,
  calculateProfileCompletion,
  showToast,
  triggerHaptic
} from "../utils/helpers.js";

export class SettingsView {
  constructor({ onBack, onLogout, onDeleteAccount, onProfileUpdated, onUnblock, onOpenChatTheme }) {
    this.onBack = onBack;
    this.onLogout = onLogout;
    this.onDeleteAccount = onDeleteAccount;
    this.onProfileUpdated = onProfileUpdated;
    this.onUnblock = onUnblock;
    this.onOpenChatTheme = onOpenChatTheme;

    this.currentUser = null;
    this.photos = []; // Up to 4 photos (slot 0 is primary profilePicUrl)
    this.selectedInterests = new Set();
    this.prompts = [
      { question: TELUGU_PROMPTS[0], answer: '' },
      { question: TELUGU_PROMPTS[1], answer: '' }
    ];
    this.voiceIntroUrl = '';
    this.voiceIntroDuration = 0;
    this.isRecordingIntro = false;
    this.deleteOtpCode = null;

    this.initElements();
  }

  initElements() {
    this.backBtn = document.getElementById('settings-back-btn');
    this.completionBar = document.getElementById('settings-completion-bar');
    this.completionPercent = document.getElementById('settings-completion-percent');
    this.completionHint = document.getElementById('settings-completion-hint');

    this.photosGrid = document.getElementById('settings-photos-grid');
    this.photoSlotInput = document.getElementById('settings-photo-slot-input');
    this.activePhotoSlotIndex = 0;

    this.nameInput = document.getElementById('edit-name');
    this.cityInput = document.getElementById('edit-city');
    this.lookingForSelect = document.getElementById('edit-looking-for');
    this.bioInput = document.getElementById('edit-bio');

    // Voice Intro Controls
    this.voiceRecordBtn = document.getElementById('settings-voice-record-btn');
    this.voicePlayBtn = document.getElementById('settings-voice-play-btn');
    this.voiceDeleteBtn = document.getElementById('settings-voice-delete-btn');
    this.voiceStatusText = document.getElementById('settings-voice-status');

    // Prompts Controls
    this.prompt1Select = document.getElementById('edit-prompt-1-q');
    this.prompt1Answer = document.getElementById('edit-prompt-1-a');
    this.prompt2Select = document.getElementById('edit-prompt-2-q');
    this.prompt2Answer = document.getElementById('edit-prompt-2-a');

    // Verified & Push Controls
    this.verifiedStatusText = document.getElementById('settings-verified-status');
    this.verifyEmailBtn = document.getElementById('settings-verify-email-btn');
    this.pushToggleBtn = document.getElementById('settings-push-toggle');
    this.pushStatusText = document.getElementById('settings-push-status');

    this.updateBtn = document.getElementById('update-profile-btn');
    this.saveStatusBox = document.getElementById('settings-save-status');
    this.chatThemeBtn = document.getElementById('settings-chat-theme-btn');
    this.blockedContainer = document.getElementById('blocked-users-list');
    this.logoutBtn = document.getElementById('settings-logout-btn');
    this.deleteBtn = document.getElementById('settings-delete-btn');
    this.interestsContainer = document.getElementById('settings-interests-picker');

    // Delete Account Modal Elements
    this.deleteModal = document.getElementById('delete-account-modal');
    this.deleteOtpDisplay = document.getElementById('delete-otp-display');
    this.deleteOtpInput = document.getElementById('delete-otp-input');
    this.deletePasswordWrap = document.getElementById('delete-password-wrap');
    this.deletePasswordInput = document.getElementById('delete-password-input');
    this.deleteProviderHint = document.getElementById('delete-provider-hint');
    this.deleteErrorText = document.getElementById('delete-modal-error');
    this.deleteConfirmBtn = document.getElementById('delete-confirm-btn');
    this.deleteCancelBtn = document.getElementById('delete-cancel-btn');
    this.deleteCloseBtn = document.getElementById('delete-close-btn');

    if (this.lookingForSelect) {
      this.lookingForSelect.innerHTML = LOOKING_FOR_OPTIONS.map((opt) =>
        `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`
      ).join('');
    }

    const promptOptionsHtml = TELUGU_PROMPTS.map((q) =>
      `<option value="${escapeHtml(q)}">${escapeHtml(q)}</option>`
    ).join('');
    if (this.prompt1Select) this.prompt1Select.innerHTML = promptOptionsHtml;
    if (this.prompt2Select) this.prompt2Select.innerHTML = promptOptionsHtml;

    this.bindEvents();
  }

  bindEvents() {
    if (this.backBtn) this.backBtn.onclick = () => this.onBack();
    if (this.logoutBtn) this.logoutBtn.onclick = () => this.onLogout();
    if (this.deleteBtn) this.deleteBtn.onclick = () => this.openDeleteModal();
    if (this.updateBtn) this.updateBtn.onclick = () => this.handleSave();
    if (this.chatThemeBtn) {
      this.chatThemeBtn.onclick = () => {
        if (this.onOpenChatTheme) this.onOpenChatTheme();
      };
    }

    if (this.deleteCancelBtn) this.deleteCancelBtn.onclick = () => this.closeDeleteModal();
    if (this.deleteCloseBtn) this.deleteCloseBtn.onclick = () => this.closeDeleteModal();
    if (this.deleteModal) {
      this.deleteModal.onclick = (e) => {
        if (e.target === this.deleteModal) this.closeDeleteModal();
      };
    }
    if (this.deleteConfirmBtn) {
      this.deleteConfirmBtn.onclick = () => this.confirmDeleteAccount();
    }

    // Multi-Photo Grid Events
    if (this.photosGrid && this.photoSlotInput) {
      this.photosGrid.addEventListener('click', (e) => {
        const removeBtn = e.target.closest('[data-remove-photo]');
        if (removeBtn) {
          e.stopPropagation();
          const idx = Number(removeBtn.dataset.removePhoto);
          this.removePhotoAt(idx);
          return;
        }
        const slot = e.target.closest('[data-photo-slot]');
        if (slot) {
          this.activePhotoSlotIndex = Number(slot.dataset.photoSlot);
          this.photoSlotInput.click();
        }
      });

      this.photoSlotInput.onchange = async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          showToast("Optimizing HD photo...", "success");
          const compressed = await compressImageFile(file);
          if (this.activePhotoSlotIndex < this.photos.length) {
            this.photos[this.activePhotoSlotIndex] = compressed;
          } else if (this.photos.length < 4) {
            this.photos.push(compressed);
          }
          this.renderPhotosGrid();
          this.refreshCompletionMeter();
          showToast("Photo added! Tap Update Profile to save.");
        } catch (err) {
          showToast(err.message || "Failed to process photo", "error");
        } finally {
          e.target.value = '';
        }
      };
    }

    // 15s Voice Intro Events
    if (this.voiceRecordBtn) {
      this.voiceRecordBtn.onclick = () => this.toggleVoiceIntroRecording();
    }
    if (this.voicePlayBtn) {
      this.voicePlayBtn.onclick = () => this.toggleVoiceIntroPlayback();
    }
    if (this.voiceDeleteBtn) {
      this.voiceDeleteBtn.onclick = () => {
        stopCurrentAudio();
        this.voiceIntroUrl = '';
        this.voiceIntroDuration = 0;
        this.renderVoiceIntroUI();
        this.refreshCompletionMeter();
        showToast("Voice intro removed (tap Update Profile to save)");
      };
    }

    // Live completion meter updates on bio/prompt edits
    this.bioInput?.addEventListener('input', () => this.refreshCompletionMeter());
    this.prompt1Answer?.addEventListener('input', () => this.refreshCompletionMeter());
    this.prompt2Answer?.addEventListener('input', () => this.refreshCompletionMeter());

    // Email verification trigger
    if (this.verifyEmailBtn) {
      this.verifyEmailBtn.onclick = () => this.handleVerifyAction();
    }

    // Push notifications toggle
    if (this.pushToggleBtn) {
      this.pushToggleBtn.onclick = () => this.handlePushToggle();
    }

    if (this.interestsContainer) {
      this.interestsContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-interest-label]');
        if (btn) {
          this.toggleInterest(btn.dataset.interestLabel);
        }
      });
    }

    if (this.blockedContainer) {
      this.blockedContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-unblock-uid]');
        if (btn) {
          this.handleUnblock(btn.dataset.unblockUid);
        }
      });
    }
  }

  load(currentUser) {
    if (!currentUser) return;
    stopCurrentAudio();
    if (this.isRecordingIntro) {
      cancelRecording();
      this.isRecordingIntro = false;
    }

    this.currentUser = currentUser;
    this.selectedInterests = new Set(currentUser.interests || []);

    // Load photos cleanly (backward compatible with single profilePicUrl)
    if (Array.isArray(currentUser.photos) && currentUser.photos.length > 0) {
      this.photos = [...currentUser.photos].slice(0, 4);
    } else if (currentUser.profilePicUrl && !currentUser.profilePicUrl.startsWith('data:image/svg+xml')) {
      this.photos = [currentUser.profilePicUrl];
    } else {
      this.photos = [];
    }

    this.voiceIntroUrl = currentUser.voiceIntroUrl || '';
    this.voiceIntroDuration = Number(currentUser.voiceIntroDuration) || 0;

    if (this.nameInput) this.nameInput.value = currentUser.name || '';
    if (this.cityInput) this.cityInput.value = currentUser.city || '';
    if (this.lookingForSelect) {
      this.lookingForSelect.value = currentUser.lookingFor || LOOKING_FOR_OPTIONS[0];
    }
    if (this.bioInput) this.bioInput.value = currentUser.bio || '';

    // Load prompts
    const savedPrompts = Array.isArray(currentUser.prompts) ? currentUser.prompts : [];
    if (this.prompt1Select) this.prompt1Select.value = savedPrompts[0]?.question || TELUGU_PROMPTS[0];
    if (this.prompt1Answer) this.prompt1Answer.value = savedPrompts[0]?.answer || '';
    if (this.prompt2Select) this.prompt2Select.value = savedPrompts[1]?.question || TELUGU_PROMPTS[1];
    if (this.prompt2Answer) this.prompt2Answer.value = savedPrompts[1]?.answer || '';

    if (this.saveStatusBox) {
      this.saveStatusBox.classList.add('hidden');
      this.saveStatusBox.textContent = '';
    }

    this.renderPhotosGrid();
    this.renderVoiceIntroUI();
    this.renderInterestsPicker();
    this.renderVerificationUI();
    this.renderPushUI();
    this.refreshCompletionMeter();
    this.loadBlockedUsers();
  }

  refreshCompletionMeter() {
    const draftUser = {
      ...(this.currentUser || {}),
      photos: this.photos,
      profilePicUrl: this.photos[0] || this.currentUser?.profilePicUrl || '',
      bio: this.bioInput?.value || '',
      interests: Array.from(this.selectedInterests),
      voiceIntroUrl: this.voiceIntroUrl,
      prompts: [
        { question: this.prompt1Select?.value || '', answer: this.prompt1Answer?.value || '' },
        { question: this.prompt2Select?.value || '', answer: this.prompt2Answer?.value || '' }
      ]
    };

    const { percent, hint } = calculateProfileCompletion(draftUser);
    if (this.completionBar) this.completionBar.style.width = `${percent}%`;
    if (this.completionPercent) this.completionPercent.textContent = `${percent}%`;
    if (this.completionHint) this.completionHint.textContent = hint;
  }

  renderPhotosGrid() {
    if (!this.photosGrid) return;
    const slots = [0, 1, 2, 3];
    this.photosGrid.innerHTML = slots.map((idx) => {
      const url = this.photos[idx];
      if (url) {
        const safeUrl = sanitizeImageUrl(url, this.currentUser?.name);
        return `
          <div data-photo-slot="${idx}" class="relative aspect-[3/4] rounded-2xl overflow-hidden border-2 ${idx === 0 ? 'border-pink-500' : 'border-gray-200 dark:border-gray-700'} bg-gray-100 dark:bg-gray-800 cursor-pointer shadow-sm group">
            <img src="${safeUrl}" alt="Photo ${idx + 1}" class="w-full h-full object-cover" />
            ${idx === 0 ? '<span class="absolute bottom-1.5 left-1.5 bg-pink-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-md shadow">MAIN</span>' : ''}
            <button type="button" data-remove-photo="${idx}" class="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/65 text-white text-xs flex items-center justify-center hover:bg-red-500 transition" title="Remove photo">
              <i class="fa-solid fa-xmark pointer-events-none"></i>
            </button>
          </div>
        `;
      }
      return `
        <button type="button" data-photo-slot="${idx}" class="aspect-[3/4] rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 hover:border-pink-400 flex flex-col items-center justify-center gap-1 text-gray-400 hover:text-pink-500 transition cursor-pointer">
          <i class="fa-solid fa-plus text-base"></i>
          <span class="text-[10px] font-bold">${idx === 0 ? 'Main Photo' : `Photo ${idx + 1}`}</span>
        </button>
      `;
    }).join('');
  }

  removePhotoAt(idx) {
    if (idx < 0 || idx >= this.photos.length) return;
    if (this.photos.length === 1) {
      showToast("Keep at least 1 profile photo or tap to replace it", "warning");
      return;
    }
    this.photos.splice(idx, 1);
    this.renderPhotosGrid();
    this.refreshCompletionMeter();
    showToast("Photo removed (tap Update Profile to save)");
  }

  async toggleVoiceIntroRecording() {
    if (this.isRecordingIntro) {
      await this.finishVoiceIntroRecording();
      return;
    }
    try {
      stopCurrentAudio();
      this.isRecordingIntro = true;
      if (this.voiceRecordBtn) {
        this.voiceRecordBtn.innerHTML = `<i class="fa-solid fa-stop"></i><span>Stop (0s / 15s)</span>`;
        this.voiceRecordBtn.classList.add('recording-pulse', 'bg-red-500', 'text-white');
      }
      if (this.voiceStatusText) this.voiceStatusText.textContent = "Recording... tap Stop when done";

      await startRecording(
        (sec) => {
          if (this.voiceRecordBtn) {
            this.voiceRecordBtn.innerHTML = `<i class="fa-solid fa-stop"></i><span>Stop (${sec}s / 15s)</span>`;
          }
        },
        () => {
          this.finishVoiceIntroRecording();
        },
        15
      );
    } catch (err) {
      this.isRecordingIntro = false;
      this.renderVoiceIntroUI();
      showToast(err.message || "Microphone access denied", "error");
    }
  }

  async finishVoiceIntroRecording() {
    if (!this.isRecordingIntro) return;
    this.isRecordingIntro = false;
    try {
      const { audioDataUrl, duration } = await stopRecording();
      this.voiceIntroUrl = audioDataUrl;
      this.voiceIntroDuration = Math.min(15, duration);
      this.renderVoiceIntroUI();
      this.refreshCompletionMeter();
      showToast("Voice intro captured! Tap Update Profile to save.");
    } catch (err) {
      this.renderVoiceIntroUI();
      showToast(err.message || "Voice intro failed", "error");
    }
  }

  renderVoiceIntroUI() {
    if (this.voiceRecordBtn) {
      this.voiceRecordBtn.classList.remove('recording-pulse', 'bg-red-500', 'text-white');
      this.voiceRecordBtn.innerHTML = `<i class="fa-solid fa-microphone"></i><span>${this.voiceIntroUrl ? 'Re-record 15s Bio' : 'Record 15s Intro'}</span>`;
    }
    if (this.voicePlayBtn) {
      this.voicePlayBtn.classList.toggle('hidden', !this.voiceIntroUrl);
      this.voicePlayBtn.innerHTML = `<i class="fa-solid fa-play"></i><span>Play (${this.voiceIntroDuration || 15}s)</span>`;
    }
    if (this.voiceDeleteBtn) {
      this.voiceDeleteBtn.classList.toggle('hidden', !this.voiceIntroUrl);
    }
    if (this.voiceStatusText) {
      this.voiceStatusText.textContent = this.voiceIntroUrl
        ? `Saved ${this.voiceIntroDuration || 15}s audio bio ready`
        : "Record a short 15-second voice greeting to stand out!";
    }
  }

  toggleVoiceIntroPlayback() {
    if (!this.voiceIntroUrl || !this.voicePlayBtn) return;
    const playing = togglePlayAudio(
      'settings_voice_preview',
      this.voiceIntroUrl,
      null,
      () => {
        this.voicePlayBtn.innerHTML = `<i class="fa-solid fa-play"></i><span>Play (${this.voiceIntroDuration || 15}s)</span>`;
      }
    );
    this.voicePlayBtn.innerHTML = playing
      ? `<i class="fa-solid fa-pause"></i><span>Pause</span>`
      : `<i class="fa-solid fa-play"></i><span>Play (${this.voiceIntroDuration || 15}s)</span>`;
  }

  renderVerificationUI() {
    const emailVerified = isCurrentAuthEmailVerified();
    const isVerified = !!(this.currentUser?.isVerified || emailVerified);

    if (this.verifiedStatusText) {
      this.verifiedStatusText.innerHTML = isVerified
        ? `<span class="text-sky-500 font-bold inline-flex items-center gap-1"><i class="fa-solid fa-circle-check"></i> Verified Profile</span>`
        : `<span class="text-gray-500 dark:text-gray-400">Not verified yet</span>`;
    }
    if (this.verifyEmailBtn) {
      if (this.currentUser?.isVerified) {
        this.verifyEmailBtn.classList.add('hidden');
      } else if (emailVerified) {
        this.verifyEmailBtn.classList.remove('hidden');
        this.verifyEmailBtn.textContent = "Activate Badge ✓";
      } else {
        this.verifyEmailBtn.classList.remove('hidden');
        this.verifyEmailBtn.textContent = "Verify Email";
      }
    }
  }

  async handleVerifyAction() {
    if (!this.currentUser) return;
    try {
      const alreadyVerified = await refreshAuthUserVerified();
      if (alreadyVerified) {
        await updateProfile(this.currentUser.uid, { isVerified: true });
        this.currentUser.isVerified = true;
        this.renderVerificationUI();
        if (this.onProfileUpdated) this.onProfileUpdated(this.currentUser);
        showToast("Verified ✓ badge activated on your profile!");
      } else {
        await sendUserEmailVerification();
        showToast("Verification email sent! Click the link in your inbox, then tap Verify Email again.", "success");
      }
    } catch (err) {
      showToast(err.message || "Could not verify email right now", "error");
    }
  }

  renderPushUI() {
    if (!this.pushToggleBtn || !this.pushStatusText) return;
    if (!('Notification' in window)) {
      this.pushToggleBtn.disabled = true;
      this.pushToggleBtn.textContent = "Unsupported";
      this.pushStatusText.textContent = "Browser notifications are not supported here.";
      return;
    }
    const perm = Notification.permission;
    const enabled = localStorage.getItem('tc_push_enabled') === 'true' && perm === 'granted';

    if (perm === 'denied') {
      this.pushToggleBtn.textContent = "Blocked";
      this.pushToggleBtn.className = "px-3.5 py-2 rounded-xl text-xs font-bold bg-gray-200 dark:bg-gray-700 text-gray-500";
      this.pushStatusText.textContent = "Notifications blocked in browser settings.";
    } else if (enabled) {
      this.pushToggleBtn.textContent = "Enabled ✓";
      this.pushToggleBtn.className = "px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-white shadow-sm active:scale-95 transition";
      this.pushStatusText.textContent = "You'll get alerts for new matches & messages.";
    } else {
      this.pushToggleBtn.textContent = "Enable Alerts";
      this.pushToggleBtn.className = "px-3.5 py-2 rounded-xl text-xs font-bold bg-pink-500 text-white shadow-sm active:scale-95 transition";
      this.pushStatusText.textContent = "Turn on alerts for matches & messages.";
    }
  }

  async handlePushToggle() {
    if (!('Notification' in window)) return;
    const currentlyEnabled = localStorage.getItem('tc_push_enabled') === 'true' && Notification.permission === 'granted';

    if (currentlyEnabled) {
      localStorage.setItem('tc_push_enabled', 'false');
      this.renderPushUI();
      showToast("Notifications muted");
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      localStorage.setItem('tc_push_enabled', 'true');
      showToast("Match & chat notifications enabled ✓");
    } else {
      localStorage.setItem('tc_push_enabled', 'false');
      showToast("Notification permission not granted", "warning");
    }
    this.renderPushUI();
  }

  renderInterestsPicker() {
    if (!this.interestsContainer) return;

    this.interestsContainer.innerHTML = INTEREST_TAGS.map((tag) => {
      const isSelected = this.selectedInterests.has(tag.label);
      return `
        <button type="button" data-interest-label="${escapeHtml(tag.label)}" class="interest-chip px-3 py-1.5 rounded-full text-xs font-bold transition-all border ${
          isSelected
            ? 'bg-pink-500 text-white border-pink-500 shadow-sm'
            : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700'
        }">
          ${escapeHtml(tag.label)}
        </button>
      `;
    }).join('');
  }

  toggleInterest(tagLabel) {
    if (this.selectedInterests.has(tagLabel)) {
      this.selectedInterests.delete(tagLabel);
    } else {
      if (this.selectedInterests.size >= 5) {
        showToast("Maximum 5 interests allowed", "warning");
        return;
      }
      this.selectedInterests.add(tagLabel);
    }
    this.renderInterestsPicker();
    this.refreshCompletionMeter();
  }

  async loadBlockedUsers() {
    if (!this.blockedContainer || !this.currentUser) return;

    this.blockedContainer.innerHTML = `<p class="text-xs text-gray-400">Loading blocked list...</p>`;

    try {
      const blockedUids = await fetchBlockedUids(this.currentUser.uid);

      if (blockedUids.length === 0) {
        this.blockedContainer.innerHTML = `<p class="text-xs text-gray-400">No blocked users.</p>`;
        return;
      }

      this.blockedContainer.innerHTML = '';

      for (const targetUid of blockedUids) {
        const targetData = await getUserProfile(targetUid);
        if (targetData) {
          const item = document.createElement('div');
          item.className = "flex justify-between items-center bg-gray-100 dark:bg-gray-800 p-2.5 rounded-xl";
          const safePic = sanitizeImageUrl(targetData.profilePicUrl, targetData.name);

          item.innerHTML = `
            <div class="flex items-center gap-3">
              <div class="blocked-pic w-9 h-9 rounded-full bg-cover bg-center shadow-sm"></div>
              <span class="font-bold text-sm text-gray-800 dark:text-white">${escapeHtml(targetData.name)}</span>
            </div>
            <button type="button" data-unblock-uid="${escapeHtml(targetUid)}" class="text-xs bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 px-3 py-1.5 rounded-lg font-bold hover:bg-red-200 transition">
              Unblock
            </button>
          `;
          const picEl = item.querySelector('.blocked-pic');
          if (picEl) picEl.style.backgroundImage = `url("${safePic}")`;
          this.blockedContainer.appendChild(item);
        }
      }
    } catch (err) {
      this.blockedContainer.innerHTML = `<p class="text-xs text-red-400">Error loading blocked list.</p>`;
    }
  }

  async handleUnblock(targetUid) {
    try {
      await unblockUser(this.currentUser.uid, targetUid);
      showToast("User unblocked!");
      if (this.onUnblock) this.onUnblock(targetUid);
      this.loadBlockedUsers();
    } catch (err) {
      showToast("Failed to unblock", "error");
    }
  }

  setSaveStatus(message, isError = false) {
    if (!this.saveStatusBox) return;
    this.saveStatusBox.textContent = message;
    this.saveStatusBox.className = `w-full text-xs font-bold px-3.5 py-2.5 rounded-xl text-center transition ${
      isError
        ? 'bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800'
        : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
    }`;
    this.saveStatusBox.classList.remove('hidden');
  }

  async handleSave() {
    if (!this.currentUser) return;
    const name = this.nameInput.value.trim();
    const city = this.cityInput.value.trim();
    const bio = this.bioInput.value.trim();
    const lookingFor = this.lookingForSelect ? this.lookingForSelect.value : undefined;

    if (!name || !city) {
      this.setSaveStatus("Name and City are required.", true);
      showToast("Name and City are required!", "error");
      return;
    }

    if (this.updateBtn) {
      this.updateBtn.disabled = true;
      this.updateBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1.5"></i> Saving Profile...`;
    }

    try {
      const promptsPayload = [
        { question: this.prompt1Select?.value || '', answer: this.prompt1Answer?.value.trim() || '' },
        { question: this.prompt2Select?.value || '', answer: this.prompt2Answer?.value.trim() || '' }
      ].filter((p) => p.question && p.answer);

      const updates = {
        name,
        city,
        bio,
        lookingFor,
        interests: Array.from(this.selectedInterests),
        prompts: promptsPayload,
        voiceIntroUrl: this.voiceIntroUrl,
        voiceIntroDuration: this.voiceIntroDuration,
        ...(isCurrentAuthEmailVerified() ? { isVerified: true } : {})
      };

      if (this.photos.length > 0) {
        updates.photos = this.photos;
        updates.profilePicUrl = this.photos[0];
      }

      const saved = await updateProfile(this.currentUser.uid, updates);
      this.currentUser = { ...this.currentUser, ...saved };

      triggerHaptic([15]);
      this.refreshCompletionMeter();
      this.setSaveStatus("Profile updated successfully ✓", false);
      showToast("Profile updated successfully ✓");

      if (this.onProfileUpdated) {
        this.onProfileUpdated(this.currentUser);
      }
    } catch (err) {
      const errMsg = err.message || "Update failed. Please try again.";
      this.setSaveStatus(errMsg, true);
      showToast(errMsg, "error");
    } finally {
      if (this.updateBtn) {
        this.updateBtn.disabled = false;
        this.updateBtn.textContent = "Update Profile";
      }
    }
  }

  openDeleteModal() {
    if (!this.deleteModal) return;

    this.deleteOtpCode = String(Math.floor(1000 + Math.random() * 9000));
    if (this.deleteOtpDisplay) this.deleteOtpDisplay.textContent = this.deleteOtpCode;
    if (this.deleteOtpInput) this.deleteOtpInput.value = '';
    if (this.deletePasswordInput) this.deletePasswordInput.value = '';
    if (this.deleteErrorText) {
      this.deleteErrorText.textContent = '';
      this.deleteErrorText.classList.add('hidden');
    }

    const providers = getUserAuthProviders();
    const needsPassword = providers.includes('password');
    if (this.deletePasswordWrap) {
      this.deletePasswordWrap.classList.toggle('hidden', !needsPassword);
    }
    if (this.deleteProviderHint) {
      const email = getCurrentAuthEmail();
      this.deleteProviderHint.textContent = needsPassword
        ? `For security, enter your password${email ? ` (${email})` : ''} to confirm.`
        : "You'll be asked to confirm via Google Sign-In so deletion completes cleanly.";
    }

    this.deleteModal.style.display = 'flex';
  }

  closeDeleteModal() {
    if (this.deleteModal) this.deleteModal.style.display = 'none';
  }

  showDeleteError(msg) {
    if (this.deleteErrorText) {
      this.deleteErrorText.textContent = msg;
      this.deleteErrorText.classList.remove('hidden');
    } else {
      showToast(msg, "error");
    }
  }

  async confirmDeleteAccount() {
    const typedOtp = this.deleteOtpInput?.value.trim() || '';
    if (typedOtp !== this.deleteOtpCode) {
      this.showDeleteError("Confirmation OTP does not match.");
      return;
    }

    const providers = getUserAuthProviders();
    const needsPassword = providers.includes('password');
    const password = this.deletePasswordInput?.value || '';

    if (needsPassword && !password) {
      this.showDeleteError("Please enter your current password.");
      return;
    }

    if (this.deleteConfirmBtn) {
      this.deleteConfirmBtn.disabled = true;
      this.deleteConfirmBtn.textContent = "Verifying & Deleting...";
    }

    try {
      await this.onDeleteAccount({ password });
      this.closeDeleteModal();
    } catch (err) {
      this.showDeleteError(err.message || "Could not delete account.");
    } finally {
      if (this.deleteConfirmBtn) {
        this.deleteConfirmBtn.disabled = false;
        this.deleteConfirmBtn.textContent = "Permanently Delete";
      }
    }
  }
}
