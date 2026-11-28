"""Genera og.jpg e íconos desde diseno/ y public/favicon.svg. Uso: python3 herramientas/generar.py"""
import pathlib, asyncio
from playwright.async_api import async_playwright
from PIL import Image
R = pathlib.Path(__file__).resolve().parent.parent
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome") if pathlib.Path("/usr/bin/google-chrome").exists() else await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1200, "height": 630})
        await pg.goto((R / "diseno/og.html").as_uri()); await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(R / "diseno/og.png"))
        svg = (R / "public/favicon.svg").read_text()
        for n, s in [("icon-512.png", 512), ("icon-192.png", 192), ("apple-touch-icon.png", 180), ("favicon-32.png", 32)]:
            q = await b.new_page(viewport={"width": s, "height": s})
            await q.set_content(f'<style>body{{margin:0}}svg{{width:{s}px;height:{s}px;display:block}}</style>{svg}')
            await q.screenshot(path=str(R / "public" / n))
        await b.close()
    Image.open(R / "diseno/og.png").convert("RGB").save(R / "public/og.jpg", quality=86, optimize=True)
    (R / "diseno/og.png").unlink()
    # apple-touch-icon sin esquinas redondeadas: fondo lleno
    a = Image.open(R / "public/apple-touch-icon.png").convert("RGBA"); f = Image.new("RGBA", a.size, "#16191d"); f.alpha_composite(a); f.convert("RGB").save(R / "public/apple-touch-icon.png")
    Image.open(R / "public/icon-512.png").save(R / "public/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
asyncio.run(main())
