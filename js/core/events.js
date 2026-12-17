/**
 * PENGIKAT EVENT DOM & DELEGASI AKSI PENGGUNA — KOST IKA
 * Menangani submit form, filter pencarian, navigasi, dan aksi tabel/kartu.
 */

import { defaultLocalAdmin } from "../firebase-config.js";
import { state } from "./state.js";
import { showToast, openModal, closeModal, setMobileMenuOpen, switchMenu } from "./ui.js";
import { getTodayISO, addMonthsISO, escapeHtml } from "./utils.js";

import { loginAdmin, logoutAdmin } from "../services/auth-service.js";
import { generate12KamarAwal, simpanDataKamar } from "../services/kamar-service.js";
import { simpanDataPenghuni, hapusDataPenghuni } from "../services/penghuni-service.js";
import {
  catatTransaksiSewa,
  updateStatusPembayaran,
  simpanProfilKos
} from "../services/transaksi-service.js";

import { renderDasborView } from "../views/dasbor-view.js";
import { populateFormKamar, resetFormKamar } from "../views/kamar-view.js";
import {
  renderPenghuniView,
  populateFormPenghuni,
  resetFormPenghuni
} from "../views/penghuni-view.js";
import {
  setTransaksiMode,
  populateDropdownTransaksi,
  recalculateFormTransaksi,
  confirmCheckoutModal
} from "../views/transaksi-view.js";
import { renderLaporanView } from "../views/laporan-view.js";
import { openKwitansiPreviewAndPrint, printLaporanBulanan } from "../views/print-profil-view.js";

export function bindAppEvents(renderAllViews) {
  const loginForm = document.getElementById("login-form");
  const loginError = document.getElementById("login-error");

  loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.classList.add("hidden");
    const email = document.getElementById("login-email").value;
    const password = document.getElementById("login-password").value;

    try {
      await loginAdmin(email, password);
      showToast("Berhasil masuk ke Dasbor Pengelola Kost Ika.");
    } catch (err) {
      loginError.textContent =
        err.message || "Gagal masuk. Periksa kembali email dan password Anda.";
      loginError.classList.remove("hidden");
    }
  });

  document.getElementById("btn-fill-demo-login")?.addEventListener("click", () => {
    document.getElementById("login-email").value = defaultLocalAdmin.email;
    document.getElementById("login-password").value = defaultLocalAdmin.password;
    loginError?.classList.add("hidden");
  });

  const handleLogout = async () => {
    await logoutAdmin();
    showToast("Sesi login berhasil diakhiri.");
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

  const handleGenerate12Kamar = async () => {
    if (state.kamarList.length >= 12) {
      openModal({
        title: "Atur ulang detail 12 kamar",
        bodyHtml: `
          <p class="text-slate-700 leading-relaxed">
            Kembalikan lantai, tipe, fasilitas, dan tarif 12 kamar ke pengaturan awal?
          </p>
        `,
        footerHtml: `
          <button type="button" id="btn-cancel-gen12" class="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700">Batal</button>
          <button type="button" id="btn-confirm-gen12" class="rounded-lg bg-rose-600 px-4 py-2 text-xs font-medium text-white">Atur ulang detail</button>
        `
      });
      document.getElementById("btn-cancel-gen12")?.addEventListener("click", closeModal);
      document.getElementById("btn-confirm-gen12")?.addEventListener("click", async () => {
        await generate12KamarAwal(state.kamarList, true);
        closeModal();
        showToast("12 kamar awal berhasil diinisialisasi ulang.");
      });
      return;
    }

    await generate12KamarAwal(state.kamarList, false);
    showToast("12 Kamar Awal (Kamar 01 s.d. Kamar 12) berhasil dibuat.");
  };

  document.getElementById("btn-generate-12-kamar")?.addEventListener("click", handleGenerate12Kamar);
  document.getElementById("btn-dasbor-generate-kamar")?.addEventListener("click", handleGenerate12Kamar);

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

  const nikInput = document.getElementById("penghuni-nik");
  const waInput = document.getElementById("penghuni-wa");
  const profilWaInput = document.getElementById("profil-wa-pengelola");

  nikInput?.addEventListener("input", () => {
    nikInput.value = nikInput.value.replace(/\D/g, "").slice(0, 16);
    const counter = document.getElementById("nik-counter");
    if (counter) counter.textContent = `${nikInput.value.length}/16`;
  });
  waInput?.addEventListener("input", () => {
    waInput.value = waInput.value.replace(/\D/g, "").slice(0, 14);
  });
  profilWaInput?.addEventListener("input", () => {
    profilWaInput.value = profilWaInput.value.replace(/\D/g, "").slice(0, 14);
  });

  const openNewPenghuniForm = () => {
    resetFormPenghuni();
    document.getElementById("card-form-penghuni").classList.remove("hidden");
    document.getElementById("penghuni-nama").focus();
  };
  const closePenghuniForm = () => {
    resetFormPenghuni();
    document.getElementById("card-form-penghuni").classList.add("hidden");
    document.getElementById("btn-add-penghuni").focus();
  };
  document.getElementById("btn-add-penghuni").addEventListener("click", openNewPenghuniForm);
  document.getElementById("btn-reset-form-penghuni")?.addEventListener("click", closePenghuniForm);

  document.getElementById("form-penghuni")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const editId = document.getElementById("penghuni-edit-id").value || null;
    try {
      await simpanDataPenghuni(
        {
          nama_lengkap: document.getElementById("penghuni-nama").value,
          nik: document.getElementById("penghuni-nik").value,
          no_whatsapp: document.getElementById("penghuni-wa").value,
          asal_kota: document.getElementById("penghuni-kota").value,
          kontak_darurat: document.getElementById("penghuni-darurat").value
        },
        state.penghuniList,
        editId
      );
      closePenghuniForm();
      showToast(
        editId ? "Data identitas penghuni berhasil diperbarui." : "Penghuni baru berhasil ditambahkan."
      );
    } catch (err) {
      showToast(err.message || "Gagal menyimpan data penghuni.", "error");
    }
  });

  document.getElementById("penghuni-search-input")?.addEventListener("input", renderPenghuniView);
  document.getElementById("penghuni-filter-status")?.addEventListener("change", renderPenghuniView);

  document.getElementById("btn-mode-checkin")?.addEventListener("click", () => setTransaksiMode("checkin"));
  document
    .getElementById("btn-mode-perpanjang")
    ?.addEventListener("click", () => setTransaksiMode("perpanjang"));

  document.getElementById("btn-trx-goto-penghuni")?.addEventListener("click", () => {
    switchMenu("penghuni", renderAllViews);
    openNewPenghuniForm();
  });

  document.getElementById("trx-kamar")?.addEventListener("change", () => {
    if (state.trxMode === "perpanjang") {
      populateDropdownTransaksi(document.getElementById("trx-kamar").value);
    } else {
      recalculateFormTransaksi(true);
    }
  });

  document.getElementById("trx-tgl-mulai")?.addEventListener("change", () => recalculateFormTransaksi(true));
  document.getElementById("trx-tgl-akhir")?.addEventListener("change", () => recalculateFormTransaksi(true));

  document.querySelectorAll(".btn-quick-durasi").forEach((btn) => {
    btn.addEventListener("click", () => {
      const months = Number(btn.getAttribute("data-quick-months")) || 1;
      const startInput = document.getElementById("trx-tgl-mulai");
      const endInput = document.getElementById("trx-tgl-akhir");
      if (!startInput.value) startInput.value = getTodayISO();
      endInput.value = addMonthsISO(startInput.value, months);
      recalculateFormTransaksi(true);
    });
  });

  document.getElementById("form-transaksi")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await catatTransaksiSewa(
        {
          kamar_id: document.getElementById("trx-kamar").value,
          penghuni_id: document.getElementById("trx-penghuni").value,
          tgl_mulai: document.getElementById("trx-tgl-mulai").value,
          tgl_akhir: document.getElementById("trx-tgl-akhir").value,
          nominal_bayar: document.getElementById("trx-nominal").value,
          status_bayar: document.getElementById("trx-status-bayar").value
        },
        {
          kamarList: state.kamarList,
          penghuniList: state.penghuniList,
          transaksiList: state.transaksiList
        }
      );
      showToast("Transaksi sewa berhasil disimpan dan status kamar diperbarui otomatis.");
    } catch (err) {
      showToast(err.message || "Gagal mencatat transaksi sewa.", "error");
    }
  });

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
      switchMenu("transaksi", renderAllViews);
      setTransaksiMode("checkin", target.getAttribute("data-kamar-id"), null);
    } else if (action === "quick-perpanjang") {
      switchMenu("transaksi", renderAllViews);
      setTransaksiMode("perpanjang", target.getAttribute("data-kamar-id"), null);
    } else if (action === "quick-checkout") {
      confirmCheckoutModal(target.getAttribute("data-kamar-id"));
    } else if (action === "jump-edit-kamar") {
      switchMenu("kamar", renderAllViews);
      populateFormKamar(target.getAttribute("data-kamar-id"));
    } else if (action === "edit-kamar") {
      populateFormKamar(target.getAttribute("data-kamar-id"));
    } else if (action === "edit-penghuni") {
      populateFormPenghuni(target.getAttribute("data-penghuni-id"));
    } else if (action === "assign-kamar-penghuni") {
      switchMenu("transaksi", renderAllViews);
      setTransaksiMode("checkin", null, target.getAttribute("data-penghuni-id"));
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
      try {
        await updateStatusPembayaran(target.getAttribute("data-trx-id"), "Lunas");
        showToast("Status pembayaran berhasil diperbarui menjadi Lunas.");
      } catch {
        showToast("Gagal memperbarui status pembayaran.", "error");
      }
    } else if (action === "cetak-kwitansi") {
      openKwitansiPreviewAndPrint(target.getAttribute("data-trx-id"));
    }
  });
}

