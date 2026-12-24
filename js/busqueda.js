// Búsqueda de alimentos por nombre. Sin acceso a datos ni a la pantalla.
import { normalizar } from './formato.js';

// Palabras que no cambian qué alimento es: ordenan los resultados, pero no descartan ninguno.
const RELLENO = new Set('a al la el lo los las un una unos unas en de del con sin y o mi tipo estilo'.split(' '));
const COCCION = new Set(('airfryer horno horneado plancha parrilla grill brasa asado asadito hecho cocido cocinado hervido sancochado frito salteado ' +
  'sarten vapor microondas guisado preparado casero').split(' ').map(raiz));

/** "Freidora de aire", "air fryer" y "airfrier" se escriben de muchas formas: todas valen "airfryer". */
export function partir(texto) {
  return normalizar(texto)
    .replace(/\b(freidora|fritadora) (de|a|con) aire\b|\b(freidora|fritadora) sin aceite\b|\bair ?(fryer|frier|fry|frayer|friyer|frier)s?\b/g, 'airfryer')
    .split(' ').filter(Boolean);
}
/** Sin plural ni género: "fritas", "frito" y "frita" quedan igual. */
function raiz(p) {
  let r = p;
  if (r.length > 3) r = r.replace(/s$/, '');
  if (r.length > 5) r = r.replace(/([lnrd])e$/, '$1');
  return r.length > 4 ? r.replace(/[oa]$/, '') : r;
}
const calza = (palabras, p) => palabras.some((w) => w.startsWith(p) || (p.length > 3 && raiz(w) === raiz(p)));

export function preparar(a) {
  const palabras = partir(a.nombre);
  return { ...a, _nombre: palabras.join(' '), _palabras: [...palabras, ...(a.otros || []).flatMap(partir)] };
}

/** Todas las palabras del alimento tienen que calzar. La cocción y el relleno solo ordenan, salvo que no haya otra cosa. */
export function ordenar(lista, texto) {
  const partes = partir(texto);
  if (!partes.length) return lista;
  const util = partes.filter((p) => !RELLENO.has(p));
  const alimento = util.filter((p) => !COCCION.has(raiz(p)));
  const exigidas = alimento.length ? alimento : util.length ? util : partes;
  const extra = partes.filter((p) => !exigidas.includes(p));
  const q = partes.join(' ');
  const puntaje = (a) => {
    if (!exigidas.every((p) => calza(a._palabras, p))) return null;
    let n = a.fuente === 'propio' ? 50 : 0;
    if (!alimento.length && !partes.some((p) => a._nombre.startsWith(p))) return n;
    if (a._nombre === q) n += 100;
    if (a._nombre.startsWith(q)) n += 40;
    if (raiz(a._palabras[0]) === raiz(exigidas[0])) n += 30;
    if (a._palabras.includes(exigidas[0])) n += 15;
    // "sin piel" y "con piel" se distinguen por la palabra exacta.
    for (const p of extra) if (COCCION.has(raiz(p)) ? calza(a._palabras, p) : a._palabras.includes(p)) n += p.length > 2 ? 20 : 1;
    if (a.airfryer && !partes.includes('airfryer')) n -= 5;
    return n - a._nombre.length / 20;
  };
  return lista.map((a) => [puntaje(a), a]).filter(([n]) => n != null).sort((x, y) => y[0] - x[0]).slice(0, 40).map(([, a]) => a);
}
