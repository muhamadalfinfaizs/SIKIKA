import { bookingKedaluwarsa, normalisasiNIK } from "../core/utils.js?v=19";
import { cloudMutation, cloudResult, getCloudClient } from "./database-client.js?v=20";

const PHOTO_BUCKET = "sikika-foto-kamar";
const PROOF_BUCKET = "sikika-bukti-bayar";
export const MAX_ROOM_PHOTOS = 4;
const imageTypes = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

function fileExtension(file, allowPdf = false) {
  const ext = file && (allowPdf && file.type === "application/pdf" ? "pdf" : imageTypes[file.type]);
  if (!ext) throw new Error(allowPdf ? "Pilih JPG, PNG, WebP, atau PDF." : "Pilih foto JPG, PNG, atau WebP.");
  if (!file.size || file.size > 5 * 1024 * 1024) throw new Error("Ukuran file maksimal 5 MB.");
  return ext;
}

export function validasiFotoKamar(file) {
  fileExtension(file);
}

export function photoUrl(path) {
  const cloud = getCloudClient();
  if (!/^kamar_(0[1-9]|[1-9][0-9]+)\/[a-f0-9-]+\.(jpg|png|webp)$/.test(path)) return "";
  return cloud.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function simpanFotoKamar(room, files, removed, save) {
  const bucket = getCloudClient().storage.from(PHOTO_BUCKET);
  const retained = (room.foto_paths || []).filter((path) => !removed.includes(path));
  const total = retained.length + files.length;
  if (!total) throw new Error("Tambahkan minimal satu foto kamar untuk katalog.");
  if (total > MAX_ROOM_PHOTOS) throw new Error(`Maksimal ${MAX_ROOM_PHOTOS} foto per kamar.`);
  const planned = files.map((file) => [room.id + "/" + crypto.randomUUID() + "." + fileExtension(file), file]);
  const paths = planned.map(([path]) => path);
  let saved;
  try {
    for (const [path, file] of planned) {
      await cloudResult(bucket.upload(path, file));
    }
    saved = await save([...retained, ...paths]);
  } catch (err) {
    if (paths.length) await hapusFotoKamar(paths).catch(console.warn);
    throw err;
  }
  if (removed.length) await hapusFotoKamar(removed).catch(console.warn);
  return saved;
}

export async function hapusFotoKamar(paths) {
  if (paths.length) {
    await cloudResult(getCloudClient().storage.from(PHOTO_BUCKET).remove(paths));
  }
}

export function muatKatalog() {
  return cloudResult(getCloudClient().rpc("sikika_katalog"));
}

export async function muatBooking(customerId) {
  let query = getCloudClient().from("booking_kamar").select().order("dibuat", { ascending: false });
  if (customerId) query = query.eq("customer_id", customerId);
  const rows = await cloudResult(query);
  return customerId ? rows.filter((booking) => !booking.riwayat_disembunyikan) : rows;
}

export function ajukanBooking(room, fields) {
  return cloudMutation(getCloudClient().rpc("sikika_ajukan_booking", {
    p_kamar: room.id,
    p_nama: fields.nama,
    p_whatsapp: fields.whatsapp,
    p_mulai: fields.tgl_mulai,
    p_bulan: Number(fields.durasi),
    p_tarif: Number(room.harga_sewa)
  }));
}

export function batalkanBooking(id) {
  return cloudMutation(getCloudClient().rpc("sikika_batalkan_booking", { p_booking: id }));
}

export function hapusRiwayatBooking(id) {
  return cloudMutation(getCloudClient().rpc("sikika_hapus_riwayat_booking", { p_booking: id }));
}

export function kelolaBooking(id, action, notes, reviewedProof) {
  return cloudMutation(getCloudClient().rpc("sikika_kelola_booking", {
    p_booking: id, p_aksi: action, p_catatan: notes || null, p_bukti: reviewedProof || null
  }));
}

export function simpanRekeningKos(fields) {
  const bank = fields.bank.trim();
  const nomor = fields.nomor.replace(/\s/g, "");
  const atasNama = fields.atas_nama.trim();
  if (!bank || !atasNama || bank.length > 100 || atasNama.length > 100) {
    throw new Error("Isi bank dan nama pemilik rekening. Gunakan maksimal 100 karakter per kolom.");
  }
  if (!/^[0-9]{1,32}$/.test(nomor)) throw new Error("Nomor rekening harus berupa angka, maksimal 32 digit.");
  return cloudMutation(getCloudClient().from("rekening_kos")
    .upsert({ pengaturan_utama: true, bank, nomor, atas_nama: atasNama })
    .select("bank,nomor,atas_nama").single());
}

export async function buktiBayarUrl(path) {
  const data = await cloudResult(getCloudClient().storage.from(PROOF_BUCKET).createSignedUrl(path, 120));
  return data.signedUrl;
}

export async function unggahBukti(booking, file) {
  if (bookingKedaluwarsa(booking)) throw new Error("Periode booking sudah berakhir.");
  const cloud = getCloudClient();
  const path = booking.customer_id + "/" + booking.id + "/" + crypto.randomUUID() + "." + fileExtension(file, true);
  const bucket = cloud.storage.from(PROOF_BUCKET);
  await cloudResult(bucket.upload(path, file));
  try {
    await cloudMutation(cloud.rpc("sikika_kirim_bukti", { p_booking: booking.id, p_path: path }));
  } catch (err) {
    await bucket.remove([path]);
    throw err;
  }
}

export function checkinBooking(id, fields) {
  const nik = normalisasiNIK(fields.nik);
  return cloudMutation(getCloudClient().rpc("sikika_checkin_booking", {
    p_booking: id, p_nik: nik, p_kota: fields.asal_kota, p_darurat: fields.kontak_darurat
  }));
}
