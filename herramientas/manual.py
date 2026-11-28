"""Arma el manual de identidad (diseno/manual/index.html) desde la plantilla y el logo en vector.
Uso: python3 herramientas/manual.py  [mockups.webp opcional en diseno/manual/]"""
import re, pathlib, base64
R = pathlib.Path(__file__).resolve().parent.parent
M = R/"diseno/manual"
h = (R/"diseno/marca/aq-horizontal.svg").read_text()
i = (R/"diseno/marca/aq-icono.svg").read_text()
ds = re.findall(r'd="([^"]+)"', h)          # aro, A, triángulo, texto
vb_h = re.search(r'viewBox="([^"]+)"', h).group(1)
vb_i = re.search(r'viewBox="([^"]+)"', i).group(1)
N, RJ, B = "#1F2225", "#F21103", "#FFFFFF"
def logo(aro, a, tri, txt=None):
    s = f'<use href="#p-aro" fill="{aro}"/><use href="#p-a" fill="{a}"/><use href="#p-tri" fill="{tri}"/>'
    if txt: s += f'<use href="#p-txt" fill="{txt}"/>'
    return s
mock = M/"mockups.webp"
if mock.exists():
    b64 = base64.b64encode(mock.read_bytes()).decode()
    mockups = (f'<img src="data:image/webp;base64,{b64}" alt="Aplicaciones de la marca AQ" style="width:100%;border-radius:3px">'
               '<p class="etq">Casco · Chaleco · Camioneta · Lona de obra / Tarjetas · Polo bordada · Gorra · Cotización</p>'
               '<p class="chico gris">Imágenes de referencia generadas con IA para mostrar la marca aplicada. Para producir cada pieza se usan los archivos del logo en vector (diseno/marca), no estas imágenes.</p>')
else:
    mockups = '<div class="vacio"><div><h3>Mockups de aplicaciones</h3><p>Aquí va la imagen con las aplicaciones de la marca (uniforme, casco, camioneta, letrero de obra, tarjetas). Se genera con Gemini a partir de este manual.</p></div></div>'
rep = {
    "ARO": ds[0], "A": ds[1], "TRI": ds[2], "TXT": ds[3],
    "VB_H": vb_h, "VB_I": vb_i,
    "LOGO_I": logo(N, N, RJ), "LOGO_I_BL": logo(B, B, RJ),
    "LOGO_H": logo(N, N, RJ, N), "LOGO_H_BL": logo(B, B, RJ, B),
    "LOGO_H_N": logo(N, N, N, N), "LOGO_H_B1": logo(B, B, B, B),
    "LOGO_H_MAL_COLOR": logo("#2b6cb0", "#2f855a", "#d69e2e", "#6b46c1"),
    "MOCKUPS": mockups,
}
t = (M/"plantilla.html").read_text()
# Texturas reales (de Gemini) para la hoja de materiales, si existen
css = ""
for nombre in ["concreto","piedra","grava","block","acero","madera","cielo","chaleco"]:
    f = M/"materiales"/f"{nombre}.webp"
    if f.exists():
        css += f".{nombre}{{background:url(data:image/webp;base64,{base64.b64encode(f.read_bytes()).decode()}) center/cover!important}}"
if css: t = t.replace("</style>", css + "</style>", 1)
for k, v in rep.items(): t = t.replace("{{" + k + "}}", v)
assert "{{" not in t, re.findall(r"\{\{\w+\}\}", t)
(M/"index.html").write_text(t)
print("ok", len(t))
