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
  signOut, 
  deleteUser, 
  onAuthStateChanged 
} from "../config/firebase.js";
import { setOnlineStatus, deleteUserProfileDoc } from "./profileService.js";

export function subscribeToAuthState(callback) {
  return onAuthStateChanged(auth, callback);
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

export async function deleteUserAccount(currentUid) {
  if (!auth.currentUser) return;
  
  if (currentUid) {
    try {
      await deleteUserProfileDoc(currentUid);
    } catch (e) {
      console.warn("Could not delete user doc before user auth deletion:", e);
    }
  }

  await deleteUser(auth.currentUser);
}
