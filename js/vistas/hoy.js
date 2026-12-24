import { h, icono, campo } from '../componentes/dom.js';
import { abrirVentana, avisar } from '../componentes/ventana.js';
import { barrasDelDia, chipEstado, FORMULA, textoBalance } from '../componentes/resumen.js';
import { abrirRegistro } from './registro.js';
import { CATEGORIAS, resumirDia, sumarKcal, leerNumero } from '../calculo.js';
import { conSigno, num, plural, porciones } from '../formato.js';
import { hoy, larga, mayuscula, sumarDias } from '../fecha.js';
import * as repo from '../datos/repositorio.js';

export async function leerResumen(fecha) {
  const [registros, dia] = await Promise.all([repo.registrosEntre(fecha, fecha), repo.leerDia(fecha)]);
  registros.sort((a, b) => a.hora.localeCompare(b.hora));
  return resumirDia(fecha, registros, dia ? dia.quemadas : null);
}

export function comidasDelDia(r, alTocar) {
  return CATEGORIAS.map((c) => {
    const lista = r.registros.filter((x) => x.categoria === c.id);
    if (!lista.length) return null;
    return h('section.grupo', h('header', h('h3', c.nombre), h('b', (lista.some((x) => x.aproximado) ? '≈ ' : '') + num(sumarKcal(lista)) + ' kcal')),
      h('ul', lista.map((x) => h('li', h(alTocar ? 'button.registro' : 'div.registro', alTocar ? { type: 'button', 'aria-label': 'Editar ' + x.nombre, onclick: () => alTocar(x) } : {},
        h('span', h('b', x.nombre), h('small', x.hora + ' · ' + porciones(x.items)), x.nota && h('small.nota', x.nota)),
        h('span.valor', (x.aproximado ? '≈ ' : '') + num(x.kcal), h('small', 'kcal')))))));
  });
}

export function abrirQuemadas(fecha, actual) {
  const c = campo('Calorías quemadas (kcal)', h('input', { inputmode: 'numeric', autocomplete: 'off', value: actual == null ? '' : String(actual) }),
    'Usa siempre el mismo dato de tu reloj. Si muestra activas y totales, las totales incluyen lo que gastas en reposo.');
  const v = abrirVentana({
    titulo: 'Calorías de tu reloj',
    contenido: h('form.pila', {
      novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        const n = leerNumero(c.control.value);
        if (!c.control.value.trim()) return c.fallar('Escribe el valor que muestra tu reloj.');
        if (n == null) return c.fallar('Escribe solo números, por ejemplo 2150.');
        if (n < 0) return c.fallar('El valor no puede ser negativo.');
        try { await repo.guardarQuemadas(fecha, n); } catch (err) { return c.fallar(err.message); }
        v.cerrar();
        avisar('Calorías quemadas guardadas.');
      },
    },
    h('p', mayuscula(larga(fecha)) + '. Este dato lo escribes tú: la app no está conectada con el reloj.'), c,
    h('div.acciones',
      actual != null && h('button.boton.suave', { type: 'button', onclick: async () => {
        await repo.borrarQuemadas(fecha);
        v.cerrar();
        avisar('Dato borrado.', { deshacer: () => repo.guardarQuemadas(fecha, actual) });
      } }, 'Borrar dato'),
      h('button.boton', 'Guardar'))),
  });
  requestAnimationFrame(() => { c.control.focus(); c.control.select(); });
}

export async function vistaHoy({ fecha, irAFecha }) {
  const r = await leerResumen(fecha);
  const esHoy = fecha === hoy();
  const selector = h('input.fecha-oculta', { type: 'date', value: fecha, max: hoy(), 'aria-label': 'Elegir fecha', onchange: (e) => { if (e.target.value && e.target.value <= hoy()) irAFecha(e.target.value); } });
  const agregar = () => abrirRegistro({ fecha });

  return h('div.vista',
    h('div.fechas',
      h('button.boton-icono', { type: 'button', 'aria-label': 'Día anterior', onclick: () => irAFecha(sumarDias(fecha, -1)) }, icono('izquierda')),
      h('div.fecha-actual', h('h1', esHoy ? 'Hoy' : mayuscula(larga(fecha)).split(' ')[0]), h('span', esHoy ? larga(fecha) : larga(fecha).replace(/^\S+ /, '')), selector),
      h('button.boton-icono', { type: 'button', 'aria-label': 'Día siguiente', disabled: esHoy, onclick: () => irAFecha(sumarDias(fecha, 1)) }, icono('derecha'))),
    !esHoy && h('button.enlace.centro', { type: 'button', onclick: () => irAFecha(hoy()) }, 'Volver a hoy'),
    h('div.columnas',
      h('section.tarjeta.resumen', { 'aria-label': 'Resumen del día' },
        h('header', h('h2', 'Resumen del día'), chipEstado(r)),
        barrasDelDia(r),
        h('div.balance', h('span', 'Balance'),
          r.balance == null
            ? h('b.sin-dato', r.quemadas == null ? 'Pendiente de registrar' : 'Pendiente: falta registrar comidas')
            : [h('b', (r.aproximado ? '≈ ' : '') + conSigno(r.balance) + ' kcal'), h('small', textoBalance(r.balance))]),
        h('p.formula', FORMULA),
        h('p.conteo', plural(r.comidas, 'comida registrada', 'comidas registradas') + (r.aproximado ? '. El signo ≈ marca valores aproximados.' : '.')),
        h('button.boton.suave.ancho', { type: 'button', onclick: () => abrirQuemadas(fecha, r.quemadas) }, icono('reloj'),
          r.quemadas == null ? 'Registrar calorías del reloj' : 'Corregir calorías del reloj')),
      h('section.comidas', { 'aria-label': 'Comidas' },
        r.comidas ? comidasDelDia(r, (x) => abrirRegistro({ fecha, registro: x }))
          : h('div.tarjeta.vacio', h('b', 'Todavía no hay comidas en este día'), h('p', 'Busca un alimento, indica la cantidad y la app calcula las calorías.')))),
    h('button.boton.flotante', { type: 'button', onclick: agregar }, icono('mas'), 'Agregar comida'));
}
