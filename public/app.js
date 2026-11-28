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
