import { state } from "../core/state.js?v=7";
import { closeModal, openModal, showToast } from "../core/ui.js?v=7";
import { addMonthsISO, escapeHtml, formatRupiah, formatTanggal, getTodayISO, hitungDurasiBulan } from "../core/utils.js?v=7";
import { simpanDataPenghuni } from "../services/penghuni-service.js?v=7";
import { catatTransaksiSewa, checkinPenghuniBaru, prosesCheckoutKamar } from "../services/transaksi-service.js?v=7";

const errorLine = '<p class="modal-form-error hidden" role="alert"></p>';
const cancelButton = '<button type="button" class="secondary-button" data-cancel-sewa>Batal</button>';

function identityFields(tenant = {}) {
  return `
    <label class="lease-field">Nama lengkap
      <input name="nama_lengkap" autocomplete="off" value="${escapeHtml(tenant.nama_lengkap)}" required>
    </label>
    <div class="lease-row">
      <label class="lease-field">NIK
        <input name="nik" inputmode="numeric" pattern="[0-9]{16}" maxlength="16" title="16 digit angka" value="${escapeHtml(tenant.nik)}" required>
      </label>
      <label class="lease-field">WhatsApp
        <input name="no_whatsapp" inputmode="tel" pattern="[0-9]{10,14}" maxlength="14" title="10–14 digit angka" value="${escapeHtml(tenant.no_whatsapp)}" required>
      </label>
    </div>
    <label class="lease-field">Asal kota
      <input name="asal_kota" value="${escapeHtml(tenant.asal_kota)}" required>
    </label>
    <label class="lease-field">Kontak darurat
      <input name="kontak_darurat" placeholder="Nama dan nomor telepon" value="${escapeHtml(tenant.kontak_darurat)}" required>
    </label>`;
}

function bindModalForm(save, successMessage) {
  const dialog = document.getElementById("modal-backdrop");
  const form = dialog.querySelector("#form-sewa");
  const submit = dialog.querySelector('[form="form-sewa"]');
  const error = form.querySelector('[role="alert"]');
  dialog.querySelector("[data-cancel-sewa]").addEventListener("click", closeModal);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    error.classList.add("hidden");
    try {
      await save(Object.fromEntries(new FormData(form)));
      if (form.isConnected) closeModal();
      showToast(successMessage);
    } catch (err) {
      error.textContent = err.message || "Gagal menyimpan perubahan.";
      error.classList.remove("hidden");
      error.scrollIntoView({ block: "nearest" });
    } finally {
      submit.disabled = false;
    }
  });
  form.querySelector('input:not([type="hidden"]), select')?.focus();
  return form;
}

function rentalFields(rooms, roomId, start, locked) {
  const options = rooms.map((room) => `
    <option value="${escapeHtml(room.id)}"${room.id === roomId ? " selected" : ""}>
      ${escapeHtml(room.nomor_kamar)} · ${formatRupiah(room.harga_sewa)}/bulan
    </option>`).join("");
  return `
    <label class="lease-field">Kamar
      <select name="kamar_id" ${locked ? "aria-readonly=\"true\"" : ""} required>
        ${locked ? "" : '<option value="">Pilih kamar kosong</option>'}
        ${options}
      </select>
    </label>
    <div class="lease-row">
      <label class="lease-field">Mulai sewa
        <input name="tgl_mulai" type="date" value="${escapeHtml(start)}"${locked ? ` min="${escapeHtml(start)}"` : ""} required>
      </label>
      <label class="lease-field">Durasi
        <select name="durasi">
          <option value="1">1 bulan</option>
          <option value="3">3 bulan</option>
          <option value="6">6 bulan</option>
          <option value="12">12 bulan</option>
          <option value="custom">Atur tanggal</option>
        </select>
      </label>
    </div>
    <div class="lease-row">
      <label class="lease-field">Akhir sewa
        <input name="tgl_akhir" type="date" required>
      </label>
      <label class="lease-field">Nominal (Rp)
        <input name="nominal_bayar" type="number" inputmode="numeric" min="1" step="1" required>
      </label>
    </div>
    <label class="lease-field">Pembayaran
      <select name="status_bayar">
        <option>Belum Lunas</option>
        <option>Lunas</option>
      </select>
    </label>`;
}

function bindRentalFields(form, rooms) {
  const { kamar_id: room, tgl_mulai: start, tgl_akhir: end, durasi, nominal_bayar: amount } = form.elements;
  let manualAmount = false;

  const updateAmount = () => {
    const rate = Number(rooms.find((item) => item.id === room.value)?.harga_sewa);
    const months = hitungDurasiBulan(start.value, end.value);
    if (!manualAmount) amount.value = rate > 0 && months ? String(rate * months) : "";
  };
  const updateDates = () => {
    if (durasi.value !== "custom") end.value = start.value ? addMonthsISO(start.value, Number(durasi.value)) : "";
    end.min = start.value;
    updateAmount();
  };

  durasi.addEventListener("change", () => {
    updateDates();
    if (durasi.value === "custom") end.focus();
  });
  start.addEventListener("change", updateDates);
  end.addEventListener("change", () => {
    if (end.value !== addMonthsISO(start.value, Number(durasi.value))) durasi.value = "custom";
    updateAmount();
  });
  room.addEventListener("change", () => {
    manualAmount = false;
    updateAmount();
  });
  amount.addEventListener("input", () => { manualAmount = amount.value !== ""; });
  updateDates();
}

function openRentalModal({ rooms, roomId, tenant, renewalStart }) {
  const title = renewalStart ? "Perpanjang sewa" : tenant ? "Check-in kembali" : "Tambah penghuni";
  const isNew = !tenant;
  openModal({
    title,
    bodyHtml: `
      <form id="form-sewa" class="lease-layout${isNew ? " lease-layout--split" : ""}">
        ${isNew ? `<fieldset class="lease-fields"><legend>Identitas penghuni</legend>${identityFields()}</fieldset>`
          : `<p class="lease-tenant">${escapeHtml(tenant.nama_lengkap)}</p>`}
        <fieldset class="lease-fields">
          <legend>Kamar dan sewa</legend>
          ${rentalFields(rooms, roomId, renewalStart || getTodayISO(), Boolean(renewalStart))}
        </fieldset>
        ${errorLine}
      </form>`,
    footerHtml: `${cancelButton}<button type="submit" form="form-sewa" class="primary-button">${renewalStart ? "Simpan perpanjangan" : "Simpan check-in"}</button>`
  });
  const form = bindModalForm((fields) => isNew
    ? checkinPenghuniBaru(fields, state.penghuniList)
    : catatTransaksiSewa({ ...fields, penghuni_id: tenant.id, mode: renewalStart ? "perpanjang" : "checkin" }),
  renewalStart ? "Masa sewa diperpanjang." : "Check-in berhasil dicatat.");
  bindRentalFields(form, rooms);
}

export function openCheckinModal({ kamarId, penghuniId } = {}) {
  const tenant = state.penghuniList.find((item) => item.id === penghuniId);
  if (penghuniId && (!tenant || tenant.kamar_id)) {
    showToast("Penghuni tersebut sudah aktif atau datanya tidak ditemukan.", "error");
    return;
  }
  const rooms = state.kamarList.filter((room) => room.status === "Kosong" && !room.booking_ditahan && Number(room.harga_sewa) > 0);
  if (!rooms.length || (kamarId && !rooms.some((room) => room.id === kamarId))) {
    showToast(kamarId ? "Kamar ini sudah tidak tersedia." : "Belum ada kamar kosong dengan tarif sewa.", "warning");
    return;
  }
  openRentalModal({ rooms, roomId: kamarId, tenant });
}

export function openPerpanjangModal(kamarId) {
  const room = state.kamarList.find((item) => item.id === kamarId && item.status === "Terisi");
  const tenant = room && state.penghuniList.find((item) => item.id === room.penghuni_aktif_id);
  if (!room?.tgl_akhir_sewa || !tenant) {
    showToast("Data sewa aktif belum tersedia.", "warning");
    return;
  }
  openRentalModal({ rooms: [room], roomId: kamarId, tenant, renewalStart: room.tgl_akhir_sewa });
}

export function openEditPenghuniModal(penghuniId) {
  const tenant = state.penghuniList.find((item) => item.id === penghuniId);
  if (!tenant) return;
  openModal({
    title: "Edit identitas",
    bodyHtml: `<form id="form-sewa" class="lease-layout">${identityFields(tenant)}${errorLine}</form>`,
    footerHtml: `${cancelButton}<button type="submit" form="form-sewa" class="primary-button">Simpan perubahan</button>`
  });
  bindModalForm((fields) => simpanDataPenghuni(fields, state.penghuniList, tenant.id), "Identitas penghuni diperbarui.");
}

export function openKelolaSewaModal(kamarId) {
  const room = state.kamarList.find((item) => item.id === kamarId && item.status === "Terisi");
  if (!room) {
    showToast("Data sewa aktif belum tersedia.", "warning");
    return;
  }
  const lease = state.transaksiList.find((item) => item.kamar_id === room.id && item.status_sewa === "Berjalan");
  const roomAttr = `data-kamar-id="${escapeHtml(room.id)}"`;
  const leaseAttr = `data-trx-id="${escapeHtml(lease?.id)}"`;
  openModal({
    title: "Kelola sewa",
    bodyHtml: `
      <div class="lease-summary">
        <strong>${escapeHtml(room.penghuni_aktif_nama || room.nomor_kamar)}</strong>
        <p>${escapeHtml(room.nomor_kamar)} · Sampai ${escapeHtml(formatTanggal(room.tgl_akhir_sewa))}</p>
        ${lease ? `<p>${formatRupiah(lease.nominal_bayar)} · ${escapeHtml(lease.status_bayar)}</p>` : ""}
      </div>
      <div class="lease-actions">
        <button type="button" class="primary-button" data-action="quick-perpanjang" ${roomAttr}>Perpanjang</button>
        ${lease?.status_bayar === "Belum Lunas" ? `<button type="button" class="secondary-button" data-action="set-lunas" ${leaseAttr}>Tandai lunas</button>` : ""}
        ${lease ? `<button type="button" class="secondary-button" data-action="cetak-kwitansi" ${leaseAttr}>Kuitansi</button>` : ""}
        <button type="button" class="secondary-button checkout-button" data-action="quick-checkout" ${roomAttr}>Check-out</button>
      </div>
      ${errorLine}`
  });
  document.querySelector("#modal-body [data-action]")?.focus();
}

export function confirmCheckoutModal(kamarId) {
  const kamar = state.kamarList.find((item) => item.id === kamarId && item.status === "Terisi");
  if (!kamar) return;
  openModal({
    title: "Check-out penghuni",
    bodyHtml: `
      <form id="form-sewa" class="lease-layout">
        <p>Akhiri sewa <strong>${escapeHtml(kamar.penghuni_aktif_nama || "penghuni")}</strong> di <strong>${escapeHtml(kamar.nomor_kamar)}</strong>? Kamar akan kembali tersedia.</p>
        ${errorLine}
      </form>`,
    footerHtml: `${cancelButton}<button type="submit" form="form-sewa" class="secondary-button checkout-button">Konfirmasi check-out</button>`
  });
  bindModalForm(() => prosesCheckoutKamar(kamar.id, { kamarList: [kamar] }), "Check-out berhasil dicatat.");
}
