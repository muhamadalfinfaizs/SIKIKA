/**
 * LAYANAN DATA MASTER KAMAR [US-03] — KOST IKA
 * Mengelola data dan tarif sewa kamar.
 */

import { cloudMutation, getCloudClient } from "./database-client.js?v=20";
import { hapusFotoKamar, simpanFotoKamar } from "./booking-service.js?v=24";

export async function simpanDataKamar(payload, rooms, room, { files, removed }) {
  const cloud = getCloudClient();
  const editId = room.id;
  const nomorKamar = String(payload.nomor_kamar || "").trim();
  const lantai = Number(payload.lantai);
  const tipe = String(payload.tipe || "").trim();
  const fasilitas = String(payload.fasilitas || "").trim();
  const hargaSewa = Number(payload.harga_sewa) || 0;

  if (!nomorKamar) throw new Error("Nomor Kamar wajib diisi.");
  if (!Number.isInteger(lantai) || lantai < 1 || lantai > 2_147_483_647) {
    throw new Error("Isi lantai kamar dengan bilangan bulat positif yang valid.");
  }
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

  if (editId && !rooms.some((item) => item.id === editId)) throw new Error("Kamar sudah tidak tersedia.");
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
  const currentPhotos = room.foto_paths || [];
  return simpanFotoKamar({ id: docId, foto_paths: currentPhotos }, files, removed, async (foto_paths) => {
    if (!editId) {
      return cloudMutation(cloud.from("kamar")
        .insert({ id: docId, ...fields, foto_paths, foto_ilustrasi: false }).select().single());
    }

    const changedPhotos = files.length || removed.length;
    const updated = changedPhotos ? { ...fields, foto_paths, foto_ilustrasi: false } : fields;
    const photoPathArray = `{${currentPhotos.map((path) => JSON.stringify(path)).join(",")}}`;
    const saved = await cloudMutation(cloud.from("kamar").update(updated).eq("id", editId)
      .eq("foto_paths", photoPathArray)
      .select().maybeSingle());
    if (!saved) throw new Error("Data kamar atau fotonya sudah berubah. Buka form edit kembali.");
    return saved;
  });
}

export async function hapusDataKamar(id) {
  const paths = await cloudMutation(getCloudClient().rpc("sikika_hapus_kamar", { p_kamar: id }));
  try {
    await hapusFotoKamar(paths);
    return true;
  } catch (err) {
    console.warn("Gagal menghapus foto kamar.", err);
    return false;
  }
}
