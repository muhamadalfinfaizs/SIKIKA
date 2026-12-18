let timer;
try {
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Modul aplikasi belum merespons. Muat ulang halaman untuk mencoba lagi.")), 12000);
  });
  const { bootstrap } = await Promise.race([import("./main.js?v=13"), timeout]);
  clearTimeout(timer);
  await bootstrap();
} catch (error) {
  clearTimeout(timer);
  console.error("SIKIKA gagal dimulai.", error);
  const message = document.getElementById("login-error");
  message.textContent = "Aplikasi gagal dimuat. Muat ulang halaman untuk mencoba lagi.";
  message.classList.remove("hidden");
} finally {
  document.getElementById("login-loading").classList.add("hidden");
}
