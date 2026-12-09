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

## Getting `APPLE_TEAM_ID` and the Apple secrets

`APPLE_TEAM_ID` is just your Apple Developer **Team ID** — a 10-character
string like `XXXXXXXXXX`. It is not a password and cannot be invented; it
comes from a paid Apple Developer Program membership. Unsigned builds need
none of this — these steps only remove the macOS Gatekeeper warning.

1. **Find your Team ID** (fastest ways):
   - <https://developer.apple.com/account> → *Membership* → **Team ID**; or
   - Xcode → *Settings → Accounts* → select your Apple ID/team → the Team ID
     is shown in the account details; or
   - [fastlane](https://fastlane.tools/) shows/uses it automatically: run
     `fastlane spaceships` / `pilot` and it prints your team, and tools like
     `match` take it as the `team_id` option
     ([docs.fastlane.tools](https://docs.fastlane.tools/)).
   Set it as the `APPLE_TEAM_ID` repository secret exactly as shown
   (uppercase letters/digits, no spaces).
2. **Create a "Developer ID Application" certificate** (the identity CI
   signs with). Following the
   [codesigning.guide](https://codesigning.guide/) practice — one shared
   signing identity, kept in sync wherever builds run, instead of every
   machine making its own:
   - <https://developer.apple.com/account/resources/certificates> →
     *Developer ID Application* → create with a CSR from Keychain Access;
   - download the `.cer`, double-click to import into your login Keychain
     (it pairs with the private key created with the CSR);
   - in Keychain Access export that identity as **Personal Information
     Exchange (.p12)** with a password you choose →
     `APPLE_CERTIFICATE` = base64 of the .p12,
     `APPLE_CERTIFICATE_PASSWORD` = that export password;
   - `APPLE_SIGNING_IDENTITY` = the exact name shown in Keychain, e.g.
     `Developer ID Application: Tanzir Ahmed (XXXXXXXXXX)` — the part in
     brackets is your `APPLE_TEAM_ID`.
3. **Notarization** (optional, removes the remaining Gatekeeper prompt):
   `APPLE_ID` = your Apple ID email; `APPLE_PASSWORD` = an *app-specific
   password* from <https://appleid.apple.com> → *Sign-In and Security →
   App-Specific Passwords* (not your normal password); `APPLE_TEAM_ID` from
   step 1.
4. **fastlane alternative:** [fastlane match](https://docs.fastlane.tools/actions/match/)
   automates exactly the codesigning.guide workflow — it creates/renews the
   certificate and stores it encrypted in a private git repo that CI clones.
   This repo's CI instead takes the `.p12` directly as secrets, which is
   simpler for a single maintainer; switch to `match` only if multiple
   people/machines must sign iOS builds. Either way the certificate itself
   still comes from your paid Developer Program account.

Never commit certificates, passwords, profiles or Tauri private keys — GitHub
Actions secrets only.

## Mobile (already configured)

- **Android:** signed with the committed stable key
  `android/app/digitalnote.keystore` (alias `digitalnote`, well-known
  passwords — a self-signed convenience key, not a secret). The same
  certificate every build is what makes in-app self-update possible.
  Play Store signing would be a separate enrollment.
- **iOS:** unsigned IPA by design. Signing needs your own Apple
  certificate/profile (AltStore/Sideloadly/your account) at install time.

Never commit certificates, passwords, profiles or Tauri private keys.
