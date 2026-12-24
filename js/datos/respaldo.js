// Respaldo en una hoja de Google. La app nunca espera a la hoja: guarda primero en
// el celular y manda la cola de cambios cuando hay señal.
//
// La dirección del script y la clave se pegan en el celular y quedan solo ahí.
import { cola, exportar, importar, leerAjuste, guardarAjuste, alCambiar } from './repositorio.js';
import { TABLAS_DE_DATOS } from './contrato.js';

const POR_ENVIO = 150;
let config = null;
let enviando = null;
let espera = 0;
const oyentes = new Set();
const estado = { conectado: false, enviando: false, pendientes: 0, ultimoOk: null, error: null, fallo: null, hoja: '' };

export const estadoRespaldo = () => ({ ...estado });
export function alCambiarRespaldo(f) {
  oyentes.add(f);
  return () => oyentes.delete(f);
}
async function actualizar(cambios) {
  Object.assign(estado, cambios);
  oyentes.forEach((f) => f(estadoRespaldo()));
}
const recordar = () =>
  guardarAjuste('respaldoEstado', { ultimoOk: estado.ultimoOk, error: estado.error, fallo: estado.fallo });

/** El código de conexión es la dirección del script y la clave, unidas con "#". */
export function leerCodigo(texto) {
  const limpio = String(texto || '').trim();
  let url;
  try { url = new URL(limpio); } catch { return null; }
  const clave = decodeURIComponent(url.hash.slice(1));
  if (url.protocol !== 'https:' || url.hostname !== 'script.google.com') return null;
  if (!/^\/(a\/)?macros\/.*\/exec$/.test(url.pathname) || clave.length < 16) return null;
  return { url: url.origin + url.pathname, clave };
}

async function pedir(accion, datos = {}, conexion = config) {
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), 60000);
  let respuesta;
  try {
    // text/plain evita la consulta previa (CORS) que Apps Script no contesta.
    respuesta = await fetch(conexion.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ clave: conexion.clave, accion, ...datos }),
      signal: corte.signal,
    });
  } catch {
    throw new Error(navigator.onLine ? 'No se pudo llegar a la hoja.' : 'Sin señal.');
  } finally {
    clearTimeout(reloj);
  }
  let r;
  try { r = await respuesta.json(); } catch { throw new Error('El script no respondió como se esperaba. Revisa que la implementación permita "Cualquier usuario".'); }
  if (!r.ok) throw new Error(r.error || 'El script devolvió un error.');
  return r;
}

export async function iniciarRespaldo() {
  config = await leerAjuste('respaldo');
  const previo = (await leerAjuste('respaldoEstado')) || {};
  await actualizar({ conectado: !!config, hoja: config ? config.hoja : '', ...previo, pendientes: (await cola.listar()).length });
  alCambiar(programar);
  addEventListener('online', () => enviar());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') enviar(); });
  enviar();
}

async function programar() {
  await actualizar({ pendientes: (await cola.listar()).length });
  if (!config) return;
  clearTimeout(espera);
  espera = setTimeout(enviar, 1500);
}

/** Manda lo pendiente. Si ya hay un envío en curso, devuelve ese mismo. */
export function enviar() {
  if (!config) return Promise.resolve(false);
  if (!enviando) enviando = vaciarCola().finally(() => { enviando = null; });
  return enviando;
}

async function vaciarCola() {
  let pendientes = await cola.listar();
  if (!pendientes.length) return true;
  await actualizar({ enviando: true });
  try {
    while (pendientes.length) {
      const lote = pendientes.slice(0, POR_ENVIO);
      const cambios = await Promise.all(lote.map(async (c) => {
        const datos = c.op === 'borrar' ? null : await cola.leerDatos(c.tabla, c.registroId);
        return { tabla: c.tabla, id: c.registroId, op: datos ? 'guardar' : 'borrar', datos };
      }));
      await pedir('guardar', { cambios });
      await cola.confirmar(lote);
      pendientes = await cola.listar();
      await actualizar({ pendientes: pendientes.length, ultimoOk: new Date().toISOString(), error: null, fallo: null });
    }
    return true;
  } catch (e) {
    await actualizar({ error: e.message, fallo: new Date().toISOString() });
    return false;
  } finally {
    await actualizar({ enviando: false });
    await recordar();
  }
}

/** Trae de la hoja lo que falte aquí. No borra ni pisa cambios más nuevos. */
export async function traer() {
  const r = await pedir('leer');
  const tablas = {};
  for (const t of TABLAS_DE_DATOS) tablas[t] = (r.tablas && r.tablas[t]) || [];
  return importar({ app: 'calorias', tablas }, { encolar: false });
}

export async function conectar(codigo) {
  const conexion = leerCodigo(codigo);
  if (!conexion) throw new Error('Ese código no es válido. Cópialo completo de la pestaña "Conexión" de tu hoja.');
  const r = await pedir('probar', {}, conexion);
  config = { ...conexion, hoja: r.hoja || '' };
  await guardarAjuste('respaldo', config);
  await actualizar({ conectado: true, hoja: config.hoja, error: null, fallo: null });
  await enviar();
  const traido = await traer();
  await cola.encolarTodo();
  await actualizar({ pendientes: (await cola.listar()).length });
  await enviar();
  return traido;
}

export async function desconectar() {
  config = null;
  clearTimeout(espera);
  await guardarAjuste('respaldo', null);
  await guardarAjuste('respaldoEstado', null);
  await actualizar({ conectado: false, hoja: '', ultimoOk: null, error: null, fallo: null });
}

/* ---------- Archivo ---------- */
export async function archivoDeCopia(fecha) {
  const texto = JSON.stringify(await exportar());
  return new File([texto], 'calorias-' + fecha + '.json', { type: 'application/json' });
}
