// =========================================================
// Telugu Connect - Swipe Deck Component (v2)
// =========================================================

import {
  escapeHtml,
  sanitizeImageUrl,
  getInitialsAvatar,
  triggerHaptic,
  getActivityStatus
} from "../utils/helpers.js";
import { togglePlayAudio, stopCurrentAudio } from "../services/audioService.js";

export class SwipeDeck {
  constructor({ containerId, onSwipe, onUndo, onCardClick }) {
    this.container = document.getElementById(containerId);
    this.onSwipe = onSwipe;
    this.onUndo = onUndo;
    this.onCardClick = onCardClick;
    this.currentProfile = null;
    this.photos = [];
    this.photoIndex = 0;
    this.isDragging = false;
    this.startX = 0;
    this.currentX = 0;
    this.cardEl = null;

    this.bindEvents();
  }

  bindEvents() {
    const passBtn = document.getElementById('deck-btn-pass');
    const likeBtn = document.getElementById('deck-btn-like');
    const superBtn = document.getElementById('deck-btn-superlike');
    const undoBtn = document.getElementById('deck-btn-undo');

    if (passBtn) passBtn.onclick = () => this.triggerAction('pass');
    if (likeBtn) likeBtn.onclick = () => this.triggerAction('like');
    if (superBtn) superBtn.onclick = () => this.triggerAction('superlike');
    if (undoBtn) undoBtn.onclick = () => {
      triggerHaptic([12]);
      stopCurrentAudio();
      if (this.onUndo) this.onUndo();
    };
  }

  setUndoAvailable(canUndo) {
    const undoBtn = document.getElementById('deck-btn-undo');
    if (!undoBtn) return;
    undoBtn.disabled = !canUndo;
    undoBtn.classList.toggle('opacity-40', !canUndo);
    undoBtn.classList.toggle('cursor-not-allowed', !canUndo);
  }

  renderLoading() {
    stopCurrentAudio();
    const actionsLayer = document.getElementById('deck-actions-layer');
    if (actionsLayer) actionsLayer.style.display = 'none';
    if (!this.container) return;

    this.container.innerHTML = `
      <div class="bg-white dark:bg-gray-800 w-full max-w-sm rounded-3xl p-8 text-center flex flex-col justify-center items-center h-[450px] shadow-xl border border-gray-100 dark:border-gray-700 animate-pulse">
        <div class="w-16 h-16 rounded-full bg-pink-100 dark:bg-gray-700 flex items-center justify-center mb-4">
          <i class="fa-solid fa-spinner fa-spin text-2xl text-pink-500"></i>
        </div>
        <h3 class="text-lg font-black text-gray-800 dark:text-white mb-1">Finding Profiles...</h3>
        <p class="text-xs text-gray-400">Discovering Telugu youth matching your vibe</p>
      </div>
    `;
  }

  renderEmpty(pollHtml = '', bindPollFn = null) {
    stopCurrentAudio();
    this.currentProfile = null;
    const actionsLayer = document.getElementById('deck-actions-layer');
    if (actionsLayer) actionsLayer.style.display = 'none';
    if (!this.container) return;

    this.container.innerHTML = `
      <div class="w-full max-w-sm flex flex-col gap-3 max-h-full overflow-y-auto py-1">
        ${pollHtml}
        <div class="bg-white dark:bg-gray-800 w-full rounded-3xl p-6 text-center flex flex-col justify-center items-center shadow-xl border border-gray-100 dark:border-gray-700">
          <div class="w-16 h-16 bg-pink-50 dark:bg-gray-700 rounded-full flex items-center justify-center text-3xl mb-3">
            🌍
          </div>
          <h3 class="text-xl font-black text-gray-800 dark:text-white mb-1.5">No Profiles Left!</h3>
          <p class="text-xs text-gray-500 dark:text-gray-400 mb-5 max-w-xs">
            You've seen everyone matching your current filters. Adjust filters or refresh to review profiles!
          </p>
          <button id="btn-refresh-feed" class="bg-gradient-to-r from-pink-500 to-orange-400 text-white font-bold py-3 px-6 rounded-full shadow-lg active:scale-95 transition text-sm flex items-center gap-2">
            <span>Refresh Feed</span>
            <span>🔄</span>
          </button>
        </div>
      </div>
    `;

    if (bindPollFn) bindPollFn();

    const refreshBtn = document.getElementById('btn-refresh-feed');
    if (refreshBtn) {
      refreshBtn.onclick = () => {
        refreshBtn.disabled = true;
        refreshBtn.classList.add('opacity-75', 'cursor-wait');
        refreshBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i><span>Refreshing...</span>`;
        this.renderLoading();
        window.dispatchEvent(new CustomEvent('tc:refresh_feed'));
      };
    }
  }

  renderPollInterstitial(pollHtml, bindPollFn, onContinue) {
    stopCurrentAudio();
    const actionsLayer = document.getElementById('deck-actions-layer');
    if (actionsLayer) actionsLayer.style.display = 'none';
    if (!this.container) return;

    this.container.innerHTML = `
      <div class="w-full max-w-sm flex flex-col gap-3">
        ${pollHtml}
        <button id="btn-poll-continue" class="w-full bg-white dark:bg-gray-800 text-pink-500 font-bold py-3 rounded-2xl shadow-md border border-pink-100 dark:border-gray-700 active:scale-95 transition text-sm">
          Back to Swiping 🔥
        </button>
      </div>
    `;

    if (bindPollFn) bindPollFn();

    const continueBtn = document.getElementById('btn-poll-continue');
    if (continueBtn) {
      continueBtn.onclick = () => {
        if (onContinue) onContinue();
      };
    }
  }

  render(profile) {
    stopCurrentAudio();
    this.currentProfile = profile;
    const actionsLayer = document.getElementById('deck-actions-layer');

    if (!profile) {
      this.renderEmpty();
      return;
    }

    if (actionsLayer) actionsLayer.style.display = 'flex';

    // Build photo list cleanly (backward compatible with single profilePicUrl)
    const rawPhotos = Array.isArray(profile.photos) && profile.photos.length > 0
      ? profile.photos
      : [profile.profilePicUrl];
    this.photos = rawPhotos
      .filter(Boolean)
      .map((u) => sanitizeImageUrl(u, profile.name));
    if (this.photos.length === 0) {
      this.photos = [getInitialsAvatar(profile.name)];
    }
    this.photoIndex = 0;

    const sharedSet = new Set(profile._sharedInterests || []);
    const activity = getActivityStatus(profile);

    let interestChipsHtml = '';
    if (profile.interests && profile.interests.length > 0) {
      interestChipsHtml = `
        <div class="flex flex-wrap gap-1.5 mt-2">
          ${profile.interests.slice(0, 4).map((tag) => {
            const isShared = sharedSet.has(tag);
            return `
              <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border backdrop-blur-md ${
                isShared
                  ? 'bg-pink-500/85 text-white border-pink-300 shadow-sm'
                  : 'bg-white/20 text-white border-white/20'
              }">
                ${isShared ? '✨ ' : ''}${escapeHtml(tag)}
              </span>
            `;
          }).join('')}
        </div>
      `;
    }

    // Multi-photo progress bars
    const photoDotsHtml = this.photos.length > 1
      ? `
        <div id="card-photo-indicators" class="absolute top-2.5 left-3 right-3 flex gap-1 z-40 pointer-events-none">
          ${this.photos.map((_, idx) => `
            <div class="h-1 flex-1 rounded-full transition-all ${idx === 0 ? 'bg-white shadow' : 'bg-white/40'}"></div>
          `).join('')}
        </div>
      `
      : '';

    const activityBadgeHtml = activity.state === 'active'
      ? `
        <span class="inline-flex items-center gap-1.5 bg-black/55 backdrop-blur-md text-white text-[11px] font-bold px-2.5 py-1 rounded-full border border-white/15">
          <span class="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span> Active now
        </span>
      `
      : activity.state === 'today'
      ? `
        <span class="inline-flex items-center gap-1.5 bg-black/45 backdrop-blur-md text-emerald-200 text-[11px] font-semibold px-2.5 py-1 rounded-full border border-white/10">
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> Active today
        </span>
      `
      : '';

    const topBadgesHtml = `
      <div class="absolute ${this.photos.length > 1 ? 'top-6' : 'top-4'} left-4 right-4 flex justify-between items-start z-30 pointer-events-none gap-2">
        <div class="flex flex-wrap gap-1.5">
          ${activityBadgeHtml}
          ${profile.lookingFor ? `
            <span class="inline-flex items-center bg-black/55 backdrop-blur-md text-pink-200 text-[11px] font-bold px-2.5 py-1 rounded-full border border-white/15">
              ${escapeHtml(profile.lookingFor)}
            </span>
          ` : ''}
        </div>
        ${sharedSet.size > 0 ? `
          <span class="bg-gradient-to-r from-pink-500 to-orange-400 text-white text-[11px] font-extrabold px-2.5 py-1 rounded-full shadow-md shrink-0">
            ✨ ${sharedSet.size} Match${sharedSet.size > 1 ? 'es' : ''}
          </span>
        ` : ''}
      </div>
    `;

    const voiceIntroHtml = profile.voiceIntroUrl
      ? `
        <button type="button" id="card-voice-intro-btn" class="pointer-events-auto mt-2 inline-flex items-center gap-2 bg-white/20 hover:bg-white/30 backdrop-blur-md text-white text-xs font-bold px-3 py-1.5 rounded-full border border-white/25 shadow active:scale-95 transition">
          <i class="fa-solid fa-play text-[10px]" id="card-voice-icon"></i>
          <span>Voice Intro · ${Number(profile.voiceIntroDuration) || 15}s</span>
        </button>
      `
      : '';

    const firstPrompt = Array.isArray(profile.prompts)
      ? profile.prompts.find((p) => p && p.question && p.answer)
      : null;

    const promptPreviewHtml = firstPrompt
      ? `<p class="text-pink-200/95 text-[11px] mt-1.5 line-clamp-1 font-medium"><span class="opacity-75">${escapeHtml(firstPrompt.question)}</span> "${escapeHtml(firstPrompt.answer)}"</p>`
      : '';

    const verifiedBadgeHtml = profile.isVerified
      ? `<span class="inline-flex items-center gap-1 bg-sky-500/90 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full shadow-sm ml-1.5 align-middle" title="Verified Profile"><i class="fa-solid fa-circle-check"></i> Verified</span>`
      : '';

    this.container.innerHTML = `
      <div id="profile-card" class="bg-white dark:bg-gray-800 w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden relative cursor-pointer select-none border border-gray-100 dark:border-gray-700">
        <div id="card-photo-area" class="h-[440px] sm:h-[460px] bg-gray-200 dark:bg-gray-700 relative overflow-hidden">
          <img id="card-photo-img" src="${this.photos[0]}" alt="${escapeHtml(profile.name)}" class="w-full h-full object-cover object-center select-none pointer-events-none" decoding="async" />
          ${photoDotsHtml}
          ${topBadgesHtml}

          <!-- Stamps -->
          <div id="stamp-like" class="stamp absolute top-16 left-6 border-4 border-green-500 text-green-500 font-black text-3xl px-3 py-1 rounded-xl transform -rotate-12 opacity-0 z-40 bg-white/30 backdrop-blur-sm">
            LIKE ❤️
          </div>
          <div id="stamp-nope" class="stamp absolute top-16 right-6 border-4 border-red-500 text-red-500 font-black text-3xl px-3 py-1 rounded-xl transform rotate-12 opacity-0 z-40 bg-white/30 backdrop-blur-sm">
            NOPE ✕
          </div>

          <!-- Bottom Gradient Info -->
          <div class="p-5 sm:p-6 absolute bottom-0 w-full bg-gradient-to-t from-black via-black/80 to-transparent pt-24 pointer-events-none z-20">
            <div class="flex items-end justify-between gap-2">
              <div class="min-w-0">
                <h2 class="text-2xl sm:text-3xl font-black text-white drop-shadow-md leading-tight">
                  <span>${escapeHtml(profile.name)},</span> <span class="text-xl sm:text-2xl font-bold text-pink-300">${Number(profile.age) || 18}</span>${verifiedBadgeHtml}
                </h2>
                <p class="text-gray-200 text-xs sm:text-sm font-medium drop-shadow-md flex items-center gap-1.5 mt-0.5">
                  <i class="fa-solid fa-location-dot text-pink-500"></i>
                  <span>${escapeHtml(profile.city || 'Telugu Land')}</span>
                </p>
              </div>
              <button type="button" id="card-info-btn" class="pointer-events-auto w-9 h-9 rounded-full bg-white/25 hover:bg-white/35 backdrop-blur-md text-white flex items-center justify-center text-sm border border-white/25 shrink-0 transition active:scale-90" title="View full profile">
                <i class="fa-solid fa-circle-info"></i>
              </button>
            </div>
            ${profile.bio ? `<p class="text-gray-200/90 text-xs mt-1.5 line-clamp-2 leading-relaxed">${escapeHtml(profile.bio)}</p>` : ''}
            ${promptPreviewHtml}
            ${voiceIntroHtml}
            ${interestChipsHtml}
          </div>
        </div>
      </div>
    `;

    const imgEl = document.getElementById('card-photo-img');
    if (imgEl) {
      imgEl.onerror = () => {
        imgEl.src = getInitialsAvatar(profile.name);
      };
    }

    const infoBtn = document.getElementById('card-info-btn');
    if (infoBtn) {
      infoBtn.onclick = (e) => {
        e.stopPropagation();
        if (this.onCardClick && this.currentProfile) {
          this.onCardClick(this.currentProfile);
        }
      };
    }

    const voiceBtn = document.getElementById('card-voice-intro-btn');
    if (voiceBtn && profile.voiceIntroUrl) {
      voiceBtn.onclick = (e) => {
        e.stopPropagation();
        const icon = document.getElementById('card-voice-icon');
        const playing = togglePlayAudio(
          `intro_${profile.uid}`,
          profile.voiceIntroUrl,
          null,
          () => {
            if (icon) icon.className = 'fa-solid fa-play text-[10px]';
          }
        );
        if (icon) {
          icon.className = playing ? 'fa-solid fa-pause text-[10px]' : 'fa-solid fa-play text-[10px]';
        }
      };
    }

    this.cardEl = document.getElementById('profile-card');
    this.attachCardGestures();
  }

  cyclePhoto(delta) {
    if (this.photos.length <= 1) return false;
    const next = (this.photoIndex + delta + this.photos.length) % this.photos.length;
    this.photoIndex = next;
    const imgEl = document.getElementById('card-photo-img');
    if (imgEl) imgEl.src = this.photos[next];

    const indicators = document.getElementById('card-photo-indicators');
    if (indicators) {
      Array.from(indicators.children).forEach((bar, idx) => {
        bar.className = `h-1 flex-1 rounded-full transition-all ${idx === next ? 'bg-white shadow' : 'bg-white/40'}`;
      });
    }
    triggerHaptic([8]);
    return true;
  }

  attachCardGestures() {
    if (!this.cardEl) return;

    this.cardEl.addEventListener('click', (e) => {
      if (Math.abs(this.currentX - this.startX) >= 10) return;

      // Tap left/right photo zones when multiple photos exist
      if (this.photos.length > 1) {
        const rect = this.cardEl.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / rect.width;
        const relY = (e.clientY - rect.top) / rect.height;
        if (relY < 0.72) {
          if (relX < 0.35) {
            this.cyclePhoto(-1);
            return;
          }
          if (relX > 0.65) {
            this.cyclePhoto(1);
            return;
          }
        }
      }

      if (this.onCardClick && this.currentProfile) {
        this.onCardClick(this.currentProfile);
      }
    });

    this.cardEl.addEventListener('touchstart', (e) => {
      this.startX = e.touches[0].clientX;
      this.currentX = this.startX;
      this.isDragging = true;
      this.cardEl.style.transition = 'none';
    }, { passive: true });

    this.cardEl.addEventListener('touchmove', (e) => {
      if (!this.isDragging) return;
      this.currentX = e.touches[0].clientX;
      const deltaX = this.currentX - this.startX;
      this.updateCardPosition(deltaX);
    }, { passive: true });

    this.cardEl.addEventListener('touchend', () => {
      if (!this.isDragging) return;
      this.isDragging = false;
      const deltaX = this.currentX - this.startX;
      this.handleDragRelease(deltaX);
    });

    this.cardEl.addEventListener('mousedown', (e) => {
      if (e.target.closest('button')) return;
      this.startX = e.clientX;
      this.currentX = this.startX;
      this.isDragging = true;
      this.cardEl.style.transition = 'none';

      const onMouseMove = (moveEvent) => {
        if (!this.isDragging) return;
        this.currentX = moveEvent.clientX;
        const deltaX = this.currentX - this.startX;
        this.updateCardPosition(deltaX);
      };

      const onMouseUp = () => {
        if (!this.isDragging) return;
        this.isDragging = false;
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        const deltaX = this.currentX - this.startX;
        this.handleDragRelease(deltaX);
      };

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    });
  }

  updateCardPosition(deltaX) {
    if (!this.cardEl) return;
    const rotate = deltaX * 0.04;
    const opacity = Math.max(1 - Math.abs(deltaX) / 600, 0.4);
    this.cardEl.style.transform = `translateX(${deltaX}px) rotate(${rotate}deg)`;
    this.cardEl.style.opacity = opacity;

    const stampLike = document.getElementById('stamp-like');
    const stampNope = document.getElementById('stamp-nope');
    if (stampLike && stampNope) {
      if (deltaX > 0) {
        stampLike.style.opacity = Math.min(deltaX / 90, 1);
        stampNope.style.opacity = 0;
      } else {
        stampNope.style.opacity = Math.min(Math.abs(deltaX) / 90, 1);
        stampLike.style.opacity = 0;
      }
    }
  }

  handleDragRelease(deltaX) {
    if (!this.cardEl) return;
    this.cardEl.style.transition = 'transform 0.28s ease, opacity 0.28s ease';

    if (deltaX > 105) {
      triggerHaptic([20]);
      stopCurrentAudio();
      this.cardEl.style.transform = 'translateX(800px) rotate(30deg)';
      this.cardEl.style.opacity = '0';
      setTimeout(() => this.onSwipe('like'), 240);
    } else if (deltaX < -105) {
      triggerHaptic([10]);
      stopCurrentAudio();
      this.cardEl.style.transform = 'translateX(-800px) rotate(-30deg)';
      this.cardEl.style.opacity = '0';
      setTimeout(() => this.onSwipe('pass'), 240);
    } else {
      this.cardEl.style.transform = 'translateX(0px) rotate(0deg)';
      this.cardEl.style.opacity = '1';
      const stampLike = document.getElementById('stamp-like');
      const stampNope = document.getElementById('stamp-nope');
      if (stampLike) stampLike.style.opacity = '0';
      if (stampNope) stampNope.style.opacity = '0';
    }
  }

  triggerAction(action) {
    if (!this.cardEl || !this.currentProfile) return;
    triggerHaptic(action === 'superlike' ? [20, 40, 20] : [20]);
    stopCurrentAudio();
    this.cardEl.style.transition = 'transform 0.3s ease, opacity 0.3s ease';

    if (action === 'like') {
      this.cardEl.style.transform = 'translateX(800px) rotate(25deg)';
      this.cardEl.style.opacity = '0';
    } else if (action === 'superlike') {
      this.cardEl.style.transform = 'translateY(-700px) scale(1.05)';
      this.cardEl.style.opacity = '0';
    } else {
      this.cardEl.style.transform = 'translateX(-800px) rotate(-25deg)';
      this.cardEl.style.opacity = '0';
    }

    setTimeout(() => this.onSwipe(action), 260);
  }
}
