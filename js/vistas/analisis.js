import { h, icono, segmentos, campo } from '../componentes/dom.js';
import { avisar } from '../componentes/ventana.js';
import { FORMULA, graficoDiario, MEDIDAS } from '../componentes/resumen.js';
import { graficoBarras, leyenda, tabla } from '../componentes/grafico.js';
import { abrirDetalle } from '../componentes/detalle-dia.js';
import { leerRango } from './historial.js';
import { agrupar, periodo, periodoAnterior, totales } from '../calculo.js';
import { conSigno, num, plural } from '../formato.js';
import { cantidadDias, corta, hoy, inicioMes, inicioSemana, mayuscula, nombreMes, rango, sumarDias, sumarMeses } from '../fecha.js';

const estado = { tipo: 'semana', fecha: null, desde: null, hasta: null, promedios: 'semana' };
const LEYENDA_DIA = [['c-consumidas', 'Día completo'], ['c-consumidas tenue', 'Día pendiente'], ['hueco', 'Sin dato']];
const texto = (v, signo) => (v == null ? 'Sin dato' : (signo ? conSigno : num)(v));

export async function vistaAnalisis({ irAFecha, redibujar }) {
  if (!estado.hasta) { estado.hasta = hoy(); estado.desde = sumarDias(hoy(), -29); }
  const f = estado.fecha || hoy();
  const { desde, hasta } = estado.tipo === 'rango' ? estado : periodo(estado.tipo, f);
  const previo = periodoAnterior(estado.tipo, desde, hasta);
  const [actual, antes] = await Promise.all([leerRango(desde, hasta), leerRango(previo.desde, previo.hasta)]);
  const elegir = (d) => abrirDetalle(d, irAFecha);
  const mover = (n) => { estado.fecha = estado.tipo === 'semana' ? sumarDias(f, 7 * n) : sumarMeses(f, n); redibujar(); };

  return h('div.vista',
    h('h1', 'Análisis'),
    segmentos([['semana', 'Semana'], ['mes', 'Mes'], ['rango', 'Rango']], estado.tipo, (x) => { estado.tipo = x; redibujar(); }, 'Período'),
    estado.tipo === 'rango' ? formularioRango(redibujar)
      : h('div.fechas', h('button.boton-icono', { type: 'button', 'aria-label': 'Período anterior', onclick: () => mover(-1) }, icono('izquierda')),
        h('div.fecha-actual', h('h2', estado.tipo === 'semana' ? rango(desde, hasta) : mayuscula(nombreMes(f)) + ' ' + f.slice(0, 4))),
        h('button.boton-icono', { type: 'button', 'aria-label': 'Período siguiente', disabled: hasta >= hoy(), onclick: () => mover(1) }, icono('derecha'))),
    h('div.graficos',
      ['consumidas', 'quemadas', 'balance'].map((m) => h('section.tarjeta', { class: m === 'balance' && 'entera' }, h('h2', MEDIDAS[m].titulo),
        h('p.sub', 'kcal, ' + rango(desde, hasta) + '. Toca un día para ver el detalle.'),
        graficoDiario(m, actual, elegir),
        m === 'balance'
          ? [leyenda(['c-consumidas', 'Más consumidas'], ['c-quemadas', 'Más quemadas'], ['hueco', 'Sin dato']), h('p.formula', FORMULA)]
          : leyenda(...LEYENDA_DIA.map(([c, t]) => [c.replace('c-consumidas', 'c-' + m), t])))),
      comparacion(actual, antes, previo, desde, hasta),
      await promedios(hasta, redibujar)),
    h('details.tarjeta', h('summary', 'Ver los datos en tabla'),
      tabla(['Día', 'Consumidas', 'Quemadas', 'Balance'], actual.filter((r) => r.fecha <= hoy()).map((r) => [corta(r.fecha), texto(r.consumidas), texto(r.quemadas), texto(r.balance, true)]))));
}

function formularioRango(redibujar) {
  const desde = campo('Desde', h('input', { type: 'date', value: estado.desde, max: hoy() }));
  const hasta = campo('Hasta', h('input', { type: 'date', value: estado.hasta, max: hoy() }));
  const aplicar = () => {
    const a = desde.control.value, b = hasta.control.value;
    if (!a || !b) return;
    if (a > b) return desde.fallar('Tiene que ser anterior a la fecha final.');
    if (b > hoy()) return hasta.fallar('No puede ser futura.');
    if (cantidadDias(a, b) > 366) return desde.fallar('Elige un rango de hasta un año.');
    Object.assign(estado, { desde: a, hasta: b });
    redibujar();
  };
  desde.control.addEventListener('change', aplicar);
  hasta.control.addEventListener('change', aplicar);
  return h('div.par', desde, hasta);
}

function comparacion(actual, antes, previo, desde, hasta) {
  const a = totales(actual.filter((r) => r.fecha <= hoy()), hoy()), b = totales(antes, hoy());
  const nombre = { semana: ['Esta semana', 'Semana anterior'], mes: ['Este mes', 'Mes anterior'], rango: ['Este rango', 'Rango anterior'] }[estado.tipo];
  if (hasta < hoy() && estado.tipo !== 'rango') nombre[0] = estado.tipo === 'semana' ? 'Semana elegida' : 'Mes elegido';
  const medidas = [['consumidas', 'Consumidas'], ['quemadas', 'Quemadas'], ['balance', 'Balance']];
  const dif = (m) => (a[m].promedio == null || b[m].promedio == null ? 'Sin dato' : conSigno(a[m].promedio - b[m].promedio));
  return h('section.tarjeta', h('h2', 'Comparación de períodos'),
    h('p.sub', 'Promedio por día en kcal. ' + nombre[0] + ' (' + rango(desde, hasta) + ') y ' + nombre[1].toLowerCase() + ' (' + rango(previo.desde, previo.hasta) + ').'),
    graficoBarras({
      titulo: 'Comparación de períodos', clases: ['c-antes', 'c-actual'], conValor: true, cadaEtiqueta: 1,
      grupos: medidas.map(([m, t]) => ({ etiqueta: t, larga: t, valores: [b[m].promedio, a[m].promedio] })),
      detalle: (g) => [[nombre[1], texto(g.valores[0])], [nombre[0], texto(g.valores[1])]],
    }),
    leyenda(['c-antes', nombre[1]], ['c-actual', nombre[0]], ['hueco', 'Sin dato']),
    tabla(['', nombre[1], nombre[0], 'Diferencia'], [
      ...medidas.map(([m, t]) => [t, texto(b[m].promedio, m === 'balance'), texto(a[m].promedio, m === 'balance'), dif(m)]),
      ['Días completos', b.completos + ' de ' + b.dias, a.completos + ' de ' + a.dias, ''],
    ]),
    h('p.nota-pie', 'Cada promedio usa solo los días con ese dato. Hoy entra cuando el día está completo.'));
}

async function promedios(hastaPeriodo, redibujar) {
  const porSemana = estado.promedios === 'semana';
  const fin = hastaPeriodo > hoy() ? hoy() : hastaPeriodo;
  const inicio = porSemana ? sumarDias(inicioSemana(fin), -7 * 7) : sumarMeses(inicioMes(fin), -5);
  const grupos = agrupar(await leerRango(inicio, fin), estado.promedios, hoy());
  const nombre = (g) => (porSemana ? corta(g.inicio) : nombreMes(g.inicio).slice(0, 3));
  const largo = (g) => (porSemana ? 'Semana del ' + corta(g.inicio) : mayuscula(nombreMes(g.inicio)) + ' ' + g.inicio.slice(0, 4));
  return h('section.tarjeta', h('h2', porSemana ? 'Promedios semanales' : 'Promedios mensuales'),
    segmentos([['semana', 'Por semana'], ['mes', 'Por mes']], estado.promedios, (x) => { estado.promedios = x; redibujar(); }, 'Agrupar promedios'),
    h('p.sub', 'kcal por día, ' + (porSemana ? '8 semanas' : '6 meses') + ' hasta el ' + corta(fin) + '.'),
    graficoBarras({
      titulo: 'Promedios', clases: ['c-consumidas', 'c-quemadas'], minimo: 30,
      grupos: grupos.map((g) => ({ etiqueta: nombre(g), larga: largo(g), valores: [g.consumidas.promedio, g.quemadas.promedio], balance: g.balance.promedio })),
      detalle: (g) => [['consumidas', texto(g.valores[0])], ['quemadas', texto(g.valores[1])], ['balance', texto(g.balance, true)]],
    }),
    leyenda(['c-consumidas', 'Consumidas'], ['c-quemadas', 'Quemadas'], ['hueco', 'Sin dato']),
    tabla([porSemana ? 'Semana' : 'Mes', 'Consumidas', 'Quemadas', 'Balance'], grupos.map((g) => [nombre(g), texto(g.consumidas.promedio), texto(g.quemadas.promedio), texto(g.balance.promedio, true)]).reverse()));
}
