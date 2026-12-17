let timer;
try {
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Modul aplikasi belum merespons. Muat ulang halaman untuk mencoba lagi.")), 12000);
  });
  const { bootstrap } = await Promise.race([import("./main.js?v=2"), timeout]);
  clearTimeout(timer);
  await bootstrap();
} catch (error) {
  clearTimeout(timer);
  console.error("Kost Ika gagal dimulai.", error);
  const message = document.getElementById("login-error");
  message.textContent = error.message || "Muat ulang halaman untuk mencoba lagi.";
  message.classList.remove("hidden");
  document.getElementById("login-storage-badge").textContent = "Penyimpanan gagal dimuat";
  if (new URLSearchParams(location.search).get("mode") !== "local") {
    document.getElementById("login-switch-mode").classList.remove("hidden");
  }
}
