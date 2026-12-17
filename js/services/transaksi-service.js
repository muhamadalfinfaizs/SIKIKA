/**
 * LAYANAN TRANSAKSI SEWA [US-05], CHECK-OUT [US-08], & PROFIL KOS [US-11] — KOST IKA
 */

import { hitungDurasiBulan } from "../core/utils.js?v=5";
import { STORAGE_KEYS } from "./local-storage.js?v=5";
import { cloudMutation, getCloudClient, getLocalCollection, setLocalCollection } from "./database-client.js?v=5";

export async function catatTransaksiSewa(payload, { kamarList, penghuniList }) {
  const kamarId = String(payload.kamar_id || "").trim();
  const penghuniId = String(payload.penghuni_id || "").trim();
  const tglMulai = String(payload.tgl_mulai || "").trim();
  const tglAkhir = String(payload.tgl_akhir || "").trim();
  const nominalBayar = Number(payload.nominal_bayar);
  const statusBayar = payload.status_bayar === "Belum Lunas" ? "Belum Lunas" : "Lunas";

  const kamar = kamarList.find((k) => k.id === kamarId);
  if (!kamar) throw new Error("Silakan pilih kamar terlebih dahulu.");
  if (kamar.status === "Kosong" && !(Number(kamar.harga_sewa) > 0)) {
    throw new Error("Lengkapi tarif kamar sebelum mencatat sewa.");
  }

  const penghuni = penghuniList.find((p) => p.id === penghuniId);
  if (!penghuni) throw new Error("Silakan pilih nama penghuni terlebih dahulu.");

  if (penghuni.status_penghuni === "Aktif" && penghuni.kamar_id && penghuni.kamar_id !== kamarId) {
    throw new Error(
      `${penghuni.nama_lengkap} saat ini masih tercatat aktif di kamar lain (${penghuni.kamar_id}).`
    );
  }

  const durasiBulan = hitungDurasiBulan(tglMulai, tglAkhir);
  if (durasiBulan <= 0) {
    throw new Error("Tanggal Akhir Sewa harus lebih besar dari Tanggal Mulai Sewa.");
  }

  if (!Number.isFinite(nominalBayar) || nominalBayar <= 0) {
    throw new Error("Nominal pembayaran harus lebih dari Rp 0.");
  }

  const newTransaksi = {
    kamar_id: kamar.id,
    nomor_kamar: kamar.nomor_kamar,
    penghuni_id: penghuni.id,
    nama_penghuni: penghuni.nama_lengkap,
    tgl_mulai: tglMulai,
    tgl_akhir: tglAkhir,
    durasi_bulan: durasiBulan,
    nominal_bayar: nominalBayar,
    status_bayar: statusBayar,
    status_sewa: "Berjalan",
    created_at: new Date().toISOString()
  };

  const cloud = getCloudClient();
  if (cloud) {
    return cloudMutation(cloud.rpc("kost_ika_catat_sewa", {
      p_mode: payload.mode,
      p_kamar_id: kamarId,
      p_penghuni_id: penghuniId,
      p_tgl_mulai: tglMulai,
      p_tgl_akhir: tglAkhir,
      p_durasi_bulan: durasiBulan,
      p_nominal_bayar: nominalBayar,
      p_status_bayar: statusBayar
    }));
  }

  const localTrx = getLocalCollection(STORAGE_KEYS.TRANSAKSI, []);
  localTrx.forEach((t) => {
    if (t.kamar_id === kamar.id && t.status_sewa === "Berjalan") {
      t.status_sewa = "Selesai";
    }
  });

  const trxId = `trx_${Date.now()}`;
  const createdTrx = { id: trxId, ...newTransaksi };
  localTrx.unshift(createdTrx);
  setLocalCollection(STORAGE_KEYS.TRANSAKSI, localTrx, "transaksi");

  const localKamar = getLocalCollection(STORAGE_KEYS.KAMAR, []);
  const kIdx = localKamar.findIndex((k) => k.id === kamar.id);
  if (kIdx >= 0) {
    localKamar[kIdx] = {
      ...localKamar[kIdx],
      status: "Terisi",
      penghuni_aktif_id: penghuni.id,
      penghuni_aktif_nama: penghuni.nama_lengkap,
      tgl_akhir_sewa: tglAkhir
    };
    setLocalCollection(STORAGE_KEYS.KAMAR, localKamar, "kamar");
  }

  const localPenghuni = getLocalCollection(STORAGE_KEYS.PENGHUNI, []);
  const pIdx = localPenghuni.findIndex((p) => p.id === penghuni.id);
  if (pIdx >= 0) {
    localPenghuni[pIdx] = {
      ...localPenghuni[pIdx],
      kamar_id: kamar.id,
      status_penghuni: "Aktif"
    };
    setLocalCollection(STORAGE_KEYS.PENGHUNI, localPenghuni, "penghuni");
  }

  return createdTrx;
}

export async function updateStatusPembayaran(transaksiId, statusBayarBaru) {
  const validStatus = statusBayarBaru === "Lunas" ? "Lunas" : "Belum Lunas";
  const cloud = getCloudClient();

  if (cloud) {
    await cloudMutation(cloud.from("transaksi_sewa").update({ status_bayar: validStatus })
      .eq("id", transaksiId).select("id").single());
    return;
  }

  const localTrx = getLocalCollection(STORAGE_KEYS.TRANSAKSI, []);
  const idx = localTrx.findIndex((t) => t.id === transaksiId);
  if (idx >= 0) {
    localTrx[idx].status_bayar = validStatus;
    setLocalCollection(STORAGE_KEYS.TRANSAKSI, localTrx, "transaksi");
  }
}

export async function prosesCheckoutKamar(kamarId, { kamarList }) {
  const kamar = kamarList.find((k) => k.id === kamarId);
  if (!kamar) throw new Error("Data kamar tidak ditemukan.");
  if (kamar.status !== "Terisi") throw new Error("Kamar ini sudah dalam status Kosong.");

  const penghuniId = kamar.penghuni_aktif_id;
  const cloud = getCloudClient();

  if (cloud) {
    await cloudMutation(cloud.rpc("kost_ika_checkout", {
      p_kamar_id: kamarId,
      p_penghuni_id: kamar.penghuni_aktif_id,
      p_tgl_akhir: kamar.tgl_akhir_sewa
    }));
    return;
  }

  const localKamar = getLocalCollection(STORAGE_KEYS.KAMAR, []);
  const kIdx = localKamar.findIndex((k) => k.id === kamar.id);
  if (kIdx >= 0) {
    localKamar[kIdx] = {
      ...localKamar[kIdx],
      status: "Kosong",
      penghuni_aktif_id: null,
      penghuni_aktif_nama: null,
      tgl_akhir_sewa: null
    };
    setLocalCollection(STORAGE_KEYS.KAMAR, localKamar, "kamar");
  }

  if (penghuniId) {
    const localPenghuni = getLocalCollection(STORAGE_KEYS.PENGHUNI, []);
    const pIdx = localPenghuni.findIndex((p) => p.id === penghuniId);
    if (pIdx >= 0) {
      localPenghuni[pIdx] = {
        ...localPenghuni[pIdx],
        status_penghuni: "Nonaktif/Checkout",
        kamar_id: null
      };
      setLocalCollection(STORAGE_KEYS.PENGHUNI, localPenghuni, "penghuni");
    }
  }

  const localTrx = getLocalCollection(STORAGE_KEYS.TRANSAKSI, []);
  localTrx.forEach((t) => {
    if (t.kamar_id === kamar.id && t.status_sewa === "Berjalan") {
      t.status_sewa = "Selesai";
    }
  });
  setLocalCollection(STORAGE_KEYS.TRANSAKSI, localTrx, "transaksi");
}

export async function simpanProfilKos(payload) {
  const namaKos = String(payload.nama_kos || "").trim() || "Kost Ika";
  const namaPengelola = String(payload.nama_pengelola || "").trim();
  const noWaPengelola = String(payload.no_whatsapp_pengelola || "").trim();
  const alamatKos = String(payload.alamat_kos || "").trim();

  if (!namaPengelola) throw new Error("Nama pengelola wajib diisi.");
  if (!noWaPengelola || !/^\d{10,14}$/.test(noWaPengelola)) {
    throw new Error("Nomor WhatsApp Pengelola wajib berupa 10 hingga 14 digit angka.");
  }
  if (!alamatKos) {
    throw new Error("Alamat lengkap kos wajib diisi.");
  }

  const docData = {
    nama_kos: namaKos,
    nama_pengelola: namaPengelola,
    no_whatsapp_pengelola: noWaPengelola,
    alamat_kos: alamatKos
  };

  const cloud = getCloudClient();
  if (cloud) {
    await cloudMutation(cloud.from("profil_kos").upsert({ id: "pengaturan_utama", ...docData }));
    return;
  }

  setLocalCollection(STORAGE_KEYS.PROFIL, { id: "pengaturan_utama", ...docData }, "profil");
  return docData;
}

