import { state } from "../core/state.js?v=7";
import { openFormModal } from "../core/ui.js?v=7";
import { escapeHtml, formatRupiah } from "../core/utils.js?v=7";
import { photoUrl, simpanFotoKamar } from "../services/booking-service.js?v=7";
import { getCloudClient } from "../services/database-client.js?v=7";
import { simpanDataKamar } from "../services/kamar-service.js?v=7";
import { simpanProfilKos, updateStatusPembayaran } from "../services/transaksi-service.js?v=7";

const roomOptions = (options, selected) => options.map(([value, label]) =>
  `<option value="${value}"${String(selected ?? "") === value ? " selected" : ""}>${label}</option>`
).join("");

function photoFields(room) {
  const photos = (room.foto_paths || []).filter(photoUrl);
  return `
    <fieldset class="photo-fields">
      <legend>Foto katalog</legend>
      ${photos.length ? `<div class="photo-edit-grid">${photos.map((path, index) => `
        <label>
          <img src="${escapeHtml(photoUrl(path))}" alt="Foto kamar ${index + 1}">
          <span><input type="checkbox" name="hapus_foto" value="${escapeHtml(path)}"> Hapus foto</span>
        </label>`).join("")}</div>` : ""}
      <label class="lease-field">Tambah foto
        <input type="file" name="foto" accept="image/jpeg,image/png,image/webp" multiple>
        <span class="form-hint">Maksimal 4 foto, masing-masing 5 MB. Foto akan tampil di katalog publik.</span>
      </label>
    </fieldset>`;
}

export function openKamarModal(id) {
  const room = id ? state.kamarList.find((item) => item.id === id) : {};
  if (!room) return;
  const canEditPhotos = Boolean(id && getCloudClient());
  openFormModal({
    title: id ? `Edit ${room.nomor_kamar}` : "Tambah kamar",
    fieldsHtml: `
      <label class="lease-field">Nomor kamar <input name="nomor_kamar" value="${escapeHtml(room.nomor_kamar)}" required></label>
      <div class="lease-row">
        <label class="lease-field">Lantai <select name="lantai" required>${roomOptions([["","Pilih lantai"],["1","Lantai 1"],["2","Lantai 2"]],room.lantai)}</select></label>
        <label class="lease-field">Tipe <select name="tipe" required>${roomOptions([["","Pilih tipe"],["Kamar Mandi Dalam","Kamar Mandi Dalam"],["Standar","Standar"]],room.tipe)}</select></label>
      </div>
      <label class="lease-field">Tarif per bulan (Rp)
        <input name="harga_sewa" type="number" min="1" step="1" value="${escapeHtml(room.harga_sewa)}" required>
      </label>
      <label class="lease-field">Fasilitas <textarea name="fasilitas" rows="2" required>${escapeHtml(room.fasilitas)}</textarea></label>
      ${canEditPhotos ? photoFields(room) : ""}`,
    submitLabel: id ? "Simpan perubahan" : "Simpan kamar",
    save: (fields) => {
      const saveRoom = (foto_paths) => simpanDataKamar({ ...fields, foto_paths }, state.kamarList, id);
      if (!canEditPhotos) return saveRoom();
      const data = document.querySelector("#modal-form");
      const added = [...data.elements.foto.files];
      const removed = new FormData(data).getAll("hapus_foto");
      if (!added.length && !removed.length) return saveRoom();
      return simpanFotoKamar(room, added, removed, saveRoom);
    },
    successMessage: id ? "Data kamar diperbarui." : "Kamar ditambahkan."
  });
}

export function openProfilModal() {
  const p = state.profilKos;
  openFormModal({
    title: "Edit profil kos",
    fieldsHtml: `
      <label class="lease-field">Nama kos <input name="nama_kos" value="${escapeHtml(p.nama_kos)}" required></label>
      <label class="lease-field">Nama pengelola <input name="nama_pengelola" value="${escapeHtml(p.nama_pengelola)}" required></label>
      <label class="lease-field">WhatsApp <input name="no_whatsapp_pengelola" inputmode="tel" maxlength="14" pattern="[0-9]{10,14}" value="${escapeHtml(p.no_whatsapp_pengelola)}" required></label>
      <label class="lease-field">Alamat <textarea name="alamat_kos" rows="3" required>${escapeHtml(p.alamat_kos)}</textarea></label>`,
    submitLabel: "Simpan perubahan",
    save: simpanProfilKos,
    successMessage: "Profil kos diperbarui."
  });
}

export function openPembayaranModal(id) {
  const trx = state.transaksiList.find((item) => item.id === id);
  if (!trx || trx.status_bayar !== "Belum Lunas") return;
  openFormModal({
    title: "Tandai pembayaran lunas",
    fieldsHtml: `<div class="lease-summary">
      <strong>${escapeHtml(trx.nama_penghuni)} · ${escapeHtml(trx.nomor_kamar)}</strong>
      <p>Nominal ${formatRupiah(trx.nominal_bayar)}</p>
    </div>`,
    submitLabel: "Konfirmasi lunas",
    save: () => updateStatusPembayaran(trx.id, "Lunas"),
    successMessage: "Pembayaran ditandai lunas."
  });
}
