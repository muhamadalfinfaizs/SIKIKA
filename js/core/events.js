/**
 * PENGIKAT EVENT DOM & DELEGASI AKSI PENGGUNA — KOST IKA
 * Menangani submit form, filter pencarian, navigasi, dan aksi tabel/kartu.
 */

import { state } from "./state.js?v=6";
import { showToast, openModal, closeModal, setMobileMenuOpen, switchMenu } from "./ui.js?v=6";
import { escapeHtml } from "./utils.js?v=6";

import { loginAdmin, logoutAdmin } from "../services/auth-service.js?v=6";
import { simpanDataKamar } from "../services/kamar-service.js?v=6";
import { hapusDataPenghuni } from "../services/penghuni-service.js?v=6";
import {
  updateStatusPembayaran,
  simpanProfilKos
} from "../services/transaksi-service.js?v=6";

import { renderDasborView } from "../views/dasbor-view.js?v=6";
import { populateFormKamar, resetFormKamar } from "../views/kamar-view.js?v=6";
import { renderPenghuniView } from "../views/penghuni-view.js?v=6";
import {
  confirmCheckoutModal,
  openCheckinModal,
  openEditPenghuniModal,
  openKelolaSewaModal,
  openPerpanjangModal
} from "../views/sewa-modal.js?v=6";
import { renderLaporanView } from "../views/laporan-view.js?v=6";
import { openKwitansiPreviewAndPrint, printLaporanBulanan } from "../views/print-profil-view.js?v=6";

export function bindAppEvents(renderAllViews) {
  const loginForm = document.getElementById("login-form");
  const loginError = document.getElementById("login-error");
  const loginButton = document.getElementById("login-submit-btn");

  loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (loginButton.disabled) return;
    loginButton.disabled = true;
    loginError.classList.add("hidden");
    const email = document.getElementById("login-email").value;
    const password = document.getElementById("login-password").value;

    try {
      await loginAdmin(email, password);
      document.getElementById("login-password").value = "";
      showToast("Berhasil masuk ke SIKIKA.");
    } catch (err) {
      loginError.textContent =
        err.message || "Gagal masuk. Periksa kembali email dan password Anda.";
      loginError.classList.remove("hidden");
    } finally {
      loginButton.disabled = false;
    }
  });

  const handleLogout = async () => {
    try {
      await logoutAdmin();
      showToast("Sesi login berhasil diakhiri.");
    } catch (err) {
      showToast(err.message || "Gagal keluar.", "error");
    }
  };
  document.getElementById("btn-sidebar-logout")?.addEventListener("click", handleLogout);
  document.getElementById("btn-page-logout")?.addEventListener("click", handleLogout);

  document.querySelectorAll(".nav-item[data-menu]").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchMenu(btn.getAttribute("data-menu"), renderAllViews);
    });
  });

  const mobileMenu = document.getElementById("btn-mobile-menu");
  const sidebar = document.getElementById("sidebar-nav");
  mobileMenu.addEventListener("click", () => {
    const isOpen = mobileMenu.getAttribute("aria-expanded") === "true";
    setMobileMenuOpen(!isOpen);
    if (!isOpen) sidebar.querySelector('[aria-current="page"]')?.focus();
  });
  document.addEventListener("click", (event) => {
    if (!sidebar.contains(event.target) && !mobileMenu.contains(event.target)) setMobileMenuOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && mobileMenu.getAttribute("aria-expanded") === "true") {
      setMobileMenuOpen(false);
      mobileMenu.focus();
    }
  });
  window.matchMedia("(min-width: 1024px)").addEventListener("change", () => setMobileMenuOpen(false));

  const reminders = document.getElementById("panel-jatuh-tempo");
  const desktopDashboard = window.matchMedia("(min-width: 1160px)");
  reminders.open = desktopDashboard.matches;
  desktopDashboard.addEventListener("change", (event) => { reminders.open = event.matches; });

  document.getElementById("btn-modal-close")?.addEventListener("click", closeModal);
  document.getElementById("modal-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") closeModal();
  });

  document.getElementById("dasbor-search-input")?.addEventListener("input", renderDasborView);
  document.getElementById("dasbor-filter-status")?.addEventListener("change", renderDasborView);

  document.getElementById("btn-open-form-kamar")?.addEventListener("click", () => {
    resetFormKamar();
    document.getElementById("card-form-kamar").classList.remove("hidden");
    document.getElementById("kamar-nomor").focus();
  });
  const closeKamarForm = () => {
    resetFormKamar();
    document.getElementById("card-form-kamar").classList.add("hidden");
    document.getElementById("page-title").focus();
  };
  document.getElementById("btn-reset-form-kamar")?.addEventListener("click", closeKamarForm);

  document.getElementById("form-kamar")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const editId = document.getElementById("kamar-edit-id").value || null;
    try {
      await simpanDataKamar(
        {
          nomor_kamar: document.getElementById("kamar-nomor").value,
          lantai: document.getElementById("kamar-lantai").value,
          tipe: document.getElementById("kamar-tipe").value,
          harga_sewa: document.getElementById("kamar-harga").value,
          fasilitas: document.getElementById("kamar-fasilitas").value
        },
        state.kamarList,
        editId
      );
      closeKamarForm();
      showToast(editId ? "Data kamar berhasil diperbarui." : "Kamar baru berhasil disimpan.");
    } catch (err) {
      showToast(err.message || "Gagal menyimpan data kamar.", "error");
    }
  });

  const profilWaInput = document.getElementById("profil-wa-pengelola");
  profilWaInput?.addEventListener("input", () => {
    profilWaInput.value = profilWaInput.value.replace(/\D/g, "").slice(0, 14);
  });

  document.getElementById("btn-add-penghuni")?.addEventListener("click", () => openCheckinModal());
  document.getElementById("penghuni-search-input")?.addEventListener("input", renderPenghuniView);
  document.getElementById("penghuni-filter-status")?.addEventListener("change", renderPenghuniView);

  document.getElementById("laporan-filter-bulan")?.addEventListener("change", renderLaporanView);
  document.getElementById("laporan-filter-tahun")?.addEventListener("change", renderLaporanView);
  document.getElementById("riwayat-filter-kamar")?.addEventListener("change", renderLaporanView);
  document.getElementById("riwayat-filter-status")?.addEventListener("change", renderLaporanView);
  document.getElementById("btn-cetak-laporan")?.addEventListener("click", printLaporanBulanan);

  document.getElementById("form-profil-kos")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await simpanProfilKos({
        nama_kos: document.getElementById("profil-nama-kos").value,
        nama_pengelola: document.getElementById("profil-nama-pengelola").value,
        no_whatsapp_pengelola: document.getElementById("profil-wa-pengelola").value,
        alamat_kos: document.getElementById("profil-alamat-kos").value
      });
      showToast("Profil pengelola kos berhasil diperbarui.");
    } catch (err) {
      showToast(err.message || "Gagal menyimpan profil kos.", "error");
    }
  });

  document.addEventListener("click", async (e) => {
    const target = e.target.closest("[data-action]");
    if (!target) return;
    const action = target.getAttribute("data-action");

    if (action === "quick-checkin") {
      openCheckinModal({ kamarId: target.dataset.kamarId });
    } else if (action === "quick-perpanjang") {
      openPerpanjangModal(target.dataset.kamarId);
    } else if (action === "kelola-sewa") {
      openKelolaSewaModal(target.dataset.kamarId);
    } else if (action === "quick-checkout") {
      confirmCheckoutModal(target.getAttribute("data-kamar-id"));
    } else if (action === "tambah-kamar") {
      switchMenu("kamar", renderAllViews);
      document.getElementById("btn-open-form-kamar")?.click();
    } else if (action === "jump-edit-kamar") {
      switchMenu("kamar", renderAllViews);
      populateFormKamar(target.getAttribute("data-kamar-id"));
    } else if (action === "edit-kamar") {
      populateFormKamar(target.getAttribute("data-kamar-id"));
    } else if (action === "edit-penghuni") {
      openEditPenghuniModal(target.dataset.penghuniId);
    } else if (action === "assign-kamar-penghuni") {
      openCheckinModal({ penghuniId: target.dataset.penghuniId });
    } else if (action === "hapus-penghuni") {
      const penghuniId = target.getAttribute("data-penghuni-id");
      const p = state.penghuniList.find((item) => item.id === penghuniId);
      if (!p) return;

      openModal({
        title: "Hapus Data Identitas Penghuni",
        bodyHtml: `<p class="text-slate-700">Apakah Anda yakin ingin menghapus data penghuni <strong>${escapeHtml(
          p.nama_lengkap
        )}</strong> (NIK: ${escapeHtml(p.nik)})?</p>`,
        footerHtml: `
          <button type="button" id="btn-cancel-del-p" class="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700">Batal</button>
          <button type="button" id="btn-confirm-del-p" class="rounded-lg bg-rose-600 px-4 py-2 text-xs font-medium text-white">Hapus Penghuni</button>
        `
      });
      document.getElementById("btn-cancel-del-p")?.addEventListener("click", closeModal);
      document.getElementById("btn-confirm-del-p")?.addEventListener("click", async () => {
        try {
          await hapusDataPenghuni(penghuniId, state.penghuniList);
          closeModal();
          showToast("Data penghuni berhasil dihapus.");
        } catch (err) {
          showToast(err.message || "Gagal menghapus penghuni.", "error");
        }
      });
    } else if (action === "set-lunas") {
      target.disabled = true;
      const modalError = target.closest("dialog")?.querySelector(".modal-form-error");
      try {
        await updateStatusPembayaran(target.dataset.trxId, "Lunas");
        if (modalError?.isConnected) closeModal();
        showToast("Pembayaran ditandai lunas.");
      } catch (err) {
        const message = err.message || "Gagal memperbarui pembayaran.";
        if (modalError?.isConnected) {
          modalError.textContent = message;
          modalError.classList.remove("hidden");
        } else {
          showToast(message, "error");
        }
      } finally {
        target.disabled = false;
      }
    } else if (action === "cetak-kwitansi") {
      openKwitansiPreviewAndPrint(target.getAttribute("data-trx-id"));
    }
  });
}

