#!/usr/bin/env python3
"""Assemble the static web app into `web/dist` and make it an installable PWA.

    python3 tools/build_web.py

The web app is plain HTML/CSS/JS on purpose: browsers shape complex scripts
(Bengali conjuncts and vowel signs) correctly, while the Rust/egui UI that
used to be built here has no text shaping at all, so Bengali text came out
garbled. The Rust code is still used for the native desktop builds.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "web")
DIST = os.path.join(SRC, "dist")

FILES = ("index.html", "styles.css", "app.js", "tools-extra.js", "qr.js", "sync.js")
DIRS = ("fonts",)


def main() -> int:
    if os.path.isdir(DIST):
        shutil.rmtree(DIST)
    os.makedirs(DIST)

    for name in FILES:
        shutil.copy2(os.path.join(SRC, name), os.path.join(DIST, name))

    for name in DIRS:
        shutil.copytree(os.path.join(SRC, name), os.path.join(DIST, name))

    # The knowledge packs are shared with the Rust build, so they stay in ./data.
    shutil.copytree(os.path.join(ROOT, "data"), os.path.join(DIST, "data"))

    print(f"Copied web app into {DIST}")

    result = subprocess.run(
        [sys.executable, os.path.join(ROOT, "tools", "make_pwa.py"), DIST],
        check=False,
    )
    return result.returncode


if __name__ == "__main__":
    raise SystemExit(main())
