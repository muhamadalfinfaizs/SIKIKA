import { migrateLegacyDemo } from "./local-migration.js";

export { getLocalCollection } from "./local-storage.js";

let cloudClient = null;
const cloudListeners = new Set();

export const localSubscribers = {
  kamar: new Set(),
  penghuni: new Set(),
  transaksi: new Set(),
  profil: new Set(),
  auth: new Set()
};

async function readSupabaseConfig() {
  try {
    const { supabaseConfig } = await import("../supabase-config.js?v=2");
    if (typeof supabaseConfig?.url !== "string" || typeof supabaseConfig.publishableKey !== "string") {
      throw new Error("Ekspor supabaseConfig harus memiliki url dan publishableKey.");
    }
    return supabaseConfig;
  } catch (error) {
    throw new Error("Konfigurasi gagal dimuat. Periksa format js/supabase-config.js.", { cause: error });
  }
}

export async function initDatabaseService() {
  const localRequested = new URLSearchParams(location.search).get("mode") === "local";
  const config = localRequested ? {} : await readSupabaseConfig();
  const url = String(config?.url ?? "").trim();
  const key = String(config?.publishableKey ?? "").trim();
  if (!url && !key) {
    migrateLegacyDemo();
    return { mode: "local", localRequested };
  }

  if (!/^https:\/\/[^/]+\/?$/.test(url) || !key.startsWith("sb_publishable_")) {
    throw new Error("Isi Project URL dan Publishable key Supabase pada js/supabase-config.js.");
  }

  await new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL("../vendor/supabase-2.120.1.js", import.meta.url).href;
    const timer = setTimeout(() => {
      script.remove();
      reject(new Error("Pustaka Supabase belum merespons. Muat ulang halaman untuk mencoba lagi."));
    }, 8000);
    script.onload = () => {
      clearTimeout(timer);
      resolve();
    };
    script.onerror = () => {
      clearTimeout(timer);
      reject(new Error("Pustaka Supabase lokal gagal dimuat."));
    };
    document.head.appendChild(script);
  });

  if (typeof globalThis.supabase?.createClient !== "function") {
    throw new Error("Pustaka Supabase belum siap. Muat ulang halaman untuk mencoba lagi.");
  }
  cloudClient = globalThis.supabase.createClient(url, key, { auth: { detectSessionInUrl: false } });
  return { mode: "supabase", localRequested };
}

export function getCloudClient() {
  return cloudClient;
}

export async function cloudResult(query) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

export function onCloudChange(callback) {
  cloudListeners.add(callback);
  return () => cloudListeners.delete(callback);
}

export async function cloudMutation(query) {
  const data = await cloudResult(query);
  cloudListeners.forEach((notify) => notify());
  return data;
}

export function setLocalCollection(key, data, channel) {
  localStorage.setItem(key, JSON.stringify(data));
  localSubscribers[channel]?.forEach((callback) => callback(data));
}
