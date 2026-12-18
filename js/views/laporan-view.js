/**
 * RIWAYAT & LAPORAN SEWA [US-09 & US-10] — KOST IKA
 */

import { state } from "../core/state.js?v=17";
import { formatRupiah, formatTanggal, escapeHtml, NAMA_BULAN } from "../core/utils.js?v=17";
import { renderLeasePaymentActions } from "./lease-history.js?v=17";

export function initFilterPeriodeLaporan() {
  const selectBulan = document.getElementById("laporan-filter-bulan");
  if (selectBulan) {
    selectBulan.innerHTML = [
      '<option value="Semua">Semua bulan</option>',
      ...NAMA_BULAN.map((nama, idx) => `<option value="${idx + 1}">${nama}</option>`)
    ].join("");
  }
  updateFilterTahun();
}

function parsePeriodeSewa(transaksi) {
  const date = transaksi.tgl_mulai || transaksi.created_at || "";
  const match = /^(\d{4,})-(0?[1-9]|1[0-2])(?:-|$)/.exec(date);
  return match ? { tahun: Number(match[1]), bulan: Number(match[2]) } : null;
}

function updateFilterTahun() {
  const selectTahun = document.getElementById("laporan-filter-tahun");
  if (!selectTahun) return;

  const years = new Set([new Date().getFullYear()]);
  for (const transaksi of state.transaksiList) {
    const periode = parsePeriodeSewa(transaksi);
    if (periode) years.add(periode.tahun);
  }
  const options = [
    '<option value="Semua">Semua tahun</option>',
    ...[...years].sort((a, b) => b - a).map((year) => `<option value="${year}">${year}</option>`)
  ].join("");
  if (selectTahun.innerHTML === options) return;
  const previous = selectTahun.value;
  selectTahun.innerHTML = options;
  if (years.has(Number(previous))) selectTahun.value = previous;
}

export function getFilteredLaporanSewa() {
  const bulanVal = document.getElementById("laporan-filter-bulan")?.value || "Semua";
  const tahunVal = document.getElementById("laporan-filter-tahun")?.value || "Semua";

  const filtered = state.transaksiList.filter((t) => {
    if (bulanVal === "Semua" && tahunVal === "Semua") return true;
    const periode = parsePeriodeSewa(t);
    return Boolean(periode)
      && (tahunVal === "Semua" || periode.tahun === Number(tahunVal))
      && (bulanVal === "Semua" || periode.bulan === Number(bulanVal));
  });

  const bulan = NAMA_BULAN[Number(bulanVal) - 1];
  const tahun = tahunVal === "Semua" ? "" : tahunVal;
  const labelPeriode = bulan ? `${bulan} ${tahun || "(semua tahun)"}` : tahun ? `Tahun ${tahun}` : "Semua periode";

  return { filtered, labelPeriode };
}

export function renderLaporanView() {
  updateFilterTahun();
  const { filtered, labelPeriode } = getFilteredLaporanSewa();

  const totalLunas = filtered
    .filter((t) => t.status_bayar === "Lunas")
    .reduce((acc, cur) => acc + (Number(cur.nominal_bayar) || 0), 0);

  const totalBelumLunas = filtered
    .filter((t) => t.status_bayar !== "Lunas")
    .reduce((acc, cur) => acc + (Number(cur.nominal_bayar) || 0), 0);

  const totalKamar = state.kamarList.length;
  const terisiCount = state.kamarList.filter((k) => k.status === "Terisi").length;
  const persenOkupansi = totalKamar ? Math.round(terisiCount / totalKamar * 100) : 0;

  document.getElementById("lap-total-lunas").textContent = formatRupiah(totalLunas);
  document.getElementById("lap-total-belum-lunas").textContent = formatRupiah(totalBelumLunas);
  document.getElementById(
    "lap-okupansi"
  ).textContent = totalKamar ? `${persenOkupansi}% (${terisiCount}/${totalKamar} kamar)` : "—";
  document.getElementById("lap-jumlah-trx").textContent = `${filtered.length} Transaksi`;
  document.getElementById(
    "lap-periode-label"
  ).textContent = `Daftar transaksi sewa · ${labelPeriode}`;
  document.getElementById("riwayat-periode-label").textContent = labelPeriode;

  const tbodyBulanan = document.getElementById("tbody-laporan-bulanan");
  if (tbodyBulanan) {
    if (filtered.length === 0) {
      tbodyBulanan.innerHTML = `
        <tr>
          <td colspan="5" class="py-10 px-6 text-center text-xs text-slate-500">
            Tidak ada transaksi sewa tercatat pada periode <strong>${escapeHtml(
              labelPeriode
            )}</strong>.
          </td>
        </tr>
      `;
    } else {
      tbodyBulanan.innerHTML = filtered
        .map((t) => {
          const isLunas = t.status_bayar === "Lunas";
          return `
            <tr class="hover:bg-slate-50/80 transition-colors">
              <td>
                <div class="font-display font-bold text-slate-900 text-xs">${escapeHtml(
                  t.nomor_kamar
                )}</div>
              </td>
              <td><span class="mobile-cell-label" aria-hidden="true">Penghuni</span>
                <div class="font-semibold text-slate-900 text-xs">${escapeHtml(
                  t.nama_penghuni
                )}</div>
              </td>
              <td><span class="mobile-cell-label" aria-hidden="true">Masa sewa</span>
                <div class="font-mono-data text-xs font-medium text-slate-800">${formatTanggal(
                  t.tgl_mulai
                )} &ndash; ${formatTanggal(t.tgl_akhir)}</div>
                <div class="font-mono-data text-[11px] text-slate-500 mt-0.5">Durasi: ${escapeHtml(
                  t.durasi_bulan
                )} Bulan</div>
              </td>
              <td class="text-right"><span class="mobile-cell-label" aria-hidden="true">Pembayaran</span>
                <div class="font-mono-data font-bold text-slate-900 text-xs">${formatRupiah(
                  t.nominal_bayar
                )}</div>
                <div class="mt-1">
                  <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    isLunas
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-amber-50 text-amber-800 border border-amber-300"
                  }">
                    <span class="w-1.5 h-1.5 rounded-full ${
                      isLunas ? "bg-emerald-500" : "bg-amber-500"
                    }"></span>${escapeHtml(t.status_bayar)}
                  </span>
                </div>
              </td>
              <td class="text-right whitespace-nowrap">
                <button type="button" data-action="cetak-kwitansi" data-trx-id="${escapeHtml(
                  t.id
                )}" class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition-colors">
                  Cetak Kwitansi
                </button>
              </td>
            </tr>
          `;
        })
        .join("");
    }
  }

  const selectFilterKamar = document.getElementById("riwayat-filter-kamar");
  if (selectFilterKamar) {
    const currentKamarFilter = selectFilterKamar.value || "Semua";
    selectFilterKamar.innerHTML = [
      `<option value="Semua">Semua kamar</option>`,
      ...state.kamarList.map(
        (k) => `<option value="${escapeHtml(k.id)}">${escapeHtml(k.nomor_kamar)}</option>`
      )
    ].join("");
    if (
      currentKamarFilter === "Semua" ||
      state.kamarList.some((k) => k.id === currentKamarFilter)
    ) {
      selectFilterKamar.value = currentKamarFilter;
    }
  }

  const filterKamarId = selectFilterKamar?.value || "Semua";
  const filterStatusSewa = document.getElementById("riwayat-filter-status")?.value || "Selesai";

  const riwayatList = filtered.filter((t) => {
    if (filterKamarId !== "Semua" && t.kamar_id !== filterKamarId) return false;
    if (filterStatusSewa !== "Semua" && t.status_sewa !== filterStatusSewa) return false;
    return true;
  });

  const tbodyRiwayat = document.getElementById("tbody-riwayat-sewa");
  if (!tbodyRiwayat) return;

  if (riwayatList.length === 0) {
    tbodyRiwayat.innerHTML = `
      <tr>
        <td colspan="5" class="py-10 px-6 text-center text-xs text-slate-500">
          ${filterStatusSewa === "Selesai" ? "Belum ada periode sewa selesai untuk pilihan ini." : "Belum ada periode sewa untuk pilihan ini."}
        </td>
      </tr>
    `;
    return;
  }

  tbodyRiwayat.innerHTML = riwayatList
    .map((t) => {
      const isLunas = t.status_bayar === "Lunas";
      return `
        <tr class="hover:bg-slate-50/80 transition-colors">
          <td>
            <div class="font-display font-bold text-slate-900 text-xs">${escapeHtml(
              t.nomor_kamar
            )}</div>
          </td>
          <td><span class="mobile-cell-label" aria-hidden="true">Penghuni</span>
            <div class="font-semibold text-slate-900 text-xs">${escapeHtml(t.nama_penghuni)}</div>
          </td>
          <td><span class="mobile-cell-label" aria-hidden="true">Masa sewa</span>
            <div class="font-mono-data text-xs font-medium text-slate-800">${formatTanggal(
              t.tgl_mulai
            )} &ndash; ${formatTanggal(t.tgl_akhir)}</div>
            <div class="font-mono-data text-[11px] text-slate-500 mt-0.5">${escapeHtml(
              t.durasi_bulan
            )} bulan</div>
          </td>
          <td class="text-right"><span class="mobile-cell-label" aria-hidden="true">Pembayaran</span>
            <div class="font-mono-data font-bold text-slate-900 text-xs">${formatRupiah(
              t.nominal_bayar
            )}</div>
            <span class="tenant-payment ${isLunas ? "is-paid" : ""}">${escapeHtml(t.status_bayar)}</span>
          </td>
          <td class="text-right whitespace-nowrap">
            <div class="tenant-actions">${renderLeasePaymentActions(t)}</div>
          </td>
        </tr>
      `;
    })
    .join("");
}
