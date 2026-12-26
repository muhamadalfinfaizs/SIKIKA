import { state } from "../core/state.js?v=18";
import { openModal, showToast } from "../core/ui.js?v=18";
import { escapeHtml, formatRupiah, formatTanggal } from "../core/utils.js?v=19";

export function renderLeasePaymentActions(lease) {
  if (!lease) return "";
  const id = escapeHtml(lease.id);
  return `
    ${lease.status_bayar === "Belum Lunas" ? `<button type="button" class="secondary-button" data-action="set-lunas" data-trx-id="${id}">Tandai lunas</button>` : ""}
    <button type="button" class="secondary-button" data-action="cetak-kwitansi" data-trx-id="${id}">Kuitansi</button>`;
}

function renderLeasePeriod(lease, roomName = lease.nomor_kamar) {
  return `<div class="lease-period">
    <div>
      <strong>${escapeHtml(roomName)}</strong>
      <p>${escapeHtml(formatTanggal(lease.tgl_mulai))} – ${escapeHtml(formatTanggal(lease.tgl_akhir))}</p>
      <p>${escapeHtml(lease.durasi_bulan)} bulan</p>
    </div>
    <div class="lease-period-payment">
      <strong>${formatRupiah(lease.nominal_bayar)}</strong>
      <span class="tenant-payment ${lease.status_bayar === "Lunas" ? "is-paid" : ""}">${escapeHtml(lease.status_bayar)}</span>
    </div>
  </div>`;
}

function renderActiveLease(room, lease) {
  const roomId = escapeHtml(room.id);
  return `<section class="lease-overview-section" aria-labelledby="lease-active-title">
    <h4 id="lease-active-title">Sewa aktif</h4>
    <div class="lease-overview-active">
      ${lease ? renderLeasePeriod(lease, room.nomor_kamar)
        : `<div class="lease-period"><div><strong>${escapeHtml(room.nomor_kamar)}</strong>
          <p>Sampai ${escapeHtml(formatTanggal(room.tgl_akhir_sewa))}</p></div></div>`}
      <div class="lease-actions">
        <button type="button" class="primary-button" data-action="quick-perpanjang" data-kamar-id="${roomId}">Perpanjang</button>
        ${renderLeasePaymentActions(lease)}
        <button type="button" class="secondary-button checkout-button" data-action="quick-checkout" data-kamar-id="${roomId}">Check-out</button>
      </div>
    </div>
  </section>`;
}

function openLeaseOverview(tenantId, room) {
  const tenant = state.penghuniList.find((person) => person.id === tenantId);
  if (!tenant && !room) return;
  const leases = tenantId ? state.transaksiList.filter((lease) => lease.penghuni_id === tenantId)
    .sort((a, b) => (b.tgl_mulai || "").localeCompare(a.tgl_mulai || "")) : [];
  const active = room && leases.find((lease) => lease.status_sewa === "Berjalan" && lease.kamar_id === room.id);
  const history = leases.filter((lease) => lease.id !== active?.id);
  const name = tenant?.nama_lengkap || room?.penghuni_aktif_nama || room?.nomor_kamar;
  openModal({
    title: name,
    maxWidthClass: "max-w-2xl",
    bodyHtml: `<div class="lease-overview">
      ${room ? renderActiveLease(room, active) : ""}
      <section class="lease-overview-section" aria-labelledby="lease-history-title">
        <h4 id="lease-history-title">Riwayat sewa</h4>
        ${history.length ? `<ol class="lease-history-list">${history.map((lease) => `
          <li>${renderLeasePeriod(lease)}
            <div class="lease-actions">${renderLeasePaymentActions(lease)}</div>
          </li>`).join("")}</ol>`
          : '<p class="lease-history-empty">Belum ada periode sewa sebelumnya.</p>'}
      </section>
    </div>`
  });
}

export function openRiwayatPenghuniModal(tenantId) {
  const room = state.kamarList.find((item) => item.status === "Terisi" && item.penghuni_aktif_id === tenantId);
  openLeaseOverview(tenantId, room);
}

export function openKelolaSewaModal(kamarId) {
  const room = state.kamarList.find((item) => item.id === kamarId && item.status === "Terisi");
  if (!room) {
    showToast("Data sewa aktif belum tersedia.", "warning");
    return;
  }
  openLeaseOverview(room.penghuni_aktif_id, room);
}
