// Fechas como texto "AAAA-MM-DD" del calendario del celular.
// Nunca se usa toISOString(): en Buenos Aires, después de las 21 h, daría el día siguiente.

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];

const dos = (n) => String(n).padStart(2, '0');

export function aTexto(d) {
  return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate());
}

/** Date al mediodía, para que ningún cambio de hora mueva el día. */
export function aFecha(texto) {
  const [a, m, d] = texto.split('-').map(Number);
  return new Date(a, m - 1, d, 12);
}

export function esFecha(texto) {
  return /^\d{4}-\d{2}-\d{2}$/.test(texto || '') && aTexto(aFecha(texto)) === texto;
}

export const hoy = () => aTexto(new Date());
export function horaActual() {
  const d = new Date();
  return dos(d.getHours()) + ':' + dos(d.getMinutes());
}

export function sumarDias(texto, n) {
  const d = aFecha(texto);
  d.setDate(d.getDate() + n);
  return aTexto(d);
}

export function sumarMeses(texto, n) {
  const d = aFecha(texto);
  const dia = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0, 12).getDate();
  d.setDate(Math.min(dia, ultimo));
  return aTexto(d);
}

/** La semana empieza el lunes. */
export function inicioSemana(texto) {
  const d = aFecha(texto);
  return sumarDias(texto, -((d.getDay() + 6) % 7));
}
export const inicioMes = (texto) => texto.slice(0, 8) + '01';
export function finMes(texto) {
  const d = aFecha(texto);
  return aTexto(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12));
}

export function listaDias(desde, hasta) {
  const dias = [];
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) dias.push(f);
  return dias;
}
export const cantidadDias = (desde, hasta) => Math.round((aFecha(hasta) - aFecha(desde)) / 864e5) + 1;

export const mayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const nombreDia = (f) => DIAS[aFecha(f).getDay()];
export const inicialDia = (f) => ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'][aFecha(f).getDay()];
export const nombreMes = (f) => MESES[aFecha(f).getMonth()];

/** "miércoles 23 de diciembre" (con año si no es el actual). */
export function larga(f) {
  const d = aFecha(f);
  const anio = d.getFullYear() === new Date().getFullYear() ? '' : ' de ' + d.getFullYear();
  return nombreDia(f) + ' ' + d.getDate() + ' de ' + nombreMes(f) + anio;
}
/** "23 dic" */
export function corta(f) {
  const d = aFecha(f);
  return d.getDate() + ' ' + nombreMes(f).slice(0, 3);
}
export function rango(desde, hasta) {
  const anio = (f) => (f.slice(0, 4) === hoy().slice(0, 4) ? '' : ' ' + f.slice(0, 4));
  if (desde === hasta) return corta(desde) + anio(desde);
  const a = desde.slice(0, 4) === hasta.slice(0, 4) ? '' : anio(desde) || ' ' + desde.slice(0, 4);
  return corta(desde) + a + ' al ' + corta(hasta) + anio(hasta);
}
