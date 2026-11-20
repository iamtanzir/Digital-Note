# Android & iOS — one WASM UI, two native shells

আমাদের Rust UI আসলে WASM-এ কম্পাইল হয়। সেই **একই** WASM বান্ডেলটিকে মোবাইলে
native WebView-র ভেতরে বসানো হয় — ফলে UI/Rust কোড দুবার লেখা লাগে না।

## ফাইল structure (আসল, কাজের)

```
android/
├─ settings.gradle
├─ build.gradle
├─ gradle.properties
└─ app/
   ├─ build.gradle
   ├─ proguard-rules.pro
   └─ src/main/
      ├─ AndroidManifest.xml
      ├─ java/com/example/digitalnote/MainActivity.kt
      ├─ res/values/styles.xml
      └─ assets/web/          <- web/dist/* এখানে কপি হয়
         └─ .gitkeep

ios/
├─ project.yml              # XcodeGen spec
└─ DigitalNote/
   ├─ DigitalNoteApp.swift  # SwiftUI @main + WKWebView
   ├─ LocalSchemeHandler.swift  # app:// URL scheme -> bundle dist/
   ├─ Info.plist
   └─ dist/                  <- web/dist/* এখানে কপি হয়
      └─ .gitkeep
```

## কীভাবে CORS এড়ানো হয়েছে

- **Android**: `WebViewAssetLoader` দিয়ে `https://appassets.androidplatform.net/assets/...`
  হিসেবে asset serve করা হয় — `file://` নয়, তাই `.wasm` fetch ব্লক হয় না।
- **iOS**: `WKURLSchemeHandler` দিয়ে কাস্টম `app://local/index.html` serve করা হয় —
  একই কারণে।

দুই ক্ষেত্রেই `domStorageEnabled`/JavaScript চালু থাকে → localStorage-এ অফলাইন ডেটা থাকে।

## এক push-এ সব প্ল্যাটফর্ম (CI)

`.github/workflows/build-all.yml` এক `git push`-এ ৬টি artifact বানায়:

| Job | Runner | Output |
|---|---|---|
| `native (windows)` | windows-latest | `.exe` |
| `native (linux)` | ubuntu-latest | Linux binary |
| `native (macos)` | macos-latest | macOS binary |
| `web` | ubuntu-latest | `web/dist` (WASM) |
| `android` | ubuntu-latest | `app-release-unsigned.apk` |
| `ios` | macos-latest | `DigitalNote-unsigned.ipa` |

`android` ও `ios` job দুটো `needs: web` — অর্থাৎ আগে WASM বিল্ড হয়, তারপর那个
bundle ডাউনলোড করে নিজেদের shell-এ কপি করে বিল্ড করে। তাই Mac কিনতে হবে না;
GitHub-এর macOS runner কাজটি করে দেয়।

### Local-এ ম্যানুয়ালিও চালানো যায়

```powershell
trunk build --release
.\sync-web.ps1                 # web/dist -> android/assets + ios/dist
cd android; gradle wrapper; .\gradlew assembleRelease
cd ios; brew install xcodegen; xcodegen generate; xcodebuild ...
```

## সত্যিকারের সীমাবদ্ধতা (honest note)

- APK/IPA **unsigned** — Play Store / App Store-এ আপলোড করতে নিজের signing key
  ও Developer account লাগবে। CI শুধু binary বানিয়ে দেয়।
- iOS signing যোগ করতে `ios/project.yml`-এ `CODE_SIGNING_ALLOWED: YES` + team ID
  দিয়ে export plist যোগ করো।
- এটা "native shell + WASM" পদ্ধতি। সম্পূর্ণ native GPU rendering (winit/wgpu)
  চাইলে Rust কোডের বেশিরভাগ অপরিবর্তিত রেখে shell-এ renderer বদলাতে হয়।
