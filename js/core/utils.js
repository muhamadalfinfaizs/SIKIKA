/**
 * MODUL UTILITAS & VALIDASI — KOST IKA
 * Menyediakan fungsi pemformatan mata uang, tanggal, kalkulasi masa sewa,
 * validasi input, dan generator 12 kamar awal sesuai spesifikasi PRD.
 */

export function formatRupiah(value) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(num);
}

export function formatTanggal(isoDate) {
  if (!isoDate) return "-";
  const parts = String(isoDate).split("-");
  if (parts.length !== 3) return isoDate;
  const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (isNaN(dateObj.getTime())) return isoDate;

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(dateObj);
}

export function formatTanggalLengkap(isoDate) {
  if (!isoDate) return "-";
  const parts = String(isoDate).split("-");
  if (parts.length !== 3) return isoDate;
  const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (isNaN(dateObj.getTime())) return isoDate;

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(dateObj);
}

export function getTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addMonthsISO(startIso, monthsToAdd = 1) {
  const base = startIso ? new Date(`${startIso}T00:00:00`) : new Date();
  if (isNaN(base.getTime())) return getTodayISO();
  const target = new Date(base.getFullYear(), base.getMonth() + Number(monthsToAdd), base.getDate());
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, "0");
  const d = String(target.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getOffsetDateISO(daysOffset = 0) {
  const now = new Date();
  now.setDate(now.getDate() + daysOffset);
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * [US-05] Menghitung durasi bulan otomatis dari selisih tgl_mulai dan tgl_akhir
 */
export function hitungDurasiBulan(tglMulai, tglAkhir) {
  if (!tglMulai || !tglAkhir) return 0;
  const start = new Date(`${tglMulai}T00:00:00`);
  const end = new Date(`${tglAkhir}T00:00:00`);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) {
    return 0;
  }

  const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  const monthsByCalendar =
    (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());

  if (monthsByCalendar >= 1 && Math.abs(end.getDate() - start.getDate()) <= 3) {
    return monthsByCalendar;
  }
  return Math.max(1, Math.round(diffDays / 30));
}

/**
 * [US-06] Menghitung sisa hari masa sewa antara tanggal hari ini dengan tgl_akhir_sewa
 */
export function evaluasiJatuhTempo(tglAkhirSewa) {
  if (!tglAkhirSewa) {
    return { sisaHari: null, isJatuhTempo: false, isLewat: false, label: "-" };
  }

  const today = new Date(`${getTodayISO()}T00:00:00`);
  const end = new Date(`${tglAkhirSewa}T00:00:00`);
  if (isNaN(end.getTime())) {
    return { sisaHari: null, isJatuhTempo: false, isLewat: false, label: "-" };
  }

  const diffDays = Math.round((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      sisaHari: diffDays,
      isJatuhTempo: true,
      isLewat: true,
      label: `Lewat ${Math.abs(diffDays)} hari`
    };
  }
  if (diffDays === 0) {
    return { sisaHari: 0, isJatuhTempo: true, isLewat: false, label: "Jatuh tempo hari ini" };
  }
  if (diffDays <= 7) {
    return {
      sisaHari: diffDays,
      isJatuhTempo: true,
      isLewat: false,
      label: `Sisa ${diffDays} hari`
    };
  }
  return { sisaHari: diffDays, isJatuhTempo: false, isLewat: false, label: `Sisa ${diffDays} hari` };
}

export function validasiNIK(nik) {
  return /^\d{16}$/.test(String(nik || "").trim());
}

export function validasiNoWhatsapp(noWa) {
  return /^\d{10,14}$/.test(String(noWa || "").trim());
}

export function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * [US-03 & Skema 4.A] Generator 12 Kamar Awal Kost Ika (kamar_01 s/d kamar_12)
 */
export function getInitial12KamarTemplate() {
  const list = [];
  for (let i = 1; i <= 12; i++) {
    const numStr = String(i).padStart(2, "0");
    const isLantai2 = i > 6;
    const isKamarMandiDalam = i <= 4 || (i >= 7 && i <= 10);

    list.push({
      id: `kamar_${numStr}`,
      nomor_kamar: `Kamar ${numStr}`,
      lantai: isLantai2 ? 2 : 1,
      tipe: isKamarMandiDalam ? "Kamar Mandi Dalam" : "Standar",
      fasilitas: isKamarMandiDalam
        ? "Kasur Springbed, Lemari Pakaian, Meja Belajar, Kamar Mandi Dalam, WiFi"
        : "Kasur Busa, Lemari Pakaian, Kipas Angin, Kamar Mandi Luar, WiFi",
      harga_sewa: isKamarMandiDalam ? 850000 : 650000,
      status: "Kosong",
      penghuni_aktif_id: null,
      penghuni_aktif_nama: null,
      tgl_akhir_sewa: null
    });
  }
  return list;
}

export const NAMA_BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember"
];

