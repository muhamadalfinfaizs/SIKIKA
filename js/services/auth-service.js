/**
 * LAYANAN AUTENTIKASI ADMIN [US-01] — KOST IKA
 * Mengelola login Email/Password, pemantauan sesi, dan Logout Admin.
 */

import { STORAGE_KEYS, getLocalCollection } from "./local-storage.js?v=13";
import { cloudResult, getCloudClient, localSubscribers } from "./database-client.js?v=13";

export function needsLocalAdminSetup() {
  return !getCloudClient() && !getLocalCollection(STORAGE_KEYS.ADMIN, null);
}

export async function resolveCustomerUser(session) {
  if (!session?.user) return null;
  const allowed = await cloudResult(getCloudClient().rpc("sikika_is_customer"));
  return allowed === true ? session.user : null;
}

async function signInByIdentifier(identifier, password, portal) {
  const cloud = getCloudClient();
  if (identifier.includes("@")) return cloud.auth.signInWithPassword({ email: identifier, password });

  const { data, error } = await cloud.functions.invoke("sikika-login", {
    body: { username: identifier, password, portal }
  });
  if (error) {
    const payload = error.context instanceof Response ? await error.context.json().catch(() => null) : null;
    return { error: {
      code: payload?.code,
      message: "Login dengan username belum dapat diproses. Coba lagi atau gunakan email."
    } };
  }
  return cloud.auth.setSession({ access_token: data.access_token, refresh_token: data.refresh_token });
}

export function signInCustomer(identifier, password) {
  return signInByIdentifier(identifier, password, "pelanggan");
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
  const cloud = getCloudClient();
  if (cloud) {
    let generation = 0;
    const { data: { subscription } } = cloud.auth.onAuthStateChange((_event, session) => {
      const request = ++generation;
      if (!session?.user) {
        callback(null);
        return;
      }
      setTimeout(async () => {
        let authorized = false;
        try {
          authorized = await cloudResult(cloud.rpc("kost_ika_is_admin")) === true;
        } catch (err) {
          console.warn("Gagal memeriksa akses pengelola Supabase.", err.message);
        }
        if (request !== generation) return;
        callback(authorized ? {
          uid: session.user.id,
          email: session.user.email,
          displayName: "Admin Kost Ika"
        } : null);
      }, 0);
    });
    return () => {
      generation += 1;
      subscription.unsubscribe();
    };
  }

  localSubscribers.auth.add(callback);
  const account = getLocalCollection(STORAGE_KEYS.ADMIN, null);
  const session = getLocalCollection(STORAGE_KEYS.SESSION, null);
  callback(account && session?.email === account.email ? session : null);

  return () => localSubscribers.auth.delete(callback);
}

export async function loginAdmin(identifierInput, passwordInput) {
  const identifier = String(identifierInput || "").trim().toLowerCase();
  const password = String(passwordInput || "");

  if (!identifier || !password) {
    throw new Error("Username atau email dan kata sandi wajib diisi.");
  }

  const cloud = getCloudClient();
  if (cloud) {
    const { error } = await signInByIdentifier(identifier, password, "pengelola");
    if (error?.code === "invalid_credentials") throw new Error("Username, email, atau kata sandi salah.");
    if (error) throw new Error(error.message);
    try {
      if (await cloudResult(cloud.rpc("kost_ika_is_admin")) !== true) {
        throw new Error("Akun pelanggan hanya bisa masuk dari halaman katalog.");
      }
    } catch (err) {
      await cloud.auth.signOut({ scope: "local" });
      throw err;
    }
    return;
  }

  const account = getLocalCollection(STORAGE_KEYS.ADMIN, null);
  if (account) {
    const verifier = await deriveVerifier(password, Uint8Array.from(account.salt));
    if ((identifier !== "admin" && identifier !== account.email) || verifier !== account.verifier) {
      throw new Error("Username, email, atau kata sandi salah.");
    }
  } else {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(identifier)) throw new Error("Masukkan email yang valid.");
    if (password.length < 8) throw new Error("Gunakan minimal 8 karakter untuk kata sandi.");
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const verifier = await deriveVerifier(password, salt);
    if (getLocalCollection(STORAGE_KEYS.ADMIN, null)) {
      throw new Error("Akun pengelola sudah dibuat. Silakan masuk.");
    }
    localStorage.setItem(STORAGE_KEYS.ADMIN, JSON.stringify({ email: identifier, salt: [...salt], verifier }));
  }

  const sessionUser = {
    uid: "local_admin_01",
    email: account?.email || identifier,
    displayName: "Admin Kost Ika"
  };
  localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(sessionUser));
  localSubscribers.auth.forEach((cb) => cb(sessionUser));
  return sessionUser;
}

export async function logoutAdmin() {
  const cloud = getCloudClient();
  if (cloud) {
    await cloudResult(cloud.auth.signOut({ scope: "local" }));
    return;
  }

  localStorage.removeItem(STORAGE_KEYS.SESSION);
  localSubscribers.auth.forEach((cb) => cb(null));
}

