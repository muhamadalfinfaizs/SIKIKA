/**
 * VIEW MENU 4: TRANSAKSI & MASA SEWA [US-05 & US-08] — KOST IKA
 * Merender form Check-In / Perpanjangan dan tabel komposit 5 kolom (Stitch Precision Metric).
 */

import { state } from "../core/state.js";
import { openModal, closeModal, showToast } from "../core/ui.js";
import {
  formatRupiah,
  formatTanggal,
  getTodayISO,
  addMonthsISO,
  hitungDurasiBulan,
  evaluasiJatuhTempo,
  escapeHtml
} from "../core/utils.js";
import { prosesCheckoutKamar } from "../services/transaksi-service.js";

export function setTransaksiMode(mode, preselectKamarId = null, preselectPenghuniId = null) {
  state.trxMode = mode === "perpanjang" ? "perpanjang" : "checkin";

  const btnCheckin = document.getElementById("btn-mode-checkin");
  const btnPerpanjang = document.getElementById("btn-mode-perpanjang");

  if (state.trxMode === "checkin") {
    btnCheckin.className =
      "px-3.5 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-2xs transition-all";
    btnPerpanjang.className =
      "px-3.5 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 transition-all";
  } else {
    btnPerpanjang.className =
      "px-3.5 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-2xs transition-all";
    btnCheckin.className =
      "px-3.5 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 transition-all";
  }

  populateDropdownTransaksi(preselectKamarId, preselectPenghuniId);
}

export function populateDropdownTransaksi(preselectKamarId = null, preselectPenghuniId = null) {
  const selectKamar = document.getElementById("trx-kamar");
  const selectPenghuni = document.getElementById("trx-penghuni");
  const inputMulai = document.getElementById("trx-tgl-mulai");
  const inputAkhir = document.getElementById("trx-tgl-akhir");
  if (!selectKamar || !selectPenghuni) return;

  const currentKamarVal = preselectKamarId || selectKamar.value;
  const currentPenghuniVal = preselectPenghuniId || selectPenghuni.value;

  const eligibleRooms =
    state.trxMode === "checkin"
      ? state.kamarList.filter((k) => k.status === "Kosong")
      : state.kamarList.filter((k) => k.status === "Terisi");

  if (eligibleRooms.length === 0) {
    selectKamar.innerHTML = `<option value="">-- Tidak ada kamar ${
      state.trxMode === "checkin" ? "Kosong" : "Terisi"
    } --</option>`;
  } else {
    selectKamar.innerHTML = eligibleRooms
      .map(
        (k) =>
          `<option value="${escapeHtml(k.id)}">${escapeHtml(k.nomor_kamar)} (${escapeHtml(
            k.tipe
          )} - ${formatRupiah(k.harga_sewa)}/bln)</option>`
      )
      .join("");

    if (currentKamarVal && eligibleRooms.some((k) => k.id === currentKamarVal)) {
      selectKamar.value = currentKamarVal;
    }
  }

  const selectedRoom = state.kamarList.find((k) => k.id === selectKamar.value);

  if (state.trxMode === "perpanjang") {
    if (selectedRoom && selectedRoom.penghuni_aktif_id) {
      selectPenghuni.innerHTML = `<option value="${escapeHtml(
        selectedRoom.penghuni_aktif_id
      )}">${escapeHtml(selectedRoom.penghuni_aktif_nama || "Penghuni Aktif")}</option>`;
    } else {
      selectPenghuni.innerHTML = `<option value="">-- Pilih kamar terisi --</option>`;
    }
  } else {
    const availableTenants = state.penghuniList.filter(
      (p) => !p.kamar_id || p.status_penghuni !== "Aktif"
    );
    if (availableTenants.length === 0) {
      selectPenghuni.innerHTML = `<option value="">-- Belum ada penghuni tersedia (Tambahkan di Menu 3) --</option>`;
    } else {
      selectPenghuni.innerHTML = availableTenants
        .map(
          (p) =>
            `<option value="${escapeHtml(p.id)}">${escapeHtml(p.nama_lengkap)} (${escapeHtml(
              p.no_whatsapp
            )})</option>`
        )
        .join("");

      if (currentPenghuniVal && availableTenants.some((p) => p.id === currentPenghuniVal)) {
        selectPenghuni.value = currentPenghuniVal;
      }
    }
  }

  const today = getTodayISO();
  if (state.trxMode === "perpanjang" && selectedRoom?.tgl_akhir_sewa) {
    inputMulai.value = selectedRoom.tgl_akhir_sewa;
    inputAkhir.value = addMonthsISO(selectedRoom.tgl_akhir_sewa, 1);
  } else if (!inputMulai.value) {
    inputMulai.value = today;
    inputAkhir.value = addMonthsISO(today, 1);
  }

  recalculateFormTransaksi(true);
}

export function recalculateFormTransaksi(autoUpdateNominal = false) {
  const selectKamar = document.getElementById("trx-kamar");
  const inputMulai = document.getElementById("trx-tgl-mulai");
  const inputAkhir = document.getElementById("trx-tgl-akhir");
  const inputDurasi = document.getElementById("trx-durasi");
  const inputNominal = document.getElementById("trx-nominal");

  const durasiBulan = hitungDurasiBulan(inputMulai?.value, inputAkhir?.value);
  if (inputDurasi) {
    inputDurasi.value = durasiBulan > 0 ? `${durasiBulan} Bulan` : "Tanggal tidak valid";
  }

  const selectedRoom = state.kamarList.find((k) => k.id === selectKamar?.value);
  if (autoUpdateNominal && selectedRoom && durasiBulan > 0 && inputNominal) {
    inputNominal.value = String(durasiBulan * Number(selectedRoom.harga_sewa || 0));
  }
}

export function renderTransaksiView() {
  populateDropdownTransaksi();

  const tbody = document.getElementById("tbody-transaksi-aktif");
  const countEl = document.getElementById("trx-active-count");
  if (!tbody) return;

  const occupiedRooms = state.kamarList.filter((k) => k.status === "Terisi");
  if (countEl) {
    countEl.textContent = `${occupiedRooms.length} Kamar Sedang Disewa`;
  }

  if (occupiedRooms.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="py-10 px-6 text-center text-xs text-slate-500">
          Belum ada kamar yang sedang terisi. Gunakan formulir di atas untuk mencatat Check-In penghuni baru.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = occupiedRooms
    .map((kamar) => {
      const activeTrx =
        state.transaksiList.find(
          (t) => t.kamar_id === kamar.id && t.status_sewa === "Berjalan"
        ) || state.transaksiList.find((t) => t.kamar_id === kamar.id);

      const ev = evaluasiJatuhTempo(kamar.tgl_akhir_sewa);
      const dueBadge = ev.isJatuhTempo
        ? `<span class="font-mono-data inline-block px-2 py-0.5 rounded bg-amber-200/90 border border-amber-300 text-amber-950 font-bold text-[10px]">${escapeHtml(
            ev.label
          )}</span>`
        : `<span class="font-mono-data text-[11px] text-slate-500">${escapeHtml(ev.label)}</span>`;

      const statusBayar = activeTrx?.status_bayar || "Lunas";
      const bayarBadge =
        statusBayar === "Lunas"
          ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
               <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Lunas
             </span>`
          : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-300">
               <span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Belum Lunas
             </span>`;

      return `
        <tr class="hover:bg-slate-50/80 transition-colors">
          <td>
            <div class="font-display font-bold text-slate-900 text-xs">${escapeHtml(
              kamar.nomor_kamar
            )}</div>
            <div class="text-[11px] text-slate-500 mt-0.5">Lantai ${escapeHtml(
              kamar.lantai
            )} &bull; ${escapeHtml(kamar.tipe)}</div>
          </td>
          <td>
            <div class="font-semibold text-slate-900 text-xs">${escapeHtml(
              kamar.penghuni_aktif_nama || activeTrx?.nama_penghuni || "-"
            )}</div>
            <div class="font-mono-data text-[11px] text-slate-500 mt-0.5">Durasi: ${
              activeTrx ? `${activeTrx.durasi_bulan} Bulan` : "1 Bulan"
            }</div>
          </td>
          <td>
            <div class="font-mono-data text-xs font-medium text-slate-800">
              ${activeTrx ? `${formatTanggal(activeTrx.tgl_mulai)} &ndash; ` : ""}${formatTanggal(
        kamar.tgl_akhir_sewa
      )}
            </div>
            <div class="mt-1">${dueBadge}</div>
          </td>
          <td class="text-right">
            <div class="font-mono-data font-bold text-slate-900 text-xs">
              ${formatRupiah(activeTrx ? activeTrx.nominal_bayar : kamar.harga_sewa)}
            </div>
            <div class="mt-1 inline-flex items-center justify-end gap-2">
              ${bayarBadge}
              ${
                activeTrx && statusBayar === "Belum Lunas"
                  ? `<button type="button" data-action="set-lunas" data-trx-id="${escapeHtml(
                      activeTrx.id
                    )}" class="text-[11px] font-bold text-emerald-700 underline hover:text-emerald-900">Lunasi</button>`
                  : ""
              }
            </div>
          </td>
          <td class="text-right whitespace-nowrap space-x-1.5">
            ${
              activeTrx
                ? `<button type="button" data-action="cetak-kwitansi" data-trx-id="${escapeHtml(
                    activeTrx.id
                  )}" class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition-colors">Cetak Kwitansi</button>`
                : ""
            }
            <button type="button" data-action="quick-checkout" data-kamar-id="${escapeHtml(
              kamar.id
            )}" class="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 transition-colors">
              Check-Out
            </button>
          </td>
        </tr>
      `;
    })
    .join("");
}

export function confirmCheckoutModal(kamarId) {
  const kamar = state.kamarList.find((k) => k.id === kamarId);
  if (!kamar || kamar.status !== "Terisi") return;

  openModal({
    title: `Konfirmasi Check-Out — ${kamar.nomor_kamar}`,
    bodyHtml: `
      <div class="space-y-3">
        <p class="text-slate-700 leading-relaxed">
          Apakah Anda yakin ingin mengakhiri masa sewa untuk penghuni berikut?
        </p>
        <div class="rounded-lg bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
          <div class="flex justify-between">
            <span class="text-slate-500">Nomor Kamar:</span>
            <span class="font-display font-bold text-slate-900">${escapeHtml(
              kamar.nomor_kamar
            )}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-500">Nama Penghuni:</span>
            <span class="font-semibold text-slate-900">${escapeHtml(
              kamar.penghuni_aktif_nama || "-"
            )}</span>
          </div>
          <div class="flex justify-between font-mono-data">
            <span class="font-sans text-slate-500">Tanggal Akhir Sewa:</span>
            <span class="font-medium text-slate-800">${formatTanggal(kamar.tgl_akhir_sewa)}</span>
          </div>
        </div>
        <p class="text-[11px] text-slate-500">
          Status <strong>${escapeHtml(
            kamar.nomor_kamar
          )}</strong> akan otomatis kembali menjadi <strong>"Kosong"</strong>, penghuni ditandai <strong>"Nonaktif/Checkout"</strong>, dan transaksi sewa ditandai <strong>"Selesai"</strong>.
        </p>
      </div>
    `,
    footerHtml: `
      <button type="button" id="btn-cancel-checkout" class="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Batal</button>
      <button type="button" id="btn-confirm-checkout" class="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700">Konfirmasi Check-Out</button>
    `
  });

  document.getElementById("btn-cancel-checkout")?.addEventListener("click", closeModal);
  document.getElementById("btn-confirm-checkout")?.addEventListener("click", async () => {
    try {
      await prosesCheckoutKamar(kamar.id, {
        kamarList: state.kamarList,
        transaksiList: state.transaksiList
      });
      closeModal();
      showToast(`${kamar.nomor_kamar} berhasil Check-Out dan kini berstatus Kosong.`);
    } catch (err) {
      showToast(err.message || "Gagal memproses Check-Out kamar.", "error");
    }
  });
}
