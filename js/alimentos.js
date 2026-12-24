// Biblioteca de alimentos: valores oficiales de datos/alimentos.json más los que carga la persona.
import { normalizar } from './formato.js';
import { alimentosPropios } from './datos/repositorio.js';

const VASOS = [{ nombre: 'vaso', peso: 200 }, { nombre: 'taza', peso: 240 }];
let oficiales = [];
export let fuente = null;

export async function cargarBiblioteca() {
  const r = await fetch(new URL('../datos/alimentos.json', import.meta.url));
  if (!r.ok) throw new Error('No se pudo abrir la biblioteca de alimentos.');
  const d = await r.json();
  fuente = { ...d.fuente, cantidad: d.alimentos.length };
  oficiales = d.alimentos.map((a) => preparar({
    id: 'usda:' + a.fdc,
    codigo: a.fdc,
    nombre: a.nombre,
    original: a.original,
    otros: a.otros || [],
    fuente: 'usda',
    base: a.densidad ? 'ml' : 'g',
    // USDA informa por 100 g. En bebidas se pasa a 100 ml con el peso que da USDA para una taza.
    kcalBase: a.densidad ? a.kcal * a.densidad : a.kcal,
    kcal100g: a.kcal,
    convertido: !!a.densidad,
    medidas: a.densidad ? VASOS : (a.medidas || []).map(([nombre, peso]) => ({ nombre, peso })),
  }));
}

function preparar(a) {
  const nombre = normalizar(a.nombre);
  return { ...a, _nombre: nombre, _palabras: (nombre + ' ' + (a.otros || []).map(normalizar).join(' ')).split(' ') };
}

export async function todos() {
  const propios = (await alimentosPropios.listar()).map((a) => preparar({ ...a, fuente: 'propio', medidas: [] }));
  return [...propios, ...oficiales];
}

/** Cada palabra buscada tiene que empezar alguna palabra del alimento. Primero, las coincidencias más directas. */
export async function buscar(texto, soloPropios = false) {
  const q = normalizar(texto);
  let lista = await todos();
  if (soloPropios) lista = lista.filter((a) => a.fuente === 'propio');
  if (!q) return soloPropios ? lista : [];
  const partes = q.split(' ');
  const puntaje = (a) => {
    // "huevos" también encuentra "huevo", y "papas" encuentra "papa".
    const calza = (p) => a._palabras.some((w) => w.startsWith(p) || (p.length > 3 && w.length > 2 && (w === p.replace(/s$/, '') || w === p.replace(/es$/, ''))));
    if (!partes.every(calza)) return -1;
    let n = a.fuente === 'propio' ? 50 : 0;
    if (a._nombre === q) n += 100;
    if (a._nombre.startsWith(q)) n += 40;
    if (a._palabras[0] === partes[0] || a._palabras[0] === partes[0].replace(/e?s$/, '')) n += 30;
    if (a._palabras.includes(partes[0])) n += 15;
    return n - a._nombre.length / 20;
  };
  return lista.map((a) => [puntaje(a), a]).filter(([n]) => n >= -20 && n !== -1).sort((x, y) => y[0] - x[0]).slice(0, 40).map(([, a]) => a);
}

export const nombreFuente = (f) => ({ usda: 'USDA', propio: 'Cargado por ti', manual: 'Cargado por ti' })[f] || f;
export const enlaceUsda = (codigo) => 'https://fdc.nal.usda.gov/food-details/' + codigo + '/nutrients';
