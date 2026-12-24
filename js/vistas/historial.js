import { h, icono, segmentos } from '../componentes/dom.js';
import { chipEstado, cifra, FORMULA } from '../componentes/resumen.js';
import { periodo, resumirRango, totales } from '../calculo.js';
import { conSigno, num, plural } from '../formato.js';
import { hoy, mayuscula, nombreDia, nombreMes, rango, sumarDias, sumarMeses } from '../fecha.js';
import * as repo from '../datos/repositorio.js';

const estado = { tipo: 'semana', fecha: null };

export async function leerRango(desde, hasta) {
  const [registros, dias] = await Promise.all([repo.registrosEntre(desde, hasta), repo.diasEntre(desde, hasta)]);
  return resumirRango(desde, hasta, registros, dias);
}

export async function vistaHistorial({ irAFecha, redibujar }) {
  const f = estado.fecha || hoy();
  const { desde, hasta } = periodo(estado.tipo, f);
  const resumenes = (await leerRango(desde, hasta)).filter((r) => r.fecha <= hoy());
  const t = totales(resumenes, hoy());
  const mover = (n) => { estado.fecha = estado.tipo === 'semana' ? sumarDias(f, 7 * n) : sumarMeses(f, n); redibujar(); };
  const titulo = estado.tipo === 'semana' ? rango(desde, hasta) : mayuscula(nombreMes(f)) + ' ' + f.slice(0, 4);
  const dato = (nombre, m, signo) => h('div', h('span', nombre), h('b', m.total == null ? h('span.sin-dato', 'Sin dato') : (signo ? conSigno : num)(m.total) + ' kcal'),
    h('small', m.dias ? 'suma de ' + plural(m.dias, 'día', 'días') : ''));

  return h('div.vista',
    h('h1', 'Historial'),
    segmentos([['semana', 'Semana'], ['mes', 'Mes']], estado.tipo, (x) => { estado.tipo = x; redibujar(); }, 'Período'),
    h('div.fechas', h('button.boton-icono', { type: 'button', 'aria-label': 'Período anterior', onclick: () => mover(-1) }, icono('izquierda')),
      h('div.fecha-actual', h('h2', titulo)),
      h('button.boton-icono', { type: 'button', 'aria-label': 'Período siguiente', disabled: hasta >= hoy(), onclick: () => mover(1) }, icono('derecha'))),
    h('div.columnas',
      h('section.tarjeta', h('h2', estado.tipo === 'semana' ? 'Resumen de la semana' : 'Resumen del mes'),
        h('div.cifras', dato('Consumidas', t.consumidas), dato('Quemadas', t.quemadas), dato('Balance', t.balance, true)),
        h('p.formula', FORMULA + '. Se suma solo en los días completos.'),
        h('p.conteo', [plural(t.completos, 'día completo', 'días completos'), plural(t.pendientes, 'pendiente', 'pendientes'), t.vacios + ' sin registros'].join(', ') + '.')),
      h('ul.dias', [...resumenes].reverse().map((r) => h('li', h('button.dia', { type: 'button', class: r.estado, onclick: () => irAFecha(r.fecha) },
        h('span.dia-fecha', h('b', Number(r.fecha.slice(8))), h('small', nombreDia(r.fecha).slice(0, 3))),
        h('span.dia-datos', h('span', cifra(r.consumidas), h('small', 'consumidas')), h('span', cifra(r.quemadas), h('small', 'quemadas')), h('span', r.balance == null ? h('span.sin-dato', '\u2014') : conSigno(r.balance), h('small', 'balance'))),
        chipEstado(r)))))));
}
