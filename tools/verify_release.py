#!/usr/bin/env python3
"""Check a staged Digital Note release folder before it is published.

    python3 tools/verify_release.py release

Every expected download must exist, be non-trivial in size, and have the
right container magic (MZ for EXE, `koly` trailer for DMG, ELF for AppImage,
!<arch> for .deb, readable zip/APK/IPA). This is the same idea as checking
the files with the file manager before uploading: a truncated upload must
fail CI instead of reaching users.
"""
from __future__ import annotations

import sys
import tarfile
import zipfile
from pathlib import Path

REQUIRED = [
    # Tauri desktop installers (platforms/tauri)
    "DigitalNote-Setup.exe",
    "DigitalNote-Portable.exe",
    "DigitalNote-Windows-x64.zip",
    "DigitalNote-macOS-arm64.dmg",
    "DigitalNote-macOS-x64.dmg",
    "DigitalNote-macOS-AppleSilicon.zip",
    "DigitalNote-macOS-Intel.zip",
    "DigitalNote-Linux-x86_64.AppImage",
    "DigitalNote-Linux-amd64.deb",
    "DigitalNote-Linux-x64.tar.gz",
    # Mobile shells + legacy egui binaries + web bundle
    "DigitalNote-Android.apk",
    "DigitalNote-iOS-unsigned.ipa",
    "DigitalNote-Windows-x64.exe",
    "DigitalNote-Linux-x64",
    "DigitalNote-macOS-universal",
    "DigitalNote-Web.zip",
    "LICENSE",
]


def check_zip(path: Path) -> None:
    with zipfile.ZipFile(path) as archive:
        assert archive.testzip() is None, f"Corrupt zip: {path.name}"
        entries = archive.namelist()
        if path.name == "DigitalNote-Windows-x64.zip":
            assert "DigitalNote.exe" in entries, "Windows zip missing DigitalNote.exe"
            assert archive.read("DigitalNote.exe")[:2] == b"MZ", "Not an EXE inside zip"
        elif "macOS" in path.name:
            assert any(e.endswith("Contents/MacOS/digital-note") for e in entries), \
                f"Missing macOS binary in {path.name}"
        elif path.name.endswith(".apk"):
            assert "AndroidManifest.xml" in entries and "classes.dex" in entries
            assert any("assets/web/index.html" in e for e in entries), "APK missing web app"
        elif path.name.endswith(".ipa"):
            assert any(e.endswith(".app/DigitalNote") for e in entries), "IPA missing native executable"
            assert any(e.endswith(".app/dist/index.html") for e in entries), "IPA missing bundled web app"
        elif path.name == "DigitalNote-Web.zip":
            assert "index.html" in entries and "app.js" in entries, "Web zip missing app files"


def main() -> int:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else "release")
    for name in REQUIRED:
        file = root / name
        assert file.is_file() and file.stat().st_size > 100, f"Missing/empty artifact: {name}"
        if name.endswith((".zip", ".apk", ".ipa")):
            check_zip(file)
        elif name.endswith(".exe"):
            assert file.read_bytes()[:2] == b"MZ", f"Not an EXE: {name}"
        elif name.endswith(".dmg"):
            with file.open("rb") as fh:
                fh.seek(-512, 2)
                assert fh.read(4) == b"koly", f"Not a DMG: {name}"
        elif name.endswith(".AppImage"):
            assert file.read_bytes()[:4] == b"\x7fELF", f"Not an AppImage: {name}"
        elif name.endswith(".deb"):
            assert file.read_bytes()[:8] == b"!<arch>\n", f"Not a Debian archive: {name}"
        elif name.endswith(".tar.gz"):
            with tarfile.open(file) as archive:
                assert "digital-note" in archive.getnames(), "Linux tarball missing native executable"
        print(f"Verified {name} ({file.stat().st_size} bytes)")
    print(f"All {len(REQUIRED)} release artifacts verified in {root}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
