/**
 * ENTRY POINT & BOOTSTRAPPER UTAMA — KOST IKA
 * Menginisialisasi layanan basis data, autentikasi, langganan real-time, dan render view.
 */

import { state } from "./core/state.js";
import { setMobileMenuOpen, switchMenu } from "./core/ui.js";
import { formatTanggalLengkap, getTodayISO } from "./core/utils.js";
import { bindAppEvents } from "./core/events.js";

import { initDatabaseService } from "./services/firebase-client.js";
import { subscribeAuthState } from "./services/auth-service.js";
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
  if (emailEl1) emailEl1.textContent = user.email || "admin@kostika.com";
  if (emailEl2) emailEl2.textContent = user.email || "admin@kostika.com";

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
    onProfil: (profil) => {
      state.profilKos = profil;
      renderProfilIdentity();
    }
  });

  switchMenu(state.activeMenu || "dasbor", renderAllViews);
}

async function bootstrap() {
  const { mode } = await initDatabaseService();

  const loginStorageBadge = document.getElementById("login-storage-badge");
  const loginLocalCreds = document.getElementById("login-local-credentials");
  const sidebarDbMode = document.getElementById("sidebar-db-mode");

  if (mode === "firebase") {
    if (loginStorageBadge) {
      loginStorageBadge.textContent = "Penyimpanan cloud";
      loginStorageBadge.className =
        "px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium";
    }
    if (loginLocalCreds) loginLocalCreds.classList.add("hidden");
    if (sidebarDbMode) sidebarDbMode.textContent = "Penyimpanan cloud";
  } else {
    if (loginStorageBadge) loginStorageBadge.textContent = "Mode demo lokal";
    if (sidebarDbMode) sidebarDbMode.textContent = "Mode demo lokal";
  }

  const headerDate = document.getElementById("header-current-date");
  if (headerDate) headerDate.textContent = formatTanggalLengkap(getTodayISO());

  initFilterPeriodeLaporan();
  bindAppEvents(renderAllViews);

  subscribeAuthState((user) => {
    state.user = user;
    if (user) {
      showAppView(user);
    } else {
      showLoginView();
    }
  });
}

document.addEventListener("DOMContentLoaded", bootstrap);
