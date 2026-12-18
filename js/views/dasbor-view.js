import { state } from "../core/state.js?v=12";
import { formatRupiah, formatTanggal, evaluasiJatuhTempo, escapeHtml } from "../core/utils.js?v=12";

export function renderSidebarBadges() {
  document.getElementById("nav-badge-kamar").textContent = String(state.kamarList.length);
  document.getElementById("nav-badge-penghuni").textContent = String(state.penghuniList.length);
}

function renderReminders(dueRooms) {
  const panel = document.getElementById("panel-jatuh-tempo");
  const badge = document.getElementById("nav-badge-jatuh-tempo");

  panel.classList.toggle("hidden", dueRooms.length === 0);
  badge.classList.toggle("hidden", dueRooms.length === 0);
  badge.textContent = String(dueRooms.length);
  badge.setAttribute("aria-label", `${dueRooms.length} kamar perlu ditindaklanjuti`);
  document.getElementById("count-jatuh-tempo").textContent = String(dueRooms.length);

  document.getElementById("list-jatuh-tempo").innerHTML = dueRooms
    .map(({ room, due }) => {
      const id = escapeHtml(room.id);
      const roomName = escapeHtml(room.nomor_kamar);
      return `
        <div class="reminder-item">
          <div class="reminder-heading">
            <h3>${roomName}</h3>
            <span class="status-pill ${due.isLewat ? "status-overdue" : "status-due"}">${escapeHtml(due.label)}</span>
          </div>
          <p class="reminder-resident">${escapeHtml(room.penghuni_aktif_nama || "—")}</p>
          <p class="reminder-date">${formatTanggal(room.tgl_akhir_sewa)}</p>
          <div class="room-actions">
            <button type="button" data-action="quick-perpanjang" data-kamar-id="${id}" class="primary-button" aria-label="Perpanjang ${roomName}">Perpanjang</button>
            <button type="button" data-action="quick-checkout" data-kamar-id="${id}" class="secondary-button checkout-button" aria-label="Check-out ${roomName}">Check-out</button>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderRoomCard({ room, occupied, due }) {
  const id = escapeHtml(room.id);
  const roomName = escapeHtml(room.nomor_kamar);
  const hasRate = Number(room.harga_sewa) > 0;
  const status = occupied ? "Terisi" : room.booking_ditahan ? "Dipesan" : "Kosong";
  const statusClass = occupied ? "status-occupied" : room.booking_ditahan ? "status-due" : "status-vacant";

  return `
    <article class="surface-card room-card">
      <div class="room-card-content">
        <div class="room-heading">
          <h3>${roomName}</h3>
          <span class="status-pill ${statusClass}">${status}</span>
        </div>
        <p class="room-type">${room.lantai && room.tipe ? `Lantai ${escapeHtml(room.lantai)} &middot; ${escapeHtml(room.tipe)}` : "Detail belum diisi"}</p>
        <p class="room-price">${hasRate ? `${formatRupiah(room.harga_sewa)} <span>/ bulan</span>` : "Tarif belum diisi"}</p>
        ${occupied
          ? `<div class="room-details">
               <p class="room-resident">${escapeHtml(room.penghuni_aktif_nama || "—")}</p>
               <p>Akhir sewa <strong>${formatTanggal(room.tgl_akhir_sewa)}</strong></p>
               ${due?.isJatuhTempo
                 ? `<span class="status-pill ${due.isLewat ? "status-overdue" : "status-due"}">${escapeHtml(due.label)}</span>`
                 : ""}
             </div>`
          : `<p class="room-details">${escapeHtml(room.fasilitas || "Fasilitas belum diisi")}</p>`}
      </div>
      <div class="room-actions">
        ${occupied
          ? `<button type="button" data-action="kelola-sewa" data-kamar-id="${id}" class="secondary-button" aria-label="Riwayat Sewa ${roomName}">Riwayat Sewa</button>`
          : `${hasRate && !room.booking_ditahan ? `<button type="button" data-action="quick-checkin" data-kamar-id="${id}" class="primary-button" aria-label="Check-in ${roomName}">Check-in</button>` : ""}
             <button type="button" data-action="jump-edit-kamar" data-kamar-id="${id}" class="secondary-button" aria-label="Edit ${roomName}">${hasRate ? "Edit" : "Isi detail"}</button>`}
      </div>
    </article>
  `;
}

export function renderDasborView() {
  const rooms = state.kamarList.map((room) => {
    const occupied = room.status === "Terisi";
    return { room, occupied, due: occupied ? evaluasiJatuhTempo(room.tgl_akhir_sewa) : null };
  });
  const total = rooms.length;
  const occupiedCount = rooms.filter(({ occupied }) => occupied).length;
  const heldCount = rooms.filter(({ room }) => room.booking_ditahan).length;
  const vacantCount = rooms.filter(({ room }) => room.status === "Kosong" && !room.booking_ditahan).length;
  document.getElementById("btn-dasbor-checkin").disabled = !rooms.some(
    ({ room }) => room.status === "Kosong" && !room.booking_ditahan && Number(room.harga_sewa) > 0
  );
  const occupancy = total > 0 ? Math.round(occupiedCount / total * 100) : 0;

  document.getElementById("stat-total-kamar").textContent = String(total);
  document.getElementById("stat-kamar-terisi").textContent = String(occupiedCount);
  document.getElementById("stat-kamar-kosong").textContent = String(vacantCount);
  document.getElementById("stat-kamar-dipesan").textContent = heldCount ? `${heldCount} dipesan` : "";
  document.getElementById("stat-persen-terisi").textContent = `${occupancy}% terisi`;

  const dueRooms = rooms
    .filter(({ due }) => due?.isJatuhTempo)
    .sort((a, b) => a.due.sisaHari - b.due.sisaHari);
  renderReminders(dueRooms);

  const search = document.getElementById("dasbor-search-input").value.trim().toLowerCase();
  const status = document.getElementById("dasbor-filter-status").value;
  const visible = rooms.filter(({ room, due }) => {
    if (status === "Segera Jatuh Tempo" && !due?.isJatuhTempo) return false;
    const roomStatus = room.booking_ditahan ? "Dipesan" : room.status;
    if (["Kosong", "Terisi", "Dipesan"].includes(status) && roomStatus !== status) return false;
    return [room.nomor_kamar, room.penghuni_aktif_nama, room.tipe]
      .some((value) => String(value || "").toLowerCase().includes(search));
  });

  document.getElementById("dasbor-room-count").textContent = String(visible.length);
  document.getElementById("dasbor-empty-kamar").classList.toggle("hidden", total > 0);
  document.getElementById("dasbor-kamar-grid").innerHTML = total > 0 && visible.length === 0
    ? '<p class="surface-card room-empty">Tidak ada kamar yang cocok. Coba kata kunci atau status lain.</p>'
    : visible.map(renderRoomCard).join("");
}
