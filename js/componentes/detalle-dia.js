// Detalle de un día al tocarlo en un gráfico.
import { h, icono } from './dom.js';
import { abrirVentana } from './ventana.js';
import { barrasDelDia, chipEstado } from './resumen.js';
import { leerResumen, comidasDelDia } from '../vistas/hoy.js';
import { conSigno } from '../formato.js';
import { hoy, larga, mayuscula, sumarDias } from '../fecha.js';

export function abrirDetalle(fecha, irAFecha) {
  const v = abrirVentana({ titulo: '' });
  const mostrar = async (f) => {
    const r = await leerResumen(f);
    v.titular(mayuscula(larga(f)));
    v.mostrar(h('div.pila',
      h('div.fila-entre', h('button.boton-icono', { type: 'button', 'aria-label': 'Día anterior', onclick: () => mostrar(sumarDias(f, -1)) }, icono('izquierda')), chipEstado(r),
        h('button.boton-icono', { type: 'button', 'aria-label': 'Día siguiente', disabled: f >= hoy(), onclick: () => mostrar(sumarDias(f, 1)) }, icono('derecha'))),
      barrasDelDia(r),
      h('div.balance', h('span', 'Balance'), r.balance == null ? h('b.sin-dato', r.quemadas == null ? 'Pendiente de registrar' : 'Pendiente: faltan comidas') : h('b', conSigno(r.balance) + ' kcal')),
      r.comidas ? comidasDelDia(r) : h('p.vacio', 'Sin comidas registradas.'),
      f <= hoy() && h('button.boton.ancho', { type: 'button', onclick: () => { v.cerrar(); irAFecha(f); } }, 'Abrir este día')));
  };
  mostrar(fecha);
}
