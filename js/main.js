/**
 * ENTRY POINT & BOOTSTRAPPER UTAMA — KOST IKA
 * Menginisialisasi layanan basis data, autentikasi, langganan real-time, dan render view.
 */

import { state } from "./core/state.js?v=18";
import { resetModal, setMobileMenuOpen, switchMenu } from "./core/ui.js?v=18";
import { formatTanggalLengkap, getTodayISO, hariBooking } from "./core/utils.js?v=19";
import { bindAppEvents } from "./core/events.js?v=19";

import { initDatabaseService } from "./services/database-client.js?v=19";
import { DEFAULT_PROFIL_KOS } from "./services/local-storage.js?v=18";
import { needsLocalAdminSetup, subscribeAuthState } from "./services/auth-service.js?v=19";
import { subscribeAllCollections } from "./services/realtime-service.js?v=19";

import { renderSidebarBadges, renderDasborView } from "./views/dasbor-view.js?v=19";
import { renderKamarView } from "./views/kamar-view.js?v=19";
import { renderPenghuniView } from "./views/penghuni-view.js?v=19";
import { initFilterPeriodeLaporan, renderLaporanView } from "./views/laporan-view.js?v=19";
import { renderProfilIdentity } from "./views/print-profil-view.js?v=19";
import { renderBookingAdmin } from "./views/booking-admin.js?v=19";
import { renderRekeningKos } from "./views/edit-modals.js?v=19";

let dataReady = false;

function setDataStatus(message) {
  const status = document.getElementById("data-status");
  status.textContent = message;
  status.classList.toggle("hidden", !message);
}

function renderDataViews() {
  renderSidebarBadges();
  renderDasborView();
  renderKamarView();
  renderPenghuniView();
  renderLaporanView();
  renderBookingAdmin();
  renderRekeningKos();
}

export function renderAllViews() {
  if (dataReady) renderDataViews();
}

function showLoginView() {
  dataReady = false;
  const setup = needsLocalAdminSetup();
  document.getElementById("login-heading").textContent = setup ? "Buat akun pengelola lokal" : "Masuk sebagai pengelola";
  document.getElementById("login-identifier-label").textContent = setup ? "Email pengelola" : "Username atau email";
  document.getElementById("login-email").type = setup ? "email" : "text";
  document.getElementById("login-help").textContent = setup
    ? "Buat akun untuk laptop ini. Kata sandi minimal 8 karakter."
    : "Kelola kamar, penghuni, dan masa sewa.";
  document.getElementById("login-password").autocomplete = setup ? "new-password" : "current-password";
  document.getElementById("login-submit-btn").textContent = setup ? "Buat akun dan masuk" : "Masuk";
  document.getElementById("login-submit-btn").disabled = false;
  setMobileMenuOpen(false);
  if (state.unsubscribeData) {
    state.unsubscribeData();
    state.unsubscribeData = null;
  }
  document.getElementById("app-view").classList.add("hidden");
  Object.assign(state, {
    kamarList: [], penghuniList: [], transaksiList: [], bookingList: [],
    profilKos: { ...DEFAULT_PROFIL_KOS }, rekeningKos: null
  });
  for (const id of ["sidebar-admin-email", "profil-admin-email", "print-area"]) {
    document.getElementById(id).replaceChildren();
  }
  resetModal();
  renderDataViews();
  renderProfilIdentity();
  document.getElementById("login-view").classList.remove("hidden");
}

function showAppView(user) {
  document.getElementById("login-view").classList.add("hidden");
  const appView = document.getElementById("app-view");
  appView.classList.remove("hidden");
  appView.dataset.loading = "true";
  dataReady = false;
  document.getElementById("nav-badge-kamar").textContent = "—";
  document.getElementById("nav-badge-penghuni").textContent = "—";
  document.getElementById("nav-badge-jatuh-tempo").classList.add("hidden");
  setDataStatus("Memuat data kamar, penghuni, dan transaksi…");

  const emailEl1 = document.getElementById("sidebar-admin-email");
  const emailEl2 = document.getElementById("profil-admin-email");
  if (emailEl1) emailEl1.textContent = user.email || "—";
  if (emailEl2) emailEl2.textContent = user.email || "—";

  if (state.unsubscribeData) {
    state.unsubscribeData();
  }

  let previous = "";
  state.unsubscribeData = subscribeAllCollections({
    onSnapshot: (snapshot) => {
      const current = hariBooking() + JSON.stringify(snapshot);
      setDataStatus("");
      delete appView.dataset.loading;
      if (current === previous) return;

      const refreshProfile = !dataReady || JSON.stringify(snapshot.profilKos) !== JSON.stringify(state.profilKos);
      previous = current;
      Object.assign(state, snapshot);
      dataReady = true;
      renderAllViews();
      if (refreshProfile) renderProfilIdentity();
    },
    onError: (error) => {
      console.error("Gagal memuat data kos.", error);
      setDataStatus(dataReady
        ? "Pembaruan tertunda. Data terakhir masih ditampilkan."
        : "Data kos gagal dimuat. Sistem akan mencoba lagi.");
    }
  });

  switchMenu(state.activeMenu || "dasbor", renderAllViews);
}

export async function bootstrap() {
  const { mode } = await initDatabaseService();
  document.getElementById("link-login-katalog").hidden = mode === "local";
  document.getElementById("dasbor-filter-dipesan").hidden = mode === "local";

  const headerDate = document.getElementById("header-current-date");
  if (headerDate) headerDate.textContent = formatTanggalLengkap(getTodayISO());

  initFilterPeriodeLaporan();
  bindAppEvents(renderAllViews);
  showLoginView();

  subscribeAuthState((user) => {
    if (user && state.user?.uid === user.uid) return;
    state.user = user;
    if (user) {
      showAppView(user);
    } else {
      showLoginView();
    }
  });
}
