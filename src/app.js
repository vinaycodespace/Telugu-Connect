// =========================================================
// Telugu Connect - Main Application Coordinator (v2)
// =========================================================

import {
  subscribeToAuthState,
  loginWithGoogle,
  loginWithEmail,
  signUpWithEmail,
  resetUserPassword,
  logoutUser,
  deleteUserAccount,
  isCurrentAuthEmailVerified
} from "./services/authService.js";
import {
  getUserProfile,
  saveInitialProfile,
  setOnlineStatus,
  compressImageFile,
  startPresenceHeartbeat,
  stopPresenceHeartbeat
} from "./services/profileService.js";
import {
  fetchDiscoveryProfiles,
  fetchSwipedUids,
  fetchIncomingLikesCount,
  recordSwipe,
  undoSwipe
} from "./services/discoverService.js";
import { fetchBlockedUids, blockUser, reportUser } from "./services/safetyService.js";
import {
  unsubscribeAllChatListeners,
  getChatId,
  sendMessage
} from "./services/chatService.js";
import { sendRoomMessage } from "./services/roomService.js";
import { getTodaysPoll, fetchPollState } from "./services/pollService.js";
import { createGameSession, formatGameInviteMarker } from "./services/gameService.js";
import { buildInitialGameState } from "./games/engineRegistry.js";
import { SwipeDeck } from "./components/SwipeDeck.js";
import { ChatView } from "./components/ChatView.js";
import { ChatListView } from "./components/ChatListView.js";
import { RoomChatView } from "./components/RoomChatView.js";
import { GamesHubView } from "./components/GamesHubView.js";
import { GameArenaView } from "./components/GameArenaView.js";
import { GameInviteModal } from "./components/GameInviteModal.js";
import { renderPollCardHtml, bindPollCardEvents } from "./components/PollCard.js";
import { ProfileModal } from "./components/ProfileModal.js";
import { MatchModal } from "./components/MatchModal.js";
import { SettingsView } from "./components/SettingsView.js";
import { FilterModal } from "./components/FilterModal.js";
import { ChatThemeModal } from "./components/ChatThemeModal.js";
import {
  escapeHtml,
  sanitizeImageUrl,
  showToast,
  triggerHaptic,
  showWebNotification
} from "./utils/helpers.js";
import { INTEREST_TAGS, TELUGU_CITIES, LOOKING_FOR_OPTIONS } from "./utils/constants.js";
import { GAMES_BY_ID } from "./utils/gameCatalog.js";

class TeluguConnectApp {
  constructor() {
    this.currentUser = null;
    this.feedProfiles = [];
    this.currentFeedIndex = 0;
    this.blockedUids = [];
    this.swipedUids = [];
    this.swipeHistory = []; // Stack of { profile, actionType } for Undo/Rewind
    this.currentScreen = 'loading-screen';
    this.gamePreviousScreen = 'games-screen';
    this.pendingSetupPhoto = null;
    this.setupSelectedInterests = new Set();
    this.deferredInstallPrompt = null;

    this.todaysPoll = getTodaysPoll();
    this.dailyPollState = null;
    this.swipesSincePoll = 0;
    this.pollInterstitialActive = false;

    this.init();
  }

  async init() {
    this.initTheme();
    this.populateDatalists();
    this.initComponents();
    this.bindGlobalEvents();
    this.bindAndroidBackNavigation();
    this.bindPWAInstallPrompt();
    this.bindAuthEvents();
    this.bindProfileSetupEvents();
    this.listenAuth();
  }

  initTheme() {
    const savedTheme = localStorage.getItem('tc_theme');
    if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }

  toggleTheme() {
    document.documentElement.classList.toggle('dark');
    const isDark = document.documentElement.classList.contains('dark');
    localStorage.setItem('tc_theme', isDark ? 'dark' : 'light');
    if (this.chatView && this.currentScreen === 'chat-screen') {
      this.chatView.applyTheme();
    }
    triggerHaptic([10]);
  }

  populateDatalists() {
    const cityList = document.getElementById('telugu-cities-list');
    if (cityList) {
      cityList.innerHTML = TELUGU_CITIES.map((c) => `<option value="${escapeHtml(c)}">`).join('');
    }
    const setupLooking = document.getElementById('setup-looking-for');
    if (setupLooking) {
      setupLooking.innerHTML = LOOKING_FOR_OPTIONS.map((opt) =>
        `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`
      ).join('');
    }
  }

  switchScreen(screenId, pushHistory = true) {
    document.querySelectorAll('.screen').forEach((s) => { s.style.display = 'none'; });
    const target = document.getElementById(screenId);
    if (target) {
      target.style.display = 'flex';
    }

    const prevScreen = this.currentScreen;
    this.currentScreen = screenId;

    const persistableTabs = ['home-screen', 'games-screen', 'chat-list-screen', 'settings-screen'];
    if (persistableTabs.includes(screenId)) {
      localStorage.setItem('tc_last_screen', screenId);
    }
    if (screenId !== 'loading-screen' && screenId !== 'login-screen' && screenId !== 'profile-setup-screen') {
      if (pushHistory && prevScreen !== screenId && screenId !== 'home-screen') {
        try {
          history.pushState({ tcScreen: screenId }, '');
        } catch (e) {}
      }
    }
  }

  initComponents() {
    this.profileModal = new ProfileModal();

    this.filterModal = new FilterModal({
      onApply: () => {
        this.updateFilterDot();
        this.loadDiscoverFeed();
      }
    });
    this.updateFilterDot();

    this.matchModal = new MatchModal({
      onChatNow: (matchedProfile) => {
        this.openChatWithUser(matchedProfile);
      },
      onPlayGame: (matchedProfile) => {
        this.gameInviteModal.openGamePicker({ targetMatch: matchedProfile });
      },
      onKeepSwiping: () => {
        this.advanceFeed();
      }
    });

    this.gameInviteModal = new GameInviteModal({
      onLaunchWithMatch: async (gameType, targetProfile) => {
        await this.launchFriendGameWithMatch(gameType, targetProfile);
      },
      onLaunchPrivateCode: async (gameType) => {
        await this.launchPrivateCodeGame(gameType);
      },
      onLaunchInRoom: async (gameType, room) => {
        await this.launchRoomGame(gameType, room);
      }
    });

    this.gamesHubView = new GamesHubView({
      onOpenGame: (gameId) => {
        this.openLiveGame(gameId, 'games-screen');
      },
      onOpenFriendPicker: (gameType) => {
        this.gameInviteModal.openFriendPicker(gameType, this.currentUser, this.blockedUids);
      }
    });

    this.gameArenaView = new GameArenaView({
      onBack: () => {
        const retScreen = this.gamePreviousScreen || 'games-screen';
        if (retScreen === 'games-screen') {
          this.gamesHubView.load(this.currentUser, this.blockedUids);
        }
        this.switchScreen(retScreen, false);
      },
      onInspectProfile: (prof) => {
        this.profileModal.open(prof);
      },
      onLikeOpponent: async (oppProfile) => {
        try {
          if (!this.swipedUids.includes(oppProfile.uid)) {
            this.swipedUids.push(oppProfile.uid);
          }
          const { isMatch, matchedProfile } = await recordSwipe(this.currentUser, oppProfile, 'like');
          this.refreshIncomingLikesBadge();
          if (isMatch) {
            showToast(`It's a Match with ${matchedProfile.name}! 💖`);
          } else {
            showToast(`Sent Like to ${oppProfile.name} 💖`);
          }
        } catch (err) {
          showToast(err.message || "Could not send like", "error");
        }
      }
    });

    this.swipeDeck = new SwipeDeck({
      containerId: 'feed-container',
      onSwipe: async (action) => {
        await this.handleCardSwipe(action);
      },
      onUndo: async () => {
        await this.handleUndoSwipe();
      },
      onCardClick: (profile) => {
        this.profileModal.open(profile);
      }
    });

    this.chatThemeModal = new ChatThemeModal({
      onThemeApplied: (cfg) => {
        if (this.currentUser && cfg && !cfg._isPerChat) {
          this.currentUser.chatTheme = `${cfg.themeId}|${cfg.accentId}|${cfg.bubbleStyle}`;
        }
        if (this.chatView && this.currentScreen === 'chat-screen') {
          this.chatView.applyTheme(cfg);
        }
      }
    });

    this.chatView = new ChatView({
      onBack: () => {
        unsubscribeAllChatListeners();
        this.switchScreen('chat-list-screen', false);
        this.chatListView.load(this.currentUser, this.blockedUids);
      },
      onOpenProfile: (targetUser) => {
        this.profileModal.open(targetUser);
      },
      onOpenTheme: (chatId) => {
        this.chatThemeModal.open(this.currentUser?.uid, chatId, this.currentUser?.chatTheme);
      },
      onOpenGamePicker: (targetUser) => {
        this.gameInviteModal.openGamePicker({ targetMatch: targetUser });
      },
      onJoinGameInvite: (gameId) => {
        this.openLiveGame(gameId, 'chat-screen');
      },
      onBlock: async (targetUser) => {
        if (confirm(`Block ${targetUser.name} permanently? You will not see their messages or profile.`)) {
          try {
            await blockUser(this.currentUser.uid, targetUser.uid);
            this.blockedUids.push(targetUser.uid);
            showToast(`${targetUser.name} blocked`);
            this.chatView.close();
            this.loadDiscoverFeed();
          } catch (e) {
            showToast("Failed to block user", "error");
          }
        }
      },
      onReport: async (targetUser) => {
        const reason = prompt(`Report ${targetUser.name} for inappropriate behavior:\nPlease provide details:`);
        if (reason && reason.trim()) {
          try {
            await reportUser(this.currentUser.uid, targetUser.uid, reason);
            showToast("Report submitted. Thank you for keeping Telugu Connect safe.");
          } catch (e) {
            showToast("Failed to submit report", "error");
          }
        }
      }
    });

    this.chatListView = new ChatListView({
      onSelectChat: ({ targetProfile }) => {
        this.openChatWithUser(targetProfile);
      },
      onSelectRoom: (room) => {
        this.openRoomChat(room);
      },
      onBack: () => {
        this.switchScreen('home-screen', false);
      },
      onTotalUnreadChange: (total) => {
        const badgeIds = [
          'nav-unread-badge',
          'nav-games-unread-badge',
          'nav-chats-unread-badge',
          'nav-settings-unread-badge'
        ];
        badgeIds.forEach((id) => {
          const badge = document.getElementById(id);
          if (!badge) return;
          if (total > 0) {
            badge.textContent = total > 99 ? '99+' : total;
            badge.classList.remove('hidden');
          } else {
            badge.classList.add('hidden');
          }
        });
      }
    });

    this.roomChatView = new RoomChatView({
      onBack: () => {
        unsubscribeAllChatListeners();
        this.switchScreen('chat-list-screen', false);
        this.chatListView.load(this.currentUser, this.blockedUids);
      },
      onOpenGamePicker: (room) => {
        this.gameInviteModal.openGamePicker({ targetRoom: room });
      },
      onJoinGameInvite: (gameId) => {
        this.openLiveGame(gameId, 'room-chat-screen');
      }
    });

    this.settingsView = new SettingsView({
      onBack: () => {
        this.switchScreen('home-screen', false);
      },
      onOpenChatTheme: () => {
        this.chatThemeModal.open(this.currentUser?.uid, null, this.currentUser?.chatTheme);
      },
      onLogout: async () => {
        if (confirm("Are you sure you want to log out?")) {
          stopPresenceHeartbeat();
          unsubscribeAllChatListeners();
          this.chatListView.cleanup();
          await this.gamesHubView?.cancelQueue(true);
          this.gameArenaView?.cleanupListeners();
          await logoutUser(this.currentUser ? this.currentUser.uid : null);
          showToast("Logged out!");
          this.switchScreen('login-screen', false);
        }
      },
      onDeleteAccount: async ({ password } = {}) => {
        const uid = this.currentUser ? this.currentUser.uid : null;
        await deleteUserAccount(uid, { password });
        stopPresenceHeartbeat();
        unsubscribeAllChatListeners();
        this.chatListView.cleanup();
        await this.gamesHubView?.cancelQueue(true);
        this.gameArenaView?.cleanupListeners();
        showToast("Account deleted successfully.");
        this.switchScreen('login-screen', false);
      },
      onProfileUpdated: (updatedUser) => {
        this.currentUser = updatedUser;
        this.loadDiscoverFeed();
      },
      onUnblock: (unblockedUid) => {
        this.blockedUids = this.blockedUids.filter((id) => id !== unblockedUid);
        this.loadDiscoverFeed();
      }
    });
  }

  updateFilterDot() {
    const dot = document.getElementById('filter-active-dot');
    if (dot && this.filterModal) {
      dot.classList.toggle('hidden', !this.filterModal.hasActiveFilters());
    }
  }

  bindGlobalEvents() {
    const darkToggleBtn = document.getElementById('top-dark-toggle');
    if (darkToggleBtn) darkToggleBtn.onclick = () => this.toggleTheme();

    const filterBtn = document.getElementById('top-filter-btn');
    if (filterBtn) filterBtn.onclick = () => this.filterModal.open();

    const goHome = () => {
      if (this.currentScreen === 'home-screen') return;
      this.chatListView.cleanup();
      this.switchScreen('home-screen', false);
    };
    const goGames = () => {
      if (this.currentScreen === 'games-screen') return;
      this.chatListView.cleanup();
      this.gamesHubView.load(this.currentUser, this.blockedUids);
      this.switchScreen('games-screen');
    };
    const goChats = () => {
      if (this.currentScreen === 'chat-list-screen') return;
      this.switchScreen('chat-list-screen');
      this.chatListView.load(this.currentUser, this.blockedUids);
    };
    const goSettings = () => {
      if (this.currentScreen === 'settings-screen') return;
      this.settingsView.load(this.currentUser);
      this.switchScreen('settings-screen');
    };

    // Bottom Nav on Home
    document.getElementById('nav-home-discover')?.addEventListener('click', goHome);
    document.getElementById('nav-home-games')?.addEventListener('click', goGames);
    document.getElementById('nav-home-chats')?.addEventListener('click', goChats);
    document.getElementById('nav-home-profile')?.addEventListener('click', goSettings);

    // Bottom Nav on Games
    document.getElementById('nav-games-discover')?.addEventListener('click', goHome);
    document.getElementById('nav-games-games')?.addEventListener('click', goGames);
    document.getElementById('nav-games-chats')?.addEventListener('click', goChats);
    document.getElementById('nav-games-profile')?.addEventListener('click', goSettings);

    // Bottom Nav on Chat List
    document.getElementById('nav-chats-discover')?.addEventListener('click', goHome);
    document.getElementById('nav-chats-games')?.addEventListener('click', goGames);
    document.getElementById('nav-chats-chats')?.addEventListener('click', goChats);
    document.getElementById('nav-chats-profile')?.addEventListener('click', goSettings);

    // Persistent Bottom Nav on Profile / Settings
    document.getElementById('nav-settings-discover')?.addEventListener('click', goHome);
    document.getElementById('nav-settings-games')?.addEventListener('click', goGames);
    document.getElementById('nav-settings-chats')?.addEventListener('click', goChats);
    document.getElementById('nav-settings-profile')?.addEventListener('click', goSettings);

    const chatListBackBtn = document.getElementById('chat-list-back-btn');
    if (chatListBackBtn) chatListBackBtn.onclick = goHome;

    // Lightbox Modal
    const lightboxModal = document.getElementById('image-lightbox-modal');
    const lightboxClose = document.getElementById('lightbox-close-btn');
    if (lightboxModal && lightboxClose) {
      lightboxClose.onclick = () => { lightboxModal.style.display = 'none'; };
      lightboxModal.onclick = (e) => {
        if (e.target === lightboxModal) lightboxModal.style.display = 'none';
      };
    }

    // Feed Refresh (lets user review passed profiles too)
    window.addEventListener('tc:refresh_feed', () => {
      this.swipedUids = [];
      this.swipeHistory = [];
      this.swipeDeck.setUndoAvailable(false);
      this.loadDiscoverFeed();
    });

    // Network status listeners
    window.addEventListener('online', () => {
      showToast("Back online 🟢", "success");
      if (this.currentUser && !document.hidden) setOnlineStatus(this.currentUser.uid, true);
    });
    window.addEventListener('offline', () => {
      showToast("Offline 🔴 Check connection", "warning");
    });
  }

  bindAndroidBackNavigation() {
    window.addEventListener('popstate', () => {
      // 1. Close topmost open modal if any
      const lightbox = document.getElementById('image-lightbox-modal');
      if (lightbox && lightbox.style.display === 'flex') {
        lightbox.style.display = 'none';
        return;
      }
      const chatThemeModal = document.getElementById('chat-theme-modal');
      if (chatThemeModal && chatThemeModal.style.display === 'flex') {
        this.chatThemeModal.close();
        return;
      }
      const deleteModal = document.getElementById('delete-account-modal');
      if (deleteModal && deleteModal.style.display === 'flex') {
        this.settingsView.closeDeleteModal();
        return;
      }
      const actionSheet = document.getElementById('msg-action-sheet');
      if (actionSheet && actionSheet.style.display === 'flex') {
        this.chatView.closeActionSheet();
        return;
      }
      const profileModal = document.getElementById('user-details-modal');
      if (profileModal && profileModal.style.display === 'flex') {
        this.profileModal.close();
        return;
      }
      const gameInviteModal = document.getElementById('game-invite-modal');
      if (gameInviteModal && gameInviteModal.style.display === 'flex') {
        this.gameInviteModal.close();
        return;
      }
      const forgotModal = document.getElementById('forgot-password-modal');
      if (forgotModal && forgotModal.style.display === 'flex') {
        forgotModal.style.display = 'none';
        return;
      }
      const filterModal = document.getElementById('filter-modal');
      if (filterModal && filterModal.style.display === 'flex') {
        this.filterModal.close();
        return;
      }

      // 2. Navigate back between screens
      if (this.currentScreen === 'game-screen') {
        this.gameArenaView.close();
      } else if (this.currentScreen === 'chat-screen') {
        this.chatView.close();
      } else if (this.currentScreen === 'room-chat-screen') {
        this.roomChatView.close();
      } else if (this.currentScreen === 'chat-list-screen' || this.currentScreen === 'settings-screen' || this.currentScreen === 'games-screen') {
        this.chatListView.cleanup();
        this.switchScreen('home-screen', false);
      }
    });
  }

  bindPWAInstallPrompt() {
    const installCard = document.getElementById('pwa-install-card');
    const installBtn = document.getElementById('pwa-install-btn');

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      if (installCard) installCard.classList.remove('hidden');
    });

    if (installBtn) {
      installBtn.onclick = async () => {
        if (!this.deferredInstallPrompt) return;
        this.deferredInstallPrompt.prompt();
        const { outcome } = await this.deferredInstallPrompt.userChoice;
        if (outcome === 'accepted') {
          showToast("Installing Telugu Connect! 🎉");
          if (installCard) installCard.classList.add('hidden');
        }
        this.deferredInstallPrompt = null;
      };
    }

    window.addEventListener('appinstalled', () => {
      if (installCard) installCard.classList.add('hidden');
      this.deferredInstallPrompt = null;
    });
  }

  bindAuthEvents() {
    const googleBtn = document.getElementById('auth-google-btn');
    if (googleBtn) {
      googleBtn.onclick = async () => {
        try {
          this.switchScreen('loading-screen', false);
          document.getElementById('loading-status-text').textContent = "Signing in with Google...";
          await loginWithGoogle();
        } catch (e) {
          this.switchScreen('login-screen', false);
          showToast(e.message || "Google Login Failed", "error");
        }
      };
    }

    const emailLoginBtn = document.getElementById('auth-email-login-btn');
    const authPasswordInput = document.getElementById('auth-password');
    const togglePasswordBtn = document.getElementById('auth-toggle-password');

    if (togglePasswordBtn && authPasswordInput) {
      togglePasswordBtn.onclick = () => {
        const isHidden = authPasswordInput.type === 'password';
        authPasswordInput.type = isHidden ? 'text' : 'password';
        togglePasswordBtn.innerHTML = isHidden
          ? '<i class="fa-solid fa-eye-slash"></i>'
          : '<i class="fa-solid fa-eye"></i>';
      };
    }

    if (authPasswordInput && emailLoginBtn) {
      authPasswordInput.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          emailLoginBtn.click();
        }
      };
    }

    if (emailLoginBtn) {
      emailLoginBtn.onclick = async () => {
        const email = document.getElementById('auth-email').value.trim();
        const pass = document.getElementById('auth-password').value;
        if (!email || !pass) return showToast("Enter email and password", "error");

        try {
          this.switchScreen('loading-screen', false);
          document.getElementById('loading-status-text').textContent = "Verifying Credentials...";
          await loginWithEmail(email, pass);
        } catch (e) {
          this.switchScreen('login-screen', false);
          showToast(e.message || "Login failed", "error");
        }
      };
    }

    const emailSignUpBtn = document.getElementById('auth-email-signup-btn');
    if (emailSignUpBtn) {
      emailSignUpBtn.onclick = async () => {
        const email = document.getElementById('auth-email').value.trim();
        const pass = document.getElementById('auth-password').value;
        if (!email || pass.length < 6) return showToast("Password must be 6+ characters", "error");

        try {
          this.switchScreen('loading-screen', false);
          document.getElementById('loading-status-text').textContent = "Creating Account...";
          await signUpWithEmail(email, pass);
        } catch (e) {
          this.switchScreen('login-screen', false);
          showToast(e.message || "Sign up failed", "error");
        }
      };
    }

    // Forgot Password Modal Flow
    const forgotBtn = document.getElementById('auth-forgot-password-btn');
    const forgotModal = document.getElementById('forgot-password-modal');
    const resetEmailInput = document.getElementById('reset-email-input');
    const resetSendBtn = document.getElementById('reset-send-btn');
    const resetCloseBtn = document.getElementById('reset-close-btn');
    const resetCancelBtn = document.getElementById('reset-cancel-btn');

    const closeForgotModal = () => {
      if (forgotModal) forgotModal.style.display = 'none';
    };

    const submitPasswordReset = async () => {
      const email = resetEmailInput?.value.trim() || '';
      if (!email || !email.includes('@')) {
        return showToast("Please enter a valid email address", "error");
      }

      if (resetSendBtn) {
        resetSendBtn.disabled = true;
        resetSendBtn.textContent = "Sending...";
      }

      try {
        await resetUserPassword(email);
        closeForgotModal();
        showToast("Reset link sent! Check your inbox & spam folder.", "success");
      } catch (err) {
        let msg = "Failed to send reset email";
        if (err.code === 'auth/user-not-found') msg = "No account found with this email";
        else if (err.code === 'auth/invalid-email') msg = "Invalid email address";
        else if (err.code === 'auth/too-many-requests') msg = "Too many attempts. Try again later";
        else if (err.message) msg = err.message;
        showToast(msg, "error");
      } finally {
        if (resetSendBtn) {
          resetSendBtn.disabled = false;
          resetSendBtn.textContent = "Send Reset Link";
        }
      }
    };

    if (forgotBtn && forgotModal) {
      forgotBtn.onclick = () => {
        const currentEmail = document.getElementById('auth-email')?.value.trim() || '';
        if (resetEmailInput) {
          resetEmailInput.value = currentEmail;
        }
        forgotModal.style.display = 'flex';
        setTimeout(() => resetEmailInput?.focus(), 60);
      };
    }

    if (resetCloseBtn) resetCloseBtn.onclick = closeForgotModal;
    if (resetCancelBtn) resetCancelBtn.onclick = closeForgotModal;
    if (forgotModal) {
      forgotModal.onclick = (e) => {
        if (e.target === forgotModal) closeForgotModal();
      };
    }
    if (resetSendBtn) resetSendBtn.onclick = submitPasswordReset;
    if (resetEmailInput) {
      resetEmailInput.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitPasswordReset();
        }
      };
    }
  }

  bindProfileSetupEvents() {
    const fileInput = document.getElementById('setup-pic-file');
    const preview = document.getElementById('setup-pic-preview');
    if (fileInput) {
      fileInput.onchange = async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          showToast("Compressing photo...", "success");
          this.pendingSetupPhoto = await compressImageFile(file);
          if (preview) preview.style.backgroundImage = `url("${this.pendingSetupPhoto}")`;
          showToast("Photo processed!");
        } catch (err) {
          showToast(err.message || "Photo processing failed", "error");
        }
      };
    }

    const container = document.getElementById('setup-interests-picker');
    if (container) {
      container.innerHTML = INTEREST_TAGS.map((tag) => `
        <button type="button" class="setup-tag-chip px-3 py-1.5 rounded-full text-xs font-bold transition-all border bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-600" data-label="${escapeHtml(tag.label)}">
          ${escapeHtml(tag.label)}
        </button>
      `).join('');

      container.querySelectorAll('.setup-tag-chip').forEach((btn) => {
        btn.onclick = () => {
          const label = btn.dataset.label;
          if (this.setupSelectedInterests.has(label)) {
            this.setupSelectedInterests.delete(label);
            btn.className = "setup-tag-chip px-3 py-1.5 rounded-full text-xs font-bold transition-all border bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-600";
          } else {
            if (this.setupSelectedInterests.size >= 5) {
              return showToast("Select up to 5 interests", "warning");
            }
            this.setupSelectedInterests.add(label);
            btn.className = "setup-tag-chip px-3 py-1.5 rounded-full text-xs font-bold transition-all border bg-pink-500 text-white border-pink-500 shadow-sm";
          }
        };
      });
    }

    const saveBtn = document.getElementById('setup-save-btn');
    if (saveBtn) {
      saveBtn.onclick = async () => {
        const name = document.getElementById('setup-name').value.trim();
        const username = document.getElementById('setup-username').value.trim().toLowerCase();
        const age = parseInt(document.getElementById('setup-age').value, 10);
        const gender = document.getElementById('setup-gender').value;
        const city = document.getElementById('setup-city').value.trim();
        const lookingFor = document.getElementById('setup-looking-for')?.value || LOOKING_FOR_OPTIONS[0];

        if (!name || !username || !age || !gender || !city) {
          return showToast("Please fill all required fields", "error");
        }
        if (age < 18) {
          return showToast("Must be at least 18 years old", "error");
        }

        saveBtn.disabled = true;
        saveBtn.textContent = "Creating Profile...";

        try {
          const profile = await saveInitialProfile(this.authUid, {
            name,
            username,
            age,
            gender,
            city,
            lookingFor,
            interests: Array.from(this.setupSelectedInterests),
            profilePicUrl: this.pendingSetupPhoto || this.authPhotoUrl || '',
            isVerified: isCurrentAuthEmailVerified()
          });

          this.currentUser = profile;
          startPresenceHeartbeat(() => this.currentUser?.uid || null);
          showToast(`Welcome to Telugu Connect, ${profile.name}!`);
          this.switchScreen('home-screen', false);
          this.loadDailyPollState();
          this.loadDiscoverFeed();
        } catch (e) {
          showToast(e.message || "Failed to save profile", "error");
        } finally {
          saveBtn.disabled = false;
          saveBtn.textContent = "Save & Enter 🚀";
        }
      };
    }
  }

  listenAuth() {
    let isAuthResolved = false;
    setTimeout(() => {
      if (!isAuthResolved && this.currentScreen === 'loading-screen') {
        this.switchScreen('login-screen', false);
      }
    }, 3500);

    subscribeToAuthState(async (user) => {
      isAuthResolved = true;
      if (user) {
        this.authUid = user.uid;
        this.authPhotoUrl = user.photoURL || '';

        const statusText = document.getElementById('loading-status-text');
        if (statusText) statusText.textContent = "Loading your Telugu Connect profile...";

        try {
          const profile = await getUserProfile(user.uid);

          if (!profile || !profile.age) {
            this.switchScreen('profile-setup-screen', false);
            const nameInput = document.getElementById('setup-name');
            if (nameInput) nameInput.value = user.displayName || '';
            const preview = document.getElementById('setup-pic-preview');
            if (preview && user.photoURL) {
              preview.style.backgroundImage = `url("${sanitizeImageUrl(user.photoURL, user.displayName)}")`;
            }
            return;
          }

          this.currentUser = { ...profile, uid: user.uid };
          startPresenceHeartbeat(() => this.currentUser?.uid || null);

          this.blockedUids = await fetchBlockedUids(user.uid);
          this.swipedUids = await fetchSwipedUids(user.uid);

          showToast(`Welcome back, ${this.currentUser.name}!`);

          const lastSaved = localStorage.getItem('tc_last_screen');
          if (lastSaved === 'games-screen') {
            this.gamesHubView.load(this.currentUser, this.blockedUids);
            this.switchScreen('games-screen', false);
          } else if (lastSaved === 'chat-list-screen') {
            this.switchScreen('chat-list-screen', false);
            this.chatListView.load(this.currentUser, this.blockedUids);
          } else if (lastSaved === 'settings-screen') {
            this.settingsView.load(this.currentUser);
            this.switchScreen('settings-screen', false);
          } else {
            this.switchScreen('home-screen', false);
          }

          this.loadDailyPollState();
          this.loadDiscoverFeed();
          this.refreshIncomingLikesBadge();
        } catch (err) {
          console.error(err);
          this.switchScreen('login-screen', false);
        }
      } else {
        stopPresenceHeartbeat();
        this.currentUser = null;
        this.switchScreen('login-screen', false);
      }
    });
  }

  async refreshIncomingLikesBadge() {
    if (!this.currentUser) return;
    const count = await fetchIncomingLikesCount(this.currentUser.uid, this.swipedUids, this.blockedUids);
    const badge = document.getElementById('home-likes-badge');
    if (badge) {
      if (count > 0) {
        badge.textContent = `💖 ${count} liked you`;
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }
  }

  async loadDailyPollState() {
    try {
      this.todaysPoll = getTodaysPoll();
      this.dailyPollState = await fetchPollState(this.todaysPoll.dateKey, this.currentUser?.uid);
      if (this.currentFeedIndex >= this.feedProfiles.length || this.pollInterstitialActive) {
        this.renderCurrentCard();
      }
    } catch (e) {}
  }

  async loadDiscoverFeed() {
    if (!this.currentUser) return;

    this.swipeDeck.renderLoading();
    try {
      const filters = this.filterModal ? this.filterModal.getFilters() : undefined;
      this.feedProfiles = await fetchDiscoveryProfiles(
        this.currentUser,
        this.blockedUids,
        this.swipedUids,
        filters
      );
      this.currentFeedIndex = 0;
      this.pollInterstitialActive = false;
      this.renderCurrentCard();
    } catch (err) {
      console.error("Failed loading discover feed:", err);
      this.feedProfiles = [];
      this.currentFeedIndex = 0;
      this.renderCurrentCard();
      showToast("Could not refresh profiles right now", "error");
    }
  }

  renderCurrentCard() {
    const pollHtml = renderPollCardHtml(this.todaysPoll, this.dailyPollState);
    const bindPollFn = () => {
      const container = document.getElementById('feed-container');
      bindPollCardEvents(container, this.todaysPoll, this.currentUser?.uid, (nextState) => {
        this.dailyPollState = nextState;
        this.renderCurrentCard();
      });
    };

    if (this.pollInterstitialActive && this.currentFeedIndex < this.feedProfiles.length) {
      this.swipeDeck.renderPollInterstitial(pollHtml, bindPollFn, () => {
        this.pollInterstitialActive = false;
        this.renderCurrentCard();
      });
    } else if (this.currentFeedIndex >= this.feedProfiles.length) {
      this.swipeDeck.renderEmpty(pollHtml, bindPollFn);
    } else {
      this.swipeDeck.render(this.feedProfiles[this.currentFeedIndex]);
    }
    this.swipeDeck.setUndoAvailable(this.swipeHistory.length > 0);
  }

  advanceFeed() {
    this.currentFeedIndex++;
    this.swipesSincePoll++;
    if (
      this.currentFeedIndex < this.feedProfiles.length &&
      this.swipesSincePoll >= 4 &&
      !this.dailyPollState?.userVote
    ) {
      this.swipesSincePoll = 0;
      this.pollInterstitialActive = true;
    }
    this.renderCurrentCard();
  }

  async handleCardSwipe(actionType) {
    if (this.currentFeedIndex >= this.feedProfiles.length) return;

    const targetProfile = this.feedProfiles[this.currentFeedIndex];
    this.swipedUids.push(targetProfile.uid);
    this.swipeHistory.push({ profile: targetProfile, actionType, index: this.currentFeedIndex });

    try {
      const { isMatch, matchedProfile } = await recordSwipe(this.currentUser, targetProfile, actionType);
      this.refreshIncomingLikesBadge();

      if (isMatch) {
        showWebNotification("It's a Match! 💖", `You and ${matchedProfile.name} liked each other!`);
        this.matchModal.show(this.currentUser, matchedProfile);
      } else {
        if (actionType === 'superlike') {
          showToast(`Sent Super Connect ⭐ to ${targetProfile.name}!`);
        }
        this.advanceFeed();
      }
    } catch (err) {
      console.error("Swipe record error:", err);
      this.advanceFeed();
    }
  }

  async handleUndoSwipe() {
    if (this.swipeHistory.length === 0 || !this.currentUser) return;
    const last = this.swipeHistory.pop();

    this.swipedUids = this.swipedUids.filter((id) => id !== last.profile.uid);
    try {
      await undoSwipe(this.currentUser.uid, last.profile.uid);
    } catch (e) {}

    this.pollInterstitialActive = false;
    this.currentFeedIndex = last.index;
    this.renderCurrentCard();
    showToast(`Rewound ${last.profile.name}`);
  }

  openChatWithUser(targetProfile) {
    unsubscribeAllChatListeners();
    const chatId = this.currentUser.uid < targetProfile.uid
      ? `${this.currentUser.uid}_${targetProfile.uid}`
      : `${targetProfile.uid}_${this.currentUser.uid}`;

    this.switchScreen('chat-screen');
    this.chatView.open(this.currentUser, targetProfile, chatId);
  }

  openRoomChat(room) {
    if (!this.currentUser || !room) return;
    unsubscribeAllChatListeners();
    this.switchScreen('room-chat-screen');
    this.roomChatView.open(this.currentUser, room);
  }

  openLiveGame(gameId, returnScreen = 'games-screen') {
    if (!this.currentUser || !gameId) return;
    this.gamePreviousScreen = returnScreen;
    this.switchScreen('game-screen');
    this.gameArenaView.open(gameId, this.currentUser);
  }

  async launchFriendGameWithMatch(gameType, targetProfile) {
    if (!this.currentUser || !targetProfile) return;
    try {
      const initialState = buildInitialGameState(gameType, [
        { uid: this.currentUser.uid, name: this.currentUser.name }
      ]);
      const session = await createGameSession({
        gameType,
        mode: 'friend',
        hostUser: this.currentUser,
        invitedUid: targetProfile.uid,
        invitedName: targetProfile.name,
        initialState
      });
      const chatId = getChatId(this.currentUser.uid, targetProfile.uid);
      const marker = formatGameInviteMarker(session.gameId, gameType, this.currentUser.name);
      await sendMessage(chatId, this.currentUser.uid, { text: marker, type: 'text' });

      const meta = GAMES_BY_ID[gameType];
      showToast(`Invited ${targetProfile.name} to ${meta?.name || 'a game'}! 🎮`);
      this.openLiveGame(session.gameId, this.currentScreen === 'chat-screen' ? 'chat-screen' : 'games-screen');
    } catch (err) {
      showToast(err.message || "Could not create game invite. Check Firestore rules.", "error");
    }
  }

  async launchPrivateCodeGame(gameType) {
    if (!this.currentUser) return;
    try {
      const initialState = buildInitialGameState(gameType, [
        { uid: this.currentUser.uid, name: this.currentUser.name }
      ]);
      const session = await createGameSession({
        gameType,
        mode: 'friend',
        hostUser: this.currentUser,
        initialState
      });
      showToast(`Room Code ${session.roomCode} created!`);
      this.openLiveGame(session.gameId, 'games-screen');
    } catch (err) {
      showToast(err.message || "Could not create room. Check Firestore rules.", "error");
    }
  }

  async launchRoomGame(gameType, room) {
    if (!this.currentUser || !room) return;
    try {
      const initialState = buildInitialGameState(gameType, [
        { uid: this.currentUser.uid, name: this.currentUser.name }
      ]);
      const session = await createGameSession({
        gameType,
        mode: 'room',
        hostUser: this.currentUser,
        initialState
      });
      const marker = formatGameInviteMarker(session.gameId, gameType, this.currentUser.name);
      await sendRoomMessage(room.id, this.currentUser, marker);
      showToast(`Shared ${GAMES_BY_ID[gameType]?.name || 'game'} invite to ${room.name}!`);
      this.openLiveGame(session.gameId, 'room-chat-screen');
    } catch (err) {
      showToast(err.message || "Could not launch room game", "error");
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.app = new TeluguConnectApp();

  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  }
});
