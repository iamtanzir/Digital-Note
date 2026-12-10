# Auto-update matrix

What each build can actually do, and why. There is no framework that makes a
**self-signed / sideloaded** app update *silently* (no confirmation, no
warning); the OS decides, not the framework. Read the "Silent install" column
honestly.

| Platform | Update check | Auto-download | Auto-install | Silent install | What ships today |
|---|---|---|---|---|---|
| **Android (APK, self-signed)** | ✅ vs GitHub Releases, `versionCode` | ✅ (DownloadManager) | ✅ system installer + verify (SHA-256 + **identical cert**) | ❌ OS always confirms; `REQUEST_INSTALL_PACKAGES` + once "install unknown apps"; **Play Protect** can warn | `android/.../Updater.kt`, `MainActivity`, stable `digitalnote.keystore`, release-derived `versionCode` (manual bumps only — pushes don't bump) |
| **Android via Google Play** | n/a | n/a | n/a | **✅** Play in-app updates | not configured here |
| **iOS sideload (unsigned IPA)** | ✅ vs GitHub Releases | ➡️ opens Releases page | ❌ (re-sideload) | ❌ | `ios/DigitalNote/UpdateCheck.swift` |
| **iOS App Store / TestFlight** | n/a | n/a | store updates | **✅** (App Store) / ✅ TestFlight | not configured |
| **Web / PWA (incl. PC browser)** | ✅ SW `updatefound`/network-first | ✅ SW precache | ✅ apply + `controllerchange` reload | **✅** (it re-fetches itself; no app reinstall) | `tools/make_pwa.py` generated `sw.js`, versioned `?v=`, `skipWaiting`, `clients.claim`, `updateViaCache=none` |
| **Windows / macOS / Linux native (Rust/egui)** | ❌ | ❌ | ❌ | ❌ | separate binary; **no updater** |
| **Windows / macOS / Linux via Tauri 2.0 (PC)** | ❌ (updater plugin not enabled) | ❌ | ❌ | ❌ today; **✅ once enabled** (Full support on win/linux/macos; **signed**, not disableable) | `platforms/tauri/` ships Setup.exe/Portable, DMGs, AppImage/.deb via CI; enable `tauri-plugin-updater` with the owner's keypair secret (see `platforms/SIGNING.md`) |

## The rule that can't be worked around

Self-signed ≠ silent on mobile.

- **Android**: silent APK install requires `REQUEST_INSTALL_PACKAGES`, a stable
  matching signing key, a **user-confirmable** install intent, and the one-time
  "install unknown apps" grant. Play Protect may still require
  *More details → Install anyway*. Only **Google Play** (or Android Enterprise /
  MDM / device-owner) makes updates silent. **No framework changes this.**
- **iOS**: a self-signed / sideloaded app can **never** silently install or
  replace itself. Only **App Store** / **TestFlight** / **enterprise MDM**.
  **No framework changes this.** `UpdateCheck.swift` deliberately emits
  `canInstallPackages() == false` and `downloadAndInstall` = open re-sideload.

## Framework notes (honest, verified where noted)

### Capacitor (mobile)
- Core Capacitor ships **no** silent native self-updater.
- **OTA web-layer update** is possible with `@capgo/capacitor-updater`
  (Capgo, third-party): download a new **JS/CSS/HTML** bundle, apply on
  restart; **native code changes still need a new app package**; needs a hosted
  update server. Conflicts with this project's *no external CDN / offline-first*
  stance.
- **Android silent install is still OS-blocked; iOS still blocked.**
- We kept the existing hand-rolled shells instead of a rewrite we can't test on
  device. Android native update + iOS check already cover what's possible.

### Tauri 2.0 (PC)
- Built-in `tauri-plugin-updater`. **Verified current docs:** supported
  platforms **windows Full, linux Full, macos Full; android No support, ios No
  support.**
- **Signing cannot be disabled:** `tauri signer generate`, private key signs
  artifacts (`TAURI_SIGNING_PRIVATE_KEY`), public key in `tauri.conf.json`
  `pubkey`; `createUpdaterArtifacts: true`; `endpoints` (server or static JSON;
  TLS enforced; `dangerousInsecureTransportProtocol` opt-out); dynamic vars
  `{{current_version}} {{target}} {{arch}}`; outputs `.exe/.msi`+`.sig`,
  `.app.tar.gz`+`.sig`, `AppImage`+`.sig`; download → verify → apply →
  **relaunch**, no confirmation.
- **Best fit for *silent* PC auto-update.** The Tauri 2 shell now ships
  (`platforms/tauri/`: NSIS/Portable on Windows, DMG on macOS, AppImage/.deb
  on Linux, built by CI on the matching OS). The updater plugin itself is
  deliberately **not enabled in code yet**: it requires the owner's Tauri
  signing keypair — public key in `tauri.conf.json`, private key only as the
  `TAURI_SIGNING_PRIVATE_KEY` CI secret (generating it is a one-time owner
  action, documented in `platforms/SIGNING.md`). Until then desktop updates
  are "download the new installer", and the PWA keeps self-updates silent.
- On mobile Tauri reports **No support**; use Capacitor (or stores) there.

## What to pick for *fully silent everywhere*

1. **Android:** distribute via **Google Play** (Play in-app updates) — not
   framework. Keep stable key.
2. **iOS:** **App Store** / **TestFlight** / enterprise MDM.
3. **PC:** **Tauri 2.0 `tauri-plugin-updater`** (or store), or keep **PWA**
   (web/PC already self-updates via service worker).
4. **Web:** service worker (already).

Self-signed GitHub-Releases distribution (this project's current model) can
reach *auto detect + auto download + one-tap confirm* on Android, *notify +
re-sideload* on iOS, *silent reload* on web, *installer download* on desktop
(Tauri), and needs a Tauri-updater key / Play / App Store enrollment for
*silent native install on PC/mobile*.
