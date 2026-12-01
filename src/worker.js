// Worker de aqic.mx
// - Redirige www → raíz (301) cuando ya está en el dominio final.
// - Fuera del dominio final (workers.dev / vistas previas) cambia las URLs absolutas
//   https://aqic.mx por el host actual, para que la vista previa de WhatsApp funcione.
// - TEMPORAL: si una foto de /img/ todavía no está en el repo, la toma del WordPress
//   viejo (ORIGEN_FOTOS).
// - Panel (/panel, /api/..., /c/<token>): cotizador + mini CRM, ver src/panel.js. Antes del cambio de dominio TODAS deben estar en public/img
//   (después del cambio el WordPress ya no responde en aqic.mx). Ver AGENTS.md.

import { esRutaPanel, manejarPanel } from "./panel.js";

export const FOTOS_TEMPORALES = {
  "/img/logo-aq.png": "/2026/09/Diseno-AQ-Horizontal_2.png",
  "/img/logo-aq-blanco.png": "/2026/09/Diseno-AQ-Horizontal_2_White.png",
  "/img/aq-icono.png": "/2026/10/AQ-Icons.png",
  "/img/husqvarna.png": "/2026/09/Husqvarna_logo.png",
  "/img/obras/trivista.jpg": "/2026/11/Trivista.jpg",
  "/img/obras/muros-block.jpg": "/2026/11/Muros_Block.jpg",
  "/img/obras/muros-contencion.jpg": "/2026/11/Muros_Contencion.jpg",
  "/img/obras/remodelacion-yvasa.jpg": "/2026/11/Remodelacion_Yvasa.jpg",
  "/img/equipos/k-970.png": "/2026/09/K-970%E2%80%8B.png",
  "/img/equipos/amg-3200.png": "/2026/09/AMG-3200%E2%80%8B.png",
  "/img/equipos/fs-400-lv.png": "/2026/09/FS-400-LV-S.png",
  "/img/equipos/lt-6005.png": "/2026/09/LT-6005.png",
  "/img/equipos/ws-482-hf.png": "/2026/10/WS-482-HF.png",
  "/img/equipos/allanadora-doble.png": "/2026/10/zk-84-1797.png",
  "/img/clientes/demek.jpg": "/2026/11/Demek_Logo-1.jpg",
  "/img/clientes/brasa.jpg": "/2026/09/Brasa_Logo.jpg",
  "/img/clientes/yvasa.jpg": "/2026/09/Yvasa_Logo.jpg",
  "/img/clientes/low.jpg": "/2026/09/Low_Logo.jpg",
  "/img/clientes/syomex.jpg": "/2026/09/Syomex_Logo.jpg",
  "/img/clientes/lopic.jpg": "/2026/09/Lopic_Logo.jpg",
  "/img/clientes/vivanza.jpg": "/2026/09/Vivanza_Logo.jpg",
  // Logo de la firma de correo de gerencia@: debe seguir existiendo en esta ruta.
  "/wp-content/uploads/2026/09/Diseno-AQ-Horizontal_2.png": "/2026/09/Diseno-AQ-Horizontal_2.png",
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const dominio = env.DOMINIO || "aqic.mx";
    const enDominio = url.hostname === dominio || url.hostname === "www." + dominio;

    if (url.hostname === "www." + dominio) {
      url.hostname = dominio;
      return Response.redirect(url.toString(), 301);
    }

    if (esRutaPanel(url.pathname)) {
      try {
        return await manejarPanel(request, env, url);
      } catch (e) {
        console.error(e);
        return new Response(JSON.stringify({ error: "Error del servidor: " + (e && e.message) }), {
          status: 500, headers: { "content-type": "application/json; charset=utf-8" },
        });
      }
    }

    let resp = await env.ASSETS.fetch(request);
    if (url.pathname.startsWith("/panel")) {
      resp = new Response(resp.body, resp);
      resp.headers.set("x-robots-tag", "noindex");
      resp.headers.set("cache-control", "no-cache");
      return resp;
    }

    if (resp.status === 404 && !enDominio && FOTOS_TEMPORALES[url.pathname] && env.ORIGEN_FOTOS) {
      const r = await fetch(env.ORIGEN_FOTOS + FOTOS_TEMPORALES[url.pathname], { cf: { cacheTtl: 86400 } });
      if (r.ok) {
        resp = new Response(r.body, r);
        resp.headers.set("cache-control", "public, max-age=3600");
        return resp;
      }
    }

    const tipo = resp.headers.get("content-type") || "";
    if (!enDominio && tipo.includes("text/html")) {
      const html = (await resp.text()).replaceAll("https://" + dominio, url.origin);
      const h = new Headers(resp.headers);
      h.delete("content-length");
      return new Response(html, { status: resp.status, headers: h });
    }
    return resp;
  },
};
