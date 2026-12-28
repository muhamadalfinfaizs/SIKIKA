/**
 * VIEW MENU 6: PROFIL KOS [US-11] & MODUL CETAK KWITANSI / LAPORAN [US-12 & US-10] — KOST IKA
 */

import { state } from "../core/state.js?v=20";
import { openModal, closeModal, showToast } from "../core/ui.js?v=20";
import {
  formatRupiah,
  formatTanggal,
  formatTanggalLengkap,
  getTodayISO,
  escapeHtml
} from "../core/utils.js?v=19";
import { getFilteredLaporanSewa } from "./laporan-view.js?v=29";

export function renderProfilIdentity() {
  const p = state.profilKos || {};
  const namaKos = p.nama_kos || "Kost Ika";
  const namaPengelola = p.nama_pengelola || "";
  const noWa = p.no_whatsapp_pengelola || "";
  const alamat = p.alamat_kos || "";

  const elSidebarPengelola = document.getElementById("sidebar-pengelola-name");
  if (elSidebarPengelola) elSidebarPengelola.textContent = namaPengelola || "Pengelola";

  document.getElementById("profil-nama-kos").textContent = namaKos;
  document.getElementById("profil-nama-pengelola").textContent = namaPengelola || "—";
  document.getElementById("profil-wa-pengelola").textContent = noWa || "—";
  document.getElementById("profil-alamat-kos").textContent = alamat || "—";

  const kopNama = document.getElementById("preview-kop-nama");
  const kopAlamat = document.getElementById("preview-kop-alamat");
  const kopKontak = document.getElementById("preview-kop-kontak");

  if (kopNama) kopNama.textContent = namaKos.toUpperCase();
  if (kopAlamat) kopAlamat.textContent = alamat || "Alamat belum diisi";
  if (kopKontak) kopKontak.textContent = namaPengelola && noWa ? `Pengelola: ${namaPengelola} • Telp/WA: ${noWa}` : "Kontak belum diisi";
}

function tanggalTransaksiISO(trx) {
  if (trx.created_at) {
    const date = new Date(trx.created_at);
    if (!Number.isNaN(date.getTime())) {
      return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta", dateStyle: "short" }).format(date);
    }
  }
  return trx.tgl_mulai || getTodayISO();
}

function buildKwitansiHtml(trx) {
  const profil = state.profilKos || {};
  const kamar = state.kamarList.find((k) => k.id === trx.kamar_id);
  const penghuni = state.penghuniList.find((p) => p.id === trx.penghuni_id);
  const tglTransaksi = tanggalTransaksiISO(trx);
  const tahunNota = tglTransaksi.slice(0, 4);
  const nomorNota = `KW/${String(trx.id || "001").toUpperCase().slice(-6)}/${tahunNota}`;
  const kontakParts = [
    profil.nama_pengelola ? `Pengelola: ${escapeHtml(profil.nama_pengelola)}` : "",
    profil.no_whatsapp_pengelola ? `WhatsApp: ${escapeHtml(profil.no_whatsapp_pengelola)}` : ""
  ].filter(Boolean);
  const kamarDetail = kamar?.lantai && kamar?.tipe
    ? ` &mdash; Lantai ${escapeHtml(kamar.lantai)} (${escapeHtml(kamar.tipe)})`
    : "";
  const catatanStatus = trx.status_bayar === "Lunas"
    ? "Simpan kuitansi ini sebagai bukti pembayaran."
    : "Status pembayaran belum lunas. Simpan sebagai catatan tagihan sementara.";

  return `
    <div class="receipt border-2 border-slate-900 p-6 sm:p-8 bg-white text-slate-900 max-w-2xl mx-auto">
      <div class="border-b-2 border-slate-900 pb-4 mb-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h1 class="text-xl font-bold tracking-tight uppercase">${escapeHtml(
            profil.nama_kos || "Kost Ika"
          )}</h1>
          <p class="text-xs text-slate-700 mt-0.5">${escapeHtml(
            profil.alamat_kos || "Alamat belum diisi"
          )}</p>
          <p class="text-xs text-slate-700 mt-0.5 tabular-nums">
            ${kontakParts.length ? kontakParts.join(" &bull; ") : "Kontak pengelola belum diisi"}
          </p>
        </div>
        <div class="sm:text-right">
          <div class="inline-block px-2.5 py-1 border border-slate-900 text-xs font-bold uppercase tracking-wider">
            Tanda Terima Sewa Kamar
          </div>
          <div class="text-xs text-slate-600 mt-1 tabular-nums">No: ${escapeHtml(nomorNota)}</div>
          <div class="text-xs text-slate-600 tabular-nums">Tanggal: ${formatTanggalLengkap(
            tglTransaksi
          )}</div>
        </div>
      </div>

      <div class="space-y-3 text-xs">
        <div class="receipt-detail grid grid-cols-3 gap-2 py-1.5 border-b border-slate-200">
          <span class="text-slate-600 font-medium">Penghuni</span>
          <span class="col-span-2 font-semibold text-slate-900">${escapeHtml(
            trx.nama_penghuni
          )} ${penghuni?.no_whatsapp ? `(${escapeHtml(penghuni.no_whatsapp)})` : ""}</span>
        </div>
        <div class="receipt-detail grid grid-cols-3 gap-2 py-1.5 border-b border-slate-200">
          <span class="text-slate-600 font-medium">Unit Kamar Disewa</span>
          <span class="col-span-2 font-semibold text-slate-900">
            ${escapeHtml(trx.nomor_kamar)}${kamarDetail}
          </span>
        </div>
        <div class="receipt-detail grid grid-cols-3 gap-2 py-1.5 border-b border-slate-200">
          <span class="text-slate-600 font-medium">Periode Masa Sewa</span>
          <span class="col-span-2 font-semibold text-slate-900 tabular-nums">
            ${formatTanggalLengkap(trx.tgl_mulai)} s.d. ${formatTanggalLengkap(
    trx.tgl_akhir
  )} (${escapeHtml(trx.durasi_bulan)} Bulan)
          </span>
        </div>
        <div class="receipt-detail grid grid-cols-3 gap-2 py-1.5 border-b border-slate-200">
          <span class="text-slate-600 font-medium">Status Pembayaran</span>
          <span class="col-span-2">
            <span class="inline-block px-2.5 py-0.5 border border-slate-900 font-bold uppercase tracking-wider text-[11px]">
              ${escapeHtml(trx.status_bayar).toUpperCase()}
            </span>
          </span>
        </div>
      </div>

      <div class="mt-6 pt-4 border-t-2 border-slate-900 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div>
          <div class="text-[11px] uppercase tracking-wider text-slate-600 font-semibold">
            Jumlah Pembayaran
          </div>
          <div class="mt-1 inline-block border-2 border-slate-900 bg-slate-50 px-4 py-2 text-lg font-bold tabular-nums">
            ${formatRupiah(trx.nominal_bayar)}
          </div>
          <p class="text-[11px] text-slate-500 mt-2">
            ${catatanStatus}
          </p>
        </div>
        <div class="text-center sm:min-w-[180px]">
          <div class="text-xs text-slate-700">${formatTanggalLengkap(tglTransaksi)}</div>
          <div class="text-xs text-slate-600 mt-0.5">Pengelola ${escapeHtml(
            profil.nama_kos || "Kost Ika"
          )},</div>
          <div class="h-14"></div>
          <div class="font-bold text-xs underline text-slate-900">
            ${escapeHtml(profil.nama_pengelola || "—")}
          </div>
        </div>
      </div>
    </div>
  `;
}

export function openKwitansiPreviewAndPrint(trxId) {
  const trx = state.transaksiList.find((t) => t.id === trxId);
  if (!trx) {
    showToast("Data transaksi tidak ditemukan.", "error");
    return;
  }

  const kwitansiHtml = buildKwitansiHtml(trx);
  const printArea = document.getElementById("print-area");
  if (printArea) {
    printArea.innerHTML = kwitansiHtml;
  }

  openModal({
    title: `Tanda Terima Sewa (Kwitansi) — ${trx.nomor_kamar}`,
    maxWidthClass: "max-w-2xl",
    bodyHtml: kwitansiHtml,
    footerHtml: `
      <button type="button" id="btn-close-kwitansi" class="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">Tutup Pratinjau</button>
      <button type="button" id="btn-trigger-print-kwitansi" class="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800">Cetak / simpan PDF</button>
    `
  });

  document.getElementById("btn-close-kwitansi")?.addEventListener("click", closeModal);
  document.getElementById("btn-trigger-print-kwitansi")?.addEventListener("click", () => {
    window.print();
  });
}

export function printLaporanSewa() {
  const { filtered, labelPeriode } = getFilteredLaporanSewa();
  const profil = state.profilKos || {};
  const totalLunas = filtered
    .filter((t) => t.status_bayar === "Lunas")
    .reduce((acc, cur) => acc + (Number(cur.nominal_bayar) || 0), 0);
  const totalBelumLunas = filtered
    .filter((t) => t.status_bayar !== "Lunas")
    .reduce((acc, cur) => acc + (Number(cur.nominal_bayar) || 0), 0);
  const terisiCount = state.kamarList.filter((k) => k.status === "Terisi").length;
  const totalKamar = state.kamarList.length;
  const persenOkupansi = totalKamar ? Math.round(terisiCount / totalKamar * 100) : 0;

  const printArea = document.getElementById("print-area");
  if (!printArea) return;

  printArea.innerHTML = `
    <div class="p-4 bg-white text-slate-900">
      <div class="border-b-2 border-slate-900 pb-4 mb-5 flex justify-between items-start">
        <div>
          <h1 class="text-lg font-bold uppercase">${escapeHtml(profil.nama_kos || "Kost Ika")}</h1>
          <p class="text-xs text-slate-700">${escapeHtml(profil.alamat_kos || "")}</p>
          <p class="text-xs text-slate-700">Pengelola: ${escapeHtml(
            profil.nama_pengelola || "—"
          )} (${escapeHtml(profil.no_whatsapp_pengelola || "-")})</p>
        </div>
        <div class="text-right">
          <h2 class="text-sm font-bold uppercase">Rekap transaksi sewa</h2>
          <p class="text-xs text-slate-600">Periode: ${escapeHtml(labelPeriode)}</p>
          <p class="text-xs text-slate-600">Dicetak: ${formatTanggalLengkap(getTodayISO())}</p>
        </div>
      </div>

      <div class="grid grid-cols-3 gap-3 mb-5 text-xs">
        <div class="border border-slate-400 p-3">
          <div class="text-slate-600">Nilai sewa lunas</div>
          <div class="text-base font-bold mt-0.5 tabular-nums">${formatRupiah(totalLunas)}</div>
        </div>
        <div class="border border-slate-400 p-3">
          <div class="text-slate-600">Total Belum Lunas</div>
          <div class="text-base font-bold mt-0.5 tabular-nums">${formatRupiah(totalBelumLunas)}</div>
        </div>
        <div class="border border-slate-400 p-3">
          <div class="text-slate-600">Okupansi Kamar Saat Ini</div>
          <div class="text-base font-bold mt-0.5 tabular-nums">${totalKamar ? `${persenOkupansi}% (${terisiCount}/${totalKamar} kamar)` : "—"}</div>
        </div>
      </div>

      <table class="w-full text-left border-collapse border border-slate-400 text-xs">
        <thead>
          <tr class="bg-slate-100 border-b border-slate-400">
            <th class="py-2 px-3 border-r border-slate-400">No</th>
            <th class="py-2 px-3 border-r border-slate-400">Kamar</th>
            <th class="py-2 px-3 border-r border-slate-400">Nama Penghuni</th>
            <th class="py-2 px-3 border-r border-slate-400">Periode Sewa</th>
            <th class="py-2 px-3 border-r border-slate-400">Durasi</th>
            <th class="py-2 px-3 border-r border-slate-400">Status</th>
            <th class="py-2 px-3 text-right">Nominal Bayar</th>
          </tr>
        </thead>
        <tbody>
          ${
            filtered.length === 0
              ? `<tr><td colspan="7" class="py-4 px-3 text-center">Tidak ada transaksi pada periode ini.</td></tr>`
              : filtered
                  .map(
                    (t, idx) => `
                  <tr class="border-b border-slate-300">
                    <td class="py-2 px-3 border-r border-slate-300 tabular-nums">${idx + 1}</td>
                    <td class="py-2 px-3 border-r border-slate-300 font-semibold">${escapeHtml(
                      t.nomor_kamar
                    )}</td>
                    <td class="py-2 px-3 border-r border-slate-300">${escapeHtml(t.nama_penghuni)}</td>
                    <td class="py-2 px-3 border-r border-slate-300 tabular-nums">${formatTanggal(
                      t.tgl_mulai
                    )} - ${formatTanggal(t.tgl_akhir)}</td>
                    <td class="py-2 px-3 border-r border-slate-300 tabular-nums">${escapeHtml(
                      t.durasi_bulan
                    )} Bln</td>
                    <td class="py-2 px-3 border-r border-slate-300">${escapeHtml(t.status_bayar)}</td>
                    <td class="py-2 px-3 text-right font-semibold tabular-nums">${formatRupiah(
                      t.nominal_bayar
                    )}</td>
                  </tr>
                `
                  )
                  .join("")
          }
        </tbody>
      </table>
    </div>
  `;

  window.print();
}

