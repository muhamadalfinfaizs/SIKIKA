/**
 * LAYANAN CRUD IDENTITAS PENGHUNI [US-04] — KOST IKA
 * Mengelola validasi NIK (16 digit), Nomor WhatsApp (10-14 digit), dan penyimpanan penghuni.
 */

import { normalisasiNIK } from "../core/utils.js?v=18";
import { STORAGE_KEYS } from "./local-storage.js?v=18";
import { cloudMutation, getCloudClient, getLocalCollection, setLocalCollection, withLocalDataLock } from "./database-client.js?v=18";

export function validasiIdentitasPenghuni(payload, existingPenghuniList, editId = null) {
  const namaLengkap = String(payload.nama_lengkap || "").trim();
  const noWhatsapp = String(payload.no_whatsapp || "").trim();
  const asalKota = String(payload.asal_kota || "").trim();
  const kontakDarurat = String(payload.kontak_darurat || "").trim();

  if (!namaLengkap) throw new Error("Nama lengkap penghuni wajib diisi.");
  const nik = normalisasiNIK(payload.nik);
  if (!/^\d{10,14}$/.test(noWhatsapp)) {
    throw new Error("Nomor WhatsApp wajib berupa 10 hingga 14 digit angka.");
  }
  if (!asalKota) throw new Error("Asal kota wajib diisi.");
  if (!kontakDarurat) throw new Error("Kontak darurat wajib diisi.");

  const nikConflict = existingPenghuniList.some(
    (p) => p.id !== editId && String(p.nik) === nik
  );
  if (nikConflict) {
    throw new Error("NIK sudah terdaftar. Buka data penghuni tersebut untuk mencatat check-in.");
  }

  return {
    nama_lengkap: namaLengkap,
    nik,
    no_whatsapp: noWhatsapp,
    asal_kota: asalKota,
    kontak_darurat: kontakDarurat
  };
}

export async function simpanDataPenghuni(payload, existingPenghuniList = [], editId = null) {
  const fields = validasiIdentitasPenghuni(payload, existingPenghuniList, editId);
  const existing = existingPenghuniList.find((p) => p.id === editId);
  if (!existing) throw new Error("Data penghuni tidak ditemukan.");

  const cloud = getCloudClient();
  if (cloud) {
    return cloudMutation(cloud.from("penghuni").update(fields).eq("id", editId).select().single());
  }

  return withLocalDataLock(() => {
    const list = getLocalCollection(STORAGE_KEYS.PENGHUNI, []);
    if (!list.some((p) => p.id === editId)) throw new Error("Data penghuni tidak ditemukan.");
    validasiIdentitasPenghuni(fields, list, editId);
    const updated = list.map((p) => p.id === editId ? { ...p, ...fields } : p);
    setLocalCollection(STORAGE_KEYS.PENGHUNI, updated, "penghuni");
    return updated.find((p) => p.id === editId);
  });
}

export async function hapusDataPenghuni(penghuniId, existingPenghuniList = []) {
  const target = existingPenghuniList.find((p) => p.id === penghuniId);
  if (!target) throw new Error("Data penghuni tidak ditemukan.");

  if (target.status_penghuni === "Aktif" && target.kamar_id) {
    throw new Error(
      "Penghuni masih berstatus Aktif menyewa kamar. Lakukan Check-Out kamar terlebih dahulu sebelum menghapus data penghuni."
    );
  }

  const cloud = getCloudClient();
  if (cloud) {
    await cloudMutation(cloud.from("penghuni").delete().eq("id", penghuniId).eq("status_penghuni", "Nonaktif/Checkout").select("id").single());
    return;
  }

  return withLocalDataLock(() => {
    const current = getLocalCollection(STORAGE_KEYS.PENGHUNI, []);
    const tenant = current.find((p) => p.id === penghuniId);
    if (tenant?.status_penghuni !== "Nonaktif/Checkout" || tenant.kamar_id) throw new Error("Data penghuni berubah. Muat ulang daftar penghuni.");
    const list = current.filter((p) => p.id !== penghuniId);
    setLocalCollection(STORAGE_KEYS.PENGHUNI, list, "penghuni");
  });
}

