/**
 * STATE TERPUSAT & METADATA NAVIGASI — KOST IKA
 * Menyimpan state reaktif kamar, penghuni, dan transaksi dan konfigurasi halaman SPA.
 */

import { DEFAULT_PROFIL_KOS } from "../services/local-storage.js?v=15";

export const state = {
  user: null,
  activeMenu: "dasbor",
  kamarList: [],
  penghuniList: [],
  transaksiList: [],
  bookingList: [],
  rekeningKos: null,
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
  booking: {
    title: "Booking",
    subtitle: "Tanggapi pesanan kamar dan periksa bukti pembayaran."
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

