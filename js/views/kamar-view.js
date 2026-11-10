/**
 * VIEW MENU 2: DATA MASTER 12 KAMAR [US-03] — KOST IKA
 * Merender tabel master kamar, pengisian form edit, dan reset form.
 */

import { state } from "../core/state.js";
import { formatRupiah, escapeHtml } from "../core/utils.js";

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
        "rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700";
      btnGen.textContent =
        state.kamarList.length === 0
          ? "Generate 12 Kamar Awal"
          : `Lengkapi 12 Kamar Awal (Kurang ${12 - state.kamarList.length})`;
    } else {
      btnGen.className =
        "rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50";
      btnGen.textContent = "Generate 12 Kamar Awal";
    }
  }

  if (!tbody) return;

  if (state.kamarList.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" class="py-8 px-4 text-center text-xs text-slate-500">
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
        ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200">Terisi</span>`
        : `<span class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">Kosong</span>`;

      return `
        <tr class="hover:bg-slate-50/80">
          <td class="py-3 px-4 font-mono text-[11px] text-slate-500">${escapeHtml(kamar.id)}</td>
          <td class="py-3 px-4 font-semibold text-slate-900">${escapeHtml(kamar.nomor_kamar)}</td>
          <td class="py-3 px-4 tabular-nums">Lantai ${escapeHtml(kamar.lantai)}</td>
          <td class="py-3 px-4">${escapeHtml(kamar.tipe)}</td>
          <td class="py-3 px-4 max-w-xs truncate" title="${escapeHtml(kamar.fasilitas)}">${escapeHtml(
        kamar.fasilitas
      )}</td>
          <td class="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums">${formatRupiah(
            kamar.harga_sewa
          )}</td>
          <td class="py-3 px-4">${badgeStatus}</td>
          <td class="py-3 px-4 text-slate-600">${escapeHtml(kamar.penghuni_aktif_nama || "-")}</td>
          <td class="py-3 px-4 text-right">
            <button type="button" data-action="edit-kamar" data-kamar-id="${escapeHtml(
              kamar.id
            )}" class="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100">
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

  document.getElementById("form-kamar-title").textContent = `Edit Detail ${kamar.nomor_kamar} (${kamar.id})`;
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

