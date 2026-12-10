#!/usr/bin/env python3
"""Export the README hero banner PNG from the master SVG.

Master artwork lives in branding/digital-note.svg (1600x900). This script
rasterises it to branding/exports/store/readme-hero-1600x900.png using a
headless Chromium/Edge screenshot — no extra dependencies, and Bengali
text shapes correctly because a real browser does the rendering.

    python3 tools/make_banner.py
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SVG = os.path.join(ROOT, "branding", "digital-note.svg")
OUT = os.path.join(ROOT, "branding", "exports", "store", "readme-hero-1600x900.png")

BROWSER_CANDIDATES = (
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
)


def find_browser() -> str | None:
    for name in ("msedge", "chrome", "chromium", "google-chrome"):
        found = shutil.which(name)
        if found:
            return found
    for path in BROWSER_CANDIDATES:
        if os.path.isfile(path):
            return path
    return None


def main() -> int:
    if not os.path.isfile(SVG):
        raise SystemExit(f"master SVG not found: {SVG}")
    browser = find_browser()
    if not browser:
        raise SystemExit("no Chromium/Edge found for headless rendering")

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        page = os.path.join(tmp, "banner.html")
        with open(page, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(
                "<!doctype html><meta charset='utf-8'>"
                "<style>html,body{margin:0;padding:0;background:#0a0a1a}"
                "img{display:block;width:1600px;height:900px}</style>"
                f"<img src='file:///{SVG.replace(chr(92), '/')}'>"
            )
        result = subprocess.run(
            [
                browser,
                "--headless=new",
                "--disable-gpu",
                "--hide-scrollbars",
                "--force-device-scale-factor=1",
                "--window-size=1600,900",
                f"--screenshot={OUT}",
                f"file:///{page.replace(chr(92), '/')}",
            ],
            capture_output=True,
            text=True,
        )
    if result.returncode != 0 or not os.path.isfile(OUT):
        raise SystemExit(f"banner export failed:\n{result.stderr[-2000:]}")
    print(f"wrote {OUT} ({os.path.getsize(OUT)} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
