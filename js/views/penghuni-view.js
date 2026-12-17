/**
 * VIEW MENU 3: DATA PENGHUNI & FILTER/PENCARIAN [US-04 & US-07] — KOST IKA
 * Merender tabel komposit 5 kolom (Stitch Precision Metric) untuk direktori identitas penghuni.
 */

import { state } from "../core/state.js?v=5";
import { formatRupiah, formatTanggal, evaluasiJatuhTempo, escapeHtml } from "../core/utils.js?v=5";

function getInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "PK";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function renderPenghuniView() {
  const tbody = document.getElementById("tbody-penghuni");
  const countEl = document.getElementById("penghuni-table-count");
  const bannerKosong = document.getElementById("penghuni-kamar-kosong-banner");
  const listKosongEl = document.getElementById("penghuni-kamar-kosong-list");
  if (!tbody) return;

  const searchVal = (document.getElementById("penghuni-search-input")?.value || "")
    .trim()
    .toLowerCase();
  const statusFilter = document.getElementById("penghuni-filter-status")?.value || "Semua";

  const kamarMap = new Map(state.kamarList.map((k) => [k.id, k]));

  if (statusFilter === "Kosong" && bannerKosong && listKosongEl) {
    const emptyRooms = state.kamarList.filter((k) => k.status === "Kosong" && Number(k.harga_sewa) > 0);
    bannerKosong.classList.remove("hidden");
    listKosongEl.innerHTML =
      emptyRooms.length > 0
        ? emptyRooms
            .map(
              (r) =>
                `<span class="font-mono-data px-2.5 py-1 rounded-md bg-white border border-emerald-300 text-emerald-800 font-semibold text-[11px]">${escapeHtml(
                  r.nomor_kamar
                )} &bull; ${formatRupiah(r.harga_sewa)}</span>`
            )
            .join("")
        : `<span class="text-emerald-700">Belum ada kamar yang siap disewakan.</span>`;
  } else if (bannerKosong) {
    bannerKosong.classList.add("hidden");
  }

  const filteredPenghuni = state.penghuniList.filter((p) => {
    const kamarDitempati = p.kamar_id ? kamarMap.get(p.kamar_id) : null;
    const isAktifKamar = p.status_penghuni === "Aktif" && kamarDitempati;
    const ev = isAktifKamar ? evaluasiJatuhTempo(kamarDitempati.tgl_akhir_sewa) : null;

    if (statusFilter === "Terisi" && !isAktifKamar) return false;
    if (statusFilter === "Segera Jatuh Tempo" && (!isAktifKamar || !ev || !ev.isJatuhTempo)) {
      return false;
    }
    if (statusFilter === "Kosong" && isAktifKamar) return false;

    if (searchVal) {
      const matchNama = String(p.nama_lengkap || "").toLowerCase().includes(searchVal);
      const matchNik = String(p.nik || "").toLowerCase().includes(searchVal);
      const matchWa = String(p.no_whatsapp || "").toLowerCase().includes(searchVal);
      const matchKota = String(p.asal_kota || "").toLowerCase().includes(searchVal);
      const matchNomorKamar = String(kamarDitempati?.nomor_kamar || "")
        .toLowerCase()
        .includes(searchVal);
      return matchNama || matchNik || matchWa || matchKota || matchNomorKamar;
    }

    return true;
  });

  if (countEl) {
    countEl.textContent = `${filteredPenghuni.length} Penghuni Ditampilkan`;
  }

  if (filteredPenghuni.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="py-10 px-6 text-center text-xs text-slate-500">
          Tidak ada data penghuni yang cocok dengan filter atau pencarian saat ini.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filteredPenghuni
    .map((p) => {
      const kamar = p.kamar_id ? kamarMap.get(p.kamar_id) : null;
      const isAktif = p.status_penghuni === "Aktif" && kamar;
      const ev = isAktif ? evaluasiJatuhTempo(kamar.tgl_akhir_sewa) : null;
      const initials = getInitials(p.nama_lengkap);

      const statusBadge = isAktif
        ? `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
             <span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>Aktif Menghuni
           </span>`
        : `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
             <span class="w-1.5 h-1.5 rounded-full bg-slate-400"></span>Nonaktif / Checkout
           </span>`;

      const dueTag =
        isAktif && ev && ev.isJatuhTempo
          ? `<div class="mt-1.5">
               <span class="font-mono-data inline-block px-2 py-0.5 rounded bg-amber-200/90 border border-amber-300 text-amber-950 text-[10px] font-bold">
                 Jatuh Tempo: ${escapeHtml(ev.label)}
               </span>
             </div>`
          : "";

      return `
        <tr class="hover:bg-slate-50/80 transition-colors">
          <td>
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200/90 text-slate-700 font-display font-bold text-[11px] flex items-center justify-center shrink-0">
                ${escapeHtml(initials)}
              </div>
              <div>
                <div class="font-display font-bold text-slate-900 text-xs">${escapeHtml(
                  p.nama_lengkap
                )}</div>
                <div class="font-mono-data text-[11px] text-slate-500 mt-0.5">NIK: ${escapeHtml(
                  p.nik
                )}</div>
              </div>
            </div>
          </td>
          <td><span class="mobile-cell-label" aria-hidden="true">Kontak</span>
            <div class="font-mono-data font-semibold text-slate-800 text-xs">WA: ${escapeHtml(
              p.no_whatsapp
            )}</div>
            <div class="text-[11px] text-slate-500 mt-0.5">
              Asal: <span class="font-medium text-slate-700">${escapeHtml(
                p.asal_kota
              )}</span> &bull; Darurat: <span class="text-slate-600">${escapeHtml(
        p.kontak_darurat
      )}</span>
            </div>
          </td>
          <td><span class="mobile-cell-label" aria-hidden="true">Kamar dan masa sewa</span>
            ${
              kamar
                ? `<div class="font-display font-bold text-slate-900 text-xs">${escapeHtml(
                    kamar.nomor_kamar
                  )} <span class="font-sans font-normal text-[11px] text-slate-500">(${escapeHtml(
                    kamar.tipe
                  )})</span></div>
                   <div class="font-mono-data text-[11px] text-slate-500 mt-0.5">Akhir Sewa: ${formatTanggal(
                     kamar.tgl_akhir_sewa
                   )}</div>`
                : `<span class="text-[11px] text-slate-400">Belum menempati unit kamar</span>`
            }
          </td>
          <td><span class="mobile-cell-label" aria-hidden="true">Status penghuni</span>
            <div>${statusBadge}</div>
            ${dueTag}
          </td>
          <td class="text-right whitespace-nowrap space-x-1.5">
            ${
              !isAktif
                ? `<button type="button" data-action="assign-kamar-penghuni" data-penghuni-id="${escapeHtml(
                    p.id
                  )}" class="rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 transition-colors">Check-In Kamar</button>`
                : ""
            }
            <button type="button" data-action="edit-penghuni" data-penghuni-id="${escapeHtml(
              p.id
            )}" class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition-colors">
              Edit
            </button>
            ${
              !isAktif
                ? `<button type="button" data-action="hapus-penghuni" data-penghuni-id="${escapeHtml(
                    p.id
                  )}" class="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 transition-colors">Hapus</button>`
                : ""
            }
          </td>
        </tr>
      `;
    })
    .join("");
}

export function populateFormPenghuni(penghuniId) {
  const p = state.penghuniList.find((item) => item.id === penghuniId);
  if (!p) return;

  document.getElementById("penghuni-edit-id").value = p.id;
  document.getElementById("penghuni-nama").value = p.nama_lengkap || "";
  document.getElementById("penghuni-nik").value = p.nik || "";
  document.getElementById("penghuni-wa").value = p.no_whatsapp || "";
  document.getElementById("penghuni-kota").value = p.asal_kota || "";
  document.getElementById("penghuni-darurat").value = p.kontak_darurat || "";
  document.getElementById("nik-counter").textContent = `${String(p.nik || "").length}/16`;

  document.getElementById("form-penghuni-title").textContent = `Edit ${p.nama_lengkap}`;
  document.getElementById("btn-submit-penghuni").textContent = "Perbarui Penghuni";
  document.getElementById("card-form-penghuni").classList.remove("hidden");
  document.getElementById("penghuni-nama")?.focus();
}

export function resetFormPenghuni() {
  document.getElementById("form-penghuni")?.reset();
  document.getElementById("penghuni-edit-id").value = "";
  document.getElementById("nik-counter").textContent = "0/16";
  document.getElementById("form-penghuni-title").textContent = "Tambah penghuni";
  document.getElementById("btn-submit-penghuni").textContent = "Simpan Data Penghuni";
}
