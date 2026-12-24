// Reglas de cálculo. Sin pantalla ni base de datos, para poder probarlas solas.
import { listaDias, inicioSemana, inicioMes, finMes, sumarDias, sumarMeses, cantidadDias } from './fecha.js';

export const CATEGORIAS = [
  { id: 'desayuno', nombre: 'Desayuno' },
  { id: 'almuerzo', nombre: 'Almuerzo' },
  { id: 'merienda', nombre: 'Merienda' },
  { id: 'cena', nombre: 'Cena' },
  { id: 'snack', nombre: 'Snack' },
];
export const nombreCategoria = (id) => (CATEGORIAS.find((c) => c.id === id) || {}).nombre || id;

export function categoriaSegunHora(hora) {
  const h = Number(hora.slice(0, 2));
  if (h >= 5 && h < 11) return 'desayuno';
  if (h >= 11 && h < 16) return 'almuerzo';
  if (h >= 16 && h < 20) return 'merienda';
  if (h >= 20 || h < 2) return 'cena';
  return 'snack';
}

/** Lee "1.250,5", "1250.5" o "80" y devuelve un número, o null si no es un número. */
export function leerNumero(texto) {
  if (typeof texto === 'number') return Number.isFinite(texto) ? texto : null;
  let s = String(texto == null ? '' : texto).trim().replace(/\s/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^-?\d*\.?\d+$/.test(s) || /^-?\d+\.$/.test(s) ? Number(s) : null;
}

/** Cantidad a la que se refiere `kcalBase`: 100 g, 100 ml o 1 unidad. */
export const referencia = (base) => (base === 'unidad' ? 1 : 100);

/** Calorías de una porción. Devuelve null si falta un dato: nunca se inventa. */
export function kcalPorcion(kcalBase, base, cantidad) {
  if (kcalBase == null || cantidad == null || !(kcalBase >= 0) || !(cantidad > 0)) return null;
  return Math.round((kcalBase * cantidad) / referencia(base));
}

export const sumarKcal = (lista) => lista.reduce((t, x) => t + x.kcal, 0);

/**
 * Resumen de un día. `consumidas`, `quemadas` y `balance` valen null cuando
 * falta el dato, nunca cero.
 */
export function resumirDia(fecha, registros, quemadas) {
  const hay = registros.length > 0;
  const q = quemadas == null ? null : quemadas;
  const consumidas = hay ? sumarKcal(registros) : null;
  const falta = [];
  if (!hay) falta.push('comidas');
  if (q == null) falta.push('quemadas');
  return {
    fecha,
    registros,
    comidas: registros.length,
    consumidas,
    quemadas: q,
    balance: hay && q != null ? consumidas - q : null,
    aproximado: registros.some((r) => r.aproximado),
    estado: falta.length === 0 ? 'completo' : falta.length === 2 ? 'vacio' : 'pendiente',
    falta,
  };
}

export function resumirRango(desde, hasta, registros, dias) {
  const porFecha = new Map();
  for (const r of registros) {
    if (!porFecha.has(r.fecha)) porFecha.set(r.fecha, []);
    porFecha.get(r.fecha).push(r);
  }
  const quemadas = new Map(dias.map((d) => [d.fecha, d.quemadas]));
  return listaDias(desde, hasta).map((f) => resumirDia(f, porFecha.get(f) || [], quemadas.get(f)));
}

/**
 * Totales y promedios de un período.
 * - Cada promedio usa solo los días que tienen ese dato.
 * - El día de hoy entra recién cuando está completo, para no bajar el promedio a media mañana.
 */
export function totales(resumenes, fechaHoy) {
  const cierra = (r) => r.fecha !== fechaHoy || r.estado === 'completo';
  const medir = (campo) => {
    const conDato = resumenes.filter((r) => r[campo] != null);
    const cerrados = conDato.filter(cierra);
    const total = conDato.reduce((t, r) => t + r[campo], 0);
    const base = cerrados.reduce((t, r) => t + r[campo], 0);
    return {
      total: conDato.length ? total : null,
      dias: conDato.length,
      promedio: cerrados.length ? Math.round(base / cerrados.length) : null,
      diasPromedio: cerrados.length,
    };
  };
  return {
    consumidas: medir('consumidas'),
    quemadas: medir('quemadas'),
    balance: medir('balance'),
    completos: resumenes.filter((r) => r.estado === 'completo').length,
    pendientes: resumenes.filter((r) => r.estado === 'pendiente').length,
    vacios: resumenes.filter((r) => r.estado === 'vacio').length,
    dias: resumenes.length,
  };
}

export function periodo(tipo, fecha) {
  if (tipo === 'semana') {
    const desde = inicioSemana(fecha);
    return { desde, hasta: sumarDias(desde, 6) };
  }
  return { desde: inicioMes(fecha), hasta: finMes(fecha) };
}

/** El período con el que se compara: semana o mes anterior, o la misma cantidad de días hacia atrás. */
export function periodoAnterior(tipo, desde, hasta) {
  if (tipo === 'semana') return { desde: sumarDias(desde, -7), hasta: sumarDias(hasta, -7) };
  if (tipo === 'mes') {
    const d = sumarMeses(desde, -1);
    return { desde: d, hasta: finMes(d) };
  }
  const n = cantidadDias(desde, hasta);
  return { desde: sumarDias(desde, -n), hasta: sumarDias(desde, -1) };
}

/** Parte un rango en semanas (lunes a domingo) o meses, para los promedios. */
export function agrupar(resumenes, tipo, fechaHoy) {
  const grupos = new Map();
  for (const r of resumenes) {
    const clave = tipo === 'semana' ? inicioSemana(r.fecha) : inicioMes(r.fecha);
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push(r);
  }
  return [...grupos].map(([inicio, lista]) => ({
    inicio,
    fin: tipo === 'semana' ? sumarDias(inicio, 6) : finMes(inicio),
    ...totales(lista, fechaHoy),
  }));
}
