/**
 * SEED DATA AWAL & KUNCI PENYIMPANAN LOKAL — KOST IKA
 * Menyediakan data awal 12 kamar, penghuni sampel, transaksi sampel, dan profil kos
 * pada Mode Lokal agar aplikasi dapat langsung diuji sebelum API Key Firebase diisi.
 */

import { getInitial12KamarTemplate, getTodayISO, getOffsetDateISO } from "../core/utils.js";

export const STORAGE_KEYS = {
  SESSION: "kost_ika_admin_session_v1",
  KAMAR: "kost_ika_col_kamar_v1",
  PENGHUNI: "kost_ika_col_penghuni_v1",
  TRANSAKSI: "kost_ika_col_transaksi_sewa_v1",
  PROFIL: "kost_ika_col_profil_kos_v1",
  SEEDED: "kost_ika_initial_seeded_v1"
};

export const DEFAULT_PROFIL_KOS = {
  id: "pengaturan_utama",
  nama_kos: "Kost Ika",
  nama_pengelola: "Ibu Ika",
  no_whatsapp_pengelola: "081234567890",
  alamat_kos: "Jl. Pendidikan No. 12, Sukabirus, Bandung"
};

export function ensureLocalSeedData() {
  if (localStorage.getItem(STORAGE_KEYS.SEEDED)) {
    return;
  }

  const kamarList = getInitial12KamarTemplate();
  const today = getTodayISO();
  const in3Days = getOffsetDateISO(3);
  const in6Days = getOffsetDateISO(6);
  const past2Days = getOffsetDateISO(-2);
  const in22Days = getOffsetDateISO(22);
  const in25Days = getOffsetDateISO(25);
  const lastMonthStart = getOffsetDateISO(-27);

  const samplePenghuni = [
    {
      id: "penghuni_01",
      nama_lengkap: "Rizky Pratama",
      nik: "3273011504010001",
      no_whatsapp: "081234567001",
      asal_kota: "Bandung",
      kontak_darurat: "081398765001 (Bpk. Hendra - Ayah)",
      kamar_id: "kamar_01",
      status_penghuni: "Aktif"
    },
    {
      id: "penghuni_02",
      nama_lengkap: "Nadia Putri Maharani",
      nik: "3204052208020002",
      no_whatsapp: "081298761234",
      asal_kota: "Jakarta Selatan",
      kontak_darurat: "081122334455 (Ibu Sari - Ibu)",
      kamar_id: "kamar_02",
      status_penghuni: "Aktif"
    },
    {
      id: "penghuni_03",
      nama_lengkap: "Fajar Ramadhan",
      nik: "3374061101000003",
      no_whatsapp: "085712349876",
      asal_kota: "Semarang",
      kontak_darurat: "085611112222 (Bpk. Wahyu - Wali)",
      kamar_id: "kamar_04",
      status_penghuni: "Aktif"
    },
    {
      id: "penghuni_04",
      nama_lengkap: "Aulia Rahma",
      nik: "3578081909020004",
      no_whatsapp: "082145678901",
      asal_kota: "Surabaya",
      kontak_darurat: "082199887766 (Ibu Dewi - Ibu)",
      kamar_id: "kamar_07",
      status_penghuni: "Aktif"
    },
    {
      id: "penghuni_05",
      nama_lengkap: "Dimas Anggara",
      nik: "3215010505010005",
      no_whatsapp: "081355667788",
      asal_kota: "Karawang",
      kontak_darurat: "081344556677 (Bpk. Tono - Ayah)",
      kamar_id: "kamar_09",
      status_penghuni: "Aktif"
    },
    {
      id: "penghuni_06",
      nama_lengkap: "Bagus Setiawan",
      nik: "3271041212990006",
      no_whatsapp: "087811223344",
      asal_kota: "Bogor",
      kontak_darurat: "087766554433 (Ibu Rina - Ibu)",
      kamar_id: null,
      status_penghuni: "Nonaktif/Checkout"
    }
  ];

  const mapKamarOccupancy = {
    kamar_01: {
      penghuni_aktif_id: "penghuni_01",
      penghuni_aktif_nama: "Rizky Pratama",
      tgl_akhir_sewa: in25Days
    },
    kamar_02: {
      penghuni_aktif_id: "penghuni_02",
      penghuni_aktif_nama: "Nadia Putri Maharani",
      tgl_akhir_sewa: in3Days
    },
    kamar_04: {
      penghuni_aktif_id: "penghuni_03",
      penghuni_aktif_nama: "Fajar Ramadhan",
      tgl_akhir_sewa: past2Days
    },
    kamar_07: {
      penghuni_aktif_id: "penghuni_04",
      penghuni_aktif_nama: "Aulia Rahma",
      tgl_akhir_sewa: in22Days
    },
    kamar_09: {
      penghuni_aktif_id: "penghuni_05",
      penghuni_aktif_nama: "Dimas Anggara",
      tgl_akhir_sewa: in6Days
    }
  };

  kamarList.forEach((k) => {
    if (mapKamarOccupancy[k.id]) {
      k.status = "Terisi";
      k.penghuni_aktif_id = mapKamarOccupancy[k.id].penghuni_aktif_id;
      k.penghuni_aktif_nama = mapKamarOccupancy[k.id].penghuni_aktif_nama;
      k.tgl_akhir_sewa = mapKamarOccupancy[k.id].tgl_akhir_sewa;
    }
  });

  const sampleTransaksi = [
    {
      id: "trx_001",
      kamar_id: "kamar_01",
      nomor_kamar: "Kamar 01",
      penghuni_id: "penghuni_01",
      nama_penghuni: "Rizky Pratama",
      tgl_mulai: today,
      tgl_akhir: in25Days,
      durasi_bulan: 1,
      nominal_bayar: 850000,
      status_bayar: "Lunas",
      status_sewa: "Berjalan",
      created_at: new Date().toISOString()
    },
    {
      id: "trx_002",
      kamar_id: "kamar_02",
      nomor_kamar: "Kamar 02",
      penghuni_id: "penghuni_02",
      nama_penghuni: "Nadia Putri Maharani",
      tgl_mulai: lastMonthStart,
      tgl_akhir: in3Days,
      durasi_bulan: 1,
      nominal_bayar: 850000,
      status_bayar: "Lunas",
      status_sewa: "Berjalan",
      created_at: new Date(Date.now() - 86400000 * 5).toISOString()
    },
    {
      id: "trx_003",
      kamar_id: "kamar_04",
      nomor_kamar: "Kamar 04",
      penghuni_id: "penghuni_03",
      nama_penghuni: "Fajar Ramadhan",
      tgl_mulai: getOffsetDateISO(-32),
      tgl_akhir: past2Days,
      durasi_bulan: 1,
      nominal_bayar: 850000,
      status_bayar: "Belum Lunas",
      status_sewa: "Berjalan",
      created_at: new Date(Date.now() - 86400000 * 10).toISOString()
    },
    {
      id: "trx_004",
      kamar_id: "kamar_07",
      nomor_kamar: "Kamar 07",
      penghuni_id: "penghuni_04",
      nama_penghuni: "Aulia Rahma",
      tgl_mulai: today,
      tgl_akhir: in22Days,
      durasi_bulan: 1,
      nominal_bayar: 850000,
      status_bayar: "Lunas",
      status_sewa: "Berjalan",
      created_at: new Date(Date.now() - 86400000 * 2).toISOString()
    },
    {
      id: "trx_005",
      kamar_id: "kamar_09",
      nomor_kamar: "Kamar 09",
      penghuni_id: "penghuni_05",
      nama_penghuni: "Dimas Anggara",
      tgl_mulai: getOffsetDateISO(-24),
      tgl_akhir: in6Days,
      durasi_bulan: 1,
      nominal_bayar: 850000,
      status_bayar: "Lunas",
      status_sewa: "Berjalan",
      created_at: new Date(Date.now() - 86400000 * 4).toISOString()
    },
    {
      id: "trx_006",
      kamar_id: "kamar_05",
      nomor_kamar: "Kamar 05",
      penghuni_id: "penghuni_06",
      nama_penghuni: "Bagus Setiawan",
      tgl_mulai: getOffsetDateISO(-60),
      tgl_akhir: getOffsetDateISO(-30),
      durasi_bulan: 1,
      nominal_bayar: 650000,
      status_bayar: "Lunas",
      status_sewa: "Selesai",
      created_at: new Date(Date.now() - 86400000 * 35).toISOString()
    }
  ];

  localStorage.setItem(STORAGE_KEYS.KAMAR, JSON.stringify(kamarList));
  localStorage.setItem(STORAGE_KEYS.PENGHUNI, JSON.stringify(samplePenghuni));
  localStorage.setItem(STORAGE_KEYS.TRANSAKSI, JSON.stringify(sampleTransaksi));
  localStorage.setItem(STORAGE_KEYS.PROFIL, JSON.stringify(DEFAULT_PROFIL_KOS));
  localStorage.setItem(STORAGE_KEYS.SEEDED, "true");
}

