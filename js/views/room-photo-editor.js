import { escapeHtml } from "../core/utils.js?v=15";
import { MAX_ROOM_PHOTOS, photoUrl, validasiFotoKamar } from "../services/booking-service.js?v=15";
import { catalogPhotos } from "./catalog-photos.js?v=15";

export const roomPhotoFields = `
  <fieldset class="photo-fields">
    <legend>Foto katalog</legend>
    <div class="photo-toolbar">
      <label class="secondary-button photo-pick">
        <input type="file" name="foto" accept="image/jpeg,image/png,image/webp" multiple class="sr-only">
        Tambah foto
      </label>
      <output class="photo-count" aria-live="polite"></output>
    </div>
    <div class="photo-edit-grid"></div>
    <p class="form-hint">JPG, PNG, atau WebP. Maks. 5 MB per foto.</p>
    <p class="modal-form-error hidden" role="status"></p>
  </fieldset>`;

export function bindRoomPhotos(form, room) {
  const fieldset = form.querySelector(".photo-fields");
  const picker = form.elements.foto;
  const grid = fieldset.querySelector(".photo-edit-grid");
  const hint = fieldset.querySelector('[role="status"]');
  const saved = room.foto_paths || [];
  const display = catalogPhotos(room);
  const illustration = display.source ? display.urls[0] : "";
  const removed = new Set();
  const queued = [];
  let removeIllustration = false;

  const fileKey = (file) => JSON.stringify([file.name, file.size, file.lastModified, file.type]);
  const count = () => saved.length - removed.size + queued.length;
  const warn = (message = "") => {
    hint.textContent = message;
    hint.classList.toggle("hidden", !message);
  };

  function render() {
    const showIllustration = illustration && !queued.length;
    const total = count() || Number(Boolean(showIllustration && !removeIllustration));
    fieldset.querySelector(".photo-count").textContent = `${total}/${MAX_ROOM_PHOTOS} foto`;
    grid.innerHTML = [
      showIllustration ? `<figure class="photo-tile${removeIllustration ? " is-removed" : ""}">
        <img src="${escapeHtml(illustration)}" referrerpolicy="no-referrer" alt="Foto ilustrasi kamar yang tampil di katalog">
        <figcaption><span>${removeIllustration ? "Akan dihapus" : "Ilustrasi"}</span>
          <button type="button" data-illustration aria-label="${removeIllustration ? "Pulihkan" : "Hapus"} foto ilustrasi">${removeIllustration ? "Pulihkan" : "Hapus"}</button>
        </figcaption>
      </figure>` : "",
      ...saved.map((path, index) => {
        const restoring = removed.has(path);
        const url = photoUrl(path);
        return `<figure class="photo-tile${restoring ? " is-removed" : ""}">
          ${url ? `<img src="${escapeHtml(url)}" alt="Foto tersimpan ${index + 1}">` : '<div class="photo-missing">Pratinjau belum tersedia</div>'}
          <figcaption><span>${restoring ? "Akan dihapus" : "Tersimpan"}</span>
            <button type="button" data-saved-photo="${index}" aria-label="${restoring ? "Pulihkan" : "Hapus"} foto tersimpan ${index + 1}">${restoring ? "Pulihkan" : "Hapus"}</button>
          </figcaption>
        </figure>`;
      }),
      ...queued.map(({ file, url }, index) => `<figure class="photo-tile">
        <img src="${escapeHtml(url)}" alt="Pratinjau ${escapeHtml(file.name)}">
        <figcaption><span>Foto baru</span>
          <button type="button" data-new-photo="${index}" aria-label="Hapus ${escapeHtml(file.name)}">Hapus</button>
        </figcaption>
      </figure>`)
    ].join("");
  }

  picker.addEventListener("change", () => {
    const messages = new Set();
    for (const file of picker.files) {
      if (queued.some((item) => fileKey(item.file) === fileKey(file))) continue;
      if (count() >= MAX_ROOM_PHOTOS) {
        messages.add(`Maksimal ${MAX_ROOM_PHOTOS} foto. Hapus foto untuk menambah yang lain.`);
        break;
      }
      try {
        validasiFotoKamar(file);
        queued.push({ file, url: URL.createObjectURL(file) });
      } catch (err) {
        messages.add(`${file.name}. ${err.message}`);
      }
    }
    picker.value = "";
    warn([...messages].join(" "));
    render();
  });

  grid.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    warn();
    if ("illustration" in button.dataset) {
      removeIllustration = !removeIllustration;
    } else if ("newPhoto" in button.dataset) {
      const [item] = queued.splice(Number(button.dataset.newPhoto), 1);
      URL.revokeObjectURL(item.url);
    } else {
      const path = saved[Number(button.dataset.savedPhoto)];
      if (!removed.has(path)) removed.add(path);
      else if (count() < MAX_ROOM_PHOTOS) removed.delete(path);
      else {
        warn("Hapus salah satu foto baru sebelum memulihkan foto ini.");
        return;
      }
    }
    render();
    picker.focus();
  });
  grid.addEventListener("error", (event) => {
    if (event.target.tagName !== "IMG") return;
    const message = document.createElement("div");
    message.className = "photo-missing";
    message.textContent = "Pratinjau belum tersedia";
    event.target.replaceWith(message);
  }, true);
  form.closest("dialog").addEventListener("close", () => {
    queued.forEach(({ url }) => URL.revokeObjectURL(url));
  }, { once: true });
  render();
  return () => ({ files: queued.map(({ file }) => file), removed: [...removed], removeIllustration });
}
