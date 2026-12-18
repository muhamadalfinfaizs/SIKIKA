import { state } from "../core/state.js?v=13";
import { openFormModal, openModal, showToast } from "../core/ui.js?v=13";
import { escapeHtml, formatRupiah, formatTanggal } from "../core/utils.js?v=13";
import { buktiBayarUrl, checkinBooking, kelolaBooking } from "../services/booking-service.js?v=13";
import { getCloudClient } from "../services/database-client.js?v=13";

const selesai = new Set(["Check-in", "Ditolak", "Dibatalkan"]);

export function renderBookingAdmin() {
  const cloud = getCloudClient();
  document.getElementById("nav-booking").classList.toggle("hidden", !cloud);
  const bookingCount = state.bookingList.filter((b) => !selesai.has(b.status)).length;
  document.getElementById("nav-badge-booking").textContent = bookingCount;
  const filter = document.getElementById("booking-filter").value;
  const visible = state.bookingList.filter((b) => filter === "all" || !selesai.has(b.status));
  document.getElementById("booking-admin-list").innerHTML = visible.length ? visible.map((b) => `
    <article class="booking-card">
      <div>
        <h3>${escapeHtml(b.nama)} · ${escapeHtml(b.nomor_kamar)}</h3>
        <p>${escapeHtml(b.whatsapp)} · ${escapeHtml(formatTanggal(b.tgl_mulai))} – ${escapeHtml(formatTanggal(b.tgl_akhir))}</p>
        <p><strong>${formatRupiah(b.total)}</strong></p>
        ${b.catatan ? `<p class="booking-note">${escapeHtml(b.catatan)}</p>` : ""}
      </div>
      <div><span class="catalog-status">${escapeHtml(b.status)}</span>
        <div class="lease-actions">
          <button type="button" data-action="booking-detail" data-booking-id="${escapeHtml(b.id)}" class="secondary-button">
            ${b.status === "Periksa pembayaran" ? "Periksa bukti" : selesai.has(b.status) ? "Lihat booking" : "Kelola booking"}
          </button>
        </div>
      </div>
    </article>`).join("") : '<p class="surface-card p-4">Belum ada booking pada daftar ini.</p>';
}

function actionButton(b, action, label, control = "secondary-button") {
  return `<button type="button" data-action="booking-${action}" data-booking-id="${escapeHtml(b.id)}" class="${control}">${label}</button>`;
}

export async function openBookingAdmin(b) {
  let bukti = "";
  if (b.bukti_path) {
    try { bukti = await buktiBayarUrl(b.bukti_path); }
    catch (err) { showToast(err.message || "Bukti belum dapat dibuka.", "error"); }
  }
  openModal({
    title: `Booking ${b.nomor_kamar}`,
    bodyHtml: `
      <div class="lease-summary">
        <strong>${escapeHtml(b.nama)} · ${escapeHtml(b.whatsapp)}</strong>
        <p>${escapeHtml(formatTanggal(b.tgl_mulai))} – ${escapeHtml(formatTanggal(b.tgl_akhir))}</p>
        <p>${formatRupiah(b.total)} · ${escapeHtml(b.status)}</p>
      </div>
      ${b.instruksi_bayar ? `<p class="booking-note">${escapeHtml(b.instruksi_bayar)}</p>` : ""}
      ${b.catatan ? `<p class="booking-note">${escapeHtml(b.catatan)}</p>` : ""}
      ${bukti ? `<a href="${escapeHtml(bukti)}" target="_blank" rel="noopener" class="secondary-button">Buka bukti pembayaran</a>
        ${b.bukti_path.endsWith(".pdf") ? "" : `<img class="booking-proof" src="${escapeHtml(bukti)}" alt="Bukti pembayaran pelanggan">`}` : ""}
      ${b.status === "Periksa pembayaran" && !bukti ? "<p>Bukti belum dapat ditampilkan. Buka kembali booking untuk mencoba lagi.</p>" : ""}`,
    footerHtml: [
      ["Diajukan","Menunggu pembayaran","Periksa pembayaran"].includes(b.status) ? actionButton(b, "tolak", "Tolak booking") : "",
      b.status === "Diajukan" ? actionButton(b, "terima", "Terima booking", "primary-button") : "",
      b.status === "Periksa pembayaran" ? actionButton(b, "ulangi", "Minta unggah ulang") : "",
      b.status === "Periksa pembayaran" && bukti ? actionButton(b, "lunas", "Verifikasi lunas", "primary-button") : "",
      b.status === "Lunas" ? actionButton(b, "batal_lunas", "Batalkan booking") : "",
      b.status === "Lunas" ? actionButton(b, "checkin", "Catat check-in", "primary-button") : ""
    ].join("")
  });
}

const bookActions = {
  terima: ["Terima booking", "", "Booking diterima. Pelanggan dapat mengunggah bukti."],
  tolak: ["Tolak booking", "Alasan penolakan", "Booking ditolak."],
  ulangi: ["Minta bukti baru", "Apa yang perlu diperbaiki?", "Permintaan unggah ulang dikirim."],
  lunas: ["Verifikasi lunas", "", "Pembayaran booking terverifikasi."],
  batal_lunas: ["Batalkan booking", "Alasan pembatalan dan informasi pengembalian dana", "Booking dibatalkan."]
};

export function actOnBooking(id, action) {
  const b = state.bookingList.find((item) => item.id === id);
  if (!b) return;
  if (action === "detail") { void openBookingAdmin(b); return; }
  const summary = `<div class="lease-summary"><strong>${escapeHtml(b.nama)} · ${escapeHtml(b.nomor_kamar)}</strong>
    <p>${formatRupiah(b.total)} · ${escapeHtml(formatTanggal(b.tgl_mulai))} – ${escapeHtml(formatTanggal(b.tgl_akhir))}</p></div>`;
  const rekening = state.rekeningKos;
  if (action === "terima" && !rekening) {
    openModal({
      title: "Isi rekening pembayaran",
      bodyHtml: "<p>Simpan rekening pemilik di Profil Kos untuk menerima booking.</p>",
      footerHtml: '<button type="button" data-action="edit-rekening" class="primary-button">Isi rekening</button>'
    });
    return;
  }
  if (action === "checkin") {
    openFormModal({
      title: "Check-in dari booking",
      fieldsHtml: `${summary}
        <label class="lease-field">NIK <input name="nik" maxlength="16" inputmode="numeric" pattern="[0-9]{16}" required></label>
        <label class="lease-field">Asal kota <input name="asal_kota"></label>
        <label class="lease-field">Kontak darurat <input name="kontak_darurat"></label>
        <p class="form-hint">Isi asal kota dan kontak darurat untuk penghuni baru.</p>`,
      submitLabel: "Simpan check-in",
      save: (fields) => checkinBooking(b.id, fields),
      successMessage: "Check-in tercatat sebagai lunas di riwayat sewa."
    });
    return;
  }
  const [label, prompt, successMessage] = bookActions[action] || [];
  if (!label) return;
  const confirmation = action === "terima"
    ? `<div class="lease-summary"><strong>Rekening untuk pelanggan</strong>
      <p>${escapeHtml(rekening.bank)} · ${escapeHtml(rekening.nomor)}</p>
      <p>Atas nama ${escapeHtml(rekening.atas_nama)}</p></div>`
    : "<p>Konfirmasi bahwa dana dengan nominal di atas sudah diterima.</p>";
  openFormModal({
    title: label,
    fieldsHtml: `${summary}${prompt
      ? `<label class="lease-field">${prompt}<textarea name="catatan" rows="3" maxlength="1000" required></textarea></label>`
      : confirmation}`,
    submitLabel: label,
    danger: action === "tolak" || action === "batal_lunas",
    save: ({ catatan }) => kelolaBooking(b, action, catatan),
    successMessage
  });
}
