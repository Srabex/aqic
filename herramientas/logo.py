"""Logo AQ en vector, reconstruido con geometría limpia a partir del ícono original (AQ-Icons.png)
y el logotipo con Barlow SemiBold (fuentes en ~/.fonts, ver AGENTS.md). Genera diseno/marca/*.svg y PNG.
Uso: python3 herramientas/logo.py"""
import math, pathlib, subprocess
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

R = pathlib.Path(__file__).resolve().parent.parent
OUT = R / "diseno/marca"; OUT.mkdir(parents=True, exist_ok=True)
NEGRO, ROJO, BLANCO = "#1F2225", "#F21103", "#FFFFFF"

# --- Geometría del ícono (unidades del lienzo 1024 del trazo original) ---
CX, CY = 511.0, 511.0
RO, RI = 479.0, 369.0          # aro exterior / interior
G = 40.0                       # aire entre piezas (se repite en todo el logo)
S = 0.465                      # inclinación de las patas (dx/dy)
TOP, XL, XR = 260.0, 446.0, 582.0   # remate plano de la A
PIE = 959.0                    # base de la pata derecha
a = lambda y: XL - S*(y-TOP)   # pata izq., borde izq.
b = lambda y: XR - S*(y-TOP)   # pata izq., borde der.
c = lambda y: XL + S*(y-TOP)   # pata der., borde izq.
d = lambda y: XR + S*(y-TOP)   # pata der., borde der.
H = G*math.sqrt(1+S*S)         # aire medido en horizontal
gap = lambda y: d(y) + H       # línea del corte del aro

def corte(f, r, abajo=True):
    """Intersección de la recta x=f(y) con el círculo de radio r (la de abajo o la de arriba)."""
    sol = []
    lo, hi = CY-r-5, CY+r+5
    ys = [lo + i*(hi-lo)/4000 for i in range(4001)]
    g = lambda y: (f(y)-CX)**2 + (y-CY)**2 - r*r
    for y0, y1 in zip(ys, ys[1:]):
        if g(y0)*g(y1) <= 0:
            for _ in range(60):
                ym = (y0+y1)/2
                if g(y0)*g(ym) <= 0: y1 = ym
                else: y0 = ym
            sol.append(((y0+y1)/2))
    y = max(sol) if abajo else min(sol)
    return (f(y), y)

P = lambda p: f"{p[0]:.2f} {p[1]:.2f}"
crotch_y = TOP + (XR-XL)/(2*S); crotch = (c(crotch_y), crotch_y)

# A (Λ)
pb = corte(b, RI-G); pa = corte(a, RI-G)
A = (f"M{P((a(TOP),TOP))} L{P((d(TOP),TOP))} L{P((d(PIE),PIE))} L{P((c(PIE),PIE))} "
     f"L{P(crotch)} L{P(pb)} A{RI-G:.2f} {RI-G:.2f} 0 0 1 {P(pa)} Z")
# Aro: de la pata derecha, por la izquierda y arriba, hasta el corte junto a la pata
cc = lambda y: c(y) + 25   # termina dentro de la pata para que no quede costura
oc, ic = corte(cc, RO), corte(cc, RI)
og, ig = corte(gap, RO), corte(gap, RI)
ARO = (f"M{P(oc)} A{RO} {RO} 0 1 1 {P(og)} L{P(ig)} A{RI} {RI} 0 1 0 {P(ic)} Z")
# Triángulo rojo: misma curva que el aro, separada por el mismo aire
RT = RO + G + 4
TRI = f"M116 963 L151 888 A{RT} {RT} 0 0 0 240 963 Z"

ICONO_VB = (20, 20, 984, 984)

def svg(vb, cuerpo, w=None, h=None):
    x, y, ww, hh = vb
    tam = f' width="{w}" height="{h}"' if w else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {ww} {hh}"{tam}>{cuerpo}</svg>\n'

def icono(neg=NEGRO, rojo=ROJO):
    return f'<path fill="{neg}" d="{ARO}"/><path fill="{neg}" d="{A}"/><path fill="{rojo}" d="{TRI}"/>'

# --- Logotipo: "INGENIERÍA Y CONSULTORÍA" en Barlow SemiBold, convertido a trazo ---
# (medido contra el logo original: altura de mayúsculas 0.27 del ícono, ancho 4.84 veces el ícono)
fuente = TTFont(str(pathlib.Path.home()/".fonts/Barlow-SemiBold.ttf"))
cmap, gs = fuente.getBestCmap(), fuente.getGlyphSet()
upm = fuente["head"].unitsPerEm; cap = fuente["OS/2"].sCapHeight
CAP, TRACK_U = 259.0, 0.0   # altura de mayúsculas y espaciado extra, en unidades del logo
k = CAP / cap
def texto(t, x0, base, color):
    partes, x = [], x0
    for ch in t:
        g = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        gs[g].draw(TransformPen(pen, (k, 0, 0, -k, x, base)))
        if pen.getCommands(): partes.append(pen.getCommands())
        x += gs[g].width * k + TRACK_U
    return f'<path fill="{color}" d="{" ".join(partes)}"/>', x - TRACK_U

TX, BASE = 991 + 243, 915
pal, fin = texto("INGENIERÍA Y CONSULTORÍA", TX, BASE, NEGRO)
HORIZ_VB = (20, 20, round(fin + 40 - 20), 984)

archivos = {
    "aq-icono.svg": svg(ICONO_VB, icono()),
    "aq-icono-negro.svg": svg(ICONO_VB, icono(NEGRO, NEGRO)),
    "aq-icono-blanco.svg": svg(ICONO_VB, icono(BLANCO, BLANCO)),
    "aq-icono-blanco-rojo.svg": svg(ICONO_VB, icono(BLANCO, ROJO)),
    "aq-horizontal.svg": svg(HORIZ_VB, icono() + pal),
    "aq-horizontal-negro.svg": svg(HORIZ_VB, icono(NEGRO, NEGRO) + pal),
    "aq-horizontal-blanco.svg": svg(HORIZ_VB, icono(BLANCO, ROJO) + texto("INGENIERÍA Y CONSULTORÍA", TX, BASE, BLANCO)[0]),
}
for n, s in archivos.items():
    (OUT/n).write_text(s)
    w = 1200 if "icono" in n else 3000
    subprocess.run(["rsvg-convert", "-w", str(w), str(OUT/n), "-o", str(OUT/n.replace(".svg", ".png"))], check=True)
print("ok", HORIZ_VB)
