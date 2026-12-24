# Calorías

App web personal para registrar comidas, anotar las calorías quemadas que informa el reloj y ver la evolución en gráficos.

Es una página estática, sin servidor: HTML, CSS y JavaScript con módulos, sin paso de compilación. Se publica con GitHub Pages, se instala en el celular y funciona sin señal.

**Este repositorio guarda solo código.** Los registros quedan en el celular y, si se conecta, en una hoja de Google privada. La dirección del script y la clave se pegan en el celular y no van aquí.

## Archivos

| Archivo | Qué tiene |
|---|---|
| `index.html`, `estilos.css` | Página y estilos (claro y oscuro) |
| `js/app.js` | Arranque y navegación |
| `js/calculo.js`, `js/fecha.js`, `js/formato.js` | Reglas de cálculo, fechas y formatos |
| `js/alimentos.js`, `datos/alimentos.json` | Búsqueda y biblioteca de alimentos |
| `js/datos/contrato.js` | Qué tiene que cumplir una base de datos para esta app |
| `js/datos/indexeddb.js` | La base actual, en el celular |
| `js/datos/repositorio.js` | Única puerta a los datos |
| `js/datos/respaldo.js`, `apps-script/` | Respaldo en una hoja de Google |
| `js/componentes/`, `js/vistas/` | Piezas reutilizables y pantallas |
| `herramientas/` | Arma la biblioteca con los datos de USDA |
| `pruebas/` | Pruebas de cálculo: `node --test pruebas/*.mjs` |
| `sw.js` | Deja la app guardada para abrir sin señal |

## Reglas

- Balance = calorías consumidas − calorías quemadas. Si falta un dato, no hay balance.
- Un día está completo cuando tiene comidas y calorías quemadas.
- Un dato que falta se muestra como hueco o "Sin dato", nunca como cero.
- Los promedios usan solo los días con ese dato. Hoy entra cuando el día está completo.
- "≈" marca valores aproximados: estimaciones, comidas en airfryer (USDA las midió con otra cocción), pesos promedio por unidad y bebidas pasadas de gramos a mililitros.

## Biblioteca de alimentos

Calorías de [USDA FoodData Central](https://fdc.nal.usda.gov/), SR Legacy y FNDDS 2021-2023, en el dominio público (CC0 1.0). Cada alimento guarda su número de USDA. Donde falta el valor por 100 g, se calcula desde la porción de la [tabla oficial de calorías](https://www.nal.usda.gov/sites/default/files/page-files/Total%20Kcal.pdf) (`herramientas/porcion.tsv`). Las comidas en airfryer están en `herramientas/airfryer.tsv`, cada una con el alimento de USDA que se tomó. Los nombres en español son una traducción propia. Para actualizar o sumar alimentos, ver `herramientas/actualizar-biblioteca.mjs`.

Cita: U.S. Department of Agriculture, Agricultural Research Service. FoodData Central. fdc.nal.usda.gov.

## Publicar un cambio

1. Sube `VERSION` en `sw.js`; si no, los celulares siguen con la versión anterior.
2. Si agregas un archivo, súmalo también a la lista `ARCHIVOS` de `sw.js`.

## Cambiar de base de datos

Escribe un archivo con las funciones de `js/datos/contrato.js` y cámbialo en la línea `const base = crearIndexedDB()` de `repositorio.js`.
