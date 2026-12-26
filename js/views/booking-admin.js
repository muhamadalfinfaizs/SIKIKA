import { state } from "../core/state.js?v=18";
import { openFormModal, openModal, showToast } from "../core/ui.js?v=18";
import { bookingKedaluwarsa, hariBooking, escapeHtml, formatRupiah, formatTanggal, formatTanggalLengkap } from "../core/utils.js?v=19";
import { buktiBayarUrl, checkinBooking, kelolaBooking } from "../services/booking-service.js?v=19";
import { getCloudClient } from "../services/database-client.js?v=19";

const selesai = new Set(["Check-in", "Ditolak", "Dibatalkan"]);
const statusDetail = {
  Diajukan: ["new", "Terima booking untuk menahan kamar dan menampilkan rekening ke pelanggan."],
  "Menunggu pembayaran": ["waiting", "Pelanggan dapat mengirim bukti transfer dari Booking Saya."],
  "Periksa pembayaran": ["waiting", "Cocokkan bukti transfer dengan dana yang masuk."],
  Lunas: ["paid", "Catat check-in saat penghuni datang."],
  "Check-in": ["paid", ""],
  Ditolak: ["closed", ""],
  Dibatalkan: ["closed", ""]
};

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
      <div><span class="catalog-status">${escapeHtml(b.status)}${bookingKedaluwarsa(b) ? " · Periode berakhir" : ""}</span>
        <div class="lease-actions">
          <button type="button" data-action="booking-detail" data-booking-id="${escapeHtml(b.id)}" class="secondary-button">
            ${b.status === "Periksa pembayaran" ? "Periksa bukti" : selesai.has(b.status) ? "Lihat booking" : "Kelola booking"}
          </button>
        </div>
      </div>
    </article>`).join("") : '<p class="surface-card p-4">Belum ada booking pada daftar ini.</p>';
}

function actionButton(b, action, label, control = "secondary-button", disabled = false) {
  const proof = ["lunas", "ulangi", "tolak"].includes(action) ? ` data-reviewed-proof="${escapeHtml(b.bukti_path)}"` : "";
  return `<button type="button"${proof} data-action="booking-${action}" data-booking-id="${escapeHtml(b.id)}" class="${control}"${disabled ? " disabled" : ""}>${label}</button>`;
}

export async function openBookingAdmin(b) {
  const [tone, nextStep] = statusDetail[b.status] || ["closed", ""];
  const expired = bookingKedaluwarsa(b);
  const guidance = expired ? "Periode sewa telah berakhir. Periksa dana yang sudah masuk dan catat penyelesaiannya." : nextStep;
  const reviewing = b.status === "Periksa pembayaran";
  openModal({
    title: `Booking ${b.nomor_kamar}`,
    bodyHtml: `
      <div class="booking-admin-panel">
        <div class="booking-admin-overview">
          <div>
            <span class="booking-detail-status booking-detail-status--${tone}">${escapeHtml(b.status)}${bookingKedaluwarsa(b) ? " · Periode berakhir" : ""}</span>
            ${guidance ? `<p>${guidance}</p>` : ""}
          </div>
          <dl class="booking-admin-total">
            <dt>Total sewa</dt><dd>${formatRupiah(b.total)}</dd>
          </dl>
        </div>
        <div class="booking-detail-grid">
          <section class="booking-detail-box">
            <h4>Pemesan</h4>
            <p class="booking-customer-name">${escapeHtml(b.nama)}</p>
            <dl class="booking-detail-values">
              <div><dt>WhatsApp</dt><dd>${escapeHtml(b.whatsapp)}</dd></div>
            </dl>
          </section>
          <section class="booking-detail-box">
            <h4>Periode sewa</h4>
            <dl class="booking-detail-values">
              <div><dt>Mulai</dt><dd>${escapeHtml(formatTanggal(b.tgl_mulai))}</dd></div>
              <div><dt>Berakhir</dt><dd>${escapeHtml(formatTanggal(b.tgl_akhir))}</dd></div>
              <div><dt>Durasi</dt><dd>${escapeHtml(b.durasi_bulan)} bulan</dd></div>
            </dl>
          </section>
        </div>
        ${b.instruksi_bayar ? `<section class="booking-detail-box"><h4>Rekening tujuan</h4>
          <p class="booking-note">${escapeHtml(b.instruksi_bayar)}</p></section>` : ""}
        ${b.catatan ? `<section class="booking-detail-box"><h4>Catatan</h4>
          <p class="booking-note">${escapeHtml(b.catatan)}</p></section>` : ""}
        ${b.bukti_path || reviewing ? `<section class="booking-detail-box" data-booking-proof><h4>Bukti pembayaran</h4>
          <p role="status">${b.bukti_path ? "Memuat bukti pembayaran…" : "Bukti pembayaran belum tersedia."}</p></section>` : ""}
      </div>`,
    footerHtml: [
      ["Diajukan", "Menunggu pembayaran", "Periksa pembayaran"].includes(b.status)
        ? actionButton(b, "tolak", "Tolak booking", "secondary-button checkout-button") : "",
      !expired && b.status === "Diajukan" ? actionButton(b, "terima", "Terima booking", "primary-button") : "",
      reviewing && !expired ? actionButton(b, "ulangi", "Minta unggah ulang") : "",
      reviewing && !expired ? actionButton(b, "lunas", "Verifikasi lunas", "primary-button", true) : "",
      b.status === "Lunas" ? actionButton(b, "batal_lunas", "Batalkan booking", "secondary-button checkout-button") : "",
      !expired && b.status === "Lunas" ? actionButton(b, "checkin", "Catat check-in", "primary-button") : ""
    ].join("")
  });

  if (!b.bukti_path) return;
  const dialog = document.getElementById("modal-backdrop");
  const preview = dialog.querySelector("[data-booking-proof]");
  try {
    const url = await buktiBayarUrl(b.bukti_path);
    if (!dialog.open || !preview.isConnected) return;
    const pdf = b.bukti_path.endsWith(".pdf");
    preview.innerHTML = `
      <div class="booking-proof-heading"><h4>Bukti pembayaran</h4>
        <a href="${escapeHtml(url)}" target="_blank" rel="noopener" class="secondary-button">${pdf ? "Buka PDF" : "Buka ukuran penuh"}</a></div>
      ${pdf ? "" : `<div class="booking-proof-frame"><img class="booking-proof" src="${escapeHtml(url)}" alt="Bukti pembayaran pelanggan"></div>`}`;
    preview.querySelector("img")?.addEventListener("error", (event) => {
      event.currentTarget.parentElement.textContent = "Pratinjau tidak tersedia. Coba buka ukuran penuh.";
    });
    if (reviewing && !expired) dialog.querySelector('[data-action="booking-lunas"]').disabled = false;
  } catch {
    if (!dialog.open || !preview.isConnected) return;
    preview.innerHTML = `<h4>Bukti pembayaran</h4><p role="status">Bukti pembayaran belum bisa dibuka.</p>${actionButton(b, "detail", "Coba lagi")}`;
  }
}

const bookActions = {
  terima: ["Terima booking", "", "Booking diterima. Pelanggan dapat mengunggah bukti."],
  tolak: ["Tolak booking", "Alasan penolakan", "Booking ditolak."],
  ulangi: ["Minta bukti baru", "Apa yang perlu diperbaiki?", "Permintaan unggah ulang dikirim."],
  lunas: ["Verifikasi lunas", "", "Pembayaran booking terverifikasi."],
  batal_lunas: ["Batalkan booking", "Alasan pembatalan dan informasi pengembalian dana", "Booking dibatalkan."]
};

function renderBookingSummary(b) {
  return `<div class="booking-admin-overview booking-admin-overview--compact">
    <div><strong>${escapeHtml(b.nama)} · ${escapeHtml(b.nomor_kamar)}</strong>
      <p>${escapeHtml(formatTanggal(b.tgl_mulai))} – ${escapeHtml(formatTanggal(b.tgl_akhir))}</p></div>
    <dl class="booking-admin-total"><dt>Total sewa</dt><dd>${formatRupiah(b.total)}</dd></dl>
  </div>`;
}

function openCheckinBooking(b, backToDetail) {
  const today = hariBooking();
  const expired = today >= b.tgl_akhir;
  const notice = expired ? "Periode sewa telah berakhir." : today < b.tgl_mulai
    ? `Check-in lebih awal akan menandai kamar terisi. Masa sewa dimulai ${escapeHtml(formatTanggalLengkap(b.tgl_mulai))}.`
    : "";

  const form = openFormModal({
    title: "Check-in dari booking",
    fieldsHtml: `<div class="booking-admin-confirmation">${renderBookingSummary(b)}
      <section class="booking-detail-box">
        <span class="booking-detail-status booking-detail-status--paid">Pembayaran lunas</span>
        ${notice ? `<p>${notice}</p>` : ""}
      </section>
      <fieldset class="lease-fields"${expired ? " disabled" : ""}>
        <label class="lease-field">NIK
          <input name="nik" inputmode="numeric" autocomplete="off" aria-required="true" aria-describedby="form-nik-hint">
          <span id="form-nik-hint" class="form-hint">16 digit sesuai KTP</span>
        </label>
        <label class="lease-field">Asal kota <input name="asal_kota"></label>
        <label class="lease-field">Kontak darurat <input name="kontak_darurat"></label>
        <p class="form-hint">Isi asal kota dan kontak darurat untuk penghuni baru.</p>
      </fieldset></div>`,
    submitLabel: "Simpan check-in",
    onCancel: backToDetail,
    save: (fields) => checkinBooking(b.id, fields),
    successMessage: "Check-in tercatat sebagai lunas di riwayat sewa."
  });
  if (expired) {
    form.closest("dialog").querySelector('button[form="modal-form"]').disabled = true;
  }
}

export function actOnBooking(id, action, reviewedProof) {
  const b = state.bookingList.find((item) => item.id === id);
  if (!b) return;
  if (action === "detail") { void openBookingAdmin(b); return; }
  if (["lunas", "ulangi", "tolak"].includes(action) && (b.bukti_path || "") !== reviewedProof) {
    showToast("Bukti pembayaran berubah. Periksa detail terbaru.", "warning");
    void openBookingAdmin(b);
    return;
  }
  if (["terima", "lunas", "ulangi", "checkin"].includes(action) && bookingKedaluwarsa(b)) {
    void openBookingAdmin(b);
    return;
  }
  const backToDetail = () => actOnBooking(id, "detail");
  if (action === "checkin") {
    if (b.status === "Lunas") openCheckinBooking(b, backToDetail);
    return;
  }
  const summary = renderBookingSummary(b);
  const rekening = state.rekeningKos;
  if (action === "terima" && !rekening) {
    openModal({
      title: "Isi rekening pembayaran",
      bodyHtml: `<div class="booking-admin-confirmation">${summary}
        <p>Simpan rekening pemilik di Profil Kos untuk menerima booking.</p></div>`,
      footerHtml: '<button type="button" data-action="edit-rekening" class="primary-button">Isi rekening</button>'
    });
    return;
  }
  const [label, prompt, successMessage] = bookActions[action] || [];
  if (!label) return;
  const confirmation = action === "terima"
    ? `<section class="booking-detail-box"><h4>Rekening untuk pelanggan</h4>
      <p>${escapeHtml(rekening.bank)} · ${escapeHtml(rekening.nomor)}</p>
      <p>Atas nama ${escapeHtml(rekening.atas_nama)}</p></section>`
    : "<p>Konfirmasi bahwa dana dengan nominal di atas sudah diterima.</p>";
  const form = openFormModal({
    title: label,
    fieldsHtml: `<div class="booking-admin-confirmation">${summary}${prompt
      ? `<label class="lease-field">${prompt}<textarea name="catatan" rows="3" maxlength="1000" required></textarea></label>`
      : confirmation}</div>`,
    submitLabel: label,
    onCancel: backToDetail,
    danger: action === "tolak" || action === "batal_lunas",
    save: async ({ catatan }) => {
      await kelolaBooking(b.id, action, catatan, reviewedProof);
      if (action !== "lunas") return;
      const current = state.bookingList.find((item) => item.id === id);
      if (current?.status === "Periksa pembayaran" && current.bukti_path === b.bukti_path) {
        current.status = "Lunas";
      }
      if (current?.status === "Lunas" && form.isConnected && form.closest("dialog")?.open) {
        openCheckinBooking(current, backToDetail);
      }
    },
    successMessage
  });
}
