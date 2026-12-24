// Crea elementos sin usar innerHTML: los textos que escribe la persona nunca se leen como código.
const SVG = 'http://www.w3.org/2000/svg';

function armar(el, attrs, hijos) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'open') el[k] = v;
    else if (k === 'class') el.setAttribute('class', v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...hijos.flat(Infinity).filter((x) => x != null && x !== false));
  return el;
}

/** h('p.nota', { id: 'x' }, 'texto') */
export function h(sel, attrs, ...hijos) {
  if (attrs != null && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
    hijos.unshift(attrs);
    attrs = {};
  }
  const [etiqueta, ...clases] = sel.split('.');
  const el = document.createElement(etiqueta || 'div');
  if (clases.length) el.className = clases.join(' ');
  if (attrs && 'class' in attrs) attrs = { ...attrs, class: [...clases, attrs.class].filter(Boolean).join(' ') };
  return armar(el, attrs, hijos);
}
export function s(etiqueta, attrs, ...hijos) {
  return armar(document.createElementNS(SVG, etiqueta), attrs, hijos);
}

const TRAZOS = {
  hoy: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  historial: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4',
  analisis: 'M5 20V11M12 20V4M19 20v-6',
  ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  mas: 'M12 5v14M5 12h14',
  izquierda: 'M15 5l-7 7 7 7',
  derecha: 'M9 5l7 7-7 7',
  cerrar: 'M6 6l12 12M18 6 6 18',
  buscar: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.5 16.5 21 21',
  reloj: 'M12 7v5l3 2M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
};
export const icono = (n) =>
  s('svg', { viewBox: '0 0 24 24', class: 'icono', 'aria-hidden': 'true' }, s('path', { d: TRAZOS[n] }));

/** Grupo de opciones excluyentes. */
export function segmentos(opciones, actual, alElegir, etiqueta) {
  return h('div.segmentos', { role: 'group', 'aria-label': etiqueta },
    opciones.map(([id, texto]) =>
      h('button', { type: 'button', 'aria-pressed': String(id === actual), onclick: () => id !== actual && alElegir(id) }, texto)));
}

let numero = 0;
/** Campo con etiqueta, ayuda y lugar para el error. */
export function campo(etiqueta, control, ayuda) {
  const id = control.id || (control.id = 'c' + ++numero);
  const error = h('span.error', { id: id + '-e', role: 'alert' });
  control.setAttribute('aria-describedby', id + '-e' + (ayuda ? ' ' + id + '-a' : ''));
  const el = h('div.campo', h('label', { for: id }, etiqueta), control, ayuda && h('span.ayuda', { id: id + '-a' }, ayuda), error);
  el.control = control;
  el.fallar = (texto) => {
    error.textContent = texto || '';
    control.toggleAttribute('aria-invalid', !!texto);
    if (texto) control.focus();
    return !texto;
  };
  control.addEventListener('input', () => el.fallar(''));
  return el;
}
