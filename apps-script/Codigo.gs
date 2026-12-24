/**
 * Respaldo de la app Calorías en una hoja de Google.
 *
 * La app manda aquí cada alta, cambio o borrado, y puede leer todo para
 * recuperar los datos en un celular nuevo. Solo responde si llega la clave.
 *
 * La clave se crea sola la primera vez y queda en las propiedades del script y
 * en la pestaña "Conexión" de la hoja. No va en el código.
 */

// Vacío = usa la hoja desde la que se abrió Extensiones > Apps Script.
var ID_HOJA = '';

var TABLAS = {
  registros: {
    hoja: 'Registros',
    titulos: ['Fecha', 'Hora', 'Comida', 'Nombre', 'Porción', 'Calorías (kcal)', 'Aproximado', 'Nota'],
    fila: function (d) {
      return [d.fecha, d.hora, d.categoria, d.nombre, porciones_(d.items), d.kcal, d.aproximado ? 'Sí' : 'No', d.nota];
    }
  },
  dias: {
    hoja: 'Calorías quemadas',
    titulos: ['Fecha', 'Quemadas según el reloj (kcal)'],
    fila: function (d) { return [d.fecha, d.quemadas]; }
  },
  alimentos: {
    hoja: 'Mis alimentos',
    titulos: ['Nombre', 'Calorías (kcal)', 'Por cada'],
    fila: function (d) { return [d.nombre, d.kcalBase, d.base === 'unidad' ? '1 unidad' : '100 ' + d.base]; }
  },
  frecuentes: {
    hoja: 'Comidas frecuentes',
    titulos: ['Nombre', 'Porción'],
    fila: function (d) { return [d.nombre, porciones_(d.items)]; }
  },
  usuarios: {
    hoja: 'Usuario',
    titulos: ['Nombre'],
    fila: function (d) { return [d.nombre]; }
  }
};

/** Al abrir la dirección en el navegador deja listo el código en la hoja. No muestra la clave. */
function doGet() {
  var h = hoja_('Conexión');
  var codigo = ScriptApp.getService().getUrl() + '#' + clave_();
  h.getRange('A1:A3').setValues([
    ['Código de conexión. Cópialo y pégalo en la app: Ajustes > Respaldo en Google.'],
    [codigo],
    ['No lo compartas: con este código se pueden leer y cambiar tus registros.']
  ]);
  h.setColumnWidth(1, 760);
  h.getRange('A1:A3').setWrap(true);
  return HtmlService.createHtmlOutput(
    '<p style="font:18px system-ui;padding:24px">Listo. Tu código de conexión está en la pestaña <b>Conexión</b> de tu hoja.</p>'
  ).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function doPost(e) {
  var candado = LockService.getScriptLock();
  try {
    var p = JSON.parse(e.postData.contents);
    if (typeof p.clave !== 'string' || p.clave !== clave_()) return responder_({ ok: false, error: 'La clave no es correcta.' });
    candado.waitLock(30000);
    if (p.accion === 'probar') return responder_({ ok: true, hoja: libro_().getName() });
    if (p.accion === 'leer') return responder_({ ok: true, tablas: leerTodo_() });
    if (p.accion === 'guardar') return responder_({ ok: true, aplicados: guardar_(p.cambios || []) });
    return responder_({ ok: false, error: 'Acción desconocida.' });
  } catch (err) {
    return responder_({ ok: false, error: String((err && err.message) || err) });
  } finally {
    candado.releaseLock();
  }
}

/* Cada pestaña guarda el ID en la columna A y el registro completo en la B (ocultas). */

function guardar_(cambios) {
  var porTabla = {};
  cambios.forEach(function (c) {
    if (!TABLAS[c.tabla] || typeof c.id !== 'string' || !c.id) throw new Error('Cambio no válido.');
    (porTabla[c.tabla] = porTabla[c.tabla] || {})[c.id] = c;
  });
  var n = 0;
  Object.keys(porTabla).forEach(function (nombre) {
    var t = TABLAS[nombre], h = hojaDeTabla_(nombre), ids = mapaIds_(h);
    var nuevas = [], borrar = [];
    Object.keys(porTabla[nombre]).forEach(function (id) {
      var c = porTabla[nombre][id];
      n++;
      if (c.op === 'borrar') {
        if (ids[id]) borrar.push(ids[id]);
        return;
      }
      // El ID va siempre como texto: "2026-12-23" se convertiría en fecha y no se encontraría después.
      var valores = ["'" + id, JSON.stringify(c.datos)].concat(t.fila(c.datos).map(seguro_));
      if (ids[id]) h.getRange(ids[id], 1, 1, valores.length).setValues([valores]);
      else nuevas.push(valores);
    });
    if (nuevas.length) {
      var ultima = h.getLastRow(), faltan = ultima + nuevas.length - h.getMaxRows();
      if (faltan > 0) h.insertRowsAfter(h.getMaxRows(), faltan + 200);
      h.getRange(ultima + 1, 1, nuevas.length, nuevas[0].length).setValues(nuevas);
    }
    borrar.sort(function (a, b) { return b - a; }).forEach(function (f) { h.deleteRow(f); });
  });
  return n;
}

function leerTodo_() {
  var salida = {};
  Object.keys(TABLAS).forEach(function (nombre) {
    var h = hojaDeTabla_(nombre), n = h.getLastRow() - 1;
    salida[nombre] = n < 1 ? [] : h.getRange(2, 2, n, 1).getValues()
      .filter(function (v) { return v[0]; })
      .map(function (v) { return JSON.parse(v[0]); });
  });
  return salida;
}

function hojaDeTabla_(nombre) {
  var t = TABLAS[nombre], h = hoja_(t.hoja);
  if (h.getLastRow() === 0) {
    var titulos = ['ID', 'Datos'].concat(t.titulos);
    h.getRange(1, 1, 1, titulos.length).setValues([titulos]).setFontWeight('bold');
    h.setFrozenRows(1);
    h.hideColumns(1, 2);
  }
  return h;
}

function mapaIds_(h) {
  var mapa = {}, n = h.getLastRow() - 1;
  if (n > 0) h.getRange(2, 1, n, 1).getValues().forEach(function (v, i) { if (v[0]) mapa[String(v[0])] = i + 2; });
  return mapa;
}

function hoja_(nombre) {
  var l = libro_();
  return l.getSheetByName(nombre) || l.insertSheet(nombre);
}

function libro_() {
  return ID_HOJA ? SpreadsheetApp.openById(ID_HOJA) : SpreadsheetApp.getActiveSpreadsheet();
}

function clave_() {
  var props = PropertiesService.getScriptProperties(), clave = props.getProperty('CLAVE');
  if (!clave) {
    clave = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    props.setProperty('CLAVE', clave);
  }
  return clave;
}

function porciones_(items) {
  return (items || []).map(function (i) {
    var cuanto = i.cantidad == null ? (i.cantidadTexto || '') : i.cantidad + ' ' + i.base;
    return (items.length > 1 ? i.nombre + ': ' : '') + cuanto;
  }).join(' + ');
}

/** Un texto que empieza con =, +, - o @ se guarda como texto y no como fórmula. */
function seguro_(v) {
  if (v === null || v === undefined) return '';
  return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v;
}

function responder_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
