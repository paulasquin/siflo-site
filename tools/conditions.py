"""Builds /conditions/ (French) and /en/terms/ (English), the terms of use, plus the /terms/ redirect.

The text is written in `siflo/docs/play/terms.md`, as the privacy policy is; never edit the pages by hand. From the repository root:

    uv run --with markdown python tools/conditions.py [path/to/siflo]
"""

import html
import re
import sys
from pathlib import Path

import markdown

from build import CONTACT, PUBLISHER, ROOT, STYLE, write

SIFLO = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT.parent / "siflo")
SITE = "https://siflo.app"

PAGES = {
    "fr": {
        "path": "conditions/", "up": "../", "home": "../", "title": "Conditions d'utilisation",
        "description": "Siflo est gratuit pour un usage personnel, pour toujours. Conditions d'utilisation et usage professionnel.",
        "other": ("en", "English", "../en/terms/?lang=en"),
    },
    "en": {
        "path": "en/terms/", "up": "../../", "home": "../../en/", "title": "Terms of use",
        "description": "Siflo is free for personal use, forever. Terms of use and professional use.",
        "other": ("fr", "Français", "../../conditions/?lang=fr"),
    },
}

# Same language pick as the home page: ?lang=, then the visitor's saved choice, then the browser languages.
PICK = """<script>
  (function () {
    var ok = ['fr', 'en'], lang = null;
    try {
      var q = new URLSearchParams(location.search).get('lang');
      if (ok.indexOf(q) >= 0) { lang = q; localStorage.setItem('lang', q); }
      else if (ok.indexOf(localStorage.getItem('lang')) >= 0) lang = localStorage.getItem('lang');
    } catch (e) {}
    var bot = navigator.webdriver || /bot|crawl|spider|slurp|lighthouse/i.test(navigator.userAgent);
    if (!lang && bot) lang = 'fr';
    if (!lang) {
      var ls = navigator.languages || [navigator.language || ''];
      for (var i = 0; i < ls.length && !lang; i++) { var b = String(ls[i]).slice(0, 2).toLowerCase(); if (ok.indexOf(b) >= 0) lang = b; }
    }
    if ((lang || 'en') === 'en' && !bot) location.replace('../en/terms/' + location.hash);
  })();
</script>
"""

SAVE = """<script>
  try { if (new URLSearchParams(location.search).get('lang') === 'en') localStorage.setItem('lang', 'en'); } catch (e) {}
</script>
"""

REDIRECT = """<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Siflo</title>
<meta http-equiv="refresh" content="0; url=../en/terms/">
<link rel="canonical" href="https://siflo.app/en/terms/">
<a href="../en/terms/">Terms of use</a>
"""


def halves() -> dict[str, str]:
    text = (SIFLO / "docs" / "play" / "terms.md").read_text()
    text = "\n".join(line for line in text.splitlines() if not line.startswith(">"))
    fr, en = text.split("## Français\n", 1)[1].split("## English\n", 1)
    return {"fr": fr, "en": en}


def body(text: str, lang: str) -> str:
    out = markdown.markdown(re.sub(r"^### ", "## ", text, flags=re.M), extensions=["extra", "sane_lists"])
    out = re.sub(r"<h2>(\d+)\.", r'<h2 id="article-\1">\1.', out)
    out = re.sub(r"<p><strong>(En bref|In short)</strong></p>\s*<ul>(.*?)</ul>", r'<div class="short"><p><strong>\1</strong></p><ul>\2</ul></div>', out, count=1, flags=re.S)
    if lang == "fr":
        out = re.sub(r" ([:;!?»€])", "\u202f\\1", out).replace("« ", "«\u202f")
    return out.replace(CONTACT, f'<span class="mail">{CONTACT}</span>')


def page(lang: str, text: str) -> str:
    p = PAGES[lang]
    code, name, href = p["other"]
    return f"""<!doctype html>
<!-- Built by tools/conditions.py from docs/play/terms.md of the Siflo repository: do not edit, run it again. -->
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Siflo — {html.escape(p["title"], quote=False)}</title>
<meta name="description" content="{html.escape(p["description"])}">
<link rel="canonical" href="{SITE}/{p["path"]}">
<link rel="alternate" hreflang="fr" href="{SITE}/conditions/">
<link rel="alternate" hreflang="en" href="{SITE}/en/terms/">
<link rel="alternate" hreflang="x-default" href="{SITE}/conditions/">
{PICK if lang == "fr" else SAVE}<link rel="icon" href="{p["up"]}assets/icon.png">
<style>{STYLE}.short {{ border-left: 4px solid var(--accent); padding: 2px 0 2px 18px; margin: 24px 0; }}
.short p, .short ul {{ margin: 6px 0; }}
li {{ margin: .35em 0; }}
</style>
</head>
<body>
<main>
<header>
  <img src="{p["up"]}assets/icon.png" alt="">
  <a href="{p["home"]}">Siflo</a>
  <nav><a lang="{code}" hreflang="{code}" href="{href}">{name}</a></nav>
</header>
<h1>{html.escape(p["title"], quote=False)}</h1>
{body(text, lang)}
<footer>{html.escape(PUBLISHER)} — <span class="mail">{CONTACT}</span></footer>
</main>
</body>
</html>
"""


def main() -> None:
    for lang, text in halves().items():
        write(PAGES[lang]["path"] + "index.html", page(lang, text))
    write("terms/index.html", REDIRECT)


if __name__ == "__main__":
    main()
