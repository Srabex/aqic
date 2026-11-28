"""Genera og.jpg desde diseno/og.html (los íconos: herramientas/icono.py). Uso: python3 herramientas/generar.py"""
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
        await b.close()
    Image.open(R / "diseno/og.png").convert("RGB").save(R / "public/og.jpg", quality=86, optimize=True)
    (R / "diseno/og.png").unlink()
asyncio.run(main())
