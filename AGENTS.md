# AQIC — aqic.mx

Sitio de **AQ Ingeniería y Consultoría** (Ing. Álvaro Quezada A., Chihuahua): distribuidor autorizado **Husqvarna Construction** + administración de obra, construcción, arquitectura y topografía con drones. Cliente de Asesor Sebas. Contexto comercial completo en el doc del proyecto `claude/aqic.md` y la fila de AQIC en `clientes.md`.

**Objetivo del sitio:** que pidan cotización de equipo Husqvarna por WhatsApp (lo que más le deja a Álvaro) y, en segundo lugar, de obra.

## Cómo está hecho

- Sitio estático sin compilación (modelo Luigi's Clean): `public/` (HTML, CSS, JS) + `src/worker.js`.
- Cloudflare Worker `aqic`: Import a repository → `Srabex/aqic`, build command **vacío**, deploy `npx wrangler deploy`, producción en `main`.
- `src/worker.js`:
  - `www.aqic.mx` → 301 a `aqic.mx`.
  - Fuera del dominio final (`*.workers.dev`, vistas previas) cambia `https://aqic.mx` por el host actual en el HTML (vista previa de WhatsApp funciona antes del cambio de dominio).
  - `/admin`, `/wp-admin`, `/wp-login.php`, `/login`, `/cotizador`, `/cotizaciones`, `/crm` → 302 a `/panel/`.
  - Rutas sin archivo (ligas viejas del WordPress) → 301 al inicio.
- WhatsApp 614 295 9390. Todos los botones llevan `data-wa` + `data-msg`; `public/app.js` arma "Hola Álvaro, vengo de aqic.mx. <msg>" (con `?utm_source=` en la liga: "vi tu anuncio y vengo de aqic.mx."). Formulario de contacto → WhatsApp (sin backend).
- Píxel de Meta listo pero apagado: `META_PIXEL_ID` en `public/app.js` (dispara `Lead` al tocar WhatsApp).
- `og.jpg`: `python3 herramientas/generar.py` (fuente `diseno/og.html`). Íconos (favicon, apple-touch, 192, 512) con el **ícono real de AQ**: `python3 herramientas/icono.py` (fuente `diseno/aq-icono.rle`, sacado de `AQ-Icons.png` del WordPress a 256 px; si llega el logo en vector, rehacerlos desde ahí).

## Dominio (cambiado el 30 nov 2026)

- aqic.mx y www.aqic.mx son Custom domains del Worker `aqic` (zona en el Cloudflare de Sebas). Se borraron los 2 A, 2 AAAA y el CNAME www que iban al WordPress de Hostinger.
- **El correo sigue en Hostinger: NO tocar MX, SPF, DKIM (`hostingermail-*._domainkey`), `_dmarc`, autoconfig ni autodiscover.**
- Fotos en `public/img/` (WebP, sacadas del WordPress el 30 nov 2026). El logo de la firma de gerencia@ vive en `public/wp-content/uploads/2026/09/Diseno-AQ-Horizontal_2.png` (no moverlo: la firma apunta ahí).
- `og.jpg?v=2` con foto real (muro de contención) y logo vector: `python3 herramientas/generar.py` (fuente `diseno/og.html`).
- Servidor local para probar: `node herramientas/dev.mjs` (rama `panel`).

## Por confirmar con Álvaro

- Dirección que sí va en el sitio (la de Calle Séptima se quitó el 28 nov 2026).

- Cifras del hero: +10 años, +52 proyectos, 35 clientes (las puso Ricardo en el WordPress).
- Qué equipo es la foto `zk-84-1797` (en el sitio viejo decía "Allanadora doble"); se muestra como "Allanadora doble".
- Lista de modelos Husqvarna que maneja o vende más (para destacados con foto) y si quiere quitar alguno del buscador; más fotos de obras.
- Las descripciones de los equipos son genéricas por tipo: que Álvaro las revise.

## Marca oficial (de "AQ_Junio_2026.pdf", lo que le entregó Luisa)

- Colores: negro carbón `#1F2225`, rojo `#F21103`, gris cálido `#706C65`, gris claro `#C0C1BB`, arena `#B2A18B`, gris medio `#9C9C9A` (+ negro y blanco).
- Tipografías: **Oswald** (títulos) y **Barlow** (texto).
- Materiales de referencia: concreto, piedra, grava, block, acero, madera, cielo, chaleco naranja.
- Flyer junio 2026: "Nueva alianza · Somos distribuidores autorizados Husqvarna · Precios especiales para la CMIC". **28 nov 2026, Álvaro: NO poner precios especiales CMIC** (nadie respondió); **sí poner que son afiliados a la CMIC desde 2023** (hecho en hero, Nosotros, datos estructurados y manual). Álvaro dice que tiene el logo en vector (PNG, SVG y otro) y se los mandó a Sebas: comparar con `diseno/marca/` y usar el oficial si coincide.

## Panel (cotizador + mini CRM)

- `/panel` (assets en `public/panel/`), API en `src/panel.js` (`/api/...`), liga pública de cada cotización en `/c/<token>`. Datos iniciales en `src/semilla.js` (se cargan solos la primera vez; tablas con `CREATE TABLE IF NOT EXISTS`).
- D1 `aqic` (binding `DB`, id en `wrangler.jsonc`, también dentro de `previews`). Acceso con código de 6 dígitos por correo vía Resend: Secret `RESEND_API_KEY`, remitente `REMITENTE` (`panel@aqic.mx`; aqic.mx verificado en la cuenta de Resend "aqic", llave `gmail-aqic` que solo envía desde aqic.mx), admins en `ADMIN_EMAILS` (vars de `wrangler.jsonc`; incluye srab17.6@gmail.com para que Sebas pruebe).
- Importes: equipo = cantidad × (P.U. − descuento por pieza); trabajos = cantidad × P.U.; el subtotal suma sin redondear cada renglón (como su Excel). La misma fórmula está en `src/panel.js` (`calcular`) y `public/panel/panel.js`: cambiar las dos.
- **Cambiar No.** (3 dic 2026): botón junto al título de una cotización guardada → `POST /api/cotizaciones/:id/folio` (no deja repetir número; la liga `/c/<token>` no cambia). El siguiente folio nuevo es max(folio) + 1, o lo que diga "Siguiente folio a partir de" en Catálogo › Ajustes si es mayor. Álvaro va en su consecutivo real: la 112 de prueba pasa a 224 y la siguiente sale 225.
- Costo por renglón es interno: nunca sale en la hoja ni en `/c/<token>`.
- Probar en local: `node herramientas/dev.mjs` → http://localhost:8787/panel/ (el código sale en pantalla; en Node 22 agregar `--experimental-sqlite`).
- **Pegar desde Excel** (2 dic 2026): botón en el editor y también al pegar celdas con tabulador directo en un renglón. Lógica en `public/panel/pegar.js` (`AQPegar.leer` adivina columnas por encabezado o por contenido: descripción = texto más largo, unidad, código de 6+ dígitos en equipo, numéricas a la derecha = cantidad, P.U., descuento; importe/total/partida = no usar; se brinca SUBTOTAL/TOTAL/IVA). La ventana deja corregir cada columna antes de agregar. Pensado para cotizaciones que llegan en el Excel del cliente (Demek): se pegan sin precio y se capturan en el panel. Corre en Node para pruebas (`require('./public/panel/pegar.js')`).

## Estado

- 2 dic 2026: **Pegar desde Excel** en el cotizador (rama `pegar-excel`, probado en Chrome de escritorio y celular, unido a `main`). Candado: el router ignora cambios de dirección mientras no hay datos cargados.

- 30 nov 2026: **aqic.mx apunta al sitio nuevo** (Álvaro dio luz verde: "todo nuevo"). Fotos al repo, OG v2, www → raíz, ligas viejas → inicio. Panel cotizador + mini CRM publicado en aqic.mx/panel (D1 `aqic`).

- 28 nov 2026 (9): Álvaro pidió **"MAC"** (Maestro de Administración de la Construcción) en lugar de "Ing.": sitio (Nosotros y datos de Google), manual (esencia, tarjeta y regla de cómo nombrarlo) y firma de correo.

- 28 nov 2026 (8): **Manual de identidad v1** publicado: https://claude.ai/artifact/9wBUTTWXhHurFrTf4VZ4u6 (slug 4859ba31-0bf4-41b2-a02b-247842e50659). Fuente `diseno/manual/plantilla.html`, se arma con `python3 herramientas/manual.py` (mete el logo vector, `diseno/manual/mockups.webp` en la hoja 13 y las texturas de `diseno/manual/materiales/` en la hoja 09; ambas imágenes hechas con Gemini 28 nov 2026). PDF para WhatsApp: `python3 herramientas/manual_pdf.py salida.pdf`. 13 hojas: esencia, voz, mensajes y ganchos (Husqvarna, CMIC por confirmar), logo y anatomía, versiones, usos incorrectos, color con proporción 60/25/10/5, tipografía, materiales y foto, co-marca Husqvarna (AQ manda, Husqvarna ≤70%, azul/naranja solo en contenido de equipo), digital, cotización y papelería, aplicaciones (pendiente imagen de Gemini).

- 28 nov 2026 (7): **Logo en vector** (no existía): `diseno/marca/` con ícono y horizontal en color, negro y blanco (SVG + PNG). Reconstruido con geometría limpia sobre el ícono original (aro, A, triángulo rojo; mismo "aire" entre piezas) y el texto en Barlow SemiBold convertido a trazo, medido contra el logo de Luisa. Regenerar: `python3 herramientas/logo.py` (necesita Barlow en `~/.fonts`).

- 28 nov 2026 (6): sitio, OG e íconos con los colores oficiales (rojo `#F21103`, negro `#1F2225`, gris `#706C65`).

- 28 nov 2026 (5): **Se quitó la dirección** (Calle Séptima #6521, Lagos Norte) del sitio y de los datos para Google, a petición de Sebas; queda solo "Chihuahua, Chih.". Álvaro dará la dirección correcta después.

- 28 nov 2026 (4): favicon e íconos con el ícono real de AQ (pedido de Sebas). Rojo medido en AQ-Icons.png: `#ED1C0E` (reemplazado por el oficial `#F21103`).

- 28 nov 2026 (3): Discos y coronas activos del portal de distribuidores (revisado en el Chrome de Sebas) agregados al buscador como líneas (VARI-CUT, ELITE-CUT, TACTI-CUT, F-series de piso, JW, Banner Line, VARI-DRILL). Sin precios.
- 28 nov 2026 (2): Sebas y Álvaro pidieron que se vea de **AQIC** y no de Husqvarna. Marca AQ en todo el sitio: blanco, negro `#111214` y rojo AQ (hoy `#ed1c0e`), títulos Oswald en mayúsculas, texto Barlow, encabezado blanco con logo a color, hero "Ingeniería que construye resultados". La sección de equipos va en azul Husqvarna `#273a60` con detalles naranjas `#e8641e` (solo ahí, que no domine). Buscador alineado al menú del portal Husqvarna (Herramientas diamantadas primero, Preparación de superficies, Demolición remota).

- 28 nov 2026: Álvaro confirmó que Demek es cliente. Idea de Sebas: destacados con foto arriba + buscador de toda la línea sin salir del sitio. Hecho: `public/catalogo.js` (100 modelos de máquinas de husqvarnaconstruction.com/mx + discos de diamante; editar ahí) y buscador en `#linea` (texto + filtros por categoría, 12 resultados y "Ver más", botón Cotizar → WhatsApp con modelo; si no encuentra, "Preguntar por WhatsApp" con lo que escribió). Lógica en `public/app.js`. El catálogo que pasó Sebas (portal.husqvarnagroup.com/mx/products) es el portal de distribuidores y no se puede leer desde la sesión.

- 27 nov 2026: v1 en `main` (sin Worker creado aún). Contenido tomado del WordPress actual (hecho por Ricardo Ricaud).
- 4 dic 2026: Álvaro mandó por WhatsApp su lista de 16 equipos Husqvarna (precio sin IVA = su costo). Sebas: venta = +23%. Está en `LISTA_DIC_2026` (`src/semilla.js`) y se aplica una sola vez con `cargarListas()` en `src/panel.js` (marca `lista-2026-12-04` en `meta`; actualiza por código: costo = lista, precio = lista × 1.23 redondeado al peso). Sobrescribió dos códigos de la semilla que estaban mal asignados (967046102 y 967348101 eran refacciones; ahora FS524 y K970). Para una lista nueva: otra constante y otra clave en `cargarListas`. Fotos: el catálogo Husqvarna México 2026 (PDF en la carpeta de AQ) trae foto de LT 6005, LT 8005, CRT 48, FS 400 LV, FS 524, DMS 240, PG 280 S, PG 450, BG 245 y MCT 36 (págs. 14, 18, 23, 25, 32); no trae LF 85, DMS 180 ni CT 48.
