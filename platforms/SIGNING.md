# Code signing for Digital Note releases

CI builds everything **unsigned by default** and still succeeds; signing
happens automatically when these GitHub repository secrets exist
(Settings → Secrets and variables → Actions). The release notes always match
what was actually built.

## Tauri desktop (platforms/tauri)

| Platform | Secrets | What it needs |
|---|---|---|
| Windows (`DigitalNote-Setup.exe`, `DigitalNote-Portable.exe`, ZIP) | `WINDOWS_CERTIFICATE` (base64 .pfx), `WINDOWS_CERTIFICATE_PASSWORD` | Code-signing certificate from a trusted CA. EV/established OV removes SmartScreen warnings. |
| macOS (`DigitalNote-macOS-*.dmg`, app ZIPs) | `APPLE_CERTIFICATE` (base64 .p12), `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY` (e.g. `Developer ID Application: Tanzir Ahmed (TEAMID)`) | Apple Developer Program membership + Developer ID Application certificate. |
| macOS notarization | `APPLE_ID`, `APPLE_PASSWORD` (app-specific password), `APPLE_TEAM_ID` | Same membership. Removes the Gatekeeper "unidentified developer" prompt. |
| Tauri auto-updater (future) | `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Generate once with `npx tauri signer generate`; put the **public** key in `tauri.conf.json` (`bundle.createUpdaterArtifacts` + `plugins.updater.pubkey/endpoints`) and the private key only in CI secrets. Never commit the private key. See `docs/UPDATES.md`. |

Encode a file for a secret with
`[Convert]::ToBase64String([IO.File]::ReadAllBytes("cert.pfx")) | Set-Clipboard`
(Windows) or `base64 -i file.p12 | pbcopy` (macOS).

## Mobile (already configured)

- **Android:** signed with the committed stable key
  `android/app/digitalnote.keystore` (alias `digitalnote`, well-known
  passwords — a self-signed convenience key, not a secret). The same
  certificate every build is what makes in-app self-update possible.
  Play Store signing would be a separate enrollment.
- **iOS:** unsigned IPA by design. Signing needs your own Apple
  certificate/profile (AltStore/Sideloadly/your account) at install time.

Never commit certificates, passwords, profiles or Tauri private keys.
