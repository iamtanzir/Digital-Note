# <img src="branding/logo.svg" width="38" height="38" align="absmiddle" alt="Digital Note logo"> Digital Note — অফলাইন নোট ও স্কিলস

<p align="center">
  <img src="branding/digital-note.svg" alt="Digital Note" width="720">
</p>

দ্রুত, অফলাইন-first নোট অ্যাপ — সঙ্গে ২০টি নলেজ প্যাক: Excel, গণিত, রসায়ন, পদার্থবিজ্ঞান এবং ইলেকট্রিক্যাল, টেক্সটাইল, সিভিল, মেকানিক্যাল, ইলেকট্রনিক্স, কেমিক্যাল, ইন্ডাস্ট্রিয়াল, অ্যারোস্পেস, এনভায়রনমেন্টাল, মাইনিং, পেট্রোলিয়াম, কৃষি, মেরিন, নিউক্লিয়ার, বায়োমেডিক্যাল ও কম্পিউটার ইঞ্জিনিয়ারিং।
**Windows, macOS, Linux, Android, iOS** — সব জায়গায় চলে, কোনো অ্যাকাউন্ট বা সার্ভার লাগে না।

> **Developer: [Tanzir Ahmed](https://iamtanzir.github.io/)**
> ভালো লাগলে একটু [সাপোর্ট করো](https://www.supportkori.com/tanzirahmed) ❤️

## ⬇️ ডাউনলোড

নিজের ডিভাইস অনুযায়ী ফাইল নামাও — **কোনো সাইন-আপ বা ইন্টারনেট লাগবে না** (পোর্টেবল ফাইল চাইলে ইনস্টলারও লাগে না):

| তোমার ডিভাইস | ফাইল | চালানোর নিয়ম |
|---|---|---|
| <img src="assets/logos/windows.svg" width="18" height="18" alt="" /> Windows 10/11 (64-bit) | [`DigitalNote-Windows-x64.exe`](https://github.com/iamtanzir/Digital-Note/releases/latest/download/DigitalNote-Windows-x64.exe) | ডাবল-ক্লিক। SmartScreen সতর্কতা দেখালে: More info → Run anyway |
| <img src="assets/logos/windows.svg" width="18" height="18" alt="" /> Windows ডেস্কটপ ইনস্টলার (Tauri) | [`DigitalNote-Setup.exe`](https://github.com/iamtanzir/Digital-Note/releases/latest/download/DigitalNote-Setup.exe) · [`DigitalNote-Portable.exe`](https://github.com/iamtanzir/Digital-Note/releases/latest/download/DigitalNote-Portable.exe) | আসল installer / portable exe (WebView2 লাগে) |
| <img src="assets/logos/linux.svg" width="18" height="18" alt="" /> Linux (64-bit) | [`DigitalNote-Linux-x64`](https://github.com/iamtanzir/Digital-Note/releases/latest/download/DigitalNote-Linux-x64) | `chmod +x DigitalNote-Linux-x64 && ./DigitalNote-Linux-x64` |
| <img src="assets/logos/linux.svg" width="18" height="18" alt="" /> Linux ডেস্কটপ (Tauri) | [`DigitalNote-Linux-x86_64.AppImage`](https://github.com/iamtanzir/Digital-Note/releases/latest/download/DigitalNote-Linux-x86_64.AppImage) · [`DigitalNote-Linux-amd64.deb`](https://github.com/iamtanzir/Digital-Note/releases/latest/download/DigitalNote-Linux-amd64.deb) | AppImage: `chmod +x` করে চালাও; .deb: `sudo dpkg -i` |
| <img src="assets/logos/apple.svg" width="18" height="18" alt="" /> macOS (Intel + Apple Silicon) | [`DigitalNote-macOS-universal`](https://github.com/iamtanzir/Digital-Note/releases/latest/download/DigitalNote-macOS-universal) | `chmod +x` করে চালাও; প্রথমবার right-click → Open |
| <img src="assets/logos/apple.svg" width="18" height="18" alt="" /> macOS ডেস্কটপ (Tauri) | [`DigitalNote-macOS-arm64.dmg`](https://github.com/iamtanzir/Digital-Note/releases/latest/download/DigitalNote-macOS-arm64.dmg) · [`DigitalNote-macOS-x64.dmg`](https://github.com/iamtanzir/Digital-Note/releases/latest/download/DigitalNote-macOS-x64.dmg) | DMG খুলে Digital Note অ্যাপটি Applications-এ টানো; unsigned হলে প্রথমবার right-click → Open |
| <img src="assets/logos/android.svg" width="18" height="18" alt="" /> Android | [`DigitalNote-Android.apk`](https://github.com/iamtanzir/Digital-Note/releases/latest/download/DigitalNote-Android.apk) | "Install unknown apps" অনুমতি দিয়ে ইনস্টল করো |
| <img src="assets/logos/apple.svg" width="18" height="18" alt="" /> iPhone / iPad (iOS) | **[iamtanzir.github.io/Digital-Note](https://iamtanzir.github.io/Digital-Note/)** | Safari-তে খোলো → Share → **Add to Home Screen** → অফলাইনে অ্যাপের মতো চলে |
| <img src="assets/logos/apple.svg" width="18" height="18" alt="" /> iOS (developer) | [`DigitalNote-iOS-unsigned.ipa`](https://github.com/iamtanzir/Digital-Note/releases/latest/download/DigitalNote-iOS-unsigned.ipa) | নিজের Apple signing identity দিয়ে sideload করতে হবে |

সব ফাইলের চেকসাম: [`SHA256SUMS.txt`](https://github.com/iamtanzir/Digital-Note/releases/latest/download/SHA256SUMS.txt)

Windows-এ Start Menu / Desktop-এ শর্টকাট বানাতে: `.\install-shortcut.ps1 -ExePath .\DigitalNote-Windows-x64.exe`

## ফিচার

### 📝 নোট
- যোগ / সম্পন্ন / মুছো / সম্পন্ন মুছো — সব অফলাইনে
- প্রতিটি পরিবর্তন সাথে সাথে লোকাল storage-এ সেভ হয় (ব্রাউজারে `localStorage`, ডেস্কটপে eframe storage)
- টিক দেওয়া/তোলা, ডিলিট — রিলোডের পরেও থাকে

### 🧮 বৈজ্ঞানিক ক্যালকুলেটর (আলাদা ট্যাব)
- শারীরিক ক্যালকুলেটরের মতো বাটন — DEG/RAD, sin/cos/tan, asin/acos/atan, ln/log,
  √, x², xʸ, n!, 1/x, π, e, EXP, %, ±, Ans, M+ / M− / MR / MC / MS
- আসল expression parser (tokenizer → parser → evaluator), `eval()` নয় — তাই
  precedence, unary minus, factorial, শতাংশ ও domain error সব ঠিকভাবে কাজ করে
- কীবোর্ড সাপোর্ট (সংখ্যা, `+ − * / ^ ( ) ! %`, Enter, Backspace, Esc)
- ইতিহাস ও মেমোরি লোকালি সেভ হয়; ইন্টারনেট ছাড়াই ১০০% চলে
- **Age Calculator** (টুলস ট্যাবে): লিপ ইয়ার ও মাস-শেষসহ সঠিক বছর/মাস/দিন,
  মোট দিন-সপ্তাহ-মাস, জন্মদিনের বার ও পরের জন্মদিনের কাউন্টডাউন

### 📚 স্কিলস (অফলাইন নলেজ বেস)
ইনস্ট্যান্ট সার্চ, ক্যাটাগরি ফিল্টার, সিনট্যাক্স + কীভাবে কাজ করে + উদাহরণ:

| প্যাক | এন্ট্রি | উদাহরণ |
|---|---|---|
| 📊 Excel ফরমুলা | 33 | SUM, IF, XLOOKUP, IFERROR, VLOOKUP, SUMIFS, TEXT, FILTER, PMT… |
| 🧮 গণিত | 36 | পিথাগোরাস, দ্বিঘাত, অবকলন/সমাকলন, ত্রিকোণমিতি, লগ, সম্ভাব্যতা, ম্যাট্রিক্স… |
| ⚗️ রসায়নিক বিক্রিয়া | 16 | দহন, নিরপেক্ষকরণ, সালোকসংশ্লেষণ, মরিচা, Redox, হেবার, সাবান তৈরি… |
| ⚛️ পদার্থবিজ্ঞান | 25 | গতি, নিউটন, কাজ-শক্তি, ওহম, তাপ, আলো, তরঙ্গ, তড়িৎ, ঘনত্ব… |
| ⚡ ইলেকট্রিক্যাল ইঞ্জিনিয়ারিং | 34 | Ohm, KVL/KCL, RLC, transformer, DC machine, slip, cable, battery, illumination… |
| 🧵 টেক্সটাইল ইঞ্জিনিয়ারিং | 48 | Yarn count, twist, fabric GSM, weaving, dyeing, knitting, quality… |
| 🏗️ সিভিল ইঞ্জিনিয়ারিং | 32 | Concrete mix, rebar, beam, column, soil, survey, hydraulics, road… |
| ⚙️ মেকানিক্যাল ইঞ্জিনিয়ারিং | 33 | Thermodynamics, stress, shaft, gear, bearing, fluid, heat transfer, machining… |
| 📡 ইলেকট্রনিক্স ও কমিউনিকেশন | 34 | RC, diode, BJT, op-amp, ADC, PWM, AM/FM, Friis, path loss, noise… |
| ⚗️ কেমিক্যাল ইঞ্জিনিয়ারিং | 35 | Mass balance, kinetics, equilibrium, distillation, heat exchanger, reactor… |
| 🏭 ইন্ডাস্ট্রিয়াল ও প্রোডাকশন | 34 | Work study, EOQ, queueing, OEE, SPC, forecasting, break-even, MTBF… |
| ✈️ অ্যারোস্পেস ইঞ্জিনিয়ারিং | 30 | Lift/drag, Mach, thrust, rocket equation, orbit, turn, Breguet… |
| 🌱 এনভায়রনমেন্টাল ইঞ্জিনিয়ারিং | 30 | BOD/COD, settling, chlorine, Gaussian plume, noise, runoff, landfill… |
| ⛏️ মাইনিং ইঞ্জিনিয়ারিং | 29 | Reserve, grade, stripping ratio, blasting, ventilation, hoist, Bond… |
| 🛢️ পেট্রোলিয়াম ইঞ্জিনিয়ারিং | 31 | STOIIP, porosity, Darcy, GOR, API, mud weight, decline, refinery… |
| 🌾 কৃষি ইঞ্জিনিয়ারিং | 23 | ET0, irrigation, soil moisture, tractor, seed rate, sprayer, drying… |
| 🚢 মেরিন ও নেভাল আর্কিটেকচার | 23 | Buoyancy, displacement, GM, Froude, propeller, trim, hull speed… |
| ☢️ নিউক্লিয়ার ইঞ্জিনিয়ারিং | 23 | Decay, half-life, fission, keff, reactivity, burnup, dose, shielding… |
| 🩺 বায়োমেডিক্যাল ইঞ্জিনিয়ারিং | 28 | Blood flow, cardiac output, lung, GFR, pharmacokinetics, ECG, CT/MRI… |
| 💻 কম্পিউটার ইঞ্জিনিয়ারিং | 27 | CPU time, CPI, Amdahl, cache, MIPS, Shannon, subnet, RAID, Big-O… |

নতুন এন্ট্রি যোগ করতে শুধু `data/*.json`-এ একটা অবজেক্ট যোগ করো — বাকিটা অটোমেটিক।
প্রতিটি প্যাকের সূত্র-পরিবারের উৎস ও যাচাই পদ্ধতি: [`docs/FORMULA-SOURCES.md`](docs/FORMULA-SOURCES.md)।

## আর্কিটেকচার (দুটো UI, একই ডেটা)

| টার্গেট | প্রযুক্তি | কারণ |
|---|---|---|
| Windows / macOS / Linux | **Rust + egui/eframe** (`src/main.rs`) | একটাই নেটিভ বাইনারি, ছোট, দ্রুত, LTO |
| Web + Android + iOS | **HTML/CSS/JS PWA** (`web/`) | ব্রাউজার বাংলা যুক্তাক্ষর/কার-চিহ্ন ঠিকভাবে শেপ করে |

> **কেন WASM নয়?** egui-এর টেক্সট লেআউটে complex-script shaping নেই (শুধু `ab_glyph`)।
> তাই বাংলা যুক্তাক্ষর ও ই-কার/এ-কার ভুল জায়গায় বসে যেত, অক্ষরগুলো বক্স হয়ে যেত,
> আর পুরো লেখা পড়া যেত না। ব্রাউজার এগুলো নিখুঁতভাবে শেপ করে, তাই ওয়েব ও মোবাইল UI স্ট্যাটিক PWA।

> **ডেস্কটপ বিল্ড সম্পর্কে সৎ কথা:** Windows/macOS/Linux বিল্ডে বাংলা অক্ষর দেখা যায়
> (ফন্ট বান্ডল করা), কিন্তু egui-তে shaping না থাকায় যুক্তাক্ষর ও ই-কার/এ-কারের অবস্থান
> হুবহু ঠিক নয়। নিখুঁত বাংলা টাইপোগ্রাফির জন্য ওয়েব অ্যাপ বা Android/iOS ব্যবহার করো —
> সেখানে ব্রাউজার নিজেই শেপ করে।

```
Digital-Note/
├─ src/main.rs              # Rust desktop app (নোট + স্কিলস + storage)
├─ data/                    # অফলাইন নলেজ JSON (২০ প্যাক, ৬০৪ এন্ট্রি)
├─ assets/fonts/            # Noto Sans Bengali + Noto Emoji subset (OFL 1.1)
├─ docs/                    # ফর্মুলা সোর্স, ভেরিফিকেশন, রিলিজ গাইড
├─ web/                     # PWA source: index.html, styles.css, app.js, calc.js, fonts
├─ tools/build_web.py       # web/ + data/ → web/dist → PWA (icons/manifest/SW)
├─ tools/make_pwa.py        # icons, manifest, offline service worker
├─ android/                 # Kotlin WebView shell (WebViewAssetLoader)
├─ ios/                     # SwiftUI shell (WKURLSchemeHandler + XcodeGen)
└─ .github/workflows/build-all.yml
```

## বিল্ড

### Desktop (Rust)
```bash
cargo run --release          # বা: cargo build --release
cargo test                   # date conversion + সব ২০ প্যাক parse/unique-id টেস্ট
```
Binary: `target/release/digital_note(.exe)`

### Web / PWA
```bash
node tools/test_calc.mjs     # ক্যালকুলেটর ইঞ্জিনের ৫৮টি রিগ্রেশন টেস্ট
python tools/build_web.py    # web/dist তৈরি + PWA (icons/manifest/SW)
python -m http.server -d web/dist 8765
```

### Cloudflare Workers (বিকল্প হোস্টিং)
`wrangler.jsonc`-এ static-assets কনফিগ আছে — `npx wrangler deploy` নিজেই
`tools/build_web.py` চালিয়ে `web/dist` আপলোড করে, তাই আলাদা বিল্ড কমান্ড লাগে না।
লাইভ: **[note.tanzir-ahmed.workers.dev](https://note.tanzir-ahmed.workers.dev/)**

### সব প্ল্যাটফর্ম একসাথে
`main`-এ push করলেই GitHub Actions:
1. Windows / Linux / macOS বাইনারি বানায়,
2. PWA তৈরি করে **GitHub Pages**-এ deploy করে,
3. Android APK (signed) ও iOS IPA বানায়,
4. সব ফাইল **GitHub Release**-এ attach করে।

## অফলাইন কীভাবে কাজ করে
- **Desktop:** `eframe::Storage` (user data dir) — প্রতিটি পরিবর্তনে লেখা হয়।
- **Web/মোবাইল:** `localStorage` + service worker precache, তাই একবার খোলার পর
  ইন্টারনেট ছাড়াই পুরো অ্যাপ চলে।

## ক্লাউড সিঙ্ক (ঐচ্ছিক)
কোনো সার্ভার নেই — প্রতিটি ইউজার নিজের অ্যাকাউন্ট ব্যবহার করে, টোকেন শুধু
নিজের ডিভাইসে থাকে:
- **GitHub:** `gist` scope-সহ classic Personal Access Token → প্রাইভেট Gist
- **Google Drive:** নিজের OAuth Client ID + PKCE → `appDataFolder`
- **Microsoft OneDrive:** নিজের OAuth Client ID + PKCE → app folder

Pull করলে লোকাল ও রিমোট নোট merge হয় (নোটের `id` ধরে), push করলে `synced`
ফ্ল্যাগ সেট হয়। কেউ connect না করলে অ্যাপ পুরোপুরি লোকাল ও অফলাইন।

## ডেটা মডেল
`Note { id, text, done, synced, created }` — দুই বিল্ডেই একই JSON shape, তাই
একই `offline_notes_v1` key থেকে নোট পড়া যায়।

## লাইসেন্স

কোড: **[GNU General Public License v3.0](LICENSE)** (GPL-3.0-only)।
পুরো সোর্স [`iamtanzir/Digital-Note`](https://github.com/iamtanzir/Digital-Note)-এ
পাওয়া যায়।

GPL-3.0 মানে তুমি কোড ব্যবহার, পড়া ও পরিবর্তন করতে পারো, কিন্তু:

- পরিবর্তিত সংস্করণ বিতরণ করলে (বা পুনঃপ্রকাশ করলে) একই GPL-3.0 লাইসেন্সে
  সম্পূর্ণ সোর্স প্রকাশ করতে হবে;
- কপিরাইট ও লাইসেন্স নোটিশ মুছতে বা লুকাতে পারবে না;
- কোনো বন্ধ/প্রোপ্রাইটারি প্রোডাক্টে নিয়ে সোর্স না দিয়ে পুনঃপ্রকাশ করা যাবে না।

এটি ওএসআই-অনুমোদিত কপিলেফট লাইসেন্স — কেউ কোড কপি করে নিজের নামে মডিফাই করে
GitHub-এ আপলোড করলে তাকেও একই শর্ত মানতে হবে এবং মূল কাজের স্বীকৃতি দিতে হবে।

ফন্ট: Noto Sans Bengali ও Noto Emoji — SIL Open Font License 1.1
(`assets/fonts/OFL.txt`)। নলেজ প্যাকের সূত্র: [`docs/FORMULA-SOURCES.md`](docs/FORMULA-SOURCES.md)।
