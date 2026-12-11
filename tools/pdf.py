"""Prints the one-page PDFs of /reporters/ and /organisateurs/ from their print styles with headless Chrome, French and
English, then checks each is one page in the right language (pdfinfo and pdftotext, Homebrew's poppler). Headless Chrome
picks a page language of its own: each PDF is printed from ?lang=fr or ?lang=en with --lang to match.

    python3 tools/pdf.py
"""

import functools
import http.server
import subprocess
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PDFS = {
    "reporters/siflo-reporters-{}.pdf": "reporters/",
    "organisateurs/siflo-organisateurs-{}.pdf": "organisateurs/",
}
# A line each language prints and the other does not: the address line at the bottom.
MARK = {"fr": "Écrire à Paul, fondateur", "en": "Email Paul, founder"}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main() -> None:
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    port = server.server_address[1]
    profile = ROOT / ".pdf-chrome"
    bad = []
    try:
        for out, page in PDFS.items():
            for lang in ("fr", "en"):
                pdf = ROOT / out.format(lang)
                subprocess.run([CHROME, "--headless=new", "--disable-gpu", f"--user-data-dir={profile}", f"--lang={lang}",
                                "--no-pdf-header-footer", "--virtual-time-budget=4000", f"--print-to-pdf={pdf}",
                                f"http://127.0.0.1:{port}/{page}?lang={lang}"], check=True, capture_output=True)
                pages = next(l.split()[1] for l in subprocess.run(["pdfinfo", pdf], capture_output=True, text=True,
                                                                     check=True).stdout.splitlines() if l.startswith("Pages:"))
                text = subprocess.run(["pdftotext", pdf, "-"], capture_output=True, text=True, check=True).stdout
                ok = pages == "1" and MARK[lang] in text and all(MARK[o] not in text for o in MARK if o != lang)
                print(f"{'ok ' if ok else 'BAD'} {pdf.relative_to(ROOT)}: {pages} page(s), {lang}")
                if not ok:
                    bad.append(pdf)
    finally:
        server.shutdown()
        subprocess.run(["rm", "-rf", profile])
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
