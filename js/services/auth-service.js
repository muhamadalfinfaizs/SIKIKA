/**
 * LAYANAN AUTENTIKASI ADMIN [US-01] — KOST IKA
 * Mengelola login Email/Password, pemantauan sesi, dan Logout Admin.
 */

import { cloudResult, getCloudClient } from "./database-client.js?v=20";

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

export function subscribeAuthState(callback) {
  const cloud = getCloudClient();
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

export async function loginAdmin(identifierInput, passwordInput) {
  const identifier = String(identifierInput || "").trim().toLowerCase();
  const password = String(passwordInput || "");

  if (!identifier || !password) {
    throw new Error("Username atau email dan kata sandi wajib diisi.");
  }

  const cloud = getCloudClient();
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
}

export async function logoutAdmin() {
  const cloud = getCloudClient();
  await cloudResult(cloud.auth.signOut({ scope: "local" }));
}
