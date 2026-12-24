import { h, campo } from '../componentes/dom.js';
import { abrirVentana, avisar, confirmar } from '../componentes/ventana.js';
import { archivoDeCopia, alCambiarRespaldo, conectar, desconectar, enviar, estadoRespaldo, traer } from '../datos/respaldo.js';
import * as repo from '../datos/repositorio.js';
import { fuente } from '../alimentos.js';
import { leerNumero, sumarKcal } from '../calculo.js';
import { num, num1, plural, porReferencia } from '../formato.js';
import { aTexto, corta, hoy } from '../fecha.js';

const momento = (iso) => {
  const d = new Date(iso), f = aTexto(d);
  return (f === hoy() ? 'hoy' : 'el ' + corta(f)) + ' a las ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};
const ocupado = async (boton, tarea) => {
  boton.disabled = true;
  try { await tarea(); } catch (e) { avisar(e.message, { error: true }); } finally { boton.disabled = false; }
};
const boton = (texto, tarea, clase = 'suave') => h('button.boton.' + clase, { type: 'button', onclick: (e) => ocupado(e.currentTarget, tarea) }, texto);

let soltar;
function tarjetaRespaldo() {
  const caja = h('section.tarjeta');
  const pintar = (e) => {
    if (!e.conectado) {
      const codigo = campo('Código de conexión', h('input', { autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'https://script.google.com/...' }), 'Está en la pestaña "Conexión" de tu hoja. Se guarda solo en este celular.');
      caja.replaceChildren(h('h2', 'Respaldo en Google'),
        h('p', 'Sin conectar. La app funciona igual: tus datos están en este celular.'), codigo,
        boton('Conectar', async () => {
          if (!codigo.control.value.trim()) return codigo.fallar('Pega el código.');
          try {
            const r = await conectar(codigo.control.value);
            avisar(r.nuevos ? 'Conectado. Se recuperaron ' + plural(r.nuevos, 'dato', 'datos') + ' de la hoja.' : 'Conectado.');
          } catch (err) { codigo.fallar(err.message); }
        }, 'principal'));
      return;
    }
    caja.replaceChildren(h('h2', 'Respaldo en Google'),
      h('p', 'Conectado' + (e.hoja ? ' a "' + e.hoja + '"' : '') + '.'),
      h('dl', h('dt', 'Último respaldo'), h('dd', e.ultimoOk ? momento(e.ultimoOk) : 'Todavía ninguno'),
        h('dt', 'Por enviar'), h('dd', e.enviando ? 'Enviando...' : e.pendientes ? plural(e.pendientes, 'cambio', 'cambios') : 'Nada'),
        e.error && [h('dt', 'Último intento'), h('dd', 'Falló ' + (e.fallo ? momento(e.fallo) : '') + ': ' + e.error)]),
      h('div.acciones',
        boton('Respaldar ahora', async () => { const ok = await enviar(); avisar(ok ? 'Respaldo al día.' : estadoRespaldo().error || 'No se pudo respaldar.', { error: !ok }); }),
        boton('Traer datos de la hoja', async () => { const r = await traer(); avisar(r.nuevos ? 'Se trajeron ' + plural(r.nuevos, 'dato', 'datos') + '.' : 'No había nada nuevo.'); }),
        boton('Desconectar', async () => { if (await confirmar({ titulo: 'Desconectar el respaldo', texto: 'La hoja y los datos del celular quedan como están. Los cambios nuevos ya no se respaldan.', aceptar: 'Desconectar' })) await desconectar(); })));
  };
  if (soltar) soltar();
  soltar = alCambiarRespaldo((e) => (caja.isConnected ? pintar(e) : null));
  pintar(estadoRespaldo());
  return caja;
}

async function exportar() {
  const archivo = await archivoDeCopia(hoy());
  if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo] }); } catch (e) { if (e.name !== 'AbortError') throw new Error('No se pudo compartir la copia.'); }
    return;
  }
  const a = h('a', { href: URL.createObjectURL(archivo), download: archivo.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  avisar('Copia descargada.');
}

function importar() {
  const entrada = h('input', { type: 'file', accept: '.json,application/json', onchange: async () => {
    const archivo = entrada.files[0];
    if (!archivo) return;
    try {
      let copia;
      try { copia = JSON.parse(await archivo.text()); } catch { throw new Error('Ese archivo no es una copia de esta app.'); }
      const r = await repo.importar(copia);
      avisar((r.nuevos ? 'Se agregaron ' + plural(r.nuevos, 'dato', 'datos') : 'Ya tenías todo lo de esa copia') + (r.descartados ? '. ' + plural(r.descartados, 'fila no era válida', 'filas no eran válidas') : '') + '.');
    } catch (e) { avisar(e.message, { error: true }); }
  } });
  entrada.click();
}

function editarAlimento(a) {
  const nombre = campo('Nombre', h('input', { value: a.nombre, maxlength: '80' }));
  const k = campo('Calorías ' + porReferencia(a.base) + ' (kcal)', h('input', { inputmode: 'decimal', value: String(a.kcalBase).replace('.', ',') }), 'Las comidas que ya registraste no cambian.');
  const v = abrirVentana({ titulo: 'Editar alimento', contenido: h('form.pila', { novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    const n = leerNumero(k.control.value);
    if (!nombre.fallar(nombre.control.value.trim() ? '' : 'Escribe el nombre.')) return;
    if (!k.fallar(n != null && n >= 0 ? '' : 'Escribe un número de 0 en adelante.')) return;
    await repo.alimentosPropios.guardar({ ...a, nombre: nombre.control.value, kcalBase: n });
    v.cerrar();
    avisar('Alimento guardado.');
  } }, nombre, k, h('div.acciones', h('button.boton', 'Guardar'))) });
}

const lista = (vacio, datos, detalle, borrar, editar) => (datos.length
  ? h('ul.lista', datos.map((d) => h('li', h('span', h('b', d.nombre), h('small', detalle(d))),
    editar && h('button.enlace', { type: 'button', onclick: () => editar(d) }, 'Editar'),
    h('button.enlace.peligro', { type: 'button', 'aria-label': 'Borrar ' + d.nombre, onclick: async () => {
      await borrar.borrar(d.id);
      avisar('"' + d.nombre + '" borrado.', { deshacer: () => borrar.guardar(d) });
    } }, 'Borrar'))))
  : h('p.vacio', vacio));

export async function vistaAjustes() {
  const [propios, frec] = await Promise.all([repo.alimentosPropios.listar(), repo.frecuentes.listar()]);
  return h('div.vista', h('h1', 'Ajustes'),
    h('div.columnas.iguales', tarjetaRespaldo(),
      h('section.tarjeta', h('h2', 'Copia en un archivo'),
        h('p', 'Guarda una copia de todo en un archivo, o suma los datos de una copia anterior.'),
        h('div.acciones', boton('Exportar copia', exportar), h('button.boton.suave', { type: 'button', onclick: importar }, 'Importar copia'))),
      h('section.tarjeta', h('h2', 'Mis alimentos'), lista('Los que cargues a mano aparecen aquí.', propios, (a) => num1(a.kcalBase) + ' kcal ' + porReferencia(a.base), repo.alimentosPropios, editarAlimento)),
      h('section.tarjeta', h('h2', 'Comidas frecuentes'), lista('Las que guardes al registrar aparecen aquí.', frec, (f) => num(sumarKcal(f.items)) + ' kcal', repo.frecuentes)),
      fuente && h('section.tarjeta', h('h2', 'Biblioteca de alimentos'),
        h('p', plural(fuente.cantidad, 'alimento', 'alimentos') + ' de ', h('a', { href: fuente.url, target: '_blank', rel: 'noopener' }, fuente.nombre), ', del Departamento de Agricultura de Estados Unidos. Datos de dominio público, consultados el ' + corta(fuente.consultado) + ' ' + fuente.consultado.slice(0, 4) + '.'),
        h('p.nota-pie', 'Son valores promedio: el alimento que comes puede variar. Los nombres en español son una traducción; al elegir un alimento puedes abrir su ficha original. La biblioteca se actualiza con la app.')),
      h('section.tarjeta', h('h2', 'Borrar datos'),
        h('p', 'Borra todo lo guardado en este celular y desconecta el respaldo. La hoja de Google no se toca.'),
        h('div.acciones', boton('Borrar todo', async () => {
          if (!(await confirmar({ titulo: 'Borrar todo', texto: 'Se borran las comidas, las calorías quemadas y tus alimentos de este celular. No se puede deshacer.', aceptar: 'Borrar todo', peligro: true }))) return;
          await desconectar();
          await repo.borrarTodo();
          avisar('Datos borrados.');
        }, 'suave')))));
}
