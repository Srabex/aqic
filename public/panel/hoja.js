// Hoja de cotización con la marca AQ. La usan el panel (vista previa / PDF) y la liga pública /c/<token>.
(function () {
  const dinero = (n) => "$" + Number(n || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const cant = (n) => Number(n || 0).toLocaleString("es-MX", { maximumFractionDigits: 3 });
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fechaLarga = (f) => {
    if (!f) return "";
    const [a, m, d] = f.split("-").map(Number);
    return `${d} de ${["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][m - 1]} de ${a}`;
  };

  window.AQHoja = {
    dinero, cant, esc, fechaLarga,
    html(q) {
      const equipo = q.tipo === "equipo";
      const rs = q.renglones || [];
      const conDesc = equipo && rs.some((r) => Number(r.descuento) > 0);
      const conCod = equipo && rs.some((r) => r.codigo);
      const cab = equipo
        ? `${conCod ? "<th>Código</th>" : ""}<th class="izq">Descripción</th><th>Un.</th><th>Cant.</th><th>P.U.</th>${conDesc ? "<th>Desc.</th>" : ""}<th>Importe</th>`
        : `<th>#</th><th class="izq">Concepto</th><th>Un.</th><th>Cant.</th><th>P.U.</th><th>Importe</th>`;
      const filas = rs.map((r, i) => equipo
        ? `<tr>${conCod ? `<td class="cod">${esc(r.codigo)}</td>` : ""}<td class="izq">${esc(r.descripcion)}</td><td>${esc(r.unidad)}</td><td>${cant(r.cantidad)}</td><td>${dinero(r.precio)}</td>${conDesc ? `<td>${Number(r.descuento) ? "−" + dinero(r.descuento) : ""}</td>` : ""}<td class="imp">${dinero(r.importe)}</td></tr>`
        : `<tr><td class="cod">${i + 1}</td><td class="izq">${esc(r.descripcion)}</td><td>${esc(r.unidad)}</td><td>${cant(r.cantidad)}</td><td>${dinero(r.precio)}</td><td class="imp">${dinero(r.importe)}</td></tr>`
      ).join("");
      const notas = String(q.notas || "").split("\n").map((l) => l.trim().replace(/^[-•]\s*/, "")).filter(Boolean);
      return `
<article class="hoja">
  <header class="h-cab">
    <img class="h-logo" src="/panel/aq-horizontal.svg" alt="AQ Ingeniería y Consultoría">
    <div class="h-folio">
      <span class="h-tit">Cotización</span>
      <strong>No. ${esc(q.folio ?? "—")}</strong>
      <span>${esc(fechaLarga(q.fecha))}</span>
    </div>
  </header>
  <div class="h-para">
    <div><span>Dirigido a</span><strong>${esc(q.dirigido || "—")}</strong></div>
    ${q.atencion ? `<div><span>Atención</span><strong>${esc(q.atencion)}</strong></div>` : ""}
    ${q.proyecto ? `<div><span>${equipo ? "Referencia" : "Obra / proyecto"}</span><strong>${esc(q.proyecto)}</strong></div>` : ""}
    <div><span>Tipo</span><strong>${equipo ? "Equipo y refacciones Husqvarna" : "Trabajos de obra"}</strong></div>
  </div>
  <p class="h-intro">De acuerdo a la solicitud, me es grato cotizar a usted lo siguiente:</p>
  <div class="h-tabla-envoltura"><table class="h-tabla ${equipo ? "t-equipo" : "t-trabajos"}"><thead><tr>${cab}</tr></thead><tbody>${filas}</tbody></table></div>
  <div class="h-pie">
    <div class="h-notas">${notas.length ? `<h4>Notas</h4><ul>${notas.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}</div>
    <table class="h-totales">
      <tr><td>Subtotal</td><td>${dinero(q.subtotal)}</td></tr>
      <tr><td>IVA ${esc(q.iva_tasa ?? 16)}%</td><td>${dinero(q.iva)}</td></tr>
      <tr class="tot"><td>Total</td><td>${dinero(q.total)}</td></tr>
    </table>
  </div>
  <footer class="h-fin">
    <div><strong>MAC Álvaro Quezada A.</strong><span>AQ Ingeniería y Consultoría</span></div>
    <div><span>WhatsApp 614 295 9390</span><span>gerencia@aqic.mx · aqic.mx</span></div>
    <div><span>Chihuahua, Chih. · C.P. 31110</span><span>Distribuidor autorizado Husqvarna Construction · Afiliados CMIC</span></div>
  </footer>
</article>`;
    },
  };
})();
