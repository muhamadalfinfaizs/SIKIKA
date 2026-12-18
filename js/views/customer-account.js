import { closeModal, openFormModal, openModal } from "../core/ui.js?v=17";
import { escapeHtml, formatTanggalLengkap } from "../core/utils.js?v=17";
import { resolveCustomerUser, signInCustomer } from "../services/auth-service.js?v=17";
import { cloudResult, getCloudClient } from "../services/database-client.js?v=17";

export function openCustomerAuth({ roomName, onSignedIn, signUp = false, identifier = "" }) {
  const emailHint = identifier.includes("@") ? identifier : "";
  const usernameHint = emailHint ? "" : identifier;
  const form = openFormModal({
    title: signUp ? "Buat akun pelanggan" : "Masuk ke SIKIKA",
    fieldsHtml: `
      <div class="customer-auth-fields">
        <p>${roomName ? `${signUp ? "Buat akun" : "Masuk dengan akunmu"} untuk booking ${escapeHtml(roomName)}.`
          : "Gunakan akun pelanggan untuk mengajukan dan memantau booking."}</p>
        <div class="customer-auth-switch" role="group" aria-label="Akun pelanggan">
          <button type="button" data-auth-mode="login" aria-pressed="${!signUp}">Masuk</button>
          <button type="button" data-auth-mode="signup" aria-pressed="${signUp}">Daftar</button>
        </div>
        ${signUp ? `
          <label class="lease-field">Username
            <input name="username" autocomplete="username" pattern="[A-Za-z0-9_]{3,30}" minlength="3" maxlength="30"
              autocapitalize="none" spellcheck="false" value="${escapeHtml(usernameHint)}" required>
            <span class="form-hint">3–30 huruf, angka, atau garis bawah.</span>
          </label>
          <label class="lease-field">Email
            <input type="email" name="email" autocomplete="email" placeholder="nama@email.com" value="${escapeHtml(emailHint)}" required>
          </label>` : `
          <label class="lease-field">Username atau email
            <input name="identifier" autocomplete="username" autocapitalize="none" spellcheck="false"
              value="${escapeHtml(identifier)}" required>
          </label>`}
        <div class="lease-field">
          <label for="customer-password">Kata sandi</label>
          <div class="customer-password">
            <input type="password" id="customer-password" name="password" ${signUp ? 'minlength="6"' : ""}
              autocomplete="${signUp ? "new-password" : "current-password"}"${signUp ? ' aria-describedby="customer-password-hint"' : ""} required>
            <button type="button" id="toggle-customer-password" aria-controls="customer-password" aria-pressed="false">Lihat</button>
          </div>
          ${signUp ? '<span class="form-hint" id="customer-password-hint">Minimal 6 karakter.</span>' : ""}
        </div>
      </div>`,
    submitLabel: signUp ? "Buat akun" : "Masuk",
    save: async ({ email, username, identifier: loginId, password }) => {
      if (signUp && username.trim().toLowerCase() === "admin") throw new Error("Username Admin dicadangkan untuk pengelola.");
      const auth = getCloudClient().auth;
      const result = await (signUp
        ? auth.signUp({
          email: email.trim(), password,
          options: { data: { username: username.trim() }, emailRedirectTo: new URL("./katalog.html", location.href).href }
        })
        : signInCustomer(loginId.trim(), password));
      if (result.error?.code === "invalid_credentials") throw new Error("Username, email, atau kata sandi salah.");
      if (result.error?.code === "email_not_confirmed") throw new Error("Konfirmasi email sebelum masuk.");
      if (result.error?.code === "over_request_rate_limit") throw new Error("Terlalu banyak percobaan masuk. Coba lagi nanti.");
      if (signUp && result.error?.code === "unexpected_failure") {
        throw new Error("Pendaftaran belum berhasil. Coba lagi atau gunakan username lain.");
      }
      const data = await cloudResult(result);
      if (data.session) {
        let customer;
        try {
          customer = await resolveCustomerUser(data.session);
          if (!customer) throw new Error("Akun pengelola hanya bisa masuk dari halaman pengelola.");
        } catch (err) {
          await auth.signOut({ scope: "local" });
          throw err;
        }
        if (form.isConnected && form.closest("dialog")?.open) onSignedIn(customer);
      } else if (signUp) openConfirmation(email, { roomName, onSignedIn });
    },
    successMessage: signUp ? "Pendaftaran diterima." : "Berhasil masuk."
  });

  const submit = document.querySelector('button[form="modal-form"]');
  form.querySelector(".customer-auth-switch").addEventListener("click", (event) => {
    const mode = event.target.closest("[data-auth-mode]")?.dataset.authMode;
    if (!mode || (mode === "signup") === signUp || submit.disabled) return;
    const current = signUp ? form.elements.email.value || form.elements.username.value : form.elements.identifier.value;
    openCustomerAuth({ roomName, onSignedIn, signUp: mode === "signup", identifier: current });
  });
  form.querySelector("#toggle-customer-password").addEventListener("click", (event) => {
    const password = form.elements.password;
    const visible = password.type === "password";
    password.type = visible ? "text" : "password";
    event.currentTarget.textContent = visible ? "Sembunyikan" : "Lihat";
    event.currentTarget.setAttribute("aria-pressed", String(visible));
  });
}

function openConfirmation(email, options) {
  openModal({
    title: "Konfirmasi email",
    bodyHtml: `<p class="customer-confirmation">Buka tautan konfirmasi yang dikirim ke <strong>${escapeHtml(email)}</strong>. Setelah itu kamu bisa masuk untuk melanjutkan booking.</p>`,
    footerHtml: '<button type="button" id="return-customer-login" class="primary-button">Kembali ke masuk</button>'
  });
  document.getElementById("return-customer-login").addEventListener("click", () => openCustomerAuth({ ...options, identifier: email }));
}

export function openCustomerProfile(user, { total, active, onBookings }) {
  const username = String(user.user_metadata?.username ?? "").trim();
  const accountName = String(user.user_metadata?.full_name || user.user_metadata?.display_name || username || "Pelanggan").trim();
  const joined = user.created_at && formatTanggalLengkap(user.created_at.slice(0, 10));
  openModal({
    title: "Profil Saya",
    bodyHtml: `
      <div class="customer-profile">
        <div class="profile-identity">
          <span class="customer-avatar" aria-hidden="true">${escapeHtml((accountName || "P").slice(0, 1).toUpperCase())}</span>
          <div><strong>${escapeHtml(accountName)}</strong><span>Akun pelanggan</span></div>
        </div>
        <dl class="profile-details">
          ${username ? `<div><dt>Username</dt><dd>${escapeHtml(username)}</dd></div>` : ""}
          <div><dt>Email</dt><dd>${escapeHtml(user.email)}</dd></div>
          ${joined ? `<div><dt>Bergabung</dt><dd>${escapeHtml(joined)}</dd></div>` : ""}
        </dl>
        <button type="button" id="profile-bookings" class="profile-booking-link">
          <span><strong>Booking Saya</strong><small>${total ? `${active} aktif · ${total} total` : "Belum ada booking"}</small></span>
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>
        </button>
      </div>
      <p id="customer-profile-error" class="modal-form-error hidden" role="alert"></p>`,
    footerHtml: '<button type="button" id="customer-logout" class="secondary-button checkout-button">Keluar</button>'
  });
  document.getElementById("profile-bookings").addEventListener("click", onBookings);
  const button = document.getElementById("customer-logout");
  const error = document.getElementById("customer-profile-error");
  button.addEventListener("click", async () => {
    button.disabled = true;
    error.classList.add("hidden");
    try {
      await cloudResult(getCloudClient().auth.signOut({ scope: "local" }));
      if (button.isConnected) closeModal();
    } catch (err) {
      error.textContent = err.message || "Sesi belum dapat diakhiri.";
      error.classList.remove("hidden");
    } finally {
      button.disabled = false;
    }
  });
}
