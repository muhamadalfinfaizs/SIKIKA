/**
 * KOMPONEN ANTARMUKA UMUM (TOAST, MODAL, & NAVIGASI MENU) — KOST IKA
 */

import { state, MENU_META } from "./state.js?v=14";

export function showToast(message, type = "success") {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  const colorClasses =
    type === "error"
      ? "bg-rose-900 text-white border-rose-800"
      : type === "warning"
      ? "bg-amber-900 text-white border-amber-800"
      : "bg-slate-900 text-white border-slate-800";

  toast.className = `pointer-events-auto rounded-lg border px-4 py-3 text-xs font-medium shadow-lg transition-all duration-200 ${colorClasses}`;
  toast.textContent = message;

  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add("opacity-0", "translate-x-2");
    setTimeout(() => toast.remove(), 200);
  }, 3200);
}

export function openModal({ title, bodyHtml, footerHtml, maxWidthClass = "max-w-lg" }) {
  const backdrop = document.getElementById("modal-backdrop");
  const box = document.getElementById("modal-box");
  const titleEl = document.getElementById("modal-title");
  const bodyEl = document.getElementById("modal-body");
  const footerEl = document.getElementById("modal-footer");

  box.className = `bg-white border border-slate-200 rounded-xl shadow-xl w-full overflow-hidden ${maxWidthClass}`;
  titleEl.textContent = title || "Informasi";
  bodyEl.innerHTML = bodyHtml || "";
  footerEl.innerHTML = footerHtml || "";

  bodyEl.scrollTop = 0;
  if (!backdrop.open) {
    backdrop.showModal();
  } else {
    titleEl.tabIndex = -1;
    titleEl.focus({ preventScroll: true });
  }
}

export function closeModal() {
  const backdrop = document.getElementById("modal-backdrop");
  if (backdrop?.open) backdrop.close();
}

export function resetModal() {
  closeModal();
  for (const id of ["modal-title", "modal-body", "modal-footer"]) document.getElementById(id).replaceChildren();
}

export function openFormModal({ title, fieldsHtml, submitLabel, save, successMessage, wide = false, danger = false, onCancel = closeModal }) {
  openModal({
    title,
    bodyHtml: `
      <form id="modal-form" class="modal-form${wide ? " modal-form--split" : ""}">
        ${fieldsHtml}
        <p class="modal-form-error hidden" role="alert"></p>
      </form>`,
    footerHtml: `
      <button type="button" class="secondary-button" data-modal-cancel>Batal</button>
      <button type="submit" form="modal-form" class="${danger ? "secondary-button checkout-button" : "primary-button"}">${submitLabel}</button>`
  });

  const dialog = document.getElementById("modal-backdrop");
  const form = dialog.querySelector("#modal-form");
  const submit = dialog.querySelector('[form="modal-form"]');
  const error = form.querySelector('[role="alert"]');
  dialog.querySelector("[data-modal-cancel]").addEventListener("click", onCancel);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    error.classList.add("hidden");
    try {
      await save(Object.fromEntries(new FormData(form)));
      if (form.isConnected) closeModal();
      showToast(successMessage);
    } catch (err) {
      error.textContent = err.message || "Gagal menyimpan perubahan.";
      error.classList.remove("hidden");
      error.scrollIntoView({ block: "nearest" });
    } finally {
      submit.disabled = false;
    }
  });
  form.querySelector('input:not([type="hidden"]), select, textarea')?.focus();
  return form;
}

export function setMobileMenuOpen(isOpen) {
  const sidebar = document.getElementById("sidebar-nav");
  const button = document.getElementById("btn-mobile-menu");
  sidebar.classList.toggle("is-open", isOpen);
  button.setAttribute("aria-expanded", String(isOpen));
}

export function switchMenu(menuKey, onAfterSwitch = null) {
  if (!MENU_META[menuKey]) return;
  state.activeMenu = menuKey;

  document.querySelectorAll(".nav-item[data-menu]").forEach((btn) => {
    const active = btn.dataset.menu === menuKey;
    btn.classList.toggle("active", active);
    if (active) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });

  Object.keys(MENU_META).forEach((key) => {
    document.getElementById(`view-${key}`)?.classList.toggle("hidden", key !== menuKey);
  });

  const heading = document.getElementById("page-title");
  heading.textContent = MENU_META[menuKey].title;
  document.getElementById("page-subtitle").textContent = MENU_META[menuKey].subtitle;
  setMobileMenuOpen(false);
  onAfterSwitch?.();
  window.scrollTo(0, 0);
  heading.focus({ preventScroll: true });
}
