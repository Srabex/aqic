// Worker de aqic.mx
// - Redirige www → raíz (301) cuando ya está en el dominio final.
// - Fuera del dominio final (workers.dev / vistas previas) cambia las URLs absolutas
//   https://aqic.mx por el host actual, para que la vista previa de WhatsApp funcione.
// - /admin, /wp-admin, /login, /cotizador, /crm → 302 al panel.
// - Rutas viejas del WordPress sin archivo → 301 al inicio.
// - Panel (/panel, /api/..., /c/<token>): cotizador + mini CRM, ver src/panel.js.

import { esRutaPanel, manejarPanel } from "./panel.js";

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

    // Atajos al panel (Álvaro venía de WordPress: /wp-admin).
    if (/^\/(admin|wp-admin|wp-login\.php|login|cotizador|cotizaciones|crm)\/?$/i.test(url.pathname)) {
      return Response.redirect(url.origin + "/panel/", 302);
    }

    let resp = await env.ASSETS.fetch(request);

    if (url.pathname.startsWith("/panel")) {
      resp = new Response(resp.body, resp);
      resp.headers.set("x-robots-tag", "noindex");
      resp.headers.set("cache-control", "no-cache");
      return resp;
    }

    // Ligas viejas del WordPress (/servicios/, /contacto/, ?p=…): mandar al inicio, no a un 404.
    if (resp.status === 404 && request.method === "GET" && !/\.[a-z0-9]{2,5}$/i.test(url.pathname)) {
      return Response.redirect(url.origin + "/", 301);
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
