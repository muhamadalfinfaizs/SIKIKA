/**
 * LAYANAN DATA MASTER KAMAR & SEEDER 12 UNIT [US-03] — KOST IKA
 * Mengelola inisialisasi 12 kamar awal (`kamar_01` s/d `kamar_12`) dan CRUD data kamar.
 */

import { getInitial12KamarTemplate } from "../core/utils.js";
import { STORAGE_KEYS } from "./local-storage.js";
import { getFirebaseContext, getLocalCollection, setLocalCollection } from "./firebase-client.js";

export async function generate12KamarAwal(existingKamarList = []) {
  const { useCloudFirebase, fbDb, fbModules } = getFirebaseContext();
  const existing = useCloudFirebase ? existingKamarList : getLocalCollection(STORAGE_KEYS.KAMAR, []);
  const ids = new Set(existing.map((room) => room.id));
  const numbers = new Set(existing.map((room) => String(room.nomor_kamar).trim().toLowerCase()));
  const newRooms = getInitial12KamarTemplate()
    .filter((room) => !ids.has(room.id) && !numbers.has(room.nomor_kamar.toLowerCase()))
    .slice(0, Math.max(0, 12 - existing.length));
  if (newRooms.length === 0) return;

  if (useCloudFirebase && fbDb && fbModules) {
    const { doc, writeBatch } = fbModules;
    const batch = writeBatch(fbDb);
    for (const room of newRooms) batch.set(doc(fbDb, "kamar", room.id), room);
    await batch.commit();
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
    if (matchDigits) {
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

  const { useCloudFirebase, fbDb, fbModules } = getFirebaseContext();
  if (useCloudFirebase && fbDb && fbModules) {
    const { doc, setDoc } = fbModules;
    await setDoc(doc(fbDb, "kamar", docId), kamarData, { merge: true });
    return kamarData;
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

