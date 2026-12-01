// Service worker: la app abre y funciona sin internet.
// - Al instalarse guarda la app (HTML, estilos, código y datos de las marcas).
// - Código y páginas: primero la red (siempre la versión más nueva) y, si no hay señal o tarda, la copia guardada.
// - Imágenes: primero la copia guardada (no cambian) y se guardan conforme se van viendo.
// - Nunca guarda llamadas a Supabase ni a otros sitios (la sincronización las maneja aparte).
const VERSION = 'curvas-20261201081010';
const NUCLEO = [
  './', 'index.html', 'manifest.json', 'icono.svg',
  'css/styles.css?v=20261201081010', 'css/curvas.css?v=20261201081010',
  'js/curvas/app.js?v=20261201081010', 'js/curvas/calc.js?v=20261201081010', 'js/curvas/diagrama.js?v=20261201081010', 'js/curvas/marcas.js?v=20261201081010', 'js/curvas/proyectos.js?v=20261201081010',
  'js/curvas/nube.js?v=20261201081010', 'js/curvas/nube-config.js?v=20261201081010', 'js/curvas/identificador.js?v=20261201081010',
  'js/curvas/data-rexnord.js?v=20261201081010', 'js/curvas/data-regina.js?v=20261201081010', 'js/curvas/data-movex.js?v=20261201081010', 'js/curvas/data-systemplast.js?v=20261201081010', 'js/curvas/data-intralox.js?v=20261201081010',
  'assets/curvas/rexnord/seleccion-dibujo.jpg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(NUCLEO.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const conTiempo = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('lento')), ms))]);

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase, PDFs de fabricantes, etc.

  const esImagen = /\.(jpe?g|png|webp|gif|svg)$/i.test(url.pathname);
  if (esImagen) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(req, copia)); }
      return r;
    })));
    return;
  }
  // Red primero (con límite de tiempo para señal débil en planta), copia guardada si falla
  e.respondWith(
    // no-cache: siempre pregunta al servidor (si no cambió, responde rápido con 304)
    conTiempo(fetch(req, { cache: 'no-cache' }), 4000).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(req, copia)); }
      return r;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))),
  );
});
