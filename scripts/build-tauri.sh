#!/usr/bin/env bash
# Build the Tauri 2 desktop app for one Rust target and stage the final
# downloadables into release/native-desktop/ with Digital Note filenames.
#
#   bash scripts/build-tauri.sh x86_64-pc-windows-msvc     # on Windows
#   bash scripts/build-tauri.sh aarch64-apple-darwin       # on macOS (Apple Silicon)
#   bash scripts/build-tauri.sh x86_64-apple-darwin        # on macOS (Intel)
#   bash scripts/build-tauri.sh x86_64-unknown-linux-gnu   # on Linux
#
# Prerequisite: the web build must exist (python3 tools/build_web.py), because
# the Tauri window hosts web/dist. Run this on the matching OS with Rust and
# the Tauri prerequisites installed (https://v2.tauri.app/start/prerequisites/).
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
TARGET="${1:?usage: build-tauri.sh <rust-target>}"
OUT="$ROOT/release/native-desktop"
mkdir -p "$OUT"

# Tauri signs/notarizes macOS builds when these are set; empty means unset.
for v in APPLE_CERTIFICATE APPLE_CERTIFICATE_PASSWORD APPLE_SIGNING_IDENTITY APPLE_ID APPLE_PASSWORD APPLE_TEAM_ID; do
  [ -n "${!v:-}" ] || unset "$v"
done

cd "$ROOT/platforms/tauri"
npm install --no-audit --no-fund
npx tauri build --target "$TARGET"
BUILD="$PWD/src-tauri/target/$TARGET/release"

case "$TARGET" in
  x86_64-pc-windows-msvc)
    cp "$BUILD"/bundle/nsis/*.exe "$OUT/DigitalNote-Setup.exe"
    cp "$BUILD/digital-note.exe" "$OUT/DigitalNote-Portable.exe"
    if [ -n "${WINDOWS_CERT_THUMBPRINT:-}" ]; then
      SIGNTOOL="$(ls "/c/Program Files (x86)/Windows Kits/10/bin/"*/x64/signtool.exe | sort -V | tail -n1)"
      for exe in "$BUILD/digital-note.exe" "$OUT/DigitalNote-Portable.exe" "$OUT/DigitalNote-Setup.exe"; do
        "$SIGNTOOL" sign //sha1 "$WINDOWS_CERT_THUMBPRINT" //fd sha256 //tr http://timestamp.digicert.com //td sha256 "$exe"
      done
    fi
    python3 - "$BUILD/digital-note.exe" "$OUT/DigitalNote-Windows-x64.zip" <<'PY'
import sys, zipfile
with zipfile.ZipFile(sys.argv[2], 'w', zipfile.ZIP_DEFLATED) as z:
    z.write(sys.argv[1], 'DigitalNote.exe')
PY
    ;;
  aarch64-apple-darwin|x86_64-apple-darwin)
    if [ "$TARGET" = aarch64-apple-darwin ]; then ARCH=arm64; LABEL=AppleSilicon; else ARCH=x64; LABEL=Intel; fi
    cp "$BUILD"/bundle/dmg/*.dmg "$OUT/DigitalNote-macOS-$ARCH.dmg"
    (cd "$BUILD/bundle/macos" && zip -qry "$OUT/DigitalNote-macOS-$LABEL.zip" "Digital Note.app")
    ;;
  x86_64-unknown-linux-gnu)
    cp "$BUILD"/bundle/appimage/*.AppImage "$OUT/DigitalNote-Linux-x86_64.AppImage"
    cp "$BUILD"/bundle/deb/*.deb "$OUT/DigitalNote-Linux-amd64.deb"
    (cd "$BUILD" && tar czf "$OUT/DigitalNote-Linux-x64.tar.gz" digital-note)
    ;;
  *) echo "Unsupported target: $TARGET" >&2; exit 2 ;;
esac

ls -lh "$OUT"
