import { closeModal, openFormModal, openModal, resetModal, showToast } from "./core/ui.js?v=12";
import { addMonthsISO, escapeHtml, formatRupiah, formatTanggal, getTodayISO } from "./core/utils.js?v=12";
import {
  ajukanBooking, batalkanBooking, muatBooking, muatKatalog, unggahBukti
} from "./services/booking-service.js?v=12";
import { cloudResult, getCloudClient, initDatabaseService } from "./services/database-client.js?v=12";
import { resolveCustomerUser } from "./services/auth-service.js?v=12";
import { catalogPhotos } from "./views/catalog-photos.js?v=12";
import { openCustomerAuth, openCustomerProfile } from "./views/customer-account.js?v=12";

const get = (id) => document.getElementById(id);
let catalog = [];
let bookings = [];
let user = null;
let requestVersion = 0;

function setCustomer(next) {
  if (user?.id === next?.id) return false;
  if (user) resetModal();
  user = next;
  bookings = [];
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
  get("booking-saya").classList.toggle("hidden", !user);
  get("customer-account-label").textContent = user ? "Profil" : "Masuk";
  get("my-booking-status").textContent = bookings.length ? "" : "Belum ada booking.";
  get("my-booking-list").innerHTML = bookings.map((b) => `
    <article class="booking-card">
      <div>
        <h3>${escapeHtml(b.nomor_kamar)}</h3>
        <p>${formatTanggal(b.tgl_mulai)} – ${formatTanggal(b.tgl_akhir)} · ${formatRupiah(b.total)}</p>
        ${b.status === "Menunggu pembayaran" ? `
          <p class="booking-note"><strong>Tujuan transfer</strong><br>${escapeHtml(b.instruksi_bayar)}</p>` : ""}
        ${b.catatan ? `<p class="booking-note">${escapeHtml(b.catatan)}</p>` : ""}
        ${b.status === "Lunas" ? "<p>Pembayaran terverifikasi. Hubungi pengelola saat tiba untuk check-in.</p>" : ""}
      </div>
      <div>
        <span class="catalog-status">${escapeHtml(b.status)}</span>
        <div class="lease-actions">
          ${b.status === "Menunggu pembayaran" ? `<button type="button" class="primary-button" data-proof="${escapeHtml(b.id)}">Unggah bukti</button>` : ""}
          ${b.status === "Diajukan" ? `<button type="button" class="secondary-button" data-cancel-booking="${escapeHtml(b.id)}">Batalkan</button>` : ""}
        </div>
      </div>
    </article>`).join("");
}

async function refresh() {
  const ticket = ++requestVersion;
  try {
    const [rooms, nextBookings] = await Promise.all([muatKatalog(), user ? muatBooking(user.id) : []]);
    if (ticket !== requestVersion) return;
    catalog = rooms;
    bookings = nextBookings;
    renderCatalog();
    renderBookings();
  } catch (err) {
    if (ticket !== requestVersion) return;
    (user ? get("my-booking-status") : get("catalog-status")).textContent = err.message || "Data belum dapat dimuat.";
  }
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
  const today = getTodayISO();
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
      await refresh();
      get("booking-saya").scrollIntoView();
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
  openFormModal({
    title: "Unggah bukti pembayaran",
    fieldsHtml: `
      <p class="booking-note">${escapeHtml(booking.instruksi_bayar)}</p>
      <p><strong>${formatRupiah(booking.total)}</strong></p>
      <label class="lease-field">Bukti transfer
        <input type="file" name="bukti" accept="image/jpeg,image/png,image/webp,application/pdf" required>
        <span class="form-hint">JPG, PNG, WebP, atau PDF. Maksimal 5 MB.</span>
      </label>`,
    submitLabel: "Kirim bukti",
    save: async ({ bukti }) => { await unggahBukti(booking, bukti); await refresh(); },
    successMessage: "Bukti dikirim untuk diperiksa pengelola."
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
    get("refresh-bookings").addEventListener("click", refresh);
    get("customer-account").addEventListener("click", () => {
      if (user) openCustomerProfile(user);
      else requestLogin();
    });
    get("customer-account").disabled = false;
    get("btn-modal-close").addEventListener("click", closeModal);
    window.addEventListener("focus", refresh);
    setInterval(() => { if (!document.hidden) void refresh(); }, 15000);

    document.addEventListener("click", (event) => {
      const target = event.target.closest("[data-book],[data-detail],[data-proof],[data-cancel-booking]");
      if (!target) return;
      const { book, detail, proof, cancelBooking } = target.dataset;
      const room = catalog.find((item) => item.id === (book || detail));
      if (detail && room) openDetail(room);
      if (book && room?.tersedia) openBooking(room);
      const booking = bookings.find((item) => item.id === (proof || cancelBooking));
      if (!booking) return;
      if (proof) openProof(booking);
      if (cancelBooking) openFormModal({
        title: "Batalkan booking",
        fieldsHtml: `<p>Batalkan pengajuan untuk ${escapeHtml(booking.nomor_kamar)}?</p>`,
        submitLabel: "Batalkan booking",
        danger: true,
        save: async () => { await batalkanBooking(booking.id); await refresh(); },
        successMessage: "Booking dibatalkan."
      });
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
