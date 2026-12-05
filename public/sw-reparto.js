// "Service worker" de la app del repartidor: un archivito que el navegador deja
// funcionando en segundo plano, aunque la app esté cerrada o el celular bloqueado.
// Lo registra components/reparto/NotificacionesReparto.tsx (solo para /reparto).
// Hace tres cosas:
//   1. Cuando llega una notificación del servidor (lib/push-envio.ts), la muestra.
//   2. Si la app está abierta, le avisa al instante para que actualice la lista y suene
//      (sin esperar a la próxima actualización automática). Lo escucha ListaReparto.tsx.
//   3. Cuando el repartidor la toca, abre (o trae al frente) su pantalla de pedidos.
// Está en public/ porque el navegador lo pide como un archivo suelto. Es JavaScript
// común (no pasa por Next.js), así que se escribe sin TypeScript.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (evento) => evento.waitUntil(self.clients.claim()));

self.addEventListener("push", (evento) => {
  let mensaje = {};
  try {
    mensaje = evento.data ? evento.data.json() : {};
  } catch {
    mensaje = { cuerpo: evento.data ? evento.data.text() : "" };
  }
  const avisarPantallas = self.clients
    .matchAll({ type: "window", includeUncontrolled: true })
    .then((ventanas) => ventanas.forEach((v) => v.postMessage({ tipo: "pedido-nuevo" })));
  const mostrar = self.registration.showNotification(mensaje.titulo || "Smashing Buu · Reparto", {
    body: mensaje.cuerpo || "Tenés un pedido nuevo.",
    tag: mensaje.etiqueta || "reparto",
    renotify: true, // si llega otra con la misma etiqueta, vuelve a sonar
    icon: "/reparto/icono-192.png",
    badge: "/reparto/icono-192.png",
    vibrate: [400, 150, 400],
    data: { url: mensaje.url || "/reparto" },
  });
  evento.waitUntil(Promise.all([avisarPantallas, mostrar]));
});

self.addEventListener("notificationclick", (evento) => {
  evento.notification.close();
  const destino = new URL(evento.notification.data?.url || "/reparto", self.location.origin).href;
  evento.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ventanas) => {
      const abierta = ventanas.find((v) => v.url.startsWith(self.location.origin + "/reparto"));
      if (abierta) {
        abierta.navigate(destino).catch(() => {});
        return abierta.focus();
      }
      return self.clients.openWindow(destino);
    }),
  );
});
