# Digital Note platform packages

One web build (`web/dist`, offline-first PWA) wrapped natively for every
platform. Developer: **Tanzir Ahmed** — https://github.com/iamtanzir ·
Support: https://www.supportkori.com/tanzirahmed · Code: GPL-3.0-only.

| Platform | Shell | Where |
|---|---|---|
| Web / PWA | Service worker, installable, offline | `tools/build_web.py`, `tools/make_pwa.py` |
| Android | Native WebView app + in-app self-update (stable keystore) | `android/` |
| iOS | Native WKWebView app, update check + re-sideload | `ios/` |
| Windows / macOS / Linux | **Tauri 2 desktop** (`platforms/tauri/`) — Setup.exe, Portable.exe, DMG, AppImage, .deb | `platforms/tauri/`, `scripts/build-tauri.*` |
| Windows / macOS / Linux (legacy) | Rust/egui single binaries | `src/main.rs`, root `Cargo.toml` |

All shells share one UI (Bengali shaping is why the window hosts the web
build instead of drawing text with egui). The Tauri shell adds only two
native bridges: opener (allowlisted links in `capabilities/default.json`)
and clipboard. Everything else — notes, calculator, skill packs — runs from
the bundled files, offline, with no account and no tracking.

## Versioning (when does the version change?)

- **Normal pushes never bump the version and never create a release** —
  however many commits land within a day or a week, the run only builds
  artifacts (stamped with the last released version) and deploys Pages.
- **To ship a new version:** Actions → *Build all platforms* → Run workflow
  → choose `bump` = `patch` / `minor` / `major`. That run resolves the
  next semver from the latest release tag, builds everything with it
  (Android `versionCode` = `major*1000000 + minor*1000 + patch`, the same
  formula the in-app updater derives from the tag), and publishes **one**
  release whose notes list **every commit since the previous version**.
- Between releases, download links (`/releases/latest/download/…`) keep
  serving the last released version, and guarantee markers in the
  per-platform table below follow the release, not individual pushes.

## Per-platform behaviour (intentional differences)

The same features present differently per OS — do not "unify" these:

| Behaviour | Android APK / iOS app | Web / PWA (incl. phone browser) | Tauri desktop (PC) | egui desktop (PC) |
|---|---|---|---|---|
| Calculator | **Fullscreen** pocket-calculator layout (banner/footer hidden, keypad fills the screen, LED-glow keys, haptic tick on Android) | Inline card in the page flow | Windowed card, keyboard-first | Native window tab |
| Footer (developer/support links) | hidden | shown | hidden | hidden |
| Download tab (other platforms' files) | hidden | shown | hidden | hidden (removed) |
| Safe-area padding | native insets pushed to CSS variables | CSS `env(safe-area-inset-*)` | desktop chrome, env() is 0 | n/a (native window) |
| Updates | Android: in-app download+install; iOS: notify + re-sideload | silent service-worker reload | download new installer | download new binary |

Detection: the web UI checks for the native bridges
(`window.AndroidUpdater` / `window.IOSUpdater` = mobile app,
`window.__TAURI__` = PC shell, neither = web/PWA) — see `switchTab()` in
`web/app.js` and the `body.calc-fullscreen` rules in `web/styles.css`.

## Build the desktop app

```sh
python3 tools/build_web.py            # produces web/dist (Tauri hosts this)
python3 tools/make_tauri_icons.py     # only after changing the artwork
bash scripts/build-tauri.sh x86_64-pc-windows-msvc      # on Windows
bash scripts/build-tauri.sh aarch64-apple-darwin        # on Apple Silicon
bash scripts/build-tauri.sh x86_64-apple-darwin         # on Intel Mac
bash scripts/build-tauri.sh x86_64-unknown-linux-gnu    # on Linux
# Windows PowerShell alternative: scripts\build-tauri.ps1
```

Outputs land in `release/native-desktop/` with `DigitalNote-…` filenames and
are published by the `tauri-desktop` + `release` jobs in
`.github/workflows/build-all.yml` (each release gets its own `v1.1.x` tag so
Android `versionCode` strictly increases; `tools/verify_release.py` checks
every artifact before upload).

## Honest limits

- Switching shells changes the storage origin: notes saved in the PWA/egui
  build are **not** migrated into the Tauri window automatically (each
  WebView keeps its own storage). Export/import stays in the app's Download
  panel.
- Tauri installers are **unsigned** unless the secrets in `SIGNING.md` are
  set — Windows SmartScreen / macOS Gatekeeper will warn on first run.
- The Tauri updater plugin is **not** enabled yet: it needs the owner's
  Tauri signing keypair as a CI secret (see `docs/UPDATES.md`). Until then,
  desktop updates = download the new installer (the PWA meanwhile
  self-updates silently via its service worker).
- Linux packages are built on Ubuntu 22.04; the raw tarball needs the
  GTK/WebKit libraries the `.deb` installs as dependencies.
