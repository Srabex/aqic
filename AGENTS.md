# AQIC — aqic.mx

Sitio de **AQ Ingeniería y Consultoría** (Ing. Álvaro Quezada A., Chihuahua): distribuidor autorizado **Husqvarna Construction** + administración de obra, construcción, arquitectura y topografía con drones. Cliente de Asesor Sebas. Contexto comercial completo en el doc del proyecto `claude/aqic.md` y la fila de AQIC en `clientes.md`.

**Objetivo del sitio:** que pidan cotización de equipo Husqvarna por WhatsApp (lo que más le deja a Álvaro) y, en segundo lugar, de obra.

## Cómo está hecho

- Sitio estático sin compilación (modelo Luigi's Clean): `public/` (HTML, CSS, JS) + `src/worker.js`.
- Cloudflare Worker `aqic`: Import a repository → `Srabex/aqic`, build command **vacío**, deploy `npx wrangler deploy`, producción en `main`.
- `src/worker.js`:
  - `www.aqic.mx` → 301 a `aqic.mx`.
  - Fuera del dominio final (`*.workers.dev`, vistas previas) cambia `https://aqic.mx` por el host actual en el HTML (vista previa de WhatsApp funciona antes del cambio de dominio).
  - **TEMPORAL:** las fotos de `/img/...` que todavía no están en `public/img/` se toman del WordPress viejo (`ORIGEN_FOTOS`, mapa `FOTOS_TEMPORALES`). Solo funciona fuera de aqic.mx.
- WhatsApp 614 295 9390. Todos los botones llevan `data-wa` + `data-msg`; `public/app.js` arma "Hola Álvaro, vengo de aqic.mx. <msg>" (con `?utm_source=` en la liga: "vi tu anuncio y vengo de aqic.mx."). Formulario de contacto → WhatsApp (sin backend).
- Píxel de Meta listo pero apagado: `META_PIXEL_ID` en `public/app.js` (dispara `Lead` al tocar WhatsApp).
- `og.jpg` e íconos: `python3 herramientas/generar.py` (fuente `diseno/og.html` y `public/favicon.svg`).

## ANTES del cambio de dominio (obligatorio)

1. **Bajar todas las fotos de `FOTOS_TEMPORALES` a `public/img/`** (mismos nombres; después convertir a WebP sin EXIF y cambiar rutas). Después del cambio el WordPress ya no responde en aqic.mx y las fotos se romperían. Opciones: carpeta de Descargas conectada en la app de Claude + navegador integrado, o extraer del respaldo `.wpress` en la Mac de Sebas.
2. **Logo de la firma de correo** de gerencia@: la firma apunta a `https://aqic.mx/wp-content/uploads/2026/09/Diseno-AQ-Horizontal_2.png`. Ese archivo debe quedar en `public/wp-content/uploads/2026/09/Diseno-AQ-Horizontal_2.png` (o cambiar la firma).
3. Regenerar `og.jpg` con foto real de obra/equipo y el logo real; favicon con el ícono real de AQ (`AQ-Icons.png`).
4. Cambio de DNS: la zona aqic.mx ya está en el Cloudflare de Sebas. Borrar los A/AAAA de `@` y el CNAME `www` (van al WordPress de Hostinger) y agregar Custom domain `aqic.mx` y `www.aqic.mx` en el Worker. **NO tocar MX, SPF, DKIM (`hostingermail-*._domainkey`), autoconfig ni autodiscover**: el correo gerencia@ sigue en Hostinger.
5. Depurador de Facebook → Volver a extraer.

## Por confirmar con Álvaro

- Cifras del hero: +10 años, +52 proyectos, 35 clientes (las puso Ricardo en el WordPress).
- Qué equipo es la foto `zk-84-1797` (en el sitio viejo decía "Allanadora doble"); se muestra como "Allanadora doble".
- Lista de modelos Husqvarna que maneja; más fotos de obras.
- Las descripciones de los equipos son genéricas por tipo: que Álvaro las revise.

## Estado

- 28 nov 2026: Álvaro confirmó que Demek es cliente. Se agregó "Toda la línea Husqvarna Construction" (16 categorías como botones de WhatsApp, tomadas de husqvarnaconstruction.com/mx). El catálogo que pasó Sebas (portal.husqvarnagroup.com/mx/products) es el portal de distribuidores y no se puede leer desde la sesión.

- 27 nov 2026: v1 en `main` (sin Worker creado aún). Contenido tomado del WordPress actual (hecho por Ricardo Ricaud).
