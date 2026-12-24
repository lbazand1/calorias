// Deja la app guardada en el celular para que abra sin señal.
// Al cambiar cualquier archivo, sube VERSION: el celular baja lo nuevo y borra lo anterior.
const VERSION = 'calorias-2';
const ARCHIVOS = [
  './', 'index.html', 'estilos.css', 'manifest.webmanifest', 'datos/alimentos.json',
  'iconos/icono.svg', 'iconos/icono-180.png', 'iconos/icono-192.png', 'iconos/icono-512.png',
  'js/app.js', 'js/alimentos.js', 'js/busqueda.js', 'js/calculo.js', 'js/fecha.js', 'js/formato.js',
  'js/componentes/dom.js', 'js/componentes/ventana.js', 'js/componentes/grafico.js', 'js/componentes/resumen.js', 'js/componentes/detalle-dia.js',
  'js/datos/contrato.js', 'js/datos/indexeddb.js', 'js/datos/repositorio.js', 'js/datos/respaldo.js',
  'js/vistas/hoy.js', 'js/vistas/registro.js', 'js/vistas/historial.js', 'js/vistas/analisis.js', 'js/vistas/ajustes.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // En github.io varias apps comparten dirección: solo se borran las versiones viejas de esta.
  e.waitUntil(caches.keys()
    .then((k) => Promise.all(k.filter((x) => x.startsWith('calorias-') && x !== VERSION).map((x) => caches.delete(x))))
    .then(() => self.clients.claim()));
});
// Primero lo guardado: abre al instante, con o sin señal, y todos los archivos son de la misma versión.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
