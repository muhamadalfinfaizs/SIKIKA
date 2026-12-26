import { closeModal, openFormModal, openModal, resetModal, showToast } from "./core/ui.js?v=18";
import { addMonthsISO, escapeHtml, formatRupiah, formatTanggal, hariBooking, bookingKedaluwarsa } from "./core/utils.js?v=19";
import {
  ajukanBooking, batalkanBooking, muatBooking, muatKatalog, unggahBukti
} from "./services/booking-service.js?v=19";
import { cloudResult, getCloudClient, initDatabaseService } from "./services/database-client.js?v=19";
import { resolveCustomerUser } from "./services/auth-service.js?v=19";
import { catalogPhotos } from "./views/catalog-photos.js?v=19";
import { openCustomerAuth, openCustomerProfile } from "./views/customer-account.js?v=19";

const get = (id) => document.getElementById(id);
let catalog = [];
let bookings = [];
let bookingLoaded = false;
let bookingDay = "";
let bookingError = "";
let user = null;
let requestVersion = 0;

function setCustomer(next) {
  if (user?.id === next?.id) return false;
  if (user) resetModal();
  user = next;
  bookings = [];
  bookingLoaded = false;
  bookingError = "";
  requestVersion += 1;
  renderBookings();
  return true;
}

function renderCatalog() {
  const rooms = get("catalog-filter").value === "open" ? catalog.filter((room) => room.tersedia) : catalog;
  get("catalog-status").textContent = rooms.length ? "" : "Belum ada kamar yang sesuai.";
  get("catalog-rooms").innerHTML = rooms.map((room) => {
    const { urls: [cover], source } = catalogPhotos(room);
    const name = escapeHtml(room.nomor_kamar);
    const id = escapeHtml(room.id);
    return `<article class="catalog-card">
      <div class="catalog-media">
        <div class="catalog-photo-empty">Foto belum tersedia</div>
        ${cover ? `<img class="catalog-photo" src="${escapeHtml(cover)}" loading="lazy" referrerpolicy="no-referrer" alt="${source ? "Ilustrasi" : "Foto"} ${name}">` : ""}
        ${source ? '<span class="catalog-photo-caption">Foto ilustrasi</span>' : ""}
      </div>
      <div class="catalog-card-body">
        <div class="catalog-card-title"><h2>${name}</h2>
          <span class="catalog-status ${room.tersedia ? "is-open" : ""}">${room.tersedia ? "Tersedia" : "Tidak tersedia"}</span>
        </div>
        <p class="catalog-room-meta">${escapeHtml(room.tipe)}${room.lantai ? ` · Lantai ${escapeHtml(room.lantai)}` : ""}</p>
        <p class="catalog-rate"><strong>${formatRupiah(room.harga_sewa)}</strong> <span>/ bulan</span></p>
        <div class="room-actions">
          <button type="button" class="secondary-button" data-detail="${id}">Lihat kamar</button>
          ${room.tersedia ? `<button type="button" class="primary-button" data-book="${id}">Booking</button>` : ""}
        </div>
      </div>
    </article>`;
  }).join("");
}

function renderBookings() {
  get("customer-account-label").textContent = user ? "Profil" : "Masuk";
  const list = get("my-booking-list");
  if (!list) return;
  get("my-booking-status").textContent = bookingError || (bookingLoaded ? "" : "Memuat booking…");
  list.innerHTML = bookings.map((b) => {
    const expired = bookingKedaluwarsa(b);
    const canPay = !expired && b.status === "Menunggu pembayaran";
    return `
    <article class="booking-card">
      <div>
        <h3>${escapeHtml(b.nomor_kamar)}</h3>
        <p>${formatTanggal(b.tgl_mulai)} – ${formatTanggal(b.tgl_akhir)} · ${formatRupiah(b.total)}</p>
        ${canPay ? `
          <p class="booking-note"><strong>Tujuan transfer</strong><br>${escapeHtml(b.instruksi_bayar)}</p>` : ""}
        ${b.catatan ? `<p class="booking-note">${escapeHtml(b.catatan)}</p>` : ""}
        ${expired ? "<p>Periode sewa telah berakhir. Jika sudah transfer, hubungi pengelola untuk penyelesaian.</p>" : b.status === "Lunas" ? "<p>Pembayaran terverifikasi. Hubungi pengelola saat tiba untuk check-in.</p>" : ""}
      </div>
      <div>
        <span class="catalog-status${!expired && ["Lunas", "Check-in"].includes(b.status) ? " is-open" : ""}">${expired ? "Periode berakhir" : escapeHtml(b.status)}</span>
        <div class="lease-actions">
          ${canPay ? `<button type="button" class="primary-button" data-proof="${escapeHtml(b.id)}">Unggah bukti</button>` : ""}
          ${b.status === "Diajukan" ? `<button type="button" class="secondary-button" data-cancel-booking="${escapeHtml(b.id)}">Batalkan</button>` : ""}
        </div>
      </div>
  </article>`;
  }).join("") || (bookingLoaded && !bookingError
    ? '<div class="booking-empty"><strong>Belum ada booking</strong><p>Pengajuan kamar dan status pembayaran akan tampil di sini.</p><button type="button" class="primary-button" data-back-to-catalog>Lihat kamar</button></div>'
    : "");
}

async function refresh() {
  const today = hariBooking();
  if (bookingDay !== today) {
    bookingDay = today;
    const form = get("modal-form");
    const proof = bookings.find((b) => b.id === form?.dataset.proofBooking);
    if (proof && bookingKedaluwarsa(proof, today) && form.closest("dialog")?.open) {
      openMyBookings();
      return;
    }
    renderBookings();
  }
  const ticket = ++requestVersion;
  const [rooms, personal] = await Promise.allSettled([muatKatalog(), user ? muatBooking(user.id) : []]);
  if (ticket !== requestVersion) return;
  if (rooms.status === "fulfilled") {
    catalog = rooms.value;
    renderCatalog();
  } else {
    get("catalog-status").textContent = rooms.reason.message || "Katalog belum dapat dimuat.";
  }
  if (!user) return;
  if (personal.status === "fulfilled") {
    const changed = !bookingLoaded || bookingError || JSON.stringify(bookings) !== JSON.stringify(personal.value);
    bookings = personal.value;
    bookingLoaded = true;
    bookingError = "";
    const proofForm = get("modal-form");
    const pendingProof = proofForm?.dataset.proofBooking;
    if (pendingProof && !bookings.some((b) => b.id === pendingProof && b.status === "Menunggu pembayaran" && !bookingKedaluwarsa(b))) {
      if (proofForm.closest("dialog")?.open) return openMyBookings();
    }
    if (changed) renderBookings();
  } else {
    bookingError = personal.reason.message || "Booking belum dapat dimuat.";
    renderBookings();
  }
}

function openProfile() {
  if (!user) return;
  const active = bookings.filter((item) => !bookingKedaluwarsa(item) && !["Check-in", "Ditolak", "Dibatalkan"].includes(item.status)).length;
  openCustomerProfile(user, { total: bookings.length, active, onBookings: openMyBookings });
}

function openMyBookings() {
  if (!user) return;
  openModal({
    title: "Booking Saya",
    maxWidthClass: "max-w-2xl",
    bodyHtml: `<div class="customer-bookings">
      <p id="my-booking-status" class="form-hint" role="status"></p>
      <div id="my-booking-list" class="booking-list"></div>
    </div>`,
    footerHtml: `
      <button type="button" id="booking-back-profile" class="secondary-button">Kembali ke profil</button>
      <button type="button" id="refresh-bookings" class="secondary-button">Muat ulang</button>`
  });
  get("booking-back-profile").addEventListener("click", openProfile);
  get("refresh-bookings").addEventListener("click", refresh);
  renderBookings();
  void refresh();
}

function afterBookingWrite(form) {
  if (user && form.isConnected && form.closest("dialog")?.open) openMyBookings();
  else void refresh();
}

function requestLogin(room) {
  openCustomerAuth({
    roomName: room?.nomor_kamar,
    onSignedIn: (signedInUser) => {
      setCustomer(signedInUser);
      if (room) openBooking(room);
      void refresh();
    }
  });
}

function openDetail(room) {
  const { urls: gallery, source, author } = catalogPhotos(room);
  openModal({
    title: room.nomor_kamar,
    bodyHtml: `
      ${gallery.length ? `<div class="catalog-gallery">${gallery.map((url, index) =>
        `<a href="${escapeHtml(url)}" target="_blank" rel="noopener"><img src="${escapeHtml(url)}" referrerpolicy="no-referrer" alt="${source ? "Foto ilustrasi kamar" : `Foto kamar ${index + 1}`}"></a>`).join("")}</div>`
        : '<p>Foto belum tersedia.</p>'}
      ${source ? `<p class="catalog-credit">Foto ilustrasi · <a href="${escapeHtml(source)}" target="_blank" rel="noopener">${escapeHtml(author)} / Unsplash</a></p>` : ""}
      <p><strong>${formatRupiah(room.harga_sewa)} / bulan</strong></p>
      <p>${escapeHtml(room.tipe)}${room.lantai ? ` · Lantai ${escapeHtml(room.lantai)}` : ""}</p>
      <p>${escapeHtml(room.fasilitas)}</p>`,
    footerHtml: room.tersedia ? `<button type="button" class="primary-button" data-book="${escapeHtml(room.id)}">Booking</button>` : ""
  });
}

function openBooking(room) {
  if (!user) {
    requestLogin(room);
    return;
  }
  const today = hariBooking();
  const form = openFormModal({
    title: `Booking ${room.nomor_kamar}`,
    fieldsHtml: `
      <label class="lease-field">Nama lengkap <input name="nama" maxlength="100" required></label>
      <label class="lease-field">WhatsApp <input name="whatsapp" inputmode="tel" maxlength="14" pattern="[0-9]{10,14}" required></label>
      <div class="lease-row">
        <label class="lease-field">Mulai sewa <input name="tgl_mulai" type="date" min="${today}" value="${today}" required></label>
        <label class="lease-field">Durasi <select name="durasi">
          <option value="1">1 bulan</option><option value="3">3 bulan</option>
          <option value="6">6 bulan</option><option value="12">12 bulan</option>
        </select></label>
      </div>
      <output name="ringkasan" class="lease-summary"></output>
      <p>Tujuan transfer akan muncul setelah booking diterima pengelola.</p>`,
    submitLabel: "Ajukan booking",
    save: async (fields) => {
      await ajukanBooking(room, fields);
      afterBookingWrite(form);
    },
    successMessage: "Booking diajukan."
  });
  const { tgl_mulai, durasi, ringkasan } = form.elements;
  const update = () => {
    ringkasan.textContent = `Total ${formatRupiah(room.harga_sewa * Number(durasi.value))}${tgl_mulai.value
      ? ` · Sampai ${formatTanggal(addMonthsISO(tgl_mulai.value, Number(durasi.value)))}` : ""}`;
  };
  form.addEventListener("change", update);
  update();
}

function openProof(booking) {
  const form = openFormModal({
    title: "Unggah bukti pembayaran",
    fieldsHtml: `
      <p class="booking-note">${escapeHtml(booking.instruksi_bayar)}</p>
      <p><strong>${formatRupiah(booking.total)}</strong></p>
      <label class="lease-field">Bukti transfer
        <input type="file" name="bukti" accept="image/jpeg,image/png,image/webp,application/pdf" required>
        <span class="form-hint">JPG, PNG, WebP, atau PDF. Maksimal 5 MB.</span>
      </label>`,
    submitLabel: "Kirim bukti",
    onCancel: openMyBookings,
    save: async ({ bukti }) => { await unggahBukti(booking, bukti); afterBookingWrite(form); },
    successMessage: "Bukti dikirim untuk diperiksa pengelola."
  });
  form.dataset.proofBooking = booking.id;
}

function openCancelBooking(booking) {
  const form = openFormModal({
    title: "Batalkan booking",
    fieldsHtml: `<p>Batalkan pengajuan untuk ${escapeHtml(booking.nomor_kamar)}?</p>`,
    submitLabel: "Batalkan booking",
    danger: true,
    onCancel: openMyBookings,
    save: async () => { await batalkanBooking(booking.id); afterBookingWrite(form); },
    successMessage: "Booking dibatalkan."
  });
}

async function bootstrap() {
  try {
    await initDatabaseService({ customer: true });
    const cloud = getCloudClient();
    if (!cloud) throw new Error("Katalog pelanggan memerlukan koneksi internet.");
    const { session } = await cloudResult(cloud.auth.getSession());
    try {
      user = await resolveCustomerUser(session);
    } catch (err) {
      showToast("Sesi pelanggan belum dapat diverifikasi.", "warning");
    }
    renderBookings();
    await refresh();
    let authVersion = 0;
    cloud.auth.onAuthStateChange((_event, next) => {
      const version = ++authVersion;
      if (user?.id !== next?.user?.id && setCustomer(null)) setTimeout(refresh, 0);
      if (!next?.user) return;
      setTimeout(async () => {
        let customer = null;
        try {
          customer = await resolveCustomerUser(next);
        } catch (err) {
          if (version === authVersion) showToast("Sesi pelanggan belum dapat diverifikasi.", "warning");
        }
        if (version === authVersion && setCustomer(customer)) void refresh();
      }, 0);
    });
    get("catalog-filter").addEventListener("change", renderCatalog);
    get("customer-account").addEventListener("click", () => {
      if (user) openProfile();
      else requestLogin();
    });
    get("customer-account").disabled = false;
    get("btn-modal-close").addEventListener("click", closeModal);
    window.addEventListener("focus", refresh);
    setInterval(() => { if (!document.hidden) void refresh(); }, 15000);

    document.addEventListener("click", (event) => {
      const target = event.target.closest("[data-book],[data-detail],[data-proof],[data-cancel-booking],[data-back-to-catalog]");
      if (!target) return;
      if (target.hasAttribute("data-back-to-catalog")) return closeModal();
      const { book, detail, proof, cancelBooking } = target.dataset;
      const room = catalog.find((item) => item.id === (book || detail));
      if (detail && room) openDetail(room);
      if (book && room?.tersedia) openBooking(room);
      const booking = bookings.find((item) => item.id === (proof || cancelBooking));
      if (!booking) return;
      if (proof && !bookingKedaluwarsa(booking)) openProof(booking);
      if (cancelBooking) openCancelBooking(booking);
    });
  } catch (err) {
    get("catalog-status").textContent = err.message || "Katalog gagal dimuat.";
    get("customer-account").disabled = true;
  }
}

document.getElementById("catalog-rooms").addEventListener("error", (event) => {
  const media = event.target.closest(".catalog-media");
  if (!media) return;
  event.target.remove();
  media.querySelector(".catalog-photo-caption")?.remove();
}, true);
void bootstrap();
