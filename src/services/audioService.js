// =========================================================
// Telugu Connect - Voice Note & Audio Service
// =========================================================

import { CHAT_CONFIG } from "../utils/constants.js";

let mediaRecorder = null;
let audioChunks = [];
let recordingInterval = null;
let recordingSeconds = 0;
let currentAudioElement = null;
let currentPlayingId = null;

/**
 * Checks if the browser supports audio recording.
 */
export function isAudioRecordingSupported() {
  return typeof navigator !== 'undefined' &&
         navigator.mediaDevices &&
         typeof navigator.mediaDevices.getUserMedia === 'function' &&
         typeof MediaRecorder !== 'undefined';
}

/**
 * Starts recording a voice note using MediaRecorder at compact bitrate.
 * @param {Function} onTick - Callback called every second with elapsed seconds.
 * @param {Function} onMaxDuration - Callback triggered when max duration is reached.
 */
export async function startRecording(onTick, onMaxDuration, maxSeconds = CHAT_CONFIG.MAX_AUDIO_RECORD_SECONDS) {
  if (!isAudioRecordingSupported()) {
    throw new Error("Voice recording is not supported on this device/browser.");
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

  const mimeTypes = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
    'audio/aac'
  ];
  const selectedMime = mimeTypes.find((type) => MediaRecorder.isTypeSupported(type)) || '';

  const options = { audioBitsPerSecond: 16000 };
  if (selectedMime) options.mimeType = selectedMime;

  try {
    mediaRecorder = new MediaRecorder(stream, options);
  } catch (e) {
    mediaRecorder = selectedMime ? new MediaRecorder(stream, { mimeType: selectedMime }) : new MediaRecorder(stream);
  }

  audioChunks = [];
  recordingSeconds = 0;

  mediaRecorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      audioChunks.push(event.data);
    }
  };

  mediaRecorder.start(250);

  recordingInterval = setInterval(() => {
    recordingSeconds++;
    if (onTick) onTick(recordingSeconds);
    if (recordingSeconds >= maxSeconds) {
      clearInterval(recordingInterval);
      if (onMaxDuration) onMaxDuration();
    }
  }, 1000);

  return true;
}

/**
 * Stops recording and converts to base64 data URI with duration & size guard.
 */
export function stopRecording() {
  return new Promise((resolve, reject) => {
    if (!mediaRecorder || mediaRecorder.state === 'inactive') {
      return reject(new Error("No active recording."));
    }

    clearInterval(recordingInterval);
    const duration = recordingSeconds;

    mediaRecorder.onstop = () => {
      try {
        const mimeType = mediaRecorder.mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunks, { type: mimeType });

        mediaRecorder.stream.getTracks().forEach((track) => track.stop());

        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = reader.result;
          if (typeof dataUrl === 'string' && dataUrl.length > CHAT_CONFIG.MAX_MEDIA_DATA_LENGTH) {
            reject(new Error("Voice note is too large to send. Try a shorter clip."));
            return;
          }
          resolve({
            audioDataUrl: dataUrl,
            duration: Math.max(1, duration),
            sizeBytes: audioBlob.size
          });
        };
        reader.onerror = () => reject(new Error("Failed to encode audio."));
        reader.readAsDataURL(audioBlob);
      } catch (err) {
        reject(err);
      } finally {
        mediaRecorder = null;
        audioChunks = [];
      }
    };

    mediaRecorder.stop();
  });
}

/**
 * Cancels and discards the active recording.
 */
export function cancelRecording() {
  clearInterval(recordingInterval);
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stream.getTracks().forEach((track) => track.stop());
    mediaRecorder.onstop = null;
    mediaRecorder.stop();
  }
  mediaRecorder = null;
  audioChunks = [];
  recordingSeconds = 0;
}

/**
 * Universal voice note playback controller.
 */
export function togglePlayAudio(messageId, audioUrl, onProgress, onEnded) {
  if (currentPlayingId === messageId && currentAudioElement) {
    if (currentAudioElement.paused) {
      currentAudioElement.play().catch(() => {});
      return true;
    } else {
      currentAudioElement.pause();
      return false;
    }
  }

  if (currentAudioElement) {
    currentAudioElement.pause();
    currentAudioElement = null;
    currentPlayingId = null;
  }

  const audio = new Audio(audioUrl);
  currentAudioElement = audio;
  currentPlayingId = messageId;

  audio.ontimeupdate = () => {
    if (onProgress && audio.duration) {
      onProgress(audio.currentTime, audio.duration);
    }
  };

  audio.onended = () => {
    currentAudioElement = null;
    currentPlayingId = null;
    if (onEnded) onEnded();
  };

  audio.onerror = () => {
    currentAudioElement = null;
    currentPlayingId = null;
    if (onEnded) onEnded();
  };

  audio.play().catch(() => {
    if (onEnded) onEnded();
  });
  return true;
}

export function stopCurrentAudio() {
  if (currentAudioElement) {
    currentAudioElement.pause();
    currentAudioElement = null;
    currentPlayingId = null;
  }
}
