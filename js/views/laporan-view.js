/**
 * VIEW MENU 5: RIWAYAT & LAPORAN BULANAN [US-09 & US-10] — KOST IKA
 * Merender rekap laporan bulanan dan tabel komposit 5 kolom (Stitch Precision Metric).
 */

import { state } from "../core/state.js?v=8";
import { formatRupiah, formatTanggal, escapeHtml, NAMA_BULAN } from "../core/utils.js?v=8";

export function initFilterPeriodeLaporan() {
  const selectBulan = document.getElementById("laporan-filter-bulan");
  const selectTahun = document.getElementById("laporan-filter-tahun");
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  if (selectBulan) {
    const options = [
      `<option value="Semua">Semua Bulan</option>`,
      ...NAMA_BULAN.map((nama, idx) => `<option value="${idx + 1}">${nama}</option>`)
    ];
    selectBulan.innerHTML = options.join("");
    selectBulan.value = String(currentMonth);
  }

  if (selectTahun) {
    const years = [currentYear - 1, currentYear, currentYear + 1];
    selectTahun.innerHTML = years.map((y) => `<option value="${y}">${y}</option>`).join("");
    selectTahun.value = String(currentYear);
  }
}

export function getFilteredLaporanBulanan() {
  const bulanVal = document.getElementById("laporan-filter-bulan")?.value || "Semua";
  const tahunVal =
    Number(document.getElementById("laporan-filter-tahun")?.value) || new Date().getFullYear();

  const filtered = state.transaksiList.filter((t) => {
    const refDate = t.tgl_mulai || (t.created_at ? String(t.created_at).slice(0, 10) : "");
    const parts = String(refDate).split("-");
    if (parts.length < 2) return false;
    const y = Number(parts[0]);
    const m = Number(parts[1]);

    if (y !== tahunVal) return false;
    if (bulanVal !== "Semua" && m !== Number(bulanVal)) return false;
    return true;
  });

  const labelPeriode =
    bulanVal === "Semua"
      ? `Tahun ${tahunVal} (Semua Bulan)`
      : `${NAMA_BULAN[Number(bulanVal) - 1]} ${tahunVal}`;

  return { filtered, labelPeriode };
}

export function renderLaporanView() {
  const { filtered, labelPeriode } = getFilteredLaporanBulanan();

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
  ).textContent = `Daftar Transaksi Sewa — Periode ${labelPeriode}`;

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
                <div class="font-mono-data text-[11px] text-slate-400 mt-0.5">Input: ${formatTanggal(
                  t.tgl_mulai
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
  const filterStatusSewa = document.getElementById("riwayat-filter-status")?.value || "Semua";

  const riwayatList = state.transaksiList.filter((t) => {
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
          Belum ada log riwayat penyewaan kamar untuk filter yang dipilih.
        </td>
      </tr>
    `;
    return;
  }

  tbodyRiwayat.innerHTML = riwayatList
    .map((t) => {
      const isLunas = t.status_bayar === "Lunas";
      const isBerjalan = t.status_sewa === "Berjalan";
      return `
        <tr class="hover:bg-slate-50/80 transition-colors">
          <td>
            <div class="font-display font-bold text-slate-900 text-xs">${escapeHtml(
              t.nomor_kamar
            )}</div>
            <div class="font-mono-data text-[11px] text-slate-400 mt-0.5">ID: ${escapeHtml(
              t.kamar_id || "-"
            )}</div>
          </td>
          <td><span class="mobile-cell-label" aria-hidden="true">Penghuni</span>
            <div class="font-semibold text-slate-900 text-xs">${escapeHtml(t.nama_penghuni)}</div>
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
            <div class="tenant-actions">
              <span class="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                isBerjalan
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 border border-slate-200"
              }">${escapeHtml(t.status_sewa)}</span>
              ${!isLunas ? `<button type="button" data-action="set-lunas" data-trx-id="${escapeHtml(t.id)}" class="secondary-button">Tandai lunas</button>` : ""}
              <button type="button" data-action="cetak-kwitansi" data-trx-id="${escapeHtml(
                t.id
              )}" class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition-colors">
                Cetak Kwitansi
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}
