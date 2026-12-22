import { rutaSinConexion, versionDeLaCacheSinConexion } from "@/config/sin-conexion";

export const dynamic = "force-static";

/** Instalación · Servir el service worker que solo guarda la pantalla sin conexión y los archivos estáticos de la app */
export function GET() {
  const guion = `const cache = ${JSON.stringify(versionDeLaCacheSinConexion)};
const sinConexion = ${JSON.stringify(rutaSinConexion)};
self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(cache).then((almacen) => almacen.add(new Request(sinConexion, { cache: "reload" }))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (evento) => {
  evento.waitUntil(caches.keys().then((nombres) => Promise.all(nombres.filter((nombre) => nombre !== cache).map((nombre) => caches.delete(nombre)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (evento) => {
  const pedido = evento.request;
  if (pedido.method !== "GET") return;
  const url = new URL(pedido.url);
  if (url.origin !== self.location.origin) return;
  if (pedido.mode === "navigate") {
    evento.respondWith(fetch(pedido).catch(() => caches.match(sinConexion).then((respuesta) => respuesta ?? Response.error())));
    return;
  }
  if (url.pathname.startsWith("/_next/static/")) {
    evento.respondWith(caches.open(cache).then((almacen) => almacen.match(pedido).then((guardada) => guardada ?? fetch(pedido).then((respuesta) => {
      if (respuesta.ok) void almacen.put(pedido, respuesta.clone());
      return respuesta;
    }))));
  }
});
`;
  return new Response(guion, {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "no-cache, max-age=0",
      "Service-Worker-Allowed": "/",
    },
  });
}
