import { closeModal, openFormModal, openModal } from "../core/ui.js?v=11";
import { escapeHtml } from "../core/utils.js?v=11";
import { resolveCustomerUser } from "../services/auth-service.js?v=11";
import { cloudResult, getCloudClient } from "../services/database-client.js?v=11";

export function openCustomerAuth({ roomName, onSignedIn, signUp = false, email = "" }) {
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
        <label class="lease-field">Email
          <input type="email" name="email" autocomplete="username" placeholder="nama@email.com" value="${escapeHtml(email)}" required>
        </label>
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
    save: async ({ email, password }) => {
      const auth = getCloudClient().auth;
      const result = await (signUp
        ? auth.signUp({ email, password, options: { emailRedirectTo: new URL("./katalog.html", location.href).href } })
        : auth.signInWithPassword({ email, password }));
      if (result.error?.code === "invalid_credentials") throw new Error("Email atau kata sandi salah.");
      if (result.error?.code === "email_not_confirmed") throw new Error("Konfirmasi email sebelum masuk.");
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
        onSignedIn(customer);
      } else if (signUp) openConfirmation(email, { roomName, onSignedIn });
    },
    successMessage: signUp ? "Pendaftaran diterima." : "Berhasil masuk."
  });

  const submit = document.querySelector('button[form="modal-form"]');
  form.querySelector(".customer-auth-switch").addEventListener("click", (event) => {
    const mode = event.target.closest("[data-auth-mode]")?.dataset.authMode;
    if (!mode || (mode === "signup") === signUp || submit.disabled) return;
    openCustomerAuth({ roomName, onSignedIn, signUp: mode === "signup", email: form.elements.email.value });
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
  document.getElementById("return-customer-login").addEventListener("click", () => openCustomerAuth({ ...options, email }));
}

export function openCustomerProfile(user) {
  openModal({
    title: "Profil pelanggan",
    bodyHtml: `
      <div class="customer-profile">
        <span class="customer-avatar" aria-hidden="true">${escapeHtml(user.email?.slice(0, 1).toUpperCase() || "P")}</span>
        <div><span>Email akun</span><strong>${escapeHtml(user.email)}</strong></div>
      </div>
      <p id="customer-profile-error" class="modal-form-error hidden" role="alert"></p>`,
    footerHtml: `
      <button type="button" id="customer-logout" class="secondary-button checkout-button">Keluar</button>
      <a href="#booking-saya" id="profile-bookings" class="primary-button">Booking saya</a>`
  });
  document.getElementById("profile-bookings").addEventListener("click", closeModal);
  const button = document.getElementById("customer-logout");
  const error = document.getElementById("customer-profile-error");
  button.addEventListener("click", async () => {
    button.disabled = true;
    error.classList.add("hidden");
    try {
      await cloudResult(getCloudClient().auth.signOut({ scope: "local" }));
      closeModal();
    } catch (err) {
      error.textContent = err.message || "Sesi belum dapat diakhiri.";
      error.classList.remove("hidden");
    } finally {
      button.disabled = false;
    }
  });
}
