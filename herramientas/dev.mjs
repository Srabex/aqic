// Servidor local para probar el sitio y el panel sin Cloudflare.
// Simula D1 con node:sqlite y los assets con public/. Uso: node herramientas/dev.mjs [puerto]
// Códigos de acceso: con MODO_LOCAL=1 el código sale en la respuesta (solo en localhost).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import worker from "../src/worker.js";

const R = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PUERTO = +process.argv[2] || 8787;
const sqlite = new DatabaseSync(process.env.DB_ARCHIVO || ":memory:");

class Stmt {
  constructor(sql, args = []) { this.sql = sql; this.args = args; }
  bind(...a) { return new Stmt(this.sql, a.map((v) => (v === undefined ? null : v))); }
  first() { return Promise.resolve(sqlite.prepare(this.sql).get(...this.args) ?? null); }
  all() { return Promise.resolve({ results: sqlite.prepare(this.sql).all(...this.args) }); }
  run() { const r = sqlite.prepare(this.sql).run(...this.args); return Promise.resolve({ meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }); }
  _ejecuta() { return /^\s*(select|with)/i.test(this.sql) ? { results: sqlite.prepare(this.sql).all(...this.args) } : (sqlite.prepare(this.sql).run(...this.args), { results: [] }); }
}
const DB = {
  prepare: (sql) => new Stmt(sql),
  batch: async (ss) => { sqlite.exec("BEGIN"); try { const r = ss.map((s) => s._ejecuta()); sqlite.exec("COMMIT"); return r; } catch (e) { sqlite.exec("ROLLBACK"); throw e; } },
};
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".json": "application/json", ".txt": "text/plain", ".xml": "application/xml", ".webmanifest": "application/manifest+json" };
const ASSETS = {
  async fetch(req) {
    const u = new URL(req.url);
    let p = decodeURIComponent(u.pathname);
    if (p.endsWith("/")) p += "index.html";
    let f = path.join(R, "public", p);
    if (!fs.existsSync(f) && fs.existsSync(f + "/index.html")) f += "/index.html";
    if (!fs.existsSync(f) && fs.existsSync(f + ".html")) f += ".html";
    if (!f.startsWith(path.join(R, "public")) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return new Response("No encontrado", { status: 404 });
    return new Response(fs.readFileSync(f), { headers: { "content-type": TIPOS[path.extname(f)] || "application/octet-stream" } });
  },
};
const env = { DB, ASSETS, DOMINIO: "aqic.mx", MODO_LOCAL: "1", ADMIN_EMAILS: "gerencia@aqic.mx,hola@asesorsebas.com" };

http.createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const url = `http://${req.headers.host}${req.url}`;
  const r = await worker.fetch(new Request(url, { method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks), redirect: "manual" }), env);
  const h = {};
  r.headers.forEach((v, k) => (h[k] = v));
  res.writeHead(r.status, h);
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(PUERTO, () => console.log("http://localhost:" + PUERTO));
