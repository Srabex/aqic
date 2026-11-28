"""Rehace los íconos con el ícono real de AQ (diseno/aq-icono.rle, sacado de AQ-Icons.png del WordPress).
Uso: python3 herramientas/icono.py"""
import re, pathlib
from PIL import Image, ImageFilter
R = pathlib.Path(__file__).resolve().parent.parent
COL = {"w": (255,255,255), "m": (175,175,175), "d": (100,100,100), "k": (17,17,17), "r": (237,28,14)}
filas = (R/"diseno/aq-icono.rle").read_text().split()
assert len(filas) == 256, len(filas)
im = Image.new("RGB", (256,256), "white"); px = im.load()
for y, f in enumerate(filas):
    x = 0
    for c, n in re.findall(r"([wmdkr])(\d*)", f):
        for _ in range(int(n or 1)):
            px[x, y] = COL[c]; x += 1
    assert x == 256, (y, x)
im = im.filter(ImageFilter.SMOOTH)
grande = im.resize((512,512), Image.LANCZOS)
grande.save(R/"public/icon-512.png", optimize=True)
grande.save(R/"public/img/aq-icono-512.png", optimize=True) if (R/"public/img").exists() else None
for n, s in [("icon-192.png",192), ("apple-touch-icon.png",180), ("favicon-32.png",32)]:
    grande.resize((s,s), Image.LANCZOS).save(R/"public"/n, optimize=True)
grande.resize((48,48), Image.LANCZOS).save(R/"public/favicon.ico", sizes=[(16,16),(32,32),(48,48)])
print("ok")
