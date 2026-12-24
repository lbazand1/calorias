// Biblioteca de alimentos: valores oficiales de datos/alimentos.json más los que carga la persona.
import { normalizar, num1 } from './formato.js';
import { ordenar, preparar } from './busqueda.js';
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
    id: a.airfryer ? 'airfryer:' + a.ndb : a.fdc ? 'usda:' + a.fdc : 'usda-ndb:' + a.ndb,
    codigo: a.fdc || null,
    airfryer: a.airfryer,
    nombre: a.nombre,
    original: a.original,
    otros: a.otros || [],
    fuente: 'usda',
    base: a.densidad ? 'ml' : 'g',
    // USDA informa por 100 g. En bebidas se pasa a 100 ml con el peso que da USDA para una taza.
    kcalBase: a.densidad ? a.kcal * a.densidad : a.kcal,
    kcal100g: a.kcal,
    convertido: !!a.densidad,
    // Aproximado: el valor es de otra cocción, o sale de una porción de pocas calorías, donde el redondeo pesa.
    estimado: !!a.nota || !!(a.porcion && a.porcion[1] > 0 && a.porcion[1] < 50),
    aclaracion: a.nota || (a.porcion && a.porcion[1] > 0 && a.porcion[1] < 50 ? 'Calculado desde una porción de ' + num1(a.porcion[0]) + ' g' : undefined),
    medidas: a.densidad ? VASOS : (a.medidas || []).map(([nombre, peso]) => ({ nombre, peso })),
  }));
}

export async function todos() {
  const propios = (await alimentosPropios.listar()).map((a) => preparar({ ...a, fuente: 'propio', medidas: [] }));
  return [...propios, ...oficiales];
}

export async function buscar(texto, soloPropios = false) {
  let lista = await todos();
  if (soloPropios) lista = lista.filter((a) => a.fuente === 'propio');
  if (!normalizar(texto)) return soloPropios ? lista : [];
  return ordenar(lista, texto);
}

export const nombreFuente = (f) => ({ usda: 'USDA', propio: 'Cargado por ti', manual: 'Cargado por ti' })[f] || f;
// Sin ficha propia conocida, el enlace va a la tabla de calorías de USDA de donde sale el valor.
export const enlaceUsda = (codigo) => (codigo
  ? 'https://fdc.nal.usda.gov/food-details/' + codigo + '/nutrients'
  : 'https://www.nal.usda.gov/sites/default/files/page-files/Total%20Kcal.pdf');
