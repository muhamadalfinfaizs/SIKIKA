import { closeModal, openFormModal, openModal, resetModal, showToast } from "./core/ui.js?v=20";
import { addMonthsISO, escapeHtml, formatRupiah, formatTanggal, hariBooking, bookingKedaluwarsa } from "./core/utils.js?v=19";
import {
  ajukanBooking, batalkanBooking, hapusRiwayatBooking, muatBooking, muatKatalog, unggahBukti
} from "./services/booking-service.js?v=30";
import { cloudResult, initDatabaseService } from "./services/database-client.js?v=20";
import { resolveCustomerUser } from "./services/auth-service.js?v=20";
import { catalogPhotos } from "./views/catalog-photos.js?v=30";
import { openCustomerAuth, openCustomerProfile } from "./views/customer-account.js?v=20";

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
    const [cover] = room.photoUrls;
    const name = escapeHtml(room.nomor_kamar);
    const id = escapeHtml(room.id);
    return `<article class="catalog-card">
      <div class="catalog-media">
        <div class="catalog-photo-empty">Foto belum tersedia</div>
        <img class="catalog-photo" src="${escapeHtml(cover)}" loading="lazy" alt="${room.foto_ilustrasi ? "Foto ilustrasi untuk" : "Foto"} ${name}">
      </div>
      <div class="catalog-card-body">
        <div class="catalog-card-title"><h2>${name}</h2>
          <span class="catalog-status ${room.tersedia ? "is-open" : ""}">${room.tersedia ? "Tersedia" : "Tidak tersedia"}</span>
        </div>
        <p class="catalog-room-meta">${escapeHtml(room.tipe)}${room.lantai ? ` · Lantai ${escapeHtml(room.lantai)}` : ""}</p>
        ${room.foto_ilustrasi ? '<p class="form-hint">Foto ilustrasi sementara</p>' : ""}
        <p class="catalog-rate"><strong>${formatRupiah(room.harga_sewa)}</strong> <span>/ bulan</span></p>
        <div class="room-actions">
          <button type="button" class="secondary-button" data-detail="${id}">Lihat kamar</button>
          ${room.tersedia ? `<button type="button" class="primary-button" data-book="${id}">Booking</button>` : ""}
        </div>
      </div>
    </article>`;
  }).join("");
}

function returnToCatalog(availableOnly = false) {
  closeModal();
  if (!availableOnly) return;
  const filter = get("catalog-filter");
  filter.value = "open";
  renderCatalog();
  filter.focus();
}

function bookingMasihAktif(booking) {
  if (booking.status === "Check-in") return booking.tgl_akhir > hariBooking();
  return !bookingKedaluwarsa(booking) && !["Ditolak", "Dibatalkan"].includes(booking.status);
}

function retryRoom(booking) {
  if (booking.status !== "Ditolak" || booking.instruksi_bayar || booking.bukti_path) return null;
  if (bookings.some((item) => item.kamar_id === booking.kamar_id && bookingMasihAktif(item))) return null;
  return catalog.find((room) => room.id === booking.kamar_id && room.tersedia);
}

function historyDeleteButton(booking) {
  return `<button type="button" class="secondary-button checkout-button" data-delete-booking-history="${escapeHtml(booking.id)}">Hapus riwayat</button>`;
}

function renderRejectedBooking(booking, summary) {
  const paymentStarted = Boolean(booking.instruksi_bayar || booking.bukti_path);
  return `<article class="booking-card booking-card--rejected">
    <div>${summary}</div>
    <span class="catalog-status is-rejected">Ditolak</span>
    <div class="booking-rejection-reason">
      <strong>Alasan penolakan</strong>
      <p class="booking-note">${escapeHtml(booking.catatan || "Pengelola belum mencantumkan alasan.")}</p>
      ${paymentStarted ? '<p class="booking-rejection-help">Jika sudah transfer, hubungi pengelola dengan bukti transfer sebelum membuat booking baru.</p>' : ""}
    </div>
    <div class="lease-actions booking-rejection-actions">
      ${retryRoom(booking)
        ? `<button type="button" class="secondary-button" data-retry-booking="${escapeHtml(booking.id)}">Ajukan ulang</button>`
        : `<button type="button" class="secondary-button" data-back-to-catalog="${paymentStarted ? "" : "available"}">${paymentStarted ? "Kembali ke katalog" : "Lihat kamar tersedia"}</button>`}
      ${historyDeleteButton(booking)}
    </div>
  </article>`;
}

function renderBookingCard(b, inHistory) {
  const summary = `<h3>${escapeHtml(b.nomor_kamar)}</h3>
    <p>${formatTanggal(b.tgl_mulai)} – ${formatTanggal(b.tgl_akhir)} · ${formatRupiah(b.total)}</p>`;
  if (b.status === "Ditolak") return renderRejectedBooking(b, summary);
  const expired = bookingKedaluwarsa(b);
  const canPay = !expired && b.status === "Menunggu pembayaran";
  return `
    <article class="booking-card">
      <div>
        ${summary}
        ${canPay ? `
          <p class="booking-note"><strong>Tujuan transfer</strong><br>${escapeHtml(b.instruksi_bayar)}</p>` : ""}
        ${b.catatan ? `<p class="booking-note">${escapeHtml(b.catatan)}</p>` : ""}
        ${expired ? "<p>Periode sewa telah berakhir. Jika sudah transfer, hubungi pengelola untuk penyelesaian.</p>"
          : b.status === "Lunas" ? "<p>Pembayaran terverifikasi. Hubungi pengelola saat tiba untuk check-in.</p>"
          : !inHistory && b.status === "Check-in" ? "<p>Kamar sedang aktif ditempati sesuai periode sewa.</p>"
          : inHistory && b.status === "Check-in" ? "<p>Masa sewa telah berakhir.</p>" : ""}
      </div>
      <div>
        <span class="catalog-status${!inHistory && !expired && ["Lunas", "Check-in"].includes(b.status) ? " is-open" : ""}">${expired ? "Periode berakhir" : escapeHtml(b.status)}</span>
        <div class="lease-actions">
          ${canPay ? `<button type="button" class="primary-button" data-proof="${escapeHtml(b.id)}">Unggah bukti</button>` : ""}
          ${!inHistory && b.status === "Diajukan" ? `<button type="button" class="secondary-button" data-cancel-booking="${escapeHtml(b.id)}">Batalkan</button>` : ""}
          ${inHistory ? historyDeleteButton(b) : ""}
        </div>
      </div>
  </article>`;
}

function renderBookings() {
  get("customer-account-label").textContent = user ? "Profil" : "Masuk";
  const activeList = get("my-booking-list");
  if (!activeList) return;
  get("my-booking-status").textContent = bookingError || (bookingLoaded ? "" : "Memuat booking…");
  const active = [];
  const history = [];
  for (const booking of bookings) {
    if (bookingMasihAktif(booking)) active.push(renderBookingCard(booking, false));
    else history.push(renderBookingCard(booking, true));
  }
  const showEmpty = bookingLoaded && !bookingError;
  if (showEmpty && !active.length && !history.length) {
    active.push('<div class="booking-empty"><strong>Belum ada booking aktif</strong><button type="button" class="primary-button" data-back-to-catalog="available">Lihat kamar</button></div>');
  }
  activeList.innerHTML = active.join("") || (showEmpty ? '<p class="form-hint">Belum ada booking aktif.</p>' : "");
  get("my-booking-history-list").innerHTML = history.join("") || (showEmpty ? '<p class="form-hint">Belum ada riwayat booking.</p>' : "");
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
  let availabilityChanged = false;
  if (rooms.status === "fulfilled") {
    const nextCatalog = rooms.value.map((room) => ({ ...room, photoUrls: catalogPhotos(room) }))
      .filter((room) => room.photoUrls.length);
    availabilityChanged = catalog.length !== nextCatalog.length || nextCatalog.some((room, index) =>
      room.id !== catalog[index].id || room.tersedia !== catalog[index].tersedia);
    catalog = nextCatalog;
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
    if (changed || availabilityChanged) renderBookings();
  } else {
    bookingError = personal.reason.message || "Booking belum dapat dimuat.";
    renderBookings();
  }
}

function openProfile() {
  if (!user) return;
  const active = bookings.filter(bookingMasihAktif).length;
  openCustomerProfile(user, { total: bookings.length, active, onBookings: openMyBookings });
}

function openMyBookings() {
  if (!user) return;
  openModal({
    title: "Booking Saya",
    maxWidthClass: "max-w-2xl",
    bodyHtml: `<div class="customer-bookings">
      <p id="my-booking-status" class="form-hint" role="status"></p>
      <section class="customer-booking-section" aria-labelledby="active-bookings-title">
        <h3 id="active-bookings-title">Booking aktif</h3>
        <div id="my-booking-list" class="booking-list"></div>
      </section>
      <section class="customer-booking-section" aria-labelledby="booking-history-title">
        <h3 id="booking-history-title">Riwayat booking</h3>
        <div id="my-booking-history-list" class="booking-list"></div>
      </section>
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

function renderFacilities(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";

  const markers = [...text.matchAll(/(?:^|\s)(\d+)[.)]\s+/g)];
  const ordered = markers.length > 0 && markers[0].index === 0
    && markers.every((marker, index) => Number(marker[1]) === index + 1);
  const items = ordered
    ? markers.map((marker, index) => text.slice(marker.index + marker[0].length, markers[index + 1]?.index).trim())
    : text.split(/\r\n?|\n/).map((line) => line.trim().replace(/^[-*•]\s+/, "")).filter(Boolean);
  const tag = ordered ? "ol" : "ul";
  const content = ordered || items.length > 1
    ? `<${tag} class="catalog-facility-list">${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</${tag}>`
    : `<p>${escapeHtml(items[0] || text)}</p>`;

  return `<section class="catalog-detail-section" aria-labelledby="catalog-facilities-title">
    <h3 id="catalog-facilities-title">Fasilitas</h3>
    ${content}
  </section>`;
}

function openDetail(room) {
  openModal({
    title: room.nomor_kamar,
    bodyHtml: `
      <div class="catalog-gallery">${room.photoUrls.map((url, index) =>
        `<a href="${escapeHtml(url)}" target="_blank" rel="noopener"><img src="${escapeHtml(url)}" alt="Foto kamar ${index + 1}"></a>`).join("")}</div>
      ${room.foto_ilustrasi ? '<p class="form-hint">Foto ilustrasi sementara</p>' : ""}
      <section class="catalog-detail-section" aria-label="Informasi sewa">
        <p class="catalog-rate"><strong>${formatRupiah(room.harga_sewa)}</strong> <span>/ bulan</span></p>
        <p class="catalog-room-meta">${escapeHtml(room.tipe)}${room.lantai ? ` · Lantai ${escapeHtml(room.lantai)}` : ""}</p>
      </section>
      ${renderFacilities(room.fasilitas)}`,
    footerHtml: room.tersedia ? `<button type="button" class="primary-button" data-book="${escapeHtml(room.id)}">Booking</button>` : ""
  });
}

function openBooking(room, previousBooking) {
  if (!user) {
    requestLogin(room);
    return;
  }
  const today = hariBooking();
  const form = openFormModal({
    title: `Booking ${room.nomor_kamar}`,
    fieldsHtml: `
      <label class="lease-field">Nama lengkap <input name="nama" maxlength="100" value="${escapeHtml(previousBooking?.nama)}" required></label>
      <label class="lease-field">WhatsApp <input name="whatsapp" inputmode="tel" maxlength="14" pattern="[0-9]{10,14}" value="${escapeHtml(previousBooking?.whatsapp)}" required></label>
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
    onCancel: previousBooking ? openMyBookings : closeModal,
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

function openDeleteBookingHistory(booking) {
  const form = openFormModal({
    title: "Hapus riwayat booking",
    fieldsHtml: `<p>Hapus booking <strong>${escapeHtml(booking.nomor_kamar)}</strong> dari riwayat Anda?</p>
      <p class="form-hint">Pengelola masih dapat melihat catatan booking ini.</p>`,
    submitLabel: "Hapus riwayat",
    danger: true,
    onCancel: openMyBookings,
    save: async () => {
      await hapusRiwayatBooking(booking.id);
      bookings = bookings.filter((item) => item.id !== booking.id);
      afterBookingWrite(form);
    },
    successMessage: "Booking dihapus dari riwayat Anda."
  });
}

async function bootstrap() {
  try {
    const cloud = await initDatabaseService({ customer: true });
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
      const target = event.target.closest("[data-book],[data-detail],[data-proof],[data-cancel-booking],[data-retry-booking],[data-delete-booking-history],[data-back-to-catalog]");
      if (!target) return;
      if (target.hasAttribute("data-back-to-catalog")) return returnToCatalog(target.dataset.backToCatalog === "available");
      const { book, detail, proof, cancelBooking, retryBooking, deleteBookingHistory } = target.dataset;
      const room = catalog.find((item) => item.id === (book || detail));
      if (detail && room) openDetail(room);
      if (book && room?.tersedia) openBooking(room);
      const booking = bookings.find((item) => item.id === (proof || cancelBooking || retryBooking || deleteBookingHistory));
      if (!booking) return;
      if (deleteBookingHistory && !bookingMasihAktif(booking)) return openDeleteBookingHistory(booking);
      if (retryBooking) {
        const availableRoom = retryRoom(booking);
        return availableRoom ? openBooking(availableRoom, booking) : returnToCatalog(true);
      }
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
