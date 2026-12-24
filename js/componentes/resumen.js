// Piezas del resumen que se repiten en varias pantallas.
import { h } from './dom.js';
import { num, conSigno } from '../formato.js';
import { corta, hoy, inicialDia, mayuscula, nombreDia } from '../fecha.js';
import { graficoBarras } from './grafico.js';

export const FORMULA = 'Balance = calorías consumidas \u2212 calorías quemadas';

export function chipEstado(r) {
  if (r.estado === 'completo') return h('span.chip.completo', 'Completo');
  if (r.estado === 'vacio') return h('span.chip.sin', 'Sin registros');
  return h('span.chip.pendiente', r.falta[0] === 'quemadas' ? 'Pendiente: quemadas' : 'Pendiente: comidas');
}

export const cifra = (v, vacio = 'Sin dato') => (v == null ? h('span.sin-dato', vacio) : num(v));

/** Dos barras en la misma escala: lo consumido y lo quemado del día. */
export function barrasDelDia(r) {
  const max = Math.max(r.consumidas || 0, r.quemadas || 0, 1);
  const barra = (nombre, clase, v, vacio) =>
    h('div.medida', h('span', h('i', { class: clase }), nombre), h('b', v == null ? h('span.sin-dato', vacio) : num(v) + ' kcal'),
      h('div.riel', v != null && h('div', { class: clase, style: 'width:' + Math.max(0.5, (v / max) * 100) + '%' })));
  return h('div.medidas',
    barra('Consumidas', 'c-consumidas', r.consumidas, 'Sin comidas'),
    barra('Quemadas', 'c-quemadas', r.quemadas, 'Pendiente de registrar'));
}

export function textoBalance(b) {
  if (b === 0) return 'Consumidas y quemadas iguales';
  return b > 0 ? 'Más consumidas que quemadas' : 'Más quemadas que consumidas';
}

export const MEDIDAS = {
  consumidas: { titulo: 'Calorías consumidas por día', clase: () => 'c-consumidas' },
  quemadas: { titulo: 'Calorías quemadas por día', clase: () => 'c-quemadas' },
  balance: { titulo: 'Balance diario', clase: (v) => (v >= 0 ? 'c-consumidas' : 'c-quemadas') },
};

export function graficoDiario(medida, resumenes, alElegir) {
  const m = MEDIDAS[medida];
  const mes = resumenes.length > 7;
  return graficoBarras({
    titulo: m.titulo,
    clases: m.clase,
    cadaEtiqueta: mes ? undefined : 1,
    grupos: resumenes.map((r) => ({
      etiqueta: mes ? corta(r.fecha) : inicialDia(r.fecha) + ' ' + Number(r.fecha.slice(8)),
      larga: mayuscula(nombreDia(r.fecha)) + ' ' + corta(r.fecha),
      valores: [r[medida]],
      tenue: r.estado === 'pendiente',
      futuro: r.fecha > hoy(),
    })),
    detalle: (g) => [['', g.futuro ? 'Día futuro' : g.valores[0] == null ? 'Sin dato' : (medida === 'balance' ? conSigno(g.valores[0]) : num(g.valores[0])) + ' kcal']].concat(g.tenue ? [['', 'Día pendiente']] : []),
    alElegir: (i) => resumenes[i].fecha <= hoy() && alElegir(resumenes[i].fecha),
  });
}
