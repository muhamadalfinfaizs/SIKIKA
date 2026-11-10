/**
 * KLIEN KONEKSI FIREBASE v10+ & LOCAL REACTIVE ENGINE — KOST IKA
 * Mengelola inisialisasi Firebase App, Auth, dan Cloud Firestore.
 */

import { firebaseConfig } from "../firebase-config.js";
import { ensureLocalSeedData } from "./seed-data.js";

let useCloudFirebase = false;
let fbApp = null;
let fbAuth = null;
let fbDb = null;
let fbModules = null;

export const localSubscribers = {
  kamar: new Set(),
  penghuni: new Set(),
  transaksi: new Set(),
  profil: new Set(),
  auth: new Set()
};

export function isFirebaseConfigured() {
  const key = (firebaseConfig?.apiKey || "").trim();
  return (
    key.length > 10 &&
    key !== "GANTI_DENGAN_API_KEY_ANDA" &&
    key !== "YOUR_API_KEY" &&
    !key.includes("GANTI_DENGAN")
  );
}

export async function initDatabaseService() {
  if (isFirebaseConfigured()) {
    try {
      const [appMod, authMod, firestoreMod] = await Promise.all([
        import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js"),
        import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js")
      ]);

      fbModules = { ...appMod, ...authMod, ...firestoreMod };
      fbApp = fbModules.initializeApp(firebaseConfig);
      fbAuth = fbModules.getAuth(fbApp);
      fbDb = fbModules.getFirestore(fbApp);
      useCloudFirebase = true;
      return { mode: "firebase" };
    } catch (err) {
      console.warn("Gagal memuat SDK Firebase Cloud, beralih ke Mode Lokal:", err);
      useCloudFirebase = false;
    }
  }

  ensureLocalSeedData();
  return { mode: "local" };
}

export function getFirebaseContext() {
  return {
    useCloudFirebase,
    fbApp,
    fbAuth,
    fbDb,
    fbModules
  };
}

export function getLocalCollection(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function setLocalCollection(key, data, channel) {
  localStorage.setItem(key, JSON.stringify(data));
  if (channel && localSubscribers[channel]) {
    localSubscribers[channel].forEach((cb) => cb(data));
  }
}

