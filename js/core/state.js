/**
 * STATE TERPUSAT & METADATA NAVIGASI 5 MENU — KOST IKA
 * Menyimpan state reaktif kamar, penghuni, dan transaksi dan konfigurasi halaman SPA.
 */

import { DEFAULT_PROFIL_KOS } from "../services/local-storage.js?v=6";

export const state = {
  user: null,
  activeMenu: "dasbor",
  kamarList: [],
  penghuniList: [],
  transaksiList: [],
  profilKos: { ...DEFAULT_PROFIL_KOS },
  unsubscribeData: null
};

export const MENU_META = {
  dasbor: {
    title: "Dasbor",
    subtitle: "Pantau ketersediaan kamar dan masa sewa penghuni."
  },
  kamar: {
    title: "Data Kamar",
    subtitle: "Perbarui detail dan tarif kamar kos."
  },
  penghuni: {
    title: "Data Penghuni",
    subtitle: "Catat check-in, kelola penghuni, dan perbarui sewa."
  },
  laporan: {
    title: "Riwayat & Laporan",
    subtitle: "Lihat ringkasan sewa dan transaksi sebelumnya."
  },
  profil: {
    title: "Profil Kos",
    subtitle: "Atur informasi untuk kuitansi dan sesi pengelola."
  }
};

