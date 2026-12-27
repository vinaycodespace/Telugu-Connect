// =========================================================
// Telugu Connect - Swipe Deck Component
// =========================================================

import { escapeHtml, sanitizeImageUrl, triggerHaptic, isUserLiveActive } from "../utils/helpers.js";

export class SwipeDeck {
  constructor({ containerId, onSwipe, onUndo, onCardClick }) {
    this.container = document.getElementById(containerId);
    this.onSwipe = onSwipe; // (action: 'like' | 'pass' | 'superlike') => void
    this.onUndo = onUndo;   // () => void
    this.onCardClick = onCardClick; // (profile) => void
    this.currentProfile = null;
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

  render(profile) {
    this.currentProfile = profile;
    const actionsLayer = document.getElementById('deck-actions-layer');

    if (!profile) {
      this.container.innerHTML = `
        <div class="bg-white dark:bg-gray-800 w-full max-w-sm rounded-3xl p-8 text-center flex flex-col justify-center items-center h-[450px] shadow-xl border border-gray-100 dark:border-gray-700">
          <div class="w-20 h-20 bg-pink-50 dark:bg-gray-700 rounded-full flex items-center justify-center text-4xl mb-4">
            🌍
          </div>
          <h3 class="text-2xl font-black text-gray-800 dark:text-white mb-2">No Profiles Left!</h3>
          <p class="text-sm text-gray-500 dark:text-gray-400 mb-6 max-w-xs">
            You've seen everyone matching your current filters. Adjust filters or refresh to review profiles!
          </p>
          <div class="flex gap-2.5 flex-wrap justify-center">
            <button id="btn-refresh-feed" class="bg-gradient-to-r from-pink-500 to-orange-400 text-white font-bold py-3 px-6 rounded-full shadow-lg active:scale-95 transition text-sm">
              Refresh Feed 🔄
            </button>
          </div>
        </div>
      `;
      if (actionsLayer) actionsLayer.style.display = 'none';

      const refreshBtn = document.getElementById('btn-refresh-feed');
      if (refreshBtn) {
        refreshBtn.onclick = () => {
          window.dispatchEvent(new CustomEvent('tc:refresh_feed'));
        };
      }
      return;
    }

    if (actionsLayer) actionsLayer.style.display = 'flex';

    const safeImg = sanitizeImageUrl(profile.profilePicUrl, profile.name);
    const sharedSet = new Set(profile._sharedInterests || []);

    let interestChipsHtml = '';
    if (profile.interests && profile.interests.length > 0) {
      interestChipsHtml = `
        <div class="flex flex-wrap gap-1.5 mt-2.5">
          ${profile.interests.slice(0, 4).map((tag) => {
            const isShared = sharedSet.has(tag);
            return `
              <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border backdrop-blur-md ${
                isShared
                  ? 'bg-pink-500/80 text-white border-pink-300 shadow-sm'
                  : 'bg-white/20 text-white border-white/20'
              }">
                ${isShared ? '✨ ' : ''}${escapeHtml(tag)}
              </span>
            `;
          }).join('')}
        </div>
      `;
    }

    const topBadgesHtml = `
      <div class="absolute top-4 left-4 right-4 flex justify-between items-start z-30 pointer-events-none gap-2">
        <div class="flex flex-wrap gap-1.5">
          ${isUserLiveActive(profile) ? `
            <span class="inline-flex items-center gap-1.5 bg-black/50 backdrop-blur-md text-white text-[11px] font-bold px-2.5 py-1 rounded-full border border-white/15">
              <span class="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span> Online
            </span>
          ` : ''}
          ${profile.lookingFor ? `
            <span class="inline-flex items-center bg-black/50 backdrop-blur-md text-pink-200 text-[11px] font-bold px-2.5 py-1 rounded-full border border-white/15">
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

    this.container.innerHTML = `
      <div id="profile-card" class="bg-white dark:bg-gray-800 w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden relative cursor-pointer select-none border border-gray-100 dark:border-gray-700">
        <div id="card-photo-area" class="h-[440px] sm:h-[460px] bg-cover bg-center flex items-center justify-center text-gray-500 bg-gray-200 dark:bg-gray-700 relative">
          ${topBadgesHtml}

          <!-- Stamps -->
          <div id="stamp-like" class="stamp absolute top-16 left-6 border-4 border-green-500 text-green-500 font-black text-3xl px-3 py-1 rounded-xl transform -rotate-12 opacity-0 z-40 bg-white/30 backdrop-blur-sm">
            LIKE ❤️
          </div>
          <div id="stamp-nope" class="stamp absolute top-16 right-6 border-4 border-red-500 text-red-500 font-black text-3xl px-3 py-1 rounded-xl transform rotate-12 opacity-0 z-40 bg-white/30 backdrop-blur-sm">
            NOPE ✕
          </div>

          <!-- Bottom Gradient Info -->
          <div class="p-5 sm:p-6 absolute bottom-0 w-full bg-gradient-to-t from-black via-black/80 to-transparent pt-24 pointer-events-none">
            <div class="flex items-end justify-between gap-2">
              <div>
                <h2 class="text-2xl sm:text-3xl font-black text-white drop-shadow-md flex items-center gap-1.5">
                  <span>${escapeHtml(profile.name)}</span>
                  <span class="text-xl sm:text-2xl font-bold text-pink-300">, ${Number(profile.age) || 18}</span>
                </h2>
                <p class="text-gray-200 text-xs sm:text-sm font-medium drop-shadow-md flex items-center gap-1.5 mt-0.5">
                  <i class="fa-solid fa-location-dot text-pink-500"></i>
                  <span>${escapeHtml(profile.city || 'Telugu Land')}</span>
                </p>
              </div>
              <span class="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md text-white flex items-center justify-center text-xs border border-white/20">
                <i class="fa-solid fa-circle-info"></i>
              </span>
            </div>
            ${profile.bio ? `<p class="text-gray-200/90 text-xs mt-2 line-clamp-2 leading-relaxed">${escapeHtml(profile.bio)}</p>` : ''}
            ${interestChipsHtml}
          </div>
        </div>
      </div>
    `;

    const photoArea = document.getElementById('card-photo-area');
    if (photoArea) photoArea.style.backgroundImage = `url("${safeImg}")`;

    this.cardEl = document.getElementById('profile-card');
    this.attachCardGestures();
  }

  attachCardGestures() {
    if (!this.cardEl) return;

    this.cardEl.addEventListener('click', () => {
      if (Math.abs(this.currentX - this.startX) < 10) {
        if (this.onCardClick && this.currentProfile) {
          this.onCardClick(this.currentProfile);
        }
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
      this.cardEl.style.transform = 'translateX(800px) rotate(30deg)';
      this.cardEl.style.opacity = '0';
      setTimeout(() => this.onSwipe('like'), 240);
    } else if (deltaX < -105) {
      triggerHaptic([10]);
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
