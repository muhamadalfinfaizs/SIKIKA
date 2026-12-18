import { closeModal, openFormModal, openModal, showToast } from "./core/ui.js?v=7";
import { addMonthsISO, escapeHtml, formatRupiah, formatTanggal, getTodayISO } from "./core/utils.js?v=7";
import {
  ajukanBooking, batalkanBooking, muatBooking, muatKatalog, photoUrl, unggahBukti
} from "./services/booking-service.js?v=7";
import { cloudResult, getCloudClient, initDatabaseService } from "./services/database-client.js?v=7";

const get = (id) => document.getElementById(id);
let catalog = [];
let bookings = [];
let user = null;
let requestVersion = 0;

function renderCatalog() {
  const rooms = get("catalog-filter").value === "open" ? catalog.filter((room) => room.tersedia) : catalog;
  get("catalog-status").textContent = rooms.length ? "" : "Belum ada kamar yang sesuai.";
  get("catalog-rooms").innerHTML = rooms.map((room) => {
    const path = room.foto_paths?.map(photoUrl).find(Boolean);
    const name = escapeHtml(room.nomor_kamar);
    const id = escapeHtml(room.id);
    return `<article class="catalog-card">
      ${path ? `<img class="catalog-photo" src="${escapeHtml(path)}" loading="lazy" alt="Foto ${name}">`
        : '<div class="catalog-photo catalog-photo-empty">Foto belum tersedia</div>'}
      <div class="catalog-card-body">
        <span class="catalog-status ${room.tersedia ? "is-open" : ""}">${room.tersedia ? "Tersedia" : "Tidak tersedia"}</span>
        <h2>${name}</h2><p>${escapeHtml(room.tipe)}${room.lantai ? ` · Lantai ${escapeHtml(room.lantai)}` : ""}</p>
        <p><strong>${formatRupiah(room.harga_sewa)}</strong> / bulan</p>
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
  get("my-booking-link").classList.toggle("hidden", !user);
  get("customer-account").textContent = user ? "Keluar" : "Masuk";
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

function openAuth({ room, signUp = false } = {}) {
  openFormModal({
    title: signUp ? "Buat akun pelanggan" : "Masuk pelanggan",
    fieldsHtml: `
      <label class="lease-field">Email <input type="email" name="email" autocomplete="email" required></label>
      <label class="lease-field">Kata sandi <input type="password" name="password" minlength="6"
        autocomplete="${signUp ? "new-password" : "current-password"}" required></label>
      <button type="button" id="switch-customer-auth" class="secondary-button">${signUp ? "Sudah punya akun? Masuk" : "Buat akun pelanggan"}</button>`,
    submitLabel: signUp ? "Daftar" : "Masuk",
    save: async ({ email, password }) => {
      const auth = getCloudClient().auth;
      const data = await cloudResult(signUp
        ? auth.signUp({ email, password, options: { emailRedirectTo: new URL("./katalog.html", location.href).href } })
        : auth.signInWithPassword({ email, password }));
      if (data.session) {
        user = data.session.user;
        renderBookings();
        if (room) openBooking(room);
      }
    },
    successMessage: signUp ? "Pendaftaran dikirim. Periksa email untuk konfirmasi jika diminta." : "Anda sudah masuk."
  });
  get("switch-customer-auth").addEventListener("click", () => openAuth({ room, signUp: !signUp }));
}

function openDetail(room) {
  const gallery = (room.foto_paths || []).map(photoUrl).filter(Boolean);
  openModal({
    title: room.nomor_kamar,
    bodyHtml: `
      ${gallery.length ? `<div class="catalog-gallery">${gallery.map((url, index) =>
        `<a href="${escapeHtml(url)}" target="_blank" rel="noopener"><img src="${escapeHtml(url)}" alt="Foto kamar ${index + 1}"></a>`).join("")}</div>`
        : '<p>Foto belum tersedia.</p>'}
      <p><strong>${formatRupiah(room.harga_sewa)} / bulan</strong></p>
      <p>${escapeHtml(room.tipe)}${room.lantai ? ` · Lantai ${escapeHtml(room.lantai)}` : ""}</p>
      <p>${escapeHtml(room.fasilitas)}</p>`,
    footerHtml: room.tersedia ? `<button type="button" class="primary-button" data-book="${escapeHtml(room.id)}">Booking</button>` : ""
  });
}

function openBooking(room) {
  if (!user) {
    openAuth({ room });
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
    user = session?.user ?? null;
    await refresh();
    cloud.auth.onAuthStateChange((_event, next) => {
      if (user?.id === next?.user.id) return;
      user = next?.user ?? null;
      bookings = [];
      renderBookings();
      setTimeout(refresh, 0);
    });
    get("catalog-filter").addEventListener("change", renderCatalog);
    get("refresh-bookings").addEventListener("click", refresh);
    get("customer-account").addEventListener("click", async () => {
      if (!user) return openAuth();
      try { await cloudResult(cloud.auth.signOut({ scope: "local" })); }
      catch (err) { showToast(err.message, "error"); }
    });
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

void bootstrap();
