// Alta y edición de una comida: buscar, indicar la porción y guardar.
import { h, icono, campo, segmentos } from '../componentes/dom.js';
import { abrirVentana, avisar } from '../componentes/ventana.js';
import { buscar, nombreFuente, enlaceUsda } from '../alimentos.js';
import { CATEGORIAS, categoriaSegunHora, nombreCategoria, kcalPorcion, leerNumero, sumarKcal } from '../calculo.js';
import { num, num1, normalizar, porcion, porReferencia } from '../formato.js';
import { hoy, horaActual, larga } from '../fecha.js';
import * as repo from '../datos/repositorio.js';

const HORA_TIPICA = { desayuno: '08:00', almuerzo: '13:00', merienda: '17:00', cena: '21:00', snack: '11:00' };

export function abrirRegistro({ fecha, registro, categoria }) {
  const nuevo = !registro;
  const hora = fecha === hoy() && !categoria ? horaActual() : HORA_TIPICA[categoria || 'almuerzo'];
  const borrador = nuevo
    ? { fecha, hora: categoria && fecha === hoy() && categoriaSegunHora(horaActual()) === categoria ? horaActual() : hora, nombre: '', nota: '', items: [] }
    : structuredClone(registro);
  if (nuevo) borrador.categoria = categoria || categoriaSegunHora(borrador.hora);

  abrirVentana({
    titulo: 'Agregar comida',
    alto: true,
    contenido: (v) => {
      const pantallas = {
        buscar: () => { v.titular(borrador.items.length ? 'Agregar ingrediente' : 'Agregar comida'); v.mostrar(pantallaBuscar(borrador, pantallas)); },
        manual: (texto) => { v.titular('Cargar a mano'); v.mostrar(pantallaManual(borrador, pantallas, texto)); },
        ficha: (enfocar) => { v.titular(nuevo ? 'Agregar comida' : 'Editar comida'); v.mostrar(pantallaFicha(borrador, pantallas, nuevo, v.cerrar)); if (enfocar) enfocarUltima(v.dialogo); },
      };
      if (nuevo) pantallas.buscar(); else pantallas.ficha();
    },
  });
}

function enfocarUltima(d) {
  const campos = d.querySelectorAll('.item-ficha input.cantidad');
  const c = campos[campos.length - 1];
  if (c) requestAnimationFrame(() => { c.focus(); c.select(); });
}

/* ---------- 1. Buscar ---------- */
function pantallaBuscar(borrador, ir) {
  let modo = 'todo', vuelta = 0;
  const lista = h('div.resultados', { 'aria-live': 'polite' });
  const caja = h('input', { type: 'search', placeholder: 'Busca un alimento', 'aria-label': 'Buscar alimento', autocomplete: 'off', enterkeyhint: 'search', oninput: pintar });
  const modos = h('div');
  const pintarModos = () => modos.replaceChildren(segmentos([['todo', 'Todos'], ['frecuentes', 'Frecuentes'], ['propios', 'Mis alimentos']], modo, (m) => { modo = m; pintarModos(); pintar(); }, 'Dónde buscar'));

  const elegirAlimento = (a) => { borrador.items.push(itemDesde(a)); ir.ficha(true); };
  const elegirItem = (i) => { borrador.items.push(structuredClone(i)); ir.ficha(true); };
  const elegirFrecuente = (f) => {
    if (!borrador.items.length && !borrador.nombre) borrador.nombre = f.nombre;
    borrador.items.push(...structuredClone(f.items));
    ir.ficha();
  };
  const fila = (titulo, detalle, derecha, alTocar) =>
    h('button.resultado', { type: 'button', onclick: alTocar }, h('span', h('b', titulo), h('small', detalle)), h('span.valor', derecha));
  const deAlimento = (a) => fila(a.nombre, a.airfryer ? a.aclaracion : nombreFuente(a.fuente) + (a.aclaracion || a.original ? ' · ' + (a.aclaracion || a.original) : ''),
    [(a.estimado || a.convertido ? '≈ ' : '') + num(a.kcalBase) + ' kcal', h('small', porReferencia(a.base))], () => elegirAlimento(a));
  const deFrecuente = (f) => fila(f.nombre, f.items.map((i) => i.nombre).join(', '), num(sumarKcal(f.items)) + ' kcal', () => elegirFrecuente(f));

  async function pintar() {
    const mia = ++vuelta;
    const q = caja.value;
    const nodos = [];
    if (modo === 'frecuentes') {
      const f = (await repo.frecuentes.listar()).filter((x) => normalizar(x.nombre).includes(normalizar(q)));
      nodos.push(...(f.length ? f.map(deFrecuente) : [h('p.vacio', q ? 'No hay comidas frecuentes con ese nombre.' : 'Todavía no guardaste comidas frecuentes. Al registrar una comida, marca "Guardar como comida frecuente".')]));
    } else if (modo === 'propios') {
      const f = await buscar(q, true);
      nodos.push(...(f.length ? f.map(deAlimento) : [h('p.vacio', q ? 'No hay alimentos tuyos con ese nombre.' : 'Todavía no guardaste alimentos propios.')]));
    } else if (!q.trim()) {
      const vistos = new Set();
      const recientes = (await repo.registrosRecientes()).slice(0, 60).flatMap((r) => r.items)
        .filter((i) => { const k = i.alimentoId || i.nombre; if (vistos.has(k)) return false; vistos.add(k); return true; }).slice(0, 8);
      nodos.push(...(recientes.length
        ? [h('h3', 'Recientes'), ...recientes.map((i) => fila(i.nombre, porcion(i), num(i.kcal) + ' kcal', () => elegirItem(i)))]
        : [h('p.vacio', 'Escribe el nombre, por ejemplo "palta" o "arroz".')]));
    } else {
      const f = await buscar(q);
      const frec = (await repo.frecuentes.listar()).filter((x) => normalizar(x.nombre).includes(normalizar(q)));
      nodos.push(...frec.map(deFrecuente), ...f.map(deAlimento));
      if (!nodos.length) nodos.push(h('p.vacio', 'No encontré "' + q.trim() + '" en la biblioteca. Puedes cargarlo a mano con las calorías de la etiqueta.'));
    }
    if (mia === vuelta) lista.replaceChildren(...nodos);
  }
  pintarModos();
  pintar();
  requestAnimationFrame(() => caja.focus());
  return h('div.buscador',
    h('div.buscador-fijo', h('div.caja-buscar', icono('buscar'), caja), modos),
    lista,
    h('div.pie-ventana',
      borrador.items.length > 0 && h('button.boton.suave', { type: 'button', onclick: () => ir.ficha() }, 'Volver'),
      h('button.boton.suave', { type: 'button', onclick: () => ir.manual(caja.value.trim()) }, 'Cargar a mano')));
}

function itemDesde(a) {
  const m = a.medidas && a.medidas[0];
  const item = { alimentoId: a.id, nombre: a.nombre, fuente: a.fuente, codigo: a.codigo, base: a.base, kcalBase: Math.round(a.kcalBase * 10) / 10, convertido: a.convertido, estimado: a.estimado, aclaracion: a.aclaracion, airfryer: a.airfryer, medidas: a.medidas || [] };
  if (a.base === 'unidad') item.cantidad = 1;
  else if (m) Object.assign(item, { unidades: 1, unidad: m.nombre, pesoUnidad: m.peso, cantidad: m.peso });
  else item.cantidad = 100;
  return recalcular(item);
}
function recalcular(i) {
  i.kcal = kcalPorcion(i.kcalBase, i.base, i.cantidad);
  // El peso por unidad de la biblioteca es un promedio, y en bebidas se convierte de gramos a ml.
  i.aproximado = !!(i.estimado || i.convertido || (i.unidades != null && !i.pesoPropio));
  return i;
}

/* ---------- 2. Cargar a mano ---------- */
function pantallaManual(borrador, ir, texto) {
  let por = 'total';
  const nombre = campo('Nombre', h('input', { value: texto || '', maxlength: '80', autocomplete: 'off' }));
  const cantidad = campo('Cantidad que comiste', h('input', { inputmode: 'decimal', autocomplete: 'off' }));
  const unidad = campo('Medida', h('select', { onchange: () => ajustar() }, h('option', { value: 'g' }, 'gramos (g)'), h('option', { value: 'ml' }, 'mililitros (ml)'), h('option', { value: 'unidad' }, 'unidades')));
  const calorias = campo('Calorías', h('input', { inputmode: 'decimal', autocomplete: 'off' }));
  const estimado = h('input', { type: 'checkbox' });
  const guardar = h('input', { type: 'checkbox', checked: true });
  const cuenta = h('p.cuenta', { 'aria-live': 'polite' });
  const modo = h('div');

  const kcalBase = () => {
    const k = leerNumero(calorias.control.value), c = leerNumero(cantidad.control.value);
    if (k == null || k < 0) return null;
    if (por === 'referencia') return k;
    return c > 0 ? (k * (unidad.control.value === 'unidad' ? 1 : 100)) / c : null;
  };
  function ajustar() {
    const ref = unidad.control.value === 'unidad' ? 'Por unidad' : 'Por 100 ' + unidad.control.value;
    modo.replaceChildren(segmentos([['total', 'De toda la porción'], ['referencia', ref]], por, (m) => { por = m; ajustar(); }, 'A qué corresponden las calorías'));
    calorias.querySelector('label').textContent = por === 'total' ? 'Calorías de toda la porción (kcal)' : 'Calorías ' + ref.toLowerCase() + ' (kcal)';
    contar();
  }
  function contar() {
    const k = kcalPorcion(kcalBase(), unidad.control.value, leerNumero(cantidad.control.value));
    cuenta.textContent = k == null ? '' : 'Esta porción suma ' + num(k) + ' kcal.';
  }
  [cantidad, calorias].forEach((c) => c.control.addEventListener('input', contar));
  ajustar();

  async function listo(e) {
    e.preventDefault();
    const c = leerNumero(cantidad.control.value), k = leerNumero(calorias.control.value);
    if (!nombre.fallar(nombre.control.value.trim() ? '' : 'Escribe el nombre.')) return;
    if (!cantidad.fallar(c > 0 ? '' : 'Escribe un número mayor que 0.')) return;
    if (!calorias.fallar(k != null && k >= 0 ? '' : 'Escribe las calorías, de 0 en adelante. Si no tienes el dato, míralo en la etiqueta.')) return;
    const item = { nombre: nombre.control.value.trim(), fuente: 'manual', base: unidad.control.value, kcalBase: kcalBase(), cantidad: c, estimado: estimado.checked, medidas: [] };
    if (guardar.checked) {
      const a = await repo.alimentosPropios.guardar({ nombre: item.nombre, base: item.base, kcalBase: Math.round(item.kcalBase * 100) / 100, estimado: item.estimado });
      Object.assign(item, { alimentoId: a.id, fuente: 'propio' });
    }
    borrador.items.push(recalcular(item));
    ir.ficha();
  }
  requestAnimationFrame(() => (texto ? cantidad : nombre).control.focus());
  return h('form.pila', { onsubmit: listo, novalidate: true },
    nombre, h('div.par', cantidad, unidad), modo, calorias, cuenta,
    h('label.marca', estimado, 'Es una estimación, no un dato de etiqueta'),
    h('label.marca', guardar, 'Guardar en Mis alimentos'),
    h('div.pie-ventana', h('button.boton.suave', { type: 'button', onclick: ir.buscar }, 'Volver'), h('button.boton', 'Continuar')));
}

/* ---------- 3. Porción y datos de la comida ---------- */
function pantallaFicha(borrador, ir, nuevo, cerrar) {
  const total = h('strong');
  const nombre = campo('Nombre de la comida', h('input', { value: borrador.nombre || '', maxlength: '80', placeholder: 'Por ejemplo: ensalada con pollo', oninput: (e) => { borrador.nombre = e.target.value; } }));
  const fecha = campo('Fecha', h('input', { type: 'date', value: borrador.fecha, max: hoy(), onchange: (e) => { borrador.fecha = e.target.value; } }));
  const hora = campo('Horario', h('input', { type: 'time', value: borrador.hora, onchange: (e) => { borrador.hora = e.target.value; } }));
  const nota = campo('Nota (opcional)', h('input', { value: borrador.nota || '', maxlength: '300', oninput: (e) => { borrador.nota = e.target.value; } }));
  const frecuente = h('input', { type: 'checkbox' });
  const cat = h('div');
  const pintarCat = () => cat.replaceChildren(segmentos(CATEGORIAS.map((c) => [c.id, c.nombre]), borrador.categoria, (id) => { borrador.categoria = id; pintarCat(); }, 'Comida del día'));
  pintarCat();
  const sumar = () => {
    const falta = borrador.items.some((i) => i.kcal == null);
    total.textContent = falta ? 'Falta la cantidad' : (borrador.items.some((i) => i.aproximado) ? '≈ ' : '') + num(sumarKcal(borrador.items)) + ' kcal';
  };
  const varios = borrador.items.length > 1;
  const filas = borrador.items.map((i, n) => filaItem(i, sumar, varios && (() => { borrador.items.splice(n, 1); ir.ficha(); })));
  sumar();

  async function guardar(e) {
    e.preventDefault();
    for (const f of filas) if (!f.validar()) return;
    if (varios && !nombre.fallar(borrador.nombre.trim() ? '' : 'Ponle un nombre a la comida.')) return;
    if (!fecha.fallar(!borrador.fecha ? 'Elige la fecha.' : borrador.fecha > hoy() ? 'La fecha no puede ser futura.' : '')) return;
    if (!hora.fallar(borrador.hora ? '' : 'Elige el horario.')) return;
    const items = borrador.items;
    const r = {
      ...borrador,
      nombre: varios ? borrador.nombre.trim() : items[0].nombre,
      nota: borrador.nota.trim(),
      kcal: sumarKcal(items),
      aproximado: items.some((i) => i.aproximado),
    };
    try {
      await repo.guardarRegistro(r);
      if (frecuente.checked) await repo.frecuentes.guardar({ nombre: r.nombre, items });
      cerrar();
      avisar(nuevo ? r.nombre + ' quedó en ' + nombreCategoria(r.categoria).toLowerCase() + '.' : 'Cambios guardados.');
    } catch (err) { avisar(err.message, { error: true }); }
  }
  async function eliminar() {
    const copia = await repo.leerRegistro(borrador.id);
    await repo.borrarRegistro(borrador.id);
    cerrar();
    avisar('Comida eliminada.', { deshacer: () => repo.guardarRegistro(copia) });
  }

  return h('form.pila', { onsubmit: guardar, novalidate: true },
    filas.map((f) => f.nodo),
    h('button.enlace', { type: 'button', onclick: ir.buscar }, icono('mas'), 'Agregar otro ingrediente'),
    varios && nombre,
    h('div.campo', h('span.rotulo', 'Comida del día'), cat),
    h('div.par', fecha, hora), nota,
    h('label.marca', frecuente, 'Guardar como comida frecuente'),
    !nuevo && h('button.enlace.peligro', { type: 'button', onclick: eliminar }, 'Eliminar esta comida'),
    h('div.pie-ventana', h('div.total', h('small', 'Total'), total), h('button.boton', 'Guardar')));
}

function filaItem(i, alCambiar, quitar) {
  const res = h('output.kcal');
  const cuenta = h('small.cuenta');
  const cantidad = h('input.cantidad', { inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Cantidad de ' + i.nombre });
  const peso = campo('Peso de cada unidad (' + i.base + ')', h('input', { inputmode: 'decimal', autocomplete: 'off' }));
  const error = h('span.error', { role: 'alert' });
  const medidas = i.medidas || [];
  const opciones = i.base === 'unidad'
    ? [['base', 'unidades']]
    : [['base', i.base === 'g' ? 'gramos (g)' : 'mililitros (ml)'], ...medidas.map((m, n) => ['m' + n, m.nombre + ' (' + num1(m.peso) + ' ' + i.base + ')']), ['otra', 'unidades, con peso propio']];
  const inicial = i.unidades == null ? 'base' : i.pesoPropio ? 'otra' : 'm' + Math.max(0, medidas.findIndex((m) => m.nombre === i.unidad));
  const medida = h('select', { 'aria-label': 'Medida de ' + i.nombre }, opciones.map(([v, t]) => h('option', { value: v }, t)));
  medida.value = inicial;
  cantidad.value = String(i.unidades == null ? i.cantidad : i.unidades).replace('.', ',');
  if (i.pesoPropio) peso.control.value = String(i.pesoUnidad).replace('.', ',');

  function leer() {
    const n = leerNumero(cantidad.value), v = medida.value;
    delete i.unidades; delete i.unidad; delete i.pesoUnidad; delete i.pesoPropio;
    if (v === 'base') i.cantidad = n;
    else {
      const m = v === 'otra' ? { nombre: 'unidad', peso: leerNumero(peso.control.value) } : medidas[Number(v.slice(1))];
      Object.assign(i, { unidades: n, unidad: m.nombre, pesoUnidad: m.peso, cantidad: n != null && m.peso > 0 ? Math.round(n * m.peso * 10) / 10 : null });
      if (v === 'otra') i.pesoPropio = true;
    }
    peso.hidden = v !== 'otra';
    recalcular(i);
    res.textContent = i.kcal == null ? '' : (i.aproximado ? '≈ ' : '') + num(i.kcal) + ' kcal';
    cuenta.textContent = i.kcal == null ? '' : 'Porción: ' + num1(i.cantidad) + (i.base === 'unidad' ? (i.cantidad === 1 ? ' unidad' : ' unidades') : ' ' + i.base) + (i.unidades != null && !i.pesoPropio && i.base === 'g' ? '. El peso por unidad es un promedio.' : '');
    error.textContent = '';
    alCambiar();
  }
  cantidad.addEventListener('input', leer);
  peso.control.addEventListener('input', leer);
  medida.addEventListener('change', () => {
    // Al pasar de gramos a unidades se empieza en 1, y al volver, en la cantidad equivalente.
    cantidad.value = medida.value === 'base' ? String(i.cantidad || 100).replace('.', ',') : '1';
    leer();
  });
  leer();

  const dato = num1(i.kcalBase) + ' kcal ' + porReferencia(i.base);
  const origen = i.fuente === 'usda'
    ? [(i.convertido || i.estimado ? '≈ ' : '') + dato + ' · Valor promedio de ', h('a', { href: enlaceUsda(i.codigo), target: '_blank', rel: 'noopener' }, 'USDA'), i.convertido && ', pasado de gramos a ml',
      i.aclaracion && '. ' + i.aclaracion + '.', i.airfryer && ' Usa el peso ya cocido. El aceite que agregues va aparte.']
    : [dato + ' · ' + nombreFuente(i.fuente) + (i.estimado ? ', estimado' : '')];
  return {
    nodo: h('section.item-ficha', h('div.item-titulo', h('b', i.nombre), quitar && h('button.boton-icono', { type: 'button', 'aria-label': 'Quitar ' + i.nombre, onclick: quitar }, icono('cerrar'))),
      h('small.origen', origen), h('div.par.cantidades', cantidad, medida), peso, error, h('div.item-resultado', cuenta, res)),
    validar() {
      if (!(leerNumero(cantidad.value) > 0)) { error.textContent = 'Escribe una cantidad mayor que 0.'; cantidad.focus(); return false; }
      if (medida.value === 'otra' && !(leerNumero(peso.control.value) > 0)) return peso.fallar('Escribe el peso de cada unidad.');
      return true;
    },
  };
}
