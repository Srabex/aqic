// Panel de AQIC: cotizador (equipo y trabajos) + mini CRM.
// - Base D1 (binding DB). Las tablas se crean y se llenan solas la primera vez (semilla.js).
// - Acceso con código de 6 dígitos por correo (Resend) solo para ADMIN_EMAILS; sesión con
//   cookie propia (en D1 solo se guarda el hash). Secret: RESEND_API_KEY.
// - /c/<token>: liga pública de una cotización para mandarla por WhatsApp (se marca "vista").

import { CLIENTES, PRODUCTOS, CONCEPTOS, NOTAS, COTIZACIONES, LISTA_DIC_2026 } from "./semilla.js";

const COOKIE = "aq_sesion";
const DIAS_SESION = 30;

const ESQUEMA = [
  `CREATE TABLE IF NOT EXISTS meta (clave TEXT PRIMARY KEY, valor TEXT)`,
  `CREATE TABLE IF NOT EXISTS clientes (
    id INTEGER PRIMARY KEY AUTOINCREMENT, empresa TEXT NOT NULL, contacto TEXT, telefono TEXT, correo TEXT,
    rfc TEXT, ciudad TEXT, origen TEXT, etapa TEXT DEFAULT 'prospecto', notas TEXT,
    proximo TEXT, creado TEXT, actualizado TEXT)`,
  `CREATE TABLE IF NOT EXISTS actividades (
    id INTEGER PRIMARY KEY AUTOINCREMENT, cliente_id INTEGER NOT NULL, fecha TEXT, tipo TEXT, texto TEXT, creado TEXT)`,
  `CREATE TABLE IF NOT EXISTS cotizaciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT, folio INTEGER UNIQUE, tipo TEXT, cliente_id INTEGER,
    dirigido TEXT, atencion TEXT, proyecto TEXT, fecha TEXT, estado TEXT DEFAULT 'borrador',
    renglones TEXT, notas TEXT, iva_tasa REAL DEFAULT 16, subtotal REAL, iva REAL, total REAL, costo REAL,
    token TEXT UNIQUE, enviada TEXT, vista TEXT, cerrada TEXT, creado TEXT, actualizado TEXT)`,
  `CREATE TABLE IF NOT EXISTS productos (
    id INTEGER PRIMARY KEY AUTOINCREMENT, tipo TEXT DEFAULT 'equipo', codigo TEXT, descripcion TEXT NOT NULL,
    unidad TEXT, precio REAL, costo REAL, usos INTEGER DEFAULT 0, actualizado TEXT)`,
  `CREATE TABLE IF NOT EXISTS codigos (correo TEXT PRIMARY KEY, hash TEXT, expira INTEGER, intentos INTEGER DEFAULT 0, enviado INTEGER)`,
  `CREATE TABLE IF NOT EXISTS sesiones (hash TEXT PRIMARY KEY, correo TEXT, expira INTEGER)`,
];

// ---------- utilidades ----------
const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra } });
const ahora = () => new Date().toISOString();
const hoyMx = () => new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10);
const txt = (v, max = 2000) => (v == null ? "" : String(v).trim().slice(0, max));
const num = (v) => { const n = Number(String(v ?? "").replace(/[$,\s]/g, "")); return Number.isFinite(n) ? n : 0; };
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

async function sha256(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function aleatorio(bytes = 24) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function leerCookie(req, nombre) {
  const c = req.headers.get("cookie") || "";
  const m = c.match(new RegExp("(?:^|;\\s*)" + nombre + "=([^;]+)"));
  return m ? decodeURIComponent(m[1]) : null;
}
const admins = (env) => txt(env.ADMIN_EMAILS).toLowerCase().split(/[,\s]+/).filter(Boolean);

// Cálculo único de importes (el panel usa la misma fórmula para mostrar en vivo).
// Equipo: importe = cantidad × (precio − descuento por pieza). Trabajos: cantidad × precio.
export function calcular(tipo, renglones, ivaTasa) {
  let subtotal = 0, costo = 0, conCosto = true;
  const limpios = (Array.isArray(renglones) ? renglones : []).slice(0, 200).map((r) => {
    const cantidad = num(r.cantidad), precio = num(r.precio);
    const descuento = tipo === "equipo" ? num(r.descuento) : 0;
    const exacto = cantidad * (precio - descuento);
    const importe = r2(exacto);
    const c = r.costo === "" || r.costo == null ? null : num(r.costo);
    if (c == null) conCosto = false; else costo += cantidad * c;
    subtotal += exacto; // como en Excel: se suma sin redondear cada renglón
    return {
      codigo: txt(r.codigo, 40), descripcion: txt(r.descripcion, 400), unidad: txt(r.unidad, 20) || (tipo === "equipo" ? "PZA" : "m2"),
      cantidad, precio, descuento, costo: c, importe,
    };
  }).filter((r) => r.descripcion || r.importe);
  subtotal = r2(subtotal);
  const tasa = [0, 8, 16].includes(num(ivaTasa)) ? num(ivaTasa) : 16;
  const iva = r2(subtotal * tasa / 100);
  return { renglones: limpios, subtotal, iva, total: r2(subtotal + iva), iva_tasa: tasa, costo: limpios.length && conCosto ? r2(costo) : null };
}

// ---------- base ----------
// Cargas de listas de precios: se aplican una sola vez (marca en meta) y actualizan por código.
const MARGEN_LISTA = 0.23;
let listasListas = false;
async function cargarListas(db) {
  if (listasListas) return;
  const clave = "lista-2026-12-04";
  if (!(await db.prepare("SELECT valor FROM meta WHERE clave=?").bind(clave).first())) {
    const t = ahora();
    const ops = [db.prepare("INSERT OR IGNORE INTO meta (clave, valor) VALUES (?, ?)").bind(clave, t)];
    for (const p of LISTA_DIC_2026) {
      const precio = Math.round(p.costo * (1 + MARGEN_LISTA));
      const ex = await db.prepare("SELECT id FROM productos WHERE codigo=? AND tipo='equipo'").bind(p.codigo).first();
      ops.push(ex
        ? db.prepare("UPDATE productos SET descripcion=?, unidad='PZA', precio=?, costo=?, actualizado=? WHERE id=?").bind(p.descripcion, precio, p.costo, t, ex.id)
        : db.prepare("INSERT INTO productos (tipo, codigo, descripcion, unidad, precio, costo, usos, actualizado) VALUES ('equipo',?,?,'PZA',?,?,0,?)").bind(p.codigo, p.descripcion, precio, p.costo, t));
    }
    await db.batch(ops);
  }
  listasListas = true;
}

async function preparar(env) {
  await prepararBase(env);
  await cargarListas(env.DB);
}

async function prepararBase(env) {
  const db = env.DB;
  try {
    const m = await db.prepare("SELECT valor FROM meta WHERE clave='sembrado'").first();
    if (m) return;
  } catch (_) { /* tablas aún no existen */ }
  await db.batch(ESQUEMA.map((s) => db.prepare(s)));
  const ya = await db.prepare("SELECT valor FROM meta WHERE clave='sembrado'").first();
  if (ya) return;
  const t = ahora();
  const ops = [db.prepare("INSERT OR IGNORE INTO meta (clave, valor) VALUES ('sembrado', ?)").bind(t)];
  for (const c of CLIENTES) {
    ops.push(db.prepare(`INSERT INTO clientes (empresa, contacto, telefono, correo, origen, etapa, notas, creado, actualizado)
      VALUES (?,?,?,?,?,?,?,?,?)`).bind(c.empresa, c.contacto || "", c.telefono || "", c.correo || "", c.origen || "", c.etapa || "prospecto", c.notas || "", t, t));
  }
  for (const p of PRODUCTOS) {
    ops.push(db.prepare("INSERT INTO productos (tipo, codigo, descripcion, unidad, precio, actualizado) VALUES ('equipo',?,?,?,?,?)")
      .bind(p.codigo, p.descripcion, p.unidad, p.precio, t));
  }
  for (const p of CONCEPTOS) {
    ops.push(db.prepare("INSERT INTO productos (tipo, codigo, descripcion, unidad, precio, actualizado) VALUES ('trabajos','',?,?,?,?)")
      .bind(p.descripcion, p.unidad, p.precio, t));
  }
  await db.batch(ops);
  const ids = Object.fromEntries((await db.prepare("SELECT id, empresa FROM clientes").all()).results.map((r) => [r.empresa, r.id]));
  const ops2 = [];
  for (const q of COTIZACIONES) {
    const c = calcular(q.tipo, q.renglones, 16);
    ops2.push(db.prepare(`INSERT OR IGNORE INTO cotizaciones (folio, tipo, cliente_id, dirigido, atencion, proyecto, fecha, estado, renglones, notas,
      iva_tasa, subtotal, iva, total, costo, token, enviada, creado, actualizado) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(q.folio, q.tipo, ids[q.empresa] || null, q.empresa, q.atencion, q.proyecto || "", q.fecha, q.estado, JSON.stringify(c.renglones), q.notas,
        c.iva_tasa, c.subtotal, c.iva, c.total, c.costo, aleatorio(12), q.fecha + "T12:00:00Z", t, t));
  }
  ops2.push(db.prepare("INSERT OR IGNORE INTO meta (clave, valor) VALUES ('notas_equipo', ?)").bind(NOTAS.equipo));
  ops2.push(db.prepare("INSERT OR IGNORE INTO meta (clave, valor) VALUES ('notas_trabajos', ?)").bind(NOTAS.trabajos));
  await db.batch(ops2);
}

async function sesion(req, env) {
  const tok = leerCookie(req, COOKIE);
  if (!tok) return null;
  const s = await env.DB.prepare("SELECT correo, expira FROM sesiones WHERE hash=?").bind(await sha256(tok)).first();
  if (!s || s.expira < Date.now()) return null;
  return s.correo;
}

// ---------- acceso ----------
async function pedirCodigo(req, env, url) {
  const { correo: c } = await req.json().catch(() => ({}));
  const correo = txt(c, 120).toLowerCase();
  const local = env.MODO_LOCAL === "1" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  // Misma respuesta exista o no el correo (no revela quién es admin).
  if (!admins(env).includes(correo)) return json({ ok: true });
  const previo = await env.DB.prepare("SELECT enviado FROM codigos WHERE correo=?").bind(correo).first();
  if (previo && Date.now() - previo.enviado < 45e3) return json({ error: "Espera unos segundos para pedir otro código." }, 429);
  const codigo = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, "0");
  await env.DB.prepare("INSERT OR REPLACE INTO codigos (correo, hash, expira, intentos, enviado) VALUES (?,?,?,0,?)")
    .bind(correo, await sha256(correo + ":" + codigo), Date.now() + 10 * 60e3, Date.now()).run();
  if (local) return json({ ok: true, codigo });
  if (!env.RESEND_API_KEY) return json({ error: "Falta configurar el envío de correos (RESEND_API_KEY)." }, 500);
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: "Bearer " + env.RESEND_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({
      from: env.REMITENTE || "AQIC <panel@aqic.mx>",
      to: [correo],
      subject: `Tu código para el panel de AQIC: ${codigo}`,
      html: `<div style="font-family:Arial,sans-serif;font-size:16px;color:#1f2225">
        <p>Tu código para entrar al panel de AQ Ingeniería y Consultoría es:</p>
        <p style="font-size:32px;font-weight:bold;letter-spacing:6px;color:#F21103">${codigo}</p>
        <p style="color:#706c65">Vence en 10 minutos. Si no lo pediste, ignora este correo.</p></div>`,
      text: `Tu código para el panel de AQIC es ${codigo}. Vence en 10 minutos.`,
    }),
  });
  if (!r.ok) {
    const det = await r.json().catch(() => ({}));
    console.error("Resend", r.status, det);
    return json({ error: "No se pudo mandar el correo (" + r.status + (det.message ? ": " + det.message : "") + ")." }, 502);
  }
  return json({ ok: true });
}

async function entrar(req, env, url) {
  const { correo: c, codigo } = await req.json().catch(() => ({}));
  const correo = txt(c, 120).toLowerCase();
  const fila = await env.DB.prepare("SELECT hash, expira, intentos FROM codigos WHERE correo=?").bind(correo).first();
  if (!fila || fila.expira < Date.now()) return json({ error: "El código venció. Pide uno nuevo." }, 400);
  if (fila.intentos >= 5) return json({ error: "Demasiados intentos. Pide un código nuevo." }, 429);
  if (fila.hash !== (await sha256(correo + ":" + txt(codigo, 10).replace(/\D/g, "")))) {
    await env.DB.prepare("UPDATE codigos SET intentos=intentos+1 WHERE correo=?").bind(correo).run();
    return json({ error: "Código incorrecto." }, 400);
  }
  const tok = aleatorio(32);
  const expira = Date.now() + DIAS_SESION * 864e5;
  await env.DB.batch([
    env.DB.prepare("DELETE FROM codigos WHERE correo=?").bind(correo),
    env.DB.prepare("DELETE FROM sesiones WHERE expira < ?").bind(Date.now()),
    env.DB.prepare("INSERT INTO sesiones (hash, correo, expira) VALUES (?,?,?)").bind(await sha256(tok), correo, expira),
  ]);
  const seguro = url.protocol === "https:" ? "; Secure" : "";
  return json({ ok: true, correo }, 200, {
    "set-cookie": `${COOKIE}=${tok}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DIAS_SESION * 86400}${seguro}`,
  });
}

// ---------- datos ----------
async function todo(env) {
  const db = env.DB;
  const [cl, ac, co, pr, me] = await db.batch([
    db.prepare("SELECT * FROM clientes ORDER BY empresa COLLATE NOCASE"),
    db.prepare("SELECT * FROM actividades ORDER BY fecha DESC, id DESC LIMIT 2000"),
    db.prepare("SELECT * FROM cotizaciones ORDER BY folio DESC LIMIT 1000"),
    db.prepare("SELECT * FROM productos ORDER BY usos DESC, descripcion COLLATE NOCASE"),
    db.prepare("SELECT clave, valor FROM meta WHERE clave LIKE 'notas_%' OR clave='folio_inicial'"),
  ]);
  return {
    clientes: cl.results,
    actividades: ac.results,
    cotizaciones: co.results.map((q) => ({ ...q, renglones: JSON.parse(q.renglones || "[]") })),
    productos: pr.results,
    ajustes: Object.fromEntries(me.results.map((r) => [r.clave, r.valor])),
    hoy: hoyMx(),
  };
}

async function guardarCliente(env, b) {
  const t = ahora();
  const v = [txt(b.empresa, 160), txt(b.contacto, 160), txt(b.telefono, 40), txt(b.correo, 160), txt(b.rfc, 20).toUpperCase(),
    txt(b.ciudad, 80), txt(b.origen, 80), txt(b.etapa, 20) || "prospecto", txt(b.notas, 4000), txt(b.proximo, 10)];
  if (!v[0]) return json({ error: "Falta el nombre de la empresa o persona." }, 400);
  if (b.id) {
    await env.DB.prepare(`UPDATE clientes SET empresa=?, contacto=?, telefono=?, correo=?, rfc=?, ciudad=?, origen=?, etapa=?, notas=?, proximo=?, actualizado=? WHERE id=?`)
      .bind(...v, t, num(b.id)).run();
    return json({ ok: true, id: num(b.id) });
  }
  const r = await env.DB.prepare(`INSERT INTO clientes (empresa, contacto, telefono, correo, rfc, ciudad, origen, etapa, notas, proximo, creado, actualizado)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).bind(...v, t, t).run();
  return json({ ok: true, id: r.meta.last_row_id });
}

async function guardarActividad(env, b) {
  const cliente = num(b.cliente_id);
  if (!cliente || !txt(b.texto)) return json({ error: "Escribe qué pasó." }, 400);
  const ops = [env.DB.prepare("INSERT INTO actividades (cliente_id, fecha, tipo, texto, creado) VALUES (?,?,?,?,?)")
    .bind(cliente, txt(b.fecha, 10) || hoyMx(), txt(b.tipo, 20) || "nota", txt(b.texto, 4000), ahora())];
  // Al registrar algo se puede dejar fecha del siguiente seguimiento ("" = sin seguimiento).
  if (b.proximo !== undefined) ops.push(env.DB.prepare("UPDATE clientes SET proximo=?, actualizado=? WHERE id=?").bind(txt(b.proximo, 10), ahora(), cliente));
  await env.DB.batch(ops);
  return json({ ok: true });
}

async function guardarCotizacion(env, b) {
  const db = env.DB;
  const tipo = b.tipo === "trabajos" ? "trabajos" : "equipo";
  const c = calcular(tipo, b.renglones, b.iva_tasa ?? 16);
  if (!c.renglones.length) return json({ error: "Agrega al menos un renglón." }, 400);
  const t = ahora();
  // Cliente: si viene nombre nuevo sin id, se crea en el CRM.
  let clienteId = num(b.cliente_id) || null;
  const dirigido = txt(b.dirigido, 160);
  if (!clienteId && dirigido) {
    const ex = await db.prepare("SELECT id FROM clientes WHERE lower(empresa)=lower(?)").bind(dirigido).first();
    if (ex) clienteId = ex.id;
    else {
      const r = await db.prepare("INSERT INTO clientes (empresa, contacto, origen, etapa, creado, actualizado) VALUES (?,?,?,?,?,?)")
        .bind(dirigido, txt(b.atencion, 160), "Cotización", "cotizado", t, t).run();
      clienteId = r.meta.last_row_id;
    }
  }
  const campos = [tipo, clienteId, dirigido, txt(b.atencion, 160), txt(b.proyecto, 160), txt(b.fecha, 10) || hoyMx(),
    JSON.stringify(c.renglones), txt(b.notas, 4000), c.iva_tasa, c.subtotal, c.iva, c.total, c.costo];
  let id = num(b.id), folio, token;
  if (id) {
    await db.prepare(`UPDATE cotizaciones SET tipo=?, cliente_id=?, dirigido=?, atencion=?, proyecto=?, fecha=?, renglones=?, notas=?,
      iva_tasa=?, subtotal=?, iva=?, total=?, costo=?, actualizado=? WHERE id=?`).bind(...campos, t, id).run();
    const q = await db.prepare("SELECT folio, token FROM cotizaciones WHERE id=?").bind(id).first();
    folio = q.folio; token = q.token;
  } else {
    const m = await db.prepare("SELECT max(folio) AS f FROM cotizaciones").first();
    const ini = await db.prepare("SELECT valor FROM meta WHERE clave='folio_inicial'").first();
    folio = Math.max((m && m.f) || 0, ini ? num(ini.valor) - 1 : 0) + 1;
    token = aleatorio(12);
    const r = await db.prepare(`INSERT INTO cotizaciones (tipo, cliente_id, dirigido, atencion, proyecto, fecha, renglones, notas,
      iva_tasa, subtotal, iva, total, costo, folio, token, estado, creado, actualizado) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'borrador',?,?)`)
      .bind(...campos, folio, token, t, t).run();
    id = r.meta.last_row_id;
  }
  // Catálogo de productos/conceptos: se aprende de cada cotización (precio y costo más recientes).
  const ops = [];
  for (const r of c.renglones) {
    if (!r.descripcion) continue;
    const ex = r.codigo
      ? await db.prepare("SELECT id FROM productos WHERE codigo=? AND tipo=?").bind(r.codigo, tipo).first()
      : await db.prepare("SELECT id FROM productos WHERE lower(descripcion)=lower(?) AND tipo=?").bind(r.descripcion, tipo).first();
    if (ex) ops.push(db.prepare("UPDATE productos SET descripcion=?, unidad=?, precio=?, costo=coalesce(?, costo), usos=usos+1, actualizado=? WHERE id=?")
      .bind(r.descripcion, r.unidad, r.precio, r.costo, t, ex.id));
    else ops.push(db.prepare("INSERT INTO productos (tipo, codigo, descripcion, unidad, precio, costo, usos, actualizado) VALUES (?,?,?,?,?,?,1,?)")
      .bind(tipo, r.codigo, r.descripcion, r.unidad, r.precio, r.costo, t));
  }
  if (clienteId) ops.push(db.prepare("UPDATE clientes SET etapa='cotizado', actualizado=? WHERE id=? AND etapa='prospecto'").bind(t, clienteId));
  if (ops.length) await db.batch(ops);
  return json({ ok: true, id, folio, token, cliente_id: clienteId });
}

async function cambiarEstado(env, id, b) {
  const estado = ["borrador", "enviada", "aceptada", "rechazada"].includes(b.estado) ? b.estado : null;
  if (!estado) return json({ error: "Estado no válido." }, 400);
  const t = ahora();
  const q = await env.DB.prepare("SELECT cliente_id, folio FROM cotizaciones WHERE id=?").bind(id).first();
  if (!q) return json({ error: "No existe." }, 404);
  const ops = [env.DB.prepare(`UPDATE cotizaciones SET estado=?,
      enviada = CASE WHEN ?='enviada' AND enviada IS NULL THEN ? ELSE enviada END,
      cerrada = CASE WHEN ? IN ('aceptada','rechazada') THEN ? ELSE NULL END, actualizado=? WHERE id=?`)
    .bind(estado, estado, t, estado, t, t, id)];
  if (q.cliente_id) {
    const txtEstado = { enviada: "Se envió", aceptada: "Aceptó", rechazada: "Rechazó", borrador: "Regresó a borrador" }[estado];
    ops.push(env.DB.prepare("INSERT INTO actividades (cliente_id, fecha, tipo, texto, creado) VALUES (?,?,?,?,?)")
      .bind(q.cliente_id, hoyMx(), "cotizacion", `${txtEstado} la cotización ${q.folio}`, t));
    if (estado === "aceptada") ops.push(env.DB.prepare("UPDATE clientes SET etapa='cliente', actualizado=? WHERE id=?").bind(t, q.cliente_id));
    // Al enviar, queda seguimiento automático en 3 días si no hay otro antes.
    if (estado === "enviada") {
      const en3 = new Date(Date.now() - 6 * 3600e3 + 3 * 864e5).toISOString().slice(0, 10);
      ops.push(env.DB.prepare("UPDATE clientes SET proximo=? WHERE id=? AND (proximo IS NULL OR proximo='' OR proximo > ?)").bind(en3, q.cliente_id, en3));
    }
  }
  await env.DB.batch(ops);
  return json({ ok: true });
}

// ---------- vista pública ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function verCotizacion(req, env, token, url) {
  const q = await env.DB.prepare("SELECT * FROM cotizaciones WHERE token=?").bind(token).first();
  if (!q) return new Response("Esta cotización no existe o ya no está disponible.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  // Se marca como vista solo si la abre alguien que no es admin.
  if (!q.vista && !(await sesion(req, env)) && !/bot|facebookexternalhit|whatsapp|preview/i.test(req.headers.get("user-agent") || "")) {
    await env.DB.prepare("UPDATE cotizaciones SET vista=? WHERE id=?").bind(ahora(), q.id).run();
  }
  const datos = { ...q, renglones: JSON.parse(q.renglones || "[]") };
  delete datos.costo; delete datos.token; delete datos.cliente_id;
  datos.renglones = datos.renglones.map(({ costo, ...r }) => r);
  const base = await env.ASSETS.fetch(new Request(new URL("/panel/ver.html", url)));
  let html = await base.text();
  const titulo = `Cotización ${q.folio} · AQ Ingeniería y Consultoría`;
  html = html.replace("<!--DATOS-->", `<script>window.COTIZACION=${JSON.stringify(datos).replace(/</g, "\\u003c")}</script>`)
    .replaceAll("{{TITULO}}", esc(titulo))
    .replaceAll("{{DESC}}", esc(`Para ${q.dirigido || "usted"}${q.proyecto ? " · " + q.proyecto : ""}. Total con IVA: $${Number(q.total).toLocaleString("es-MX", { minimumFractionDigits: 2 })}`));
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
}

// ---------- rutas ----------
export function esRutaPanel(path) {
  return path.startsWith("/api/") || path.startsWith("/c/");
}

export async function manejarPanel(req, env, url) {
  if (!env.DB) return json({ error: "Falta conectar la base de datos (binding DB)." }, 500);
  await preparar(env);
  const p = url.pathname, m = req.method;

  if (p.startsWith("/c/") && m === "GET") return verCotizacion(req, env, p.slice(3).replace(/\/$/, ""), url);
  if (p === "/api/acceso/codigo" && m === "POST") return pedirCodigo(req, env, url);
  if (p === "/api/acceso/entrar" && m === "POST") return entrar(req, env, url);
  if (p === "/api/acceso/salir" && m === "POST") {
    const tok = leerCookie(req, COOKIE);
    if (tok) await env.DB.prepare("DELETE FROM sesiones WHERE hash=?").bind(await sha256(tok)).run();
    return json({ ok: true }, 200, { "set-cookie": `${COOKIE}=; Path=/; Max-Age=0` });
  }

  const correo = await sesion(req, env);
  if (!correo) return json({ error: "Sin sesión" }, 401);
  if (m !== "GET" && (req.headers.get("origin") || url.origin) !== url.origin) return json({ error: "Origen no permitido" }, 403);
  const b = m === "POST" ? await req.json().catch(() => ({})) : {};
  let mm;

  if (p === "/api/yo") return json({ correo });
  if (p === "/api/datos" && m === "GET") return json(await todo(env));
  if (p === "/api/clientes" && m === "POST") return guardarCliente(env, b);
  if ((mm = p.match(/^\/api\/clientes\/(\d+)$/)) && m === "DELETE") {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM actividades WHERE cliente_id=?").bind(+mm[1]),
      env.DB.prepare("UPDATE cotizaciones SET cliente_id=NULL WHERE cliente_id=?").bind(+mm[1]),
      env.DB.prepare("DELETE FROM clientes WHERE id=?").bind(+mm[1]),
    ]);
    return json({ ok: true });
  }
  if (p === "/api/actividades" && m === "POST") return guardarActividad(env, b);
  if ((mm = p.match(/^\/api\/actividades\/(\d+)$/)) && m === "DELETE") {
    await env.DB.prepare("DELETE FROM actividades WHERE id=?").bind(+mm[1]).run();
    return json({ ok: true });
  }
  if (p === "/api/cotizaciones" && m === "POST") return guardarCotizacion(env, b);
  if ((mm = p.match(/^\/api\/cotizaciones\/(\d+)\/estado$/)) && m === "POST") return cambiarEstado(env, +mm[1], b);
  if ((mm = p.match(/^\/api\/cotizaciones\/(\d+)\/folio$/)) && m === "POST") {
    // Cambiar el número de una cotización (para empatar con el consecutivo de Álvaro). La liga /c/<token> no cambia.
    const folio = Math.trunc(num(b.folio));
    if (!(folio > 0 && folio < 1e7)) return json({ error: "Número no válido." }, 400);
    const otra = await env.DB.prepare("SELECT id FROM cotizaciones WHERE folio=? AND id<>?").bind(folio, +mm[1]).first();
    if (otra) return json({ error: `Ya existe una cotización con el No. ${folio}.` }, 409);
    await env.DB.prepare("UPDATE cotizaciones SET folio=?, actualizado=? WHERE id=?").bind(folio, ahora(), +mm[1]).run();
    return json({ ok: true, folio });
  }
  if ((mm = p.match(/^\/api\/cotizaciones\/(\d+)$/)) && m === "DELETE") {
    await env.DB.prepare("DELETE FROM cotizaciones WHERE id=?").bind(+mm[1]).run();
    return json({ ok: true });
  }
  if (p === "/api/productos" && m === "POST") {
    const d = txt(b.descripcion, 400);
    if (!d) return json({ error: "Falta la descripción." }, 400);
    const v = [b.tipo === "trabajos" ? "trabajos" : "equipo", txt(b.codigo, 40), d, txt(b.unidad, 20), num(b.precio), b.costo === "" || b.costo == null ? null : num(b.costo), ahora()];
    if (b.id) await env.DB.prepare("UPDATE productos SET tipo=?, codigo=?, descripcion=?, unidad=?, precio=?, costo=?, actualizado=? WHERE id=?").bind(...v, num(b.id)).run();
    else await env.DB.prepare("INSERT INTO productos (tipo, codigo, descripcion, unidad, precio, costo, actualizado) VALUES (?,?,?,?,?,?,?)").bind(...v).run();
    return json({ ok: true });
  }
  if ((mm = p.match(/^\/api\/productos\/(\d+)$/)) && m === "DELETE") {
    await env.DB.prepare("DELETE FROM productos WHERE id=?").bind(+mm[1]).run();
    return json({ ok: true });
  }
  if (p === "/api/ajustes" && m === "POST") {
    const ops = [];
    for (const k of ["notas_equipo", "notas_trabajos", "folio_inicial"]) {
      if (b[k] !== undefined) ops.push(env.DB.prepare("INSERT OR REPLACE INTO meta (clave, valor) VALUES (?,?)").bind(k, txt(b[k], 4000)));
    }
    if (ops.length) await env.DB.batch(ops);
    return json({ ok: true });
  }
  return json({ error: "No encontrado" }, 404);
}
