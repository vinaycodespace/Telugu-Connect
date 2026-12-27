// =========================================================
// Telugu Connect - Settings View Component
// =========================================================

import { updateProfile, compressImageFile, getUserProfile } from "../services/profileService.js";
import { fetchBlockedUids, unblockUser } from "../services/safetyService.js";
import { getUserAuthProviders, getCurrentAuthEmail } from "../services/authService.js";
import { INTEREST_TAGS, LOOKING_FOR_OPTIONS } from "../utils/constants.js";
import { escapeHtml, sanitizeImageUrl, showToast } from "../utils/helpers.js";

export class SettingsView {
  constructor({ onBack, onLogout, onDeleteAccount, onProfileUpdated, onUnblock, onOpenChatTheme }) {
    this.onBack = onBack;
    this.onLogout = onLogout;
    this.onDeleteAccount = onDeleteAccount;
    this.onProfileUpdated = onProfileUpdated;
    this.onUnblock = onUnblock;
    this.onOpenChatTheme = onOpenChatTheme;

    this.currentUser = null;
    this.pendingBase64Photo = null;
    this.selectedInterests = new Set();
    this.deleteOtpCode = null;

    this.initElements();
  }

  initElements() {
    this.backBtn = document.getElementById('settings-back-btn');
    this.nameInput = document.getElementById('edit-name');
    this.cityInput = document.getElementById('edit-city');
    this.lookingForSelect = document.getElementById('edit-looking-for');
    this.bioInput = document.getElementById('edit-bio');
    this.picPreview = document.getElementById('edit-pic-preview');
    this.picInput = document.getElementById('edit-pic-file');
    this.updateBtn = document.getElementById('update-profile-btn');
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

    if (this.picInput) {
      this.picInput.onchange = async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          showToast("Compressing photo...", "success");
          this.pendingBase64Photo = await compressImageFile(file);
          if (this.picPreview) {
            this.picPreview.style.backgroundImage = `url("${this.pendingBase64Photo}")`;
          }
          showToast("Photo processed!");
        } catch (err) {
          showToast(err.message || "Failed to process photo", "error");
        }
      };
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
    this.currentUser = currentUser;
    this.pendingBase64Photo = null;
    this.selectedInterests = new Set(currentUser.interests || []);

    if (this.nameInput) this.nameInput.value = currentUser.name || '';
    if (this.cityInput) this.cityInput.value = currentUser.city || '';
    if (this.lookingForSelect) {
      this.lookingForSelect.value = currentUser.lookingFor || LOOKING_FOR_OPTIONS[0];
    }
    if (this.bioInput) this.bioInput.value = currentUser.bio || '';
    if (this.picPreview) {
      const safePic = sanitizeImageUrl(currentUser.profilePicUrl, currentUser.name);
      this.picPreview.style.backgroundImage = `url("${safePic}")`;
    }

    this.renderInterestsPicker();
    this.loadBlockedUsers();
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

  async handleSave() {
    if (!this.currentUser) return;
    const name = this.nameInput.value.trim();
    const city = this.cityInput.value.trim();
    const bio = this.bioInput.value.trim();
    const lookingFor = this.lookingForSelect ? this.lookingForSelect.value : undefined;

    if (!name || !city) {
      showToast("Name and City are required!", "error");
      return;
    }

    if (this.updateBtn) {
      this.updateBtn.disabled = true;
      this.updateBtn.textContent = "Updating...";
    }

    try {
      const updates = {
        name,
        city,
        bio,
        lookingFor,
        interests: Array.from(this.selectedInterests)
      };

      if (this.pendingBase64Photo) {
        updates.profilePicUrl = this.pendingBase64Photo;
      }

      await updateProfile(this.currentUser.uid, updates);
      showToast("Profile updated successfully!");

      if (this.onProfileUpdated) {
        this.onProfileUpdated({ ...this.currentUser, ...updates });
      }
      this.onBack();
    } catch (err) {
      showToast(err.message || "Update failed", "error");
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
