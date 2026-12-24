// Hoja que sube desde abajo en el celular y se centra en la computadora.
import { h, icono } from './dom.js';

export function abrirVentana({ titulo, contenido, alto = false, alCerrar }) {
  const cuerpo = h('div.ventana-cuerpo');
  const nombre = h('h2', titulo);
  const dialogo = h('dialog.ventana', { 'aria-label': titulo, class: alto ? 'alta' : '' },
    h('header', nombre, h('button.boton-icono', { type: 'button', 'aria-label': 'Cerrar', onclick: () => dialogo.close() }, icono('cerrar'))),
    cuerpo);
  const api = {
    cerrar: () => dialogo.close(),
    titular: (t) => { nombre.textContent = t; dialogo.setAttribute('aria-label', t); },
    mostrar: (nodo) => { cuerpo.replaceChildren(nodo); cuerpo.scrollTop = 0; },
    dialogo,
  };
  dialogo.addEventListener('click', (e) => { if (e.target === dialogo) dialogo.close(); });
  dialogo.addEventListener('close', () => { dialogo.remove(); if (alCerrar) alCerrar(); });
  document.body.append(dialogo);
  const nodo = typeof contenido === 'function' ? contenido(api) : contenido;
  if (nodo) api.mostrar(nodo);
  dialogo.showModal();
  return api;
}

export function confirmar({ titulo, texto, aceptar, peligro }) {
  return new Promise((ok) => {
    let si = false;
    abrirVentana({
      titulo,
      alCerrar: () => ok(si),
      contenido: (v) => h('div.pila', h('p', texto), h('div.acciones',
        h('button.boton.suave', { type: 'button', onclick: v.cerrar }, 'Cancelar'),
        h('button.boton', { type: 'button', class: peligro ? 'peligro' : '', onclick: () => { si = true; v.cerrar(); } }, aceptar))),
    });
  });
}

let aviso;
/** Mensaje breve. Con `deshacer` ofrece volver atrás. */
export function avisar(texto, { error = false, deshacer } = {}) {
  if (aviso) aviso.remove();
  const mio = h('div.aviso', { role: 'status', class: error ? 'con-error' : '' }, h('span', texto),
    deshacer && h('button', { type: 'button', onclick: () => { mio.remove(); deshacer(); } }, 'Deshacer'));
  aviso = mio;
  const abiertos = document.querySelectorAll('dialog[open]');
  (abiertos[abiertos.length - 1] || document.body).append(mio);
  setTimeout(() => mio.remove(), deshacer || error ? 6000 : 2800);
}
