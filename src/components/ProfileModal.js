// =========================================================
// Telugu Connect - Profile Details Modal Component
// =========================================================

import {
  escapeHtml,
  sanitizeImageUrl,
  getInitialsAvatar,
  getActivityStatus
} from "../utils/helpers.js";
import { togglePlayAudio, stopCurrentAudio } from "../services/audioService.js";

export class ProfileModal {
  constructor() {
    this.modal = document.getElementById('user-details-modal');
    this.userPicImg = document.getElementById('modal-user-pic');
    this.thumbsRow = document.getElementById('modal-user-photos-strip');
    this.userNameAge = document.getElementById('modal-user-name-age');
    this.userUsername = document.getElementById('modal-user-username');
    this.userCity = document.getElementById('modal-user-city');
    this.userLookingFor = document.getElementById('modal-user-looking');
    this.userStatus = document.getElementById('modal-user-status');
    this.userBio = document.getElementById('modal-user-bio');
    this.userVoiceWrap = document.getElementById('modal-user-voice-wrap');
    this.userVoiceBtn = document.getElementById('modal-user-voice-btn');
    this.userPromptsWrap = document.getElementById('modal-user-prompts-wrap');
    this.userPromptsList = document.getElementById('modal-user-prompts');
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
    stopCurrentAudio();

    const rawPhotos = Array.isArray(userData.photos) && userData.photos.length > 0
      ? userData.photos
      : [userData.profilePicUrl];
    const photos = rawPhotos
      .filter(Boolean)
      .map((u) => sanitizeImageUrl(u, userData.name));
    if (photos.length === 0) photos.push(getInitialsAvatar(userData.name));

    if (this.userPicImg) {
      this.userPicImg.src = photos[0];
      this.userPicImg.alt = userData.name || 'Profile';
      this.userPicImg.onerror = () => {
        this.userPicImg.src = getInitialsAvatar(userData.name);
      };
    }

    if (this.thumbsRow) {
      if (photos.length > 1) {
        this.thumbsRow.classList.remove('hidden');
        this.thumbsRow.innerHTML = photos.map((url, idx) => `
          <button type="button" data-photo-idx="${idx}" class="w-12 h-12 rounded-xl overflow-hidden border-2 transition shrink-0 ${
            idx === 0 ? 'border-pink-500 scale-105' : 'border-transparent opacity-75'
          }">
            <img src="${url}" alt="Photo ${idx + 1}" class="w-full h-full object-cover" />
          </button>
        `).join('');

        this.thumbsRow.onclick = (e) => {
          const btn = e.target.closest('[data-photo-idx]');
          if (!btn) return;
          const idx = Number(btn.dataset.photoIdx);
          if (this.userPicImg && photos[idx]) {
            this.userPicImg.src = photos[idx];
          }
          Array.from(this.thumbsRow.children).forEach((el, i) => {
            el.className = `w-12 h-12 rounded-xl overflow-hidden border-2 transition shrink-0 ${
              i === idx ? 'border-pink-500 scale-105' : 'border-transparent opacity-75'
            }`;
          });
        };
      } else {
        this.thumbsRow.classList.add('hidden');
        this.thumbsRow.innerHTML = '';
      }
    }

    if (this.userNameAge) {
      const verifiedBadge = userData.isVerified
        ? ` <span class="inline-flex items-center gap-1 bg-sky-100 dark:bg-sky-900/50 text-sky-600 dark:text-sky-300 text-[11px] font-bold px-2 py-0.5 rounded-full align-middle"><i class="fa-solid fa-circle-check"></i> Verified</span>`
        : '';
      this.userNameAge.innerHTML = `${escapeHtml(userData.name)}, ${Number(userData.age) || 18}${verifiedBadge}`;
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
      const act = getActivityStatus(userData);
      if (act.state === 'active') {
        this.userStatus.textContent = '🟢 Active now';
      } else if (act.state === 'today') {
        this.userStatus.textContent = '🟡 Active today';
      } else {
        this.userStatus.textContent = act.label;
      }
    }
    if (this.userBio) {
      this.userBio.textContent = userData.bio || "Hey there! I am using Telugu Connect.";
    }

    // Voice Intro
    if (this.userVoiceWrap && this.userVoiceBtn) {
      if (userData.voiceIntroUrl) {
        this.userVoiceWrap.classList.remove('hidden');
        this.userVoiceBtn.innerHTML = `<i class="fa-solid fa-play"></i><span>Play Voice Intro (${Number(userData.voiceIntroDuration) || 15}s)</span>`;
        this.userVoiceBtn.onclick = () => {
          const playing = togglePlayAudio(
            `modal_intro_${userData.uid}`,
            userData.voiceIntroUrl,
            null,
            () => {
              this.userVoiceBtn.innerHTML = `<i class="fa-solid fa-play"></i><span>Play Voice Intro (${Number(userData.voiceIntroDuration) || 15}s)</span>`;
            }
          );
          this.userVoiceBtn.innerHTML = playing
            ? `<i class="fa-solid fa-pause"></i><span>Pause Voice Intro</span>`
            : `<i class="fa-solid fa-play"></i><span>Play Voice Intro (${Number(userData.voiceIntroDuration) || 15}s)</span>`;
        };
      } else {
        this.userVoiceWrap.classList.add('hidden');
      }
    }

    // Telugu Prompts
    if (this.userPromptsWrap && this.userPromptsList) {
      const validPrompts = Array.isArray(userData.prompts)
        ? userData.prompts.filter((p) => p && p.question && p.answer)
        : [];
      if (validPrompts.length > 0) {
        this.userPromptsWrap.classList.remove('hidden');
        this.userPromptsList.innerHTML = validPrompts.map((p) => `
          <div class="bg-pink-50/70 dark:bg-gray-700/50 border border-pink-100 dark:border-gray-600 p-3 rounded-xl">
            <p class="text-[11px] font-bold text-pink-600 dark:text-pink-300 mb-0.5">${escapeHtml(p.question)}</p>
            <p class="text-xs font-medium text-gray-800 dark:text-gray-100">${escapeHtml(p.answer)}</p>
          </div>
        `).join('');
      } else {
        this.userPromptsWrap.classList.add('hidden');
        this.userPromptsList.innerHTML = '';
      }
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
    stopCurrentAudio();
    if (this.modal) {
      this.modal.style.display = 'none';
    }
  }
}
