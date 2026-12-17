import { STORAGE_KEYS, DEFAULT_PROFIL_KOS } from "./local-storage.js";
import { cloudResult, getCloudClient, getLocalCollection, localSubscribers, onCloudChange } from "./database-client.js?v=3";

const sortKamar = (a, b) => String(a.nomor_kamar || a.id).localeCompare(
  String(b.nomor_kamar || b.id), "id", { numeric: true }
);
const sortPenghuni = (a, b) => String(a.nama_lengkap || "").localeCompare(String(b.nama_lengkap || ""), "id");
const sortTransaksi = (a, b) => String(b.created_at || "").localeCompare(String(a.created_at || ""));

async function fetchPages(query) {
  const pageSize = 500;
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const page = await cloudResult(query().range(offset, offset + pageSize - 1));
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

function subscribeCloud(cloud, { onKamar, onPenghuni, onTransaksi, onProfil, onError }) {
  let subscribed = true;
  let loading = false;
  let pending = false;
  let timer;
  const previous = new Map();

  const publish = (callback, value) => {
    if (!callback) return;
    const fingerprint = JSON.stringify(value);
    if (previous.get(callback) === fingerprint) return;
    previous.set(callback, fingerprint);
    callback(value);
  };

  const schedule = () => {
    if (!subscribed) return;
    pending = true;
    if (!loading && !timer) timer = setTimeout(refresh, 50);
  };

  async function refresh() {
    timer = null;
    loading = true;
    pending = false;
    try {
      const [rooms, tenants, transactions, profile] = await Promise.all([
        cloudResult(cloud.from("kamar").select()),
        fetchPages(() => cloud.from("penghuni").select().order("id")),
        fetchPages(() => cloud.from("transaksi_sewa").select()
          .order("created_at", { ascending: false }).order("id", { ascending: false })),
        cloudResult(cloud.from("profil_kos").select().eq("id", "pengaturan_utama").maybeSingle())
      ]);
      if (!subscribed || pending) return;
      const names = new Map(tenants.map((tenant) => [tenant.id, tenant.nama_lengkap]));
      publish(onKamar, rooms.map((room) => ({
        ...room,
        penghuni_aktif_nama: names.get(room.penghuni_aktif_id) || null
      })).sort(sortKamar));
      publish(onPenghuni, tenants.sort(sortPenghuni));
      publish(onTransaksi, transactions);
      publish(onProfil, profile || { ...DEFAULT_PROFIL_KOS });
    } catch (error) {
      if (subscribed) onError?.(error);
    } finally {
      loading = false;
      if (pending) schedule();
    }
  }

  const channel = cloud.channel(`kost-ika-${crypto.randomUUID()}`);
  for (const table of ["kamar", "penghuni", "transaksi_sewa", "profil_kos"]) {
    channel.on("postgres_changes", { event: "*", schema: "public", table }, schedule);
  }
  channel.subscribe((status) => {
    if (status === "SUBSCRIBED") schedule();
  });

  const stopMutationListener = onCloudChange(schedule);
  schedule();
  return () => {
    subscribed = false;
    clearTimeout(timer);
    stopMutationListener();
    void cloud.removeChannel(channel);
  };
}

export function subscribeAllCollections(callbacks) {
  const cloud = getCloudClient();
  if (cloud) return subscribeCloud(cloud, callbacks);

  const { onKamar, onPenghuni, onTransaksi, onProfil } = callbacks;
  const collections = [
    ["kamar", STORAGE_KEYS.KAMAR, [], onKamar, (value) => [...value].sort(sortKamar)],
    ["penghuni", STORAGE_KEYS.PENGHUNI, [], onPenghuni, (value) => [...value].sort(sortPenghuni)],
    ["transaksi", STORAGE_KEYS.TRANSAKSI, [], onTransaksi, (value) => [...value].sort(sortTransaksi)],
    ["profil", STORAGE_KEYS.PROFIL, DEFAULT_PROFIL_KOS, onProfil, (value) => ({ ...value })]
  ];
  const unsubscribers = [];
  for (const [channel, key, fallback, callback, transform] of collections) {
    if (!callback) continue;
    const emit = (value) => callback(transform(value));
    localSubscribers[channel].add(emit);
    unsubscribers.push(() => localSubscribers[channel].delete(emit));
    emit(getLocalCollection(key, fallback));
  }
  return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
}
