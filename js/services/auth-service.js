/**
 * LAYANAN AUTENTIKASI ADMIN [US-01] — KOST IKA
 * Mengelola login Email/Password, pemantauan sesi, dan Logout Admin.
 */

import { defaultLocalAdmin } from "../firebase-config.js";
import { STORAGE_KEYS } from "./seed-data.js";
import { getFirebaseContext, localSubscribers } from "./firebase-client.js";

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
  const sessionRaw = localStorage.getItem(STORAGE_KEYS.SESSION);
  if (sessionRaw) {
    try {
      callback(JSON.parse(sessionRaw));
    } catch {
      callback(null);
    }
  } else {
    callback(null);
  }

  return () => localSubscribers.auth.delete(callback);
}

export async function loginAdmin(emailInput, passwordInput) {
  const email = String(emailInput || "").trim();
  const password = String(passwordInput || "");

  if (!email || !password) {
    throw new Error("Email dan password wajib diisi.");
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
      throw new Error("Email atau password yang Anda masukkan salah.");
    }
  }

  const isValidEmail =
    email.toLowerCase() === defaultLocalAdmin.email.toLowerCase() ||
    email.toLowerCase() === "admin";
  const isValidPass = password === defaultLocalAdmin.password;

  if (!isValidEmail || !isValidPass) {
    throw new Error(
      `Kredensial salah. Gunakan email "${defaultLocalAdmin.email}" dan password "${defaultLocalAdmin.password}".`
    );
  }

  const sessionUser = {
    uid: "local_admin_01",
    email: defaultLocalAdmin.email,
    displayName: defaultLocalAdmin.displayName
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

