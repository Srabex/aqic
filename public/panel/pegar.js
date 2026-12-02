// Pegar renglones desde Excel / Google Sheets al cotizador.
// Lee el texto copiado (columnas separadas por tabulador), adivina qué es cada columna
// y regresa renglones listos para el editor. Sin dependencias; también corre en Node para pruebas.
(function (raiz) {
  "use strict";

  const CAMPOS = {
    ignorar: "— No usar —",
    codigo: "Código",
    descripcion: "Descripción",
    unidad: "Unidad",
    cantidad: "Cantidad",
    precio: "P.U.",
    dtxt: "Descuento",
    costo: "Costo (interno)",
  };

  // Excel copia celdas con saltos de línea entre comillas ("...") y duplica las comillas internas.
  function tabla(texto) {
    const s = String(texto || "").replace(/\r\n?/g, "\n");
    const filas = [];
    let fila = [], celda = "", i = 0, entreComillas = false;
    while (i < s.length) {
      const c = s[i];
      if (entreComillas) {
        if (c === '"' && s[i + 1] === '"') { celda += '"'; i += 2; continue; }
        if (c === '"') { entreComillas = false; i++; continue; }
        celda += c; i++; continue;
      }
      if (c === '"' && celda === "") { entreComillas = true; i++; continue; }
      if (c === "\t") { fila.push(celda); celda = ""; i++; continue; }
      if (c === "\n") { fila.push(celda); filas.push(fila); fila = []; celda = ""; i++; continue; }
      celda += c; i++;
    }
    if (celda !== "" || fila.length) { fila.push(celda); filas.push(fila); }
    return filas
      .map((f) => f.map((x) => x.replace(/\s+/g, " ").trim()))
      .filter((f) => f.some((x) => x !== ""));
  }

  // "$1,234.50" → 1234.5 · "12.5%" se queda como texto · "" → null
  function numero(v) {
    const t = String(v ?? "").trim();
    if (!t || /%$/.test(t)) return null;
    const limpio = t.replace(/[$\s]/g, "").replace(/,(?=\d{3}(\D|$))/g, "");
    if (!/^-?\d+(\.\d+)?$/.test(limpio)) return null;
    return Number(limpio);
  }

  const RE_UNIDAD = /^(m2|m²|m3|m³|ml|m|pza|pzas?|piezas?|jgo|juego|kit|serv|servicio|m3-?km|m³-?km|kg|ton|lote|lt|lts|litros?|jornadas?|hr|hrs|horas?|global|gbl|lote|caja|rollo|saco|bulto|viaje|día|dias?|días)\.?$/i;
  function normUnidad(u) {
    const t = String(u || "").trim();
    if (/^m²$/i.test(t)) return "m2";
    if (/^m³$/i.test(t)) return "m3";
    if (/^m[3³]-?km$/i.test(t)) return "m3-km";
    if (/^(pza|pzas|pieza|piezas)\.?$/i.test(t)) return "Pza";
    return t;
  }

  // Qué dice el encabezado de cada columna (si lo copiaron).
  function porEncabezado(t, tipo) {
    const s = String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
    if (!s) return null;
    if (/^(#|no\.?|num\.?|n°|item|partida|consecutivo)$/.test(s)) return "ignorar";
    if (/importe|total|monto|subtotal/.test(s)) return "ignorar";
    if (/^desc(\.|uento)?$|descuento|dto/.test(s)) return tipo === "equipo" ? "dtxt" : "ignorar";
    if (/cod|clave|sku|parte|modelo/.test(s)) return "codigo";
    if (/descrip|concepto|producto|articulo|actividad|trabajo/.test(s)) return "descripcion";
    if (/^u\.?$|^um$|^u\.m\.?$|unid/.test(s)) return "unidad";
    if (/cant|vol|qty/.test(s)) return "cantidad";
    if (/p\.?\s?u|precio|unitario|costo unit/.test(s)) return "precio";
    if (/costo/.test(s)) return "costo";
    return null;
  }

  // Adivina el mapa de columnas. Regresa { filas, mapa, conEncabezado }.
  function leer(texto, tipo = "trabajos") {
    let filas = tabla(texto);
    if (!filas.length) return { filas: [], mapa: [], conEncabezado: false };
    const ancho = Math.max(...filas.map((f) => f.length));
    filas = filas.map((f) => [...f, ...Array(ancho - f.length).fill("")]);

    // ¿La primera fila es encabezado? (sin números y al menos una palabra conocida)
    const primera = filas[0];
    const conEncabezado = filas.length > 1 && primera.every((x) => numero(x) == null) &&
      primera.some((x) => porEncabezado(x, tipo) && porEncabezado(x, tipo) !== "ignorar" || /importe|total/i.test(x));
    const cuerpo = conEncabezado ? filas.slice(1) : filas;
    const mapa = Array(ancho).fill(null);

    if (conEncabezado) primera.forEach((t, i) => { mapa[i] = porEncabezado(t, tipo); });

    // Estadística por columna para lo que falte.
    const est = Array.from({ length: ancho }, (_, i) => {
      const vals = cuerpo.map((f) => f[i]).filter((x) => x !== "");
      const nums = vals.filter((x) => numero(x) != null);
      const textos = vals.filter((x) => numero(x) == null);
      return {
        llenas: vals.length,
        nums: nums.length,
        unidad: textos.filter((x) => RE_UNIDAD.test(x)).length,
        largo: textos.length ? textos.reduce((a, x) => a + x.length, 0) / textos.length : 0,
        textos: textos.length,
        codigoLargo: vals.filter((x) => /^\d{6,}$/.test(x.replace(/\s/g, ""))).length,
        consecutivo: nums.length && nums.every((x, k) => numero(x) === k + 1),
        pct: vals.filter((x) => /%$/.test(x)).length,
      };
    });
    const usado = (c) => mapa.includes(c);
    const libre = (i) => mapa[i] == null;

    // Descripción: la columna de texto más larga.
    if (!usado("descripcion")) {
      let mejor = -1;
      est.forEach((e, i) => { if (libre(i) && e.textos >= e.nums && e.largo > 6 && (mejor < 0 || e.largo > est[mejor].largo)) mejor = i; });
      if (mejor >= 0) mapa[mejor] = "descripcion";
    }
    const iDesc = mapa.indexOf("descripcion");

    // Unidad: la mayoría de sus celdas parecen unidad.
    if (!usado("unidad")) {
      est.forEach((e, i) => { if (!usado("unidad") && libre(i) && e.unidad && e.unidad >= e.llenas / 2) mapa[i] = "unidad"; });
    }
    // Código (solo equipo): números largos, a la izquierda de la descripción.
    if (tipo === "equipo" && !usado("codigo")) {
      est.forEach((e, i) => { if (!usado("codigo") && libre(i) && (iDesc < 0 || i < iDesc) && e.codigoLargo && e.codigoLargo >= e.llenas / 2) mapa[i] = "codigo"; });
    }
    // Columnas a la izquierda de la descripción que quedan: número de partida u otra cosa → no usar.
    est.forEach((e, i) => { if (libre(i) && iDesc >= 0 && i < iDesc) mapa[i] = "ignorar"; });

    // Numéricas a la derecha: cantidad, P.U., y lo demás (importe) no se usa.
    const orden = tipo === "equipo" ? ["cantidad", "precio", "dtxt"] : ["cantidad", "precio"];
    est.forEach((e, i) => {
      if (!libre(i)) return;
      if (e.pct && tipo === "equipo" && !usado("dtxt")) { mapa[i] = "dtxt"; return; }
      if (e.nums && e.nums >= e.textos) {
        const sig = orden.find((c) => !usado(c));
        // Si ya hay cantidad y P.U., una tercera numérica suele ser el importe.
        mapa[i] = sig && !(sig === "dtxt" && est.slice(i + 1).every((x) => !x.nums)) ? sig : "ignorar";
      } else mapa[i] = "ignorar";
    });
    return { filas: cuerpo, mapa: mapa.map((m) => m || "ignorar"), conEncabezado, encabezado: conEncabezado ? primera : null };
  }

  // Convierte filas + mapa en renglones del editor. Se brinca subtotales y filas sin descripción.
  function renglones(filas, mapa, tipo = "trabajos") {
    const unidadDef = tipo === "equipo" ? "PZA" : "m2";
    const out = [];
    for (const f of filas) {
      const r = { codigo: "", descripcion: "", unidad: "", cantidad: "", precio: "", dtxt: "", costo: "" };
      mapa.forEach((c, i) => { if (c && c !== "ignorar" && f[i] !== "") r[c] = r[c] ? r[c] + " " + f[i] : f[i]; });
      if (!r.descripcion) continue;
      if (/^(sub\s?total|total|iva|importe total|suma)\b/i.test(r.descripcion) && !r.cantidad) continue;
      const cant = numero(r.cantidad), pu = numero(r.precio), costo = numero(r.costo);
      out.push({
        codigo: tipo === "equipo" ? r.codigo : "",
        descripcion: r.descripcion,
        unidad: normUnidad(r.unidad) || unidadDef,
        cantidad: cant != null ? cant : 1,
        precio: pu != null ? pu : "",
        dtxt: tipo === "equipo" ? String(r.dtxt).replace(/[$,\s]/g, "") : "",
        costo: costo != null ? costo : "",
      });
    }
    return out;
  }

  const api = { CAMPOS, tabla, numero, leer, renglones };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.AQPegar = api;
})(typeof window !== "undefined" ? window : globalThis);
