/**
 * KONFIGURASI FIREBASE — SISTEM INFORMASI MANAJEMEN KOST IKA
 * ============================================================================
 * Petunjuk Penggunaan:
 * 1. Buka Firebase Console (https://console.firebase.google.com/)
 * 2. Buat project baru atau pilih project Anda.
 * 3. Aktifkan Authentication -> Sign-in method -> Email/Password.
 * 4. Buat 1 akun Admin pada tab Users di Firebase Authentication.
 * 5. Aktifkan Cloud Firestore Database.
 * 6. Salin konfigurasi Web App Firebase Anda ke objek `firebaseConfig` di bawah.
 *
 * Catatan:
 * Jika `apiKey` masih bernilai placeholder ("GANTI_DENGAN_API_KEY_ANDA"),
 * aplikasi secara otomatis berjalan dalam Mode Penyimpanan Lokal (LocalStorage)
 * dengan struktur koleksi yang 100% identik (`kamar`, `penghuni`, `transaksi_sewa`,
 * `profil_kos`) sehingga seluruh 12 User Stories tetap dapat langsung diuji.
 */

export const firebaseConfig = {
  apiKey: "GANTI_DENGAN_API_KEY_ANDA",
  authDomain: "kost-ika-app.firebaseapp.com",
  projectId: "kost-ika-app",
  storageBucket: "kost-ika-app.appspot.com",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef1234567890"
};

/**
 * Kredensial Admin Default untuk Mode Lokal (ketika Firebase belum dikonfigurasi)
 */
export const defaultLocalAdmin = {
  email: "admin@kostika.com",
  password: "admin123",
  displayName: "Admin Kost Ika"
};

