import { state } from "../core/state.js?v=20";
import { escapeHtml, evaluasiJatuhTempo, formatRupiah, formatTanggal } from "../core/utils.js?v=19";

function renderRow({ tenant, room, lease, lastRoom, due }) {
  const tenantAttr = `data-penghuni-id="${escapeHtml(tenant.id)}"`;
  return `
    <tr>
      <td>
        <button type="button" class="tenant-line tenant-name" data-action="riwayat-penghuni" ${tenantAttr}
          aria-label="Riwayat sewa ${escapeHtml(tenant.nama_lengkap)}">${escapeHtml(tenant.nama_lengkap)}</button>
        <span class="tenant-detail">NIK ${escapeHtml(tenant.nik || "—")}</span>
      </td>
      <td><span class="mobile-cell-label" aria-hidden="true">Kontak</span>
        <span class="tenant-line">${escapeHtml(tenant.no_whatsapp || "—")}</span>
        <span class="tenant-detail">${escapeHtml(tenant.asal_kota)}</span>
        ${tenant.kontak_darurat ? `<span class="tenant-detail">Darurat · ${escapeHtml(tenant.kontak_darurat)}</span>` : ""}
      </td>
      <td><span class="mobile-cell-label" aria-hidden="true">Kamar dan sewa</span>
        ${room ? `
          <strong class="tenant-line">${escapeHtml(room.nomor_kamar)}</strong>
          <span class="tenant-detail">${lease ? `${escapeHtml(formatTanggal(lease.tgl_mulai))} – ` : "Sampai "}${escapeHtml(formatTanggal(room.tgl_akhir_sewa))}</span>
          ${due.isJatuhTempo ? `<span class="tenant-due">${escapeHtml(due.label)}</span>` : ""}
        ` : `<strong class="tenant-line">Nonaktif</strong>
          ${lastRoom ? `<span class="tenant-detail">Terakhir di ${escapeHtml(lastRoom)}</span>` : ""}`}
      </td>
      <td><span class="mobile-cell-label" aria-hidden="true">Pembayaran</span>
        ${lease ? `<strong class="tenant-line">${formatRupiah(lease.nominal_bayar)}</strong>
          <span class="tenant-payment ${lease.status_bayar === "Lunas" ? "is-paid" : ""}">${escapeHtml(lease.status_bayar)}</span>` : "—"}
      </td>
      <td class="text-right">
        <div class="tenant-actions">
          <button type="button" class="secondary-button" data-action="edit-penghuni" ${tenantAttr}>Edit</button>
          <button type="button" class="secondary-button" data-action="riwayat-penghuni" ${tenantAttr}>Riwayat Sewa</button>
          ${room ? "" : `<button type="button" class="secondary-button" data-action="assign-kamar-penghuni" ${tenantAttr}>Check-in</button>
            <button type="button" class="secondary-button checkout-button" data-action="hapus-penghuni" ${tenantAttr}>Hapus</button>`}
        </div>
      </td>
    </tr>`;
}

export function renderPenghuniView() {
  const tbody = document.getElementById("tbody-penghuni");
  const count = document.getElementById("penghuni-table-count");
  const search = document.getElementById("penghuni-search-input").value.trim().toLowerCase();
  const status = document.getElementById("penghuni-filter-status").value;
  const rooms = new Map(state.kamarList.filter((room) => room.status === "Terisi")
    .map((room) => [room.penghuni_aktif_id, room]));
  const leases = new Map(state.transaksiList.filter((lease) => lease.status_sewa === "Berjalan")
    .map((lease) => [lease.kamar_id, lease]));
  const completed = new Map();
  for (const lease of state.transaksiList) {
    if (lease.status_sewa !== "Selesai" || !lease.penghuni_id) continue;
    const previous = completed.get(lease.penghuni_id);
    if (!previous || lease.tgl_mulai > previous.tgl_mulai) completed.set(lease.penghuni_id, lease);
  }

  const rows = state.penghuniList.map((tenant) => {
    const room = rooms.get(tenant.id);
    const lease = room && leases.get(room.id);
    const lastRoom = completed.get(tenant.id)?.nomor_kamar;
    return { tenant, room, lease, lastRoom, due: evaluasiJatuhTempo(room?.tgl_akhir_sewa) };
  }).filter(({ tenant, room, lastRoom, due }) => {
    if (status === "Terisi" && !room) return false;
    if (status === "Segera Jatuh Tempo" && !due.isJatuhTempo) return false;
    if (status === "Kosong" && room) return false;
    return [tenant.nama_lengkap, tenant.nik, tenant.no_whatsapp, tenant.asal_kota, room?.nomor_kamar || lastRoom]
      .some((value) => String(value ?? "").toLowerCase().includes(search));
  });

  count.textContent = `${rows.length} penghuni`;
  tbody.innerHTML = rows.length
    ? rows.map(renderRow).join("")
    : `<tr><td colspan="5" class="text-center text-slate-500">${state.penghuniList.length
      ? "Tidak ada penghuni yang cocok." : "Belum ada penghuni. Gunakan Tambah penghuni untuk mencatat check-in."}</td></tr>`;
}
