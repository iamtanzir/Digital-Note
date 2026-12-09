#!/usr/bin/env python3
"""Generate the Tauri desktop icons in platforms/icons/ from the web icon.

Source of truth is the same artwork the PWA uses: web/dist/icon-512.png
(regenerate it first with `python tools/build_web.py`). Tauri needs PNGs in
several sizes plus .ico (Windows) and .icns (macOS); Pillow writes all three.

    python3 tools/make_tauri_icons.py
"""
from __future__ import annotations

import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "web", "dist", "icon-512.png")
OUT = os.path.join(ROOT, "platforms", "icons")


def main() -> int:
    if not os.path.isfile(SRC):
        raise SystemExit(f"{SRC} not found — run `python tools/build_web.py` first")
    os.makedirs(OUT, exist_ok=True)

    source = Image.open(SRC).convert("RGBA")
    for size in (16, 32, 48, 64, 128, 256, 512):
        resized = source.resize((size, size), Image.Resampling.LANCZOS)
        resized.save(os.path.join(OUT, f"icon-{size}.png"))
        print(f"  icon-{size}.png")

    # Windows .ico with the sizes the shell picks from.
    source.save(
        os.path.join(OUT, "icon.ico"),
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print("  icon.ico")

    # macOS .icns (Pillow writes the container; sizes must be powers of two).
    source.save(
        os.path.join(OUT, "icon.icns"),
        format="ICNS",
        sizes=[(16, 16), (32, 32), (64, 64), (128, 128), (256, 256), (512, 512)],
    )
    print("  icon.icns")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
