import { migrateLegacyDemo } from "./local-migration.js?v=18";

export { getLocalCollection } from "./local-storage.js?v=18";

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
    const { supabaseConfig } = await import("../supabase-config.js?v=18");
    if (typeof supabaseConfig?.url !== "string" || typeof supabaseConfig.publishableKey !== "string") {
      throw new Error("Ekspor supabaseConfig harus memiliki url dan publishableKey.");
    }
    return supabaseConfig;
  } catch (error) {
    throw new Error("Konfigurasi gagal dimuat. Periksa format js/supabase-config.js.", { cause: error });
  }
}

export async function initDatabaseService({ customer = false } = {}) {
  if (new URLSearchParams(location.search).get("mode") === "local") {
    if (customer || !["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) {
      throw new Error("Mode pengelola offline tersedia di localhost.");
    }
    migrateLegacyDemo();
    return { mode: "local" };
  }

  const config = await readSupabaseConfig();
  const url = config.url.trim();
  const key = config.publishableKey.trim();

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
  cloudClient = globalThis.supabase.createClient(url, key, {
    auth: customer
      ? { detectSessionInUrl: true, storageKey: "sikika-customer-auth" }
      : { detectSessionInUrl: false },
    global: { fetch: (input, options) => fetch(input, { ...options, cache: "no-store" }) }
  });
  return { mode: "supabase" };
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

export function withLocalDataLock(write) {
  return navigator.locks.request("kost-ika-data-lokal", write);
}

export function setLocalCollection(key, data, channel) {
  localStorage.setItem(key, JSON.stringify(data));
  localSubscribers[channel]?.forEach((callback) => callback(data));
}

export function setLocalCollections(updates) {
  const changes = updates.map(([key, value, channel]) => ({
    key, value, channel,
    before: localStorage.getItem(key),
    after: JSON.stringify(value)
  }));
  const saved = [];
  try {
    for (const change of changes) {
      localStorage.setItem(change.key, change.after);
      saved.push(change);
    }
  } catch (error) {
    for (const { key, before } of saved.reverse()) {
      if (before === null) localStorage.removeItem(key);
      else localStorage.setItem(key, before);
    }
    throw error;
  }
  for (const { channel, value } of changes) {
    localSubscribers[channel]?.forEach((callback) => callback(value));
  }
}
