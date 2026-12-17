/**
 * STATE TERPUSAT & METADATA NAVIGASI 6 MENU — KOST IKA
 * Menyimpan state reaktif kamar, penghuni, dan transaksi dan konfigurasi halaman SPA.
 */

import { DEFAULT_PROFIL_KOS } from "../services/local-storage.js?v=5";

export const state = {
  user: null,
  activeMenu: "dasbor",
  trxMode: "checkin", // "checkin" | "perpanjang"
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
    subtitle: "Kelola identitas dan kontak penghuni."
  },
  transaksi: {
    title: "Transaksi & Masa Sewa",
    subtitle: "Catat check-in, perpanjangan, pembayaran, dan check-out."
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

