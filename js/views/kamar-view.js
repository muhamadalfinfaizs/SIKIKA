/**
 * VIEW MENU 2: DATA MASTER 12 KAMAR [US-03] — KOST IKA
 * Merender tabel komposit 5 kolom (Stitch Precision Metric) agar kolom tidak saling bertempelan.
 */

import { state } from "../core/state.js";
import { formatRupiah, formatTanggal, escapeHtml } from "../core/utils.js";

export function renderKamarView() {
  const countEl = document.getElementById("kamar-table-count");
  const tbody = document.getElementById("tbody-kamar");
  const btnGen = document.getElementById("btn-generate-12-kamar");

  if (countEl) {
    countEl.textContent = `${state.kamarList.length} / 12 Kamar Terdaftar`;
  }

  if (btnGen) {
    if (state.kamarList.length < 12) {
      btnGen.className =
        "rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors";
      btnGen.textContent =
        state.kamarList.length === 0
          ? "Generate 12 Kamar Awal"
          : `Lengkapi 12 Kamar Awal (Kurang ${12 - state.kamarList.length})`;
    } else {
      btnGen.className =
        "rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors";
      btnGen.textContent = "Generate 12 Kamar Awal";
    }
  }

  if (!tbody) return;

  if (state.kamarList.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="py-10 px-6 text-center text-xs text-slate-500">
          Koleksi kamar masih kosong. Klik tombol <strong>"Generate 12 Kamar Awal"</strong> di atas untuk membuat Kamar 01 s.d. Kamar 12.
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
        : `<div class="text-[11px] text-slate-400 mt-1">Unit siap disewakan</div>`;

      return `
        <tr class="hover:bg-slate-50/80 transition-colors">
          <td>
            <div class="font-display font-bold text-slate-900 text-xs">${escapeHtml(
              kamar.nomor_kamar
            )}</div>
            <div class="font-mono-data text-[11px] text-slate-400 mt-0.5">ID: ${escapeHtml(
              kamar.id
            )}</div>
          </td>
          <td>
            <div class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-100 border border-slate-200/80 text-slate-700 font-semibold text-[11px]">
              <span>Lantai ${escapeHtml(kamar.lantai)}</span>
              <span class="text-slate-300">&bull;</span>
              <span>${escapeHtml(kamar.tipe)}</span>
            </div>
            <div class="text-[11px] text-slate-500 mt-1.5 leading-relaxed max-w-md">${escapeHtml(
              kamar.fasilitas
            )}</div>
          </td>
          <td class="text-right">
            <div class="font-mono-data font-bold text-slate-900 text-xs">${formatRupiah(
              kamar.harga_sewa
            )}</div>
            <div class="text-[11px] text-slate-400 mt-0.5">per bulan</div>
          </td>
          <td>
            <div>${badgeStatus}</div>
            ${hunianInfo}
          </td>
          <td class="text-right whitespace-nowrap">
            <button type="button" data-action="edit-kamar" data-kamar-id="${escapeHtml(
              kamar.id
            )}" class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors">
              Edit Kamar
            </button>
          </td>
        </tr>
      `;
    })
    .join("");
}

export function populateFormKamar(kamarId) {
  const kamar = state.kamarList.find((k) => k.id === kamarId);
  if (!kamar) return;

  document.getElementById("kamar-edit-id").value = kamar.id;
  document.getElementById("kamar-nomor").value = kamar.nomor_kamar || "";
  document.getElementById("kamar-lantai").value = String(kamar.lantai || 1);
  document.getElementById("kamar-tipe").value = kamar.tipe || "Standar";
  document.getElementById("kamar-harga").value = String(kamar.harga_sewa || 0);
  document.getElementById("kamar-fasilitas").value = kamar.fasilitas || "";

  document.getElementById(
    "form-kamar-title"
  ).textContent = `Edit Spesifikasi ${kamar.nomor_kamar} (${kamar.id})`;
  document.getElementById("btn-submit-kamar").textContent = "Perbarui Kamar";

  document.getElementById("card-form-kamar")?.scrollIntoView({ behavior: "smooth", block: "start" });
  document.getElementById("kamar-nomor")?.focus();
}

export function resetFormKamar() {
  document.getElementById("form-kamar")?.reset();
  document.getElementById("kamar-edit-id").value = "";
  document.getElementById("form-kamar-title").textContent = "Form Data Master Kamar";
  document.getElementById("btn-submit-kamar").textContent = "Simpan Kamar";
}
