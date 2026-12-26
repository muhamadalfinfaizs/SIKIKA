/**
 * MODUL UTILITAS & VALIDASI — KOST IKA
 * Menyediakan fungsi pemformatan mata uang, tanggal, kalkulasi masa sewa,
 * dan validasi input.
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

const tanggalJakarta = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta", dateStyle: "short" });

export function hariBooking() {
  return tanggalJakarta.format(new Date());
}

export function bookingKedaluwarsa(booking, hari = hariBooking()) {
  return booking.tgl_akhir <= hari && ["Diajukan", "Menunggu pembayaran", "Periksa pembayaran", "Lunas"].includes(booking.status);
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
  const target = new Date(base.getFullYear(), base.getMonth() + Number(monthsToAdd), 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(base.getDate(), lastDay));
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, "0");
  const d = String(target.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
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

export function normalisasiNIK(nik) {
  const digits = String(nik ?? "").replace(/[\s-]+/g, "");
  if (!validasiNIK(digits)) throw new Error("NIK harus berisi tepat 16 digit angka sesuai KTP.");
  return digits;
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

