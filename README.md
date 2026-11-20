# Digital Note — Rust cross-platform offline notes + skills

Rust + **egui/eframe** দিয়ে বানানো দ্রুত, অফলাইন-first নোট ও নলেজ অ্যাপ।
একটাই UI/বিজনেস লজিক কোড → **Windows, macOS, Linux, Web(WASM), Android, iOS**।

## ⬇️ ডাউনলোড (সরাসরি ব্যবহারের জন্য)

কোনো কোড/বিল্ড লাগবে না — নিজের ডিভাইস অনুযায়ী ফাইল নামাও:

**👉 [সর্বশেষ Release থেকে ডাউনলোড](https://github.com/iamtanzir/Digital-Note/releases/latest)**

| তোমার ডিভাইস | ফাইল | চালানোর নিয়ম |
|---|---|---|
| 🌐 যেকোনো OS / **iPhone** / iPad | **[iamtanzir.github.io/Digital-Note](https://iamtanzir.github.io/Digital-Note/)** | লিংক খোলো → "Add to Home Screen" / "Install" → অফলাইনে অ্যাপের মতো চলে |
| 🪟 Windows 10/11 (64-bit) | `DigitalNote-Windows-x64.exe` | ডাবল-ক্লিক (SmartScreen হলে: More info → Run anyway) |
| 🐧 Linux (64-bit) | `DigitalNote-Linux-x64` | `chmod +x DigitalNote-Linux-x64 && ./DigitalNote-Linux-x64` |
| 🍎 macOS (Intel + Apple Silicon) | `DigitalNote-macOS-universal` | `chmod +x` করে চালাও; প্রথমবার right-click → Open |
| 🤖 Android | `DigitalNote-Android.apk` | APK signed; "install unknown apps" allow করো |
| 📱 iOS (developer) | `DigitalNote-iOS-unsigned.ipa` | নিজের Apple signing identity দিয়ে sideload করতে হবে |

`SHA256SUMS.txt` দিয়ে ডাউনলোড যাচাই করতে পারো।

> সব ডেটা তোমার ডিভাইসেই থাকে — **ইন্টারনেট ছাড়াই** পুরো অ্যাপ চলে।

## ফিচার

### 📝 নোট
- যোগ / সম্পন্ন / মুছা / সম্পন্ন মুছো — সব অফলাইনে কাজ করে
- প্রতিটি পরিবর্তন তাৎক্ষণিকভাবে লোকাল storage-এ লেখা হয়

### 📚 স্কিলস (অফলাইন নলেজ বেস)
Compile-time embed করা JSON ডেটা — ইনস্ট্যান্ট সার্চ, ক্যাটাগরি ফিল্টার,
সিনট্যাক্স/ফরম্যাট + কীভাবে কাজ করে + উদাহরণসহ:

| প্যাক | এন্ট্রি | উদাহরণ |
|---|---|---|
| 📊 Excel ফরমুলা | 33 | SUM, IF, XLOOKUP, IFERROR, VLOOKUP, SUMIFS, TEXT, FILTER, PMT… |
| 🧮 গণিত | 17 | পিথাগোরাস, দ্বিঘাত, অবকলন/সমাকলন, ত্রিকোণমিতি, লগ, সম্ভাব্যতা, ম্যাট্রিক্স… |
| ⚗️ রসায়নিক বিক্রিয়া | 16 | দহন, নিরপেক্ষকরণ, সালোকসংশ্লেষণ, মরিচা, Redox, হেবার, সাবান তৈরি… |

নতুন ফরমুলা/সূত্র যোগ করতে শুধু `data/*.json`-এ একটি এন্ট্রি যোগ করো —
কোনো server বা network লাগবে না।

## কেন Rust / egui

- **দ্রুত**: Rust native machine code-এ কম্পাইল হয়; WASM-ও প্রায় native-speed।
- **এক কোডবেস**: egui immediate-mode UI — কোনো DOM/JS bridge নেই, কম ওভারহেড।
- **অফলাইন by design**: `eframe::Storage` নেটিভে ডিস্কে, Web-এ localStorage/IndexedDB-এ লেখে। কোনো সার্ভার লাগবে না।
- **ছোট binary**: Release + LTO + panic=abort।

## প্রজেক্ট structure

```
Digital-Note/
├─ Cargo.toml
├─ Trunk.toml
├─ build.ps1                # Windows-এ দুই বিল্ড একসাথে
├─ src/main.rs              # পুরো অ্যাপ (UI + storage + logic)
├─ data/                    # অফলাইন নলেজ JSON (66 entries)
│  ├─ excel_formulas.json
│  ├─ math.json
│  └─ chemistry.json
├─ index.html               # Web/WASM shell (Trunk)
├─ tools/make_pwa.py         # WASM build → installable offline PWA (icons/manifest/SW)
├─ web/dist/                # WASM বিল্ড আউটপুট
├─ android/                 # Kotlin WebView shell (WebViewAssetLoader)
├─ ios/                     # SwiftUI shell (WKURLSchemeHandler + XcodeGen)
├─ sync-web.ps1             # web/dist -> mobile shells এ কপি
├─ .github/workflows/build-all.yml  # এক push-এ ৬ প্ল্যাটফর্ম
├─ MOBILE.md                # Android/iOS shell গাইড
└─ README.md
```

Windows-এ এখনই rebuild করতে: `.\\build.ps1` (GNU toolchain + MinGW সেট করা আছে)।

### এক push-এ সব প্ল্যাটফর্ম
`.github/workflows/build-all.yml` — GitHub-এ push দিলেই:
Windows, Linux, macOS (universal), Web(WASM+PWA), Android(signed APK), iOS(IPA) —
সব artifact তৈরি হয়, তারপর:
- **GitHub Pages**-এ PWA deploy হয় (`https://iamtanzir.github.io/Digital-Note/`)
- **GitHub Release**-এ প্রতিটি OS-এর ডাউনলোডযোগ্য ফাইল attach হয়

Android/iOS job দুটো `needs: web`, অর্থাৎ একই WASM bundle দুই mobile shell-এ কপি হয়
(`MOBILE.md` দেখো)। নিজের Mac থাকার দরকার নেই — CI-র `macos-latest` runner iOS build করে দেয়।

Local-এ mobile shell-এ WASM কপি করতে: `.\\sync-web.ps1` (আগে `trunk build --release`)।

## বিল্ড ও চালু

> ✅ **Verified on this machine (Windows):** native binary ও Web/WASM বিল্ড দুটোই সফল।
> Native: `target\release\digital_note.exe` (4.26 MB) · Web: `web\dist\` (WASM 2.7 MB)।

### Native (Windows / macOS / Linux)
```bash
cargo run --release
```
Binary: `target/release/digital_note(.exe)`

### Web (WASM + PWA)
```bash
cargo install trunk
rustup target add wasm32-unknown-unknown
trunk build --release --public-url ./
python tools/make_pwa.py web/dist      # icons + manifest + offline service worker
trunk serve --release                  # http://localhost:8080
```
`web/dist/` ফোল্ডারটি যেকোনো static host-এ (GitHub Pages, Netlify, নিজের সার্ভার) দিলেই চলবে।
Service worker সব ফাইল cache করে রাখে, তাই **ইন্টারনেট ছাড়াও** খোলে এবং
"Install"/"Add to Home Screen" করলে নেটিভ অ্যাপের মতো চলে।

> নোট: `index.html` সরাসরি ডাবল-ক্লিক করে (`file://`) খুললে ব্রাউজার WASM fetch আটকে দেয় —
> তাই ছোট একটা static server দরকার: `python -m http.server -d web/dist`।

### Android / iOS
`MOBILE.md` দেখো। (Android-এর জন্য Android NDK, iOS-এর জন্য macOS + Xcode লাগবে — এটা Apple/Google-এর সীমাবদ্ধতা, কোডের নয়।)

## অফলাইন কীভাবে কাজ করে

- `NotesApp::new()` → `cc.storage` থেকে JSON লোড
- `App::save()` + প্রতিটি পরিবর্তনে `frame.storage_mut()` → তাৎক্ষণিক write
- Native: eframe-এর file storage (user data dir)
- Web: eframe-এর web storage (localStorage)
- "সিঙ্ক" বাটন বর্তমানে **simulated** — পরে যেকোনো HTTP client (reqwest) দিয়ে বাস্তব server sync যোগ করা যায়।

## ডেটা মডেল
`Note { id, text, done, synced, created }` — serde দিয়ে JSON serialize।
