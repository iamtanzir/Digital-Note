#!/usr/bin/env python3
"""Generate the launcher icons for the native Android and iOS shells.

Both shells bundle the same web UI, and both used to ship without an icon, so
Android showed the default green robot and iOS showed a blank white square —
including the icon a file manager draws for the .apk / .ipa file.

The artwork is the PWA icon from tools/make_pwa.py (`_icon`), rendered at the
sizes each platform expects:

    python3 tools/make_native_icons.py

Outputs are committed, so normal builds need nothing but Gradle/Xcode. Rerun
this script after changing the icon design.
"""
from __future__ import annotations

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from make_pwa import _icon  # noqa: E402  (path set up above)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ANDROID_RES = os.path.join(ROOT, "android", "app", "src", "main", "res")
IOS_ASSETS = os.path.join(ROOT, "ios", "DigitalNote", "Assets.xcassets")
IOS_SET = os.path.join(IOS_ASSETS, "AppIcon.appiconset")

# Legacy launcher icons: 48dp at mdpi.
ANDROID_DENSITIES = (
    ("mdpi", 48),
    ("hdpi", 72),
    ("xhdpi", 96),
    ("xxhdpi", 144),
    ("xxxhdpi", 192),
)

# Adaptive icons replace the bitmap on Android 8+; the system masks these two
# 108x108dp layers. The note card stays inside the central 66dp safe zone so no
# launcher shape (circle, squircle, rounded square) can clip it.
ADAPTIVE_ICON = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
"""

BACKGROUND = """<?xml version="1.0" encoding="utf-8"?>
<!-- Indigo gradient, same colours as the PWA icon in tools/make_pwa.py. -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:aapt="http://schemas.android.com/aapt"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path android:pathData="M0,0h108v108h-108z">
        <aapt:attr name="android:fillColor">
            <gradient
                android:type="linear"
                android:startX="0"
                android:startY="0"
                android:endX="0"
                android:endY="108"
                android:startColor="#635BFF"
                android:endColor="#4338CA" />
        </aapt:attr>
    </path>
</vector>
"""

FOREGROUND = """<?xml version="1.0" encoding="utf-8"?>
<!-- White note card with the app's ruled lines, centred in the adaptive-icon
     safe zone (card corners stay within a 66dp circle). -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M37.2,28 H70.8 A4.2,4.2 0 0 1 75,32.2 V75.8 A4.2,4.2 0 0 1 70.8,80 H37.2 A4.2,4.2 0 0 1 33,75.8 V32.2 A4.2,4.2 0 0 1 37.2,28 Z" />
    <path
        android:fillColor="#4F46E5"
        android:pathData="M42.1,40 H65.9 A2.1,2.1 0 0 1 65.9,44.2 H42.1 A2.1,2.1 0 0 1 42.1,40 Z" />
    <path
        android:fillColor="#4F46E5"
        android:pathData="M42.1,48.5 H57.9 A2.1,2.1 0 0 1 57.9,52.7 H42.1 A2.1,2.1 0 0 1 42.1,48.5 Z" />
    <path
        android:fillColor="#4F46E5"
        android:pathData="M42.1,57 H61.9 A2.1,2.1 0 0 1 61.9,61.2 H42.1 A2.1,2.1 0 0 1 42.1,57 Z" />
    <path
        android:fillColor="#818CF8"
        android:pathData="M42.1,68 H48.9 A2.1,2.1 0 0 1 48.9,72.2 H42.1 A2.1,2.1 0 0 1 42.1,68 Z" />
</vector>
"""

# Classic AppIcon set: iPhone and iPad at every size Xcode still asks for, plus
# the 1024px marketing icon. iOS masks the corners itself, so these are opaque
# full-bleed squares (no alpha channel).
IOS_IMAGES = (
    ("20x20", "iphone", "2x", 40),
    ("20x20", "iphone", "3x", 60),
    ("29x29", "iphone", "2x", 58),
    ("29x29", "iphone", "3x", 87),
    ("40x40", "iphone", "2x", 80),
    ("40x40", "iphone", "3x", 120),
    ("60x60", "iphone", "2x", 120),
    ("60x60", "iphone", "3x", 180),
    ("20x20", "ipad", "1x", 20),
    ("20x20", "ipad", "2x", 40),
    ("29x29", "ipad", "1x", 29),
    ("29x29", "ipad", "2x", 58),
    ("40x40", "ipad", "1x", 40),
    ("40x40", "ipad", "2x", 80),
    ("76x76", "ipad", "1x", 76),
    ("76x76", "ipad", "2x", 152),
    ("83.5x83.5", "ipad", "2x", 167),
    ("1024x1024", "ios-marketing", "1x", 1024),
)


def write(path: str, data) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    mode = "wb" if isinstance(data, bytes) else "w"
    kwargs = {} if isinstance(data, bytes) else {"encoding": "utf-8", "newline": "\n"}
    with open(path, mode, **kwargs) as handle:
        handle.write(data)


def make_android() -> None:
    for density, size in ANDROID_DENSITIES:
        folder = os.path.join(ANDROID_RES, f"mipmap-{density}")
        write(os.path.join(folder, "ic_launcher.png"), _icon(size))
        write(os.path.join(folder, "ic_launcher_round.png"), _icon(size, circle=True))

    drawable = os.path.join(ANDROID_RES, "drawable")
    write(os.path.join(drawable, "ic_launcher_background.xml"), BACKGROUND)
    write(os.path.join(drawable, "ic_launcher_foreground.xml"), FOREGROUND)

    anydpi = os.path.join(ANDROID_RES, "mipmap-anydpi-v26")
    write(os.path.join(anydpi, "ic_launcher.xml"), ADAPTIVE_ICON)
    write(os.path.join(anydpi, "ic_launcher_round.xml"), ADAPTIVE_ICON)


def make_ios() -> None:
    write(os.path.join(IOS_ASSETS, "Contents.json"),
          json.dumps({"info": {"author": "xcode", "version": 1}}, indent=2) + "\n")

    sizes = sorted({entry[3] for entry in IOS_IMAGES})
    for size in sizes:
        write(os.path.join(IOS_SET, f"AppIcon-{size}.png"), _icon(size, rounded=False, rgb=True))

    images = [
        {"size": size_name, "idiom": idiom, "filename": f"AppIcon-{pixels}.png", "scale": scale}
        for size_name, idiom, scale, pixels in IOS_IMAGES
    ]
    write(os.path.join(IOS_SET, "Contents.json"),
          json.dumps({"images": images, "info": {"author": "xcode", "version": 1}}, indent=2) + "\n")


def main() -> int:
    make_android()
    make_ios()
    print(f"Android icons: {len(ANDROID_DENSITIES)} densities + adaptive vector layers")
    print(f"iOS icons: {len({e[3] for e in IOS_IMAGES})} PNG sizes + AppIcon.appiconset/Contents.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
