import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { ordenar, preparar } = await import('../js/busqueda.js');
const lista = JSON.parse(readFileSync(new URL('../datos/alimentos.json', import.meta.url), 'utf8')).alimentos.map((a) => preparar({ ...a, fuente: 'usda' }));
const b = (t) => ordenar(lista, t).map((a) => a.nombre);

test('la forma de cocinar no deja la búsqueda vacía', () => {
  for (const t of ['bondiola hecha a la airfryer', 'bondiola en freidora de aire', 'Bondiola air fryer', 'bondiola a la plancha', 'bondiola al horno', 'bondiola asada'])
    assert.match(b(t)[0] || '', /^Bondiola/, t);
  assert.equal(b('bondiola a la airfryer')[0], 'Bondiola de cerdo en airfryer');
  assert.equal(b('bondiola al horno')[0], 'Bondiola de cerdo al horno');
  assert.ok(b('bondiola').every((n) => n.startsWith('Bondiola')));
});
test('"airfryer" lista el grupo completo', () => {
  const n = lista.filter((a) => a.airfryer).length;
  for (const t of ['airfryer', 'Airfryer ', 'air fryer', 'freidora de aire', 'airfr']) assert.equal(b(t).length, n, t);
});
test('encuentra las comidas con sus nombres de todos los días', () => {
  assert.equal(b('milanesa de pollo airfryer')[0], 'Milanesa de pollo en airfryer');
  assert.equal(b('milanesas de pollo')[0], 'Milanesa de pollo en airfryer');
  assert.equal(b('pollo pata y muslo airfryer sin piel')[0], 'Pata y muslo de pollo sin piel en airfryer');
  assert.equal(b('pollo suprema airfryer con piel')[0], 'Suprema de pollo con piel en airfryer');
  assert.match(b('papas fritas')[0], /^Papas fritas/);
  assert.match(b('huevo frito')[0], /^Huevo frito/);
  assert.match(b('huevos')[0], /^Huevo/);
  assert.match(b('asado de tira')[0], /^Asado de tira/);
  assert.match(b('naranjas')[0], /^Naranja/);
  assert.deepEqual(b('xyz al horno'), []);
});
test('toda comida en airfryer va marcada y con su fuente', () => {
  for (const a of lista.filter((x) => x.airfryer)) assert.ok(a.nota && a.kcal > 0 && a.ndb, a.nombre);
  assert.equal(lista.filter((a) => /bondiola/i.test(a.nombre + a.otros)).every((a) => /shoulder, blade/.test(a.original)), true);
});
