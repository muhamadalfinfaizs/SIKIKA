import { supabaseConfig } from "../supabase-config.js";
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

export function hasCloudConfig() {
  return Boolean(supabaseConfig.url.trim() || supabaseConfig.publishableKey.trim());
}

export async function initDatabaseService() {
  const localRequested = new URLSearchParams(location.search).get("mode") === "local";
  if (!hasCloudConfig() || localRequested) {
    migrateLegacyDemo();
    return { mode: "local" };
  }

  const url = supabaseConfig.url.trim();
  const key = supabaseConfig.publishableKey.trim();
  if (!/^https:\/\/[^/]+\/?$/.test(url) || !key.startsWith("sb_publishable_")) {
    throw new Error("Isi Project URL dan Publishable key Supabase pada js/supabase-config.js.");
  }

  await new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL("../vendor/supabase-2.120.1.js", import.meta.url).href;
    script.onload = resolve;
    script.onerror = () => reject(new Error("Pustaka Supabase lokal gagal dimuat."));
    document.head.appendChild(script);
  });

  cloudClient = globalThis.supabase.createClient(url, key, { auth: { detectSessionInUrl: false } });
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

export function setLocalCollection(key, data, channel) {
  localStorage.setItem(key, JSON.stringify(data));
  localSubscribers[channel]?.forEach((callback) => callback(data));
}
