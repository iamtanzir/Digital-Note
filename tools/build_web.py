#!/usr/bin/env python3
"""Assemble the static web app into `web/dist` and make it an installable PWA.

    python3 tools/build_web.py

The web app is plain HTML/CSS/JS on purpose: browsers shape complex scripts
(Bengali conjuncts and vowel signs) correctly, while the Rust/egui UI that
used to be built here has no text shaping at all, so Bengali text came out
garbled. The Rust code is still used for the native desktop builds.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from glob import glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "web")
DIST = os.path.join(SRC, "dist")

FILES = ("index.html", "styles.css", "app.js", "calc.js", "tools-extra.js", "qr.js", "sync.js", "sw-register.js")
DIRS = ("fonts",)

REQUIRED_ENTRY_FIELDS = ("id", "title", "category", "syntax", "description", "example")


def validate_packs() -> None:
    """Fail the build on a malformed knowledge pack.

    The web app fetches packs at runtime and silently skips any file that does
    not parse, which used to mean a typo in one JSON file only showed up as a
    missing pack in the UI. Validate here so CI catches it instead.
    """
    paths = sorted(glob(os.path.join(ROOT, "data", "*.json")))
    if not paths:
        raise SystemExit("data/: no knowledge packs found")

    total = 0
    for path in paths:
        name = os.path.basename(path)
        try:
            with open(path, encoding="utf-8") as handle:
                pack = json.load(handle)
        except (OSError, json.JSONDecodeError) as exc:
            raise SystemExit(f"data/{name}: invalid JSON — {exc}") from exc

        if not isinstance(pack, dict):
            raise SystemExit(f"data/{name}: top level must be an object")
        if not isinstance(pack.get("name"), str) or not pack["name"].strip():
            raise SystemExit(f"data/{name}: missing non-empty 'name'")
        if not isinstance(pack.get("icon"), str) or not pack["icon"].strip():
            raise SystemExit(f"data/{name}: missing non-empty 'icon'")
        entries = pack.get("entries")
        if not isinstance(entries, list) or not entries:
            raise SystemExit(f"data/{name}: 'entries' must be a non-empty array")

        seen: set[str] = set()
        for index, entry in enumerate(entries):
            if not isinstance(entry, dict):
                raise SystemExit(f"data/{name}: entry {index} must be an object")
            for field in REQUIRED_ENTRY_FIELDS:
                value = entry.get(field)
                if not isinstance(value, str) or not value.strip():
                    raise SystemExit(
                        f"data/{name}: entry {index} has missing/empty '{field}'"
                    )
            entry_id = entry["id"]
            if entry_id in seen:
                raise SystemExit(f"data/{name}: duplicate entry id '{entry_id}'")
            seen.add(entry_id)
            tags = entry.get("tags")
            if not isinstance(tags, list) or not all(isinstance(t, str) for t in tags):
                raise SystemExit(f"data/{name}: entry '{entry_id}' has invalid 'tags'")
        total += len(entries)

    print(f"Validated {len(paths)} packs · {total} formulas/entries")


def main() -> int:
    validate_packs()

    if os.path.isdir(DIST):
        shutil.rmtree(DIST)
    os.makedirs(DIST)

    for name in FILES:
        shutil.copy2(os.path.join(SRC, name), os.path.join(DIST, name))

    for name in DIRS:
        shutil.copytree(os.path.join(SRC, name), os.path.join(DIST, name))

    # Platform brand marks (Windows/Linux/Apple/Android) live in assets/logos so
    # the README and the in-app download list use the same files.
    shutil.copytree(os.path.join(ROOT, "assets", "logos"), os.path.join(DIST, "logos"))

    # The web bundle is a distributed build, so carry the licence with it.
    shutil.copy2(os.path.join(ROOT, "LICENSE"), os.path.join(DIST, "LICENSE"))

    # The knowledge packs are shared with the Rust build, so they stay in ./data.
    shutil.copytree(os.path.join(ROOT, "data"), os.path.join(DIST, "data"))

    # Cloudflare Workers static assets read `_headers` from the asset root and
    # strip it from what it serves; GitHub Pages simply ignores it. LICENSE has
    # no file extension, so without this rule Workers sends it with no
    # Content-Type at all and browsers download it instead of displaying it.
    with open(os.path.join(DIST, "_headers"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write(
            "# Cloudflare Workers static-asset headers (ignored by GitHub Pages).\n"
            "/LICENSE\n"
            "  Content-Type: text/plain; charset=utf-8\n"
            "  Content-Disposition: inline\n"
        )

    print(f"Copied web app into {DIST}")

    result = subprocess.run(
        [sys.executable, os.path.join(ROOT, "tools", "make_pwa.py"), DIST],
        check=False,
    )
    return result.returncode


if __name__ == "__main__":
    raise SystemExit(main())
