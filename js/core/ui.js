/**
 * KOMPONEN ANTARMUKA UMUM (TOAST, MODAL, & NAVIGASI MENU) — KOST IKA
 */

import { state, MENU_META } from "./state.js";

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

  backdrop.classList.remove("hidden");
}

export function closeModal() {
  const backdrop = document.getElementById("modal-backdrop");
  if (backdrop) backdrop.classList.add("hidden");
}

export function switchMenu(menuKey, onAfterSwitch = null) {
  if (!MENU_META[menuKey]) return;
  state.activeMenu = menuKey;

  document.querySelectorAll(".nav-item[data-menu]").forEach((btn) => {
    if (btn.getAttribute("data-menu") === menuKey) {
      btn.classList.add("active");
    } else {
      btn.classList.remove("active");
    }
  });

  Object.keys(MENU_META).forEach((key) => {
    const sec = document.getElementById(`view-${key}`);
    if (sec) {
      if (key === menuKey) {
        sec.classList.remove("hidden");
      } else {
        sec.classList.add("hidden");
      }
    }
  });

  document.getElementById("page-title").textContent = MENU_META[menuKey].title;
  document.getElementById("page-subtitle").textContent = MENU_META[menuKey].subtitle;

  const sidebar = document.getElementById("sidebar-nav");
  if (window.innerWidth < 1024 && sidebar && !sidebar.classList.contains("hidden")) {
    sidebar.classList.add("hidden");
  }

  if (typeof onAfterSwitch === "function") {
    onAfterSwitch();
  }
}

