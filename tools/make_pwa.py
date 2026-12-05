#!/usr/bin/env python3
"""Turn the static web app into an installable, fully offline PWA.

Run after `python tools/build_web.py` (or directly on any folder that has an
index.html):

    python3 tools/make_pwa.py web/dist

It generates the icons, a web app manifest and a service worker that precaches
every produced file, then injects the required tags into index.html. The result
works from GitHub Pages, from a sub-path, and inside the native WebView shells.
"""
from __future__ import annotations

import json
import os
import struct
import sys
import zlib

DIST = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else "web/dist")

BG_TOP = (99, 91, 255)
BG_BOTTOM = (67, 56, 202)
PAGE = (255, 255, 255)
RULE = (129, 140, 248)
ACCENT = (79, 70, 229)


# --------------------------------------------------------------------------- #
# Tiny PNG writer (no third-party dependencies on the CI runner)
# --------------------------------------------------------------------------- #
def _rounded(x, y, x0, y0, x1, y1, r):
    if x < x0 or x > x1 or y < y0 or y > y1:
        return False
    cx = min(max(x, x0 + r), x1 - r)
    cy = min(max(y, y0 + r), y1 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def _pixel(x, y, s, rounded=True, circle=False):
    """Colour of the icon at a point, s = icon size in device pixels."""
    if circle:
        centre = (s - 1) / 2
        if (x - centre) ** 2 + (y - centre) ** 2 > (s / 2) ** 2:
            return (0, 0, 0, 0)
    elif rounded and not _rounded(x, y, 0, 0, s - 1, s - 1, 0.22 * s):
        return (0, 0, 0, 0)

    # Vertical gradient background.
    t = y / max(s - 1, 1)
    r = round(BG_TOP[0] + (BG_BOTTOM[0] - BG_TOP[0]) * t)
    g = round(BG_TOP[1] + (BG_BOTTOM[1] - BG_TOP[1]) * t)
    b = round(BG_TOP[2] + (BG_BOTTOM[2] - BG_TOP[2]) * t)
    colour = (r, g, b, 255)

    # White note card.
    if _rounded(x, y, 0.25 * s, 0.15 * s, 0.75 * s, 0.85 * s, 0.07 * s):
        colour = (*PAGE, 255)

        # Ruled lines + accent bar on the card.
        for top, width in ((0.32, 0.30), (0.45, 0.22), (0.58, 0.26)):
            if _rounded(x, y, 0.34 * s, top * s, (0.34 + width) * s,
                        (top + 0.07) * s, 0.035 * s):
                colour = (*ACCENT, 255)

        if _rounded(x, y, 0.34 * s, 0.70 * s, 0.50 * s, 0.77 * s, 0.035 * s):
            colour = (*RULE, 255)

    return colour


def _icon(size: int, rounded: bool = True, circle: bool = False, rgb: bool = False) -> bytes:
    """PNG bytes for one icon.

    `rgb=True` writes an opaque RGB PNG with no alpha channel, which is what
    App Store icons must be (iOS applies its own corner mask).
    """
    ss = 2 if size <= 640 else 1  # supersampling; the 1024px icon is big enough
    big = size * ss
    rows = [[_pixel(x, y, big, rounded, circle) for x in range(big)] for y in range(big)]

    raw = bytearray()
    for y in range(size):
        raw.append(0)  # filter: none
        for x in range(size):
            r = g = b = a = 0
            for dy in range(ss):
                for dx in range(ss):
                    pr, pg, pb, pa = rows[y * ss + dy][x * ss + dx]
                    r += pr * pa
                    g += pg * pa
                    b += pb * pa
                    a += pa
            n = ss * ss
            if a == 0:
                raw.extend((0, 0, 0) if rgb else (0, 0, 0, 0))
            elif rgb:
                raw.extend((r // a, g // a, b // a))
            else:
                raw.extend((r // a, g // a, b // a, a // n))

    def chunk(tag: bytes, data: bytes) -> bytes:
        return (struct.pack(">I", len(data)) + tag + data
                + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 2 if rgb else 6, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", ihdr)
            + chunk(b"IDAT", zlib.compress(bytes(raw), 9))
            + chunk(b"IEND", b""))


# --------------------------------------------------------------------------- #
def write(filename: str, data) -> None:
    path = os.path.join(DIST, filename)
    with open(path, "wb" if isinstance(data, bytes) else "w",
              **({} if isinstance(data, bytes) else {"encoding": "utf-8", "newline": "\n"})) as fh:
        fh.write(data)
    print(f"  wrote {filename} ({len(data)} bytes)")


def asset_list() -> list[str]:
    files = []
    for root, _dirs, names in os.walk(DIST):
        for name in names:
            full = os.path.join(root, name)
            rel = os.path.relpath(full, DIST).replace(os.sep, "/")
            if rel in ("sw.js", "manifest.webmanifest", "_headers") or rel.startswith("."):
                continue
            files.append("./" + rel)
    return sorted(files)


def main() -> int:
    if not os.path.isfile(os.path.join(DIST, "index.html")):
        print(f"error: {DIST}/index.html not found — run tools/build_web.py first", file=sys.stderr)
        return 1

    print("Generating PWA icons…")
    for size in (192, 512):
        write(f"icon-{size}.png", _icon(size))
    write("icon-180.png", _icon(180))
    write("icon-maskable-512.png", _icon(512, rounded=False))

    manifest = {
        "name": "Digital Note — অফলাইন নোট ও স্কিলস",
        "short_name": "Digital Note",
        "description": "অফলাইন নোট ও স্কিলস: Excel ফরমুলা, গণিত ও রসায়নের রেফারেন্স। সব ডেটা ডিভাইসেই থাকে।",
        "lang": "bn",
        "dir": "ltr",
        "start_url": "./",
        "scope": "./",
        "display": "standalone",
        "display_override": ["standalone", "fullscreen"],
        "orientation": "any",
        "background_color": "#08080a",
        "theme_color": "#00e5b0",
        "categories": ["productivity", "education", "utilities"],
        "icons": [
            {"src": "./icon-192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "./icon-512.png", "sizes": "512x512", "type": "image/png"},
            {"src": "./icon-maskable-512.png", "sizes": "512x512",
             "type": "image/png", "purpose": "maskable"},
        ],
    }
    write("manifest.webmanifest", json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")

    # Cache name changes whenever the build output changes, so a new version
    # replaces the old cache on the next visit. Hash the file *contents*, not
    # just their names: otherwise editing app.js (same file list) would keep
    # the old cache forever.
    digest = 0
    precache = asset_list()
    for rel in precache:
        with open(os.path.join(DIST, rel[2:]), "rb") as fh:
            digest = zlib.crc32(fh.read(), digest)
    digest &= 0xFFFFFFFF
    sw = f"""// Digital Note service worker — offline-first, generated by tools/make_pwa.py
const CACHE = "digital-note-{digest:08x}";
const PRECACHE = {json.dumps(precache, indent=2)};

self.addEventListener("install", (event) => {{
  event.waitUntil((async () => {{
    const cache = await caches.open(CACHE);
    // addAll() rejects as a whole if one file fails, so add individually.
    await Promise.all(PRECACHE.map(async (url) => {{
      try {{ await cache.add(new Request(url, {{ cache: "reload" }})); }} catch (e) {{ /* ignore */ }}
    }}));
    await self.skipWaiting();
  }})());
}});

self.addEventListener("activate", (event) => {{
  event.waitUntil((async () => {{
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  }})());
}});

self.addEventListener("fetch", (event) => {{
  const request = event.request;
  if (request.method !== "GET") return;

  // Network-first for same-origin assets: returning users (including an
  // installed PWA) get the new CSS/JS immediately instead of being stuck on
  // the previous build until the cache is evicted. Offline requests still
  // fall back to the precache, so the app stays fully usable without a net.
  event.respondWith((async () => {{
    const cache = await caches.open(CACHE);
    try {{
      const response = await fetch(request, {{ cache: "reload" }});
      if (response && response.status === 200 && response.type === "basic") {{
        try {{ await cache.put(request, response.clone()); }} catch (e) {{ /* ignore */ }}
      }}
      return response;
    }} catch (err) {{
      const cached = await cache.match(request, {{ ignoreSearch: true }});
      if (cached) return cached;
      if (request.mode === "navigate") {{
        const fallback = await cache.match("./index.html");
        if (fallback) return fallback;
      }}
      throw err;
    }}
  }})());
}});
"""
    write("sw.js", sw)

    index_path = os.path.join(DIST, "index.html")
    with open(index_path, encoding="utf-8") as fh:
        html = fh.read()

    head = """  <link rel="manifest" href="./manifest.webmanifest" />
  <link rel="apple-touch-icon" href="./icon-180.png" />
  <link rel="icon" type="image/png" href="./icon-192.png" />
  <meta name="application-name" content="Digital Note" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-title" content="Digital Note" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="mobile-web-app-capable" content="yes" />
  <script>
    if ("serviceWorker" in navigator) {
      // When a new version takes over (skipWaiting + clients.claim), reload once
      // so the user never keeps running the previous build from the old cache.
      var hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (hadController) location.reload();
      });
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(function () {});
      });
    }
  </script>
"""
    if "manifest.webmanifest" not in html:
        html = html.replace("</head>", head + "</head>", 1)

    # Version the app assets so every deploy requests fresh bytes. The service
    # worker is network-first, so these URLs are never answered from an old
    # cached copy while the device is online.
    version = f"{digest:08x}"
    for asset in ("./styles.css", "./app.js", "./calc.js", "./tools-extra.js", "./qr.js", "./sync.js"):
        html = html.replace(f'"{asset}"', f'"{asset}?v={version}"')

    with open(index_path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(html)
    print(f"  patched index.html ({len(html)} bytes)")

    print(f"PWA ready in {DIST} — {len(precache)} files precached")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
