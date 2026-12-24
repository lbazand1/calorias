// Contrato de la base de datos.
//
// La app habla solo con este contrato (a través de repositorio.js). Hoy lo cumple
// indexeddb.js, que guarda en el celular. Para pasar a otra base (por ejemplo una
// en la nube), se escribe otro archivo con las mismas funciones y se cambia una
// línea en repositorio.js. Las pantallas no se tocan.
//
//   abrir()                                     prepara la base
//   leer(tabla, id)            -> objeto o null
//   listar(tabla)              -> objetos de la tabla
//   listarRango(tabla, desde, hasta) -> objetos con `fecha` dentro del rango
//   escribir(operaciones)      -> aplica todas o ninguna
//        operación: { tabla, op: 'guardar', datos } o { tabla, op: 'borrar', id }
//   vaciar(tablas)
//
// Tablas y campos principales:
//   usuarios    { id, nombre }
//   registros   { id, usuarioId, fecha, hora, categoria, nombre, items[], kcal, aproximado, nota }
//   dias        { id = fecha, fecha, quemadas }
//   alimentos   { id, nombre, base: 'g' | 'ml' | 'unidad', kcalBase }      (creados por la persona)
//   frecuentes  { id, nombre, items[] }
//   ajustes     { id, valor }                                              (no se respaldan)
//   cola        { id = tabla:id, tabla, registroId, op, rev }              (pendientes de respaldo)

// Cada alimento dentro de `items`:
//   { alimentoId, nombre, fuente, base, kcalBase, cantidad, unidades, unidad, pesoUnidad, kcal, aproximado }
//   kcalBase es por 100 g, por 100 ml o por 1 unidad, según `base`. `cantidad` va en esa misma medida.

export const TABLAS_DE_DATOS = ['usuarios', 'registros', 'dias', 'alimentos', 'frecuentes'];
export const TABLAS_INTERNAS = ['ajustes', 'cola'];
