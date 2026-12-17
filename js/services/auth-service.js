/**
 * LAYANAN AUTENTIKASI ADMIN [US-01] — KOST IKA
 * Mengelola login Email/Password, pemantauan sesi, dan Logout Admin.
 */

import { STORAGE_KEYS, getLocalCollection } from "./local-storage.js";
import { getFirebaseContext, localSubscribers } from "./firebase-client.js";

export function needsLocalAdminSetup() {
  return !getFirebaseContext().useCloudFirebase && !getLocalCollection(STORAGE_KEYS.ADMIN, null);
}

async function deriveVerifier(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000 }, key, 256
  );
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

export function subscribeAuthState(callback) {
  const { useCloudFirebase, fbAuth, fbModules } = getFirebaseContext();

  if (useCloudFirebase && fbAuth && fbModules) {
    return fbModules.onAuthStateChanged(fbAuth, (user) => {
      if (user) {
        callback({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || "Admin Kost Ika"
        });
      } else {
        callback(null);
      }
    });
  }

  localSubscribers.auth.add(callback);
  const account = getLocalCollection(STORAGE_KEYS.ADMIN, null);
  const session = getLocalCollection(STORAGE_KEYS.SESSION, null);
  callback(account && session?.email === account.email ? session : null);

  return () => localSubscribers.auth.delete(callback);
}

export async function loginAdmin(emailInput, passwordInput) {
  const email = String(emailInput || "").trim().toLowerCase();
  const password = String(passwordInput || "");

  if (!email || !password) {
    throw new Error("Email dan kata sandi wajib diisi.");
  }

  const { useCloudFirebase, fbAuth, fbModules } = getFirebaseContext();

  if (useCloudFirebase && fbAuth && fbModules) {
    try {
      const cred = await fbModules.signInWithEmailAndPassword(fbAuth, email, password);
      return {
        uid: cred.user.uid,
        email: cred.user.email,
        displayName: cred.user.displayName || "Admin Kost Ika"
      };
    } catch {
      throw new Error("Email atau kata sandi salah.");
    }
  }

  const account = getLocalCollection(STORAGE_KEYS.ADMIN, null);
  if (account) {
    const verifier = await deriveVerifier(password, Uint8Array.from(account.salt));
    if (email !== account.email || verifier !== account.verifier) {
      throw new Error("Email atau kata sandi salah.");
    }
  } else {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Masukkan email yang valid.");
    if (password.length < 8) throw new Error("Gunakan minimal 8 karakter untuk kata sandi.");
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const verifier = await deriveVerifier(password, salt);
    if (getLocalCollection(STORAGE_KEYS.ADMIN, null)) {
      throw new Error("Akun pengelola sudah dibuat. Silakan masuk.");
    }
    localStorage.setItem(STORAGE_KEYS.ADMIN, JSON.stringify({ email, salt: [...salt], verifier }));
  }

  const sessionUser = {
    uid: "local_admin_01",
    email,
    displayName: "Admin Kost Ika"
  };
  localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(sessionUser));
  localSubscribers.auth.forEach((cb) => cb(sessionUser));
  return sessionUser;
}

export async function logoutAdmin() {
  const { useCloudFirebase, fbAuth, fbModules } = getFirebaseContext();

  if (useCloudFirebase && fbAuth && fbModules) {
    await fbModules.signOut(fbAuth);
    return;
  }

  localStorage.removeItem(STORAGE_KEYS.SESSION);
  localSubscribers.auth.forEach((cb) => cb(null));
}

