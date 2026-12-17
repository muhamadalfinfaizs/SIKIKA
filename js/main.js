/**
 * ENTRY POINT & BOOTSTRAPPER UTAMA — KOST IKA
 * Menginisialisasi layanan basis data, autentikasi, langganan real-time, dan render view.
 */

import { state } from "./core/state.js";
import { setMobileMenuOpen, showToast, switchMenu } from "./core/ui.js";
import { formatTanggalLengkap, getTodayISO } from "./core/utils.js";
import { bindAppEvents } from "./core/events.js";

import { hasCloudConfig, initDatabaseService } from "./services/database-client.js";
import { needsLocalAdminSetup, subscribeAuthState } from "./services/auth-service.js";
import { subscribeAllCollections } from "./services/realtime-service.js";

import { renderSidebarBadges, renderDasborView } from "./views/dasbor-view.js";
import { renderKamarView } from "./views/kamar-view.js";
import { renderPenghuniView } from "./views/penghuni-view.js";
import { renderTransaksiView } from "./views/transaksi-view.js";
import { initFilterPeriodeLaporan, renderLaporanView } from "./views/laporan-view.js";
import { renderProfilIdentity } from "./views/print-profil-view.js";

export function renderAllViews() {
  renderSidebarBadges();
  renderDasborView();
  renderKamarView();
  renderPenghuniView();
  renderTransaksiView();
  renderLaporanView();
}

function showLoginView() {
  const setup = needsLocalAdminSetup();
  document.getElementById("login-heading").textContent = setup ? "Buat akun pengelola lokal" : "Masuk sebagai pengelola";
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
  document.getElementById("login-view").classList.remove("hidden");
}

function showAppView(user) {
  document.getElementById("login-view").classList.add("hidden");
  document.getElementById("app-view").classList.remove("hidden");

  const emailEl1 = document.getElementById("sidebar-admin-email");
  const emailEl2 = document.getElementById("profil-admin-email");
  if (emailEl1) emailEl1.textContent = user.email || "—";
  if (emailEl2) emailEl2.textContent = user.email || "—";

  if (state.unsubscribeData) {
    state.unsubscribeData();
  }

  state.unsubscribeData = subscribeAllCollections({
    onKamar: (list) => {
      state.kamarList = list;
      renderAllViews();
    },
    onPenghuni: (list) => {
      state.penghuniList = list;
      renderAllViews();
    },
    onTransaksi: (list) => {
      state.transaksiList = list;
      renderAllViews();
    },
    onError: (err) => showToast(`Gagal memuat data Supabase. ${err.message}`, "error"),
    onProfil: (profil) => {
      state.profilKos = profil;
      renderProfilIdentity();
    }
  });

  switchMenu(state.activeMenu || "dasbor", renderAllViews);
}

async function bootstrap() {
  const localLink = document.getElementById("login-switch-mode");
  let mode;
  try {
    ({ mode } = await initDatabaseService());
  } catch (err) {
    const message = document.getElementById("login-error");
    message.textContent = err.message;
    message.classList.remove("hidden");
    document.getElementById("login-storage-badge").textContent = "Konfigurasi Supabase perlu diperiksa";
    localLink.classList.remove("hidden");
    return;
  }

  if (hasCloudConfig()) {
    const isCloud = mode === "supabase";
    localLink.href = isCloud ? "?mode=local" : location.pathname;
    localLink.textContent = isCloud ? "Buka mode lokal" : "Buka mode Supabase";
    localLink.classList.remove("hidden");
  }

  const storageMode = mode === "supabase" ? "Supabase" : "Penyimpanan lokal di browser ini";
  document.getElementById("login-storage-badge").textContent = storageMode;
  document.getElementById("sidebar-db-mode").textContent = storageMode;

  const headerDate = document.getElementById("header-current-date");
  if (headerDate) headerDate.textContent = formatTanggalLengkap(getTodayISO());

  initFilterPeriodeLaporan();
  bindAppEvents(renderAllViews);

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

document.addEventListener("DOMContentLoaded", bootstrap);
