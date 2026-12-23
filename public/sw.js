// Service Worker JogSen: khusus Web Push & klik notifikasi (tanpa caching fetch).
// Sengaja tidak menyimpan HTML/API agar data antar akun tidak pernah tercampur.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }

  const urgent = Boolean(data.urgent);
  const title = data.title || "JogSen";
  const body = data.body || (urgent ? "Nama kamu dipanggil oleh boss." : "Ada pengumuman baru dari boss.");
  const url = typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/karyawan/notifikasi";
  const tag = data.tag || data.notifId || "jogsen-notif";

  event.waitUntil(
    (async () => {
      // 1. WAJIB tampilkan notifikasi sistem TERLEBIH DAHULU sebelum operasi lain
      //    supaya proses bangun latar belakang (cold wake) di Android/iOS tidak pernah gagal/dibatalkan OS.
      try {
        await self.registration.showNotification(title, {
          body,
          icon: "/pwa-icon-192.png",
          badge: "/pwa-badge-96.png",
          tag,
          silent: false,
          renotify: true,
          requireInteraction: urgent,
          vibrate: urgent ? [300, 120, 300, 120, 420] : [180, 80, 180],
          data: { url, notifId: data.notifId || null },
          actions: [{ action: "open", title: urgent ? "Buka sekarang" : "Lihat" }],
        });
      } catch {
        // Fallback minimal jika browser (mis. Safari/WebView lama) menolak salah satu opsi seperti actions/vibrate.
        await self.registration.showNotification(title, {
          body,
          icon: "/pwa-icon-192.png",
          tag,
          silent: false,
          data: { url, notifId: data.notifId || null },
        });
      }

      // 2. Setelah notifikasi sistem terjamin tampil, beri tahu tab JogSen yang masih terbuka (jika ada).
      try {
        const openClients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        for (const c of openClients) {
          if (c.url.startsWith(self.location.origin)) {
            c.postMessage({ type: "JOGSEN_PUSH", urgent, notifId: data.notifId || null });
          }
        }
      } catch {
        // Abaikan jika tidak ada window client aktif.
      }
    })(),
  );
});

// Jika browser merotasi endpoint push di latar belakang, langganan otomatis diperbarui.
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const appKey = event.oldSubscription?.options?.applicationServerKey;
        if (!appKey) return;
        await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appKey,
        });
      } catch {
        // Akan disinkronkan ulang saat user membuka aplikasi.
      }
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    event.notification.data && typeof event.notification.data.url === "string"
      ? event.notification.data.url
      : "/karyawan/notifikasi";

  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of allClients) {
        if ("focus" in client && client.url.startsWith(self.location.origin)) {
          await client.focus();
          if ("navigate" in client) {
            try {
              await client.navigate(targetUrl);
            } catch {
              // Abaikan kalau navigasi dibatasi browser.
            }
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })(),
  );
});
