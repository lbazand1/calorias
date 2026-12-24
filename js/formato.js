const entero = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });
const MENOS = '\u2212';

// Separador de miles también en cifras de cuatro dígitos (1.850).
export const num = (n) => entero.format(Math.abs(n)).replace(/^(\d)(\d{3})$/, '$1.$2').replace(/^/, n < 0 ? MENOS : '');
export const num1 = (n) => decimal.format(n);
export const kcal = (n) => (n == null ? 'Sin dato' : num(n) + ' kcal');
export const conSigno = (n) => (n > 0 ? '+' : '') + num(n);
export const plural = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);

export const porReferencia = (base) => (base === 'unidad' ? 'por unidad' : 'por 100 ' + base);

/** Texto de la porción: "2 × unidad mediana (276 g)", "150 g" o "3 unidades". */
export function porcion(item) {
  if (item.base === 'unidad') return num1(item.cantidad) + (item.cantidad === 1 ? ' unidad' : ' unidades');
  const peso = num1(item.cantidad) + ' ' + item.base;
  return item.unidades == null ? peso : num1(item.unidades) + ' × ' + item.unidad + ' (' + peso + ')';
}
export const porciones = (items) =>
  items.length === 1 ? porcion(items[0]) : items.map((i) => i.nombre + ' ' + porcion(i)).join(', ');

export function normalizar(t) {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export const nuevoId = () =>
  crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
