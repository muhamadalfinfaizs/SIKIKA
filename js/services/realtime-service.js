/**
 * LAYANAN REAL-TIME SUBSCRIPTION 4 KOLEKSI FIRESTORE — KOST IKA
 * Memantau perubahan data pada koleksi `kamar`, `penghuni`, `transaksi_sewa`, dan `profil_kos`.
 */

import { STORAGE_KEYS, DEFAULT_PROFIL_KOS } from "./local-storage.js";
import { getFirebaseContext, getLocalCollection, localSubscribers } from "./firebase-client.js";

export function subscribeAllCollections({ onKamar, onPenghuni, onTransaksi, onProfil }) {
  const { useCloudFirebase, fbDb, fbModules } = getFirebaseContext();
  const unsubscribers = [];

  if (useCloudFirebase && fbDb && fbModules) {
    const { collection, doc, onSnapshot } = fbModules;

    if (onKamar) {
      const unsubKamar = onSnapshot(collection(fbDb, "kamar"), (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) =>
          String(a.nomor_kamar || a.id).localeCompare(String(b.nomor_kamar || b.id), "id", {
            numeric: true
          })
        );
        onKamar(list);
      });
      unsubscribers.push(unsubKamar);
    }

    if (onPenghuni) {
      const unsubPenghuni = onSnapshot(collection(fbDb, "penghuni"), (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) =>
          String(a.nama_lengkap || "").localeCompare(String(b.nama_lengkap || ""), "id")
        );
        onPenghuni(list);
      });
      unsubscribers.push(unsubPenghuni);
    }

    if (onTransaksi) {
      const unsubTransaksi = onSnapshot(collection(fbDb, "transaksi_sewa"), (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data();
          let createdIso = data.created_at;
          if (createdIso && typeof createdIso.toDate === "function") {
            createdIso = createdIso.toDate().toISOString();
          }
          return { id: d.id, ...data, created_at: createdIso || new Date().toISOString() };
        });
        list.sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
        onTransaksi(list);
      });
      unsubscribers.push(unsubTransaksi);
    }

    if (onProfil) {
      const unsubProfil = onSnapshot(doc(fbDb, "profil_kos", "pengaturan_utama"), (docSnap) => {
        if (docSnap.exists()) {
          onProfil({ id: "pengaturan_utama", ...docSnap.data() });
        } else {
          onProfil({ ...DEFAULT_PROFIL_KOS });
        }
      });
      unsubscribers.push(unsubProfil);
    }

    return () => unsubscribers.forEach((u) => u && u());
  }

  if (onKamar) {
    const emitKamar = (rawList) => {
      const list = [...rawList].sort((a, b) =>
        String(a.nomor_kamar || a.id).localeCompare(String(b.nomor_kamar || b.id), "id", {
          numeric: true
        })
      );
      onKamar(list);
    };
    localSubscribers.kamar.add(emitKamar);
    emitKamar(getLocalCollection(STORAGE_KEYS.KAMAR, []));
    unsubscribers.push(() => localSubscribers.kamar.delete(emitKamar));
  }

  if (onPenghuni) {
    const emitPenghuni = (rawList) => {
      const list = [...rawList].sort((a, b) =>
        String(a.nama_lengkap || "").localeCompare(String(b.nama_lengkap || ""), "id")
      );
      onPenghuni(list);
    };
    localSubscribers.penghuni.add(emitPenghuni);
    emitPenghuni(getLocalCollection(STORAGE_KEYS.PENGHUNI, []));
    unsubscribers.push(() => localSubscribers.penghuni.delete(emitPenghuni));
  }

  if (onTransaksi) {
    const emitTransaksi = (rawList) => {
      const list = [...rawList].sort((a, b) =>
        String(b.created_at || "").localeCompare(String(a.created_at || ""))
      );
      onTransaksi(list);
    };
    localSubscribers.transaksi.add(emitTransaksi);
    emitTransaksi(getLocalCollection(STORAGE_KEYS.TRANSAKSI, []));
    unsubscribers.push(() => localSubscribers.transaksi.delete(emitTransaksi));
  }

  if (onProfil) {
    const emitProfil = (profilObj) => {
      onProfil(profilObj || { ...DEFAULT_PROFIL_KOS });
    };
    localSubscribers.profil.add(emitProfil);
    emitProfil(getLocalCollection(STORAGE_KEYS.PROFIL, { ...DEFAULT_PROFIL_KOS }));
    unsubscribers.push(() => localSubscribers.profil.delete(emitProfil));
  }

  return () => unsubscribers.forEach((u) => u && u());
}

