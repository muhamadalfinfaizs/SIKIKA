import { DEFAULT_PROFIL_KOS, STORAGE_KEYS, getLocalCollection } from "./local-storage.js?v=13";

const LEGACY_SEED_KEY = "kost_ika_initial_seeded_v1";
const demoNiks = [
  "3273011504010001", "3204052208020002", "3374061101000003",
  "3578081909020004", "3215010505010005", "3271041212990006"
];

function isDemoRoom(room) {
  const match = /^kamar_(0[1-9]|1[0-2])$/.exec(room.id);
  if (!match || room.nomor_kamar !== `Kamar ${match[1]}`) return false;

  const number = Number(match[1]);
  const privateBathroom = number <= 4 || (number >= 7 && number <= 10);
  return room.lantai === (number <= 6 ? 1 : 2)
    && room.tipe === (privateBathroom ? "Kamar Mandi Dalam" : "Standar")
    && room.harga_sewa === (privateBathroom ? 850000 : 650000)
    && room.fasilitas === (privateBathroom
      ? "Kasur Springbed, Lemari Pakaian, Meja Belajar, Kamar Mandi Dalam, WiFi"
      : "Kasur Busa, Lemari Pakaian, Kipas Angin, Kamar Mandi Luar, WiFi");
}

function isDemoTransaction(transaction) {
  const match = /^trx_00([1-6])$/.exec(transaction.id);
  return match && transaction.penghuni_id === `penghuni_0${match[1]}`;
}

export function migrateLegacyDemo() {
  if (localStorage.getItem(LEGACY_SEED_KEY) !== "true") return;

  const tenants = getLocalCollection(STORAGE_KEYS.PENGHUNI, []);
  const transactions = getLocalCollection(STORAGE_KEYS.TRANSAKSI, []);
  const rooms = getLocalCollection(STORAGE_KEYS.KAMAR, []);
  const sampleTenantIds = new Set(demoNiks.map((nik, index) => {
    const id = `penghuni_0${index + 1}`;
    const tenant = tenants.find((item) => item.id === id);
    return !tenant || tenant.nik === nik ? id : null;
  }).filter(Boolean));

  const retainedTransactions = transactions.filter((transaction) =>
    !isDemoTransaction(transaction) || !sampleTenantIds.has(transaction.penghuni_id)
  );
  const linkedTenantIds = new Set(retainedTransactions.map((transaction) => transaction.penghuni_id));
  const removedTenantIds = new Set([...sampleTenantIds].filter((id) => !linkedTenantIds.has(id)));
  const retainedTenants = tenants.filter((tenant) => !removedTenantIds.has(tenant.id));
  const linkedRoomIds = new Set(retainedTransactions.map((transaction) => transaction.kamar_id));
  const retainedRooms = rooms
    .map((room) => removedTenantIds.has(room.penghuni_aktif_id)
      ? { ...room, status: "Kosong", penghuni_aktif_id: null, penghuni_aktif_nama: null, tgl_akhir_sewa: null }
      : room)
    .filter((room) => !isDemoRoom(room) || room.status !== "Kosong" || linkedRoomIds.has(room.id));

  localStorage.setItem(STORAGE_KEYS.KAMAR, JSON.stringify(retainedRooms));
  localStorage.setItem(STORAGE_KEYS.TRANSAKSI, JSON.stringify(retainedTransactions));
  localStorage.setItem(STORAGE_KEYS.PENGHUNI, JSON.stringify(retainedTenants));

  const profile = getLocalCollection(STORAGE_KEYS.PROFIL, null);
  if (profile?.nama_kos === "Kost Ika" && profile.nama_pengelola === "Ibu Ika"
    && profile.no_whatsapp_pengelola === "081234567890" && profile.alamat_kos === "Jl. Pendidikan No. 12, Sukabirus, Bandung") {
    localStorage.setItem(STORAGE_KEYS.PROFIL, JSON.stringify(DEFAULT_PROFIL_KOS));
  }
  localStorage.removeItem(LEGACY_SEED_KEY);
}
