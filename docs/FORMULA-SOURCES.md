# ফর্মুলা সোর্স ও যাচাই — Digital Note

`data/` ফোল্ডারের প্রতিটি নলেজ প্যাক স্ট্যান্ডার্ড ইঞ্জিনিয়ারিং রেফারেন্স ও
সরকারি/স্ট্যান্ডার্ড-বডি ডকুমেন্টেশন থেকে সংকলিত। নিচে প্রতিটি প্যাকে ব্যবহৃত
প্রধান সূত্র-পরিবার (formula families) ও তাদের ক্যানোনিক্যাল উৎস দেওয়া হলো।
কোনো বইয়ের পাতানুসারে কপি করা হয়নি — সমীকরণ ও ধারণাগুলো স্বাধীনভাবে লেখা,
SI এককে রূপান্তর করে, এবং প্রতিটি `example` আলাদাভাবে গণনা করে যাচাই করা।

| প্যাক | প্রধান উৎস |
|---|---|
| 📊 Excel ফরমুলা | Microsoft 365 Excel function reference (support.microsoft.com/excel) |
| 🧮 গণিত | Stewart, *Calculus*; Apostol; standard algebra/statistics textbooks |
| ⚗️ রসায়নিক বিক্রিয়া | IUPAC nomenclature; Atkins & de Paula, *Physical Chemistry* |
| ⚛️ পদার্থবিজ্ঞান | Halliday, Resnick & Walker, *Fundamentals of Physics*; CODATA/NIST constants |
| ⚡ ইলেকট্রিক্যাল | IEEE Std 141/242, NFPA 70 (NEC); Chapman, *Electric Machinery Fundamentals*; Theraja |
| 🧵 টেক্সটাইল | ASTM D1907 (yarn number), ASTM D3776 (fabric weight), ASTM D1425; Booth, *Principles of Textile Testing*; Saville |
| 🏗️ সিভিল | ACI 318, AISC Steel Manual, AASHTO; Terzaghi & Peck, *Soil Mechanics*; IS 456 |
| ⚙️ মেকানিক্যাল | Shigley, *Mechanical Engineering Design*; Incropera & DeWitt; ASHRAE Handbook; ISO 286 |
| 📡 ইলেকট্রনিক্স | Sedra & Smith, *Microelectronic Circuits*; Razavi; Friis (1946); ITU-R P.525 |
| ⚗️ কেমিক্যাল | Fogler, *Elements of Chemical Reaction Engineering*; McCabe, Smith & Harriott; Treybal; Perry's |
| 🏭 ইন্ডাস্ট্রিয়াল | Groover, *Work Systems*; Heizer & Render; Montgomery, *SPC*; Hopp & Spearman |
| ✈️ অ্যারোস্পেস | Anderson, *Aircraft Performance*; Sutton & Biblarz, *Rocket Propulsion*; Roskam; Breguet range equation |
| 🌱 এনভায়রনমেন্টাল | Metcalf & Eddy, *Wastewater Engineering*; US EPA design manuals; Crites & Tchobanoglous |
| ⛏️ মাইনিং | SME *Mining Engineering Handbook*; Bond (1952) comminution law; NIOSH ventilation |
| 🛢️ পেট্রোলিয়াম | Darcy (1856); Arps (1945) decline; Standing; API RP 65; SPE monographs |
| 🌾 কৃষি | FAO Irrigation & Drainage Paper 56 (ET₀); ASABE Standards |
| 🚢 মেরিন | Rawson & Tupper, *Basic Ship Theory*; ITTC recommended procedures; ABS Rules |
| ☢️ নিউক্লিয়ার | Lamarsh & Baratta, *Introduction to Nuclear Engineering*; DOE Fundamentals Handbooks; ICRP |
| 🩺 বায়োমেডিক্যাল | Guyton & Hall, *Medical Physiology*; Poiseuille flow; NCRP reports |
| 💻 কম্পিউটার | Hennessy & Patterson, *Computer Architecture*; Shannon (1948); Nyquist; RFC 1918; RAID advisory specs |

## যাচাই পদ্ধতি

- প্রতিটি এন্ট্রির `example`-এ দেওয়া সংখ্যাগুলো সূত্রে বসিয়ে পুনঃগণনা করা হয়েছে;
  ভুল একক/গোলমাল ধরা পড়লে সংশোধন করা হয়েছে (যেমন RKM, yarn diameter, knit GSM,
  beam deflection, Friis, Fenske, HHV)।
- `python tools/build_web.py` এখন প্রতিটি JSON প্যাক স্কিমা-যাচাই করে —
  ভাঙা JSON, খালি ফিল্ড, বা একই প্যাকে duplicate `id` থাকলে বিল্ড ফেল করে।
- `cargo test` সব ২০টি embedded প্যাক ডেস্কটপ বাইনারিতে ঠিকভাবে parse হয়েছে
  এবং কোনো প্যাকে duplicate `id` নেই তা যাচাই করে।

> সংখ্যাগুলো শিক্ষামূলক রেফারেন্স; প্রকৃত ডিজাইনে কোড/স্ট্যান্ডার্ডের সর্বশেষ
> সংস্করণ, safety factor ও স্থানীয় নিয়ম অবশ্যই যাচাই করে নিতে হবে।
