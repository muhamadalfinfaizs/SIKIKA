/**
 * LAYANAN DATA MASTER KAMAR [US-03] — KOST IKA
 * Mengelola data dan tarif sewa kamar.
 */

import { cloudMutation, getCloudClient } from "./database-client.js?v=20";

export async function simpanDataKamar(payload, rooms = [], editId = null) {
  const cloud = getCloudClient();
  const nomorKamar = String(payload.nomor_kamar || "").trim();
  const lantai = Number(payload.lantai);
  const tipe = String(payload.tipe || "").trim();
  const fasilitas = String(payload.fasilitas || "").trim();
  const hargaSewa = Number(payload.harga_sewa) || 0;

  if (!nomorKamar) throw new Error("Nomor Kamar wajib diisi.");
  if (!Number.isInteger(lantai) || lantai < 1) throw new Error("Pilih lantai kamar.");
  if (!tipe) throw new Error("Tipe Kamar wajib diisi.");
  if (!fasilitas) throw new Error("Fasilitas kamar wajib diisi.");
  if (!Number.isFinite(hargaSewa) || hargaSewa <= 0) throw new Error("Harga sewa per bulan harus lebih dari Rp 0.");

  const isDuplicate = rooms.some(
    (k) =>
      k.id !== editId &&
      String(k.nomor_kamar || "").trim().toLowerCase() === nomorKamar.toLowerCase()
  );
  if (isDuplicate) {
    throw new Error(`Nomor kamar "${nomorKamar}" sudah terdaftar. Gunakan nomor kamar lain.`);
  }

  if (!editId && rooms.length >= 12) {
    throw new Error("Kapasitas Kost Ika dibatasi tepat 12 unit kamar.");
  }

  let docId = editId;
  if (!docId) {
    const matchDigits = nomorKamar.match(/\d+/);
    if (matchDigits && Number(matchDigits[0]) >= 1 && Number(matchDigits[0]) <= 12) {
      const candidateId = `kamar_${String(Number(matchDigits[0])).padStart(2, "0")}`;
      if (!rooms.some((k) => k.id === candidateId)) {
        docId = candidateId;
      }
    }
    if (!docId) {
      for (let i = 1; i <= 12; i++) {
        const candidateId = `kamar_${String(i).padStart(2, "0")}`;
        if (!rooms.some((k) => k.id === candidateId)) {
          docId = candidateId;
          break;
        }
      }
    }
  }

  const fields = { nomor_kamar: nomorKamar, lantai, tipe, fasilitas, harga_sewa: hargaSewa };
  if (Array.isArray(payload.foto_paths)) fields.foto_paths = payload.foto_paths;
  if (typeof payload.foto_ilustrasi === "boolean") fields.foto_ilustrasi = payload.foto_ilustrasi;
  const query = editId
    ? cloud.from("kamar").update(fields).eq("id", editId)
    : cloud.from("kamar").insert({ id: docId, ...fields });
  return cloudMutation(query.select().single());
}
