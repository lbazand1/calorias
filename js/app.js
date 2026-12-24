// Arranque y navegación.
import { h, icono } from './componentes/dom.js';
import { avisar } from './componentes/ventana.js';
import { alCambiar, iniciar, leerAjuste, guardarAjuste } from './datos/repositorio.js';
import { iniciarRespaldo } from './datos/respaldo.js';
import { cargarBiblioteca } from './alimentos.js';
import { hoy } from './fecha.js';
import { vistaHoy } from './vistas/hoy.js';
import { vistaHistorial } from './vistas/historial.js';
import { vistaAnalisis } from './vistas/analisis.js';
import { vistaAjustes } from './vistas/ajustes.js';

const VISTAS = { hoy: ['Día', vistaHoy], historial: ['Historial', vistaHistorial], analisis: ['Análisis', vistaAnalisis], ajustes: ['Ajustes', vistaAjustes] };
const zona = document.getElementById('vista');
const nav = document.getElementById('navegacion');
let actual = 'hoy', fecha = hoy(), ultimoHoy = hoy(), vuelta = 0;

async function dibujar({ arriba = false } = {}) {
  const mia = ++vuelta;
  let nodo;
  try {
    nodo = await VISTAS[actual][1]({ fecha, irAFecha, redibujar: dibujar });
  } catch (e) {
    console.error(e);
    nodo = h('p.vacio', 'No se pudo mostrar esta pantalla. ' + e.message);
  }
  if (mia !== vuelta) return;
  const y = scrollY;
  // Mantiene el alto para que la pantalla no salte al cambiar de contenido.
  zona.style.minHeight = zona.offsetHeight + 'px';
  zona.replaceChildren(nodo);
  scrollTo(0, arriba ? 0 : y);
  requestAnimationFrame(() => { zona.style.minHeight = ''; });
  nav.querySelectorAll('button').forEach((b) => b.toggleAttribute('aria-current', b.dataset.vista === actual));
}
function ir(vista) {
  actual = vista;
  history.replaceState(null, '', '#' + vista);
  return dibujar({ arriba: true });
}
function irAFecha(f) { fecha = f; return ir('hoy'); }

/** Si la app quedó abierta y cambió el día, "Hoy" pasa al día nuevo. */
function revisarDia() {
  if (hoy() === ultimoHoy) return;
  if (fecha === ultimoHoy) fecha = hoy();
  ultimoHoy = hoy();
  if (!document.querySelector('dialog[open]')) dibujar();
}

async function avisoInstalar() {
  const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (instalada || !/iPhone|iPad/.test(navigator.userAgent) || (await leerAjuste('ocultarInstalar'))) return;
  const aviso = h('div.instalar', h('p', h('b', 'Instálala antes de cargar datos. '), 'En Safari toca Compartir y luego "Agregar a inicio". La app instalada guarda sus datos aparte de los de esta página.'),
    h('button.enlace', { type: 'button', onclick: () => { aviso.remove(); guardarAjuste('ocultarInstalar', true); } }, 'Entendido'));
  zona.before(aviso);
}

async function arrancar() {
  nav.append(...Object.entries(VISTAS).map(([id, [nombre]]) =>
    h('button', { type: 'button', 'data-vista': id, onclick: () => { if (id === 'hoy') fecha = hoy(); ir(id); } }, icono(id), nombre)));
  try {
    await iniciar();
  } catch (e) {
    zona.replaceChildren(h('p.vacio', 'Este navegador no deja guardar datos. Si estás en una pestaña privada, abre la app en una normal.'));
    return;
  }
  await cargarBiblioteca().catch((e) => avisar(e.message, { error: true }));
  const pedida = location.hash.slice(1);
  if (VISTAS[pedida]) actual = pedida;
  alCambiar(() => dibujar());
  await dibujar({ arriba: true });
  iniciarRespaldo();
  avisoInstalar();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  document.addEventListener('visibilitychange', revisarDia);
  setInterval(revisarDia, 30000);
  if ('serviceWorker' in navigator) actualizarSola();
}
arrancar();

/** Al bajar una versión nueva, la app se recarga sola; si hay una ventana abierta, espera a que se cierre. */
function actualizarSola() {
  const habia = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then((r) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!habia) return;
    const espera = setInterval(() => {
      if (document.querySelector('dialog[open]')) return;
      clearInterval(espera);
      location.reload();
    }, 300);
  });
}
