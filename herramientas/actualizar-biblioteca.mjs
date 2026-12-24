#!/usr/bin/env node
// Arma datos/alimentos.json con valores oficiales de USDA FoodData Central.
//
//   node herramientas/actualizar-biblioteca.mjs            usa los valores guardados en usda.tsv
//   USDA_KEY=... node herramientas/actualizar-biblioteca.mjs --consultar
//                                                           vuelve a pedirlos a USDA y rehace usda.tsv
//
// La clave es gratuita (https://fdc.nal.usda.gov/api-key-signup). Se pasa por
// variable de entorno y nunca se guarda en el código.
//
// Para sumar un alimento: agrega una línea en nombres.tsv con su número NDB y corre con --consultar.
// Las calorías siempre salen de USDA: si un número no existe allí, el alimento no entra.
import { readFileSync, writeFileSync } from 'node:fs';

const aqui = new URL('.', import.meta.url);
const leer = (n) => readFileSync(new URL(n, aqui), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('|'));
const nombres = leer('nombres.tsv');

if (process.argv.includes('--consultar')) {
  const clave = process.env.USDA_KEY;
  if (!clave) throw new Error('Falta la variable USDA_KEY.');
  const filas = [];
  for (let i = 0; i < nombres.length; i += 20) {
    const ids = nombres.slice(i, i + 20).map((n) => n[0]).join(',');
    const r = await fetch(`https://api.nal.usda.gov/fdc/v1/foods?format=abridged&nutrients=208&fdcIds=${ids}`, { headers: { 'X-Api-Key': clave } });
    if (!r.ok) throw new Error('USDA respondió ' + r.status);
    for (const a of await r.json()) {
      const e = (a.foodNutrients || []).find((n) => n.number === '208');
      if (a.dataType === 'SR Legacy' && e) filas.push([a.ndbNumber, a.fdcId, a.dataType, a.description, e.amount].join('|'));
    }
  }
  writeFileSync(new URL('usda.tsv', aqui), filas.join('\n') + '\n');
  writeFileSync(new URL('consultado.txt', aqui), new Date().toISOString().slice(0, 10) + '\n');
}

// Se encuentra por número NDB o por número de FoodData Central.
const oficiales = new Map(leer('usda.tsv').flatMap(([ndb, fdc, , original, kcal]) => {
  const dato = { ndb: Number(ndb), fdc: Number(fdc), original, kcal: Number(kcal) };
  return [[String(dato.ndb), dato], [String(dato.fdc), dato]];
}));
// Lo que todavía no se consultó por 100 g sale de la tabla oficial por porción.
for (const [ndb, original, gramos, kcal, fdc] of leer('porcion.tsv')) {
  if (oficiales.has(ndb)) continue;
  const g = Number(gramos), k = Number(kcal);
  oficiales.set(ndb, { ndb: Number(ndb), fdc: fdc ? Number(fdc) : undefined, original, kcal: Math.round((k / g) * 100), porcion: [g, k] });
}
const alimentos = [], faltan = [];
for (const [ndb, nombre, otros, medidas, densidad] of nombres) {
  const o = oficiales.get(String(Number(ndb)));
  if (!o || !Number.isFinite(o.kcal)) { faltan.push(ndb + ' ' + nombre); continue; }
  const a = { fdc: o.fdc, ndb: o.ndb, nombre, original: o.original.replace(/ \(Includes foods for USDA's Food Distribution Program\)/, ''), kcal: o.kcal };
  if (o.porcion) a.porcion = o.porcion;
  if (otros) a.otros = otros.split(';');
  if (medidas) a.medidas = medidas.split(';').map((m) => { const [n, g] = m.split('='); return [n, Number(g)]; });
  if (densidad) a.densidad = Number(densidad);
  alimentos.push(a);
}
for (const [ndb, nombre, nota, otros, medidas] of leer('airfryer.tsv')) {
  const o = oficiales.get(ndb);
  if (!o) throw new Error('Sin valor de USDA: ' + nombre);
  const a = { fdc: o.fdc, ndb: o.ndb, airfryer: true, nombre, original: o.original, kcal: o.kcal, nota, otros: ['airfryer', ...otros.split(';')] };
  if (o.porcion) a.porcion = o.porcion;
  if (medidas) a.medidas = medidas.split(';').map((m) => { const [n, g] = m.split('='); return [n, Number(g)]; });
  alimentos.push(a);
}
alimentos.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
const repetidos = alimentos.filter((a, i) => alimentos.findIndex((b) => b.nombre === a.nombre || (b.ndb === a.ndb && !!b.airfryer === !!a.airfryer)) !== i);
if (repetidos.length) throw new Error('Repetidos: ' + repetidos.map((a) => a.nombre).join(', '));

const fuente = {
  nombre: 'USDA FoodData Central: SR Legacy (2018) y FNDDS 2021-2023',
  url: 'https://fdc.nal.usda.gov/',
  licencia: 'CC0 1.0 (dominio público)',
  consultado: readFileSync(new URL('consultado.txt', aqui), 'utf8').trim(),
};
writeFileSync(new URL('../datos/alimentos.json', aqui), '{"fuente":' + JSON.stringify(fuente) + ',\n"alimentos":[\n' + alimentos.map((a) => JSON.stringify(a)).join(',\n') + '\n]}\n');
console.log(alimentos.length + ' alimentos.' + (faltan.length ? ' Sin valor en USDA, quedaron fuera: ' + faltan.join('; ') : ''));
