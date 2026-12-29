// =========================================================
// Telugu Connect - Match Celebration Modal Component
// =========================================================

import { sanitizeImageUrl } from "../utils/helpers.js";

export class MatchModal {
  constructor({ onChatNow, onPlayGame, onKeepSwiping }) {
    this.overlay = document.getElementById('match-overlay');
    this.myPic = document.getElementById('match-my-pic');
    this.theirPic = document.getElementById('match-their-pic');
    this.subtitle = document.getElementById('match-subtitle');
    this.chatNowBtn = document.getElementById('match-chat-now-btn');
    this.playGameBtn = document.getElementById('match-play-game-btn');
    this.keepSwipingBtn = document.getElementById('match-keep-swiping-btn');
    this.currentMatchedProfile = null;

    if (this.chatNowBtn) {
      this.chatNowBtn.onclick = () => {
        this.close();
        if (onChatNow && this.currentMatchedProfile) {
          onChatNow(this.currentMatchedProfile);
        }
      };
    }

    if (this.playGameBtn) {
      this.playGameBtn.onclick = () => {
        this.close();
        if (onPlayGame && this.currentMatchedProfile) {
          onPlayGame(this.currentMatchedProfile);
        }
      };
    }

    if (this.keepSwipingBtn) {
      this.keepSwipingBtn.onclick = () => {
        this.close();
        if (onKeepSwiping) onKeepSwiping();
      };
    }
  }

  show(myProfile, matchedProfile) {
    this.currentMatchedProfile = matchedProfile;
    if (this.myPic) {
      this.myPic.style.backgroundImage = `url("${sanitizeImageUrl(myProfile.profilePicUrl, myProfile.name)}")`;
    }
    if (this.theirPic) {
      this.theirPic.style.backgroundImage = `url("${sanitizeImageUrl(matchedProfile.profilePicUrl, matchedProfile.name)}")`;
    }
    if (this.subtitle) {
      this.subtitle.textContent = `You and ${matchedProfile.name} liked each other!`;
    }
    if (this.overlay) {
      this.overlay.style.display = 'flex';
    }
  }

  close() {
    if (this.overlay) {
      this.overlay.style.display = 'none';
    }
  }
}
