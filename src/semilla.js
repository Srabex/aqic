// Datos iniciales del panel (se cargan solos la primera vez que se abre).
// Tomados de lo que mandó Álvaro el 30 nov 2026: cotización 110 (Demek, Trivista),
// cotización 111 (IKRALG) y su Excel "Formato HQ". Clientes del sitio aqic.mx.

export const CLIENTES = [
  { empresa: "DEMEK", contacto: "Ricardo Rivero", etapa: "cliente", origen: "Cliente actual" },
  { empresa: "IKRALG", contacto: "Karla Ramos", etapa: "cotizado", origen: "Cliente actual" },
  { empresa: "RAC", contacto: "José Ramos", etapa: "cotizado", origen: "Cliente actual" },
  { empresa: "Yvasa", etapa: "cliente", origen: "Cliente actual" },
  { empresa: "Vivanza", etapa: "cliente", origen: "Cliente actual" },
  { empresa: "Grupo Low", etapa: "cliente", origen: "Cliente actual" },
  { empresa: "Brasa", etapa: "cliente", origen: "Cliente actual" },
  { empresa: "Syomex", etapa: "cliente", origen: "Cliente actual" },
  { empresa: "Lopic", etapa: "cliente", origen: "Cliente actual" },
  {
    empresa: "Banamex", contacto: "Evelin Montserrat Martínez", correo: "evelin.montserrat.martinez@banamex.com",
    etapa: "prospecto", origen: "LinkedIn",
    notas: "Amplían su padrón de proveedores de construcción (retail y oficinas). Se mandó correo con CV.",
  },
];

// Productos y refacciones Husqvarna con su código (precio de lista sin IVA).
export const PRODUCTOS = [
  { codigo: "970703102", descripcion: "COMPACTADORA LT 8005 | 13\" | YANMAR", unidad: "PZA", precio: 85995 },
  { codigo: "594581602", descripcion: "Filtro de aire LT 8005 YANMAR", unidad: "PZA", precio: 1340 },
  { codigo: "967796507", descripcion: "CORTADORA PISO FS400L MOTOR HUSQVARNA 13HP GUARDA P/DISCO 20\"", unidad: "PZA", precio: 51597 },
  { codigo: "594189401", descripcion: "ACELERADOR CONJ LT5005/6005", unidad: "PZA", precio: 1490.32 },
  { codigo: "594168701", descripcion: "FILTRO DE AIRE LT5005/6005", unidad: "PZA", precio: 546 },
  { codigo: "594178301", descripcion: "SWITCH FILTRO DE AIRE", unidad: "PZA", precio: 1014 },
  { codigo: "594192901", descripcion: "FILTRO COMB LINHA LT5005/6005", unidad: "PZA", precio: 477.36 },
  { codigo: "967046102", descripcion: "Vari-Grind EZ T-Rex Classic R 3PCS", unidad: "PZA", precio: 5189.6 },
  { codigo: "967348101", descripcion: "SEG VARI G EZ H100 DS DUP 3PCS", unidad: "PZA", precio: 1720.16 },
  { codigo: "541202367", descripcion: "VARI-POLISH VT 50 W-3\" - 3PCS", unidad: "PZA", precio: 1965.6 },
  { codigo: "536089802", descripcion: "VARI-POLISH VT 100 W-3\" - 3PCS", unidad: "PZA", precio: 1965.6 },
  { codigo: "", descripcion: "VARI-POLISH VP 200 D - 3\" (3 piezas)", unidad: "PZA", precio: 1404 },
  { codigo: "", descripcion: "VARI-POLISH VP 400 D - 3\" (3 piezas)", unidad: "PZA", precio: 1404 },
  { codigo: "", descripcion: "VARI-POLISH VP 800 D - 3\" (3 piezas)", unidad: "PZA", precio: 1404 },
  { codigo: "534127401", descripcion: "CONO DUST PASSAGE SPARE PART", unidad: "PZA", precio: 2020 },
  { codigo: "546037201", descripcion: "MAIN FILTER", unidad: "PZA", precio: 4586.4 },
  { codigo: "591268101", descripcion: "SPARK PLUG KAWASAKI ENG", unidad: "PZA", precio: 460 },
  { codigo: "599930301", descripcion: "FILTER IN THE CARBON MONOXIDE DETECTOR", unidad: "PZA", precio: 7140 },
  { codigo: "596944502", descripcion: "EZ VELCRO PUCK HOLDER 3\"", unidad: "PZA", precio: 1638 },
];

// Conceptos de obra (de la cotización 110).
export const CONCEPTOS = [
  { descripcion: "Excavación a mano en terreno tipo B", unidad: "m3", precio: 1920 },
  { descripcion: "Excavación con maquinaria de cepas en terreno tipo B", unidad: "m3", precio: 258 },
  { descripcion: "Afine, nivelación y compactación de fondo de excavación", unidad: "m2", precio: 143.75 },
  { descripcion: "Cama y acostillado de arena", unidad: "m3", precio: 1476 },
  { descripcion: "Relleno y compactación con material producto de excavación", unidad: "m3", precio: 280 },
  { descripcion: "Acarreo de material producto de excavación 1er km", unidad: "m3", precio: 46.55 },
  { descripcion: "Acarreo de material producto de excavación km subsecuentes", unidad: "m3-km", precio: 40 },
  { descripcion: "Demolición de concreto, incluye equipo, herramienta y retiro de escombro", unidad: "m2", precio: 1312.5 },
  { descripcion: "Reposición de banqueta de concreto f´c=200 kg/cm²", unidad: "m3", precio: 4364.8 },
  { descripcion: "Demolición de asfalto, incluye equipo, herramienta y retiro", unidad: "m2", precio: 845 },
  { descripcion: "Registro de ladrillo de 40×40 cm de 0.6 a 1.2 m de profundidad", unidad: "Pza", precio: 7000 },
  { descripcion: "Reposición de asfalto con un espesor de 7 cm", unidad: "m2", precio: 1056 },
];

export const NOTAS = {
  equipo: [
    "Pago por adelantado.",
    "Se envía OCURRE por cobrar.",
    "Tiempo de envío de 3 a 5 días hábiles.",
  ].join("\n"),
  trabajos: [
    "Se requiere anticipo para la programación de trabajos.",
    "El plan de ejecución consta de __ días hábiles dependiendo de las condiciones de los trabajos.",
    "Se comunicará cualquier desviación del plan mediante respaldo y evidencia.",
  ].join("\n"),
};

// Cotizaciones reales de ejemplo, para que el folio siga en 112.
export const COTIZACIONES = [
  {
    folio: 110, tipo: "trabajos", empresa: "DEMEK", atencion: "Ricardo Rivero", fecha: "2026-01-30",
    proyecto: "Trivista", estado: "enviada",
    renglones: [
      ["Excavación a mano en terreno tipo B", "m3", 4.8, 1920],
      ["Excavación con maquinaria de cepas en terreno tipo B", "m3", 26.88, 258],
      ["Afine, nivelación y compactación de fondo de excavación", "m2", 19.8, 143.75],
      ["Cama y acostillado de arena", "m3", 2.34, 1476],
      ["Relleno y compactación con material producto de excavación", "m3", 30.69, 280],
      ["Acarreo de material producto de excavación 1er km", "m3", 3.12, 46.55],
      ["Acarreo de material producto de excavación km subsecuentes", "m3-km", 64, 40],
      ["Demolición de concreto, incluye equipo, herramienta y retiro de escombro", "m2", 3, 1312.5],
      ["Reposición de banqueta de concreto f´c=200 kg/cm²", "m3", 1.62, 4364.8],
      ["Demolición de asfalto, incluye equipo, herramienta y retiro", "m2", 9, 845],
      ["Registro de ladrillo de 40×40 cm de 0.6 a 1.2 m de profundidad", "Pza", 1, 7000],
      ["Reposición de asfalto con un espesor de 7 cm", "m2", 9, 1056],
    ].map(([descripcion, unidad, cantidad, precio]) => ({ descripcion, unidad, cantidad, precio })),
    notas: [
      "Se requiere anticipo para la programación de trabajos.",
      "No se considera supervisor de seguridad para los trabajos.",
      "El plan de ejecución consta de 8 días hábiles dependiendo de las condiciones de demolición y la agilidad de los trabajos.",
      "Se considera DC3 de Operador de retroexcavadora, únicamente.",
      "Se comunicará cualquier desviación del plan mediante respaldo y evidencia.",
      "Se considera reposición de concreto con f´c=200 kg/cm², en caso de cambio se solicitará monto adicional.",
      "La profundidad máxima considerada a excavar es de 2 m.",
    ].join("\n"),
  },
  {
    folio: 111, tipo: "equipo", empresa: "IKRALG", atencion: "Karla Ramos", fecha: "2026-02-03", estado: "enviada",
    renglones: [
      { codigo: "970703102", descripcion: "COMPACTADORA LT 8005 | 13\" | YANMAR", unidad: "PZA", cantidad: 1, precio: 85995, descuento: 19268 },
      { codigo: "594581602", descripcion: "Filtro de aire LT 8005 YANMAR", unidad: "PZA", cantidad: 10, precio: 1340, descuento: 142 },
      { codigo: "967796507", descripcion: "CORTADORA PISO FS400L MOTOR HUSQVARNA 13HP GUARDA P/DISCO 20\"", unidad: "PZA", cantidad: 1, precio: 51597, descuento: 10138.81 },
    ],
    notas: ["Pago por adelantado.", "Se envía OCURRE por cobrar.", "Tiempo de envío de 3 a 5 días hábiles."].join("\n"),
  },
];

// Lista de Álvaro (WhatsApp, 4 dic 2026): costo sin IVA; precio de venta = costo + 23%.
export const LISTA_DIC_2026 = [
  { codigo: "967854505", descripcion: "COMPACTADORA LT6005 11\" HONDA GXR120 3.5HP", costo: 39000 },
  { codigo: "970703102", descripcion: "COMPACTADORA LT 8005 | 13\" | YANMAR DIÉSEL", costo: 50000 },
  { codigo: "970755401", descripcion: "PLACA UNIDIRECCIONAL LF85S MOTOR HUSQVARNA (SIN TANQUE DE AGUA)", costo: 13000 },
  { codigo: "970461604", descripcion: "ALISADORA DUPLA CRT 48-33K (970461604)", costo: 360000 },
  { codigo: "970461621", descripcion: "ALISADORA DUPLA CRT 48-33K (970461621)", costo: 312000 },
  { codigo: "967796507", descripcion: "CORTADORA PISO FS400L MOTOR HUSQVARNA 13HP GUARDA P/DISCO 20\"", costo: 29000 },
  { codigo: "967046102", descripcion: "CORTADORA PISO FS524 24\" BG 20.8HP", costo: 100000 },
  { codigo: "966916101", descripcion: "PERFORADORA DMS180 110V SIN BOMBA VAC, BROCA MÁX. 6\", 1 VELOCIDAD", costo: 18000 },
  { codigo: "965173601", descripcion: "PERFORADORA DMS240-US 110V SIN BOMBA VAC, BROCA MÁX. 10\", 2 VELOCIDADES", costo: 30000 },
  { codigo: "970850301", descripcion: "CORTADORA MANUAL GAS K770II PARA DISCO 14\", PROF. DE CORTE 5\"", costo: 13800 },
  { codigo: "967348101", descripcion: "CORTADORA K970 PARA DISCO 16\", PROF. DE CORTE 6\"", costo: 23940 },
  { codigo: "970755004", descripcion: "PULIDORA PG450, 230V, 1PH, 60 HZ", costo: 72000 },
  { codigo: "970843502", descripcion: "DESBASTADORA PG280S 220V 1PH EZ WIN", costo: 24000 },
  { codigo: "970462601", descripcion: "ALLANADORA MCT 36-5 MOTOR HUSQVARNA (LONCIN 5HP)", costo: 18000 },
  { codigo: "967928803", descripcion: "ALLANADORA BG 245 H5 F BC TP", costo: 33000 },
  { codigo: "970465601", descripcion: "ALLANADORA CT 48, 8HP HONDA GX240 T-HANDLE", costo: 45000 },
];
