/**
 * LAYANAN TRANSAKSI SEWA [US-05], CHECK-OUT [US-08], & PROFIL KOS [US-11] — KOST IKA
 */

import { hitungDurasiBulan } from "../core/utils.js?v=18";
import { STORAGE_KEYS } from "./local-storage.js?v=18";
import { cloudMutation, getCloudClient, getLocalCollection, setLocalCollection, setLocalCollections, withLocalDataLock } from "./database-client.js?v=18";
import { validasiIdentitasPenghuni } from "./penghuni-service.js?v=18";

function siapkanSewa(payload) {
  const kamarId = String(payload.kamar_id || "").trim();
  const tglMulai = String(payload.tgl_mulai || "").trim();
  const tglAkhir = String(payload.tgl_akhir || "").trim();
  const nominalBayar = Number(payload.nominal_bayar);
  const statusBayar = payload.status_bayar === "Lunas" ? "Lunas" : "Belum Lunas";
  const durasiBulan = hitungDurasiBulan(tglMulai, tglAkhir);

  if (!kamarId) throw new Error("Pilih kamar terlebih dahulu.");
  if (durasiBulan <= 0) throw new Error("Tanggal akhir sewa harus setelah tanggal mulai.");
  if (!Number.isFinite(nominalBayar) || nominalBayar <= 0) {
    throw new Error("Nominal pembayaran harus lebih dari Rp 0.");
  }

  return {
    p_kamar_id: kamarId,
    p_tgl_mulai: tglMulai,
    p_tgl_akhir: tglAkhir,
    p_durasi_bulan: durasiBulan,
    p_nominal_bayar: nominalBayar,
    p_status_bayar: statusBayar
  };
}

function simpanSewaLokal(sewa, mode, penghuniId, identitas) {
  const rooms = getLocalCollection(STORAGE_KEYS.KAMAR, []);
  const tenants = getLocalCollection(STORAGE_KEYS.PENGHUNI, []);
  const transactions = getLocalCollection(STORAGE_KEYS.TRANSAKSI, []);
  const room = rooms.find((item) => item.id === sewa.p_kamar_id);
  if (!room) throw new Error("Kamar tidak ditemukan.");
  if (!(Number(room.harga_sewa) > 0)) throw new Error("Lengkapi tarif kamar sebelum mencatat sewa.");

  if (mode === "checkin" && room.status !== "Kosong") {
    throw new Error("Kamar sudah terisi.");
  }
  if (mode === "perpanjang") {
    if (room.status !== "Terisi" || room.penghuni_aktif_id !== penghuniId) {
      throw new Error("Penghuni aktif kamar sudah berubah.");
    }
    if (sewa.p_tgl_mulai < room.tgl_akhir_sewa) {
      throw new Error("Perpanjangan harus dimulai pada atau setelah akhir masa sewa.");
    }
  }

  let tenant = tenants.find((item) => item.id === penghuniId);
  if (identitas) {
    const fields = validasiIdentitasPenghuni(identitas, tenants);
    tenant = { id: crypto.randomUUID(), ...fields };
    tenants.push(tenant);
  }
  if (!tenant) throw new Error("Data penghuni tidak ditemukan.");
  if (tenant.kamar_id && tenant.kamar_id !== room.id) {
    throw new Error("Penghuni masih menempati kamar lain.");
  }

  const transaction = {
    id: crypto.randomUUID(),
    kamar_id: room.id,
    nomor_kamar: room.nomor_kamar,
    penghuni_id: tenant.id,
    nama_penghuni: tenant.nama_lengkap,
    tgl_mulai: sewa.p_tgl_mulai,
    tgl_akhir: sewa.p_tgl_akhir,
    durasi_bulan: sewa.p_durasi_bulan,
    nominal_bayar: sewa.p_nominal_bayar,
    status_bayar: sewa.p_status_bayar,
    status_sewa: "Berjalan",
    created_at: new Date().toISOString()
  };

  for (const previous of transactions) {
    if (previous.kamar_id === room.id && previous.status_sewa === "Berjalan") previous.status_sewa = "Selesai";
  }
  transactions.unshift(transaction);
  Object.assign(room, {
    status: "Terisi",
    penghuni_aktif_id: tenant.id,
    penghuni_aktif_nama: tenant.nama_lengkap,
    tgl_akhir_sewa: transaction.tgl_akhir
  });
  Object.assign(tenant, { kamar_id: room.id, status_penghuni: "Aktif" });

  setLocalCollections([
    [STORAGE_KEYS.KAMAR, rooms, "kamar"],
    [STORAGE_KEYS.PENGHUNI, tenants, "penghuni"],
    [STORAGE_KEYS.TRANSAKSI, transactions, "transaksi"]
  ]);
  return transaction;
}

export async function checkinPenghuniBaru(payload, daftarPenghuni) {
  const sewa = siapkanSewa(payload);
  const fields = validasiIdentitasPenghuni(payload, daftarPenghuni);
  const cloud = getCloudClient();
  if (!cloud) return withLocalDataLock(() => simpanSewaLokal(sewa, "checkin", null, fields));
  return cloudMutation(cloud.rpc("kost_ika_checkin_baru", {
    ...sewa,
    p_nama_lengkap: fields.nama_lengkap,
    p_nik: fields.nik,
    p_no_whatsapp: fields.no_whatsapp,
    p_asal_kota: fields.asal_kota,
    p_kontak_darurat: fields.kontak_darurat
  }));
}

export async function catatTransaksiSewa(payload) {
  const sewa = siapkanSewa(payload);
  const { mode, penghuni_id: penghuniId } = payload;
  if (!penghuniId) throw new Error("Pilih penghuni terlebih dahulu.");
  if (mode !== "checkin" && mode !== "perpanjang") throw new Error("Jenis transaksi tidak valid.");

  const cloud = getCloudClient();
  if (!cloud) return withLocalDataLock(() => simpanSewaLokal(sewa, mode, penghuniId));
  return cloudMutation(cloud.rpc("kost_ika_catat_sewa", {
    ...sewa,
    p_mode: mode,
    p_penghuni_id: penghuniId
  }));
}

export async function updateStatusPembayaran(transaksiId, statusBayarBaru) {
  const validStatus = statusBayarBaru === "Lunas" ? "Lunas" : "Belum Lunas";
  const cloud = getCloudClient();

  if (cloud) {
    await cloudMutation(cloud.from("transaksi_sewa").update({ status_bayar: validStatus })
      .eq("id", transaksiId).select("id").single());
    return;
  }

  return withLocalDataLock(() => {
    const localTrx = getLocalCollection(STORAGE_KEYS.TRANSAKSI, []);
    const idx = localTrx.findIndex((t) => t.id === transaksiId);
    if (idx >= 0) {
      localTrx[idx].status_bayar = validStatus;
      setLocalCollection(STORAGE_KEYS.TRANSAKSI, localTrx, "transaksi");
    }
  });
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

  return withLocalDataLock(() => {
    const rooms = getLocalCollection(STORAGE_KEYS.KAMAR, []);
    const room = rooms.find((item) => item.id === kamarId);
    if (room?.status !== "Terisi" || room.penghuni_aktif_id !== penghuniId || room.tgl_akhir_sewa !== kamar.tgl_akhir_sewa) {
      throw new Error("Penghuni atau masa sewa sudah berubah. Muat ulang sebelum check-out.");
    }
    const tenants = getLocalCollection(STORAGE_KEYS.PENGHUNI, []);
    const tenant = tenants.find((item) => item.id === penghuniId && item.kamar_id === kamarId);
    if (!tenant) throw new Error("Data penghuni aktif tidak sesuai dengan kamar.");
    const transactions = getLocalCollection(STORAGE_KEYS.TRANSAKSI, []);
    for (const trx of transactions) {
      if (trx.kamar_id === kamarId && trx.penghuni_id === penghuniId && trx.status_sewa === "Berjalan") trx.status_sewa = "Selesai";
    }
    Object.assign(room, { status: "Kosong", penghuni_aktif_id: null, penghuni_aktif_nama: null, tgl_akhir_sewa: null });
    Object.assign(tenant, { status_penghuni: "Nonaktif/Checkout", kamar_id: null });
    setLocalCollections([
      [STORAGE_KEYS.KAMAR, rooms, "kamar"],
      [STORAGE_KEYS.PENGHUNI, tenants, "penghuni"],
      [STORAGE_KEYS.TRANSAKSI, transactions, "transaksi"]
    ]);
  });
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

