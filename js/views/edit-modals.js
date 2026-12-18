import { state } from "../core/state.js?v=17";
import { openFormModal } from "../core/ui.js?v=17";
import { escapeHtml, formatRupiah } from "../core/utils.js?v=17";
import { simpanFotoKamar, simpanRekeningKos } from "../services/booking-service.js?v=17";
import { getCloudClient } from "../services/database-client.js?v=17";
import { simpanDataKamar } from "../services/kamar-service.js?v=17";
import { simpanProfilKos, updateStatusPembayaran } from "../services/transaksi-service.js?v=17";
import { bindRoomPhotos, roomPhotoFields } from "./room-photo-editor.js?v=17";

const roomOptions = (options, selected) => options.map(([value, label]) =>
  `<option value="${value}"${String(selected ?? "") === value ? " selected" : ""}>${label}</option>`
).join("");

export function openKamarModal(id) {
  const room = id ? state.kamarList.find((item) => item.id === id) : {};
  if (!room) return;
  const canEditPhotos = Boolean(id && getCloudClient());
  let getPhotoChanges;
  const form = openFormModal({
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
      ${canEditPhotos ? roomPhotoFields : ""}`,
    submitLabel: id ? "Simpan perubahan" : "Simpan kamar",
    save: (fields) => {
      const saveRoom = async (photoFields = {}) => {
        const saved = await simpanDataKamar({ ...fields, ...photoFields }, state.kamarList, id);
        const current = state.kamarList.find((item) => item.id === saved.id);
        if (current) Object.assign(current, saved);
      };
      if (!getPhotoChanges) return saveRoom();
      const { files, removed, removeIllustration } = getPhotoChanges();
      if (!files.length && !removed.length) {
        return saveRoom(removeIllustration ? { foto_ilustrasi: false } : {});
      }
      return simpanFotoKamar(room, files, removed, (foto_paths) => saveRoom({ foto_paths, foto_ilustrasi: false }));
    },
    successMessage: id ? "Data kamar diperbarui." : "Kamar ditambahkan."
  });
  if (canEditPhotos) getPhotoChanges = bindRoomPhotos(form, room);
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

export function renderRekeningKos() {
  const rekening = state.rekeningKos;
  document.getElementById("profil-rekening-kos").classList.toggle("hidden", !getCloudClient());
  document.getElementById("profil-rekening-kosong").classList.toggle("hidden", Boolean(rekening));
  document.getElementById("profil-rekening-data").classList.toggle("hidden", !rekening);
  document.getElementById("rekening-bank").textContent = rekening?.bank || "";
  document.getElementById("rekening-nomor").textContent = rekening?.nomor || "";
  document.getElementById("rekening-atas-nama").textContent = rekening?.atas_nama || "";
}

export function openRekeningModal() {
  const rekening = state.rekeningKos || {};
  openFormModal({
    title: "Rekening pembayaran",
    fieldsHtml: `
      <label class="lease-field">Bank <input name="bank" maxlength="100" value="${escapeHtml(rekening.bank)}" required></label>
      <label class="lease-field">Nomor rekening <input name="nomor" inputmode="numeric" maxlength="32" value="${escapeHtml(rekening.nomor)}" required></label>
      <label class="lease-field">Atas nama <input name="atas_nama" maxlength="100" value="${escapeHtml(rekening.atas_nama)}" required></label>`,
    submitLabel: "Simpan rekening",
    save: async (fields) => {
      state.rekeningKos = await simpanRekeningKos(fields);
      renderRekeningKos();
    },
    successMessage: "Rekening pembayaran disimpan."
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
