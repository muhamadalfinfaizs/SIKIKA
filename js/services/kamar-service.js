/**
 * LAYANAN DATA MASTER KAMAR & SEEDER 12 UNIT [US-03] — KOST IKA
 * Mengelola inisialisasi 12 kamar awal (`kamar_01` s/d `kamar_12`) dan CRUD data kamar.
 */

import { getInitial12KamarTemplate } from "../core/utils.js?v=5";
import { STORAGE_KEYS } from "./local-storage.js?v=5";
import { cloudMutation, getCloudClient, getLocalCollection, setLocalCollection } from "./database-client.js?v=5";

export async function generate12KamarAwal(existingKamarList = []) {
  const cloud = getCloudClient();
  const existing = cloud ? existingKamarList : getLocalCollection(STORAGE_KEYS.KAMAR, []);
  const ids = new Set(existing.map((room) => room.id));
  const numbers = new Set(existing.map((room) => String(room.nomor_kamar).trim().toLowerCase()));
  const newRooms = getInitial12KamarTemplate()
    .filter((room) => !ids.has(room.id) && !numbers.has(room.nomor_kamar.toLowerCase()))
    .slice(0, Math.max(0, 12 - existing.length));
  if (newRooms.length === 0) return;

  if (cloud) {
    const rows = newRooms.map(({ id, nomor_kamar }) => ({ id, nomor_kamar }));
    await cloudMutation(cloud.from("kamar").upsert(rows, { onConflict: "id", ignoreDuplicates: true }));
    return;
  }

  setLocalCollection(STORAGE_KEYS.KAMAR, [...existing, ...newRooms], "kamar");
}

export async function simpanDataKamar(payload, existingKamarList = [], editId = null) {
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

  const isDuplicate = existingKamarList.some(
    (k) =>
      k.id !== editId &&
      String(k.nomor_kamar || "").trim().toLowerCase() === nomorKamar.toLowerCase()
  );
  if (isDuplicate) {
    throw new Error(`Nomor kamar "${nomorKamar}" sudah terdaftar. Gunakan nomor kamar lain.`);
  }

  if (!editId && existingKamarList.length >= 12) {
    throw new Error("Kapasitas Kost Ika dibatasi tepat 12 unit kamar.");
  }

  let docId = editId;
  if (!docId) {
    const matchDigits = nomorKamar.match(/\d+/);
    if (matchDigits && Number(matchDigits[0]) >= 1 && Number(matchDigits[0]) <= 12) {
      const candidateId = `kamar_${String(Number(matchDigits[0])).padStart(2, "0")}`;
      if (!existingKamarList.some((k) => k.id === candidateId)) {
        docId = candidateId;
      }
    }
    if (!docId) {
      for (let i = 1; i <= 12; i++) {
        const candidateId = `kamar_${String(i).padStart(2, "0")}`;
        if (!existingKamarList.some((k) => k.id === candidateId)) {
          docId = candidateId;
          break;
        }
      }
    }
  }

  const currentDoc = existingKamarList.find((k) => k.id === docId);

  const kamarData = {
    id: docId,
    nomor_kamar: nomorKamar,
    lantai,
    tipe,
    fasilitas,
    harga_sewa: hargaSewa,
    status: currentDoc ? currentDoc.status : "Kosong",
    penghuni_aktif_id: currentDoc ? currentDoc.penghuni_aktif_id : null,
    penghuni_aktif_nama: currentDoc ? currentDoc.penghuni_aktif_nama : null,
    tgl_akhir_sewa: currentDoc ? currentDoc.tgl_akhir_sewa : null
  };

  const cloud = getCloudClient();
  if (cloud) {
    const fields = { nomor_kamar: nomorKamar, lantai, tipe, fasilitas, harga_sewa: hargaSewa };
    const query = editId
      ? cloud.from("kamar").update(fields).eq("id", editId)
      : cloud.from("kamar").insert({ id: docId, ...fields });
    return cloudMutation(query.select().single());
  }

  const list = getLocalCollection(STORAGE_KEYS.KAMAR, []);
  const idx = list.findIndex((k) => k.id === docId);
  if (idx >= 0) {
    list[idx] = kamarData;
  } else {
    list.push(kamarData);
  }
  setLocalCollection(STORAGE_KEYS.KAMAR, list, "kamar");
  return kamarData;
}

