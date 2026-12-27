// =========================================================
// Telugu Connect - Authentication Service
// =========================================================

import {
  auth,
  googleProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  signOut,
  deleteUser,
  onAuthStateChanged
} from "../config/firebase.js";
import { setOnlineStatus, deleteUserProfileDoc } from "./profileService.js";

export function subscribeToAuthState(callback) {
  return onAuthStateChanged(auth, callback);
}

export function getUserAuthProviders() {
  const user = auth.currentUser;
  if (!user || !Array.isArray(user.providerData)) return [];
  return user.providerData.map((p) => p.providerId);
}

export function getCurrentAuthEmail() {
  return auth.currentUser?.email || '';
}

export function isCurrentAuthEmailVerified() {
  return !!auth.currentUser?.emailVerified;
}

export async function sendUserEmailVerification() {
  if (!auth.currentUser) throw new Error("No active session.");
  await sendEmailVerification(auth.currentUser);
}

export async function refreshAuthUserVerified() {
  if (!auth.currentUser) return false;
  await auth.currentUser.reload();
  return !!auth.currentUser.emailVerified;
}

export async function loginWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function loginWithEmail(email, password) {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  return result.user;
}

export async function signUpWithEmail(email, password) {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  return result.user;
}

export async function resetUserPassword(email) {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function logoutUser(currentUid) {
  if (currentUid) {
    try {
      await setOnlineStatus(currentUid, false);
    } catch (e) {}
  }
  await signOut(auth);
}

/**
 * Re-authenticates the active Firebase user BEFORE deleting their Firestore profile
 * and Auth record so auth/requires-recent-login never leaves an orphaned profile.
 */
export async function deleteUserAccount(currentUid, { password } = {}) {
  const user = auth.currentUser;
  if (!user) throw new Error("No active session found. Please log in again.");

  const providers = getUserAuthProviders();
  const hasPassword = providers.includes('password');
  const hasGoogle = providers.includes('google.com');

  // Step 1: Fresh re-authentication BEFORE touching Firestore data
  try {
    if (hasPassword && password) {
      if (!user.email) throw new Error("Account email not found.");
      const credential = EmailAuthProvider.credential(user.email, password);
      await reauthenticateWithCredential(user, credential);
    } else if (hasGoogle) {
      await reauthenticateWithPopup(user, googleProvider);
    } else if (hasPassword) {
      throw new Error("Please enter your current password to confirm account deletion.");
    }
  } catch (err) {
    if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
      throw new Error("Incorrect password. Account was not deleted.");
    }
    if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') {
      throw new Error("Google verification cancelled. Account was not deleted.");
    }
    if (err.code === 'auth/too-many-requests') {
      throw new Error("Too many attempts. Please wait a bit and try again.");
    }
    throw err;
  }

  // Step 2: Delete Firestore profile document while auth token is still valid
  if (currentUid) {
    try {
      await deleteUserProfileDoc(currentUid);
    } catch (e) {
      console.warn("Could not delete user doc before auth deletion:", e);
    }
  }

  // Step 3: Delete Firebase Auth user (guaranteed fresh auth_time)
  await deleteUser(user);
}
