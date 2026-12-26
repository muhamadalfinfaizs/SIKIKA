import { bookingKedaluwarsa } from "../core/utils.js?v=19";
import { DEFAULT_PROFIL_KOS } from "../core/state.js?v=20";
import { cloudResult, getCloudClient, onCloudChange } from "./database-client.js?v=20";

function makeSnapshot(rooms, tenants, transactions, profile, bookings = [], rekening = null) {
  const names = new Map(tenants.map((tenant) => [tenant.id, tenant.nama_lengkap]));
  const heldRooms = new Set(bookings.filter((b) => !bookingKedaluwarsa(b) && ["Menunggu pembayaran", "Periksa pembayaran", "Lunas"].includes(b.status))
    .map((b) => b.kamar_id));
  return {
    kamarList: rooms.map((room) => ({
      ...room,
      booking_ditahan: heldRooms.has(room.id),
      penghuni_aktif_nama: names.get(room.penghuni_aktif_id) ?? room.penghuni_aktif_nama ?? null
    })).sort((a, b) => String(a.nomor_kamar || a.id).localeCompare(
      String(b.nomor_kamar || b.id), "id", { numeric: true }
    )),
    penghuniList: [...tenants].sort((a, b) => String(a.nama_lengkap || "").localeCompare(String(b.nama_lengkap || ""), "id")),
    transaksiList: [...transactions].sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || ""))),
    bookingList: bookings,
    rekeningKos: rekening,
    profilKos: { ...profile }
  };
}

async function fetchPages(query) {
  const pageSize = 500;
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const page = await cloudResult(query().range(offset, offset + pageSize - 1));
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

export function subscribeAllCollections({ onSnapshot, onError }) {
  const cloud = getCloudClient();
  let subscribed = true;
  let request;
  let pending = false;
  let timer;

  const schedule = () => {
    if (!subscribed) return;
    pending = true;
    if (!request && !timer) timer = setTimeout(refresh, 50);
  };

  async function refresh() {
    timer = null;
    request = new AbortController();
    const { signal } = request;
    const timeout = setTimeout(() => request?.abort(), 10000);
    pending = false;
    try {
      const [rooms, tenants, transactions, profile, bookings, rekening] = await Promise.all([
        cloudResult(cloud.from("kamar").select().abortSignal(signal)),
        fetchPages(() => cloud.from("penghuni").select().order("id").abortSignal(signal)),
        fetchPages(() => cloud.from("transaksi_sewa").select()
          .order("created_at", { ascending: false }).order("id", { ascending: false }).abortSignal(signal)),
        cloudResult(cloud.from("profil_kos").select().eq("id", "pengaturan_utama").maybeSingle().abortSignal(signal)),
        fetchPages(() => cloud.from("booking_kamar").select()
          .order("dibuat", { ascending: false }).order("id", { ascending: false }).abortSignal(signal)),
        cloudResult(cloud.from("rekening_kos").select("bank,nomor,atas_nama")
          .eq("pengaturan_utama", true).maybeSingle().abortSignal(signal))
      ]);
      if (subscribed && !pending) {
        onSnapshot(makeSnapshot(rooms, tenants, transactions, profile ?? DEFAULT_PROFIL_KOS, bookings, rekening));
      }
    } catch (error) {
      if (subscribed) onError?.(error);
    } finally {
      clearTimeout(timeout);
      request = null;
      if (pending) schedule();
    }
  }

  const channel = cloud.channel(`kost-ika-${crypto.randomUUID()}`);
  for (const table of ["kamar", "penghuni", "transaksi_sewa", "profil_kos", "booking_kamar", "rekening_kos"]) {
    channel.on("postgres_changes", { event: "*", schema: "public", table }, schedule);
  }
  channel.subscribe((status) => {
    if (status === "SUBSCRIBED") schedule();
  });

  const refreshWhenVisible = () => {
    if (document.visibilityState === "visible") schedule();
  };
  const poll = setInterval(refreshWhenVisible, 15000);
  window.addEventListener("focus", schedule);
  window.addEventListener("online", refreshWhenVisible);
  document.addEventListener("visibilitychange", refreshWhenVisible);

  const stopMutationListener = onCloudChange(schedule);
  schedule();
  return () => {
    subscribed = false;
    clearTimeout(timer);
    clearInterval(poll);
    request?.abort();
    stopMutationListener();
    window.removeEventListener("focus", schedule);
    window.removeEventListener("online", refreshWhenVisible);
    document.removeEventListener("visibilitychange", refreshWhenVisible);
    void cloud.removeChannel(channel);
  };
}
