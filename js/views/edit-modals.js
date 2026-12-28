import { state } from "../core/state.js?v=20";
import { openFormModal, showToast } from "../core/ui.js?v=20";
import { escapeHtml, formatRupiah } from "../core/utils.js?v=19";
import { simpanRekeningKos } from "../services/booking-service.js?v=24";
import { hapusDataKamar, simpanDataKamar } from "../services/kamar-service.js?v=23";
import { simpanProfilKos, updateStatusPembayaran } from "../services/transaksi-service.js?v=26";
import { bindRoomPhotos, roomPhotoFields } from "./room-photo-editor.js?v=23";

function roomChoiceField({ name, label, values, current, placeholder, inputAttributes = "" }) {
  const listId = `kamar-${name}-pilihan`;
  const options = values.map((value) => `<option value="${escapeHtml(value)}"></option>`).join("");

  return `
    <label class="lease-field">${label}
      <input type="text" name="${name}" list="${listId}" value="${escapeHtml(current)}"
        placeholder="${placeholder}" autocomplete="off" ${inputAttributes} required>
      <datalist id="${listId}">${options}</datalist>
    </label>`;
}

export function openKamarModal(id) {
  const room = id ? state.kamarList.find((item) => item.id === id) : {};
  if (!room) return;
  const lantaiOptions = [...new Set(state.kamarList.map(({ lantai }) => lantai))]
    .filter((lantai) => Number.isInteger(lantai) && lantai > 0)
    .sort((a, b) => a - b);
  const tipeOptions = [...new Set(state.kamarList.map(({ tipe }) => tipe?.trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "id"));
  let getPhotoChanges;
  const form = openFormModal({
    title: id ? `Edit ${room.nomor_kamar}` : "Tambah kamar",
    fieldsHtml: `
      <label class="lease-field">Nomor kamar <input name="nomor_kamar" value="${escapeHtml(room.nomor_kamar)}" required></label>
      <div class="lease-row">
        ${roomChoiceField({
          name: "lantai", label: "Lantai", values: lantaiOptions, current: room.lantai,
          placeholder: "Pilih atau ketik angka", inputAttributes: 'inputmode="numeric" pattern="[0-9]+"'
        })}
        ${roomChoiceField({
          name: "tipe", label: "Tipe", values: tipeOptions, current: room.tipe?.trim(),
          placeholder: "Pilih atau ketik tipe"
        })}
      </div>
      <label class="lease-field">Tarif per bulan (Rp)
        <input name="harga_sewa" type="number" min="1" step="1" value="${escapeHtml(room.harga_sewa)}" required>
      </label>
      <label class="lease-field">Fasilitas <textarea name="fasilitas" rows="2" required>${escapeHtml(room.fasilitas)}</textarea></label>
      ${roomPhotoFields}`,
    submitLabel: id ? "Simpan perubahan" : "Simpan kamar",
    save: async (fields) => {
      const saved = await simpanDataKamar(fields, state.kamarList, room, getPhotoChanges());
      const current = state.kamarList.find((item) => item.id === saved.id);
      if (current) Object.assign(current, saved);
      else state.kamarList.push(saved);
    },
    successMessage: id ? "Data kamar diperbarui." : "Kamar ditambahkan."
  });
  getPhotoChanges = bindRoomPhotos(form, room);
}

export function openHapusKamarModal(id, onDeleted) {
  const room = state.kamarList.find((item) => item.id === id);
  if (!room) return;
  openFormModal({
    title: `Hapus ${room.nomor_kamar}`,
    fieldsHtml: `<p>Hapus data dan foto <strong>${escapeHtml(room.nomor_kamar)}</strong>?</p>
      <p class="form-hint">Kamar harus kosong dan belum punya riwayat booking atau sewa.</p>`,
    submitLabel: "Hapus kamar",
    danger: true,
    save: async () => {
      const photosRemoved = await hapusDataKamar(id);
      state.kamarList = state.kamarList.filter((item) => item.id !== id);
      onDeleted();
      if (!photosRemoved) showToast("Kamar dihapus, tetapi file foto belum berhasil dibersihkan.", "warning");
    },
    successMessage: "Kamar dihapus."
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

export function renderRekeningKos() {
  const rekening = state.rekeningKos;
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
