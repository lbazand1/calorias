// Única puerta a los datos. Las pantallas llaman a estas funciones y se vuelven
// a dibujar cuando `alCambiar` avisa, así los totales y gráficos siempre están al día.
import { crearIndexedDB } from './indexeddb.js';
import { TABLAS_DE_DATOS, TABLAS_INTERNAS } from './contrato.js';
import { nuevoId } from '../formato.js';
import { esFecha } from '../fecha.js';
import { CATEGORIAS } from '../calculo.js';

const base = crearIndexedDB();
const USUARIO = 'local';
const oyentes = new Set();
const canal = 'BroadcastChannel' in self ? new BroadcastChannel('calorias') : null;
if (canal) canal.onmessage = () => avisar(false);

function avisar(propagar = true) {
  oyentes.forEach((f) => f());
  if (propagar && canal) canal.postMessage('cambio');
}
export function alCambiar(f) {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

let rev = 0;
/** Cada cambio y su aviso para el respaldo se guardan juntos: o quedan los dos, o ninguno. */
async function guardarCambios(cambios) {
  const ahora = new Date().toISOString();
  const ops = [];
  for (const c of cambios) {
    const id = c.op === 'borrar' ? c.id : c.datos.id;
    if (c.op !== 'borrar') c.datos.modificado = ahora;
    ops.push(c);
    ops.push({
      tabla: 'cola',
      op: 'guardar',
      datos: { id: c.tabla + ':' + id, tabla: c.tabla, registroId: id, op: c.op, rev: Date.now() + '-' + ++rev },
    });
  }
  await base.escribir(ops);
  avisar();
}

export async function iniciar() {
  await base.abrir();
  if (!(await base.leer('usuarios', USUARIO))) {
    await base.escribir([{ tabla: 'usuarios', op: 'guardar', datos: { id: USUARIO, nombre: '', modificado: '' } }]);
  }
}

/* ---------- Registros de comidas ---------- */
export const registrosEntre = (desde, hasta) => base.listarRango('registros', desde, hasta);
export const leerRegistro = (id) => base.leer('registros', id);
export async function registrosRecientes() {
  const lista = await base.listar('registros');
  return lista.sort((a, b) => (b.modificado || '').localeCompare(a.modificado || ''));
}

export function validarRegistro(r) {
  if (!r.nombre || !r.nombre.trim()) return 'Falta el nombre.';
  if (!esFecha(r.fecha)) return 'La fecha no es válida.';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.hora || '')) return 'Falta el horario.';
  if (!CATEGORIAS.some((c) => c.id === r.categoria)) return 'Falta la categoría.';
  if (!Array.isArray(r.items) || !r.items.length) return 'Falta agregar un alimento.';
  if (!r.items.every((i) => i && typeof i.nombre === 'string' && i.cantidad > 0 && Number.isFinite(i.kcal) && i.kcal >= 0)) return 'Falta la cantidad de un alimento.';
  if (!(Number.isFinite(r.kcal) && r.kcal >= 0)) return 'Las calorías no son válidas.';
  return null;
}
export async function guardarRegistro(r) {
  const error = validarRegistro(r);
  if (error) throw new Error(error);
  const datos = { ...r, id: r.id || nuevoId(), usuarioId: USUARIO };
  await guardarCambios([{ tabla: 'registros', op: 'guardar', datos }]);
  return datos;
}
export const borrarRegistro = (id) => guardarCambios([{ tabla: 'registros', op: 'borrar', id }]);

/* ---------- Calorías quemadas ---------- */
export const diasEntre = (desde, hasta) => base.listarRango('dias', desde, hasta);
export const leerDia = (fecha) => base.leer('dias', fecha);
export function guardarQuemadas(fecha, quemadas) {
  if (!esFecha(fecha)) throw new Error('La fecha no es válida.');
  if (!Number.isFinite(quemadas) || quemadas < 0) throw new Error('El valor tiene que ser un número de 0 en adelante.');
  return guardarCambios([{ tabla: 'dias', op: 'guardar', datos: { id: fecha, fecha, quemadas: Math.round(quemadas), usuarioId: USUARIO } }]);
}
export const borrarQuemadas = (fecha) => guardarCambios([{ tabla: 'dias', op: 'borrar', id: fecha }]);

/* ---------- Alimentos propios y comidas frecuentes ---------- */
const crud = (tabla) => ({
  listar: async () => (await base.listar(tabla)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  leer: (id) => base.leer(tabla, id),
  guardar: async (x) => {
    if (!x.nombre || !x.nombre.trim()) throw new Error('Falta el nombre.');
    const datos = { ...x, nombre: x.nombre.trim(), id: x.id || nuevoId(), usuarioId: USUARIO };
    await guardarCambios([{ tabla, op: 'guardar', datos }]);
    return datos;
  },
  borrar: (id) => guardarCambios([{ tabla, op: 'borrar', id }]),
});
export const alimentosPropios = crud('alimentos');
export const frecuentes = crud('frecuentes');

/* ---------- Ajustes del celular (no se respaldan) ---------- */
export async function leerAjuste(id) {
  const a = await base.leer('ajustes', id);
  return a ? a.valor : null;
}
export const guardarAjuste = (id, valor) => base.escribir([{ tabla: 'ajustes', op: 'guardar', datos: { id, valor } }]);

/* ---------- Cola del respaldo ---------- */
export const cola = {
  listar: () => base.listar('cola'),
  /** Quita lo ya enviado, salvo que haya cambiado mientras se enviaba. */
  async confirmar(enviados) {
    const actuales = new Map((await base.listar('cola')).map((c) => [c.id, c.rev]));
    await base.escribir(enviados.filter((e) => actuales.get(e.id) === e.rev).map((e) => ({ tabla: 'cola', op: 'borrar', id: e.id })));
  },
  /** Vuelve a poner todo en la cola, para subir una copia completa. */
  async encolarTodo() {
    const ops = [];
    for (const tabla of TABLAS_DE_DATOS) {
      for (const d of await base.listar(tabla)) {
        ops.push({ tabla: 'cola', op: 'guardar', datos: { id: tabla + ':' + d.id, tabla, registroId: d.id, op: 'guardar', rev: Date.now() + '-' + ++rev } });
      }
    }
    await base.escribir(ops);
  },
  leerDatos: (tabla, id) => base.leer(tabla, id),
};

/* ---------- Copia completa ---------- */
export async function exportar() {
  const tablas = {};
  for (const t of TABLAS_DE_DATOS) tablas[t] = await base.listar(t);
  return { app: 'calorias', version: 1, exportado: new Date().toISOString(), tablas };
}

const fila = {
  usuarios: (d) => typeof d.nombre === 'string',
  registros: (d) => !validarRegistro(d),
  dias: (d) => esFecha(d.fecha) && d.id === d.fecha && Number.isFinite(d.quemadas) && d.quemadas >= 0,
  alimentos: (d) => typeof d.nombre === 'string' && !!d.nombre && Number.isFinite(d.kcalBase) && d.kcalBase >= 0,
  frecuentes: (d) => typeof d.nombre === 'string' && !!d.nombre && Array.isArray(d.items) && d.items.length > 0,
};

/**
 * Junta una copia con lo que ya hay. Si un registro está en los dos lados, queda
 * el modificado más tarde. No borra nada.
 */
export async function importar(copia, { encolar = true } = {}) {
  if (!copia || copia.app !== 'calorias' || !copia.tablas) throw new Error('Ese archivo no es una copia de esta app.');
  const ops = [];
  let nuevos = 0, descartados = 0;
  for (const tabla of TABLAS_DE_DATOS) {
    const actuales = new Map((await base.listar(tabla)).map((d) => [d.id, d]));
    for (const d of Array.isArray(copia.tablas[tabla]) ? copia.tablas[tabla] : []) {
      if (!d || typeof d !== 'object' || typeof d.id !== 'string' || !fila[tabla](d)) { descartados++; continue; }
      const a = actuales.get(d.id);
      if (a && (a.modificado || '') >= (d.modificado || '')) continue;
      if (tabla !== 'usuarios') nuevos++;
      ops.push({ tabla, op: 'guardar', datos: d });
      if (encolar) ops.push({ tabla: 'cola', op: 'guardar', datos: { id: tabla + ':' + d.id, tabla, registroId: d.id, op: 'guardar', rev: Date.now() + '-' + ++rev } });
    }
  }
  await base.escribir(ops);
  avisar();
  return { nuevos, descartados };
}

export async function borrarTodo() {
  await base.vaciar([...TABLAS_DE_DATOS, ...TABLAS_INTERNAS]);
  await iniciar();
  avisar();
}
