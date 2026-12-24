// Guarda los datos en el celular con IndexedDB. Cumple el contrato de contrato.js.
import { TABLAS_DE_DATOS, TABLAS_INTERNAS } from './contrato.js';

const VERSION = 1;

const promesa = (pedido) =>
  new Promise((ok, mal) => {
    pedido.onsuccess = () => ok(pedido.result);
    pedido.onerror = () => mal(pedido.error);
  });

export function crearIndexedDB(nombre = 'calorias') {
  let db;

  const almacen = (tabla) => db.transaction(tabla).objectStore(tabla);

  return {
    abrir() {
      return new Promise((ok, mal) => {
        const pedido = indexedDB.open(nombre, VERSION);
        pedido.onupgradeneeded = () => {
          for (const t of [...TABLAS_DE_DATOS, ...TABLAS_INTERNAS]) {
            const a = pedido.result.createObjectStore(t, { keyPath: 'id' });
            if (t === 'registros' || t === 'dias') a.createIndex('fecha', 'fecha');
          }
        };
        pedido.onsuccess = () => {
          db = pedido.result;
          db.onversionchange = () => db.close();
          ok();
        };
        pedido.onerror = () => mal(pedido.error);
      });
    },
    leer: async (tabla, id) => (await promesa(almacen(tabla).get(id))) || null,
    listar: (tabla) => promesa(almacen(tabla).getAll()),
    listarRango: (tabla, desde, hasta) =>
      promesa(almacen(tabla).index('fecha').getAll(IDBKeyRange.bound(desde, hasta))),
    escribir(operaciones) {
      return new Promise((ok, mal) => {
        if (!operaciones.length) return ok();
        const tx = db.transaction([...new Set(operaciones.map((o) => o.tabla))], 'readwrite');
        for (const o of operaciones) {
          const a = tx.objectStore(o.tabla);
          if (o.op === 'borrar') a.delete(o.id);
          else a.put(o.datos);
        }
        tx.oncomplete = () => ok();
        tx.onerror = tx.onabort = () => mal(tx.error || new Error('No se pudo guardar en el celular.'));
      });
    },
    vaciar(tablas) {
      return new Promise((ok, mal) => {
        const tx = db.transaction(tablas, 'readwrite');
        tablas.forEach((t) => tx.objectStore(t).clear());
        tx.oncomplete = () => ok();
        tx.onerror = () => mal(tx.error);
      });
    },
  };
}
