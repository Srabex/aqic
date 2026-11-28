"""PDF del manual (15 hojas de 1200×820) para mandar por WhatsApp. Uso: python3 herramientas/manual_pdf.py SALIDA.pdf"""
import asyncio, pathlib, sys
from playwright.async_api import async_playwright
R = pathlib.Path(__file__).resolve().parent.parent
CSS = ("@page{size:1200px 820px;margin:0} body{background:#fff} .hoja{zoom:.68;width:1765px;min-height:1205px;margin:0!important;"
       "max-width:none!important;box-shadow:none!important;break-after:page;break-inside:avoid;padding:50px 70px!important} "
       ".indice{display:none} .lienzo{padding:24px!important} #logo .cotas{max-width:520px} .portada{min-height:1205px!important} "
       ".mat{aspect-ratio:1.7} #mockups img{max-height:820px;object-fit:contain}")
async def main(salida):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        pg = await b.new_page(viewport={"width": 1200, "height": 900})
        await pg.goto((R/"diseno/manual/index.html").as_uri()); await pg.wait_for_timeout(1500)
        await pg.add_style_tag(content=CSS)
        hs = await pg.evaluate("[...document.querySelectorAll('.hoja')].map(h=>Math.round(h.getBoundingClientRect().height))")
        print("alturas", hs)
        await pg.pdf(path=salida, width="1200px", height="820px", print_background=True)
        await b.close()
asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else "manual.pdf"))
