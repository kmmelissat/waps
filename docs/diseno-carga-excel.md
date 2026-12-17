# Diseño de la carga inicial de inventario desde Excel

Carga del inventario que la tienda ya tiene en un Excel desordenado. Es el módulo 1 del reto ("Carga inicial desde Excel con validación"). Nada de esto está construido. Todos los datos de ejemplo son inventados.

## Principios

- **Nada se guarda hasta que el dueño lo confirma.** Subir el archivo solo lo lee y lo revisa.
- **El servidor decide.** La vista previa es una opinión; al confirmar, el servidor vuelve a validar contra la base tal como está en ese momento.
- **Una fila mala no tumba las buenas, pero nunca se pierde en silencio.** Cada fila termina guardada, omitida con motivo o marcada para revisar, y el resumen suma el total del archivo.
- **No se adivina en lo que importa.** Un IMEI, un costo o una cantidad dudosos no se "arreglan": se señalan. Solo se corrigen automáticamente diferencias de forma (mayúsculas, espacios, tildes).
- **Todo sale de la configuración del comercio:** sucursales, categorías, campos, nombres de columnas y listas de la plantilla. Nada de Waps en el código.
- **El contenido del archivo es dato, nunca instrucciones.** Un texto como "ignora las reglas" en una celda es solo un texto.

## Dónde vive en la app

- Entrada: el aviso "Carga inicial pendiente" que ya existe en el inventario vacío del dueño (`docs/diseno-pantallas.md`), y una opción "Cargar desde Excel" en el menú del inventario mientras no exista una carga aplicada.
- Rol: `dueno`. La sucursal no carga: ni ve la opción ni el servidor acepta la acción de otro rol.
- Capas (el lint las hace cumplir):

| Capa | Qué hace | Ejemplos de funciones nuevas |
|---|---|---|
| `src/dominio` | Cálculo puro, sin leer archivos ni base | normalizar texto, convertir costo a centavos, detectar columnas, validar fila, detectar repetidos, sugerir sucursal parecida, huella del contenido |
| `src/datos` | Consultas y escritura | leer IMEI y SKU ya existentes; guardar la carga y sus filas; aplicar el lote |
| `src/servidor` | Acciones, única entrada desde la pantalla | `leerArchivoDeCarga`, `previsualizarCarga`, `confirmarCarga` |
| `src/app` | Pantallas | asistente de 4 pasos |

- La lectura del `.xlsx` es entrada/salida: va en `src/servidor`, no en el dominio. El dominio recibe filas de texto ya leídas.
- Escribir existencias y movimientos solo con las funciones de `src/datos/inventario/`. Hoy `registrarEntradaDeUnidad` y `registrarEntradaPorCantidad` abren una transacción por llamada; para miles de filas hace falta una versión por lote en esa misma carpeta (ver Dependencias).

## Plantilla sugerida

Un archivo `.xlsx` que se descarga desde la pantalla. **Se genera desde la configuración**, no es un archivo fijo. Una hoja por categoría, porque cada tipo de rastreo se carga distinto:

### Hoja "Equipos" (rastreo por unidad: una fila = un equipo)

| Columna | Obligatoria | Ejemplo | Nota |
|---|---|---|---|
| SKU | Sí | `TEL-A15-128-NEG` | Identifica el producto. Varias filas pueden compartirlo |
| Producto | Sí | Teléfono Modelo A15 | Nombre visible |
| Marca | Sí | Marca Uno | Campo de la categoría |
| Almacenamiento | Sí | 128 GB | Lista de opciones de la configuración |
| Color | Sí | Negro | Campo de la categoría |
| IMEI | Sí | 350000000000113 | Formato texto; 15 dígitos |
| Condición | Sí | nuevo | Lista: `nuevo`, `usado` |
| Grado | Solo si es usado | Like New | Campo de la categoría; lista de la configuración (ejemplo inventado: Like New, Bueno, Aceptable) |
| Sucursal | Sí | Centro | Lista de sucursales de la configuración |
| Costo | Sí | 410.00 | Dólares, por equipo |
| Precio | Solo si el producto es nuevo | 589.00 | Dólares |

### Hoja "Accesorios" (rastreo por cantidad: una fila = un producto en una sucursal)

| Columna | Obligatoria | Ejemplo |
|---|---|---|
| SKU | Sí | `ACC-CARG-20W` |
| Producto | Sí | Cargador de 20 W |
| Compatibilidad | No | USB-C |
| Sucursal | Sí | Norte |
| Cantidad | Sí | 25 |
| Costo | Sí | 4.50 |
| Precio | Solo si el producto es nuevo | 9.99 |

### Hojas de ayuda
- **Instrucciones:** tres frases y un ejemplo por hoja.
- **Listas:** sucursales, condiciones y opciones, que alimentan menús desplegables en las columnas (validación de datos de Excel).
- Las columnas IMEI y SKU salen con formato **texto** para que Excel no las convierta en número.
- Los campos nuevos que el comercio agregue a una categoría aparecen solos como columnas.

## El archivo desordenado: cómo se lee

La plantilla es lo ideal, pero el archivo real casi seguro no la sigue. Por eso hay un paso de lectura tolerante antes de validar:

| Desorden típico | Qué hace la lectura |
|---|---|
| Títulos o logo encima de la tabla | Busca la fila de encabezados: la primera con al menos 3 nombres conocidos. Si duda, la pantalla pide marcarla |
| Encabezados distintos (`Cod`, `Modelo`, `Suc`, `Cant`, `P. costo`) | Reconoce sinónimos y muestra el emparejamiento propuesto; el dueño lo corrige con un menú por columna |
| Varias hojas | Pide elegir cuáles leer y de qué categoría es cada una. Las ocultas se avisan y no se leen por defecto |
| Filas en blanco, filas de "Total", subtotales | Se ignoran y se cuentan en el resumen ("3 filas de total ignoradas") |
| Sucursal escrita una vez como título y celdas combinadas debajo | Rellena hacia abajo las celdas combinadas y lo avisa |
| IMEI convertido por Excel (`3.5E+14`, sin ceros, con comillas o guiones) | Se señala como error de formato: el dígito perdido no se recupera |
| Varios equipos en una celda (`350…113 / 350…295`) | Error: "Hay más de un IMEI en una celda. Sepáralos en filas" |
| Columnas que no reconoce | Se listan como "se ignorarán" para que el dueño decida si las empareja |
| Fórmulas | Se usa el valor guardado; si una celda tiene error (`#REF!`), es error de la fila |

Límites: solo `.xlsx` (no `.xls` ni `.xlsm`, que puede traer macros), máximo 10 MB y 5 000 filas de datos por carga (supuesto sin confirmar: todavía no hay un archivo real). Si pasa, se pide dividirlo. Se rechaza lo que no sea realmente un `.xlsx` aunque tenga la extensión.

## Normalización antes de validar

Se aplica a una copia; el texto original se conserva para mostrarlo.

- Texto: quitar espacios al inicio, al final y dobles; normalizar Unicode; para comparar, ignorar mayúsculas y tildes.
- IMEI: quitar espacios y guiones; **no** quitar letras ni completar dígitos.
- Costo y precio: convertir el texto a **centavos enteros sin pasar por decimales flotantes**. Acepta `$1,250.50`, `1250.5`, `1.250,50`. Si el formato es ambiguo (`1.250`), error: "No entiendo si es 1.25 o 1250. Escríbelo con dos decimales".
- Cantidad: entero; `5` y `5.0` valen; `5.5`, `cinco` y vacío no.
- Condición: solo existen `nuevo` y `usado`. "Like New" y otros grados no son condiciones: si la columna Condición trae un grado conocido (por ejemplo `Like New`), se lee como `usado` con ese grado y se muestra como aviso informativo ("Se leyó como usado, grado Like New"). Los sinónimos y la correspondencia con los grados viven en la configuración. Una palabra desconocida se pregunta en "Textos por confirmar".
- Grado: se compara con la lista de la configuración ignorando mayúsculas y tildes.

## Validaciones

Cada una tiene un código estable, un nivel y un mensaje que dice **cómo corregir**.

Niveles: **Error** = la fila no se guarda. **Aviso** = se guarda, pero conviene mirarla. **Info** = solo se cuenta.

### IMEI y serie (solo categorías por unidad)

| Código | Nivel | Cuándo | Mensaje (ejemplo) |
|---|---|---|---|
| `imei_vacio` | Error | Equipo sin identificador | "Fila 14: falta el IMEI. Cada equipo necesita el suyo" |
| `imei_formato` | Error | No son 15 dígitos | "Fila 9: `35000000000011` tiene 14 dígitos; debe tener 15" |
| `imei_digito_control` | Error | 15 dígitos pero no pasa la prueba de control | "Fila 22: `350000000000114` no es un IMEI válido (probable error de tecleo)" |
| `imei_repetido_archivo` | Error | Aparece más de una vez en el archivo | "`350000000000113` está en las filas 8, 31 y 77. Déjalo una vez" |
| `imei_ya_existe` | Error | Ya hay una unidad con ese identificador (cualquier estado: la columna es única) | "`350000000000295` ya está registrado en el inventario" |
| `imei_con_cantidad` | Error | Un equipo con cantidad distinta de 1 | "Un equipo con IMEI es una sola unidad" |

En un repetido dentro del archivo se marcan **todas** las filas del grupo, sin elegir cuál es "la buena": solo el dueño sabe cuál es. Para categorías con validación `libre` solo se exige que no esté vacío y que no se repita.

### Productos

| Código | Nivel | Cuándo |
|---|---|---|
| `producto_sin_sku` | Aviso | Sin SKU: se propone uno a partir del nombre y se muestra; el dueño confirma |
| `producto_duplicado_sku` | Error | El mismo SKU con nombre, marca u otros campos distintos entre filas: "El SKU `X` aparece como «Teléfono A15 128 GB» y como «Telefono A15 256 GB»" |
| `producto_parecido` | Aviso | Dos SKU distintos con nombre y campos casi iguales tras normalizar (`Teléfono A15 128GB Negro` y `TELEFONO A15 128 GB negro`): se propone unirlos y se pregunta |
| `producto_nuevo` | Info | El SKU no existe en el catálogo: la carga lo crea. La revisión dice cuántos productos nuevos se crearán |
| `producto_nuevo_sin_precio` | Error | El SKU no existe en el catálogo y la fila no trae precio. El precio es obligatorio para crear el producto |
| `grado_faltante` | Error | Equipo usado sin grado |
| `grado_invalido` | Error | Grado fuera de la lista de la configuración |
| `grado_en_nuevo` | Aviso | Equipo nuevo con grado: se ignora el grado |
| `producto_precio_distinto` | Aviso | El SKU existe con otro precio: se mantiene el del catálogo y se avisa |
| `campo_obligatorio` | Error | Falta un campo obligatorio de la categoría (marca, color…) |
| `campo_opcion_invalida` | Error | Valor fuera de la lista (`128GB` si la lista dice `128 GB`); si es solo de forma, se propone la opción exacta |
| `categoria_rastreo` | Error | Una hoja de equipos sin columna de IMEI, o una de cantidad con IMEI |

Las filas de equipos con el mismo SKU **no son duplicados**: son varias unidades del mismo producto. Solo se agrupan para mostrar "Teléfono A15 · 12 equipos".

### Sucursales

| Código | Nivel | Cuándo |
|---|---|---|
| `sucursal_vacia` | Error | Sin sucursal |
| `sucursal_desconocida` | Error | No coincide con ninguna |
| `sucursal_variante` | Info | El texto es una variante aceptada de una sucursal (`Ramblas Santa Tecla`, `las ramblas - santa tecla`, `LAS RAMBLAS SANTA TECLA`): se acepta sin preguntar |
| `sucursal_sugerida` | Aviso | Coincide casi pero no es una variante conocida (`Las Rambals Santa Tecla`, `Centr0`): se propone la sucursal y el dueño confirma |
| `sucursal_ambigua` | Error | Dice solo "Las Ramblas", que puede ser Santa Tecla o Santa Ana. Mensaje: "Escribe cuál: Las Ramblas Santa Tecla o Las Ramblas Santa Ana" |

Las sucursales de la configuración son "Las Ramblas Santa Tecla" y "Las Ramblas Santa Ana" (cada una con su código, por ejemplo `las_ramblas_santa_tecla` y `las_ramblas_santa_ana`). Siguen sin confirmar (`docs/supuestos.md`, supuesto 2).

- **Variantes aceptadas:** cada sucursal lleva en la configuración una lista de variantes. Además se ignoran mayúsculas, tildes, espacios dobles, guiones y el artículo "Las". Las variantes se agregan en la configuración, no en el código.
- **"Las Ramblas" a secas es error** y no se adivina: tampoco se propone una de las dos. Se corrige en el Excel, como el resto de errores, y la fila va al archivo de errores. Lo mismo si la ciudad aparece sola (`Santa Tecla`): se acepta si identifica una sola sucursal, y es ambigua si hay más de una.
- **Sugerencias:** la corrección de `sucursal_sugerida` se pide **una vez por cada texto distinto**, no por fila: "`Las Rambals Santa Tecla` aparece en 40 filas → ¿Las Ramblas Santa Tecla?". Nunca se asigna sin que el dueño lo acepte.
- No se crean sucursales desde el Excel: las sucursales viven en la configuración.

### Cantidades y costos

| Código | Nivel | Cuándo |
|---|---|---|
| `cantidad_invalida` | Error | No es un entero (`5.5`, `varios`, vacío) |
| `cantidad_no_positiva` | Error | Cero o negativa. Una carga inicial no resta |
| `cantidad_alta` | Aviso | Mayor que un umbral configurable (por defecto 1 000): suele ser un error de tecleo |
| `costo_invalido` | Error | No es un monto, o es negativo |
| `costo_cero` | Aviso | Costo 0: la base lo permite pero deforma el costo promedio y el margen |
| `costo_mayor_que_precio` | Aviso | Costo mayor que el precio: margen negativo |
| `costo_atipico` | Aviso | Muy lejos de las otras filas del mismo producto (por ejemplo, 10 veces la mediana) |
| `costo_mixto_por_unidad` | Info | Equipos del mismo SKU con costos distintos: normal; cada unidad guarda el suyo |
| `ya_hay_existencias` | Error | Por cantidad, el producto ya tiene existencias en esa sucursal. La carga no suma: "Ya hay 12 en Centro. La carga inicial no suma; registra una entrada normal" |

### De la fila completa

| Código | Nivel | Cuándo |
|---|---|---|
| `fila_vacia_parcial` | Info | Solo algunas celdas con datos y sin IMEI, SKU ni producto: se ignora y se cuenta |
| `contenido_sospechoso` | Aviso | Celda que empieza con `=`, `+`, `-` o `@` seguida de texto (posible fórmula pegada) o con más de 200 caracteres |

## Pantallas

Asistente de cuatro pasos con un indicador de progreso arriba ("Archivo · Columnas · Revisión · Confirmar"). Insignia "Demo" visible en la barra superior, como en el resto de la app. Textos, nombre y colores salen de la configuración del comercio; el color del texto sobre el color principal es el que define cada configuración.

### Paso 1 · Archivo

- Zona para soltar o elegir el archivo, y enlace "Descargar plantilla".
- Muestra el nombre, el tamaño y el avance de la lectura mientras se procesa.
- Si ya se cargó un archivo igual, se avisa aquí y no se deja seguir (ver "No cargar dos veces").
- **Celular (375 px):** una columna; el botón "Elegir archivo" ocupa todo el ancho y mide al menos 44 px. No se ofrece arrastrar.
- **Computadora (1280 px):** contenedor de ancho máximo en dos columnas: a la izquierda la zona de arrastre; a la derecha la guía "Qué debe tener el archivo" con el ejemplo de cada hoja.

### Paso 2 · Columnas y hojas

- Una fila por columna del archivo: nombre original, tres valores de ejemplo y un menú "Es: SKU / Producto / IMEI / … / Ignorar". Las emparejadas con seguridad llevan una marca; las dudosas, un aviso.
- Si hay varias hojas, un selector por hoja para indicar la categoría.
- No deja seguir hasta que estén emparejadas las columnas obligatorias.
- **Celular:** cada columna es una tarjeta con su menú, ejemplos debajo; botón "Continuar" fijo abajo.
- **Computadora:** tabla de varias columnas; los ejemplos van en línea; vista previa de las primeras 5 filas al lado.

### Paso 3 · Revisión (vista previa)

La pantalla central. Arriba, un resumen que **siempre suma el total del archivo**:

```
Archivo inventario-viejo.xlsx · 3 hojas · 214 filas leídas
  ✔ 188 listas para guardar
  ⚠ 9 con aviso (se guardan; conviene mirarlas)
  ✖ 14 con error (no se guardan)
  – 3 ignoradas (totales y filas en blanco)

  Entran 197 filas · No entran 14 filas
  Se crearán 12 productos nuevos
```

El bloque "Entran / No entran" va siempre primero y con el mismo peso visual para las dos cifras; no es un detalle escondido. "Entran" suma listas y avisos; "No entran" suma errores. Las ignoradas no son filas de datos y se cuentan aparte. Las cifras salen del servidor.

Debajo, en este orden:

1. **Textos por confirmar:** sucursales parecidas, condiciones no reconocidas, productos parecidos. Cada uno con sus filas afectadas y un botón de aceptar o corregir. Aceptar es la única forma de que esas filas pasen a "listas".
2. **Resumen por sucursal y producto:** equipos y unidades por sucursal, valor total al costo. Todo lo calcula el servidor; la pantalla no suma.
3. **Detalle de filas** con filtro: Todas / Errores / Avisos / Listas, y búsqueda por IMEI, SKU o nombre.

Cada fila muestra el número **de la fila del Excel** (para encontrarla), los datos clave y, si tiene problema, el mensaje con cómo corregirlo.

- **Celular:** el resumen son cuatro contadores en una rejilla de dos; el detalle es una lista de tarjetas (número de fila y estado arriba, producto, IMEI y sucursal abajo, mensaje en rojo o ámbar bajo la tarjeta). Filtros como botones de al menos 44 px que no obligan a desplazar horizontalmente; "Ver más" carga de a 20, como en pedidos. La barra inferior fija lleva el botón principal.
- **Computadora:** a la izquierda el resumen y los "textos por confirmar" fijos mientras se desplaza; a la derecha una tabla con columnas fila, producto, IMEI/cantidad, sucursal, costo, estado y mensaje, y el mensaje del error en una sola línea con el detalle al pasar el cursor o enfocar. Sin desplazamiento horizontal: las columnas menos importantes pasan al detalle de la fila.
- Un error nunca depende solo del color: lleva icono y texto ("Error", "Aviso").
- Botón **"Descargar errores"**: un Excel con solo las filas con error, con la columna extra "Problema" y en el mismo orden de columnas de la plantilla, para corregir y volver a subir (ver "Filas con error").
- Botón principal: **"Guardar 197 filas"** (listas + avisos). Debajo, siempre que haya errores y a la vista sin desplazarse: "14 filas con error no se guardarán. Descárgalas para corregirlas". Si hay filas con error, confirmar muestra antes una pregunta con las dos cifras ("Se guardarán 197 filas y 14 se quedarán fuera. ¿Guardar?"). Si no hay nada que guardar, el botón no existe y se explica por qué.

### Paso 4 · Resultado

- "Se guardaron 197 filas: 150 equipos y 47 productos por cantidad." con el enlace "Ver inventario" y los errores que quedan, con el botón de descargarlos.
- Si la carga falla a medias, no queda nada a medias (todo el lote es una transacción): "No se guardó nada. Tus filas siguen revisadas; reintenta".

### Estados de la pantalla

| Estado | Qué se ve |
|---|---|
| Sin archivo | Paso 1 con la zona y la plantilla |
| Leyendo | Esqueletos con la forma del paso y avance; el botón de cancelar |
| Archivo ilegible | "No pudimos leer este archivo. Revisa que sea un Excel (.xlsx) y que no tenga contraseña" y volver a elegir |
| Archivo demasiado grande | Dice el límite y cuántas filas tiene el archivo |
| Sin filas útiles | "No encontramos filas con datos", con la hoja y fila donde buscó |
| Guardando | Botón deshabilitado con indicador; no se puede salir sin aviso |
| Falla de red al confirmar | Se conserva la revisión; Reintentar; no se duplica (ver abajo) |

## Filas con error

- **No se guardan y no frenan el resto.** Decisión del dueño: se guardan las filas buenas y se entrega un Excel con las malas. No hay modo "todo o nada".
- **Antes de confirmar el dueño ve cuántas filas entran y cuántas no**, en el resumen del paso 3 y en el botón.
- Se conservan en la base junto con su problema, ligadas a la carga, para poder descargarlas aunque se cierre la pantalla.
- Se corrigen **en el Excel**, no en la pantalla: es la herramienta que el dueño ya usa. Se descarga el archivo de errores, se corrige y se sube como una carga nueva.
- Subir un archivo corregido no duplica nada porque lo que ya se guardó se reconoce (ver siguiente sección): un IMEI ya cargado desde **esta misma carga original** aparece como "ya cargado antes", no como error, y se omite.
- Si el dueño quiere corregir un valor ya guardado (un costo mal puesto), eso no se hace desde la carga: es un ajuste de inventario, fuera de esta pantalla.

## Cómo evitar cargar dos veces el mismo archivo

Varias barreras, de la más visible a la última defensa:

1. **Huella del archivo:** SHA-256 de los bytes. Si coincide con una carga aplicada: "Este archivo ya se cargó el 16/12/2026 a las 10:32 por [nombre]". No se deja confirmar.
2. **Huella del contenido:** el mismo inventario guardado de nuevo desde Excel cambia los bytes. Por eso se calcula también una huella de las **filas normalizadas y ordenadas**; si coincide con una carga aplicada, mismo aviso. Mover filas de lugar o cambiar mayúsculas no la cambia.
3. **Un solo confirmar por revisión:** al subir se crea una carga en estado `borrador`. Confirmar la pasa a `aplicada` con una actualización condicionada al estado actual; dos clics o dos pestañas: uno aplica y el otro recibe "Esta carga ya se aplicó".
4. **Todo el lote en una transacción** junto con el cambio de estado de la carga. O todo, o nada.
5. **Última defensa en la base:** el IMEI ya es único (`unidad.identificador`). La carga por cantidad no tiene una clave natural, por eso se apoya en las barreras 1 a 4 y en la regla de que `ya_hay_existencias` es error y nunca suma.
6. La confirmación **vuelve a validar todo** en el servidor, porque entre la revisión y el clic alguien pudo registrar un IMEI. Si algo cambió, se vuelve a mostrar la revisión; no se guarda a ciegas.
7. Cada movimiento de entrada de la carga lleva el identificador de la carga, para auditar y para saber qué se cargó desde Excel.

## Cambios de datos que hacen falta (para que los generes tú)

No se crea ninguna migración desde esta sesión. Al construirlo, hará falta que la migración haga lo siguiente:

- Crear la tabla `carga_inicial` con: id (uuid), nombre del archivo, huella del archivo, huella del contenido, estado (`borrador`, `aplicada`, `descartada`; con restricción de valores), usuario que la subió (referencia a `usuario`), resumen (jsonb con los contadores), fecha de creación y fecha de aplicación.
- Un índice único sobre las huellas **solo cuando el estado es `aplicada`** (índice parcial), para que varias cargas borrador del mismo archivo no choquen pero dos aplicadas sí.
- Crear la tabla `carga_inicial_fila` con: id, carga (referencia con borrado en cascada), número de fila y hoja del Excel, datos originales (jsonb), resultado (`lista`, `aviso`, `error`, `ignorada`), problemas (jsonb con código y mensaje), y ligar con la unidad o el movimiento creado cuando se aplica.
- Agregar a `movimiento_inventario` una columna opcional `carga_id` que referencia `carga_inicial`, con índice.
- Los estados de la carga viven en `src/config/estados.ts`, igual que los de pedidos, y se cambian solo con una función única (como `cambiar-estado.ts`). Esto afecta `docs/diagrama-de-estados.md`.

## Qué probar

Siguiendo `AGENTS.md`: cada arreglo empieza con una prueba que falla.

- **Unitarias del dominio:** cada código de validación con una fila mínima que lo provoca y otra que no.
- **Propiedades:**
  - Normalizar dos veces da lo mismo que una.
  - Convertir un costo a centavos y mostrarlo de nuevo devuelve el mismo texto, sin tocar números flotantes.
  - Listas + avisos + errores + ignoradas = filas leídas, siempre.
  - Reordenar o cambiar mayúsculas no cambia la huella del contenido.
  - Cargar el mismo archivo dos veces produce cero filas nuevas la segunda vez.
  - Un IMEI inválido nunca llega a la base, sea cual sea la forma del archivo.
- **Base real (Postgres local `_test`):** dos confirmaciones simultáneas de la misma carga aplican una; un fallo a mitad del lote no deja nada; un IMEI registrado entre la revisión y la confirmación se rechaza.
- **Archivos de prueba inventados:** uno limpio, uno con todos los desórdenes de la tabla de lectura, uno de 5 000 filas, uno corrupto, uno con extensión falsa.
- **Playwright a 375 px y 1280 px:** cada paso y cada estado, sin desplazamiento horizontal, botones de 44 px a 375 px, y capturas en `evidencia/`. El texto de los errores se verifica también en la configuración ficticia.
- **Tiempos:** medir la lectura y la confirmación de 5 000 filas y sumarlas a la medición de tiempos. No se actualiza `tiempos/linea-base.json` sin aprobación.

## Ejemplo con datos inventados

Hoja "Equipos" tal como la entregaría la tienda, y lo que dice la revisión:

| Fila | SKU | Producto | IMEI | Condición | Grado | Sucursal | Costo | Resultado |
|---|---|---|---|---|---|---|---|---|
| 2 | TEL-A15-128-NEG | Teléfono A15 128 GB Negro | 350000000000113 | nuevo | | Centro | $410.00 | Lista |
| 3 | TEL-A15-128-NEG | Teléfono A15 128 GB Negro | 350000000000295 | nuevo | | Centro | $410.00 | Lista |
| 4 | TEL-A15-128-NEG | Teléfono A15 128 GB Negro | 350000000000295 | nuevo | | Norte | $410.00 | Error: IMEI repetido en las filas 3 y 4 |
| 5 | TEL-A15-128-NEG | Teléfono A15 128 GB Negro | 350000000000114 | nuevo | | Centro | $410.00 | Error: dígito de control inválido |
| 6 | TEL-A15-256-AZU | Teléfono A15 256 GB Azul | 350000000000378 | Like New | | Nrte | $4,900 | Error: costo "4,900" ambiguo. Además, "Like New" se lee como usado con grado Like New (info) y "Nrte" queda por confirmar como «Norte» (aviso) |
| 7 | TEL-A15-256-AZU | Telefono A15 256GB azul | 350000000000451 | usado | | Norte | $480.00 | Error: usado sin grado |
| 8 | TEL-A15-256-AZU | Teléfono A15 256 GB Azul | 3.5E+14 | nuevo | | Norte | $480.00 | Error: IMEI con formato de número |

Hoja "Accesorios":

| Fila | SKU | Producto | Sucursal | Cantidad | Costo | Resultado |
|---|---|---|---|---|---|---|
| 2 | ACC-CARG-20W | Cargador de 20 W | Centro | 25 | $4.50 | Lista |
| 3 | ACC-CARG-20W | Cargador de 20 W | Norte | 12.5 | $4.50 | Error: la cantidad debe ser un entero |
| 4 | ACC-FUNDA-A15 | Funda Teléfono A15 | Centro | 40 | $0.00 | Aviso: costo en cero |
| 5 | TOTAL | | | 77 | | Ignorada: fila de total |

Con las sucursales Las Ramblas Santa Tecla y Las Ramblas Santa Ana en la configuración (en vez de Centro y Norte):

| Texto en la columna Sucursal | Resultado |
|---|---|
| `Las Ramblas Santa Tecla` | Lista |
| `ramblas - santa tecla` | Variante aceptada (info) |
| `Las Ramblas` | Error: "Escribe cuál: Las Ramblas Santa Tecla o Las Ramblas Santa Ana" |
| `Las Rambals Santa Ana` | Aviso: por confirmar como «Las Ramblas Santa Ana» |

(Los IMEI de este ejemplo son inventados; los de las filas 2, 3, 6 y 7 pasan la prueba de control.)

## Dependencias

Lo que se necesitaría para construirlo. **Nada de esto está instalado ni se instala desde esta sesión.**

| Qué | Para qué | Notas |
|---|---|---|
| Librería para leer `.xlsx` | Leer el archivo subido | A elegir por seguridad y mantenimiento: revisar el historial de vulnerabilidades y la licencia antes de instalar. Debe poder leer sin ejecutar macros ni cargar enlaces externos, y dar valores de texto crudos (para no perder el IMEI). La app ya usa `zod` 4 para validar |
| Librería para escribir `.xlsx` | Plantilla y archivo de errores | Puede ser la misma. Debe permitir menús desplegables y formato de texto en columnas |
| Función de entrada por lote en `src/datos/inventario/` | Aplicar miles de filas en una transacción respetando el costo promedio | Hoy las entradas van de una en una. Sigue siendo la única vía para tocar existencias |
| Migración | Tablas y columna de la sección anterior | La generas tú con `npm run db:generar` |
| Estados de la carga en `src/config/estados.ts` | `borrador` → `aplicada` / `descartada` | Con diagrama y prueba de transiciones, como pedidos |
| Subida de archivos en una acción del servidor | Recibir el `.xlsx` | Verificar en la documentación de Next.js instalada (`node_modules/next/dist/docs/`) cómo se reciben archivos y qué límite de tamaño trae; esta versión tiene cambios respecto a lo habitual |
| Archivos de prueba inventados | Pruebas y demo | Se generan por código, no se descargan |
| Un permiso nuevo en `src/dominio/permisos.ts` | Quién puede cargar | Solo `dueno`. Hoy solo hay reglas de pedidos y de sucursal |
| Variantes de nombre en cada sucursal de la configuración | Aceptar "Ramblas Santa Tecla" y similares | Hoy `sucursales` en `src/config/esquema-comercio.ts` solo tiene código y nombre; se agrega una lista de variantes, con prueba de que ninguna variante apunte a dos sucursales |
| Campo de grado en la categoría de equipos y regla "obligatorio solo si es usado" | Guardar "Like New" como grado de un usado | Hoy un campo es obligatorio siempre o nunca; hay que poder condicionarlo a la condición. Los sinónimos de condición a grado también van en la configuración |
| Pantallas y componentes | El asistente | Dependen del paso 4 de pantallas y de la marca por configuración, que aún no existen |

## Decisiones tomadas

| # | Decisión | Dónde se refleja |
|---|---|---|
| 1 | Se guardan las filas buenas y se entrega un Excel con las malas. La vista previa dice cuántas entran y cuántas no antes de confirmar | Paso 3 y "Filas con error" |
| 2 | Accesorios con existencias en esa sucursal: error, no se suman | `ya_hay_existencias` |
| 3 | Solo carga el dueño | "Dónde vive en la app" |
| 4 | La carga crea productos nuevos, con precio obligatorio | `producto_nuevo_sin_precio` |
| 5 | "Like New" es `usado` con un campo de grado | Plantilla, `grado_faltante` y normalización |
| 6 | Límite de 5 000 filas por carga | Supuesto sin confirmar (abajo) |
| 7 | Sucursales sin confirmar: "Las Ramblas Santa Tecla" y "Las Ramblas Santa Ana", con variantes aceptadas; "Las Ramblas" a secas es error | Sección Sucursales |

## Supuestos sin confirmar

Igual que en `docs/supuestos.md`: cuando haya respuesta, se cambia el valor en la configuración, no en el código.

- **Límite de 5 000 filas por carga.** Todavía no hay un archivo real. Si el inventario real es mayor, se cambia el límite y se miden los tiempos. Cuando exista un archivo real, usar una copia con IMEI y costos cambiados para ajustar las reglas de lectura.
- **Sucursales.** Los nombres, las variantes aceptadas y cuántas son siguen sin confirmar (`docs/supuestos.md`, supuesto 2). Los ejemplos de este documento usan "Centro" y "Norte", que son las dos de la configuración de ejemplo.
- **Grados de un equipo usado.** "Like New", "Bueno" y "Aceptable" son inventados; la lista vive en la configuración.

## Dudas que quedan por decidir

Cada una con mi recomendación.

1. **Equipos vendidos o dados de baja que estén en el Excel.** Recomiendo que la carga solo admita equipos disponibles; los demás se ignoran con aviso.
2. **Costos que no se conocen.** Si la tienda no tiene el costo de cada equipo, ¿se acepta 0 con aviso (`costo_cero`)? Recomiendo que sí para no frenar la carga, aunque el costo promedio y el margen serán engañosos hasta que se corrijan.
3. **Formato de montos del archivo.** ¿La tienda escribe `1,250.50` o `1.250,50`? Recomiendo aceptar solo el formato de la configuración de localidad (`es-SV`) y señalar los ambiguos.
4. **¿Se conserva el archivo original subido?** Recomiendo guardar solo las filas y las huellas, no el archivo, para no almacenar datos de más. A cambio, no se puede volver a descargar el original.
5. **¿Se puede deshacer una carga aplicada?** Recomiendo que no desde esta pantalla (los movimientos son un historial); los errores se corrigen con ajustes. Si hace falta, se diseña como una baja de la carga completa, solo para el dueño y solo mientras no haya ventas de esas unidades.
6. **Los grados de un usado ¿son obligatorios en todo equipo usado?** Recomiendo que sí (error `grado_faltante`). Hoy la configuración no permite un campo obligatorio solo para usados; hay que agregarlo (ver Dependencias).
