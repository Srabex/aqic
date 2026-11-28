// AQ Ingeniería y Consultoría — mensajes de WhatsApp con origen y formulario.
{
  const WHATSAPP = "526142959390";
  const DUENO = "Álvaro";
  const DOMINIO = "aqic.mx";
  const META_PIXEL_ID = ""; // poner el ID cuando haya pauta

  const params = new URLSearchParams(location.search);
  const anuncio = params.has("utm_source");
  const saludo = anuncio
    ? `Hola ${DUENO}, vi tu anuncio y vengo de ${DOMINIO}.`
    : `Hola ${DUENO}, vengo de ${DOMINIO}.`;

  const liga = (texto) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(saludo + " " + texto)}`;

  function lead(origen) {
    if (META_PIXEL_ID && typeof window.fbq === "function") window.fbq("track", "Lead", { content_name: origen });
  }

  for (const a of document.querySelectorAll("[data-wa]")) {
    a.href = liga(a.dataset.msg || "");
    a.target = "_blank";
    a.rel = "noopener";
    a.addEventListener("click", () => lead(a.dataset.msg || "whatsapp"));
  }

  // Buscador de la línea Husqvarna
  const CAT = window.CATALOGO || [];
  const q = document.getElementById("q");
  const catsEl = document.getElementById("cats");
  const lista = document.getElementById("lista");
  const cuenta = document.getElementById("cuenta");
  const mas = document.getElementById("mas");
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (t) => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
  const categorias = ["Todos", "Herramientas diamantadas", ...new Set(CAT.map((e) => e.c).filter((c) => c !== "Herramientas diamantadas"))];
  let cat = "Todos", limite = 12;

  catsEl.innerHTML = categorias.map((c) => `<button type="button" aria-pressed="${c === cat}" data-c="${esc(c)}">${esc(c)}</button>`).join("");
  catsEl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    cat = b.dataset.c; limite = 12;
    for (const x of catsEl.children) x.setAttribute("aria-pressed", x === b ? "true" : "false");
    pintar();
  });

  function pintar() {
    const t = norm(q.value);
    const sinEsp = t.replace(/ /g, "");
    const res = CAT.filter((e) => (cat === "Todos" || e.c === cat) && (!t || norm(`${e.m} ${e.c} ${e.t} ${e.d || ""}`).includes(t) || norm(e.m).replace(/ /g, "").includes(sinEsp)));
    const vis = res.slice(0, limite);
    lista.innerHTML = vis.map((e) => {
      const msg = e.c === "Herramientas diamantadas" ? `Me interesan ${e.m.toLowerCase()} Husqvarna. Los necesito para:` : `Me interesa cotizar Husqvarna ${e.m} (${e.t}).`;
      return `<li><div><b>${esc(e.m)}</b><small>${esc(e.t)}${e.d ? " · " + esc(e.d) : ""}</small></div><a href="${esc(liga(msg))}" target="_blank" rel="noopener" data-lead="${esc(e.m)}">Cotizar</a></li>`;
    }).join("") || `<li class="vacio"><div><b>No lo encontramos en la lista</b><small>Igual lo podemos conseguir. Mándanos el modelo o dinos qué trabajo vas a hacer.</small></div><a href="${esc(liga("Busco este equipo Husqvarna: " + q.value.trim()))}" target="_blank" rel="noopener" data-lead="busqueda">Preguntar por WhatsApp</a></li>`;
    cuenta.textContent = res.length ? `${res.length} equipo${res.length === 1 ? "" : "s"}` : "";
    mas.hidden = res.length <= limite;
  }
  lista.addEventListener("click", (e) => { const a = e.target.closest("a[data-lead]"); if (a) lead("catalogo " + a.dataset.lead); });
  q.addEventListener("input", () => { limite = 12; pintar(); });
  mas.addEventListener("click", () => { limite += 24; pintar(); });
  pintar();

  const form = document.getElementById("form");
  const error = document.getElementById("error");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const d = new FormData(form);
    const nombre = (d.get("nombre") || "").toString().trim();
    const servicio = (d.get("servicio") || "").toString();
    const mensaje = (d.get("mensaje") || "").toString().trim();
    if (!nombre || !servicio) { error.hidden = false; return; }
    error.hidden = true;
    const texto = `Soy ${nombre}. Me interesa: ${servicio}.` + (mensaje ? `\n${mensaje}` : "");
    lead("formulario " + servicio);
    window.open(liga(texto), "_blank", "noopener");
  });

  if (META_PIXEL_ID) {
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", META_PIXEL_ID);
    window.fbq("track", "PageView");
  }

  document.getElementById("anio").textContent = new Date().getFullYear();
}
