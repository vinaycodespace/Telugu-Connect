// =========================================================
// Telugu Connect - Profile Details Modal Component
// =========================================================

import { escapeHtml, sanitizeImageUrl, formatLastSeen, isUserLiveActive } from "../utils/helpers.js";

export class ProfileModal {
  constructor() {
    this.modal = document.getElementById('user-details-modal');
    this.userPic = document.getElementById('modal-user-pic');
    this.userNameAge = document.getElementById('modal-user-name-age');
    this.userUsername = document.getElementById('modal-user-username');
    this.userCity = document.getElementById('modal-user-city');
    this.userLookingFor = document.getElementById('modal-user-looking');
    this.userStatus = document.getElementById('modal-user-status');
    this.userBio = document.getElementById('modal-user-bio');
    this.userInterestsContainer = document.getElementById('modal-user-interests');

    const closeBtn = document.getElementById('modal-close-btn');
    if (closeBtn) {
      closeBtn.onclick = () => this.close();
    }
    if (this.modal) {
      this.modal.onclick = (e) => {
        if (e.target === this.modal) this.close();
      };
    }
  }

  open(userData) {
    if (!this.modal || !userData) return;

    if (this.userPic) {
      const safePic = sanitizeImageUrl(userData.profilePicUrl, userData.name);
      this.userPic.style.backgroundImage = `url("${safePic}")`;
    }
    if (this.userNameAge) {
      this.userNameAge.textContent = `${userData.name}, ${userData.age}`;
    }
    if (this.userUsername) {
      this.userUsername.textContent = `@${userData.username || 'user'}`;
    }
    if (this.userCity) {
      this.userCity.textContent = userData.city || 'Not Specified';
    }
    if (this.userLookingFor) {
      if (userData.lookingFor) {
        this.userLookingFor.textContent = userData.lookingFor;
        this.userLookingFor.classList.remove('hidden');
      } else {
        this.userLookingFor.classList.add('hidden');
      }
    }
    if (this.userStatus) {
      this.userStatus.textContent = isUserLiveActive(userData) ? '🟢 Active now' : formatLastSeen(userData.lastActive);
    }
    if (this.userBio) {
      this.userBio.textContent = userData.bio || "Hey there! I am using Telugu Connect.";
    }

    if (this.userInterestsContainer) {
      const sharedSet = new Set(userData._sharedInterests || []);
      if (userData.interests && userData.interests.length > 0) {
        this.userInterestsContainer.innerHTML = userData.interests.map((tag) => {
          const isShared = sharedSet.has(tag);
          return `
            <span class="${
              isShared
                ? 'bg-pink-500 text-white border-pink-500'
                : 'bg-pink-50 dark:bg-gray-700 text-pink-600 dark:text-pink-300 border-pink-100 dark:border-gray-600'
            } border text-xs font-semibold px-3 py-1 rounded-full shadow-sm">
              ${isShared ? '✨ ' : ''}${escapeHtml(tag)}
            </span>
          `;
        }).join('');
        this.userInterestsContainer.parentElement.style.display = 'block';
      } else {
        this.userInterestsContainer.parentElement.style.display = 'none';
      }
    }

    this.modal.style.display = 'flex';
  }

  close() {
    if (this.modal) {
      this.modal.style.display = 'none';
    }
  }
}
