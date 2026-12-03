// Panel AQIC: cotizador (equipo / trabajos) + mini CRM. Sin dependencias.
(function () {
  "use strict";
  const H = window.AQHoja;
  const { dinero, esc } = H;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const vista = $("#vista");
  let D = null;          // datos del servidor
  let ed = null;         // cotización en edición
  let sucio = false;     // cambios sin guardar en el editor

  const ETAPAS = { prospecto: "Prospecto", cotizado: "Cotizado", cliente: "Cliente", perdido: "Perdido" };
  const ESTADOS = { borrador: "Borrador", enviada: "Enviada", aceptada: "Aceptada", rechazada: "Rechazada" };
  const TIPOS_ACT = { whatsapp: "WhatsApp", llamada: "Llamada", visita: "Visita", correo: "Correo", nota: "Nota", cotizacion: "Cotización" };
  const UNIDADES = { equipo: ["PZA", "JGO", "KIT", "SERV"], trabajos: ["m2", "m3", "ml", "Pza", "m3-km", "kg", "lote", "jornada", "SERV"] };

  // ---------- utilidades ----------
  async function api(path, opts = {}) {
    const r = await fetch(path, {
      method: opts.method || (opts.body ? "POST" : "GET"),
      headers: opts.body ? { "content-type": "application/json" } : {},
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      credentials: "same-origin",
    });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && !path.startsWith("/api/acceso")) { mostrarAcceso(); throw new Error("Sin sesión"); }
    if (!r.ok) throw new Error(j.error || "Error " + r.status);
    return j;
  }
  function aviso(t, error) {
    const a = $("#aviso");
    a.textContent = t; a.className = "aviso" + (error ? " error" : ""); a.hidden = false;
    clearTimeout(aviso.t); aviso.t = setTimeout(() => (a.hidden = true), error ? 5000 : 2600);
  }
  const num = (v) => { const n = Number(String(v ?? "").replace(/[$,\s]/g, "")); return Number.isFinite(n) ? n : 0; };
  const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  const hoy = () => D ? D.hoy : new Date().toISOString().slice(0, 10);
  const sumaDias = (f, d) => { const x = new Date(f + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
  const difDias = (a, b) => Math.round((new Date(a + "T12:00:00Z") - new Date(b + "T12:00:00Z")) / 864e5);
  const fCorta = (f) => { if (!f) return ""; const [a, m, d] = f.slice(0, 10).split("-").map(Number); return `${d} ${["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"][m - 1]}${a !== +hoy().slice(0, 4) ? " " + a : ""}`; };
  const telWa = (t) => { let d = String(t || "").replace(/\D/g, ""); if (d.length === 10) d = "52" + d; return d; };
  const cliente = (id) => D.clientes.find((c) => c.id === +id);
  const opcion = (obj, sel) => Object.entries(obj).map(([k, v]) => `<option value="${k}"${k === sel ? " selected" : ""}>${v}</option>`).join("");
  function etiquetaProximo(f) {
    if (!f) return "";
    const d = difDias(f, hoy());
    if (d < 0) return `<span class="chip chip-rojo">Seguimiento vencido (${-d} d)</span>`;
    if (d === 0) return `<span class="chip chip-rojo">Seguimiento hoy</span>`;
    if (d === 1) return `<span class="chip">Seguimiento mañana</span>`;
    return `<span class="chip">Seguimiento ${fCorta(f)}</span>`;
  }
  // Descuento: "10%" = 10 % del precio; "142" = $142 por pieza.
  function descuentoDe(txt, precio) {
    const s = String(txt ?? "").trim();
    if (!s) return 0;
    if (s.endsWith("%")) return r2(num(precio) * num(s.slice(0, -1)) / 100);
    return num(s);
  }
  function calcular(q) {
    let subtotal = 0, costo = 0, conCosto = true;
    const rs = q.renglones.map((r) => {
      const cantidad = num(r.cantidad), precio = num(r.precio);
      const descuento = q.tipo === "equipo" ? descuentoDe(r.dtxt, precio) : 0;
      const exacto = cantidad * (precio - descuento);
      const importe = r2(exacto);
      if (r.costo === "" || r.costo == null) conCosto = false; else costo += cantidad * num(r.costo);
      subtotal += exacto;
      return { ...r, cantidad, precio, descuento, importe };
    });
    subtotal = r2(subtotal);
    const tasa = num(q.iva_tasa);
    const iva = r2(subtotal * tasa / 100);
    const util = rs.length && conCosto ? r2(subtotal - costo) : null;
    return { renglones: rs, subtotal, iva, total: r2(subtotal + iva), costo: rs.length && conCosto ? r2(costo) : null, util };
  }

  // ---------- acceso ----------
  function mostrarAcceso() {
    $("#app").hidden = true; $("#acceso").hidden = false;
    $("#f-correo").hidden = false; $("#f-codigo").hidden = true;
  }
  $("#f-correo").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, correo = f.correo.value.trim().toLowerCase(), msg = $(".msg", f), btn = $("button", f);
    btn.disabled = true; msg.textContent = "Mandando…";
    try {
      const r = await api("/api/acceso/codigo", { body: { correo } });
      localStorage.setItem("aq_correo", correo);
      $("#a-correo").textContent = correo;
      f.hidden = true; $("#f-codigo").hidden = false; $("#f-codigo").codigo.focus();
      if (r.codigo) $("#f-codigo").codigo.value = r.codigo; // solo en pruebas locales
      msg.textContent = "";
    } catch (err) { msg.textContent = err.message; }
    btn.disabled = false;
  });
  $("#f-codigo").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, msg = $(".msg", f), btn = $("button", f);
    btn.disabled = true; msg.textContent = "Entrando…";
    try {
      await api("/api/acceso/entrar", { body: { correo: $("#a-correo").textContent, codigo: f.codigo.value } });
      msg.textContent = ""; f.codigo.value = "";
      await arrancar();
    } catch (err) { msg.textContent = err.message; }
    btn.disabled = false;
  });
  $("#otro-correo").onclick = () => { $("#f-codigo").hidden = true; $("#f-correo").hidden = false; };
  try { $("#f-correo").correo.value = localStorage.getItem("aq_correo") || ""; } catch (_) {}
  $("#salir").onclick = async () => {
    if (!confirm("¿Cerrar sesión en este dispositivo?")) return;
    await api("/api/acceso/salir", { body: {} }).catch(() => {});
    mostrarAcceso();
  };

  async function recargar() { D = await api("/api/datos"); }
  async function arrancar() {
    try { await recargar(); } catch (e) { if (e.message !== "Sin sesión") { vista.innerHTML = `<p class="vacio">${esc(e.message)}</p>`; $("#app").hidden = false; } return; }
    $("#acceso").hidden = true; $("#app").hidden = false;
    ruta();
  }

  // ---------- rutas ----------
  window.addEventListener("hashchange", () => { if (D) ruta(); });
  window.addEventListener("beforeunload", (e) => { if (sucio) { e.preventDefault(); e.returnValue = ""; } });
  let hashPrevio = location.hash;
  function ruta() {
    if (sucio && !location.hash.startsWith("#cotizacion") && !location.hash.startsWith("#nueva")) {
      if (!confirm("Tienes cambios sin guardar en la cotización. ¿Salir sin guardar?")) { history.replaceState(null, "", hashPrevio); return; }
      sucio = false;
    }
    hashPrevio = location.hash;
    const [v, arg] = (location.hash.slice(1) || "inicio").split("/");
    const base = { cotizacion: "cotizaciones", nueva: "cotizaciones", cliente: "clientes" }[v] || v;
    $$("#tabs a").forEach((a) => a.classList.toggle("activo", a.dataset.v === base));
    window.scrollTo(0, 0);
    if (v === "cotizaciones") return verCotizaciones();
    if (v === "cotizacion") return editor(D.cotizaciones.find((q) => q.id === +arg));
    if (v === "nueva") { const [tipo, cl] = (arg || "equipo").split("-"); return editor(null, tipo, cl); }
    if (v === "clientes") return verClientes();
    if (v === "cliente") return verCliente(+arg);
    if (v === "catalogo") return verCatalogo();
    return verInicio();
  }
  const ir = (h) => { if (location.hash === h) ruta(); else location.hash = h; };

  // ---------- inicio ----------
  function verInicio() {
    const h = hoy(), mes = h.slice(0, 7);
    const qs = D.cotizaciones;
    const delMes = qs.filter((q) => (q.fecha || "").startsWith(mes) && q.estado !== "borrador");
    const ganadas = qs.filter((q) => q.estado === "aceptada" && (q.cerrada || "").slice(0, 7) === mes);
    const cerradas = qs.filter((q) => q.estado === "aceptada" || q.estado === "rechazada");
    const tasa = cerradas.length ? Math.round(100 * cerradas.filter((q) => q.estado === "aceptada").length / cerradas.length) : null;
    const util = ganadas.reduce((s, q) => s + (q.costo != null ? q.subtotal - q.costo : 0), 0);
    const seg = D.clientes.filter((c) => c.proximo && c.proximo <= h).sort((a, b) => a.proximo.localeCompare(b.proximo));
    const abiertas = qs.filter((q) => q.estado === "enviada").sort((a, b) => (a.enviada || a.fecha).localeCompare(b.enviada || b.fecha));
    const borradores = qs.filter((q) => q.estado === "borrador");
    const nombreMes = new Date(h + "T12:00:00Z").toLocaleDateString("es-MX", { month: "long", timeZone: "UTC" });

    vista.innerHTML = `
      <div class="acciones-top">
        <a class="btn btn-rojo" href="#nueva/equipo">+ Cotizar equipo</a>
        <a class="btn btn-oscuro" href="#nueva/trabajos">+ Cotizar trabajos</a>
        <button class="btn btn-linea" id="nuevo-cliente">+ Cliente</button>
      </div>
      <section class="kpis">
        <div class="kpi"><span>Cotizado en ${nombreMes}</span><b>${dinero(delMes.reduce((s, q) => s + q.subtotal, 0))}</b><small>${delMes.length} cotizaciones · sin IVA</small></div>
        <div class="kpi"><span>Vendido en ${nombreMes}</span><b>${dinero(ganadas.reduce((s, q) => s + q.subtotal, 0))}</b><small>${ganadas.length} aceptadas · sin IVA</small></div>
        <div class="kpi"><span>Utilidad estimada</span><b>${dinero(util)}</b><small>de lo vendido con costo capturado</small></div>
        <div class="kpi"><span>Tasa de cierre</span><b>${tasa == null ? "—" : tasa + "%"}</b><small>${cerradas.length} cotizaciones cerradas</small></div>
      </section>
      <section class="bloque">
        <h2>Para hoy <small>${seg.length}</small></h2>
        ${seg.length ? `<ul class="lista">${seg.map((c) => `
          <li class="fila">
            <a href="#cliente/${c.id}" class="fila-txt"><b>${esc(c.empresa)}</b><span>${esc(c.contacto || "")}</span>${etiquetaProximo(c.proximo)}</a>
            <div class="fila-btns">
              ${c.telefono ? `<a class="btn btn-wa btn-chico" target="_blank" rel="noopener" href="https://wa.me/${telWa(c.telefono)}">WhatsApp</a>` : ""}
              <button class="btn btn-linea btn-chico" data-seg="${c.id}">Registrar</button>
            </div>
          </li>`).join("")}</ul>` : `<p class="vacio">Sin seguimientos pendientes. Al mandar una cotización se agenda uno a 3 días.</p>`}
      </section>
      <section class="bloque">
        <h2>Cotizaciones por cerrar <small>${abiertas.length}</small></h2>
        ${abiertas.length ? `<ul class="lista">${abiertas.map(filaCotizacion).join("")}</ul>` : `<p class="vacio">No hay cotizaciones enviadas esperando respuesta.</p>`}
      </section>
      ${borradores.length ? `<section class="bloque"><h2>Borradores <small>${borradores.length}</small></h2><ul class="lista">${borradores.map(filaCotizacion).join("")}</ul></section>` : ""}
    `;
    $("#nuevo-cliente").onclick = () => modalCliente();
    $$("[data-seg]").forEach((b) => (b.onclick = () => modalSeguimiento(+b.dataset.seg)));
  }

  function filaCotizacion(q) {
    const dias = q.enviada && q.estado === "enviada" ? difDias(hoy(), q.enviada.slice(0, 10)) : null;
    return `<li class="fila">
      <a href="#cotizacion/${q.id}" class="fila-txt">
        <b>No. ${q.folio} · ${esc(q.dirigido || "Sin cliente")}</b>
        <span>${q.tipo === "equipo" ? "Equipo" : "Trabajos"}${q.proyecto ? " · " + esc(q.proyecto) : ""} · ${fCorta(q.fecha)}</span>
        <span class="chips"><span class="chip est-${q.estado}">${ESTADOS[q.estado]}</span>${dias != null ? `<span class="chip">${dias === 0 ? "enviada hoy" : `hace ${dias} d`}</span>` : ""}${q.vista ? `<span class="chip chip-verde">La abrió ✓</span>` : ""}</span>
      </a>
      <b class="fila-monto">${dinero(q.total)}</b>
    </li>`;
  }

  // ---------- lista de cotizaciones ----------
  let filtroQ = { texto: "", estado: "", tipo: "" };
  function verCotizaciones() {
    vista.innerHTML = `
      <div class="cab-vista"><h1>Cotizaciones</h1>
        <div class="acciones-top"><a class="btn btn-rojo" href="#nueva/equipo">+ Equipo</a><a class="btn btn-oscuro" href="#nueva/trabajos">+ Trabajos</a></div></div>
      <div class="filtros">
        <input type="search" id="q-texto" placeholder="Buscar cliente, folio, obra o producto" value="${esc(filtroQ.texto)}">
        <select id="q-estado"><option value="">Todos los estados</option>${opcion(ESTADOS, filtroQ.estado)}</select>
        <select id="q-tipo"><option value="">Equipo y trabajos</option>${opcion({ equipo: "Equipo", trabajos: "Trabajos" }, filtroQ.tipo)}</select>
      </div>
      <ul class="lista" id="q-lista"></ul>`;
    const pinta = () => {
      const t = filtroQ.texto.toLowerCase();
      const qs = D.cotizaciones.filter((q) => (!filtroQ.estado || q.estado === filtroQ.estado) && (!filtroQ.tipo || q.tipo === filtroQ.tipo) &&
        (!t || [q.folio, q.dirigido, q.atencion, q.proyecto, ...q.renglones.map((r) => r.descripcion + " " + r.codigo)].join(" ").toLowerCase().includes(t)));
      $("#q-lista").innerHTML = qs.length ? qs.map(filaCotizacion).join("") : `<p class="vacio">No hay cotizaciones con ese filtro.</p>`;
    };
    $("#q-texto").oninput = (e) => { filtroQ.texto = e.target.value; pinta(); };
    $("#q-estado").onchange = (e) => { filtroQ.estado = e.target.value; pinta(); };
    $("#q-tipo").onchange = (e) => { filtroQ.tipo = e.target.value; pinta(); };
    pinta();
  }

  // ---------- editor de cotización ----------
  function nuevaBase(tipo, clienteId) {
    const c = clienteId ? cliente(clienteId) : null;
    return {
      id: null, folio: null, tipo, estado: "borrador", cliente_id: c ? c.id : null, dirigido: c ? c.empresa : "", atencion: c ? c.contacto || "" : "",
      proyecto: "", fecha: hoy(), iva_tasa: 16, notas: D.ajustes["notas_" + tipo] || "", renglones: [],
    };
  }
  function editor(q, tipo = "equipo", clienteId) {
    if (q) {
      ed = JSON.parse(JSON.stringify(q));
      ed.renglones = ed.renglones.map((r) => ({ ...r, dtxt: r.descuento ? String(r.descuento) : "", costo: r.costo ?? "" }));
    } else if (location.hash.startsWith("#cotizacion")) {
      vista.innerHTML = `<p class="vacio">Esa cotización ya no existe. <a href="#cotizaciones">Ver todas</a></p>`; return;
    } else {
      ed = nuevaBase(tipo === "trabajos" ? "trabajos" : "equipo", clienteId);
      ed.renglones.push(renglonVacio());
    }
    sucio = false;
    pintarEditor();
  }
  const renglonVacio = () => ({ codigo: "", descripcion: "", unidad: ed && ed.tipo === "trabajos" ? "m2" : "PZA", cantidad: 1, precio: "", dtxt: "", costo: "" });

  function pintarEditor() {
    const q = ed, eq = q.tipo === "equipo";
    vista.innerHTML = `
      <div class="cab-vista">
        <h1>${q.id ? `Cotización No. ${q.folio}` : "Nueva cotización"} <span class="chip est-${q.estado}">${ESTADOS[q.estado]}</span>${q.id ? ` <button type="button" class="btn-texto" id="b-folio">Cambiar No.</button>` : ""}</h1>
        <a href="#cotizaciones" class="btn-texto">← Volver</a>
      </div>
      ${q.vista ? `<p class="nota-ok">El cliente abrió la liga el ${fCorta(q.vista)}.</p>` : ""}
      <form id="f-cot" class="editor" autocomplete="off">
        <div class="segmento" role="radiogroup">
          <button type="button" data-tipo="equipo" class="${eq ? "sel" : ""}">Equipo y refacciones</button>
          <button type="button" data-tipo="trabajos" class="${!eq ? "sel" : ""}">Trabajos de obra</button>
        </div>
        <div class="rejilla">
          <label class="ancho2">Dirigido a (cliente)<input name="dirigido" list="dl-clientes" required value="${esc(q.dirigido)}" placeholder="Empresa o persona"></label>
          <label>Atención<input name="atencion" value="${esc(q.atencion)}" placeholder="Nombre del contacto"></label>
          <label>${eq ? "Referencia" : "Obra / proyecto"}<input name="proyecto" value="${esc(q.proyecto)}" placeholder="${eq ? "Opcional" : "Ej. Trivista"}"></label>
          <label>Fecha<input type="date" name="fecha" value="${esc(q.fecha)}" required></label>
          <label>IVA<select name="iva_tasa">${[16, 8, 0].map((t) => `<option value="${t}"${+q.iva_tasa === t ? " selected" : ""}>${t}%${t === 8 ? " (frontera)" : ""}</option>`).join("")}</select></label>
        </div>
        <datalist id="dl-clientes">${D.clientes.map((c) => `<option value="${esc(c.empresa)}">`).join("")}</datalist>

        <div class="buscador">
          <label>Agregar del catálogo<input type="search" id="buscar-prod" placeholder="${eq ? "Busca modelo, código o refacción (ej. LT 6005, filtro, K 970)" : "Busca concepto (ej. excavación, demolición)"}"></label>
          <ul id="sugerencias" class="sugerencias" hidden></ul>
        </div>

        <div class="renglones ${eq ? "r-equipo" : "r-trabajos"}" id="renglones"></div>
        <div class="barra-acciones">
          <button type="button" class="btn btn-linea btn-chico" id="mas-renglon">+ Renglón en blanco</button>
          <button type="button" class="btn btn-linea btn-chico" id="b-pegar">Pegar desde Excel</button>
        </div>

        <div class="totales-editor" id="totales"></div>

        <label>Notas (una por línea)<textarea name="notas" rows="${Math.max(3, (q.notas || "").split("\n").length + 1)}">${esc(q.notas)}</textarea></label>

        <div class="barra-acciones">
          <button class="btn btn-rojo" type="submit">Guardar</button>
          <button class="btn btn-linea" type="button" id="b-ver">Ver / PDF</button>
          <button class="btn btn-wa" type="button" id="b-wa">Enviar por WhatsApp</button>
        </div>
        ${q.id ? `
        <div class="barra-acciones secundaria">
          <button class="btn btn-linea btn-chico" type="button" id="b-liga">Copiar liga</button>
          ${q.estado !== "aceptada" ? `<button class="btn btn-verde btn-chico" type="button" data-estado="aceptada">Marcar aceptada</button>` : ""}
          ${q.estado !== "rechazada" ? `<button class="btn btn-linea btn-chico" type="button" data-estado="rechazada">Marcar rechazada</button>` : ""}
          ${q.estado !== "borrador" && q.estado !== "enviada" ? `<button class="btn btn-linea btn-chico" type="button" data-estado="enviada">Regresar a enviada</button>` : ""}
          <button class="btn btn-linea btn-chico" type="button" id="b-dup">Duplicar</button>
          <button class="btn-texto peligro" type="button" id="b-borrar">Eliminar</button>
        </div>` : ""}
      </form>`;
    pintarRenglones();
    const f = $("#f-cot");
    f.addEventListener("input", (e) => {
      sucio = true;
      if (["dirigido", "atencion", "proyecto", "fecha", "notas", "iva_tasa"].includes(e.target.name)) ed[e.target.name] = e.target.value;
      if (e.target.name === "dirigido") {
        const c = D.clientes.find((x) => x.empresa.toLowerCase() === e.target.value.trim().toLowerCase());
        ed.cliente_id = c ? c.id : null;
        if (c && !f.atencion.value && c.contacto) { f.atencion.value = c.contacto; ed.atencion = c.contacto; }
      }
      if (e.target.name === "iva_tasa") pintarTotales();
    });
    f.iva_tasa.onchange = () => { ed.iva_tasa = +f.iva_tasa.value; sucio = true; pintarTotales(); };
    $$("[data-tipo]", f).forEach((b) => (b.onclick = () => {
      if (b.dataset.tipo === ed.tipo) return;
      const vacias = ed.renglones.every((r) => !r.descripcion);
      if (!vacias && !confirm("¿Cambiar el tipo? Los renglones se quedan, pero cambian las columnas.")) return;
      if ((ed.notas || "") === (D.ajustes["notas_" + ed.tipo] || "")) ed.notas = D.ajustes["notas_" + b.dataset.tipo] || "";
      ed.tipo = b.dataset.tipo; sucio = true; pintarEditor();
    }));
    $("#mas-renglon").onclick = () => { ed.renglones.push(renglonVacio()); sucio = true; pintarRenglones(); $$("#renglones .renglon").pop().querySelector("[data-k=descripcion]").focus(); };
    buscadorProductos();
    $("#b-pegar").onclick = () => modalPegar("");
    const bf = $("#b-folio");
    if (bf) bf.onclick = async () => {
      const v = prompt(`Nuevo número para la cotización No. ${ed.folio}:`, ed.folio);
      if (v === null) return;
      const n = parseInt(String(v).replace(/\D/g, ""), 10);
      if (!n || n === ed.folio) return;
      if (sucio && !(await guardar(true))) return;
      try {
        await api(`/api/cotizaciones/${ed.id}/folio`, { body: { folio: n } });
        ed.folio = n; await recargar(); pintarEditor(); aviso(`Ahora es la cotización No. ${n}`);
      } catch (e) { aviso(e.message, true); }
    };
    // Si pegan varias celdas de Excel directo en un renglón, abre la ventana de pegar.
    $("#renglones").addEventListener("paste", (e) => {
      const t = (e.clipboardData || window.clipboardData).getData("text");
      if (t && /\t/.test(t)) { e.preventDefault(); modalPegar(t); }
    });
    f.addEventListener("submit", async (e) => { e.preventDefault(); await guardar(); });
    $("#b-ver").onclick = () => verHoja();
    $("#b-wa").onclick = () => enviarWhatsApp();
    if (q.id) {
      $("#b-liga").onclick = async () => { await copiar(location.origin + "/c/" + ed.token); aviso("Liga copiada"); };
      $("#b-dup").onclick = () => {
        if (sucio && !confirm("Hay cambios sin guardar. ¿Duplicar de todos modos?")) return;
        const copia = { ...JSON.parse(JSON.stringify(ed)), id: null, folio: null, estado: "borrador", fecha: hoy(), token: null, vista: null, enviada: null, cerrada: null };
        ed = copia; sucio = true; history.replaceState(null, "", "#nueva/" + ed.tipo); hashPrevio = location.hash; pintarEditor(); aviso("Copia lista: cambia lo necesario y guarda");
      };
      $("#b-borrar").onclick = async () => {
        if (!confirm(`¿Eliminar la cotización No. ${ed.folio}? No se puede deshacer.`)) return;
        await api("/api/cotizaciones/" + ed.id, { method: "DELETE" }); sucio = false; await recargar(); aviso("Cotización eliminada"); ir("#cotizaciones");
      };
      $$("[data-estado]", f).forEach((b) => (b.onclick = async () => {
        if (sucio && !(await guardar(true))) return;
        await api(`/api/cotizaciones/${ed.id}/estado`, { body: { estado: b.dataset.estado } });
        await recargar(); aviso("Listo: " + ESTADOS[b.dataset.estado]);
        editor(D.cotizaciones.find((x) => x.id === ed.id));
      }));
    }
  }

  function pintarRenglones() {
    const eq = ed.tipo === "equipo";
    const cont = $("#renglones");
    cont.innerHTML = `
      <div class="renglon cab" aria-hidden="true">
        <span>#</span>${eq ? "<span>Código</span>" : ""}<span>Descripción</span><span>Un.</span><span>Cant.</span><span>P.U.</span>${eq ? "<span>Desc.</span>" : ""}<span>Costo</span><span>Importe</span><span></span>
      </div>
      ${ed.renglones.map((r, i) => `
      <div class="renglon" data-i="${i}">
        <span class="r-num">${i + 1}</span>
        ${eq ? `<label class="r-cod"><i>Código</i><input data-k="codigo" value="${esc(r.codigo)}" inputmode="numeric"></label>` : ""}
        <label class="r-desc"><i>Descripción</i><textarea data-k="descripcion" rows="1">${esc(r.descripcion)}</textarea></label>
        <label class="r-un"><i>Unidad</i><input data-k="unidad" value="${esc(r.unidad)}" list="dl-un"></label>
        <label class="r-cant"><i>Cant.</i><input data-k="cantidad" value="${esc(r.cantidad)}" inputmode="decimal"></label>
        <label class="r-pu"><i>P.U. $</i><input data-k="precio" value="${esc(r.precio)}" inputmode="decimal"></label>
        ${eq ? `<label class="r-desc2"><i>Desc. ($ o %)</i><input data-k="dtxt" value="${esc(r.dtxt)}" placeholder="0"></label>` : ""}
        <label class="r-costo"><i>Costo $ <small>(interno)</small></i><input data-k="costo" value="${esc(r.costo)}" inputmode="decimal" placeholder="—"></label>
        <span class="r-imp" data-imp></span>
        <span class="r-btns">
          <button type="button" class="ico" data-sube title="Subir">↑</button>
          <button type="button" class="ico peligro" data-quita title="Quitar renglón">✕</button>
        </span>
      </div>`).join("")}
      <datalist id="dl-un">${UNIDADES[ed.tipo].map((u) => `<option value="${u}">`).join("")}</datalist>`;
    $$(".renglon[data-i]", cont).forEach((row) => {
      const i = +row.dataset.i;
      row.addEventListener("input", (e) => {
        const k = e.target.dataset.k; if (!k) return;
        ed.renglones[i][k] = e.target.value; sucio = true;
        if (k === "descripcion") autoAlto(e.target);
        pintarTotales();
      });
      $("[data-quita]", row).onclick = () => { ed.renglones.splice(i, 1); if (!ed.renglones.length) ed.renglones.push(renglonVacio()); sucio = true; pintarRenglones(); };
      $("[data-sube]", row).onclick = () => { if (!i) return; [ed.renglones[i - 1], ed.renglones[i]] = [ed.renglones[i], ed.renglones[i - 1]]; sucio = true; pintarRenglones(); };
    });
    $$("textarea[data-k=descripcion]", cont).forEach(autoAlto);
    pintarTotales();
  }
  function autoAlto(t) { t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px"; }

  function pintarTotales() {
    const c = calcular(ed);
    $$(".renglon[data-i]").forEach((row) => {
      const r = c.renglones[+row.dataset.i];
      const pct = ed.tipo === "equipo" && r.descuento && r.precio ? ` <small>−${r2(100 * r.descuento / r.precio)}%</small>` : "";
      $("[data-imp]", row).innerHTML = dinero(r.importe) + pct;
    });
    $("#totales").innerHTML = `
      <div class="t-cliente">
        <div><span>Subtotal</span><b>${dinero(c.subtotal)}</b></div>
        <div><span>IVA ${ed.iva_tasa}%</span><b>${dinero(c.iva)}</b></div>
        <div class="t-total"><span>Total</span><b>${dinero(c.total)}</b></div>
      </div>
      <div class="t-interno">
        <span class="t-tit">Solo tú lo ves</span>
        ${c.util != null
          ? `<div><span>Costo</span><b>${dinero(c.costo)}</b></div><div><span>Utilidad</span><b class="${c.util < 0 ? "neg" : "pos"}">${dinero(c.util)}</b></div><div><span>Margen</span><b>${c.subtotal ? Math.round(100 * c.util / c.subtotal) : 0}%</b></div>`
          : `<p>Captura el costo de cada renglón para ver tu utilidad y margen.</p>`}
      </div>`;
  }

  function buscadorProductos() {
    const inp = $("#buscar-prod"), ul = $("#sugerencias");
    const cierra = () => { ul.hidden = true; ul.innerHTML = ""; };
    inp.oninput = () => {
      const t = inp.value.trim().toLowerCase();
      if (t.length < 2) return cierra();
      const palabras = t.split(/\s+/);
      const coincide = (s) => palabras.every((p) => s.toLowerCase().includes(p));
      const propios = D.productos.filter((p) => p.tipo === ed.tipo && coincide(`${p.codigo} ${p.descripcion}`)).slice(0, 8)
        .map((p) => ({ codigo: p.codigo || "", descripcion: p.descripcion, unidad: p.unidad, precio: p.precio ?? "", costo: p.costo ?? "", extra: p.precio ? dinero(p.precio) : "" }));
      const linea = ed.tipo === "equipo" ? (window.CATALOGO || []).filter((m) => coincide(`${m.m} ${m.c} ${m.t}`)).slice(0, 6)
        .map((m) => ({ codigo: "", descripcion: `Husqvarna ${m.m}${m.t ? " · " + m.t : ""}`, unidad: "PZA", precio: "", costo: "", extra: "Línea Husqvarna · sin precio" })) : [];
      const todos = [...propios, ...linea];
      ul.innerHTML = todos.length
        ? todos.map((p, i) => `<li><button type="button" data-s="${i}"><b>${esc(p.descripcion)}</b><span>${esc(p.codigo)} ${esc(p.extra)}</span></button></li>`).join("")
        : `<li class="vacio-s">Sin resultados. Usa “+ Renglón en blanco” y se guardará en tu catálogo.</li>`;
      ul.hidden = false;
      $$("[data-s]", ul).forEach((b) => (b.onclick = () => {
        const p = todos[+b.dataset.s];
        const vacio = ed.renglones.findIndex((r) => !r.descripcion && !r.precio);
        const r = { codigo: p.codigo, descripcion: p.descripcion, unidad: p.unidad || (ed.tipo === "equipo" ? "PZA" : "m2"), cantidad: 1, precio: p.precio, dtxt: "", costo: p.costo };
        if (vacio >= 0) ed.renglones[vacio] = r; else ed.renglones.push(r);
        sucio = true; inp.value = ""; cierra(); pintarRenglones();
        const fila = $$("#renglones .renglon[data-i]")[vacio >= 0 ? vacio : ed.renglones.length - 1];
        const foco = fila && $(p.precio === "" ? "[data-k=precio]" : "[data-k=cantidad]", fila);
        if (foco) { foco.focus(); foco.select(); }
      }));
    };
    inp.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); const b = $("[data-s]", ul); if (b) b.click(); } if (e.key === "Escape") cierra(); };
    document.addEventListener("click", (e) => { if (!e.target.closest(".buscador")) cierra(); }, { once: false });
  }

  // ---------- pegar desde Excel ----------
  function modalPegar(texto) {
    const P = window.AQPegar;
    let lectura = null;
    abrirModal(`
      <div class="modal-cab"><b>Pegar desde Excel</b><button class="btn btn-linea btn-chico" data-cerrar>Cerrar</button></div>
      <p class="ayuda">En Excel selecciona los renglones (con o sin encabezados), copia (Ctrl+C / ⌘C) y pégalos aquí. Revisa abajo qué es cada columna; si algo no cuadra, cámbialo en la lista de arriba de esa columna.</p>
      <textarea id="pg-texto" rows="4" placeholder="Pega aquí (Ctrl+V / ⌘V)">${esc(texto)}</textarea>
      <div id="pg-vista"></div>
      <div class="barra-acciones"><button type="button" class="btn btn-rojo" id="pg-ok" disabled>Agregar renglones</button><span class="ayuda" id="pg-nota"></span></div>`, "grande");
    const ta = $("#pg-texto"), vistaP = $("#pg-vista"), ok = $("#pg-ok"), nota = $("#pg-nota");
    const pinta = () => {
      if (!lectura || !lectura.filas.length) { vistaP.innerHTML = ""; ok.disabled = true; ok.textContent = "Agregar renglones"; nota.textContent = ""; return; }
      const rs = P.renglones(lectura.filas, lectura.mapa, ed.tipo);
      const campos = Object.entries(P.CAMPOS).filter(([k]) => ed.tipo === "equipo" || (k !== "codigo" && k !== "dtxt"));
      const muestra = lectura.filas.slice(0, 12);
      vistaP.innerHTML = `
        <div class="pg-marco"><table class="pg-tabla">
          ${lectura.encabezado ? `<tr class="pg-enc">${lectura.encabezado.map((h) => `<th>${esc(h)}</th>`).join("")}</tr>` : ""}
          <tr>${lectura.mapa.map((m, i) => `<th><select data-col="${i}" class="${m === "ignorar" ? "pg-no" : ""}">${campos.map(([k, v]) => `<option value="${k}"${k === m ? " selected" : ""}>${v}</option>`).join("")}</select></th>`).join("")}</tr>
          ${muestra.map((f) => `<tr>${f.map((c, i) => `<td class="${lectura.mapa[i] === "ignorar" ? "pg-no" : ""}">${esc(c)}</td>`).join("")}</tr>`).join("")}
        </table></div>
        ${lectura.filas.length > muestra.length ? `<p class="ayuda">…y ${lectura.filas.length - muestra.length} renglones más.</p>` : ""}`;
      $$("[data-col]", vistaP).forEach((s) => (s.onchange = () => {
        const i = +s.dataset.col, v = s.value;
        if (v !== "ignorar") lectura.mapa = lectura.mapa.map((m, j) => (j !== i && m === v && v !== "descripcion" ? "ignorar" : m));
        lectura.mapa[i] = v; pinta();
      }));
      const sinPrecio = rs.filter((r) => r.precio === "").length;
      ok.disabled = !rs.length;
      ok.textContent = rs.length ? `Agregar ${rs.length} ${rs.length === 1 ? "renglón" : "renglones"}` : "Agregar renglones";
      nota.textContent = !lectura.mapa.includes("descripcion") ? "Elige cuál columna es la Descripción."
        : sinPrecio ? `${sinPrecio === rs.length ? "Ninguno trae" : sinPrecio + " no traen"} precio: los capturas después en el cotizador.` : "";
    };
    const lee = () => { lectura = ta.value.trim() ? P.leer(ta.value, ed.tipo) : null; pinta(); };
    ta.oninput = lee;
    ok.onclick = () => {
      const rs = P.renglones(lectura.filas, lectura.mapa, ed.tipo);
      if (!rs.length) return;
      const quedan = ed.renglones.filter((r) => r.descripcion || r.precio);
      ed.renglones = [...quedan, ...rs];
      sucio = true; cerrarModal(); pintarRenglones();
      aviso(`Listo: ${rs.length} ${rs.length === 1 ? "renglón" : "renglones"} agregado${rs.length === 1 ? "" : "s"}. Revisa y guarda.`);
      const fila = $$("#renglones .renglon[data-i]")[quedan.length];
      if (fila) { fila.scrollIntoView({ block: "center", behavior: "smooth" }); const p = $(rs[0].precio === "" ? "[data-k=precio]" : "[data-k=cantidad]", fila); if (p) p.focus({ preventScroll: true }); }
    };
    if (texto) lee(); else ta.focus();
  }

  function paraGuardar() {
    const c = calcular(ed);
    return {
      id: ed.id, tipo: ed.tipo, cliente_id: ed.cliente_id, dirigido: ed.dirigido.trim(), atencion: ed.atencion.trim(), proyecto: ed.proyecto.trim(),
      fecha: ed.fecha, iva_tasa: +ed.iva_tasa, notas: ed.notas,
      renglones: c.renglones.filter((r) => r.descripcion || r.importe).map((r) => ({
        codigo: r.codigo, descripcion: r.descripcion, unidad: r.unidad, cantidad: r.cantidad, precio: r.precio, descuento: r.descuento, costo: r.costo,
      })),
    };
  }
  async function guardar(silencioso) {
    const f = $("#f-cot");
    if (!ed.dirigido.trim()) { aviso("Falta a quién va dirigida", true); f.dirigido.focus(); return false; }
    const datos = paraGuardar();
    if (!datos.renglones.length) { aviso("Agrega al menos un renglón", true); return false; }
    if (datos.renglones.some((r) => !r.descripcion)) { aviso("Hay un renglón sin descripción", true); return false; }
    try {
      const r = await api("/api/cotizaciones", { body: datos });
      sucio = false;
      await recargar();
      const q = D.cotizaciones.find((x) => x.id === r.id);
      history.replaceState(null, "", "#cotizacion/" + r.id); hashPrevio = location.hash;
      if (!silencioso) aviso(datos.id ? "Cotización guardada" : `Cotización No. ${r.folio} guardada`);
      editor(q);
      return true;
    } catch (e) { aviso(e.message, true); return false; }
  }

  function hojaActual() {
    const c = calcular(ed);
    return { ...ed, ...c, renglones: c.renglones.filter((r) => r.descripcion || r.importe) };
  }
  function verHoja() {
    abrirModal(`
      <div class="modal-cab"><b>${ed.folio ? "Cotización No. " + ed.folio : "Vista previa (sin guardar)"}</b>
        <div><button class="btn btn-rojo btn-chico" id="b-imprimir">Imprimir / Guardar PDF</button>
        <button class="btn btn-linea btn-chico" data-cerrar>Cerrar</button></div></div>
      <div class="hoja-marco">${H.html(hojaActual())}</div>
      <p class="ayuda">En el celular: “Imprimir” → pellizca la vista previa o toca Compartir → “Guardar en Archivos” para tener el PDF. En la compu: Destino “Guardar como PDF”.</p>`, "grande");
    $("#b-imprimir").onclick = imprimir;
  }
  function imprimir() {
    let p = $("#imprimir");
    if (!p) { p = document.createElement("div"); p.id = "imprimir"; document.body.appendChild(p); }
    p.innerHTML = H.html(hojaActual());
    const titulo = document.title;
    document.title = `Cotizacion ${ed.folio || "borrador"} AQIC ${ed.dirigido}`.replace(/[\\/:*?"<>|]/g, "");
    const img = $("img", p);
    const va = () => { window.print(); setTimeout(() => (document.title = titulo), 500); };
    if (img && !img.complete) img.onload = va; else va();
  }

  async function enviarWhatsApp() {
    if (sucio || !ed.id) { if (!(await guardar(true))) return; }
    const c = ed.cliente_id ? cliente(ed.cliente_id) : null;
    const liga = location.origin + "/c/" + ed.token;
    const nombre = (ed.atencion || "").trim().split(/\s+/)[0];
    const msg = `Hola${nombre ? " " + nombre : ""}, le comparto la cotización No. ${ed.folio} de AQ Ingeniería y Consultoría${ed.proyecto ? " para " + ed.proyecto : ""}. Total con IVA: ${dinero(ed.total)}.\n\n${liga}\n\nQuedo a sus órdenes para cualquier duda.\nMAC Álvaro Quezada A.`;
    const tel = c && telWa(c.telefono);
    window.open(`https://wa.me/${tel || ""}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    if (ed.estado === "borrador") {
      await api(`/api/cotizaciones/${ed.id}/estado`, { body: { estado: "enviada" } }).catch(() => {});
      await recargar(); editor(D.cotizaciones.find((x) => x.id === ed.id));
      aviso(tel ? "Marcada como enviada · seguimiento en 3 días" : "Marcada como enviada. Tip: guarda el teléfono del cliente para que se abra directo su chat.");
    }
  }
  async function copiar(t) {
    try { await navigator.clipboard.writeText(t); } catch (_) {
      const a = document.createElement("textarea"); a.value = t; document.body.appendChild(a); a.select(); document.execCommand("copy"); a.remove();
    }
  }

  // ---------- clientes ----------
  let filtroC = { texto: "", etapa: "" };
  function verClientes() {
    vista.innerHTML = `
      <div class="cab-vista"><h1>Clientes</h1><button class="btn btn-rojo" id="nuevo-cliente">+ Cliente</button></div>
      <div class="filtros">
        <input type="search" id="c-texto" placeholder="Buscar empresa, contacto o teléfono" value="${esc(filtroC.texto)}">
        <div class="pastillas">${[["", "Todos"], ...Object.entries(ETAPAS)].map(([k, v]) => `<button type="button" data-et="${k}" class="${filtroC.etapa === k ? "sel" : ""}">${v} <small>${k ? D.clientes.filter((c) => c.etapa === k).length : D.clientes.length}</small></button>`).join("")}</div>
      </div>
      <ul class="lista" id="c-lista"></ul>`;
    const pinta = () => {
      const t = filtroC.texto.toLowerCase();
      const cs = D.clientes.filter((c) => (!filtroC.etapa || c.etapa === filtroC.etapa) && (!t || [c.empresa, c.contacto, c.telefono, c.correo].join(" ").toLowerCase().includes(t)))
        .sort((a, b) => (a.proximo || "9999").localeCompare(b.proximo || "9999") || a.empresa.localeCompare(b.empresa));
      $("#c-lista").innerHTML = cs.length ? cs.map((c) => {
        const qs = D.cotizaciones.filter((q) => q.cliente_id === c.id);
        return `<li class="fila"><a href="#cliente/${c.id}" class="fila-txt"><b>${esc(c.empresa)}</b><span>${esc(c.contacto || "Sin contacto")}${c.telefono ? " · " + esc(c.telefono) : ""}</span>
          <span class="chips"><span class="chip et-${c.etapa}">${ETAPAS[c.etapa] || c.etapa}</span>${etiquetaProximo(c.proximo)}${qs.length ? `<span class="chip">${qs.length} cotiz.</span>` : ""}</span></a>
          ${c.telefono ? `<a class="btn btn-wa btn-chico" target="_blank" rel="noopener" href="https://wa.me/${telWa(c.telefono)}">WhatsApp</a>` : ""}</li>`;
      }).join("") : `<p class="vacio">No hay clientes con ese filtro.</p>`;
    };
    $("#c-texto").oninput = (e) => { filtroC.texto = e.target.value; pinta(); };
    $$("[data-et]").forEach((b) => (b.onclick = () => { filtroC.etapa = b.dataset.et; verClientes(); }));
    $("#nuevo-cliente").onclick = () => modalCliente();
    pinta();
  }

  function verCliente(id) {
    const c = cliente(id);
    if (!c) { vista.innerHTML = `<p class="vacio">Ese cliente ya no existe. <a href="#clientes">Ver clientes</a></p>`; return; }
    const qs = D.cotizaciones.filter((q) => q.cliente_id === c.id);
    const acts = D.actividades.filter((a) => a.cliente_id === c.id);
    const cotizado = qs.filter((q) => q.estado !== "borrador").reduce((s, q) => s + q.subtotal, 0);
    const vendido = qs.filter((q) => q.estado === "aceptada").reduce((s, q) => s + q.subtotal, 0);
    const linea = [
      ...acts.map((a) => ({ f: a.fecha, html: `<li class="evento"><span class="ev-tipo">${TIPOS_ACT[a.tipo] || a.tipo}</span><div><b>${fCorta(a.fecha)}</b> ${esc(a.texto)}</div>${a.tipo !== "cotizacion" ? `<button class="ico peligro" data-borra-act="${a.id}" title="Borrar">✕</button>` : ""}</li>`, o: a.id })),
    ].sort((a, b) => b.f.localeCompare(a.f) || b.o - a.o);
    vista.innerHTML = `
      <div class="cab-vista"><h1>${esc(c.empresa)} <span class="chip et-${c.etapa}">${ETAPAS[c.etapa] || c.etapa}</span></h1><a href="#clientes" class="btn-texto">← Clientes</a></div>
      <p class="suave">${esc(c.contacto || "")}${c.origen ? " · Llegó por: " + esc(c.origen) : ""} ${etiquetaProximo(c.proximo)}</p>
      <div class="acciones-top">
        ${c.telefono ? `<a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/${telWa(c.telefono)}">WhatsApp</a><a class="btn btn-linea" href="tel:${esc(c.telefono)}">Llamar</a>` : ""}
        ${c.correo ? `<a class="btn btn-linea" href="mailto:${esc(c.correo)}">Correo</a>` : ""}
        <a class="btn btn-rojo" href="#nueva/equipo-${c.id}">+ Cotizar equipo</a>
        <a class="btn btn-oscuro" href="#nueva/trabajos-${c.id}">+ Cotizar trabajos</a>
      </div>
      <section class="kpis kpis-3">
        <div class="kpi"><span>Cotizado</span><b>${dinero(cotizado)}</b><small>sin IVA</small></div>
        <div class="kpi"><span>Vendido</span><b>${dinero(vendido)}</b><small>sin IVA</small></div>
        <div class="kpi"><span>Cotizaciones</span><b>${qs.length}</b><small>${qs.filter((q) => q.estado === "aceptada").length} aceptadas</small></div>
      </section>
      <section class="bloque">
        <h2>Registrar seguimiento</h2>
        ${formSeguimiento(c)}
      </section>
      ${qs.length ? `<section class="bloque"><h2>Cotizaciones</h2><ul class="lista">${qs.map(filaCotizacion).join("")}</ul></section>` : ""}
      <section class="bloque"><h2>Historial</h2>${linea.length ? `<ul class="historial">${linea.map((x) => x.html).join("")}</ul>` : `<p class="vacio">Aún no hay nada registrado.</p>`}</section>
      <section class="bloque"><h2>Datos</h2>${formCliente(c)}</section>`;
    ligarSeguimiento(c, () => verCliente(c.id));
    ligarFormCliente(c, () => verCliente(c.id));
    $$("[data-borra-act]").forEach((b) => (b.onclick = async () => {
      if (!confirm("¿Borrar este registro?")) return;
      await api("/api/actividades/" + b.dataset.borraAct, { method: "DELETE" }); await recargar(); verCliente(c.id);
    }));
  }

  function formSeguimiento(c) {
    const h = hoy();
    return `<form id="f-seg" class="f-seg">
      <div class="pastillas" id="seg-tipo">${["whatsapp", "llamada", "visita", "correo", "nota"].map((t, i) => `<button type="button" data-t="${t}" class="${i === 0 ? "sel" : ""}">${TIPOS_ACT[t]}</button>`).join("")}</div>
      <label>¿Qué pasó?<textarea name="texto" rows="2" required placeholder="Ej. Le interesa la LT 6005, pide precio con flete a Juárez"></textarea></label>
      <div class="rejilla">
        <label>Fecha<input type="date" name="fecha" value="${h}"></label>
        <label>Próximo seguimiento<input type="date" name="proximo" value="${c.proximo && c.proximo > h ? c.proximo : sumaDias(h, 3)}"></label>
      </div>
      <div class="pastillas atajos">${[["Mañana", 1], ["3 días", 3], ["1 semana", 7], ["2 semanas", 14], ["Sin seguimiento", 0]].map(([t, d]) => `<button type="button" data-d="${d}">${t}</button>`).join("")}</div>
      <button class="btn btn-rojo">Guardar seguimiento</button>
    </form>`;
  }
  function ligarSeguimiento(c, despues) {
    const f = $("#f-seg"); let tipo = "whatsapp";
    $$("#seg-tipo button", f).forEach((b) => (b.onclick = () => { tipo = b.dataset.t; $$("#seg-tipo button", f).forEach((x) => x.classList.toggle("sel", x === b)); }));
    $$(".atajos button", f).forEach((b) => (b.onclick = () => { f.proximo.value = +b.dataset.d ? sumaDias(hoy(), +b.dataset.d) : ""; }));
    f.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api("/api/actividades", { body: { cliente_id: c.id, tipo, texto: f.texto.value, fecha: f.fecha.value, proximo: f.proximo.value } });
        await recargar(); aviso("Seguimiento guardado"); despues();
      } catch (err) { aviso(err.message, true); }
    };
  }
  function modalSeguimiento(id) {
    const c = cliente(id);
    abrirModal(`<div class="modal-cab"><b>${esc(c.empresa)}</b><button class="btn btn-linea btn-chico" data-cerrar>Cerrar</button></div>${formSeguimiento(c)}`);
    ligarSeguimiento(c, () => { cerrarModal(); ruta(); });
  }

  function formCliente(c = {}) {
    return `<form id="f-cli" class="rejilla">
      <label class="ancho2">Empresa o persona<input name="empresa" required value="${esc(c.empresa)}"></label>
      <label>Contacto (atención)<input name="contacto" value="${esc(c.contacto)}"></label>
      <label>Teléfono / WhatsApp<input name="telefono" type="tel" value="${esc(c.telefono)}" placeholder="614 000 0000"></label>
      <label>Correo<input name="correo" type="email" value="${esc(c.correo)}"></label>
      <label>RFC<input name="rfc" value="${esc(c.rfc)}"></label>
      <label>Ciudad<input name="ciudad" value="${esc(c.ciudad)}" placeholder="Chihuahua"></label>
      <label>¿Cómo llegó?<input name="origen" value="${esc(c.origen)}" list="dl-origen"></label>
      <datalist id="dl-origen">${["Sitio web", "WhatsApp", "Recomendación", "CMIC", "Facebook", "Instagram", "LinkedIn", "Husqvarna", "Visita", "Cliente actual"].map((o) => `<option value="${o}">`).join("")}</datalist>
      <label>Etapa<select name="etapa">${opcion(ETAPAS, c.etapa || "prospecto")}</select></label>
      <label class="ancho-todo">Notas<textarea name="notas" rows="3">${esc(c.notas)}</textarea></label>
      <div class="ancho-todo barra-acciones"><button class="btn btn-rojo">Guardar datos</button>
      ${c.id ? `<button type="button" class="btn-texto peligro" id="borra-cli">Eliminar cliente</button>` : ""}</div>
    </form>`;
  }
  function ligarFormCliente(c, despues) {
    const f = $("#f-cli");
    f.onsubmit = async (e) => {
      e.preventDefault();
      const datos = Object.fromEntries(new FormData(f));
      try {
        const r = await api("/api/clientes", { body: { ...datos, id: c.id, proximo: c.proximo || "" } });
        await recargar(); aviso("Cliente guardado"); despues(r.id);
      } catch (err) { aviso(err.message, true); }
    };
    const b = $("#borra-cli", f);
    if (b) b.onclick = async () => {
      if (!confirm(`¿Eliminar a ${c.empresa} y su historial? Sus cotizaciones se conservan.`)) return;
      await api("/api/clientes/" + c.id, { method: "DELETE" }); await recargar(); aviso("Cliente eliminado"); ir("#clientes");
    };
  }
  function modalCliente() {
    abrirModal(`<div class="modal-cab"><b>Nuevo cliente</b><button class="btn btn-linea btn-chico" data-cerrar>Cerrar</button></div>${formCliente()}`);
    ligarFormCliente({}, (id) => { cerrarModal(); ir("#cliente/" + id); });
  }

  // ---------- catálogo ----------
  let tipoCat = "equipo", textoCat = "";
  function verCatalogo() {
    vista.innerHTML = `
      <div class="cab-vista"><h1>Catálogo</h1><button class="btn btn-rojo" id="nuevo-prod">+ Agregar</button></div>
      <p class="suave">Todo lo que cotizas se guarda aquí solo, con el último precio y costo. Así la próxima vez nada más lo buscas.</p>
      <div class="segmento"><button type="button" data-c="equipo" class="${tipoCat === "equipo" ? "sel" : ""}">Equipo y refacciones</button><button type="button" data-c="trabajos" class="${tipoCat === "trabajos" ? "sel" : ""}">Conceptos de obra</button></div>
      <div class="filtros"><input type="search" id="p-texto" placeholder="Buscar" value="${esc(textoCat)}"></div>
      <ul class="lista" id="p-lista"></ul>
      <section class="bloque"><h2>Ajustes</h2>
        <form id="f-aj" class="rejilla">
          <label class="ancho-todo">Notas que salen por defecto en cotizaciones de equipo<textarea name="notas_equipo" rows="4">${esc(D.ajustes.notas_equipo)}</textarea></label>
          <label class="ancho-todo">Notas que salen por defecto en cotizaciones de trabajos<textarea name="notas_trabajos" rows="4">${esc(D.ajustes.notas_trabajos)}</textarea></label>
          <label>Siguiente folio a partir de<input name="folio_inicial" inputmode="numeric" value="${esc(D.ajustes.folio_inicial || "")}" placeholder="Sigue del último (${Math.max(0, ...D.cotizaciones.map((q) => q.folio)) + 1})"></label>
          <div class="ancho-todo"><button class="btn btn-rojo">Guardar ajustes</button></div>
        </form></section>`;
    const pinta = () => {
      const t = textoCat.toLowerCase();
      const ps = D.productos.filter((p) => p.tipo === tipoCat && (!t || `${p.codigo} ${p.descripcion}`.toLowerCase().includes(t)));
      $("#p-lista").innerHTML = ps.length ? ps.map((p) => `<li class="fila"><button class="fila-txt" data-p="${p.id}"><b>${esc(p.descripcion)}</b>
        <span>${p.codigo ? esc(p.codigo) + " · " : ""}${esc(p.unidad || "")}${p.usos ? ` · usado ${p.usos} ${p.usos === 1 ? "vez" : "veces"}` : ""}</span></button>
        <span class="fila-monto">${p.precio != null ? dinero(p.precio) : "—"}${p.costo != null ? `<small>costo ${dinero(p.costo)}</small>` : ""}</span></li>`).join("")
        : `<p class="vacio">Nada por aquí todavía.</p>`;
      $$("[data-p]").forEach((b) => (b.onclick = () => modalProducto(D.productos.find((p) => p.id === +b.dataset.p))));
    };
    $$("[data-c]").forEach((b) => (b.onclick = () => { tipoCat = b.dataset.c; verCatalogo(); }));
    $("#p-texto").oninput = (e) => { textoCat = e.target.value; pinta(); };
    $("#nuevo-prod").onclick = () => modalProducto({ tipo: tipoCat });
    $("#f-aj").onsubmit = async (e) => {
      e.preventDefault();
      try { await api("/api/ajustes", { body: Object.fromEntries(new FormData(e.target)) }); await recargar(); aviso("Ajustes guardados"); }
      catch (err) { aviso(err.message, true); }
    };
    pinta();
  }
  function modalProducto(p) {
    abrirModal(`<div class="modal-cab"><b>${p.id ? "Editar" : "Agregar"} ${p.tipo === "trabajos" ? "concepto" : "producto"}</b><button class="btn btn-linea btn-chico" data-cerrar>Cerrar</button></div>
      <form id="f-prod" class="rejilla">
        ${p.tipo === "equipo" ? `<label>Código<input name="codigo" value="${esc(p.codigo)}"></label>` : ""}
        <label class="ancho-todo">Descripción<textarea name="descripcion" rows="2" required>${esc(p.descripcion)}</textarea></label>
        <label>Unidad<input name="unidad" value="${esc(p.unidad || (p.tipo === "trabajos" ? "m2" : "PZA"))}"></label>
        <label>Precio de venta $<input name="precio" inputmode="decimal" value="${esc(p.precio ?? "")}"></label>
        <label>Costo $ (interno)<input name="costo" inputmode="decimal" value="${esc(p.costo ?? "")}"></label>
        <div class="ancho-todo barra-acciones"><button class="btn btn-rojo">Guardar</button>${p.id ? `<button type="button" class="btn-texto peligro" id="borra-prod">Eliminar</button>` : ""}</div>
      </form>`);
    $("#f-prod").onsubmit = async (e) => {
      e.preventDefault();
      try { await api("/api/productos", { body: { ...Object.fromEntries(new FormData(e.target)), id: p.id, tipo: p.tipo } }); await recargar(); cerrarModal(); verCatalogo(); aviso("Guardado"); }
      catch (err) { aviso(err.message, true); }
    };
    const b = $("#borra-prod");
    if (b) b.onclick = async () => { if (!confirm("¿Eliminar del catálogo?")) return; await api("/api/productos/" + p.id, { method: "DELETE" }); await recargar(); cerrarModal(); verCatalogo(); };
  }

  // ---------- modal ----------
  const modal = $("#modal");
  function abrirModal(html, clase = "") {
    $("#modal-in").innerHTML = html; modal.className = "modal " + clase;
    $$("[data-cerrar]", modal).forEach((b) => (b.onclick = cerrarModal));
    if (!modal.open) modal.showModal();
  }
  function cerrarModal() { if (modal.open) modal.close(); }
  modal.addEventListener("click", (e) => { if (e.target === modal) cerrarModal(); });

  // ---------- arranque ----------
  fetch("/api/yo", { credentials: "same-origin" }).then((r) => (r.ok ? arrancar() : mostrarAcceso())).catch(() => mostrarAcceso());
})();
