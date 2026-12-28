/**
 * LAYANAN TRANSAKSI SEWA [US-05], CHECK-OUT [US-08], & PROFIL KOS [US-11] — KOST IKA
 */

import { hitungDurasiBulan } from "../core/utils.js?v=19";
import { cloudMutation, getCloudClient } from "./database-client.js?v=20";
import { validasiIdentitasPenghuni } from "./penghuni-service.js?v=26";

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

export async function checkinPenghuniBaru(payload, daftarPenghuni) {
  const sewa = siapkanSewa(payload);
  const fields = validasiIdentitasPenghuni(payload, daftarPenghuni);
  const cloud = getCloudClient();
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
  return cloudMutation(cloud.rpc("kost_ika_catat_sewa", {
    ...sewa,
    p_mode: mode,
    p_penghuni_id: penghuniId
  }));
}

export async function updateStatusPembayaran(transaksiId, statusBayarBaru) {
  const validStatus = statusBayarBaru === "Lunas" ? "Lunas" : "Belum Lunas";
  const cloud = getCloudClient();

  await cloudMutation(cloud.from("transaksi_sewa").update({ status_bayar: validStatus })
    .eq("id", transaksiId).select("id").single());
}

export async function prosesCheckoutKamar(kamarId, { kamarList }) {
  const kamar = kamarList.find((k) => k.id === kamarId);
  if (!kamar) throw new Error("Data kamar tidak ditemukan.");
  if (kamar.status !== "Terisi") throw new Error("Kamar ini sudah dalam status Kosong.");

  const cloud = getCloudClient();

  await cloudMutation(cloud.rpc("kost_ika_checkout", {
    p_kamar_id: kamarId,
    p_penghuni_id: kamar.penghuni_aktif_id,
    p_tgl_akhir: kamar.tgl_akhir_sewa
  }));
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
  await cloudMutation(cloud.from("profil_kos").upsert({ id: "pengaturan_utama", ...docData }));
}
