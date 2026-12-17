/**
 * LAYANAN CRUD IDENTITAS PENGHUNI [US-04] — KOST IKA
 * Mengelola validasi NIK (16 digit), Nomor WhatsApp (10-14 digit), dan penyimpanan penghuni.
 */

import { STORAGE_KEYS } from "./local-storage.js";
import { getFirebaseContext, getLocalCollection, setLocalCollection } from "./firebase-client.js";

export async function simpanDataPenghuni(payload, existingPenghuniList = [], editId = null) {
  const namaLengkap = String(payload.nama_lengkap || "").trim();
  const nik = String(payload.nik || "").trim();
  const noWhatsapp = String(payload.no_whatsapp || "").trim();
  const asalKota = String(payload.asal_kota || "").trim();
  const kontakDarurat = String(payload.kontak_darurat || "").trim();

  if (!namaLengkap) throw new Error("Nama lengkap penghuni wajib diisi.");
  if (!/^\d{16}$/.test(nik)) {
    throw new Error("NIK wajib berupa tepat 16 digit angka.");
  }
  if (!/^\d{10,14}$/.test(noWhatsapp)) {
    throw new Error("Nomor WhatsApp wajib berupa 10 hingga 14 digit angka.");
  }
  if (!asalKota) throw new Error("Asal kota wajib diisi.");
  if (!kontakDarurat) throw new Error("Kontak darurat wajib diisi.");

  const nikConflict = existingPenghuniList.some(
    (p) => p.id !== editId && String(p.nik) === nik
  );
  if (nikConflict) {
    throw new Error(`NIK ${nik} sudah terdaftar pada penghuni lain.`);
  }

  const existing = editId ? existingPenghuniList.find((p) => p.id === editId) : null;

  const docData = {
    nama_lengkap: namaLengkap,
    nik,
    no_whatsapp: noWhatsapp,
    asal_kota: asalKota,
    kontak_darurat: kontakDarurat,
    kamar_id: existing ? existing.kamar_id : null,
    status_penghuni: existing ? existing.status_penghuni : "Nonaktif/Checkout"
  };

  const { useCloudFirebase, fbDb, fbModules } = getFirebaseContext();
  if (useCloudFirebase && fbDb && fbModules) {
    const { collection, doc, addDoc, setDoc, updateDoc } = fbModules;
    if (editId) {
      await setDoc(doc(fbDb, "penghuni", editId), { id: editId, ...docData }, { merge: true });
      if (existing?.kamar_id) {
        await updateDoc(doc(fbDb, "kamar", existing.kamar_id), {
          penghuni_aktif_nama: namaLengkap
        });
      }
      return { id: editId, ...docData };
    } else {
      const ref = await addDoc(collection(fbDb, "penghuni"), docData);
      await updateDoc(ref, { id: ref.id });
      return { id: ref.id, ...docData };
    }
  }

  const list = getLocalCollection(STORAGE_KEYS.PENGHUNI, []);
  if (editId) {
    const idx = list.findIndex((p) => p.id === editId);
    const updated = { id: editId, ...docData };
    if (idx >= 0) list[idx] = updated;
    setLocalCollection(STORAGE_KEYS.PENGHUNI, list, "penghuni");

    if (existing?.kamar_id) {
      const kamarList = getLocalCollection(STORAGE_KEYS.KAMAR, []);
      const kIdx = kamarList.findIndex((k) => k.id === existing.kamar_id);
      if (kIdx >= 0) {
        kamarList[kIdx].penghuni_aktif_nama = namaLengkap;
        setLocalCollection(STORAGE_KEYS.KAMAR, kamarList, "kamar");
      }
    }
    return updated;
  } else {
    const newId = `penghuni_${Date.now()}`;
    const created = { id: newId, ...docData };
    list.push(created);
    setLocalCollection(STORAGE_KEYS.PENGHUNI, list, "penghuni");
    return created;
  }
}

export async function hapusDataPenghuni(penghuniId, existingPenghuniList = []) {
  const target = existingPenghuniList.find((p) => p.id === penghuniId);
  if (!target) throw new Error("Data penghuni tidak ditemukan.");

  if (target.status_penghuni === "Aktif" && target.kamar_id) {
    throw new Error(
      "Penghuni masih berstatus Aktif menyewa kamar. Lakukan Check-Out kamar terlebih dahulu sebelum menghapus data penghuni."
    );
  }

  const { useCloudFirebase, fbDb, fbModules } = getFirebaseContext();
  if (useCloudFirebase && fbDb && fbModules) {
    const { doc, deleteDoc } = fbModules;
    await deleteDoc(doc(fbDb, "penghuni", penghuniId));
    return;
  }

  const list = getLocalCollection(STORAGE_KEYS.PENGHUNI, []).filter((p) => p.id !== penghuniId);
  setLocalCollection(STORAGE_KEYS.PENGHUNI, list, "penghuni");
}

