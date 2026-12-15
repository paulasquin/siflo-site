"""Builds /licences/ and /en/licences/: the open-source licences of what Siflo ships, per app (Android, iPhone, Siflo Web).

The list is generated in the Siflo repository (`scripts/licences.py` writes `licenses/licenses.json`); this script only publishes it,
as the privacy policy is. Run it after each release, from this repository, with the path of the Siflo checkout at the release tag:

    python3 tools/licences.py ../siflo

then `python3 tools/activities.py` if the sitemap needs its date. Never edit `licences/` or `en/licences/` by hand.
"""

import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://siflo.app"
APPS = ("android", "ios", "web")

L = {
    "fr": {
        "title": "Siflo — Licences open source",
        "description": "Les composants open source des applications Siflo (Android, iPhone, Siflo Web) et leurs licences.",
        "h1": "Licences open source",
        "lead": "Siflo est gratuit. Ces composants sont dans ses applications&nbsp;; leurs licences s’appliquent à eux, pas à Siflo. La même liste est dans l’application, dans Réglages › Aide et à propos.",
        "apps": {"android": "Android", "ios": "iPhone", "web": "Siflo Web"},
        "map": "Données de carte&nbsp;: © contributeurs d’OpenStreetMap (ODbL) et les autres sources, listées sur la page <a href=\"{sources}\">Sources de la carte</a>.",
        "texts": "Textes des licences",
        "site": "site", "colon": "&nbsp;",
        "lang_name": "English", "lang_code": "en", "lang_href": "../en/licences/?lang=en", "home": "../", "assets": "../assets/icon.png",
        "terms": {
            "Used under the Google APIs Terms of Service and the Android Software Development Kit License.":
                "Utilisés selon les conditions d’utilisation des API Google et la licence du kit de développement Android.",
            "Used under the Connect IQ SDK License Agreement.": "Utilisé selon le contrat de licence du SDK Connect IQ.",
        },
        "licence_terms": {"MIT (also Apache-2.0 or ISC)": "MIT (ou Apache-2.0 ou ISC)", "Google's terms":"Conditions de Google", "Garmin's terms": "Conditions de Garmin"},
        "sources": "../sources/", "footer": "Guardia SAS — SIREN 910 991 140",
    },
    "en": {
        "title": "Siflo — Open-source licences",
        "description": "The open-source components of the Siflo apps (Android, iPhone, Siflo Web) and their licences.",
        "h1": "Open-source licences",
        "lead": "Siflo is free. These components ship in its apps; their licences apply to them, not to Siflo. The same list is in the app, under Settings › Help and about.",
        "apps": {"android": "Android", "ios": "iPhone", "web": "Siflo Web"},
        "map": "Map data: © OpenStreetMap contributors (ODbL) and the other sources, listed on the <a href=\"{sources}\">Map sources</a> page.",
        "texts": "Licence texts",
        "site": "website", "colon": "",
        "lang_name": "Français", "lang_code": "fr", "lang_href": "../../licences/?lang=fr", "home": "../../en/", "assets": "../../assets/icon.png",
        "terms": {}, "licence_terms": {},
        "sources": "../sources/", "footer": "Guardia SAS — SIREN 910 991 140",
    },
}

HEAD = """<!doctype html>
<!-- Built by tools/licences.py from licenses/licenses.json of the Siflo repository: do not edit, run it again. -->
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{description}">
<link rel="canonical" href="{site}{path}">
<link rel="alternate" hreflang="fr" href="{site}/licences/">
<link rel="alternate" hreflang="en" href="{site}/en/licences/">
<link rel="alternate" hreflang="x-default" href="{site}/licences/">
{script}<link rel="icon" href="{assets}">
<style>
:root {{ color-scheme: light dark; --fg: #1f1b18; --muted: #6a625c; --bg: #fffbf8; --line: #eee4dc; --accent: #d95a00; }}
@media (prefers-color-scheme: dark) {{ :root {{ --fg: #efe9e4; --muted: #a99f97; --bg: #17130f; --line: #2f2822; --accent: #ff8a3d; }} }}
* {{ box-sizing: border-box; }}
body {{ font: 16px/1.6 -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; color: var(--fg); background: var(--bg); margin: 0; }}
main {{ max-width: 720px; margin: 0 auto; padding: 32px 20px 64px; }}
header {{ display: flex; align-items: center; gap: 12px; padding-bottom: 16px; border-bottom: 1px solid var(--line); }}
header img {{ width: 40px; height: 40px; border-radius: 10px; }}
header a {{ color: inherit; text-decoration: none; font-weight: 600; font-size: 1.15em; }}
nav {{ margin-left: auto; display: flex; gap: 16px; font-size: .95em; }}
nav a {{ font-weight: 400; font-size: 1em; color: var(--muted); }}
h1 {{ font-size: 1.7em; line-height: 1.25; margin: 1.2em 0 .4em; }}
h2 {{ font-size: 1.2em; margin-top: 2em; }}
a {{ color: var(--accent); }}
.mail {{ user-select: all; -webkit-user-select: all; white-space: nowrap; }}
li {{ margin: .5em 0; }}
.lead {{ font-size: 1.15em; color: var(--muted); }}
.apps {{ display: flex; gap: 16px; padding: 0; list-style: none; }}
.v, .cr {{ color: var(--muted); }}
details {{ margin: .6em 0; border-top: 1px solid var(--line); padding-top: .6em; }}
summary {{ cursor: pointer; font-weight: 600; }}
pre {{ white-space: pre-wrap; overflow-wrap: anywhere; font: .85em/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--muted); }}
footer {{ margin-top: 48px; padding-top: 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: .85em; }}
</style>
</head>
<body>
<main>
<header>
  <img src="{assets}" alt="">
  <a href="{home}">Siflo</a>
  <nav><a lang="{other}" hreflang="{other}" href="{lang_href}">{lang_name}</a></nav>
</header>
"""

REDIRECT = """<script>
  // Same language pick as the home page: ?lang=, then the visitor's saved choice, then the browser languages.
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
    if ((lang || 'en') === 'en' && !bot) location.replace('../en/licences/' + location.hash);
  })();
</script>
"""

NO_REDIRECT = """<script>
  try { if (new URLSearchParams(location.search).get('lang') === 'en') localStorage.setItem('lang', 'en'); } catch (e) {}
</script>
"""


OPEN = """<script>
  // A licence name links to its text: open it.
  function openText() { var d = document.getElementById(location.hash.slice(1)); if (d && d.tagName === 'DETAILS') d.open = true; }
  addEventListener('hashchange', openText); openText();
</script>
"""


def esc(s: str) -> str:
    return html.escape(s, quote=False)


def anchor(key: str) -> str:
    return "t-" + re.sub(r"[^a-z0-9]+", "-", key.lower()).strip("-")


def short(name: str) -> str:
    return name.split(" (")[0]


def label(key: str, components: list) -> str:
    users = [c for c in components if c.get("text") == key]
    if all(c["licence"].startswith(key) for c in users):
        return key
    return f"{users[0]['licence']} — " + ", ".join(dict.fromkeys(short(c["name"]) for c in users))


def item(c: dict, t: dict) -> str:
    licence = esc(t["licence_terms"].get(c["licence"], c["licence"]))
    if c.get("text"):
        licence = f'<a href="#{anchor(c["text"])}">{licence}</a>'
    version = f' <span class="v">{esc(c["version"])}</span>' if c.get("version") else ""
    out = f"<strong>{esc(c['name'])}</strong>{version}{t['colon']}: {licence}"
    if c.get("copyright"):
        out += f'<span class="cr">, {esc(c["copyright"].rstrip("."))}</span>'
    out += f'. <a href="{html.escape(c["url"], quote=True)}">{t["site"]}</a>'
    if c.get("terms"):
        if t["terms"] and c["terms"] not in t["terms"]:
            raise SystemExit(f"no French translation for the terms: {c['terms']}")
        out += f"<br>{esc(t['terms'].get(c['terms'], c['terms']))}"
    return f"<li>{out}</li>"


def page(lang: str, data: dict) -> str:
    t = L[lang]
    comps = data["components"]
    path = "/licences/" if lang == "fr" else "/en/licences/"
    s = HEAD.format(lang=lang, title=t["title"], description=t["description"], site=SITE, path=path, script=REDIRECT if lang == "fr" else NO_REDIRECT,
                    assets=t["assets"], home=t["home"], other=t["lang_code"], lang_href=t["lang_href"], lang_name=t["lang_name"])
    s += f'<h1>{t["h1"]}</h1>\n<p class="lead">{t["lead"]}</p>\n'
    shown = [a for a in APPS if any(a in c["platforms"] for c in comps)]
    s += '<ul class="apps">' + "".join(f'<li><a href="#{a}">{t["apps"][a]}</a></li>' for a in shown) + "</ul>\n"
    for a in shown:
        s += f'<h2 id="{a}">{t["apps"][a]}</h2>\n<ul>\n' + "\n".join(item(c, t) for c in comps if a in c["platforms"]) + "\n</ul>\n"
    s += f'<p>{t["map"].format(sources=t["sources"])}</p>\n'
    s += f'<h2>{t["texts"]}</h2>\n'
    for key, text in data["texts"].items():
        s += f'<details id="{anchor(key)}"><summary>{esc(label(key, comps))}</summary><pre>{esc(text)}</pre></details>\n'
    s += f'<footer>{t["footer"]} — <span class="mail">contact@siflo.app</span></footer>\n</main>\n{OPEN}</body>\n</html>\n'
    return s


def main() -> None:
    src = Path(sys.argv[1] if len(sys.argv) > 1 else "../siflo") / "licenses" / "licenses.json"
    data = json.loads(src.read_text())
    unused = [k for k in data["texts"] if not any(c.get("text") == k for c in data["components"])]
    assert not unused, f"licence texts that no component uses: {unused}"
    for lang, out in (("fr", ROOT / "licences" / "index.html"), ("en", ROOT / "en" / "licences" / "index.html")):
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(page(lang, data))
        print(out.relative_to(ROOT))


if __name__ == "__main__":
    main()
