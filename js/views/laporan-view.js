/**
 * VIEW MENU 5: RIWAYAT & LAPORAN BULANAN [US-09 & US-10] — KOST IKA
 * Merender rekap laporan bulanan okupansi/pendapatan dan tabel riwayat penyewaan kamar.
 */

import { state } from "../core/state.js";
import { formatRupiah, formatTanggal, escapeHtml, NAMA_BULAN } from "../core/utils.js";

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

  const totalKamar = state.kamarList.length || 12;
  const terisiCount = state.kamarList.filter((k) => k.status === "Terisi").length;
  const persenOkupansi = Math.round((terisiCount / totalKamar) * 100);

  document.getElementById("lap-total-lunas").textContent = formatRupiah(totalLunas);
  document.getElementById("lap-total-belum-lunas").textContent = formatRupiah(totalBelumLunas);
  document.getElementById(
    "lap-okupansi"
  ).textContent = `${persenOkupansi}% (${terisiCount}/${totalKamar} Kamar)`;
  document.getElementById("lap-jumlah-trx").textContent = `${filtered.length} Transaksi`;
  document.getElementById(
    "lap-periode-label"
  ).textContent = `Daftar Transaksi Sewa — Periode ${labelPeriode}`;

  const tbodyBulanan = document.getElementById("tbody-laporan-bulanan");
  if (tbodyBulanan) {
    if (filtered.length === 0) {
      tbodyBulanan.innerHTML = `
        <tr>
          <td colspan="8" class="py-8 px-4 text-center text-xs text-slate-500">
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
            <tr class="hover:bg-slate-50/80">
              <td class="py-2.5 px-4 tabular-nums text-slate-500">${formatTanggal(t.tgl_mulai)}</td>
              <td class="py-2.5 px-4 font-semibold text-slate-900">${escapeHtml(t.nomor_kamar)}</td>
              <td class="py-2.5 px-4 font-medium text-slate-900">${escapeHtml(t.nama_penghuni)}</td>
              <td class="py-2.5 px-4 tabular-nums">${formatTanggal(
                t.tgl_mulai
              )} &ndash; ${formatTanggal(t.tgl_akhir)}</td>
              <td class="py-2.5 px-4 tabular-nums">${escapeHtml(t.durasi_bulan)} Bulan</td>
              <td class="py-2.5 px-4">
                <span class="px-2 py-0.5 rounded-full text-[11px] font-medium ${
                  isLunas
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-amber-50 text-amber-800 border border-amber-300"
                }">${escapeHtml(t.status_bayar)}</span>
              </td>
              <td class="py-2.5 px-4 text-right font-semibold text-slate-900 tabular-nums">${formatRupiah(
                t.nominal_bayar
              )}</td>
              <td class="py-2.5 px-4 text-right">
                <button type="button" data-action="cetak-kwitansi" data-trx-id="${escapeHtml(
                  t.id
                )}" class="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100">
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
      `<option value="Semua">Semua Kamar (01 - 12)</option>`,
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
        <td colspan="8" class="py-8 px-4 text-center text-xs text-slate-500">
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
        <tr class="hover:bg-slate-50/80">
          <td class="py-3 px-4 font-semibold text-slate-900">${escapeHtml(t.nomor_kamar)}</td>
          <td class="py-3 px-4 font-medium text-slate-900">${escapeHtml(t.nama_penghuni)}</td>
          <td class="py-3 px-4 tabular-nums">${formatTanggal(t.tgl_mulai)} &ndash; ${formatTanggal(
        t.tgl_akhir
      )}</td>
          <td class="py-3 px-4 tabular-nums">${escapeHtml(t.durasi_bulan)} Bulan</td>
          <td class="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums">${formatRupiah(
            t.nominal_bayar
          )}</td>
          <td class="py-3 px-4">
            <span class="px-2 py-0.5 rounded-full text-[11px] font-medium ${
              isLunas
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-amber-50 text-amber-800 border border-amber-300"
            }">${escapeHtml(t.status_bayar)}</span>
          </td>
          <td class="py-3 px-4">
            <span class="px-2 py-0.5 rounded-full text-[11px] font-medium ${
              isBerjalan
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 border border-slate-200"
            }">${escapeHtml(t.status_sewa)}</span>
          </td>
          <td class="py-3 px-4 text-right">
            <button type="button" data-action="cetak-kwitansi" data-trx-id="${escapeHtml(
              t.id
            )}" class="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100">
              Cetak Kwitansi
            </button>
          </td>
        </tr>
      `;
    })
    .join("");
}

