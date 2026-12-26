"""Social images of the identities' pages (assets/og-<activity>.jpg, og-<activity>-en.jpg, and og.jpg for the home pages): the page's
hero at 1200 × 630, taken with the local Chrome on the GPU. Serve the site first, then:

    python3 -m http.server 8792 --bind 127.0.0.1 &
    uv run --with playwright python tools/og.py [--url=http://127.0.0.1:8792]

With --link, only assets/og-lien.jpg, the one picture of the app links (/j, /a, /m, /c, /groupe, /id) and of /proche: the logo alone,
no words to translate, inside the middle square some chat apps crop to. It needs no server.
"""
import asyncio
import json
import subprocess
import sys
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
URL = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--url=")), "http://127.0.0.1:8792")


LINK = """<body style="margin:0;height:630px;display:grid;place-items:center;background:radial-gradient(90% 120% at 50% 115%,#c4622a 0%,#4a3330 45%,#161a28 100%)">%s</body>"""


async def link():
    logo = (ROOT / "assets/charte/siflo-logo-fond-sombre.svg").read_text().replace("<svg ", '<svg style="width:480px;height:auto" ', 1)
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        pg = await b.new_page(viewport={"width": 1200, "height": 630})
        await pg.set_content(LINK.replace("%s", logo))
        await pg.screenshot(path=str(ROOT / "assets/og-lien.jpg"), type="jpeg", quality=88)
        await b.close()


async def main():
    code = "import { PAGES } from './js/activity-data.js'; console.log(JSON.stringify(PAGES));"
    pages = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", code], cwd=ROOT, text=True))
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome", args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"])
        for act in ("general", "canyon", "mountain", "cave", "gathering"):
            for lang, suffix in (("fr", ""), ("en", "-en")):
                if act == "general" and lang == "en":  # the home pages (general) share assets/og.jpg
                    continue
                ctx = await b.new_context(viewport={"width": 1200, "height": 630})
                pg = await ctx.new_page()
                await pg.goto(URL + pages[act][lang]["path"], wait_until="load")
                await pg.wait_for_function("document.getElementById('loader').classList.contains('done')", timeout=120000)
                await pg.add_style_tag(content=".scroll-cue{visibility:hidden!important}")
                await pg.wait_for_timeout(5000)
                out = ROOT / "assets" / ("og.jpg" if act == "general" else f"og-{act}{suffix}.jpg")
                await pg.screenshot(path=str(out), type="jpeg", quality=84)
                print(out.relative_to(ROOT))
                await ctx.close()
        await b.close()

asyncio.run(link() if "--link" in sys.argv else main())
