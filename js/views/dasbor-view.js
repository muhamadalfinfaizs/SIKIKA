/**
 * VIEW MENU 1: DASBOR UTAMA [US-02, US-06, & FILTER US-07] — KOST IKA
 * Merender kartu metrik, panel peringatan jatuh tempo <= 7 hari, dan grid 12 kamar.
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
      badgeJatuhTempo.textContent = `${dueRooms.length} Jatuh Tempo`;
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
    countJatuhTempo.textContent = `${kamarJatuhTempo.length} Kamar Perlu Tindakan`;
    listJatuhTempo.innerHTML = kamarJatuhTempo
      .map(({ kamar, evaluasi }) => {
        const badgeStyle = evaluasi.isLewat
          ? "bg-amber-500 text-slate-950 font-bold"
          : "bg-amber-300 text-amber-950 font-semibold";

        return `
          <div class="rounded-lg bg-white border border-amber-300 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
            <div class="space-y-0.5">
              <div class="flex items-center gap-2">
                <span class="text-xs font-bold text-slate-900">${escapeHtml(kamar.nomor_kamar)}</span>
                <span class="px-2 py-0.5 rounded text-[11px] tabular-nums ${badgeStyle}">
                  ${escapeHtml(evaluasi.label)}
                </span>
              </div>
              <div class="text-xs text-slate-700">
                Penghuni: <strong class="font-semibold text-slate-900">${escapeHtml(
                  kamar.penghuni_aktif_nama || "-"
                )}</strong>
              </div>
              <div class="text-[11px] text-slate-500 tabular-nums">
                Batas Akhir Sewa: ${formatTanggal(kamar.tgl_akhir_sewa)}
              </div>
            </div>
            <div class="flex items-center gap-2 self-end sm:self-center">
              <button type="button" data-action="quick-perpanjang" data-kamar-id="${escapeHtml(
                kamar.id
              )}" class="px-2.5 py-1.5 rounded-md bg-slate-900 text-white text-[11px] font-medium hover:bg-slate-800">
                Perpanjang
              </button>
              <button type="button" data-action="quick-checkout" data-kamar-id="${escapeHtml(
                kamar.id
              )}" class="px-2.5 py-1.5 rounded-md border border-rose-300 bg-rose-50 text-rose-700 text-[11px] font-medium hover:bg-rose-100">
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
      <div class="col-span-full bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
        Tidak ada kamar yang sesuai dengan kata kunci pencarian atau filter status yang dipilih.
      </div>
    `;
    return;
  }

  gridEl.innerHTML = filteredKamar
    .map((kamar) => {
      const isTerisi = kamar.status === "Terisi";
      const ev = isTerisi ? evaluasiJatuhTempo(kamar.tgl_akhir_sewa) : null;
      const isDue = isTerisi && ev && ev.isJatuhTempo;

      const cardBorderClass = !isTerisi
        ? "room-card-kosong"
        : isDue
        ? "room-card-jatuh-tempo"
        : "room-card-terisi";

      const statusBadgeHtml = !isTerisi
        ? `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
             <span class="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>Kosong
           </span>`
        : `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-800 border border-rose-300">
             <span class="w-1.5 h-1.5 rounded-full bg-rose-600"></span>Terisi
           </span>`;

      const dueWarningBadge = isDue
        ? `<div class="mt-2 px-2.5 py-1 rounded-md bg-amber-300/90 border border-amber-500 text-amber-950 text-[11px] font-semibold flex items-center justify-between tabular-nums">
             <span>Jatuh Tempo</span><span>${escapeHtml(ev.label)}</span>
           </div>`
        : "";

      return `
        <article class="room-card bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between ${cardBorderClass}">
          <div>
            <div class="flex items-start justify-between gap-2">
              <div>
                <h4 class="text-sm font-bold text-slate-900">${escapeHtml(kamar.nomor_kamar)}</h4>
                <p class="text-[11px] text-slate-500">Lantai ${escapeHtml(kamar.lantai)} &bull; ${escapeHtml(
        kamar.tipe
      )}</p>
              </div>
              ${statusBadgeHtml}
            </div>
            <div class="mt-3 pt-3 border-t border-slate-100 flex items-baseline justify-between">
              <span class="text-[11px] text-slate-500">Harga Sewa</span>
              <span class="text-xs font-bold text-slate-900 tabular-nums">${formatRupiah(
                kamar.harga_sewa
              )} <span class="font-normal text-slate-500">/ bln</span></span>
            </div>
            <div class="mt-3 rounded-lg p-2.5 ${
              isTerisi
                ? "bg-slate-50 border border-slate-200/80"
                : "bg-emerald-50/50 border border-emerald-100"
            } text-xs space-y-1">
              ${
                isTerisi
                  ? `<div class="flex justify-between gap-2">
                       <span class="text-slate-500">Penghuni:</span>
                       <span class="font-semibold text-slate-900 text-right truncate">${escapeHtml(
                         kamar.penghuni_aktif_nama || "-"
                       )}</span>
                     </div>
                     <div class="flex justify-between gap-2 tabular-nums">
                       <span class="text-slate-500">Akhir Sewa:</span>
                       <span class="font-medium text-slate-800">${formatTanggal(
                         kamar.tgl_akhir_sewa
                       )}</span>
                     </div>`
                  : `<div class="text-emerald-800 font-medium text-center py-1.5">Kamar Kosong &mdash; Siap Disewakan</div>`
              }
            </div>
            ${dueWarningBadge}
          </div>
          <div class="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
            ${
              !isTerisi
                ? `<button type="button" data-action="quick-checkin" data-kamar-id="${escapeHtml(
                    kamar.id
                  )}" class="flex-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800">Check-In Sewa</button>
                   <button type="button" data-action="jump-edit-kamar" data-kamar-id="${escapeHtml(
                     kamar.id
                   )}" class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">Edit</button>`
                : `<button type="button" data-action="quick-perpanjang" data-kamar-id="${escapeHtml(
                    kamar.id
                  )}" class="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50">Perpanjang</button>
                   <button type="button" data-action="quick-checkout" data-kamar-id="${escapeHtml(
                     kamar.id
                   )}" class="flex-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100">Check-Out</button>`
            }
          </div>
        </article>
      `;
    })
    .join("");
}

