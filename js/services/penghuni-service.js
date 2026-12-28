/**
 * LAYANAN CRUD IDENTITAS PENGHUNI [US-04] — KOST IKA
 * Mengelola validasi NIK, nomor seluler Indonesia, dan penyimpanan penghuni.
 */

import { normalisasiNIK } from "../core/utils.js?v=19";
import { cloudMutation, getCloudClient } from "./database-client.js?v=20";

export function validasiIdentitasPenghuni(payload, existingPenghuniList, editId = null) {
  const namaLengkap = String(payload.nama_lengkap || "").trim();
  const noWhatsapp = String(payload.no_whatsapp || "").replace(/[\s().-]+/g, "").replace(/^\+(?=62)/, "");
  const asalKota = String(payload.asal_kota || "").trim();
  const kontakDarurat = String(payload.kontak_darurat || "").trim();

  if (!namaLengkap) throw new Error("Nama lengkap penghuni wajib diisi.");
  const nik = normalisasiNIK(payload.nik);
  const oldWhatsapp = editId && existingPenghuniList.find((p) => p.id === editId)?.no_whatsapp;
  const unchanged = oldWhatsapp === noWhatsapp && /^\d{10,14}$/.test(noWhatsapp);
  if (!unchanged && !/^(?:0|62)8[1-35-9]\d{7,10}$/.test(noWhatsapp)) {
    throw new Error("Masukkan nomor WhatsApp Indonesia, misalnya 081234567890 atau +6281234567890.");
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
  return cloudMutation(cloud.from("penghuni").update(fields).eq("id", editId).select().single());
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
  await cloudMutation(cloud.from("penghuni").delete().eq("id", penghuniId).eq("status_penghuni", "Nonaktif/Checkout").select("id").single());
}
