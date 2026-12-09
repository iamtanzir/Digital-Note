# Digital Note — native installs

100% free and offline. Developer: **Tanzir Ahmed** — https://github.com/iamtanzir
Support the developer: https://www.supportkori.com/tanzirahmed
Licensed under GPL-3.0-only. No account, no tracking, no ads.

## Install

- **Android:** `DigitalNote-Android.apk` — open it and allow install from your
  browser/files app. The app then checks GitHub Releases itself and offers
  the update in-app (Android always shows its own install confirmation;
  Play Protect may warn because the APK is self-signed — that is expected
  for any sideloaded APK, choose *More details → Install anyway*).
  Builds before the stable signing key (v1.1.102+) must be uninstalled once;
  after that, updates replace in place.
- **iPhone/iPad:** `DigitalNote-iOS-unsigned.ipa` is unsigned — sign/install
  it with AltStore, Sideloadly or your own Apple account; tapping the file
  alone cannot install it. The app checks for updates and opens the download
  page (iOS never allows silent self-install). Easiest no-signing path:
  open the web link in Safari → Share → *Add to Home Screen*.
- **Windows (Tauri):** `DigitalNote-Setup.exe` installs the desktop app and
  WebView2 if needed. `DigitalNote-Portable.exe` / the ZIP need WebView2
  already installed. Unsigned builds trigger SmartScreen → *More info →
  Run anyway*. Signed when built with a Windows certificate (see SIGNING.md).
- **Windows/macOS/Linux (legacy egui):** `DigitalNote-Windows-x64.exe`,
  `DigitalNote-macOS-universal`, `DigitalNote-Linux-x64` — single binaries,
  no installer.
- **macOS (Tauri):** `DigitalNote-macOS-arm64.dmg` (Apple Silicon) or
  `DigitalNote-macOS-x64.dmg` (Intel) — drag *Digital Note* to Applications.
  Unsigned builds: right-click → Open on first launch.
- **Linux (Tauri):** `DigitalNote-Linux-x86_64.AppImage` (chmod +x, run) or
  `DigitalNote-Linux-amd64.deb` (Debian/Ubuntu). Built on Ubuntu 22.04.
- **Web/PWA:** open the GitHub Pages or Cloudflare Workers link and install
  it ("Add to Home Screen" / install icon). It updates itself silently via
  its service worker and works fully offline.

## Updates at a glance

| Build | Update behaviour |
|---|---|
| Web/PWA | Silent (service worker re-fetches and reloads) |
| Android APK | In-app check → download → system installer confirm |
| iOS unsigned | In-app check → opens download page to re-sideload |
| Tauri desktop | Download the new installer from Releases (updater plugin needs the owner's signing key — see `docs/UPDATES.md`) |
| egui binaries | Download the new binary from Releases |

## Data note

Each shell (PWA, Android, iOS, Tauri, egui) keeps its own local storage —
notes do not jump between them automatically. Use the in-app
export/import (Download panel) to move data.
