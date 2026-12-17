# Diseño de la tienda para clientes (etapa 5)

Catálogo público del demo: inicio, categoría, producto, carrito, compra sin cuenta con pago simulado y seguimiento del pedido. Celular primero (375 px). Nada de esto está construido.

## Alcance y reglas

- **Demo privado.** Insignia "Demo" visible en la barra superior de todas las pantallas y franja fija en el pago. Sin pagos reales, sin campos de tarjeta, sin publicar sin aprobación del dueño (`docs/reto-comercio-agente.md`, excepción de marca).
- **Marca desde la configuración.** Nombre, logo, colores, tipografía y tono salen de la configuración del comercio; ninguna pantalla los escribe. Se prueba con la segunda configuración ficticia para demostrar que sirve a otros negocios.
- **Supuestos sin confirmar** (`docs/supuestos.md`): verde `#5CBA90`, azul `#1C68FC`, cinco sucursales, hasta 24 cuotas, recogida y entrega local, sin pedidos desde EE. UU., precio con IVA y envío incluidos. Cada uno vive en la configuración.
- **Cálculos en el servidor.** Precios, cuotas, totales y plazos llegan ya calculados; la pantalla no suma. Una sola función de cuota y una de precio, con pruebas de que todas las pantallas coinciden.
- **Solo se vende lo que hay.** Disponibilidad por sucursal desde el inventario; sin existencias no hay botón de compra.
- **Estados.** Los del pedido son los de `src/config/estados.ts`: reservado, pagado, preparado, entregado, cancelado. Los de la entrega: pendiente, asignada, en camino, entregada, fallida, cancelada. El cliente ve etiquetas en palabras, definidas en la configuración.
- **Datos mínimos.** Nombre, teléfono, y dirección solo si elige entrega. Sin correo obligatorio, sin documento de identidad, sin cuenta.

## Estilo

Premium y minimalista, con diseño propio.

| Tema | Decisión |
|---|---|
| Espacio | Márgenes de 24 px, 48 a 64 px entre secciones; una sola idea por sección |
| Fotos | Grandes, a sangre en el ancho, producto centrado sobre fondo claro; sin emojis como sustituto |
| Color | Fondo blanco y gris muy claro; el color de marca solo en el botón principal, la insignia de estado y un filete; el acento azul solo en enlaces |
| Botones | Píldora, 52 px de alto, uno principal por pantalla |
| Contraste | Texto oscuro `#1C1C1E` sobre el verde, nunca blanco (blanco sobre `#5CBA90` da cerca de 2.4 a 1). La prueba de 4.5 a 1 aplica a todas las configuraciones |
| Tipografía | Sans geométrica del tema del comercio (parece Montserrat, sin confirmar). Títulos grandes y livianos, precios en peso medio. Se carga con licencia abierta, no la de Apple |
| Movimiento | 250 a 350 ms; la hoja del carrito sube desde abajo; respeta "reducir movimiento" |
| Tono | De "tú", cercano y directo: "Escríbenos", "Me interesa". Frases cortas |
| Accesibilidad | Objetivos táctiles de 44 px, foco visible, texto alternativo en cada foto, precios legibles con lector de pantalla |
| Celular y computadora | 375 px primero y también 1280 px, con composición propia en cada ancho: contenedor de ancho máximo, rejillas de más columnas, navegación superior en lugar de la barra inferior. No es la vista de celular estirada. Sin scroll horizontal en ninguno; los 44 px se exigen a 375 px. Capturas a ambos anchos en `evidencia/` |
| Velocidad | Fotos en formato moderno, en el tamaño que se muestra, con carga diferida; el primer pantallazo sin saltos de diseño |

Qué se evita a propósito: copiar composiciones, textos, fotografías o tipografías de Apple o de otras tiendas. Los nombres de productos son los del inventario del demo.

## Base de interfaz: shadcn/ui, Tailwind y Lucide

Revisado el 16/12/2026 en la documentación de cada proyecto. Regla: pocas librerías, una sola base visual, para que la tienda no se vea disparejada. No se instala nada hasta que lo apruebes.

### Qué se usa y qué no

| Pieza | Decisión | Por qué |
|---|---|---|
| Tailwind CSS 4 | Ya instalado (`tailwindcss` y `@tailwindcss/postcss` ^4.3.5) | shadcn/ui actual usa variables CSS con `@theme inline`, compatible con Tailwind 4 |
| shadcn/ui sobre Base UI | Base de componentes, con Base UI (`@base-ui/react`) como primitivas y no `radix-ui` | La CLI copia el código de cada componente al repo, así que queda nuestro y se adapta a la marca. Base UI no trae estilos: el aspecto sale de Tailwind y de las variables de marca |
| Lucide | Íconos, vienen con shadcn | Un solo conjunto de trazo uniforme; cada ícono se importa por nombre y solo entra lo usado. Licencia ISC (verificada en su sitio). Por defecto lleva `aria-hidden`; el botón de solo ícono lleva el `aria-label` en el botón |
| Animación | Solo CSS, con las clases de `tw-animate-css` que trae shadcn. Sin Motion | Ver "Animación" abajo |
| Transitions.dev | Fuera por ahora | Su sitio no declara licencia ni términos de uso comercial, y mezcla transiciones gratis con otras "Pro only". Solo entra si, tras revisar licencia, uso comercial y el código que se copiaría, apruebas una transición concreta |
| EvilCharts | Fuera de la tienda; se mira en el panel (quiebres e inventario) | Es para gráficas, no hay gráficas en la tienda. Se apoya en Recharts y Apache ECharts; su sitio no declara licencia ni instalación. Misma revisión antes de aprobar |
| Efecto de vidrio, BoardUI y otras de pago o "solo uso personal" | Fuera | Vidrio pesa en celulares sencillos; otro sistema de diseño rompe la coherencia; las licencias no convienen a algo que se vende |

### Animación discreta

- Todo con CSS, sin Motion: aparición de la hoja del carrito y de los filtros, avisos, esqueletos, barra de progreso, cambio de paso en la compra y línea de pasos del seguimiento. Es lo más ligero y respeta `prefers-reduced-motion` con una sola regla global.
- El cambio de paso en la compra es un cambio de pantalla con aparición suave (opacidad y desplazamiento corto); no hay animación de salida. La línea de pasos anima el relleno con una transición de ancho.
- Nada de animación que retrase la compra: duraciones de 150 a 350 ms, ninguna decorativa en bucle.

### Componentes de shadcn/ui por pantalla

Los nombres son los de la biblioteca de shadcn/ui. Se agregan de a uno, solo los de esta lista.

| Pantalla | Componentes shadcn | Piezas propias (se arman con ellos) |
|---|---|---|
| Todas | `Button`, `Badge` (insignia "Demo" y estados), `Skeleton`, `Sonner` o `Alert` para avisos | `BarraSuperior`, `BarraInferior`, `Logo` |
| Inicio | `Carousel` (categorías y destacados), `Card`, `AspectRatio`, `Separator`, `Input` en un buscador | `PortadaTienda`, `CirculoCategoria`, `TarjetaProducto` |
| Categoría | `Sheet` (filtros desde abajo), `ToggleGroup` (Nuevo y Like New), `Select` (orden), `Checkbox`, `Slider` (precio), `Badge`, `Card`, `Skeleton` | `RejillaProductos`, `EtiquetaDisponibilidad` |
| Producto | `Carousel` (galería), `ToggleGroup` (capacidad y color), `Dialog` o `Drawer` (calculadora de cuotas), `Tabs` o `Accordion` (datos del equipo), `Badge`, `Separator` | `DatosLikeNew`, `ListaSucursales`, `BotonWhatsapp`, barra fija de compra |
| Carrito | `Sheet` o página completa, `RadioGroup` (recoger o entrega), `Button`, `Separator`, `Alert` (línea sin stock) | `LineaDeCarrito`, `ResumenDeTotal` |
| Compra | `Input`, `Label`, `RadioGroup`, `Alert` (aviso del demo), `Progress`; formularios con `Form` y Zod (el proyecto ya usa Zod) | `PasosDeCompra`, `FranjaDemo` |
| Pago simulado | `Card`, `Alert`, `Button`, `AlertDialog` (cancelar) | `ResumenDePago` |
| Confirmación | `Card`, `Button`, `Sonner` (enlace copiado) | `SelloListo` |
| Seguimiento | `Card`, `Badge`, `Separator`, `Accordion` (historial), `Skeleton`, `Alert` | `LineaDePasos`, `TarjetaDeEntrega` |

Los componentes de formulario, selección y superposición de shadcn se apoyan en Base UI, que resuelve foco, teclado y lectores de pantalla; eso evita construir esas partes a mano. Cuando una pieza de la lista cambie de nombre o de comportamiento entre la versión de Base UI y la de Radix, manda la documentación de shadcn para Base UI vigente al instalar.

### Cómo se adapta a la marca desde la configuración

shadcn/ui pinta todo con variables CSS semánticas (`--primary`, `--primary-foreground`, `--background`, `--card`, `--muted`, `--border`, `--ring`, `--radius`, y las demás), expuestas a Tailwind con `@theme inline`. Ningún componente tiene un color escrito: leen esas variables. La tienda se adapta así:

1. **Configuración.** El esquema del comercio (`src/config/esquema-comercio.ts`, hoy sin campo de marca) gana un bloque `marca`: nombre, logo, color principal, color de acento, `textoSobrePrimario`, color de fondo y de texto, radio de esquinas, tipografía (de una lista corta de fuentes cargadas) y textos de tono. Cada comercio define su bloque; la configuración ficticia define otro distinto.
2. **Traducción a variables.** Una función pura en `src/dominio/` convierte `marca` en el mapa de variables de shadcn: color principal a `--primary`, `textoSobrePrimario` a `--primary-foreground`, acento a `--accent`, radio a `--radius`, y así. También deriva los tonos de borde, silencio y anillo de foco a partir del fondo.
3. **Aplicación.** La capa de pantallas escribe ese mapa como `style` en el contenedor raíz de la tienda. Los valores por defecto de shadcn quedan en `globals.css` solo como respaldo. Cambiar de comercio no recompila nada.
4. **Contraste.** Una prueba recorre todas las configuraciones y exige 4.5 a 1 en cada par (primario con su texto, fondo con su texto, acento con su fondo). Con el verde `#5CBA90` el texto va oscuro, como ya está decidido; la ficticia puede necesitar otro. Si una configuración no pasa, no carga.
5. **Logo.** Un solo componente `Logo` muestra la imagen de la configuración o, si no hay, el nombre en texto. El logo lo entrega el dueño.
6. **Textos y tono.** Los textos con tono (mensajes de portada, avisos, etiquetas de estado) salen de un mapa en la configuración; los demás son neutros. Así otro comercio cambia el tono sin tocar pantallas.
7. **Tipografía.** `next/font` carga fuentes en tiempo de compilación, no por comercio. Se cargan dos o tres opciones y la configuración elige por clave. La fuente exacta de Waps se confirma; mientras tanto, una sans geométrica de licencia abierta.
8. **Estados de pedido.** Las insignias toman etiqueta y variante (`default`, `secondary`, `outline`) de un mapa en `src/config/`, no de colores en la pantalla.

### Dónde va el código

- Los componentes copiados de shadcn van en `src/app/_componentes/ui/`, para respetar las capas del lint: son parte de `src/app`, no de `dominio`, `datos` ni `servidor`. La carpeta `_` evita que Next la trate como ruta.
- La CLI apunta ahí desde `components.json`, con el alias `@/*` que ya existe en `tsconfig.json`.
- Sin comentarios: el código de shadcn se limpia al copiarlo y la carpeta no queda exenta del lint. Cada componente nuevo pasa por la misma limpieza antes de unirse.
- `shadcn init` toca `src/app/globals.css`, que hoy tiene estilos del panel (`body` con fondo y fuente). Hay que separar la tienda del panel: variables de shadcn solo bajo el contenedor de la tienda, o aplicarlas a todo y migrar el panel después.
- Las pantallas solo llaman a acciones de `src/servidor/acciones`; los componentes de interfaz no tocan datos.

### Dependencias propuestas (para tu aprobación; no se instaló nada)

Las versiones se fijan al instalar. Nombres de paquetes según la documentación; el conjunto exacto lo confirma la CLI al ejecutar `init`, así que se revisa antes de aceptar.

| Paquete | Para qué | Estado |
|---|---|---|
| `shadcn` (CLI, solo para generar) | Copiar componentes al repo | Instalado como dependencia de desarrollo (4.24.1, MIT) |
| `@base-ui/react` | Primitivas de accesibilidad bajo los componentes (en lugar de `radix-ui`) | Instalado (1.9.0, MIT) |
| `class-variance-authority` | Variantes de componentes | Instalado (0.7.1). Licencia Apache-2.0: se conserva el aviso que trae el paquete en `node_modules/class-variance-authority/LICENSE` |
| `cn` | Unión de clases (trae `clsx` por dentro; MIT) | Instalado (0.5.2) |
| `tw-animate-css` | Clases de animación en CSS | Instalado (1.5.0, MIT) |
| `lucide-react` | Íconos | Instalado (1.93.0, ISC) |
| `sonner` | Avisos | Solo si se usa `Sonner`; revisar licencia |
| `embla-carousel-react` | Lo usa `Carousel` | Solo si se usa; revisar licencia |
| `react-hook-form` y `@hookform/resolvers` | Lo usa `Form` | Solo si se usa; alternativa: formularios simples con Zod |

Antes de aprobar cada una, la sesión revisa la licencia (que permita uso comercial) y el código que se copiaría, y espera tu respuesta. Nada con licencia no declarada, de pago o "solo uso personal".

### Base instalada (16/12/2026)

- `shadcn init --base base` creó `components.json` y las variables en `src/app/globals.css`. Los alias apuntan a `src/app/_componentes/` y la utilidad `cn` sale del paquete `cn`, sin archivo propio. Primer componente: `Button`, con alturas de 44 px o más para celular.
- `init` agregó Geist con `next/font/google`, que descarga la fuente al compilar. Se quitó: el build debe funcionar sin red. Mientras no se confirme la tipografía de la marca, se usa la fuente del sistema.
- Las variables de shadcn valen para toda la app, panel incluido (`--background` es el gris claro que ya usaba el panel). La marca por comercio sobrescribe esas variables en el contenedor, como se describe arriba.
- `globals.css` importa `shadcn/tailwind.css`, así que `shadcn` debe estar instalado al compilar (el servidor de compilación instala dependencias de desarrollo).
- Licencia: `class-variance-authority` es Apache-2.0. Su aviso viaja con el paquete (`node_modules/class-variance-authority/LICENSE`); no se copia código suyo al repo.
- Instalar `shadcn` falló un rato porque el registro de npm devolvía 404 para `electron-to-chromium@1.5.510`; se resolvió sin cambios al reintentar. No se usó `overrides`.

### Cosas que no pude confirmar

- La documentación de shadcn consultada no lista las dependencias que instala `init` ni el campo `iconLibrary`; los nombres de arriba salen de lo habitual y se validan al ejecutar.
- No hay guía oficial de shadcn para cambiar el tema por comercio en tiempo de ejecución; el diseño de arriba (variables en un contenedor) es nuestro, no una receta de ellos.
- Transitions.dev y EvilCharts: sin licencia ni instalación visibles en su sitio.
- Base UI: el paquete es `@base-ui/react` y no trae estilos, pero su guía de inicio no dice licencia ni versión mínima de React. La documentación de shadcn consultada confirma que hay componentes para Base UI, pero no dice cómo elegirlo en `init` (bandera o campo de `components.json`); se confirma al ejecutar.

## Mapa de pantallas

```
Inicio ─ Categoría ─ Producto ─ Carrito ─ Compra ─ Pago simulado ─ Confirmación
  │                                                                    │
  └───────────────────── Seguimiento ◄────── enlace y código ──────────┘
```

Barra inferior fija: Inicio · Categorías · Carrito (con cantidad) · Mi pedido. Cuatro pestañas. Botón flotante de WhatsApp en inicio y producto, con el número que da la configuración; si no hay número, el botón no se muestra.

---

## 1. Inicio (`/`)

**Un mensaje:** qué vendemos y por qué conviene comprar aquí.

**Qué muestra, en orden:**
1. Barra superior: logo, insignia "Demo", buscador.
2. Portada: una foto grande, un título corto, un botón.
3. Categorías en círculos con foto del producto (como el sitio actual), en fila deslizable.
4. "Entrega hoy" (hay en alguna sucursal): cuatro productos destacados con foto grande.
5. Una franja de confianza: sucursales, garantía y formas de pago, tres líneas.
6. Pie: sucursales con horario, WhatsApp y aviso "Esto es un demo".

```
┌─────────────────────────────┐
│ waps            [Demo]  🔍  │
├─────────────────────────────┤
│ ┌─────────────────────────┐ │
│ │                         │ │
│ │     FOTO PORTADA        │ │
│ │                         │ │
│ └─────────────────────────┘ │
│ Tu próximo celular,         │
│ sin vueltas.                │
│ [  Ver celulares  ]         │
├─────────────────────────────┤
│ (○)  (○)  (○)  (○)  (○) →   │
│ Cel. Acc. Cons. LikeNew     │
├─────────────────────────────┤
│ Disponible hoy              │
│ ┌──────────┐ ┌──────────┐   │
│ │  foto    │ │  foto    │   │
│ │ iPhone15 │ │ Galaxy.. │   │
│ │ $729     │ │ $499     │   │
│ └──────────┘ └──────────┘   │
├─────────────────────────────┤
│ 5 sucursales · Garantía ·   │
│ Paga en efectivo o cuotas   │
├─────────────────────────────┤
│ Esto es un demo. No se      │
│ cobra nada.                 │
├─────────────────────────────┤
│ Inicio Categ. Carrito Pedido│
└─────────────────────────────┘
```

**Estados:** cargando con esqueletos de portada y tarjetas; sin productos "Pronto tendremos productos aquí"; falla "No pudimos cargar la tienda" y Reintentar.

---

## 2. Categoría (`/categoria/[codigo]`)

**Un mensaje:** encuentra el equipo correcto sin leer de más.

**Qué muestra:** título grande de la categoría, conteo, filtros en una hoja, rejilla de dos columnas con foto, nombre, precio y una etiqueta de disponibilidad. Una categoría solo muestra productos de ella (sin Galaxy en iPhone ni reloj entre celulares: el filtro lo hace el servidor por categoría, con prueba).

**Filtros (hoja desde abajo, "Filtrar"):** sucursal, precio, estado (Nuevo / Like New), y los campos de la categoría que la configuración marque como filtrables (capacidad, color). "Solo disponible hoy" filtra de verdad: no deja pasar productos sin existencias en la sucursal elegida, y hay una prueba para eso.

```
┌─────────────────────────────┐
│ ‹            waps     [Demo]│
│ Celulares                   │
│ 14 equipos                  │
│ [Filtrar ▾] [Orden ▾]       │
│ [Nuevo][Like New] ← chips   │
├─────────────────────────────┤
│ ┌──────────┐ ┌──────────┐   │
│ │  foto    │ │  foto    │   │
│ │          │ │          │   │
│ │ iPhone15 │ │ iPhone14 │   │
│ │ 128 GB   │ │ 128 GB   │   │
│ │ $729     │ │ $549     │   │
│ │ Hoy      │ │ Like New │   │
│ └──────────┘ └──────────┘   │
│ ┌──────────┐ ┌──────────┐   │
│ │   ...    │ │   ...    │   │
│ └──────────┘ └──────────┘   │
│       [ Ver más ]           │
├─────────────────────────────┤
│ Inicio Categ. Carrito Pedido│
└─────────────────────────────┘
```

**Etiquetas de disponibilidad:** "Hoy en tu sucursal", "En otra sucursal" o "Agotado" (sin botón de compra).

**Estados:** vacía con filtros "Nada coincide" y Quitar filtros; cargando con esqueletos; falla con Reintentar; "Ver más" de 12 en 12, sin perder el lugar.

---

## 3. Producto (`/producto/[id]`)

**Un mensaje:** este es el equipo, este es el precio final y así lo recibes.

**Qué muestra:**
1. Galería de fotos grandes, deslizable, con indicador.
2. Nombre, una línea de descripción, precio final y "IVA y envío incluidos" (supuesto, desde la configuración).
3. Selector de variante: capacidad y color; cada opción muestra su disponibilidad.
4. Equipos Like New: batería, estado y garantía como tres datos grandes.
5. Cuotas: una línea "Desde $30.38 al mes en 24 cuotas" y un enlace que abre la calculadora (12 o 24, sin intereses en el demo).
6. Dos precios, solo si la configuración los define: oferta en efectivo o transferencia y precio normal con tarjeta.
7. Disponibilidad por sucursal en lista corta.
8. Cómo lo recibes: recoger en sucursal o entrega local, con plazo de ejemplo.
9. Botón fijo en la parte baja: "Agregar al carrito". Segundo botón, secundario: "Preguntar por WhatsApp".

```
┌─────────────────────────────┐
│ ‹            waps     [Demo]│
│ ┌─────────────────────────┐ │
│ │                         │ │
│ │       FOTO GRANDE       │ │
│ │                         │ │
│ └─────────────────────────┘ │
│            ● ○ ○ ○          │
│ iPhone 15                   │
│ Pantalla brillante, cámara  │
│ lista para todo.            │
│ $729                        │
│ IVA y envío incluidos       │
├─────────────────────────────┤
│ Capacidad                   │
│ [128 GB] [256 GB]           │
│ Color                       │
│ (●) (●) (●)                 │
├─────────────────────────────┤
│ Batería   Estado   Garantía │
│  92 %     Like New  5 meses │
├─────────────────────────────┤
│ Desde $30.38 al mes         │
│ en 24 cuotas · Ver cuotas   │
├─────────────────────────────┤
│ Dónde lo recoges            │
│ Las Cascadas        Hoy     │
│ San Miguel          Hoy     │
│ Santa Ana           Agotado │
├─────────────────────────────┤
│ [ Agregar al carrito ]      │
│ [ Preguntar por WhatsApp ]  │
└─────────────────────────────┘
```

**Equipos con IMEI:** el cliente no elige IMEI; el servidor asigna una unidad al reservar. En Like New se muestra el estado de batería de esa unidad en la ficha y se reserva la misma unidad que ve.

**Estados:** agotado "Agotado en todas las sucursales" y Avísame (guarda teléfono; queda como idea, no se construye ahora); cargando con esqueleto de la galería; no existe "No encontramos este producto" con enlace a la categoría; falla con Reintentar. Si una variante se agota mientras el cliente mira, el botón cambia a "Agotado" al recargar.

---

## 4. Carrito (`/carrito`)

**Un mensaje:** revisa y sigue.

**Qué muestra:** líneas con foto pequeña, nombre, variante, cantidad (solo accesorios; los equipos con IMEI son de uno) y precio; subtotal; modalidad de entrega; total; botón "Continuar". El carrito vive en el navegador y se valida contra el servidor en cada pantalla; el stock no se reserva hasta el pago, salvo la reserva corta del paso siguiente.

```
┌─────────────────────────────┐
│ ‹ Carrito             [Demo]│
├─────────────────────────────┤
│ [f] iPhone 15 · 128 GB      │
│     Negro            $729   │
│     Quitar                  │
├─────────────────────────────┤
│ [f] Funda iPhone 15         │
│     − 2 +             $30   │
│     Quitar                  │
├─────────────────────────────┤
│ Cómo lo recibes             │
│ (●) Recoger en sucursal     │
│ ( ) Entrega local           │
├─────────────────────────────┤
│ Total               $759.00 │
│ IVA y envío incluidos       │
├─────────────────────────────┤
│ [    Continuar    ]         │
├─────────────────────────────┤
│ Inicio Categ. Carrito Pedido│
└─────────────────────────────┘
```

**Estados:** vacío "Tu carrito está vacío" y Ver celulares; línea sin existencias queda marcada "Ya no hay" y el botón Continuar se desactiva hasta quitarla; precio cambiado "El precio cambió" con el nuevo valor; falla de validación con Reintentar.

---

## 5. Compra sin cuenta y pago simulado (`/compra`)

**Un mensaje:** tres datos y listo. Compra en tres pasos cortos, un paso por pantalla, con barra de progreso.

**Paso 1, Tus datos:** nombre y teléfono. Si eligió entrega local: dirección y una referencia. Nada más.

**Paso 2, Dónde y cuándo:** si es recogida, elige sucursal entre las que tienen todo en existencia, con horario; si es entrega local, ve la zona cubierta y el plazo de ejemplo. Solo se ofrecen sucursales que tienen todas las líneas: un pedido no mezcla sucursales.

**Paso 3, Pago (simulado):** resumen con el total, franja fija "Demo: no se cobra nada" y el botón "Pagar (simulado)". No hay campos de tarjeta ni de cuenta. En un producto real, este botón llevaría a la página del proveedor de pagos y la app nunca recibiría datos de tarjeta; aquí abre una pantalla de pago simulada con un solo botón "Confirmar pago de prueba" y otro "Cancelar".

```
┌─────────────────────────────┐
│ ‹ Compra   1 ● 2 ○ 3 ○ [Demo]│
│ Tus datos                   │
│ Nombre                      │
│ [ Ana López            ]    │
│ Teléfono                    │
│ [ 7000-0000            ]    │
│                             │
│ [    Continuar    ]         │
└─────────────────────────────┘

┌─────────────────────────────┐
│ ‹ Pago                [Demo]│
│ ┌─────────────────────────┐ │
│ │ Demo: no se cobra nada. │ │
│ └─────────────────────────┘ │
│ Recoges en Las Cascadas     │
│ iPhone 15 · Funda x2        │
│ Total               $759.00 │
│                             │
│ [ Pagar (simulado) ]        │
│ Cancelar                    │
└─────────────────────────────┘
```

**Qué ocurre por detrás:**
1. Al entrar al paso 3, el servidor reserva las unidades y crea el pedido en `reservado`, con plazo de 48 h.
2. "Confirmar pago de prueba" lo pasa a `pagado`, igual que hoy lo hace "Marcar pagado". No se pide referencia ni dato de tarjeta.
3. Si el cliente cancela o abandona, la reserva vence sola a las 48 h y las unidades vuelven al inventario.
4. Dos clientes no reservan la misma unidad: la reserva usa las funciones de `src/datos/inventario/`, con la prueba de concurrencia que ya existe.

La tienda solo llama a acciones de `src/servidor`. Hay que agregar acciones públicas, sin sesión, y limitarlas por tasa:

| Acción nueva | Para qué |
|---|---|
| Listar catálogo y categorías | Inicio y categoría, con foto, precio y disponibilidad |
| Ver producto público | Ficha con variantes, cuotas y sucursales |
| Validar carrito | Precios, existencias y totales del servidor |
| Crear pedido de cliente | Reserva sin sesión; devuelve código y token de seguimiento |
| Confirmar pago simulado | Pasa a `pagado`; solo en el demo, protegido por el aviso de entorno |
| Ver seguimiento | Estado, pasos e historial, por código y token |

**Estados:** teléfono inválido "Revisa tu teléfono"; sin existencias al reservar "Alguien se llevó el último. Elige otro" y vuelve al carrito, con las líneas marcadas; pedido ya vencido "Venció tu reserva" y botón Volver a empezar; falla "No pudimos crear tu pedido" y Reintentar sin duplicar (el envío lleva una clave que evita crear dos pedidos con el mismo toque).

---

## 6. Confirmación (`/pedido/[codigo]?nuevo`)

**Un mensaje:** listo, ya es tuyo.

**Qué muestra:** palomita grande, "Tu pedido está pagado (de prueba)", código del pedido, dónde y cuándo recoge, botón "Seguir mi pedido", botón "Guardar enlace" (copiar) y enlace de WhatsApp con el código. Aviso "Demo: no se cobró nada".

```
┌─────────────────────────────┐
│                       [Demo]│
│            ✓                │
│ ¡Listo, Ana!                │
│ Pedido PED-0043             │
│ Recoges en Las Cascadas     │
│ Te avisamos cuando esté     │
│ preparado.                  │
│ [ Seguir mi pedido ]        │
│ Copiar enlace               │
│ Demo: no se cobró nada.     │
└─────────────────────────────┘
```

---

## 7. Seguimiento (`/pedido/[codigo]`)

**Un mensaje:** en qué paso va tu pedido.

**Acceso sin cuenta:** por el enlace con token que recibe al comprar, o escribiendo código y teléfono en "Mi pedido". Sin sesión, sin correo. Un token inválido o un pedido ajeno responde igual: "No encontramos ese pedido", sin decir si existe.

**Qué muestra:**
- Línea de pasos: Reservado → Pagado → Preparado → Entregado. El paso actual en color de marca con texto oscuro; los siguientes en gris.
- Para recogida: sucursal, horario y "Presenta tu código".
- Para entrega local: estado de la entrega (asignada, en camino, entregada) y el repartidor por nombre, solo cuando exista.
- Productos y total.
- Historial con fechas.
- Si está en reservado: "Vence en 5 h" y botón "Pagar (simulado)".
- Cancelado o vencido: "Se canceló" o "Venció el plazo", sin botón de pago, con "Hacer un pedido nuevo".

```
┌─────────────────────────────┐
│ Mi pedido             [Demo]│
│ PED-0043                    │
│ Preparado                   │
│ ●────●────●────○            │
│ Res. Pag. Prep. Entr.       │
│ Ya puedes recogerlo en      │
│ Las Cascadas                │
│ Mar a sáb 10 a 7            │
├─────────────────────────────┤
│ iPhone 15 · 128 GB   $729   │
│ Funda iPhone 15 ×2    $30   │
│ Total               $759.00 │
├─────────────────────────────┤
│ Historial                   │
│ Preparado · hoy 10:40       │
│ Pagado · hoy 10:02          │
│ Reservado · hoy 10:01       │
├─────────────────────────────┤
│ [ Escribir por WhatsApp ]   │
└─────────────────────────────┘
```

Entrega local en camino:

```
│ ●────●────●────○            │
│ En camino con Luis          │
│ Llega hoy entre 3 y 5       │
```

**Estados:** cargando con esqueleto; falla con Reintentar; no encontrado como arriba. La pantalla se actualiza sola cada cierto tiempo mientras esté abierta, sin tocar el servidor más de lo necesario.

---

## Una sola fuente para precios y cuotas

El precio, el precio de oferta y la cuota los calcula una función del dominio y los entrega el servidor. Inicio, categoría, producto, carrito, pago y seguimiento solo muestran lo que reciben. Prueba: para cada producto de la semilla, el valor de la tarjeta, de la ficha, del carrito y del pedido es idéntico, y la cuota de 12 y de 24 cuotas se redondea igual en todas partes (corrige el $119 y $120 del prototipo que hay que superar).

## Foto y archivos de marca que hay que pedir

No se descargan del sitio: los entrega el dueño.

**Marca**
| Pedir | Para qué | Formato |
|---|---|---|
| Logo "waps" con marcador, color y versión de una tinta | Barra superior, pie, favicon | SVG, más PNG de 1024 px |
| Ícono cuadrado | Instalar como app (PWA) y pestaña | PNG 512 y 192 px, con zona segura |
| Guía de marca: colores exactos, tipografía y licencia | Confirmar el verde o el morado y la fuente | PDF o enlace |
| Texto del tono y frases de marca | Textos de portada y avisos | Documento corto |
| Número de WhatsApp de ventas (7744-9291 según la web) | Botón de WhatsApp | Confirmación por escrito |
| Autorización para el demo y para cualquier publicación | Excepción de marca | Mensaje del dueño |

**Fotos de producto** (una por variante, con permiso de uso)
| Pedir | Detalle |
|---|---|
| Portada de inicio | 1 foto horizontal, 2400 × 1200 px mínimo, con espacio libre para el título |
| Cada categoría | 1 foto cuadrada del producto representativo, para el círculo |
| Cada producto | 4 a 6 fotos: frente, atrás, lateral, detalle, en caja; fondo liso claro; 2000 px de lado largo |
| Cada color de equipo | Una foto por color |
| Equipos Like New | Fotos reales de la unidad: pantalla encendida, marcas de uso y captura del estado de batería |
| Accesorios | 1 a 3 fotos por referencia |
| Sucursales | Una foto de fachada por sucursal, opcional |
| Fotos de personas | Solo si hay permiso escrito; si no, no se usan |

Mientras no lleguen: marcadores de posición neutros del color de la configuración, con el nombre del producto, claramente rotulados "Foto pendiente". Sin fotos tomadas de la web de Waps ni de Apple.

**Datos que confirmar con la tienda**
- Sucursales y horarios vigentes (cinco o cuatro).
- Si el precio incluye IVA y envío.
- Precio de oferta frente al normal con tarjeta, y hasta cuántas cuotas.
- Si hay pedidos desde EE. UU. y con qué plazos; hoy se supone que no.
- Zona y costo de la entrega local.
- Si la marca es verde o morada.

## Guion de 3 minutos

Dirigido al dueño de Waps, con el demo en un celular. El tono es de "tú". Marca "Demo" siempre visible.

| Tiempo | Qué se hace | Qué se dice |
|---|---|---|
| 0:00 a 0:20 | Abrir el inicio | "Esta es tu tienda, con tu marca. No es una plantilla: nombre, logo y colores salen de una configuración, así que el mismo sistema sirve para otro negocio. Todo lo que ves es de prueba y dice Demo." |
| 0:20 a 0:50 | Entrar a Celulares y usar el filtro "Disponible hoy" | "Aquí solo aparece lo que de verdad tienes. Si lo filtras por disponible hoy, no se cuela nada que no esté en la sucursal. Cada equipo sale de tu inventario real, por sucursal." |
| 0:50 a 1:20 | Abrir un iPhone Like New | "La ficha muestra batería, estado y garantía. Un solo precio final, con IVA y envío incluidos, y la cuota calculada en un solo lugar para que nunca diga dos cosas distintas. Y si prefieres hablarlo, WhatsApp está a un toque." |
| 1:20 a 1:50 | Agregar al carrito, elegir recoger en Las Cascadas | "Tu cliente elige cómo lo recibe, sin crear cuenta. Tres datos y ya." |
| 1:50 a 2:15 | Pagar (simulado) | "El pago es de mentira y está avisado. En la versión real te lleva a la página del proveedor; el sistema nunca ve la tarjeta. El pedido se reserva al instante y nadie más puede llevarse esa unidad." |
| 2:15 a 2:40 | Ir a Seguimiento, luego cambiar a Preparado desde el panel en otro celular | "El cliente sigue su pedido por pasos. En el panel marcas Preparado y su pantalla cambia sola." |
| 2:40 a 3:00 | Mostrar el panel con el aviso del agente | "Y el stock bajó. El agente te avisa que este modelo se va a agotar y te propone un traslado. Eso lo ven tus sucursales, y tus clientes ven una tienda ordenada." |

Preparación antes del demo: semilla cargada, un pedido de ejemplo ya preparado para la parte de seguimiento, dos celulares abiertos (cliente y panel), WhatsApp sin número real si no hay confirmación.

Si preguntan:
- "¿Y la tarjeta?": nunca pasa por la app; la página del proveedor la recibe.
- "¿Y CrediWaps?": se queda fuera hasta conocer sus condiciones.
- "¿Se puede publicar?": no, solo con tu aprobación.

## Qué sigue

1. Aprobar este diseño y confirmar los datos de arriba.
2. Pedir el material de marca y las fotos.
3. Partir la etapa en pasos entregables por separado, como el diseño de pantallas internas: base y configuración de marca, catálogo (inicio, categoría), ficha de producto, carrito y compra, seguimiento.
4. **Paso 4, primera tarea: instalar la base de interfaz.** Antes de cualquier pantalla de la tienda:
   1. Revisar la licencia de cada dependencia de la tabla (uso comercial permitido) y el código que `shadcn` copiaría, componente por componente.
   2. Presentarte el resultado de la revisión y esperar tu aprobación. Sin aprobación no se instala.
   3. Con tu aprobación: instalar shadcn/ui con Tailwind y Base UI, con `components.json` apuntando a `src/app/_componentes/ui/`.
   4. Limpiar los comentarios de los componentes copiados y confirmar que el lint de capas y `npm run check` pasan.
   5. Separar las variables de shadcn de los estilos del panel en `globals.css`.
   6. Agregar solo los componentes de la tabla de pantallas, de a uno, al tocar cada pantalla.
5. Cada paso con pruebas de acciones de servidor, prueba de contraste en las dos configuraciones, capturas de Playwright en 375 px y `npm run check` en verde.

Nota: en `docs/diseno-pantallas.md` el "paso 4" es el del panel interno. Aquí lo uso para la etapa de la tienda, como lo pediste; si debe ir en otro lugar de la secuencia, se renumera.
