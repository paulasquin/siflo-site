"""Writes the partners from assets/partenaires/partenaires.json into the pages: the « Ils nous accompagnent » row of the home
page's footer (index.html here, en/index.html through tools/en.py) and the trademark lines of the sources page (sources/index.html,
en/sources/index.html). Each block sits between <!-- partenaires … --> and <!-- /partenaires -->; tools/activities.py runs this
first and leaves the row out of the activity pages.

A partner: nom, logo (an SVG next to the JSON), couleur ("officielle": the file as it is, in an <img>; "texte": the SVG written
into the page, drawn with fill="currentColor" in the footer's text colour, only when the partner's guidelines allow it), largeur
(px), mention, lien and marque in fr and en. OVHcloud's logo is its official white version at 120 px, the minimum of its
guidelines, never recoloured; its mention is the only wording the OVHcloud Startup contract allows (art. 9.4.2).

    python3 tools/partners.py
"""

import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "assets/partenaires"
START = "<!-- partenaires: written by tools/partners.py from assets/partenaires/partenaires.json -->"
BLOCK = re.compile(r"( *)<!-- partenaires: .*?<!-- /partenaires -->\n", re.S)


def load() -> dict:
    d = json.loads((DIR / "partenaires.json").read_text())
    for p in d["partenaires"]:
        assert (DIR / p["logo"]).is_file(), f"{p['nom']}: no logo {p['logo']}"
        assert p["couleur"] in ("officielle", "texte"), f"{p['nom']}: couleur {p['couleur']}"
        for lang in ("fr", "en"):
            assert p["mention"][lang].strip() and p["marque"][lang].strip(), f"{p['nom']}: empty text ({lang})"
            assert p["lien"][lang].startswith("https://"), f"{p['nom']}: lien {p['lien'][lang]}"
    return d


def logo(p: dict) -> str:
    svg = (DIR / p["logo"]).read_text()
    x, y, w, h = map(float, re.search(r'viewBox="([^"]+)"', svg).group(1).split())
    width, height = p["largeur"], round(p["largeur"] * h / w)
    if p["couleur"] == "officielle":
        return f'<img src="assets/partenaires/{p["logo"]}" width="{width}" height="{height}" alt="{html.escape(p["nom"])}">'
    return re.sub(r"<svg\b", f'<svg width="{width}" height="{height}"', svg.strip(), count=1)


def footer(d: dict, lang: str, indent: str) -> str:
    items = "".join(f'\n{indent}    <li><a href="{p["lien"][lang]}">{logo(p)}<span>{html.escape(p["mention"][lang])}</span></a></li>'
                    for p in d["partenaires"])
    return (f'{indent}{START}\n{indent}<div class="wrap"><div class="partners">\n'
            f'{indent}  <p class="partners-title">{html.escape(d["titre"][lang])}</p>\n'
            f'{indent}  <ul>{items}\n{indent}  </ul>\n{indent}</div></div>\n{indent}<!-- /partenaires -->\n')


def trademarks(d: dict, lang: str, indent: str) -> str:
    items = "".join(f"\n<li>{html.escape(p['marque'][lang])}</li>" for p in d["partenaires"])
    return f"{START}\n<h2>{'Marques' if lang == 'fr' else 'Trademarks'}</h2>\n<ul>{items}\n</ul>\n<!-- /partenaires -->\n"


def write(s: str, block) -> str:
    s, n = BLOCK.subn(lambda m: block(m.group(1)), s, count=1)
    assert n == 1, "no <!-- partenaires --> block"
    return s


def strip(s: str) -> str:
    return BLOCK.sub("", s, count=1)


def main() -> None:
    d = load()
    for path, lang, block in (("index.html", "fr", footer), ("sources/index.html", "fr", trademarks), ("en/sources/index.html", "en", trademarks)):
        f = ROOT / path
        f.write_text(write(f.read_text(), lambda indent: block(d, lang, indent)))
        print(path)


if __name__ == "__main__":
    main()
