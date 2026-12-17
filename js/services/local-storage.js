export const STORAGE_KEYS = {
  ADMIN: "kost_ika_admin_v1",
  SESSION: "kost_ika_admin_session_v1",
  KAMAR: "kost_ika_col_kamar_v1",
  PENGHUNI: "kost_ika_col_penghuni_v1",
  TRANSAKSI: "kost_ika_col_transaksi_sewa_v1",
  PROFIL: "kost_ika_col_profil_kos_v1"
};

export const DEFAULT_PROFIL_KOS = {
  id: "pengaturan_utama",
  nama_kos: "Kost Ika",
  nama_pengelola: "",
  no_whatsapp_pengelola: "",
  alamat_kos: ""
};

export function getLocalCollection(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) ?? fallback : fallback;
  } catch {
    return fallback;
  }
}
