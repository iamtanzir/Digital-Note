# Android ও iOS — একটাই ওয়েব অ্যাপ, দুটো নেটিভ শেল

ওয়েব অ্যাপটা (`web/`) সাধারণ HTML/CSS/JS — কোনো বিল্ড স্টেপ বা WASM নেই। CI সেটাকে
`web/dist`-এ জমা করে, আর Android ও iOS শেল দুটো **একই** ফোল্ডার নিজেদের ভেতরে
বান্ডল করে রাখে। ফলে UI, নোট, ডেটা — সব জায়গায় হুবহু একই থাকে।

> **কেন WASM নয়?** egui-এর টেক্সট লেআউটে complex-script shaping নেই (শুধু `ab_glyph`)।
> তাই বাংলা যুক্তাক্ষর ও ই-কার ভুল জায়গায় বসে যেত, অক্ষরগুলো বক্স হয়ে যেত,
> আর পুরো লেখা পড়া যেত না। ব্রাউজার বাংলা নিখুঁতভাবে শেপ করে,
> তাই ওয়েব/মোবাইল UI ব্রাউজারেই চলে। ডেস্কটপে Rust/egui বিল্ড আগের মতোই আছে।

## ফোল্ডার স্ট্রাকচার

```
web/                     # আসল অ্যাপ: index.html, styles.css, app.js, fonts/
tools/build_web.py       # web/ + data/ -> web/dist -> PWA (icons/manifest/SW)

android/
├─ settings.gradle
├─ build.gradle
├─ gradle.properties
└─ app/
   ├─ build.gradle
   ├─ proguard-rules.pro
   └─ src/main/
      ├─ AndroidManifest.xml
      ├─ java/com/example/digitalnote/
      │  ├─ MainActivity.kt      <- WebView + self-update bridge + safe-area insets
      │  └─ Updater.kt          <- GitHub Releases check → download → verify → install
      ├─ res/
      │  ├─ mipmap-*/ic_launcher.png       <- লঞ্চার আইকন (৫ ডেনসিটি)
      │  ├─ mipmap-*/ic_launcher_round.png
      │  ├─ mipmap-anydpi-v26/ic_launcher.xml   <- adaptive icon
      │  ├─ drawable/ic_launcher_{back,fore}ground.xml
      │  └─ values/styles.xml
      └─ assets/web/          <- web/dist/* এখানে কপি হয় (CI করে)
         └─ .gitkeep

ios/
├─ project.yml              # XcodeGen spec
└─ DigitalNote/
   ├─ DigitalNoteApp.swift  # SwiftUI @main + WKWebView
   ├─ UpdateCheck.swift    # latest-release check + window.IOSUpdater bridge
   ├─ LocalSchemeHandler.swift  # app:// URL scheme -> bundle dist/
   ├─ Assets.xcassets/AppIcon.appiconset/   <- আইকন (iPhone/iPad/1024)
   ├─ Info.plist
   └─ dist/                 <- web/dist/* এখানে কপি হয় (CI করে)
      └─ .gitkeep
```

## আইকন

দুটো শেলের আইকন একই ডিজাইন থেকে আসে (PWA-র নোট-কার্ড আইকন) এবং রিপোতে
কমিট করা থাকে — তাই সাধারণ বিল্ডে Python লাগে না। ডিজাইন বদলালে একবার চালাও:

```powershell
python tools\make_native_icons.py
```

- **Android**: ৫টি ডেনসিটিতে PNG (`ic_launcher`, `ic_launcher_round`) + adaptive icon
  (১০৮dp ব্যাকগ্রাউন্ড গ্রেডিয়েন্ট + ফোরগ্রাউন্ড ভেক্টর, ৬৬dp safe zone-এর ভেতরে)।
  `AndroidManifest.xml`-এ `android:icon`/`android:roundIcon` সেট করা।
- **iOS**: `Assets.xcassets/AppIcon.appiconset` (iPhone + iPad + 1024px, আলফা ছাড়া
  opaque PNG), `project.yml`-এ `ASSETCATALOG_COMPILER_APPICON_NAME: AppIcon`।

আইকন না থাকলে Android ডিফল্ট সবুজ রোবট আর iOS সাদা খালি বর্গ দেখায় — ফাইল ম্যানেজারেও
APK/IPA ফাইলের পাশে ওই একই ভুল আইকন দেখা যায়। CI এখন যাচাই করে কম্পাইল হওয়া manifest-এ
`android:icon`/`android:roundIcon` আছে, badging-এ আইকন ঠিকঠাক resolve হয়, আর resource
টেবিলে `mipmap/ic_launcher` ও `ic_launcher_round`-এর প্রতিটি density configuration আছে
(release বিল্ডে resource path shorten হয়, তাই zip-এ ফাইলের নাম দেখে যাচাই করা যায় না);
IPA-তে `Assets.car` + `AppIcon` আছে কিনা।

## CORS এড়ানোর কৌশল

- **Android**: `WebViewAssetLoader` দিয়ে `https://appassets.androidplatform.net/assets/...`
  হিসেবে ফাইল সার্ভ হয় — `file://` নয়, তাই `fetch()`/`localStorage` ঠিকঠাক কাজ করে।
- **iOS**: `WKURLSchemeHandler` দিয়ে `app://local/index.html` সার্ভ হয়।

`localStorage`-এ নোট থাকে, তাই অ্যাপ বন্ধ করলেও নোট থেকে যায়। Android-এ
`domStorageEnabled` চালু আছে; iOS-এ WKWebView নিজেই ডিফল্টভাবে storage দেয়।

## CI (push করলেই সব তৈরি হয়)

`.github/workflows/build-all.yml`:

| Job | Runner | Output |
|---|---|---|
| `version` | ubuntu-latest | resolves semver + versionCode (a release only on a manual bump) |
| `native (windows)` | windows-latest | `DigitalNote-Windows-x64.exe` |
| `native (linux)` | ubuntu-22.04 | `DigitalNote-Linux-x64` |
| `native (macos)` | macos-latest | `DigitalNote-macOS-universal` |
| `tauri-desktop` | windows / macOS / ubuntu | `DigitalNote-Setup.exe`, DMGs, AppImage/deb |
| `web` | ubuntu-latest | `web/dist` (PWA) |
| `pages` | ubuntu-latest | GitHub Pages-এ ডিপ্লয় |
| `android` | ubuntu-latest | signed `DigitalNote-Android.apk` |
| `ios` | macos-latest | `DigitalNote-iOS-unsigned.ipa` |
| `release` | ubuntu-latest | সব ফাইল এক Release-এ (manual bump-এ) |

`android` ও `ios` job `needs: [web, version]` — আগে PWA তৈরি হয়, তারপর সেটা
শেলের ভেতরে কপি হয়, আর version ট্যাগ থেকে ইনজেক্ট হয়। তাই মোবাইল অ্যাপ আর
ওয়েবসাইট কখনো আলাদা কোড চালায় না।

### লোকালি মোবাইল শেল বানাতে

```powershell
python tools\build_web.py       # web/dist তৈরি + PWA
.\sync-web.ps1                  # web/dist -> android/assets + ios/dist
cd android; gradle wrapper; .\gradlew assembleRelease
cd ios; brew install xcodegen; xcodegen generate; xcodebuild ...
```

## সৎ কথা (limitations)

- APK-টা রিপোতে কমিট করা **স্থায়ী keystore** দিয়ে সাইন করা (`android/app/digitalnote.keystore`)
  — প্রতিটা রিলিজের সার্টিফিকেট একই থাকতে হয়, নাহলে Android installed app-কে replace
  করতে দেয় না আর in-app self-update ভেঙে যায়। Play Store-এ দিতে চাইলে নিজের
  signing key ও Developer account লাগবে।
- iOS IPA **unsigned**; ইনস্টল করতে নিজের Apple signing identity লাগে। সাধারণ ব্যবহারকারীর
  জন্য সহজ পথ হলো Safari-তে সাইটটা খুলে **Add to Home Screen** — তখনই অফলাইন অ্যাপ।
- "native shell + WebView" মানে নেটিভ GPU রেন্ডারিং নয়; কিন্তু অ্যাপ ছোট, অফলাইন-ফার্স্ট
  আর একই কোড সব জায়গায় চলে।
