/**
 * VIEW MENU 1: DASBOR UTAMA [US-02, US-06, & FILTER US-07] — KOST IKA
 * Implementasi Sistem Desain Stitch "Precision Metric" untuk KPI, Peringatan, dan Grid 12 Kamar.
 */

import { state } from "../core/state.js";
import { formatRupiah, formatTanggal, evaluasiJatuhTempo, escapeHtml } from "../core/utils.js";

export function renderSidebarBadges() {
  const badgeKamar = document.getElementById("nav-badge-kamar");
  const badgePenghuni = document.getElementById("nav-badge-penghuni");
  const badgeJatuhTempo = document.getElementById("nav-badge-jatuh-tempo");

  if (badgeKamar) badgeKamar.textContent = String(state.kamarList.length);

  const activePenghuniCount = state.penghuniList.filter(
    (p) => p.status_penghuni === "Aktif"
  ).length;
  if (badgePenghuni) badgePenghuni.textContent = String(activePenghuniCount);

  const dueRooms = state.kamarList.filter((k) => {
    if (k.status !== "Terisi" || !k.tgl_akhir_sewa) return false;
    return evaluasiJatuhTempo(k.tgl_akhir_sewa).isJatuhTempo;
  });

  if (badgeJatuhTempo) {
    if (dueRooms.length > 0) {
      badgeJatuhTempo.textContent = `${dueRooms.length} Due`;
      badgeJatuhTempo.classList.remove("hidden");
    } else {
      badgeJatuhTempo.classList.add("hidden");
    }
  }
}

export function renderDasborView() {
  const totalKamar = state.kamarList.length || 12;
  const jumlahTerisi = state.kamarList.filter((k) => k.status === "Terisi").length;
  const jumlahKosong = state.kamarList.filter((k) => k.status === "Kosong").length;
  const persenTerisi =
    state.kamarList.length > 0 ? Math.round((jumlahTerisi / state.kamarList.length) * 100) : 0;

  document.getElementById("stat-total-kamar").textContent = String(totalKamar);
  document.getElementById("stat-kamar-terisi").textContent = String(jumlahTerisi);
  document.getElementById("stat-kamar-kosong").textContent = String(jumlahKosong);
  document.getElementById("stat-persen-terisi").textContent = `${persenTerisi}% Terisi`;

  const panelJatuhTempo = document.getElementById("panel-jatuh-tempo");
  const listJatuhTempo = document.getElementById("list-jatuh-tempo");
  const countJatuhTempo = document.getElementById("count-jatuh-tempo");

  const kamarJatuhTempo = state.kamarList
    .filter((k) => k.status === "Terisi" && k.tgl_akhir_sewa)
    .map((k) => ({ kamar: k, evaluasi: evaluasiJatuhTempo(k.tgl_akhir_sewa) }))
    .filter((item) => item.evaluasi.isJatuhTempo)
    .sort((a, b) => (a.evaluasi.sisaHari ?? 99) - (b.evaluasi.sisaHari ?? 99));

  if (kamarJatuhTempo.length > 0) {
    panelJatuhTempo.classList.remove("hidden");
    countJatuhTempo.textContent = `${kamarJatuhTempo.length} Unit Perlu Tindakan`;
    listJatuhTempo.innerHTML = kamarJatuhTempo
      .map(({ kamar, evaluasi }) => {
        const badgeStyle = evaluasi.isLewat
          ? "bg-amber-500 text-slate-950 font-bold"
          : "bg-amber-200/90 text-amber-950 border border-amber-300 font-semibold";

        return `
          <div class="rounded-lg bg-white border border-amber-200/90 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
            <div class="flex items-start gap-3">
              <div class="font-mono-data px-2.5 py-1.5 rounded-md bg-amber-100/80 border border-amber-300/80 text-amber-950 font-bold text-xs shrink-0">
                ${escapeHtml(kamar.nomor_kamar)}
              </div>
              <div class="space-y-0.5">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-xs font-bold text-slate-900">${escapeHtml(
                    kamar.penghuni_aktif_nama || "-"
                  )}</span>
                  <span class="font-mono-data px-2 py-0.5 rounded text-[10px] ${badgeStyle}">
                    ${escapeHtml(evaluasi.label)}
                  </span>
                </div>
                <div class="font-mono-data text-[11px] text-slate-500">
                  Tenggat Akhir: ${formatTanggal(kamar.tgl_akhir_sewa)}
                </div>
              </div>
            </div>
            <div class="flex items-center gap-2 self-end sm:self-center shrink-0">
              <button type="button" data-action="quick-perpanjang" data-kamar-id="${escapeHtml(
                kamar.id
              )}" class="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 transition-colors">
                Perpanjang
              </button>
              <button type="button" data-action="quick-checkout" data-kamar-id="${escapeHtml(
                kamar.id
              )}" class="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-[11px] font-semibold hover:bg-rose-100 transition-colors">
                Check-Out
              </button>
            </div>
          </div>
        `;
      })
      .join("");
  } else {
    panelJatuhTempo.classList.add("hidden");
    listJatuhTempo.innerHTML = "";
  }

  const emptyState = document.getElementById("dasbor-empty-kamar");
  const gridEl = document.getElementById("dasbor-kamar-grid");

  if (state.kamarList.length === 0) {
    emptyState.classList.remove("hidden");
    gridEl.innerHTML = "";
    return;
  }
  emptyState.classList.add("hidden");

  const searchVal = (document.getElementById("dasbor-search-input")?.value || "")
    .trim()
    .toLowerCase();
  const statusFilter = document.getElementById("dasbor-filter-status")?.value || "Semua";

  const filteredKamar = state.kamarList.filter((k) => {
    const ev = k.status === "Terisi" ? evaluasiJatuhTempo(k.tgl_akhir_sewa) : null;
    if (statusFilter === "Kosong" && k.status !== "Kosong") return false;
    if (statusFilter === "Terisi" && k.status !== "Terisi") return false;
    if (statusFilter === "Segera Jatuh Tempo" && (!ev || !ev.isJatuhTempo)) return false;

    if (searchVal) {
      const matchNo = String(k.nomor_kamar || "").toLowerCase().includes(searchVal);
      const matchPenghuni = String(k.penghuni_aktif_nama || "").toLowerCase().includes(searchVal);
      const matchTipe = String(k.tipe || "").toLowerCase().includes(searchVal);
      return matchNo || matchPenghuni || matchTipe;
    }
    return true;
  });

  if (filteredKamar.length === 0) {
    gridEl.innerHTML = `
      <div class="col-span-full surface-card p-10 text-center text-xs text-slate-500">
        Tidak ada unit kamar yang sesuai dengan kata kunci pencarian atau filter status yang dipilih.
      </div>
    `;
    return;
  }

  gridEl.innerHTML = filteredKamar
    .map((kamar) => {
      const isTerisi = kamar.status === "Terisi";
      const ev = isTerisi ? evaluasiJatuhTempo(kamar.tgl_akhir_sewa) : null;
      const isDue = isTerisi && ev && ev.isJatuhTempo;

      const topBarColor = !isTerisi
        ? "bg-emerald-500"
        : isDue
        ? "bg-amber-500"
        : "bg-rose-500";

      const cardSurfaceClass = isDue
        ? "bg-white border border-amber-300 ring-1 ring-amber-200/60"
        : "surface-card";

      const statusBadgeHtml = !isTerisi
        ? `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
             <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Kosong
           </span>`
        : `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
             <span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>Terisi
           </span>`;

      const wellBoxClass = !isTerisi
        ? "bg-emerald-50/40 border border-emerald-100/90"
        : isDue
        ? "bg-amber-50/70 border border-amber-200/80"
        : "bg-slate-50/90 border border-slate-200/70";

      return `
        <article class="room-card rounded-xl overflow-hidden flex flex-col justify-between ${cardSurfaceClass}">
          <div class="h-1 w-full ${topBarColor}"></div>
          <div class="p-4 flex-1 flex flex-col justify-between">
            <div>
              <div class="flex items-start justify-between gap-2">
                <div>
                  <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">LT. ${escapeHtml(
                    kamar.lantai
                  )} &bull; ${escapeHtml(kamar.tipe)}</span>
                  <h4 class="font-display text-base font-bold text-slate-900 mt-0.5">${escapeHtml(
                    kamar.nomor_kamar
                  )}</h4>
                </div>
                ${statusBadgeHtml}
              </div>

              <div class="mt-3 pt-3 border-t border-slate-100 flex items-baseline justify-between">
                <span class="text-[11px] text-slate-500 font-medium">Tarif Sewa</span>
                <span class="font-mono-data text-xs font-bold text-slate-900">${formatRupiah(
                  kamar.harga_sewa
                )} <span class="font-sans font-normal text-slate-400">/bln</span></span>
              </div>

              <div class="mt-3 rounded-lg p-3 ${wellBoxClass} text-xs space-y-1.5">
                ${
                  isTerisi
                    ? `<div class="flex items-center justify-between gap-2">
                         <span class="text-[11px] text-slate-500">Penghuni</span>
                         <span class="font-semibold text-slate-900 text-right truncate max-w-[140px]">${escapeHtml(
                           kamar.penghuni_aktif_nama || "-"
                         )}</span>
                       </div>
                       <div class="flex items-center justify-between gap-2">
                         <span class="text-[11px] text-slate-500">Akhir Sewa</span>
                         <span class="font-mono-data text-[11px] font-medium ${
                           isDue ? "text-amber-900 font-bold" : "text-slate-700"
                         }">${formatTanggal(kamar.tgl_akhir_sewa)}</span>
                       </div>
                       ${
                         isDue
                           ? `<div class="pt-1.5 border-t border-amber-200/80 flex items-center justify-between text-[11px] font-bold text-amber-900">
                                <span>Jatuh Tempo</span>
                                <span class="font-mono-data px-1.5 py-0.5 rounded bg-amber-300/80 text-amber-950 text-[10px]">${escapeHtml(
                                  ev.label
                                )}</span>
                              </div>`
                           : ""
                       }`
                    : `<div class="flex items-center justify-between">
                         <span class="text-[11px] font-semibold text-emerald-800">Status Unit</span>
                         <span class="text-[11px] font-semibold text-emerald-700">Siap Disewakan</span>
                       </div>
                       <div class="text-[11px] text-slate-500 truncate" title="${escapeHtml(
                         kamar.fasilitas
                       )}">${escapeHtml(kamar.fasilitas)}</div>`
                }
              </div>
            </div>
          </div>

          <div class="px-4 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center gap-2">
            ${
              !isTerisi
                ? `<button type="button" data-action="quick-checkin" data-kamar-id="${escapeHtml(
                    kamar.id
                  )}" class="flex-1 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 transition-colors">Check-In Sewa</button>
                   <button type="button" data-action="jump-edit-kamar" data-kamar-id="${escapeHtml(
                     kamar.id
                   )}" class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 transition-colors">Edit</button>`
                : `<button type="button" data-action="quick-perpanjang" data-kamar-id="${escapeHtml(
                    kamar.id
                  )}" class="flex-1 rounded-lg ${
                    isDue
                      ? "bg-slate-900 text-white hover:bg-slate-800"
                      : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                  } px-2.5 py-1.5 text-[11px] font-semibold transition-colors">Perpanjang</button>
                   <button type="button" data-action="quick-checkout" data-kamar-id="${escapeHtml(
                     kamar.id
                   )}" class="flex-1 rounded-lg border border-rose-200 bg-rose-50/80 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 transition-colors">Check-Out</button>`
            }
          </div>
        </article>
      `;
    })
    .join("");
}
