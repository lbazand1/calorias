// node --test pruebas/    (cálculos y fechas, sin navegador)
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'America/Argentina/Buenos_Aires';
const f = await import('../js/fecha.js');
const c = await import('../js/calculo.js');
const { num, conSigno, normalizar } = await import('../js/formato.js');

test('el día es el del calendario local, también después de las 21 h', () => {
  assert.equal(f.aTexto(new Date('2026-12-24T00:30:00Z')), '2026-12-23');
  assert.equal(f.aTexto(new Date('2026-12-24T02:59:59Z')), '2026-12-23');
  assert.equal(f.aTexto(new Date('2026-12-24T03:00:00Z')), '2026-12-24');
});
test('suma días y meses en los bordes', () => {
  assert.equal(f.sumarDias('2026-12-31', 1), '2027-01-01');
  assert.equal(f.sumarDias('2028-02-28', 1), '2028-02-29');
  assert.equal(f.sumarMeses('2026-03-31', -1), '2026-02-28');
  assert.equal(f.inicioSemana('2026-12-27'), '2026-12-21');
  assert.equal(f.inicioSemana('2026-12-21'), '2026-12-21');
  assert.equal(f.listaDias('2026-01-01', '2026-12-31').length, 365);
  assert.equal(f.esFecha('2026-02-30'), false);
});
test('lee números escritos con coma o punto', () => {
  assert.equal(c.leerNumero('1.250,5'), 1250.5);
  assert.equal(c.leerNumero('2.150'), 2150);
  assert.equal(c.leerNumero('0,5'), 0.5);
  assert.equal(c.leerNumero('-3'), -3);
  for (const x of ['', 'abc', '12a', '1,2,3', null]) assert.equal(c.leerNumero(x), null);
});
test('calcula la porción y no inventa si falta un dato', () => {
  assert.equal(c.kcalPorcion(89, 'g', 118), 105);
  assert.equal(c.kcalPorcion(210, 'unidad', 2), 420);
  assert.equal(c.kcalPorcion(null, 'g', 100), null);
  assert.equal(c.kcalPorcion(50, 'g', 0), null);
  assert.equal(c.kcalPorcion(50, 'g', -5), null);
});
const r = (fecha, kcal) => ({ fecha, kcal });
test('sin quemadas no hay balance, y un 0 cargado sí cuenta', () => {
  assert.deepEqual([c.resumirDia('x', [r('x', 500)], null)].map((d) => [d.balance, d.estado])[0], [null, 'pendiente']);
  assert.equal(c.resumirDia('x', [], 2000).consumidas, null);
  assert.equal(c.resumirDia('x', [r('x', 500)], 0).balance, 500);
  assert.equal(c.resumirDia('x', [], null).estado, 'vacio');
});
test('los promedios no cuentan días sin dato ni el día de hoy incompleto', () => {
  const s = c.resumirRango('2026-12-21', '2026-12-24', [r('2026-12-21', 2000), r('2026-12-22', 1000), r('2026-12-24', 100)], [{ fecha: '2026-12-21', quemadas: 2500 }]);
  const t = c.totales(s, '2026-12-24');
  assert.equal(t.consumidas.promedio, 1500);
  assert.equal(t.consumidas.total, 3100);
  assert.equal(t.balance.total, -500);
  assert.equal(t.balance.dias, 1);
  assert.deepEqual([t.completos, t.pendientes, t.vacios], [1, 2, 1]);
});
test('período anterior', () => {
  assert.deepEqual(c.periodoAnterior('mes', '2026-03-01', '2026-03-31'), { desde: '2026-02-01', hasta: '2026-02-28' });
  assert.deepEqual(c.periodoAnterior('rango', '2026-12-10', '2026-12-19'), { desde: '2026-11-30', hasta: '2026-12-09' });
});
test('formato', () => {
  assert.equal(num(1850), '1.850');
  assert.equal(num(12850), '12.850');
  assert.equal(conSigno(-276), '\u2212276');
  assert.equal(conSigno(30), '+30');
  assert.equal(normalizar('  Plátano (Banana) '), 'platano banana');
});
