// Gráficos de barras en SVG. Un valor null deja un hueco con una marca vacía, nunca una barra en cero.
import { h, s } from './dom.js';
import { num } from '../formato.js';

const ALTO = 190, ARRIBA = 14, ABAJO = 26, EJE = 50;

function escala(valores) {
  const max = Math.max(0, ...valores), min = Math.min(0, ...valores);
  const tramo = Math.max(max - min, 100) / 4;
  const p = 10 ** Math.floor(Math.log10(tramo));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= tramo);
  const marcas = [];
  for (let v = Math.floor(min / paso) * paso; v <= Math.ceil(max / paso) * paso + 1; v += paso) marcas.push(v);
  if (marcas.length < 2) marcas.push(paso);
  return { marcas, min: marcas[0], max: marcas[marcas.length - 1] };
}

/** Barra con la punta redondeada y la base recta, hacia arriba o hacia abajo. */
function barra(x, ancho, y0, y1) {
  const r = Math.min(4, ancho / 2, Math.abs(y1 - y0));
  const d = y1 < y0 ? 1 : -1;
  return `M${x} ${y0}V${y1 + d * r}Q${x} ${y1} ${x + r} ${y1}H${x + ancho - r}Q${x + ancho} ${y1} ${x + ancho} ${y1 + d * r}V${y0}Z`;
}

/**
 * @param grupos  [{ etiqueta, larga, valores: [número|null], tenue, futuro }]
 * @param clases  una clase de color por serie, o una función (valor, i) => clase
 * @param detalle (grupo) => [[texto, valor]] para el globo
 * @param alElegir (indice) => void
 */
export function graficoBarras({ titulo, grupos, clases, detalle, alElegir, conValor = false, cadaEtiqueta, minimo = 9 }) {
  const eje = s('svg', { class: 'g-eje', width: EJE, height: ALTO, 'aria-hidden': 'true' });
  const lienzo = s('svg', { height: ALTO, 'aria-hidden': 'true' });
  const globo = h('div.g-globo', { hidden: true });
  const plano = h('div.g-plano', {
    tabindex: '0', role: 'group',
    'aria-label': titulo + '. Usa las flechas para recorrer' + (alElegir ? ' y Enter para ver el detalle.' : '.'),
  }, lienzo);
  const voz = h('span.solo-lector', { 'aria-live': 'polite' });
  const el = h('div.grafico', eje, plano, globo, voz);

  const todos = grupos.flatMap((g) => g.valores).filter((v) => v != null);
  if (!todos.length) return h('p.vacio', 'Sin datos en este período.');
  const e = escala(todos);
  const y = (v) => ARRIBA + ((e.max - v) / (e.max - e.min)) * (ALTO - ARRIBA - ABAJO);
  const series = grupos[0].valores.length;
  const clase = (v, i) => (typeof clases === 'function' ? clases(v, i) : clases[i]);
  let paso = 0, activo = -1, conTeclado = false, luz;

  eje.append(...e.marcas.map((m) => s('text', { x: EJE - 6, y: y(m) + 4, 'text-anchor': 'end' }, num(m))));

  function dibujar() {
    const libre = el.clientWidth - EJE;
    if (libre <= 0) return;
    paso = Math.max(minimo, libre / grupos.length);
    const ancho = paso * grupos.length;
    // Con el valor escrito encima, las barras se separan para que las cifras no se pisen.
    const aire = conValor ? 16 : 2;
    const util = Math.min(24 * series + aire * (series - 1), paso * (paso < 14 ? 0.72 : conValor ? 0.86 : 0.62));
    const b = (util - aire * (series - 1)) / series;
    lienzo.setAttribute('width', ancho);
    luz = s('rect', { class: 'g-luz', y: ARRIBA, height: ALTO - ARRIBA - ABAJO, width: paso, x: 0, visibility: 'hidden' });
    const cada = cadaEtiqueta || Math.max(1, Math.ceil(46 / paso));
    lienzo.replaceChildren(
      luz,
      ...e.marcas.map((m) => s('line', { class: m === 0 ? 'g-base' : 'g-linea', x1: 0, x2: ancho, y1: y(m), y2: y(m) })),
      ...grupos.flatMap((g, i) => {
        const x0 = i * paso + (paso - util) / 2;
        const marcas = g.valores.flatMap((v, k) => {
          const x = x0 + k * (b + aire);
          if (g.futuro) return [];
          if (v == null) return [s('circle', { class: 'g-hueco', cx: x + b / 2, cy: y(0) - 5, r: Math.min(3, Math.max(2, b / 3)) })];
          const p = [v === 0
            ? s('rect', { class: clase(v, k), x, width: b, y: y(0) - 1, height: 2 })
            : s('path', { class: clase(v, k) + (g.tenue ? ' g-tenue' : ''), d: barra(x, b, y(0), y(v)) })];
          if (conValor) p.push(s('text', { class: 'g-valor', x: x + b / 2, y: v < 0 ? y(v) + 13 : y(v) - 4, 'text-anchor': 'middle' }, num(v)));
          return p;
        });
        const mitad = g.etiqueta.length * 3.3, centro = i * paso + paso / 2;
        // Una etiqueta que no entra al final se omite; la primera se corre para que entre.
        const rotulo = i % cada === 0 && (cada === 1 || centro + mitad <= ancho) &&
          s('text', { x: Math.max(mitad, centro), y: ALTO - 8, 'text-anchor': 'middle' }, g.etiqueta);
        return rotulo ? [...marcas, rotulo] : marcas;
      }),
    );
    marcar(activo);
  }

  function marcar(i) {
    activo = i;
    if (!luz) return;
    if (i < 0) { luz.setAttribute('visibility', 'hidden'); globo.hidden = true; return; }
    luz.setAttribute('x', i * paso);
    luz.setAttribute('visibility', 'visible');
    const g = grupos[i];
    globo.replaceChildren(h('b', g.larga), ...detalle(g).map(([t, v]) => h('span', h('strong', v), ' ' + t)));
    globo.hidden = false;
    const centro = EJE + i * paso + paso / 2 - plano.scrollLeft;
    const mitad = globo.offsetWidth / 2;
    globo.style.left = Math.min(Math.max(centro, mitad), Math.max(mitad, el.clientWidth - mitad)) + 'px';
  }
  const indice = (ev) => {
    const x = ev.clientX - lienzo.getBoundingClientRect().left;
    return Math.min(grupos.length - 1, Math.max(0, Math.floor(x / paso)));
  };
  plano.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse') marcar(indice(ev)); });
  plano.addEventListener('pointerleave', () => marcar(-1));
  plano.addEventListener('blur', () => marcar(-1));
  plano.addEventListener('scroll', () => marcar(conTeclado ? activo : -1));
  plano.addEventListener('pointerdown', () => { conTeclado = false; });
  plano.addEventListener('click', (ev) => {
    const i = indice(ev);
    if (alElegir) { marcar(-1); alElegir(i); } else marcar(i);
  });
  plano.addEventListener('keydown', (ev) => {
    const mover = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
    if (mover) {
      conTeclado = true;
      ev.preventDefault();
      const i = activo < 0 ? (mover > 0 ? 0 : grupos.length - 1) : Math.min(grupos.length - 1, Math.max(0, activo + mover));
      plano.scrollLeft = i * paso - plano.clientWidth / 2;
      marcar(i);
      voz.textContent = grupos[i].larga + ': ' + detalle(grupos[i]).map(([t, v]) => t + ' ' + v).join(', ');
    } else if (ev.key === 'Enter' && activo >= 0 && alElegir) {
      ev.preventDefault(); // si no, el mismo Enter cierra la ventana que se abre
      alElegir(activo);
    }
  });

  let primera = true;
  new ResizeObserver(() => {
    dibujar();
    if (primera && el.clientWidth) { plano.scrollLeft = plano.scrollWidth; primera = false; }
  }).observe(el);
  return el;
}

export const leyenda = (...partes) =>
  h('ul.leyenda', partes.map(([clase, texto]) => h('li', h('i', { class: clase }), texto)));

export function tabla(titulos, filas) {
  return h('div.tabla', h('table',
    h('thead', h('tr', titulos.map((t) => h('th', { scope: 'col' }, t)))),
    h('tbody', filas.map((f) => h('tr', f.map((c, i) => h(i ? 'td' : 'th', i ? {} : { scope: 'row' }, c)))))));
}
