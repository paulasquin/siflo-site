"""Logo files of the brand guidelines page (/charte/), in assets/charte/: the app icon, the white whistle alone and the
logo (the site's top-bar mark and « Siflo » in Unbounded 600, the letters as outlines), as SVG and PNG, and
siflo-charte.zip with all of them and the press kit's 1024 px icon.

The whistle is the app's (app/src/main/res/drawable/ic_launcher_foreground.xml in paulasquin/siflo, 108 × 108, on
siflo_orange #FF6A00); the logo copies the site's `.brand` (css/style.css): a 30 px mark with 9 px corners, the whistle
at 24 px, a 10 px gap, the name at 17 px with .01em spacing. Run it after any change to these:

    uv run --with fonttools --with brotli --with uharfbuzz --with playwright python tools/charte.py
"""
import asyncio
import zipfile
from pathlib import Path

import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "charte"
ORANGE, WHITE, INK_DARK, INK_LIGHT = "#FF6A00", "#FFFFFF", "#1F1B18", "#F6EFE9"
WHISTLE = """<path fill="{c}" d="M23,46h22a12,12 0,1 1,0 24h-6a16,16 0,0 1,-16 -16z"/>
<g fill="none" stroke="{c}" stroke-width="4" stroke-linecap="round"><path d="M61,44a14,14 0,0 1,0 20"/><path d="M67,38a22,22 0,0 1,0 32"/><path d="M73,32a30,30 0,0 1,0 44"/></g>"""


def svg(view: str, w: float, h: float, body: str) -> str:
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}" width="{w:g}" height="{h:g}">\n{body}\n</svg>\n'


def wordmark(size: float, spacing: float, x0: float, baseline: float, colour: str) -> tuple[str, float]:
    """« Siflo » in Unbounded 600 as one path, shaped like the browser does (ligatures, kerning); returns it and its advance."""
    font = TTFont(ROOT / "assets/fonts/unbounded-latin.woff2")
    instantiateVariableFont(font, {"wght": 600}, inplace=True)
    font.flavor = None
    tmp = OUT / ".unbounded-600.ttf"
    font.save(tmp)
    face = hb.Face(tmp.read_bytes())
    tmp.unlink()
    upm = face.upem
    buf = hb.Buffer()
    buf.add_str("Siflo")
    buf.guess_segment_properties()
    hb.shape(hb.Font(face), buf)
    glyphs, order = font.getGlyphSet(), font.getGlyphOrder()
    pen = SVGPathPen(glyphs)
    k, x = size / upm, x0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        glyphs[order[info.codepoint]].draw(TransformPen(pen, (k, 0, 0, -k, x + pos.x_offset * k, baseline - pos.y_offset * k)))
        x += pos.x_advance * k + spacing * size
    return f'<path fill="{colour}" d="{pen.getCommands()}"/>', x - spacing * size - x0


def logo(text_colour: str) -> str:
    size, line = 17, 17 * (995 + 245) / 1000  # hhea ascent and descent: the line box flex centres on the mark
    baseline = 15 - line / 2 + 17 * 0.995
    word, width = wordmark(size, 0.01, 40, baseline, text_colour)
    mark = (f'<rect width="30" height="30" rx="9" fill="{ORANGE}"/>\n'
            f'<g transform="translate(3 3) scale({24 / 70:.6f}) translate(-18 -19)">{WHISTLE.format(c=WHITE)}</g>')
    w = 40 + width
    return svg(f"0 0 {w:.2f} 30", w * 8, 240, mark + "\n" + word)


FILES = {
    "siflo-icone.svg": svg("0 0 108 108", 1024, 1024, f'<rect width="108" height="108" fill="{ORANGE}"/>\n' + WHISTLE.format(c=WHITE)),
    # The whistle's own bounds: the body from x 23, the outer arc (centre 52.6, 54, radius 30) plus half its stroke.
    "siflo-symbole-blanc.svg": svg("23 30 61.6 48", 616, 480, WHISTLE.format(c=WHITE)),
    "siflo-logo-fond-sombre.svg": None,
    "siflo-logo-fond-clair.svg": None,
}


async def pngs(names):
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        pg = await b.new_page(device_scale_factor=2)
        for name in names:
            src = (OUT / name).read_text()
            await pg.set_content(f'<body style="margin:0;background:transparent">{src}</body>')
            await pg.locator("svg").screenshot(path=str(OUT / name.replace(".svg", ".png")), omit_background=True)
            print(f"assets/charte/{name.replace('.svg', '.png')}")
        await b.close()


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    FILES["siflo-logo-fond-sombre.svg"] = logo(INK_LIGHT)
    FILES["siflo-logo-fond-clair.svg"] = logo(INK_DARK)
    for name, content in FILES.items():
        (OUT / name).write_text(content)
        print(f"assets/charte/{name}")
    asyncio.run(pngs([n for n in FILES if n != "siflo-icone.svg"]))
    with zipfile.ZipFile(OUT / "siflo-charte.zip", "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(OUT.glob("siflo-*.*")):
            if f.suffix != ".zip":
                z.write(f, f.name)
        z.write(ROOT / "assets/presse/siflo-icone.png", "siflo-icone.png")
    print("assets/charte/siflo-charte.zip")
