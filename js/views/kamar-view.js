/**
 * VIEW MENU 2: DATA MASTER 12 KAMAR [US-03] — KOST IKA
 * Merender tabel komposit 5 kolom (Stitch Precision Metric) agar kolom tidak saling bertempelan.
 */

import { state } from "../core/state.js?v=20";
import { formatRupiah, formatTanggal, escapeHtml } from "../core/utils.js?v=19";

export function renderKamarView() {
  const countEl = document.getElementById("kamar-table-count");
  const tbody = document.getElementById("tbody-kamar");

  const total = state.kamarList.length;
  if (countEl) countEl.textContent = `${total} kamar terdaftar`;

  document.getElementById("btn-open-form-kamar")?.classList.toggle("hidden", total >= 12);

  if (!tbody) return;

  if (state.kamarList.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="py-10 px-6 text-center text-xs text-slate-500">
          Belum ada kamar. Pilih Tambah kamar untuk memasukkan data kamar.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = state.kamarList
    .map((kamar) => {
      const isTerisi = kamar.status === "Terisi";
      const badgeStatus = isTerisi
        ? `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
             <span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>Terisi
           </span>`
        : kamar.booking_ditahan ? '<span class="status-pill status-due">Dipesan</span>'
        : `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
             <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Kosong
           </span>`;

      const hunianInfo = isTerisi
        ? `<div class="text-[11px] text-slate-600 mt-1">
             Penghuni: <strong class="font-semibold text-slate-900">${escapeHtml(
               kamar.penghuni_aktif_nama || "-"
             )}</strong>
             ${
               kamar.tgl_akhir_sewa
                 ? `<span class="font-mono-data text-slate-400"> &bull; s.d. ${formatTanggal(
                     kamar.tgl_akhir_sewa
                   )}</span>`
                 : ""
             }
           </div>`
        : `<div class="text-[11px] text-slate-400 mt-1">${kamar.booking_ditahan ? "Lihat menu Booking" : Number(kamar.harga_sewa) > 0 ? "Siap disewakan" : "Isi tarif untuk mencatat sewa"}</div>`;

      return `
        <tr class="hover:bg-slate-50/80 transition-colors">
          <td>
            <div class="font-display font-bold text-slate-900 text-xs">${escapeHtml(
              kamar.nomor_kamar
            )}</div>
          </td>
          <td><span class="mobile-cell-label" aria-hidden="true">Spesifikasi</span>
            <div class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-100 border border-slate-200/80 text-slate-700 font-semibold text-[11px]">
              <span>${kamar.lantai && kamar.tipe ? `Lantai ${escapeHtml(kamar.lantai)} &bull; ${escapeHtml(kamar.tipe)}` : "Detail belum diisi"}</span>
            </div>
            <div class="text-[11px] text-slate-500 mt-1.5 leading-relaxed max-w-md">${escapeHtml(
              kamar.fasilitas || "Fasilitas belum diisi"
            )}</div>
            ${kamar.foto_paths?.length ? "" : '<div class="text-[11px] text-slate-500 mt-1">Tambah foto agar kamar tampil di katalog.</div>'}
          </td>
          <td class="text-right"><span class="mobile-cell-label" aria-hidden="true">Tarif sewa</span>
            <div class="font-mono-data font-bold text-slate-900 text-xs">${Number(kamar.harga_sewa) > 0 ? formatRupiah(kamar.harga_sewa) : "Tarif belum diisi"}</div>
            <div class="text-[11px] text-slate-400 mt-0.5">per bulan</div>
          </td>
          <td><span class="mobile-cell-label" aria-hidden="true">Status kamar</span>
            <div>${badgeStatus}</div>
            ${hunianInfo}
          </td>
          <td class="text-right whitespace-nowrap">
            <div class="lease-actions justify-end">
              <button type="button" data-action="edit-kamar" data-kamar-id="${escapeHtml(kamar.id)}" class="secondary-button">
                Edit kamar
              </button>
              <button type="button" data-action="hapus-kamar" data-kamar-id="${escapeHtml(kamar.id)}"
                class="secondary-button checkout-button" aria-label="Hapus ${escapeHtml(kamar.nomor_kamar)}" title="Hapus kamar">
                <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m5 4v6m4-6v6"/>
                </svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}
