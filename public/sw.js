// Notifications de la messagerie (reçues même quand le CRM est fermé)
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = { titre: "CarActif", corps: event.data ? event.data.text() : "" }; }
  event.waitUntil(
    self.registration.showNotification(d.titre || "CarActif", {
      body: d.corps || "Nouveau message",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: d.tag || "messagerie",
      renotify: true,
      data: { conv: d.conv || null },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const conv = event.notification.data && event.notification.data.conv;
  const url = conv ? `/messagerie?conv=${conv}` : "/messagerie";
  event.waitUntil((async () => {
    const fenetres = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const f of fenetres) {
      if ("focus" in f) {
        await f.focus();
        if ("navigate" in f) { try { await f.navigate(url); } catch { /* ignore */ } }
        return;
      }
    }
    await self.clients.openWindow(url);
  })());
});
