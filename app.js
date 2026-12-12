/* Digital Note — web build (no framework, no network calls).
 *
 * Notes live in localStorage under the same key the Rust build uses, so a
 * note written in one build shows up in the other. The knowledge packs are
 * plain JSON in ./data and are precached by the service worker, so search
 * works offline. */

(function () {
  "use strict";

  const STORAGE_KEY = "offline_notes_v1";
  const RELEASES = "https://github.com/iamtanzir/Digital-Note/releases/latest/download/";
  const PLATFORMS = [
    {
      key: "windows",
      label: "Windows 10/11 (64-bit)",
      logo: "logos/windows.svg",
      file: "DigitalNote-Windows-x64.exe",
      hint: "ডাবল-ক্লিক করো। SmartScreen সতর্কতা দেখালে More info → Run anyway।",
    },
    {
      key: "windows-setup",
      label: "Windows ডেস্কটপ অ্যাপ (Tauri ইনস্টলার)",
      logo: "logos/windows.svg",
      file: "DigitalNote-Setup.exe",
      hint: "আসল installer (WebView2 লাগে)। Portable চাইলে DigitalNote-Portable.exe নাও। SmartScreen এলে More info → Run anyway।",
    },
    {
      key: "macos",
      label: "macOS (Intel + Apple Silicon)",
      logo: "logos/apple.svg",
      file: "DigitalNote-macOS-universal",
      hint: "প্রথমবার right-click → Open, অথবা টার্মিনালে chmod +x করে চালাও।",
    },
    {
      key: "macos-arm",
      label: "macOS ডেস্কটপ অ্যাপ — Apple Silicon (Tauri)",
      logo: "logos/apple.svg",
      file: "DigitalNote-macOS-arm64.dmg",
      hint: "DMG খুলে Digital Note অ্যাপটি Applications-এ টানো। Unsigned হলে প্রথমবার right-click → Open।",
    },
    {
      key: "macos-intel",
      label: "macOS ডেস্কটপ অ্যাপ — Intel (Tauri)",
      logo: "logos/apple.svg",
      file: "DigitalNote-macOS-x64.dmg",
      hint: "DMG খুলে Digital Note অ্যাপটি Applications-এ টানো। Unsigned হলে প্রথমবার right-click → Open।",
    },
    {
      key: "linux",
      label: "Linux (64-bit)",
      logo: "logos/linux.svg",
      file: "DigitalNote-Linux-x64",
      hint: "chmod +x DigitalNote-Linux-x64 && ./DigitalNote-Linux-x64",
    },
    {
      key: "linux-app",
      label: "Linux ডেস্কটপ অ্যাপ (Tauri AppImage)",
      logo: "logos/linux.svg",
      file: "DigitalNote-Linux-x86_64.AppImage",
      hint: "chmod +x DigitalNote-Linux-x86_64.AppImage && ./DigitalNote-Linux-x86_64.AppImage — অথবা .deb প্যাকেজ নাও।",
    },
    {
      key: "android",
      label: "Android (APK)",
      logo: "logos/android.svg",
      file: "DigitalNote-Android.apk",
      hint: "অজানা সোর্স থেকে ইনস্টলের অনুমতি দিয়ে ইনস্টল করো।",
    },
    {
      key: "ios",
      label: "iPhone / iPad (iOS)",
      logo: "logos/apple.svg",
      file: "DigitalNote-iOS-unsigned.ipa",
      hint: "সাইন করা দরকার (Sideloadly/AltStore)। অথবা সাফারিতে এই সাইটটাই Add to Home Screen করো — সবচেয়ে সহজ।",
    },
  ];
  const PACKS = [
    { file: "excel_formulas.json", icon: "📊" },
    { file: "math.json", icon: "🧮" },
    { file: "chemistry.json", icon: "🧪" },
    { file: "physics.json", icon: "⚛️" },
    { file: "electrical.json", icon: "⚡" },
    { file: "textile.json", icon: "🧵" },
    { file: "civil.json", icon: "🏗️" },
    { file: "mechanical.json", icon: "⚙️" },
    { file: "electronics.json", icon: "📡" },
    { file: "chemical.json", icon: "⚗️" },
    { file: "industrial.json", icon: "🏭" },
    { file: "aerospace.json", icon: "✈️" },
    { file: "environmental.json", icon: "🌱" },
    { file: "mining.json", icon: "⛏️" },
    { file: "petroleum.json", icon: "🛢️" },
    { file: "agricultural.json", icon: "🌾" },
    { file: "marine.json", icon: "🚢" },
    { file: "nuclear.json", icon: "☢️" },
    { file: "biomedical.json", icon: "🩺" },
    { file: "computer.json", icon: "💻" },
  ];

  // Category cards on the Skills home screen (directory-style grid) — the
  // home screen shows ONLY these cards; tapping one opens its own view.
  // Our own grouping of the 20 packs above — every pack appears exactly
  // once. Rendered by renderCategoryCards().
  const PACK_GROUPS = [
    { icon: "🧮", title: "গণিত ও পদার্থবিজ্ঞান", color: "#2563eb", files: ["math.json", "physics.json"] },
    { icon: "⚗️", title: "রসায়ন", color: "#9333ea", files: ["chemistry.json", "chemical.json"] },
    { icon: "⚡", title: "ইলেকট্রিক্যাল ও ইলেকট্রনিক্স", color: "#d97706", files: ["electrical.json", "electronics.json"] },
    { icon: "🏗️", title: "সিভিল, পরিবেশ ও কৃষি", color: "#059669", files: ["civil.json", "environmental.json", "agricultural.json"] },
    { icon: "⚙️", title: "যন্ত্রশিল্প ও টেক্সটাইল", color: "#0891b2", files: ["mechanical.json", "industrial.json", "textile.json"] },
    { icon: "💻", title: "কম্পিউটার ও Excel", color: "#4f46e5", files: ["computer.json", "excel_formulas.json"] },
    { icon: "🛢️", title: "জ্বালানি, খনি, মেরিন ও অ্যারোস্পেস", color: "#b45309", files: ["petroleum.json", "mining.json", "marine.json", "aerospace.json"] },
    { icon: "🩺", title: "বায়োমেডিক্যাল ও নিউক্লিয়ার", color: "#db2777", files: ["biomedical.json", "nuclear.json"] },
  ];

  const $ = (id) => document.getElementById(id);

  /* ------------------------------------------------------------ helpers */

  const today = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
  };

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  // Unique id for locally stored records. Date.now() alone collides when two
  // records are created inside the same millisecond (fast typing, paste+Enter),
  // which used to make "delete" remove both.
  const uid = () =>
    (window.crypto && typeof window.crypto.randomUUID === "function")
      ? window.crypto.randomUUID()
      : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);

  const platformLabel = () => {
    const ua = navigator.userAgent;
    if (/Android/i.test(ua)) return "Android";
    if (/iPhone|iPad|iPod/i.test(ua)) return "iOS";
    // iPadOS 13+ reports a desktop "Macintosh" user agent; only the touch
    // count tells it apart from a real Mac (which has none).
    if (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return "iOS";
    if (/Windows/i.test(ua)) return "Windows";
    if (/Mac OS X|Macintosh/i.test(ua)) return "macOS";
    if (/Linux/i.test(ua)) return "Linux";
    return "Web";
  };

  /* --------------------------------------------------------- downloads */

  let installPrompt = null;

  function currentPlatform() {
    const label = platformLabel();
    if (label === "Windows") return "windows";
    if (label === "macOS") return "macos";
    if (label === "Linux") return "linux";
    if (label === "Android") return "android";
    if (label === "iOS") return "ios";
    return "web";
  }

  function renderDownloads() {
    const key = currentPlatform();
    const match = PLATFORMS.find((p) => p.key === key);

    if (match) {
      $("dl-title").textContent = `তোমার ${match.label}-এর জন্য`;
      $("dl-sub").textContent = `${match.file} — ${match.hint}`;
      $("dl-primary").href = RELEASES + match.file;
    } else {
      $("dl-title").textContent = "সব ডিভাইসের জন্য ডাউনলোড";
      $("dl-sub").textContent = "নিচের তালিকা থেকে তোমার ডিভাইস বেছে নাও।";
      $("dl-primary").href = "https://github.com/iamtanzir/Digital-Note/releases/latest";
    }

    const list = $("dl-list");
    list.textContent = "";

    for (const platform of PLATFORMS) {
      const li = el("li", "dl-item" + (platform.key === key ? " is-match" : ""));

      const info = el("div", "dl-info");
      const logo = el("img", "dl-logo");
      logo.src = platform.logo;
      logo.alt = "";
      logo.width = 24;
      logo.height = 24;
      logo.decoding = "async";
      const text = el("div", "dl-text");
      text.append(
        el("strong", "", platform.label),
        el("small", "", platform.file)
      );
      info.append(logo, text);

      const link = el("a", "ghost", "ডাউনলোড");
      link.href = RELEASES + platform.file;
      link.rel = "noopener";

      li.append(info, link);
      list.append(li);
    }

    renderUpdateCard();
  }

  function wireInstallPrompt() {
    const button = $("install");
    if (!button) return;

    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      installPrompt = event;
      button.hidden = false;
    });

    button.addEventListener("click", async () => {
      if (!installPrompt) return;
      installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null;
      button.hidden = true;
    });

    window.addEventListener("appinstalled", () => {
      button.hidden = true;
      setStatus("অ্যাপ ইনস্টল হয়েছে · এখন অফলাইনেও চলবে");
    });
  }

  /* ------------------------------------------------------- android update */

  // The Android shell exposes `AndroidUpdater` (see Updater.kt). The native
  // side downloads the APK and hands it to Android's package installer:
  // silent installs are impossible without root, and the Play Protect warning
  // cannot be bypassed from inside the app, so the UI explains it instead.
  const updateState = { info: null, busy: false };

  // Native self-update bridge: Android (silent-capable) or iOS (check +
  // re-sideload; iOS can't silently install). Null on web/PWA (SW updates).
  const androidUpdater = () => window.AndroidUpdater || window.IOSUpdater || null;
  const isIOSUpdater = () => !!window.IOSUpdater && !window.AndroidUpdater;

  /* ------------------------------------------------- tauri desktop bridge */
  // The Tauri 2 desktop shell exposes `window.__TAURI__` (opener +
  // clipboard-manager plugins, allowlisted in
  // platforms/tauri/src-tauri/capabilities/default.json). Inside a desktop
  // window a normal <a href> would navigate the app itself away, and the
  // webview clipboard can be restricted, so route those two things natively.
  // On web/PWA/Android/iOS `__TAURI__` does not exist and nothing changes.
  const tauriGlobal = () => window.__TAURI__ || null;
  const tauriOpenExternal = (url) => {
    const t = tauriGlobal();
    if (t && t.opener && typeof t.opener.openUrl === "function") {
      t.opener.openUrl(url).catch(() => { window.open(url, "_blank", "noopener"); });
      return true;
    }
    return false;
  };
  document.addEventListener("click", (event) => {
    if (!tauriGlobal()) return;
    const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!(link instanceof HTMLAnchorElement)) return;
    if (!/^https:\/\//.test(link.href)) return;
    event.preventDefault();
    tauriOpenExternal(link.href);
  });
  const tauriWriteClipboard = async (text) => {
    const t = tauriGlobal();
    if (t && t.clipboardManager && typeof t.clipboardManager.writeText === "function") {
      await t.clipboardManager.writeText(text);
      return true;
    }
    return false;
  };

  // The footer (developer/support/source/licence links) is for the web/PWA
  // only. In the native shells — Android APK, iOS, Tauri desktop — it just
  // ate vertical space pinned to the bottom of the screen, so drop it there;
  // the licence file still ships inside every package and the Download panel
  // still links to the releases.
  // The Download TAB is likewise web-only: inside an installed app the user
  // already has their build, so download links for other platforms are
  // pointless chrome (Android updates still arrive via the update modal
  // above, which does not depend on this panel). See platforms/README.md
  // per-platform behaviour table.
  if (androidUpdater() || tauriGlobal()) {
    const foot = document.querySelector(".foot");
    if (foot) foot.remove();
    const dlTab = document.getElementById("tab-download");
    if (dlTab) dlTab.remove();
    const dlPanel = document.getElementById("panel-download");
    if (dlPanel) dlPanel.hidden = true;
  }

  function androidVersion() {
    const updater = androidUpdater();
    if (!updater) return null;
    try { return JSON.parse(updater.version()); } catch (_) { return null; }
  }

  function setUpdateStatus(text) {
    const node = $("update-status");
    if (node) node.textContent = text;
  }

  function renderUpdateCard() {
    const card = $("update-card");
    if (!card) return;
    const updater = androidUpdater();
    card.hidden = !updater;
    if (!updater) return;
    const btn = $("update-btn");
    if (btn) {
      btn.disabled = updateState.busy;
      btn.textContent = updateState.busy ? "ডাউনলোড হচ্ছে…" : "আপডেট চেক করো";
      if (!btn._wired) {
        btn._wired = true;
        btn.addEventListener("click", () => {
          if (updateState.busy) return;
          setUpdateStatus("চেক করা হচ্ছে…");
          updater.checkNow();
        });
      }
    }
  }

  function startUpdate() {
    const updater = androidUpdater();
    if (!updater || updateState.busy) return;
    // iOS has no download/install pipeline; opening the page can't fail and
    // nothing will reset `busy`, so only show progress on Android.
    updateState.busy = !isIOSUpdater();
    setUpdateStatus(isIOSUpdater() ? "ডাউনলোড পেজ খুলছে…" : "ডাউনলোড শুরু হচ্ছে…");
    renderUpdateCard();
    updater.downloadAndInstall();
  }

  async function offerUpdate(info) {
    if (modalCount > 0) return; // never stack dialogs
    const local = androidVersion();
    const ios = isIOSUpdater();
    const ok = await openModal({
      title: "নতুন আপডেট পাওয়া গেছে",
      message:
        `ভার্সন ${info.versionName} পাওয়া গেছে (তোমার কাছে ${local ? local.versionName : "পুরোনো ভার্সন"})।\n\n` +
        (ios
          ? "iOS-এ silent install নেই; নতুন ভার্সন sideload করতে হবে (Sideloadly/AltStore বা এই repo)।"
          : "ইনস্টল করার সময় Android \"অজানা অ্যাপ\" বা Play Protect সতর্কতা দেখাতে পারে — More details → Install anyway চাপলে ইনস্টল হবে।"),
      okLabel: ios ? "ডাউনলোড পেজ খোলো" : "ডাউনলোড ও ইনস্টল",
      withCancel: true,
    });
    if (ok) startUpdate();
  }

  // Called from the native side (Updater.kt) via evaluateJavascript.
  window.DN_AndroidUpdate = (data) => {
    if (!data) return;
    if (data.type === "check") {
      if (data.status === "available") {
        updateState.info = data;
        setUpdateStatus(`নতুন ভার্সন ${data.versionName} পাওয়া গেছে`);
        renderUpdateCard();
        offerUpdate(data);
        return;
      }
      updateState.info = null;
      const local = androidVersion();
      setUpdateStatus(
        data.status === "current"
          ? `সর্বশেষ ভার্সন চলছে${local ? " · " + local.versionName : ""}`
          : "চেক করা যায়নি: " + (data.message || "নেটওয়ার্ক নেই")
      );
      renderUpdateCard();
      return;
    }
    if (data.type === "download") {
      if (data.status === "started") {
        setUpdateStatus("ডাউনলোড শুরু হয়েছে…");
      } else if (data.status === "progress") {
        setUpdateStatus("ডাউনলোড হচ্ছে… " + data.percent + "%");
      } else if (data.status === "installing") {
        updateState.busy = false;
        setUpdateStatus("ইনস্টলার খুলছে — ইনস্টল চাপো");
        renderUpdateCard();
        setStatus("Android ইনস্টলার খুলেছে · ইনস্টল চাপো");
      } else if (data.status === "current") {
        updateState.busy = false;
        setUpdateStatus("ইতিমধ্যে সর্বশেষ ভার্সন আছে");
        renderUpdateCard();
      } else {
        updateState.busy = false;
        setUpdateStatus("আপডেট ব্যর্থ: " + (data.message || "অজানা সমস্যা"));
        renderUpdateCard();
        showAlert("❌ আপডেট হয়নি: " + (data.message || "অজানা সমস্যা"));
      }
      return;
    }
    if (data.type === "install" && data.status === "permission") {
      updateState.busy = false;
      renderUpdateCard();
      setUpdateStatus("ইনস্টল করার অনুমতি দরকার");
      openModal({
        title: "ইনস্টল অনুমতি দাও",
        message:
          "Android-কে বলতে হবে এই অ্যাপ যেন APK ইনস্টল করতে পারে।\n\n" +
          "Settings → Install unknown apps → Digital Note → Allow চালু করো, তারপর আবার ইনস্টল চাপো।",
        okLabel: "সেটিংস খোলো",
      }).then(() => {
        const updater = androidUpdater();
        if (updater) updater.openInstallSettings();
      });
    }
  };

  /* ------------------------------------------------------------ notes */

  let notes = loadNotes();

  function loadNotes() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return normalizeNotes(parsed);
    } catch (_) {
      return [];
    }
  }

  // Notes can arrive from localStorage, a Gist or Drive, i.e. from a build that
  // stored something slightly different. Normalise before rendering so a note
  // without an id can still be renamed/deleted instead of silently breaking.
  function normalizeNotes(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((note) => note && typeof note === "object")
      .map((note) => ({
        id: note.id != null ? String(note.id) : uid(),
        text: typeof note.text === "string" ? note.text : String(note.text == null ? "" : note.text),
        done: !!note.done,
        synced: !!note.synced,
        created: typeof note.created === "string" ? note.created : today(),
      }))
      .filter((note) => note.text.trim() !== "");
  }

  // Restore must never delete notes that only exist on this device: merge by
  // id, local wins, remote-only notes are appended.
  function mergeNotes(local, remote) {
    const seen = new Set(local.map((note) => note.id));
    const merged = local.slice();
    for (const note of remote) {
      if (!seen.has(note.id)) { merged.push(note); seen.add(note.id); }
    }
    return merged;
  }

  function saveNotesQuiet() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch (_) {
      setStatus("সেভ করা যায়নি — ব্রাউজার স্টোরেজ বন্ধ থাকতে পারে");
    }
  }

  function saveNotes() {
    saveNotesQuiet();
    scheduleAutoSync();
  }

  function setStatus(text) {
    $("status").textContent = text;
  }

  function renderNotes() {
    const list = $("note-list");
    list.textContent = "";

    for (const note of notes) {
      const li = el("li", "note" + (note.done ? " done" : ""));

      const check = document.createElement("input");
      check.type = "checkbox";
      check.checked = !!note.done;
      check.setAttribute("aria-label", note.done ? "আবার বাকি হিসেবে রাখো" : "সম্পন্ন করো");
      check.addEventListener("change", () => {
        note.done = check.checked;
        // Update in place: a full re-render destroys the checkbox that was
        // just clicked (focus loss, and rapid clicks hit detached nodes).
        li.classList.toggle("done", note.done);
        check.setAttribute("aria-label", note.done ? "আবার বাকি হিসেবে রাখো" : "সম্পন্ন করো");
        saveNotes();
      });

      const body = el("div", "note-body");
      const textSpan = el("span", "note-text", note.text);
      const meta = el("span", "note-meta", `${note.created || today()} · ${note.synced ? "সিঙ্ক" : "শুধু ডিভাইসে"}`);
      body.append(textSpan, meta);

      // Rename button
      const renameBtn = el("button", "note-rename", "✏️");
      renameBtn.type = "button";
      renameBtn.title = "নাম বদলাও";
      renameBtn.setAttribute("aria-label", "নোট rename করো");
      renameBtn.addEventListener("click", async () => {
        const newText = await showPrompt("নোট rename করো", "নতুন নাম লেখো:", note.text, "নতুন নাম…");
        if (newText !== null && newText.trim()) {
          note.text = newText.trim();
          saveNotes();
          renderNotes();
          setStatus("নোট rename হয়েছে");
        }
      });

      const del = el("button", "note-del", "×");
      del.type = "button";
      del.title = "মুছো";
      del.setAttribute("aria-label", "নোট মুছো");
      del.addEventListener("click", () => {
        notes = notes.filter((n) => n.id !== note.id);
        saveNotes();
        renderNotes();
        setStatus("নোট মুছে ফেলা হয়েছে");
      });

      li.append(check, body, renameBtn, del);
      list.append(li);
    }

    $("count").textContent = String(notes.length);
    $("empty").hidden = notes.length > 0;
  }

  function addNote(text) {
    const value = text.trim();
    if (!value) return false;

    notes.unshift({
      id: uid(),
      text: value,
      done: false,
      synced: false,
      created: today(),
    });
    saveNotes();
    renderNotes();
    setStatus("নোট যোগ হয়েছে · অফলাইনে সেভ");
    return true;
  }

  /* ------------------------------------------------------------ skills */

  // Two screens inside the Skills tab:
  //  - home (view === null): only the category cards (PACK_GROUPS). No entry
  //    list underneath — the cards ARE the screen.
  //  - inside a category (view = { kind: "pack", file } for one pack, or
  //    { kind: "group", index } for a whole card): that category's entries,
  //    reached by tapping the card / a pack name / "সব Nটি এন্ট্রি ›".
  // Typing in the search box from home shows a flat result list over every
  // pack in the same inside-view container.
  const skills = {
    packs: [],
    view: null,
    query: "",
    category: null,
    selected: null,
  };

  async function loadPacks() {
    const loaded = await Promise.all(
      PACKS.map(async (meta) => {
        try {
          const response = await fetch(`./data/${meta.file}`, { cache: "no-cache" });
          if (!response.ok) throw new Error(String(response.status));
          const pack = await response.json();
          // Remember which pack each entry came from: ids are only unique
          // inside a pack (4 collide across packs), and group/search results
          // mix packs, so selection keys and labels need the source pack.
          (pack.entries || []).forEach((entry) => { entry._packFile = meta.file; });
          return { ...pack, file: meta.file, icon: pack.icon || meta.icon };
        } catch (_) {
          return null;
        }
      })
    );

    skills.packs = loaded.filter(Boolean);
  }

  const entryKey = (entry) => `${entry._packFile || ""}:${entry.id}`;

  const packByFile = (file) => skills.packs.find((p) => p.file === file) || null;

  const packForEntry = (entry) => packByFile(entry._packFile);

  // Packs whose entries the inside view shows. Null on the home screen.
  function viewPacks() {
    if (!skills.view) return [];
    if (skills.view.kind === "pack") {
      const pack = packByFile(skills.view.file);
      return pack ? [pack] : [];
    }
    return PACK_GROUPS[skills.view.index].files.map(packByFile).filter(Boolean);
  }

  function viewEntries() {
    return viewPacks().flatMap((pack) => pack.entries || []);
  }

  function viewTitle() {
    if (!skills.view) return "";
    if (skills.view.kind === "pack") {
      const pack = packByFile(skills.view.file);
      return pack ? `${pack.icon} ${pack.name}` : "";
    }
    const group = PACK_GROUPS[skills.view.index];
    return `${group.icon} ${group.title}`;
  }

  // Inside a category: its own entries. Searching from home: every pack.
  function filteredEntries() {
    const query = skills.query.trim().toLowerCase();
    const base = skills.view
      ? viewEntries()
      : skills.packs.flatMap((pack) => pack.entries || []);
    return base.filter((entry) => {
      const categoryOk = !skills.category || entry.category === skills.category;
      if (!categoryOk) return false;
      if (!query) return true;
      return (
        entry.title.toLowerCase().includes(query) ||
        (entry.syntax || "").toLowerCase().includes(query) ||
        (entry.description || "").toLowerCase().includes(query) ||
        (entry.category || "").toLowerCase().includes(query) ||
        (entry.tags || []).some((tag) => tag.toLowerCase().includes(query))
      );
    });
  }

  // Enter one pack's view (tapping a pack name inside a card).
  function openPack(file) {
    if (!packByFile(file)) return;
    skills.view = { kind: "pack", file };
    skills.category = null;
    skills.selected = null;
    renderSkills();
    window.scrollTo(0, 0);
  }

  // Enter a whole card's view (tapping the card title or its footer):
  // every pack in the group, so the footer count is the real entry count.
  function openGroup(index) {
    skills.view = { kind: "group", index };
    skills.category = null;
    skills.selected = null;
    renderSkills();
    window.scrollTo(0, 0);
  }

  // Back to the card grid (also clears any search typed inside the view).
  function closeView() {
    skills.view = null;
    skills.category = null;
    skills.selected = null;
    skills.query = "";
    $("search").value = "";
    renderSkills();
    window.scrollTo(0, 0);
  }

  // Directory-style category cards (PACK_GROUPS): coloured icon + title,
  // each pack name clickable, footer jump link. Tapping the title or the
  // footer opens the whole category's view; tapping a pack name opens just
  // that pack. The grid itself never changes here — entering a category
  // swaps the home screen for the inside view (see renderSkills).
  function renderCategoryCards() {
    const box = $("cat-cards");
    if (!box) return;
    box.textContent = "";
    if (!skills.packs.length) return;

    PACK_GROUPS.forEach((group, groupIndex) => {
      const packs = group.files.map(packByFile).filter(Boolean);
      if (!packs.length) return;

      const card = el("article", "cat-card");

      const head = el("button", "cat-head cat-head-btn");
      head.type = "button";
      const icon = el("span", "cat-icon", group.icon);
      icon.style.background = group.color;
      head.append(icon, el("h3", "", group.title));
      head.addEventListener("click", () => openGroup(groupIndex));

      const list = el("ul", "cat-list");
      for (const pack of packs) {
        const li = document.createElement("li");
        const btn = el("button", "cat-item", `${pack.icon} ${pack.name}`);
        btn.type = "button";
        btn.addEventListener("click", () => openPack(pack.file));
        li.append(btn);
        list.append(li);
      }

      const total = packs.reduce((n, p) => n + (p.entries || []).length, 0);
      const more = el("button", "cat-more", `সব ${total}টি এন্ট্রি ›`);
      more.type = "button";
      more.addEventListener("click", () => openGroup(groupIndex));

      card.append(head, list, more);
      box.append(card);
    });
  }

  // Category chips for the opened category only. On the home screen (and
  // for a from-home search) there is no category context, so the row is
  // hidden instead of showing some other pack's chips.
  function renderCategories() {
    const box = $("cats");
    box.textContent = "";
    box.hidden = !skills.view;
    if (!skills.view) return;

    const categories = [...new Set(viewEntries().map((e) => e.category))].sort();

    const all = el("button", "cat" + (skills.category === null ? " is-active" : ""), "সব");
    all.type = "button";
    all.addEventListener("click", () => {
      skills.category = null;
      renderSkills();
    });
    box.append(all);

    for (const category of categories) {
      const button = el("button", "cat" + (skills.category === category ? " is-active" : ""), category);
      button.type = "button";
      button.addEventListener("click", () => {
        skills.category = category;
        renderSkills();
      });
      box.append(button);
    }
  }

  function renderSkillList(entries) {
    const list = $("skill-list");
    list.textContent = "";

    if (!entries.length) {
      list.append(el("li", "muted", "কিছু পাওয়া যায়নি — অন্য কীওয়ার্ড দিয়ে খুঁজো।"));
      return;
    }

    // In a group view or a from-home search, entries come from several
    // packs — label each row with its pack so same-named entries from
    // different packs stay tellable apart.
    const showPack = !skills.view || skills.view.kind === "group";

    for (const entry of entries) {
      const key = entryKey(entry);
      const li = document.createElement("li");
      const button = el("button", "skill-item" + (key === skills.selected ? " is-active" : ""));
      button.type = "button";
      const pack = showPack ? packForEntry(entry) : null;
      const sub = pack ? `${entry.category} · ${pack.name}` : entry.category;
      button.append(el("span", "", entry.title), el("small", "", sub));
      button.addEventListener("click", () => {
        skills.selected = skills.selected === key ? null : key;
        renderSkills();
      });
      li.append(button);

      // Inline accordion detail — same layout on PC and mobile
      if (skills.selected === key) {
        const inline = el("div", "skill-inline-detail detail");
        fillSkillDetail(inline, entry);
        li.append(inline);
      }
      list.append(li);
    }
  }

  function fillSkillDetail(box, entry) {
    box.textContent = "";
    const pack = packForEntry(entry);
    const sub = pack && (!skills.view || skills.view.kind === "group")
      ? `${entry.category} · ${pack.name}`
      : entry.category;
    box.append(el("h3", "", entry.title), el("p", "cat-name", sub));

    if (entry.syntax) {
      box.append(el("h4", "", "সিনট্যাক্স / ফরম্যাট"));
      const code = el("code", "", entry.syntax);
      box.append(code);
    }

    if (entry.description) {
      box.append(el("h4", "", "কীভাবে কাজ করে"), el("p", "", entry.description));
    }

    if (entry.example) {
      box.append(el("h4", "", "উদাহরণ"));
      box.append(el("code", "", entry.example));
    }

    if (entry.tags && entry.tags.length) {
      const tags = el("div", "tags");
      for (const tag of entry.tags) tags.append(el("span", "tag", `#${tag}`));
      box.append(tags);
    }
  }

  function renderSkills() {
    renderCategoryCards();

    const searching = skills.query.trim().length > 0;
    const inView = !!skills.view;

    // Home = cards only. The entry list lives in the inside view, which
    // replaces the cards once a category is opened; a search typed on the
    // home screen reuses that same container for flat results.
    $("skill-home").hidden = inView || searching;
    $("skill-view").hidden = !inView && !searching;
    $("skill-back").hidden = !inView;

    const entries = filteredEntries();
    if (skills.selected && !entries.some((e) => entryKey(e) === skills.selected)) {
      skills.selected = null;
    }

    if (inView) {
      $("skill-view-title").textContent = viewTitle();
      $("result-count").textContent = searching
        ? `"${skills.query.trim()}" খুঁজে ${entries.length}টি এন্ট্রি পাওয়া গেছে`
        : `${viewTitle()} · ${entries.length} টি এন্ট্রি পাওয়া গেছে`;
    } else if (searching) {
      $("skill-view-title").textContent = "খোঁজের ফলাফল";
      $("result-count").textContent = `"${skills.query.trim()}" খুঁজে ${entries.length}টি এন্ট্রি পাওয়া গেছে`;
    } else {
      $("result-count").textContent = "";
    }

    renderCategories();

    if (inView || searching) {
      renderSkillList(entries);
    } else {
      $("skill-list").textContent = "";
    }
    enforceFooterLayout();
  }

  // Defence in depth for the footer bug: an older cached stylesheet could
  // still clamp the skills list (e.g. max-height:40vh) while the rows render
  // with overflow:visible. The footer would then be laid out after the short
  // box and end up in the middle of the list. Inline styles beat any rule,
  // including one loaded from a stale service-worker cache.
  function enforceFooterLayout() {
    const list = $("skill-list");
    if (list) {
      list.style.setProperty("max-height", "none", "important");
      list.style.setProperty("height", "auto", "important");
      list.style.setProperty("overflow", "visible", "important");
    }
    const foot = document.querySelector(".foot");
    if (foot) {
      foot.style.setProperty("position", "static", "important");
      foot.style.setProperty("margin-top", "auto", "important");
    }
  }

  /* ------------------------------------------------------------ tools */

  const TOOLS = [
    // Text
    { cat: "Text", id: "wordcount", name: "Word / Char Counter", icon: "📝" },
    { cat: "Text", id: "caseconv", name: "Case Converter", icon: "🔤" },
    { cat: "Text", id: "dedup", name: "Remove Duplicate Lines", icon: "🧹" },
    { cat: "Text", id: "sortlines", name: "Text Sorter", icon: "📊" },
    { cat: "Text", id: "linebreak", name: "Line Break Remover", icon: "↩️" },
    { cat: "Text", id: "reverse", name: "Text Reverser", icon: "🔄" },
    { cat: "Text", id: "slug", name: "Slug Generator", icon: "🔗" },
    { cat: "Text", id: "lorem", name: "Lorem Ipsum Generator", icon: "📄" },
    { cat: "Text", id: "htmlstrip", name: "HTML Tag Remover", icon: "✂️" },
    { cat: "Text", id: "extraspace", name: "Remove Extra Spaces", icon: "␣" },
    { cat: "Text", id: "diff", name: "Text Diff Checker", icon: "🔍" },
    { cat: "Text", id: "morse", name: "Morse Code Translator", icon: "📡" },
    { cat: "Text", id: "tts", name: "Text to Speech", icon: "🔊" },
    { cat: "Text", id: "stt", name: "Speech to Text", icon: "🎤" },
    // Image
    { cat: "Image", id: "img2b64", name: "Image to Base64", icon: "🖼️" },
    { cat: "Image", id: "b642img", name: "Base64 to Image", icon: "🖼️" },
    { cat: "Image", id: "colorpicker", name: "Color Picker", icon: "🎨" },
    { cat: "Image", id: "qrcode", name: "QR Code Generator", icon: "🔳" },
    // Calculators
    { cat: "Calculators", id: "percent", name: "Percentage Calculator", icon: "％" },
    { cat: "Calculators", id: "age", name: "Age Calculator", icon: "🎂" },
    { cat: "Calculators", id: "bmi", name: "BMI Calculator", icon: "⚖️" },
    { cat: "Calculators", id: "emi", name: "EMI Calculator", icon: "🏦" },
    { cat: "Calculators", id: "discount", name: "Discount Calculator", icon: "🏷️" },
    { cat: "Calculators", id: "tempconv", name: "Temperature Converter", icon: "🌡️" },
    { cat: "Calculators", id: "timedur", name: "Time Duration", icon: "⏱️" },
    { cat: "Calculators", id: "tip", name: "Tip Calculator", icon: "💵" },
    { cat: "Calculators", id: "compound", name: "Compound Interest", icon: "📈" },
    { cat: "Calculators", id: "calorie", name: "Calorie Calculator", icon: "🔥" },
    { cat: "Calculators", id: "unit2", name: "Unit Converter", icon: "📏" },
    // Developer
    { cat: "Developer", id: "json", name: "JSON Formatter", icon: "🧩" },
    { cat: "Developer", id: "base64", name: "Base64 Encode/Decode", icon: "🔤" },
    { cat: "Developer", id: "url", name: "URL Encode/Decode", icon: "🔗" },
    { cat: "Developer", id: "base", name: "Number Base Converter", icon: "🔢" },
    { cat: "Developer", id: "color", name: "Color Converter", icon: "🎨" },
    { cat: "Developer", id: "password", name: "Password Generator", icon: "🔐" },
    { cat: "Developer", id: "uuid", name: "UUID Generator", icon: "🆔" },
    { cat: "Developer", id: "counter", name: "Word/Char Counter", icon: "📊" },
    { cat: "Developer", id: "regex", name: "Regex Tester", icon: "🔍" },
    { cat: "Developer", id: "timestamp", name: "Timestamp Converter", icon: "⏱️" },
    { cat: "Developer", id: "jwt", name: "JWT Decoder", icon: "🗝️" },
    { cat: "Developer", id: "md2html", name: "Markdown to HTML", icon: "📝" },
    { cat: "Developer", id: "sqlfmt", name: "SQL Formatter", icon: "🗃️" },
    { cat: "Developer", id: "htmlfmt", name: "HTML Formatter", icon: "🌐" },
    { cat: "Developer", id: "cssmin", name: "CSS Minifier", icon: "🗜️" },
    { cat: "Developer", id: "jsmin", name: "JS Minifier", icon: "🗜️" },
    // Data
    { cat: "Data", id: "csv2json", name: "CSV to JSON", icon: "📊" },
    { cat: "Data", id: "json2csv", name: "JSON to CSV", icon: "📊" },
    { cat: "Data", id: "wordfreq", name: "Word Frequency", icon: "📈" },
    { cat: "Data", id: "shuffle", name: "List Randomizer", icon: "🔀" },
    { cat: "Data", id: "randnum", name: "Random Number Gen", icon: "🎲" },
    { cat: "Data", id: "tablegen", name: "Table Generator", icon: "🗂️" },
    { cat: "Data", id: "yaml2json", name: "YAML to JSON", icon: "🔄" },
    { cat: "Data", id: "picker", name: "Random Picker Wheel", icon: "🎡" },
    // Security
    { cat: "Security", id: "md5", name: "MD5 Generator", icon: "🔒" },
    { cat: "Security", id: "sha256", name: "SHA-256 Generator", icon: "🔒" },
    { cat: "Security", id: "pwstrength", name: "Password Strength", icon: "🛡️" },
    { cat: "Security", id: "token", name: "Random Token Gen", icon: "🎫" },
    { cat: "Security", id: "aes", name: "Text Encrypt/Decrypt", icon: "🔐" },
    // Student
    { cat: "Student", id: "gpa", name: "SSC/HSC GPA Calc", icon: "🎓" },
    { cat: "Student", id: "cgpa", name: "CGPA Calculator", icon: "🎓" },
    { cat: "Student", id: "gradec", name: "Grade Converter", icon: "🔄" },
    { cat: "Student", id: "countdown", name: "Exam Countdown", icon: "⏳" },
    { cat: "Student", id: "pomodoro", name: "Pomodoro Timer", icon: "🍅" },
    { cat: "Student", id: "stopwatch", name: "Stopwatch & Timer", icon: "⏱️" },
    { cat: "Student", id: "assignment", name: "Assignment Tracker", icon: "📋" },
    { cat: "Calculators", id: "currency", name: "Currency Converter", icon: "💱" },
    { cat: "Calculators", id: "pregnancy", name: "Pregnancy Due Date", icon: "🤰" },
    { cat: "Image", id: "imgresize", name: "Image Resizer", icon: "📐" },
    { cat: "Image", id: "imgcompress", name: "Image Compressor", icon: "🗜️" },
    { cat: "Image", id: "imgconvert", name: "Convert Image Format", icon: "🔄" },
    { cat: "Image", id: "imgrotate", name: "Rotate / Flip Image", icon: "🔃" },
    { cat: "Image", id: "watermark", name: "Add Watermark", icon: "💧" },
    { cat: "Image", id: "imgcrop", name: "Crop Image", icon: "✂️" },
    { cat: "PDF", id: "img2pdf", name: "Image to PDF", icon: "📄" },
    { cat: "Calculators", id: "ipsubnet", name: "IP Subnet Calculator", icon: "🌐" },
    { cat: "Calculators", id: "mathcalc", name: "Math Calculator (Dialpad)", icon: "🧮" },
    { cat: "Developer", id: "filetree", name: "File Tree Generator", icon: "🌳" },
  ];

  const toolsState = { active: "json" };

  function makeInput(tag, props) {
    const node = document.createElement(tag);
    if (props) {
      for (const k in props) {
        if (k === "class") node.className = props[k];
        else if (k === "text") node.textContent = props[k];
        else node.setAttribute(k, props[k]);
      }
    }
    return node;
  }

  function toolCard(...children) {
    const card = el("div", "tool-card");
    card.append(...children);
    return card;
  }

  let toolsBound = false;
  // Cleanup (timers, intervals) for the tool currently mounted in the area.
  // Without it, switching away from the pomodoro/stopwatch left intervals
  // running forever against detached DOM nodes.
  let toolCleanup = null;

  function stopToolTimers() {
    if (!toolCleanup) return;
    try { toolCleanup(); } catch (_) { /* tool already gone */ }
    toolCleanup = null;
  }

  function renderTools() {
    const select = $("tool-select");
    const search = $("tool-search");

    const fillOptions = () => {
      const q = (search.value || "").trim().toLowerCase();
      const current = toolsState.active;
      select.textContent = "";
      const visible = [];
      for (const cat of [...new Set(TOOLS.map((t) => t.cat))]) {
        const items = TOOLS.filter(
          (t) => t.cat === cat && (!q || (t.name + " " + t.id).toLowerCase().includes(q))
        );
        if (!items.length) continue;
        const group = document.createElement("optgroup");
        group.label = cat;
        for (const t of items) {
          const opt = document.createElement("option");
          opt.value = t.id;
          opt.textContent = t.icon + " " + t.name;
          group.append(opt);
          visible.push(t);
        }
        select.append(group);
      }
      // If the active tool is filtered out, fall back to the first match.
      // Previously select.value was set to the hidden tool, the browser
      // resolved it to "", and the tool area rendered blank.
      if (visible.some((t) => t.id === current)) select.value = current;
      else if (visible.length) select.value = visible[0].id;
      else select.value = "";
      toolsState.active = select.value;
      // Badge follows the filter, not the full registry.
      $("tool-count").textContent = String(visible.length);
    };

    fillOptions();
    if (!toolsBound) {
      toolsBound = true;
      search.addEventListener("input", () => {
        fillOptions();
        renderToolArea();
      });
      select.addEventListener("change", () => {
        toolsState.active = select.value;
        renderToolArea();
      });
    }
    renderToolArea();
  }

  function renderToolArea() {
    stopToolTimers();
    const area = $("tool-area");
    area.textContent = "";
    const fn = TOOL_RENDERERS[toolsState.active];
    if (fn) {
      area.append(fn());
      return;
    }
    // No renderer: either the search matched nothing or the stored id is stale.
    const q = ($("tool-search").value || "").trim();
    area.append(
      el(
        "p",
        "muted tool-empty",
        q
          ? `"${q}" নামে কোনো টুল পাওয়া যায়নি — অন্য কীওয়ার্ড দিয়ে খুঁজো।`
          : "টুল লোড হয়নি — পেজটা একবার রিফ্রেশ করো।"
      )
    );
  }

  const TOOL_RENDERERS = {
    // text
    wordcount: renderWordcountTool,
    caseconv: renderCaseconvTool,
    dedup: renderDedupTool,
    sortlines: renderSortlinesTool,
    linebreak: renderLinebreakTool,
    reverse: renderReverseTool,
    slug: renderSlugTool,
    lorem: renderLoremTool,
    htmlstrip: renderHtmlstripTool,
    extraspace: renderExtraspaceTool,
    diff: renderDiffTool,
    morse: renderMorseTool,
    tts: renderTtsTool,
    stt: renderSttTool,
    // image
    img2b64: renderImg2b64Tool,
    b642img: renderB642imgTool,
    colorpicker: renderColorpickerTool,
    qrcode: renderQrcodeTool,
    // calculators
    percent: renderPercentTool,
    age: renderAgeTool,
    bmi: renderBmiTool,
    emi: renderEmiTool,
    discount: renderDiscountTool,
    tempconv: renderTempconvTool,
    timedur: renderTimedurTool,
    tip: renderTipTool,
    compound: renderCompoundTool,
    calorie: renderCalorieTool,
    unit2: renderUnit2Tool,
    // developer
    json: renderJsonTool,
    base64: renderBase64Tool,
    url: renderUrlTool,
    base: renderBaseTool,
    unit: renderUnitTool,
    color: renderColorTool,
    password: renderPasswordTool,
    uuid: renderUuidTool,
    counter: renderCounterTool,
    regex: renderRegexTool,
    timestamp: renderTimestampTool,
    jwt: renderJwtTool,
    md2html: renderMd2htmlTool,
    sqlfmt: renderSqlfmtTool,
    htmlfmt: renderHtmlfmtTool,
    cssmin: renderCssminTool,
    jsmin: renderJsminTool,
    // data
    csv2json: renderCsv2jsonTool,
    json2csv: renderJson2csvTool,
    wordfreq: renderWordfreqTool,
    shuffle: renderShuffleTool,
    randnum: renderRandnumTool,
    tablegen: renderTablegenTool,
    yaml2json: renderYaml2jsonTool,
    picker: renderPickerTool,
    // security
    md5: renderMd5Tool,
    sha256: renderSha256Tool,
    pwstrength: renderPwstrengthTool,
    token: renderTokenTool,
    aes: renderAesTool,
    // student
    gpa: renderGpaTool,
    cgpa: renderCgpaTool,
    gradec: renderGradecTool,
    countdown: renderCountdownTool,
    pomodoro: renderPomodoroTool,
    stopwatch: renderStopwatchTool,
    assignment: renderAssignmentTool,
    currency: renderCurrencyTool,
    pregnancy: renderPregnancyTool,
    imgresize: renderImgresizeTool,
    imgcompress: renderImgcompressTool,
    imgconvert: renderImgconvertTool,
    imgrotate: renderImgrotateTool,
    watermark: renderWatermarkTool,
    imgcrop: renderCropTool,
    img2pdf: renderImg2pdfTool,
    ipsubnet: renderIpSubnetTool,
    mathcalc: renderMathCalcTool,
    filetree: renderFileTreeTool,
  };

  /* ---- tools declared in tools-extra.js (one small spec per tool) ---- */

  function renderExtraTool(spec) {
    const card = toolCard(el("h3", "", spec.name));
    const inputs = {};
    const fields = el("div", "tool-fields");
    for (const f of spec.fields) {
      const node =
        f.type === "text"
          ? makeInput("input", { type: "text", placeholder: f.ph || "", class: "tool-input" })
          : makeInput("textarea", { rows: String(f.rows || 6), placeholder: f.ph || "", class: "tool-textarea" });
      inputs[f.key] = node;
      fields.append(node);
    }
    const out = el("pre", "tool-output", "");
    const actions = el("div", "tool-actions");
    for (const a of spec.actions) {
      const b = el("button", a.primary === false ? "ghost" : "primary", a.label);
      b.addEventListener("click", () => {
        try {
          const values = {};
          for (const key in inputs) values[key] = inputs[key].value;
          const result = a.run(values);
          out.textContent = typeof result === "string" ? result : JSON.stringify(result, null, 2);
          out.classList.remove("is-error");
        } catch (err) {
          out.textContent = "❌ " + err.message;
          out.classList.add("is-error");
        }
      });
      actions.append(b);
    }
    card.append(fields, actions, out);
    return card;
  }

  for (const spec of window.DN_EXTRA_TOOLS || []) {
    if (TOOL_RENDERERS[spec.id]) continue;
    TOOLS.push({ cat: spec.cat, id: spec.id, name: spec.name, icon: spec.icon });
    TOOL_RENDERERS[spec.id] = () => renderExtraTool(spec);
  }

  function renderJsonTool() {
    const input = makeInput("textarea", { rows: "8", placeholder: '{ "hello": "world" }', class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const formatBtn = el("button", "primary", "ফরম্যাট");
    const minBtn = el("button", "ghost", "মিনিফাই");
    const validBtn = el("button", "ghost", "যাচাই");
    const run = (mode) => {
      try {
        const parsed = JSON.parse(input.value);
        out.textContent = mode === "min" ? JSON.stringify(parsed) : JSON.stringify(parsed, null, 2);
        out.classList.remove("is-error");
      } catch (e) {
        out.textContent = "❌ " + e.message;
        out.classList.add("is-error");
      }
    };
    formatBtn.addEventListener("click", () => run("fmt"));
    minBtn.addEventListener("click", () => run("min"));
    validBtn.addEventListener("click", () => {
      try { JSON.parse(input.value); out.textContent = "✅ বৈধ JSON"; out.classList.remove("is-error"); }
      catch (e) { out.textContent = "❌ " + e.message; out.classList.add("is-error"); }
    });
    return toolCard(el("h3", "", "JSON ফরম্যাট / ভ্যালিডেট"), input, formatBtn, minBtn, validBtn, out);
  }

  function renderBase64Tool() {
    const input = makeInput("textarea", { rows: "4", placeholder: "টেক্সট লেখো…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const enc = el("button", "primary", "এনকোড");
    const dec = el("button", "ghost", "ডিকোড");
    enc.addEventListener("click", () => {
      try { out.textContent = btoa(unescape(encodeURIComponent(input.value))); out.classList.remove("is-error"); }
      catch (e) { out.textContent = "❌ " + e.message; out.classList.add("is-error"); }
    });
    dec.addEventListener("click", () => {
      try { out.textContent = decodeURIComponent(escape(atob(input.value.trim()))); out.classList.remove("is-error"); }
      catch (e) { out.textContent = "❌ " + e.message; out.classList.add("is-error"); }
    });
    return toolCard(el("h3", "", "Base64 এনকোড / ডিকোড"), input, enc, dec, out);
  }

  function renderUrlTool() {
    const input = makeInput("textarea", { rows: "4", placeholder: "URL বা টেক্সট…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const enc = el("button", "primary", "এনকোড");
    const dec = el("button", "ghost", "ডিকোড");
    enc.addEventListener("click", () => { out.textContent = encodeURIComponent(input.value); out.classList.remove("is-error"); });
    dec.addEventListener("click", () => {
      try { out.textContent = decodeURIComponent(input.value); out.classList.remove("is-error"); }
      catch (e) { out.textContent = "❌ " + e.message; out.classList.add("is-error"); }
    });
    return toolCard(el("h3", "", "URL এনকোড / ডিকোড"), input, enc, dec, out);
  }

  function renderBaseTool() {
    const input = makeInput("input", { type: "text", placeholder: "10", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "রূপান্তর");
    btn.addEventListener("click", () => {
      const n = parseInt(input.value.trim(), 0);
      if (isNaN(n)) { out.textContent = "❌ সংখ্যা দাও"; out.classList.add("is-error"); return; }
      out.textContent = "দশমিক: " + n + "\nহেক্স: 0x" + n.toString(16).toUpperCase() + "\nবাইনারি: 0b" + n.toString(2) + "\nঅক্টাল: 0o" + n.toString(8);
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "সংখ্যার বেস রূপান্তর"), input, btn, out);
  }

  function renderUnitTool() {
    const value = makeInput("input", { type: "number", placeholder: "1", class: "tool-input" });
    const kind = makeInput("select", { class: "tool-select-inline" });
    for (const k of ["মিটার→ফুট", "কেজি→পাউন্ড", "°C→°F", "কিমি→মাইল"]) {
      const o = document.createElement("option"); o.value = k; o.textContent = k; kind.append(o);
    }
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "রূপান্তর");
    btn.addEventListener("click", () => {
      const v = parseFloat(value.value);
      if (isNaN(v)) { out.textContent = "❌ সংখ্যা দাও"; out.classList.add("is-error"); return; }
      let r;
      if (kind.value === "মিটার→ফুট") r = v * 3.28084;
      else if (kind.value === "কেজি→পাউন্ড") r = v * 2.20462;
      else if (kind.value === "°C→°F") r = v * 9 / 5 + 32;
      else r = v * 0.621371;
      out.textContent = v + " → " + r.toFixed(4);
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "ইউনিট রূপান্তর"), value, kind, btn, out);
  }

  function renderColorTool() {
    const input = makeInput("input", { type: "text", placeholder: "#00e5b0", class: "tool-input" });
    const swatch = el("div", "color-swatch", "");
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "রূপান্তর");
    btn.addEventListener("click", () => {
      const hex = input.value.trim();
      const m = hex.match(/^#?([0-9a-f]{6})$/i);
      if (!m) { out.textContent = "❌ সঠিক hex দাও (#rrggbb)"; out.classList.add("is-error"); return; }
      const n = parseInt(m[1], 16);
      const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
      const max = Math.max(r, g, b) / 255, min = Math.min(r, g, b) / 255;
      let h = 0, s = 0, l = (max + min) / 2;
      if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === r / 255) h = ((g - b) / 255) / d + (g < b ? 6 : 0);
        else if (max === g / 255) h = ((b - r) / 255) / d + 2;
        else h = ((r - g) / 255) / d + 4;
        h *= 60;
      }
      swatch.style.background = "#" + m[1];
      out.textContent = "HEX: #" + m[1].toUpperCase() + "\nRGB: rgb(" + r + ", " + g + ", " + b + ")\nHSL: hsl(" + Math.round(h) + ", " + Math.round(s * 100) + "%, " + Math.round(l * 100) + "%)";
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "কালার রূপান্তর"), input, btn, swatch, out);
  }

  function renderPasswordTool() {
    const len = makeInput("input", { type: "number", value: "16", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "জেনারেট");
    btn.addEventListener("click", () => {
      const n = Math.max(4, Math.min(64, parseInt(len.value, 10) || 16));
      const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_=+";
      // Rejection sampling: `random % chars.length` would favour the first
      // 256 % 76 characters. Values above the largest multiple are discarded.
      const limit = 256 - (256 % chars.length);
      const buf = new Uint8Array(64);
      let p = "";
      while (p.length < n) {
        crypto.getRandomValues(buf);
        for (const b of buf) {
          if (b >= limit) continue;
          p += chars[b % chars.length];
          if (p.length === n) break;
        }
      }
      out.textContent = p;
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "পাসওয়ার্ড জেনারেটর"), len, btn, out);
  }

  function renderUuidTool() {
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "জেনারেট");
    btn.addEventListener("click", () => {
      if (crypto.randomUUID) out.textContent = crypto.randomUUID();
      else {
        const b = new Uint8Array(16); crypto.getRandomValues(b);
        b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
        const h = [...b].map(x => x.toString(16).padStart(2, "0"));
        out.textContent = h.slice(0,4).join("") + "-" + h.slice(4,6).join("") + "-" + h.slice(6,8).join("") + "-" + h.slice(8,10).join("") + "-" + h.slice(10,16).join("");
      }
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "UUID জেনারেটর"), btn, out);
  }

  function renderCounterTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "টেক্সট লেখো…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "গণনা");
    btn.addEventListener("click", () => {
      const t = input.value;
      const words = t.trim() ? t.trim().split(/\s+/).length : 0;
      const chars = t.length;
      const lines = t ? t.split("\n").length : 0;
      const sentences = t.trim() ? (t.match(/[.!?।]+/g) || []).length : 0;
      out.textContent = "শব্দ: " + words + "\nঅক্ষর: " + chars + "\nলাইন: " + lines + "\nবাক্য: " + sentences;
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "শব্দ / অক্ষর কাউন্টার"), input, btn, out);
  }

  function renderRegexTool() {
    const pattern = makeInput("input", { type: "text", placeholder: "[a-z]+", class: "tool-input" });
    const flags = makeInput("input", { type: "text", placeholder: "gi", class: "tool-input" });
    const text = makeInput("textarea", { rows: "4", placeholder: "টেক্সট…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "টেস্ট");
    btn.addEventListener("click", () => {
      try {
        const re = new RegExp(pattern.value, flags.value);
        const matches = [...text.value.matchAll(re)];
        out.textContent = matches.length + "টি মিল\n" + matches.map(m => m[0]).join("\n");
        out.classList.remove("is-error");
      } catch (e) {
        out.textContent = "❌ " + e.message;
        out.classList.add("is-error");
      }
    });
    return toolCard(el("h3", "", "Regex টেস্টার"), pattern, flags, text, btn, out);
  }

  function renderTimestampTool() {
    const input = makeInput("input", { type: "text", placeholder: "1700000000 বা 2026-11-20", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "রূপান্তর");
    btn.addEventListener("click", () => {
      const v = input.value.trim();
      if (/^\d+$/.test(v)) {
        const d = new Date(parseInt(v, 10) * (v.length > 10 ? 1 : 1000));
        out.textContent = d.toString() + "\nISO: " + d.toISOString();
      } else {
        const t = Date.parse(v);
        if (isNaN(t)) { out.textContent = "❌ বুঝতে পারিনি"; out.classList.add("is-error"); return; }
        out.textContent = "Unix (s): " + Math.floor(t / 1000) + "\nUnix (ms): " + t;
      }
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "টাইমস্ট্যাম্প ↔ তারিখ"), input, btn, out);
  }

  /* ------------------------------------------------------------ text tools */

  function renderWordcountTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "টেক্সট লেখো…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "গণনা");
    btn.addEventListener("click", () => {
      const t = input.value;
      const words = t.trim() ? t.trim().split(/\s+/).length : 0;
      const chars = t.length;
      const charsNoSpace = t.replace(/\s/g, "").length;
      const lines = t ? t.split("\n").length : 0;
      const sentences = t.trim() ? (t.match(/[.!?।]+/g) || []).length : 0;
      const paragraphs = t.trim() ? t.trim().split(/\n\s*\n/).length : 0;
      out.textContent = "শব্দ: " + words + "\nঅক্ষর (স্পেসসহ): " + chars + "\nঅক্ষর (স্পেসবিহীন): " + charsNoSpace + "\nলাইন: " + lines + "\nবাক্য: " + sentences + "\nঅনুচ্ছেদ: " + paragraphs;
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Word / Character Counter"), input, btn, out);
  }

  function renderCaseconvTool() {
    const input = makeInput("textarea", { rows: "4", placeholder: "টেক্সট…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const buttons = [
      ["UPPERCASE", (s) => s.toUpperCase()],
      ["lowercase", (s) => s.toLowerCase()],
      ["Title Case", (s) => s.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())],
      ["Sentence case", (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()],
      ["aLtErNaTiNg", (s) => s.split("").map((c, i) => i % 2 ? c.toLowerCase() : c.toUpperCase()).join("")],
      ["inverse", (s) => s.split("").map((c) => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join("")],
    ];
    const wrap = el("div", "tool-actions");
    for (const [label, fn] of buttons) {
      const b = el("button", "ghost", label);
      b.addEventListener("click", () => { out.textContent = fn(input.value); out.classList.remove("is-error"); });
      wrap.append(b);
    }
    return toolCard(el("h3", "", "Case Converter"), input, wrap, out);
  }

  function renderDedupTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "প্রতি লাইনে একটি আইটেম…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "ডুপ্লিকেট মুছো");
    btn.addEventListener("click", () => {
      const lines = input.value.split("\n");
      const seen = new Set();
      const unique = [];
      for (const l of lines) { if (!seen.has(l)) { seen.add(l); unique.push(l); } }
      out.textContent = unique.join("\n") + "\n\nমুছে ফেলা হয়েছে: " + (lines.length - unique.length) + " লাইন";
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Remove Duplicate Lines"), input, btn, out);
  }

  function renderSortlinesTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "লাইনগুলো…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btns = [
      ["A→Z", (a, b) => a.localeCompare(b)],
      ["Z→A", (a, b) => b.localeCompare(a)],
      ["দৈর্ঘ্য↑", (a, b) => a.length - b.length],
      ["সংখ্যা↑", (a, b) => (parseFloat(a) || 0) - (parseFloat(b) || 0)],
    ];
    const wrap = el("div", "tool-actions");
    for (const [label, cmp] of btns) {
      const b = el("button", "ghost", label);
      b.addEventListener("click", () => {
        const lines = input.value.split("\n");
        lines.sort(cmp);
        out.textContent = lines.join("\n");
        out.classList.remove("is-error");
      });
      wrap.append(b);
    }
    return toolCard(el("h3", "", "Text Sorter"), input, wrap, out);
  }

  function renderLinebreakTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "টেক্সট…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "লাইন ব্রেক মুছো");
    btn.addEventListener("click", () => {
      out.textContent = input.value.replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim();
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Line Break Remover"), input, btn, out);
  }

  function renderReverseTool() {
    const input = makeInput("textarea", { rows: "4", placeholder: "টেক্সট…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const wrap = el("div", "tool-actions");
    const b1 = el("button", "ghost", "অক্ষর উল্টাও");
    b1.addEventListener("click", () => { out.textContent = input.value.split("").reverse().join(""); out.classList.remove("is-error"); });
    const b2 = el("button", "ghost", "শব্দ উল্টাও");
    b2.addEventListener("click", () => { out.textContent = input.value.split(/\s+/).reverse().join(" "); out.classList.remove("is-error"); });
    wrap.append(b1, b2);
    return toolCard(el("h3", "", "Text Reverser"), input, wrap, out);
  }

  function renderSlugTool() {
    const input = makeInput("input", { type: "text", placeholder: "My Blog Post Title", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "স্লাগ বানাও");
    btn.addEventListener("click", () => {
      const slug = input.value.toLowerCase().trim()
        .replace(/[^\w\s-]/g, "")
        .replace(/[\s_-]+/g, "-")
        .replace(/^-+|-+$/g, "");
      out.textContent = slug;
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Slug Generator"), input, btn, out);
  }

  function renderLoremTool() {
    const input = makeInput("input", { type: "number", value: "3", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "জেনারেট");
    const words = "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua".split(" ");
    btn.addEventListener("click", () => {
      const n = Math.max(1, Math.min(20, parseInt(input.value, 10) || 3));
      const paras = [];
      for (let p = 0; p < n; p++) {
        const len = 40 + Math.floor(Math.random() * 40);
        const sent = [];
        for (let i = 0; i < len; i++) sent.push(words[Math.floor(Math.random() * words.length)]);
        paras.push(sent.join(" ").charAt(0).toUpperCase() + sent.join(" ").slice(1) + ".");
      }
      out.textContent = paras.join("\n\n");
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Lorem Ipsum Generator"), input, btn, out);
  }

  function renderHtmlstripTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "<p>Hello <b>world</b></p>", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "ট্যাগ মুছো");
    btn.addEventListener("click", () => {
      out.textContent = input.value.replace(/<[^>]*>/g, "");
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "HTML Tag Remover"), input, btn, out);
  }

  function renderExtraspaceTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "টেক্সট…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "স্পেস মুছো");
    btn.addEventListener("click", () => {
      out.textContent = input.value.replace(/\s+/g, " ").trim();
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Remove Extra Spaces"), input, btn, out);
  }

  function renderDiffTool() {
    const a = makeInput("textarea", { rows: "5", placeholder: "টেক্সট A…", class: "tool-textarea" });
    const b = makeInput("textarea", { rows: "5", placeholder: "টেক্সট B…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "তুলনা করো");
    btn.addEventListener("click", () => {
      const la = a.value.split("\n");
      const lb = b.value.split("\n");
      const max = Math.max(la.length, lb.length);
      const lines = [];
      for (let i = 0; i < max; i++) {
        const x = la[i] === undefined ? "" : la[i];
        const y = lb[i] === undefined ? "" : lb[i];
        if (x === y) lines.push("  " + x);
        else { if (x) lines.push("- " + x); if (y) lines.push("+ " + y); }
      }
      out.textContent = lines.join("\n");
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Text Diff Checker"), a, b, btn, out);
  }

  const MORSE = { a: ".-", b: "-...", c: "-.-.", d: "-..", e: ".", f: "..-.", g: "--.", h: "....", i: "..", j: ".---", k: "-.-", l: ".-..", m: "--", n: "-.", o: "---", p: ".--.", q: "--.-", r: ".-.", s: "...", t: "-", u: "..-", v: "...-", w: ".--", x: "-..-", y: "-.--", z: "--..", "0": "-----", "1": ".----", "2": "..---", "3": "...--", "4": "....-", "5": ".....", "6": "-....", "7": "--...", "8": "---..", "9": "----.", " ": "/" };
  const MORSE_REV = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));
  function renderMorseTool() {
    const input = makeInput("textarea", { rows: "4", placeholder: "টেক্সট…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const wrap = el("div", "tool-actions");
    const b1 = el("button", "ghost", "→ Morse");
    b1.addEventListener("click", () => {
      out.textContent = input.value.toLowerCase().split("").map((c) => MORSE[c] || c).join(" ");
      out.classList.remove("is-error");
    });
    const b2 = el("button", "ghost", "→ Text");
    b2.addEventListener("click", () => {
      out.textContent = input.value.trim().split(" ").map((w) => (w === "/" ? " " : MORSE_REV[w] || "")).join("");
      out.classList.remove("is-error");
    });
    wrap.append(b1, b2);
    return toolCard(el("h3", "", "Morse Code Translator"), input, wrap, out);
  }

  function renderTtsTool() {
    const input = makeInput("textarea", { rows: "4", placeholder: "টেক্সট…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "বলো");
    btn.addEventListener("click", () => {
      if (!("speechSynthesis" in window)) { out.textContent = "❌ এই ব্রাউজারে সাপোর্ট নেই"; out.classList.add("is-error"); return; }
      const u = new SpeechSynthesisUtterance(input.value);
      u.lang = "bn-BD";
      window.speechSynthesis.speak(u);
      out.textContent = "🔊 বলা হচ্ছে…";
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Text to Speech"), input, btn, out);
  }

  function renderSttTool() {
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "শুনতে শুরু করো");
    let rec = null;
    btn.addEventListener("click", () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { out.textContent = "❌ এই ব্রাউজারে সাপোর্ট নেই"; out.classList.add("is-error"); return; }
      if (rec) { rec.stop(); rec = null; btn.textContent = "শুনতে শুরু করো"; return; }
      rec = new SR();
      rec.lang = "bn-BD";
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (e) => {
        let text = "";
        for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
        out.textContent = text;
      };
      rec.onend = () => { rec = null; btn.textContent = "শুনতে শুরু করো"; };
      rec.start();
      btn.textContent = "থামাও";
      out.textContent = "🎤 শুনছি…";
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Speech to Text"), btn, out);
  }

  /* ------------------------------------------------------------ image tools */

  function renderImg2b64Tool() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    const out = el("pre", "tool-output", "");
    const img = el("img", "", "");
    img.style.maxWidth = "100%";
    input.addEventListener("change", () => {
      const file = input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        out.textContent = reader.result;
        img.src = reader.result;
        out.classList.remove("is-error");
      };
      reader.readAsDataURL(file);
    });
    return toolCard(el("h3", "", "Image to Base64"), input, img, out);
  }

  function renderB642imgTool() {
    const input = makeInput("textarea", { rows: "4", placeholder: "data:image/png;base64,…", class: "tool-textarea" });
    const out = el("div", "tool-output", "");
    const img = el("img", "", "");
    img.style.maxWidth = "100%";
    const btn = el("button", "primary", "দেখাও");
    btn.addEventListener("click", () => {
      img.src = input.value.trim();
      img.onerror = () => { out.textContent = "❌ সঠিক Base64 নয়"; out.classList.add("is-error"); };
      out.textContent = "";
      out.append(img);
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Base64 to Image"), input, btn, out);
  }

  function renderColorpickerTool() {
    const input = makeInput("input", { type: "color", value: "#00e5b0", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const swatch = el("div", "color-swatch", "");
    const update = () => {
      swatch.style.background = input.value;
      const hex = input.value;
      const n = parseInt(hex.slice(1), 16);
      const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
      out.textContent = "HEX: " + hex.toUpperCase() + "\nRGB: rgb(" + r + ", " + g + ", " + b + ")";
      out.classList.remove("is-error");
    };
    input.addEventListener("input", update);
    update();
    return toolCard(el("h3", "", "Color Picker"), input, swatch, out);
  }

  function renderQrcodeTool() {
    const input = makeInput("input", { type: "text", placeholder: "https://example.com", class: "tool-input" });
    const canvas = document.createElement("canvas");
    canvas.className = "qr-canvas";
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "QR বানাও");
    const dl = el("button", "ghost", "PNG নামাও");
    dl.hidden = true;
    let ready = false;

    btn.addEventListener("click", () => {
      const value = input.value.trim();
      if (!value) { out.textContent = "❌ আগে কিছু লেখো"; out.classList.add("is-error"); return; }
      if (!window.DN_QR) { out.textContent = "❌ QR এনকোডার লোড হয়নি — পেজ রিফ্রেশ করো"; out.classList.add("is-error"); return; }
      try {
        const info = window.DN_QR.toCanvas(canvas, value, { scale: 8 });
        out.textContent = "✅ QR তৈরি (ভার্সন " + info.version + ", " + info.size + "×" + info.size + " মডিউল)";
        out.classList.remove("is-error");
        ready = true;
        dl.hidden = false;
      } catch (e) {
        out.textContent = "❌ " + e.message;
        out.classList.add("is-error");
        ready = false;
        dl.hidden = true;
      }
    });

    dl.addEventListener("click", () => {
      if (!ready) return;
      const link = document.createElement("a");
      link.download = "digital-note-qr.png";
      link.href = canvas.toDataURL("image/png");
      link.click();
    });

    return toolCard(el("h3", "", "QR Code Generator"), input, btn, canvas, dl, out);
  }

  /* ------------------------------------------------------------ calculators */

  function calcResult(out, text) { out.textContent = text; out.classList.remove("is-error"); }

  function renderPercentTool() {
    const a = makeInput("input", { type: "number", placeholder: "মান", class: "tool-input" });
    const b = makeInput("input", { type: "number", placeholder: "মোট", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "হিসাব করো");
    btn.addEventListener("click", () => {
      const x = parseFloat(a.value), y = parseFloat(b.value);
      if (isNaN(x) || isNaN(y) || y === 0) { out.textContent = "❌ সংখ্যা দাও"; out.classList.add("is-error"); return; }
      const pct = (x / y) * 100;
      calcResult(out, x + " হলো " + y + " এর " + pct.toFixed(2) + "%");
    });
    return toolCard(el("h3", "", "Percentage Calculator"), a, b, btn, out);
  }

  /* Age calculator — exact calendar arithmetic.
   *
   * The old version added the days of the month before *today* whenever the
   * day-of-month went negative, which is wrong at month ends (31 Jan → 1 Mar
   * came out as 0 months 2 days instead of 1 month 1 day) and ignored leap
   * years. This walks real month anniversaries instead, using local noon to
   * keep DST from shifting a day. */
  const BN_MONTHS = [
    "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
    "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর",
  ];
  const BN_WEEKDAYS = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];

  function parseIsoDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day, 12, 0, 0, 0);
    // Reject 2024-02-31, which `new Date` would silently roll into March.
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
      return null;
    }
    return date;
  }

  const isoDate = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

  const longDate = (date) =>
    `${date.getDate()} ${BN_MONTHS[date.getMonth()]} ${date.getFullYear()}`;

  function addMonthsClamped(date, count) {
    const first = new Date(date.getFullYear(), date.getMonth() + count, 1, 12, 0, 0, 0);
    const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    return new Date(first.getFullYear(), first.getMonth(), Math.min(date.getDate(), lastDay), 12, 0, 0, 0);
  }

  function daysBetween(from, to) {
    const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
    const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
    return Math.round((b - a) / 86400000);
  }

  function renderAgeTool() {
    const birth = makeInput("input", { type: "date", class: "tool-input" });
    const asof = makeInput("input", { type: "date", class: "tool-input" });
    asof.value = isoDate(new Date());
    const birthWrap = el("label", "tool-field");
    birthWrap.append(el("span", "tool-label", "জন্ম তারিখ"), birth);
    const asofWrap = el("label", "tool-field");
    asofWrap.append(el("span", "tool-label", "কোন তারিখ পর্যন্ত (আজ ডিফল্ট)"), asof);
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "বয়স বের করো");

    btn.addEventListener("click", () => {
      const from = parseIsoDate(birth.value);
      const to = parseIsoDate(asof.value) || new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate(), 12);
      if (!from) {
        out.textContent = "❌ সঠিক জন্ম তারিখ দাও";
        out.classList.add("is-error");
        return;
      }
      if (from.getTime() > to.getTime()) {
        out.textContent = "❌ জন্ম তারিখ ভবিষ্যতের হতে পারে না";
        out.classList.add("is-error");
        return;
      }

      // Whole months between the two dates, counting a month only once the
      // corresponding anniversary (clamped to the month's last day) has passed.
      let totalMonths =
        (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
      let anchor = addMonthsClamped(from, totalMonths);
      if (anchor.getTime() > to.getTime()) {
        totalMonths -= 1;
        anchor = addMonthsClamped(from, totalMonths);
      }
      const years = Math.floor(totalMonths / 12);
      const months = totalMonths % 12;
      const days = daysBetween(anchor, to);

      const totalDays = daysBetween(from, to);
      const weeks = Math.floor(totalDays / 7);
      const weekDays = totalDays % 7;

      // Next birthday: the next time the month/day comes around.
      let next = new Date(to.getFullYear(), from.getMonth(), from.getDate(), 12, 0, 0, 0);
      const sameMonthDay = to.getMonth() === from.getMonth() && to.getDate() === from.getDate();
      if (!sameMonthDay && next.getTime() <= to.getTime()) {
        next = new Date(to.getFullYear() + 1, from.getMonth(), from.getDate(), 12, 0, 0, 0);
      }
      const untilBirthday = sameMonthDay ? 0 : daysBetween(to, next);
      const turning = sameMonthDay ? years : next.getFullYear() - from.getFullYear();

      const birthdays =
        sameMonthDay
          ? "🎂 আজই জন্মদিন! আজ " + years + " বছর পূর্ণ হলো"
          : `${untilBirthday} দিন পরে — ${longDate(next)} (${turning} বছর পূর্ণ হবে)`;

      calcResult(
        out,
        `বয়স: ${years} বছর ${months} মাস ${days} দিন\n` +
          `মোট: ${totalDays.toLocaleString("en-US")} দিন · ${weeks.toLocaleString("en-US")} সপ্তাহ ${weekDays} দিন · ${totalMonths.toLocaleString("en-US")} মাস\n` +
          `জন্মদিন: ${BN_WEEKDAYS[from.getDay()]}\n` +
          `পরের জন্মদিন: ${birthdays}\n` +
          `হিসাবের তারিখ: ${longDate(to)}`
      );
    });

    return toolCard(
      el("h3", "", "Age Calculator · সঠিক বয়স"),
      birthWrap,
      asofWrap,
      btn,
      out
    );
  }

  function renderBmiTool() {
    const w = makeInput("input", { type: "number", placeholder: "ওজন (kg)", class: "tool-input" });
    const h = makeInput("input", { type: "number", placeholder: "উচ্চতা (cm)", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "BMI বের করো");
    btn.addEventListener("click", () => {
      const weight = parseFloat(w.value), height = parseFloat(h.value) / 100;
      if (isNaN(weight) || isNaN(height) || height === 0) { out.textContent = "❌ সংখ্যা দাও"; out.classList.add("is-error"); return; }
      const bmi = weight / (height * height);
      let cat = bmi < 18.5 ? "কম ওজন" : bmi < 25 ? "স্বাভাবিক" : bmi < 30 ? "অতিরিক্ত ওজন" : "স্থূলতা";
      calcResult(out, "BMI = " + bmi.toFixed(2) + " (" + cat + ")");
    });
    return toolCard(el("h3", "", "BMI Calculator"), w, h, btn, out);
  }

  function renderEmiTool() {
    const p = makeInput("input", { type: "number", placeholder: "ঋণ (P)", class: "tool-input" });
    const r = makeInput("input", { type: "number", placeholder: "বার্ষিক সুদ (%)", class: "tool-input" });
    const n = makeInput("input", { type: "number", placeholder: "মাস (n)", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "EMI বের করো");
    btn.addEventListener("click", () => {
      const P = parseFloat(p.value), R = parseFloat(r.value) / 12 / 100, N = parseFloat(n.value);
      if (isNaN(P) || isNaN(R) || isNaN(N) || N === 0) { out.textContent = "❌ সংখ্যা দাও"; out.classList.add("is-error"); return; }
      const emi = R === 0 ? P / N : P * R * Math.pow(1 + R, N) / (Math.pow(1 + R, N) - 1);
      calcResult(out, "EMI = " + emi.toFixed(2) + "\nমোট পরিশোধ = " + (emi * N).toFixed(2) + "\nমোট সুদ = " + (emi * N - P).toFixed(2));
    });
    return toolCard(el("h3", "", "EMI Calculator"), p, r, n, btn, out);
  }

  function renderDiscountTool() {
    const price = makeInput("input", { type: "number", placeholder: "মূল্য", class: "tool-input" });
    const disc = makeInput("input", { type: "number", placeholder: "ছাড় (%)", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "হিসাব করো");
    btn.addEventListener("click", () => {
      const P = parseFloat(price.value), D = parseFloat(disc.value);
      if (isNaN(P) || isNaN(D)) { out.textContent = "❌ সংখ্যা দাও"; out.classList.add("is-error"); return; }
      const saved = P * D / 100;
      calcResult(out, "ছাড়: " + saved.toFixed(2) + "\nচূড়ান্ত মূল্য: " + (P - saved).toFixed(2));
    });
    return toolCard(el("h3", "", "Discount Calculator"), price, disc, btn, out);
  }

  function renderTempconvTool() {
    const input = makeInput("input", { type: "number", placeholder: "মান", class: "tool-input" });
    const kind = makeInput("select", { class: "tool-select-inline" });
    for (const k of ["°C→°F", "°F→°C", "°C→K", "K→°C"]) {
      const o = document.createElement("option"); o.value = k; o.textContent = k; kind.append(o);
    }
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "রূপান্তর");
    btn.addEventListener("click", () => {
      const v = parseFloat(input.value);
      if (isNaN(v)) { out.textContent = "❌ সংখ্যা দাও"; out.classList.add("is-error"); return; }
      let r;
      if (kind.value === "°C→°F") r = v * 9 / 5 + 32;
      else if (kind.value === "°F→°C") r = (v - 32) * 5 / 9;
      else if (kind.value === "°C→K") r = v + 273.15;
      else r = v - 273.15;
      calcResult(out, v + " → " + r.toFixed(4));
    });
    return toolCard(el("h3", "", "Temperature Converter"), input, kind, btn, out);
  }

  function renderTimedurTool() {
    const a = makeInput("input", { type: "date", class: "tool-input" });
    const b = makeInput("input", { type: "date", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "হিসাব করো");
    btn.addEventListener("click", () => {
      const d1 = new Date(a.value), d2 = new Date(b.value);
      if (isNaN(d1.getTime()) || isNaN(d2.getTime())) { out.textContent = "❌ তারিখ দাও"; out.classList.add("is-error"); return; }
      const ms = Math.abs(d2 - d1);
      const days = Math.floor(ms / 86400000);
      const weeks = Math.floor(days / 7);
      calcResult(out, days + " দিন (" + weeks + " সপ্তাহ " + (days % 7) + " দিন)");
    });
    return toolCard(el("h3", "", "Time Duration"), a, b, btn, out);
  }

  function renderTipTool() {
    const bill = makeInput("input", { type: "number", placeholder: "বিল", class: "tool-input" });
    const tip = makeInput("input", { type: "number", placeholder: "টিপ (%)", class: "tool-input" });
    const people = makeInput("input", { type: "number", placeholder: "মানুষ", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "হিসাব করো");
    btn.addEventListener("click", () => {
      const B = parseFloat(bill.value), T = parseFloat(tip.value), P = parseInt(people.value, 10) || 1;
      if (isNaN(B) || isNaN(T)) { out.textContent = "❌ সংখ্যা দাও"; out.classList.add("is-error"); return; }
      const tipAmt = B * T / 100;
      const total = B + tipAmt;
      calcResult(out, "টিপ: " + tipAmt.toFixed(2) + "\nমোট: " + total.toFixed(2) + "\nপ্রতি জন: " + (total / P).toFixed(2));
    });
    return toolCard(el("h3", "", "Tip Calculator"), bill, tip, people, btn, out);
  }

  function renderCompoundTool() {
    const p = makeInput("input", { type: "number", placeholder: "মূলধন (P)", class: "tool-input" });
    const r = makeInput("input", { type: "number", placeholder: "হার (%)", class: "tool-input" });
    const n = makeInput("input", { type: "number", placeholder: "বছরে কতবার (n)", class: "tool-input" });
    const t = makeInput("input", { type: "number", placeholder: "বছর (t)", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "হিসাব করো");
    btn.addEventListener("click", () => {
      const P = parseFloat(p.value), R = parseFloat(r.value) / 100, N = parseFloat(n.value) || 1, T = parseFloat(t.value);
      if (isNaN(P) || isNaN(R) || isNaN(T)) { out.textContent = "❌ সংখ্যা দাও"; out.classList.add("is-error"); return; }
      const A = P * Math.pow(1 + R / N, N * T);
      calcResult(out, "চূড়ান্ত পরিমাণ: " + A.toFixed(2) + "\nমুনাফা: " + (A - P).toFixed(2));
    });
    return toolCard(el("h3", "", "Compound Interest"), p, r, n, t, btn, out);
  }

  function renderCalorieTool() {
    const w = makeInput("input", { type: "number", placeholder: "ওজন (kg)", class: "tool-input" });
    const h = makeInput("input", { type: "number", placeholder: "উচ্চতা (cm)", class: "tool-input" });
    const age = makeInput("input", { type: "number", placeholder: "বয়স", class: "tool-input" });
    const gender = makeInput("select", { class: "tool-select-inline" });
    for (const g of ["পুরুষ", "মহিলা"]) { const o = document.createElement("option"); o.value = g; o.textContent = g; gender.append(o); }
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "হিসাব করো");
    btn.addEventListener("click", () => {
      const W = parseFloat(w.value), H = parseFloat(h.value), A = parseFloat(age.value);
      if (isNaN(W) || isNaN(H) || isNaN(A)) { out.textContent = "❌ সংখ্যা দাও"; out.classList.add("is-error"); return; }
      let bmr = gender.value === "পুরুষ" ? 10 * W + 6.25 * H - 5 * A + 5 : 10 * W + 6.25 * H - 5 * A - 161;
      calcResult(out, "BMR = " + Math.round(bmr) + " kcal/দিন\nরক্ষণাবেক্ষণ = " + Math.round(bmr * 1.55) + " kcal/দিন");
    });
    return toolCard(el("h3", "", "Calorie Calculator"), w, h, age, gender, btn, out);
  }

  function renderUnit2Tool() {
    const value = makeInput("input", { type: "number", placeholder: "1", class: "tool-input" });
    const kind = makeInput("select", { class: "tool-select-inline" });
    const convs = {
      "মিটার→ফুট": (v) => v * 3.28084,
      "ফুট→মিটার": (v) => v / 3.28084,
      "কেজি→পাউন্ড": (v) => v * 2.20462,
      "পাউন্ড→কেজি": (v) => v / 2.20462,
      "কিমি→মাইল": (v) => v * 0.621371,
      "মাইল→কিমি": (v) => v / 0.621371,
      "লিটার→গ্যালন": (v) => v * 0.264172,
      "গ্যালন→লিটার": (v) => v / 0.264172,
    };
    for (const k of Object.keys(convs)) { const o = document.createElement("option"); o.value = k; o.textContent = k; kind.append(o); }
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "রূপান্তর");
    btn.addEventListener("click", () => {
      const v = parseFloat(value.value);
      if (isNaN(v)) { out.textContent = "❌ সংখ্যা দাও"; out.classList.add("is-error"); return; }
      calcResult(out, v + " → " + convs[kind.value](v).toFixed(4));
    });
    return toolCard(el("h3", "", "Unit Converter"), value, kind, btn, out);
  }

  /* ------------------------------------------------------------ developer extras */

  function renderJwtTool() {
    const input = makeInput("textarea", { rows: "3", placeholder: "eyJhbGciOi…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "ডিকোড");
    btn.addEventListener("click", () => {
      try {
        const parts = input.value.trim().split(".");
        if (parts.length < 2) throw new Error("JWT নয়");
        const decode = (s) => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/")))));
        const header = decode(parts[0]);
        const payload = decode(parts[1]);
        let exp = "";
        if (payload.exp) {
          const d = new Date(payload.exp * 1000);
          exp = "\nExpires: " + d.toString() + (d < new Date() ? " (মেয়াদ শেষ)" : " (বৈধ)");
        }
        out.textContent = "HEADER:\n" + JSON.stringify(header, null, 2) + "\n\nPAYLOAD:\n" + JSON.stringify(payload, null, 2) + exp;
        out.classList.remove("is-error");
      } catch (e) { out.textContent = "❌ " + e.message; out.classList.add("is-error"); }
    });
    return toolCard(el("h3", "", "JWT Decoder"), input, btn, out);
  }

  function renderMd2htmlTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "# Title\n\n**bold** text", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "HTML বানাও");
    btn.addEventListener("click", () => {
      let html = input.value
        .replace(/^### (.*)$/gm, "<h3>$1</h3>")
        .replace(/^## (.*)$/gm, "<h2>$1</h2>")
        .replace(/^# (.*)$/gm, "<h1>$1</h1>")
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>")
        .replace(/`(.+?)`/g, "<code>$1</code>")
        .replace(/\n\n/g, "</p><p>")
        .replace(/\n/g, "<br>");
      out.textContent = "<p>" + html + "</p>";
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Markdown to HTML"), input, btn, out);
  }

  function renderSqlfmtTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "select * from users where id=1", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "ফরম্যাট");
    btn.addEventListener("click", () => {
      const keywords = ["SELECT", "FROM", "WHERE", "AND", "OR", "JOIN", "LEFT", "RIGHT", "INNER", "OUTER", "ON", "GROUP BY", "ORDER BY", "HAVING", "LIMIT", "INSERT", "INTO", "VALUES", "UPDATE", "SET", "DELETE", "CREATE", "TABLE", "INDEX", "DROP", "ALTER"];
      let sql = input.value.replace(/\s+/g, " ").trim();
      for (const kw of keywords) {
        const re = new RegExp("\\b" + kw + "\\b", "gi");
        sql = sql.replace(re, "\n" + kw);
      }
      out.textContent = sql.trim();
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "SQL Formatter"), input, btn, out);
  }

  function renderHtmlfmtTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "<div><p>hi</p></div>", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "ফরম্যাট");
    btn.addEventListener("click", () => {
      let indent = 0;
      const lines = input.value.replace(/></g, ">\n<").split("\n");
      const outLines = [];
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        if (trimmed.startsWith("</")) indent = Math.max(0, indent - 1);
        outLines.push("  ".repeat(indent) + trimmed);
        if (trimmed.startsWith("<") && !trimmed.startsWith("</") && !trimmed.endsWith("/>") && !trimmed.includes("</")) indent++;
      }
      out.textContent = outLines.join("\n");
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "HTML Formatter"), input, btn, out);
  }

  function renderCssminTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "/* comment */\n.foo { color: red; }", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "মিনিফাই");
    btn.addEventListener("click", () => {
      const min = input.value.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/\s*([{}:;,])\s*/g, "$1").trim();
      out.textContent = min;
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "CSS Minifier"), input, btn, out);
  }

  function renderJsminTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "function x() { return 1; }", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "মিনিফাই");
    btn.addEventListener("click", () => {
      const min = input.value.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/\s*([{}();,=+\-*/])\s*/g, "$1").trim();
      out.textContent = min;
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "JS Minifier"), input, btn, out);
  }

  /* ------------------------------------------------------------ data tools */

  function renderCsv2jsonTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "name,age\nAlice,30", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "JSON বানাও");
    btn.addEventListener("click", () => {
      try {
        const lines = input.value.trim().split("\n");
        const headers = lines[0].split(",").map((h) => h.trim());
        const rows = lines.slice(1).map((line) => {
          const vals = line.split(",");
          const obj = {};
          headers.forEach((h, i) => { obj[h] = (vals[i] || "").trim(); });
          return obj;
        });
        out.textContent = JSON.stringify(rows, null, 2);
        out.classList.remove("is-error");
      } catch (e) { out.textContent = "❌ " + e.message; out.classList.add("is-error"); }
    });
    return toolCard(el("h3", "", "CSV to JSON"), input, btn, out);
  }

  function renderJson2csvTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: '[{"name":"Alice","age":30}]', class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "CSV বানাও");
    btn.addEventListener("click", () => {
      try {
        const data = JSON.parse(input.value);
        if (!Array.isArray(data) || !data.length) throw new Error("Array দাও");
        const headers = Object.keys(data[0]);
        const csv = [headers.join(",")].concat(data.map((row) => headers.map((h) => JSON.stringify(row[h] ?? "")).join(","))).join("\n");
        out.textContent = csv;
        out.classList.remove("is-error");
      } catch (e) { out.textContent = "❌ " + e.message; out.classList.add("is-error"); }
    });
    return toolCard(el("h3", "", "JSON to CSV"), input, btn, out);
  }

  function renderWordfreqTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "টেক্সট…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "বিশ্লেষণ");
    btn.addEventListener("click", () => {
      const words = input.value.toLowerCase().match(/\b[\w\u0980-\u09ff]+\b/g) || [];
      const freq = {};
      for (const w of words) freq[w] = (freq[w] || 0) + 1;
      const sorted = Object.entries(freq).sort((a, b) => b[1] - a[1]);
      out.textContent = sorted.map(([w, c]) => w + ": " + c).join("\n");
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Word Frequency"), input, btn, out);
  }

  function renderShuffleTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "আইটেম (প্রতি লাইনে একটি)…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "শাফল করো");
    btn.addEventListener("click", () => {
      const items = input.value.split("\n").filter((l) => l.trim());
      for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
      out.textContent = items.join("\n");
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "List Randomizer"), input, btn, out);
  }

  function renderRandnumTool() {
    const min = makeInput("input", { type: "number", placeholder: "সর্বনিম্ন", class: "tool-input" });
    const max = makeInput("input", { type: "number", placeholder: "সর্বোচ্চ", class: "tool-input" });
    const count = makeInput("input", { type: "number", value: "5", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "জেনারেট");
    btn.addEventListener("click", () => {
      const lo0 = parseInt(min.value, 10), hi0 = parseInt(max.value, 10), n = Math.max(1, Math.min(100, parseInt(count.value, 10) || 5));
      if (isNaN(lo0) || isNaN(hi0)) { out.textContent = "❌ সংখ্যা দাও"; out.classList.add("is-error"); return; }
      const lo = Math.min(lo0, hi0), hi = Math.max(lo0, hi0);
      const nums = [];
      for (let i = 0; i < n; i++) nums.push(Math.floor(Math.random() * (hi - lo + 1)) + lo);
      out.textContent = nums.join(", ");
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Random Number Generator"), min, max, count, btn, out);
  }

  function renderTablegenTool() {
    const rows = makeInput("input", { type: "number", value: "3", class: "tool-input" });
    const cols = makeInput("input", { type: "number", value: "3", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "টেবিল বানাও");
    btn.addEventListener("click", () => {
      const r = Math.max(1, Math.min(20, parseInt(rows.value, 10) || 3));
      const c = Math.max(1, Math.min(20, parseInt(cols.value, 10) || 3));
      let md = "| " + Array.from({ length: c }, (_, i) => "Col" + (i + 1)).join(" | ") + " |\n";
      md += "| " + Array(c).fill("---").join(" | ") + " |\n";
      for (let i = 0; i < r; i++) md += "| " + Array(c).fill(" ").join(" | ") + " |\n";
      out.textContent = md;
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Table Generator"), rows, cols, btn, out);
  }

  function renderYaml2jsonTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "key: value\nlist:\n  - a", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "JSON বানাও");
    btn.addEventListener("click", () => {
      // Minimal YAML -> JSON (flat keys only). For complex YAML use a library.
      try {
        const obj = {};
        for (const line of input.value.split("\n")) {
          const m = line.match(/^([^:#]+):\s*(.*)$/);
          if (m) obj[m[1].trim()] = m[2].trim();
        }
        out.textContent = JSON.stringify(obj, null, 2);
        out.classList.remove("is-error");
      } catch (e) { out.textContent = "❌ " + e.message; out.classList.add("is-error"); }
    });
    return toolCard(el("h3", "", "YAML to JSON"), input, btn, out);
  }

  function renderPickerTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "আইটেম (প্রতি লাইনে একটি)…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "বাছো");
    btn.addEventListener("click", () => {
      const items = input.value.split("\n").filter((l) => l.trim());
      if (!items.length) { out.textContent = "❌ আইটেম দাও"; out.classList.add("is-error"); return; }
      const pick = items[Math.floor(Math.random() * items.length)];
      out.textContent = "🎉 " + pick;
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Random Picker Wheel"), input, btn, out);
  }

  /* ------------------------------------------------------------ security tools */

  function renderMd5Tool() {
    const input = makeInput("textarea", { rows: "3", placeholder: "টেক্সট…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "MD5 বানাও");
    btn.addEventListener("click", () => {
      // Pure-JS MD5 (RFC 1321). Message bytes are UTF-8 so Bengali text and
      // emoji hash the same way every other tool hashes them.
      function md5(s) {
        function rl(n, c) { return (n << c) | (n >>> (32 - c)); }
        function add(x, y) { const l = (x & 0xffff) + (y & 0xffff); const m = (x >> 16) + (y >> 16) + (l >> 16); return (m << 16) | (l & 0xffff); }
        function F(x, y, z) { return (x & y) | (~x & z); }
        function G(x, y, z) { return (x & z) | (y & ~z); }
        function H(x, y, z) { return x ^ y ^ z; }
        function I(x, y, z) { return y ^ (x | ~z); }
        const K = [];
        for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000);
        const S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
        let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
        const bytes = Array.from(new TextEncoder().encode(s));
        const bitLen = bytes.length * 8;
        bytes.push(0x80);
        while (bytes.length % 64 !== 56) bytes.push(0);
        // 64-bit little-endian bit length. A plain `>>> (i * 8)` loop is wrong:
        // JS masks the shift count to 5 bits, so i = 4 repeats i = 0 and the
        // low length bytes get written twice (this broke every non-empty hash).
        const lo = bitLen % 0x100000000;
        const hi = Math.floor(bitLen / 0x100000000);
        for (let i = 0; i < 4; i++) bytes.push((lo >>> (i * 8)) & 0xff);
        for (let i = 0; i < 4; i++) bytes.push((hi >>> (i * 8)) & 0xff);
        for (let off = 0; off < bytes.length; off += 64) {
          const M = [];
          for (let i = 0; i < 16; i++) M[i] = bytes[off + i * 4] | (bytes[off + i * 4 + 1] << 8) | (bytes[off + i * 4 + 2] << 16) | (bytes[off + i * 4 + 3] << 24);
          let A = a0, B = b0, C = c0, D = d0;
          for (let i = 0; i < 64; i++) {
            let f, g;
            if (i < 16) { f = F(B, C, D); g = i; }
            else if (i < 32) { f = G(B, C, D); g = (5 * i + 1) % 16; }
            else if (i < 48) { f = H(B, C, D); g = (3 * i + 5) % 16; }
            else { f = I(B, C, D); g = (7 * i) % 16; }
            const temp = D;
            D = C; C = B;
            B = add(B, rl(add(add(A, f), add(K[i], M[g])), S[i]));
            A = temp;
          }
          a0 = add(a0, A); b0 = add(b0, B); c0 = add(c0, C); d0 = add(d0, D);
        }
        function toHex(n) {
          let h = "";
          for (let i = 0; i < 4; i++) { h += ((n >>> (i * 8)) & 0xff).toString(16).padStart(2, "0"); }
          return h;
        }
        return toHex(a0) + toHex(b0) + toHex(c0) + toHex(d0);
      }
      out.textContent = md5(input.value);
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "MD5 Generator"), input, btn, out);
  }

  function renderSha256Tool() {
    const input = makeInput("textarea", { rows: "3", placeholder: "টেক্সট…", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "SHA-256 বানাও");
    btn.addEventListener("click", async () => {
      try {
        const data = new TextEncoder().encode(input.value);
        const hash = await crypto.subtle.digest("SHA-256", data);
        out.textContent = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
        out.classList.remove("is-error");
      } catch (e) { out.textContent = "❌ " + e.message; out.classList.add("is-error"); }
    });
    return toolCard(el("h3", "", "SHA-256 Generator"), input, btn, out);
  }

  function renderPwstrengthTool() {
    const input = makeInput("input", { type: "text", placeholder: "পাসওয়ার্ড…", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "বিশ্লেষণ");
    btn.addEventListener("click", () => {
      const p = input.value;
      let score = 0;
      if (p.length >= 8) score++;
      if (p.length >= 12) score++;
      if (/[a-z]/.test(p) && /[A-Z]/.test(p)) score++;
      if (/\d/.test(p)) score++;
      if (/[^a-zA-Z0-9]/.test(p)) score++;
      const labels = ["খুব দুর্বল", "দুর্বল", "মোটামুটি", "শক্তিশালী", "খুব শক্তিশালী"];
      calcResult(out, "স্কোর: " + score + "/5 — " + (labels[score] || labels[4]));
    });
    return toolCard(el("h3", "", "Password Strength"), input, btn, out);
  }

  function renderTokenTool() {
    const input = makeInput("input", { type: "number", value: "32", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "জেনারেট");
    btn.addEventListener("click", () => {
      const n = Math.max(8, Math.min(128, parseInt(input.value, 10) || 32));
      const arr = new Uint8Array(n);
      crypto.getRandomValues(arr);
      out.textContent = [...arr].map((b) => b.toString(16).padStart(2, "0")).join("");
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Random Token Generator"), input, btn, out);
  }

  function renderAesTool() {
    const input = makeInput("textarea", { rows: "4", placeholder: "টেক্সট…", class: "tool-textarea" });
    const pass = makeInput("input", { type: "password", placeholder: "পাসওয়ার্ড", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const wrap = el("div", "tool-actions");
    const encBtn = el("button", "primary", "এনক্রিপ্ট");
    const decBtn = el("button", "ghost", "ডিক্রিপ্ট");
    async function deriveKey(password) {
      const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
      return crypto.subtle.deriveKey({ name: "PBKDF2", salt: new TextEncoder().encode("digitalnote"), iterations: 100000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    }
    encBtn.addEventListener("click", async () => {
      try {
        const key = await deriveKey(pass.value);
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(input.value));
        const buf = new Uint8Array(iv.byteLength + ct.byteLength);
        buf.set(iv); buf.set(new Uint8Array(ct), iv.byteLength);
        out.textContent = btoa(String.fromCharCode(...buf));
        out.classList.remove("is-error");
      } catch (e) { out.textContent = "❌ " + e.message; out.classList.add("is-error"); }
    });
    decBtn.addEventListener("click", async () => {
      try {
        const key = await deriveKey(pass.value);
        const raw = Uint8Array.from(atob(input.value.trim()), (c) => c.charCodeAt(0));
        const iv = raw.slice(0, 12);
        const ct = raw.slice(12);
        const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
        out.textContent = new TextDecoder().decode(pt);
        out.classList.remove("is-error");
      } catch (e) { out.textContent = "❌ " + e.message; out.classList.add("is-error"); }
    });
    wrap.append(encBtn, decBtn);
    return toolCard(el("h3", "", "Text Encrypt/Decrypt (AES-256)"), input, pass, wrap, out);
  }

  /* ------------------------------------------------------------ student tools */

  function renderGpaTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "A+, A, A-, B+, B, B-, C+, C, D, F (প্রতি লাইনে একটি গ্রেড)", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "GPA বের করো");
    const gradePoints = { "A+": 5, "A": 4.5, "A-": 4, "B+": 3.5, "B": 3, "B-": 2.5, "C+": 2, "C": 1.5, "D": 1, "F": 0 };
    btn.addEventListener("click", () => {
      const grades = input.value.split("\n").map((g) => g.trim().toUpperCase()).filter(Boolean);
      if (!grades.length) { out.textContent = "❌ গ্রেড দাও"; out.classList.add("is-error"); return; }
      let total = 0, count = 0;
      for (const g of grades) { if (gradePoints[g] === undefined) { out.textContent = "❌ অজানা গ্রেড: " + g; out.classList.add("is-error"); return; } total += gradePoints[g]; count++; }
      calcResult(out, "GPA = " + (total / count).toFixed(2) + " (" + count + " বিষয়)");
    });
    return toolCard(el("h3", "", "SSC/HSC GPA Calculator"), input, btn, out);
  }

  function renderCgpaTool() {
    const input = makeInput("textarea", { rows: "6", placeholder: "সেমিস্টার GPA (প্রতি লাইনে একটি)", class: "tool-textarea" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "CGPA বের করো");
    btn.addEventListener("click", () => {
      const vals = input.value.split("\n").map((v) => parseFloat(v.trim())).filter((v) => !isNaN(v));
      if (!vals.length) { out.textContent = "❌ GPA দাও"; out.classList.add("is-error"); return; }
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      calcResult(out, "CGPA = " + avg.toFixed(2) + " (" + vals.length + " সেমিস্টার)");
    });
    return toolCard(el("h3", "", "CGPA Calculator"), input, btn, out);
  }

  function renderGradecTool() {
    const input = makeInput("input", { type: "number", placeholder: "শতকরা (%)", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "গ্রেড বের করো");
    btn.addEventListener("click", () => {
      const p = parseFloat(input.value);
      if (isNaN(p)) { out.textContent = "❌ সংখ্যা দাও"; out.classList.add("is-error"); return; }
      if (p < 0 || p > 100) { out.textContent = "❌ শতকরা ০ থেকে ১০০ এর মধ্যে দাও"; out.classList.add("is-error"); return; }
      let grade, gpa;
      if (p >= 80) { grade = "A+"; gpa = 5; }
      else if (p >= 70) { grade = "A"; gpa = 4.5; }
      else if (p >= 60) { grade = "A-"; gpa = 4; }
      else if (p >= 50) { grade = "B"; gpa = 3; }
      else if (p >= 40) { grade = "C"; gpa = 2; }
      else if (p >= 33) { grade = "D"; gpa = 1; }
      else { grade = "F"; gpa = 0; }
      calcResult(out, "গ্রেড: " + grade + "  |  GPA: " + gpa);
    });
    return toolCard(el("h3", "", "Grade Converter"), input, btn, out);
  }

  function renderCountdownTool() {
    const input = makeInput("input", { type: "date", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "হিসাব করো");
    btn.addEventListener("click", () => {
      const target = new Date(input.value);
      if (isNaN(target.getTime())) { out.textContent = "❌ তারিখ দাও"; out.classList.add("is-error"); return; }
      const ms = target - new Date();
      if (ms < 0) { out.textContent = "মেয়াদ শেষ হয়েছে"; out.classList.remove("is-error"); return; }
      const days = Math.floor(ms / 86400000);
      const hours = Math.floor((ms % 86400000) / 3600000);
      calcResult(out, days + " দিন " + hours + " ঘণ্টা বাকি");
    });
    return toolCard(el("h3", "", "Exam Countdown"), input, btn, out);
  }

  let pomodoroInterval = null;
  function renderPomodoroTool() {
    const out = el("pre", "tool-output", "25:00");
    const btn = el("button", "primary", "শুরু");
    let remaining = 25 * 60;
    let interval = null;
    const stop = () => {
      if (interval) clearInterval(interval);
      interval = null;
      btn.textContent = "শুরু";
    };
    toolCleanup = stop;
    btn.addEventListener("click", () => {
      if (interval) { stop(); return; }
      btn.textContent = "থামাও";
      interval = setInterval(() => {
        remaining--;
        const m = String(Math.floor(remaining / 60)).padStart(2, "0");
        const s = String(remaining % 60).padStart(2, "0");
        out.textContent = m + ":" + s;
        if (remaining <= 0) { stop(); remaining = 25 * 60; out.textContent = "⏰ সময় শেষ!"; }
      }, 1000);
    });
    const resetBtn = el("button", "ghost", "রিসেট");
    resetBtn.addEventListener("click", () => { stop(); remaining = 25 * 60; out.textContent = "25:00"; });
    return toolCard(el("h3", "", "Pomodoro Timer"), btn, resetBtn, out);
  }

  function renderStopwatchTool() {
    const out = el("pre", "tool-output", "00:00:00");
    const startBtn = el("button", "primary", "শুরু");
    const resetBtn = el("button", "ghost", "রিসেট");
    let t0 = 0, elapsed = 0, running = false, iv = null;
    const stop = () => {
      if (iv) clearInterval(iv);
      iv = null;
      running = false;
      startBtn.textContent = "শুরু";
    };
    toolCleanup = stop;
    startBtn.addEventListener("click", () => {
      if (running) { stop(); return; }
      running = true; t0 = Date.now() - elapsed; startBtn.textContent = "থামাও";
      iv = setInterval(() => {
        elapsed = Date.now() - t0;
        const h = String(Math.floor(elapsed / 3600000)).padStart(2, "0");
        const m = String(Math.floor((elapsed % 3600000) / 60000)).padStart(2, "0");
        const s = String(Math.floor((elapsed % 60000) / 1000)).padStart(2, "0");
        out.textContent = h + ":" + m + ":" + s;
      }, 250);
    });
    resetBtn.addEventListener("click", () => { stop(); elapsed = 0; out.textContent = "00:00:00"; });
    return toolCard(el("h3", "", "Stopwatch & Timer"), startBtn, resetBtn, out);
  }

  /* ------------------------------------------------------------ tools registry */

  /* ------------------------------------------------------------ image tools (canvas) */

  function loadImageFile(input, cb) {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => cb(img, file);
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function renderImgresizeTool() {
    const input = document.createElement("input");
    input.type = "file"; input.accept = "image/*";
    const w = makeInput("input", { type: "number", placeholder: "প্রস্থ (px)", class: "tool-input" });
    const h = makeInput("input", { type: "number", placeholder: "উচ্চতা (px)", class: "tool-input" });
    const keep = makeInput("input", { type: "checkbox" });
    const keepLabel = el("label", "", " অনুপাত রাখো");
    keepLabel.prepend(keep);
    const canvas = document.createElement("canvas");
    canvas.style.maxWidth = "100%";
    const out = el("div", "tool-output", "");
    const btn = el("button", "primary", "রিসাইজ করো");
    let currentImg = null;
    input.addEventListener("change", () => loadImageFile(input, (img) => { currentImg = img; out.textContent = "লোড হয়েছে: " + img.width + "×" + img.height; }));
    btn.addEventListener("click", () => {
      if (!currentImg) { out.textContent = "❌ ছবি দাও"; out.classList.add("is-error"); return; }
      let nw = parseInt(w.value, 10) || currentImg.width;
      let nh = parseInt(h.value, 10) || currentImg.height;
      if (keep.checked) {
        const ratio = currentImg.width / currentImg.height;
        if (!h.value) nh = Math.round(nw / ratio);
        else if (!w.value) nw = Math.round(nh * ratio);
      }
      canvas.width = nw; canvas.height = nh;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(currentImg, 0, 0, nw, nh);
      out.textContent = "";
      const link = el("a", "ghost", "ডাউনলোড");
      link.href = canvas.toDataURL("image/png");
      link.download = "resized.png";
      out.append(canvas, link);
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Image Resizer"), input, w, h, keepLabel, btn, out);
  }

  function renderImgcompressTool() {
    const input = document.createElement("input");
    input.type = "file"; input.accept = "image/*";
    const quality = makeInput("input", { type: "number", value: "0.7", step: "0.1", min: "0.1", max: "1", class: "tool-input" });
    const canvas = document.createElement("canvas");
    canvas.style.maxWidth = "100%";
    const out = el("div", "tool-output", "");
    const btn = el("button", "primary", "কম্প্রেস করো");
    let currentImg = null;
    input.addEventListener("change", () => loadImageFile(input, (img) => { currentImg = img; out.textContent = "লোড হয়েছে: " + img.width + "×" + img.height; }));
    btn.addEventListener("click", () => {
      if (!currentImg) { out.textContent = "❌ ছবি দাও"; out.classList.add("is-error"); return; }
      canvas.width = currentImg.width; canvas.height = currentImg.height;
      canvas.getContext("2d").drawImage(currentImg, 0, 0);
      const q = Math.max(0.1, Math.min(1, parseFloat(quality.value) || 0.7));
      const url = canvas.toDataURL("image/jpeg", q);
      out.textContent = "";
      const link = el("a", "ghost", "ডাউনলোড (JPG)");
      link.href = url; link.download = "compressed.jpg";
      const img = new Image(); img.src = url; img.style.maxWidth = "100%";
      out.append(img, link);
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Image Compressor"), input, quality, btn, out);
  }

  function renderImgconvertTool() {
    const input = document.createElement("input");
    input.type = "file"; input.accept = "image/*";
    const fmt = makeInput("select", { class: "tool-select-inline" });
    for (const f of ["png", "jpeg", "webp"]) { const o = document.createElement("option"); o.value = f; o.textContent = f.toUpperCase(); fmt.append(o); }
    const canvas = document.createElement("canvas");
    canvas.style.maxWidth = "100%";
    const out = el("div", "tool-output", "");
    const btn = el("button", "primary", "রূপান্তর করো");
    let currentImg = null;
    input.addEventListener("change", () => loadImageFile(input, (img) => { currentImg = img; out.textContent = "লোড হয়েছে"; }));
    btn.addEventListener("click", () => {
      if (!currentImg) { out.textContent = "❌ ছবি দাও"; out.classList.add("is-error"); return; }
      canvas.width = currentImg.width; canvas.height = currentImg.height;
      canvas.getContext("2d").drawImage(currentImg, 0, 0);
      const mime = "image/" + fmt.value;
      const url = canvas.toDataURL(mime, 0.9);
      out.textContent = "";
      const link = el("a", "ghost", "ডাউনলোড");
      link.href = url; link.download = "converted." + fmt.value;
      const img = new Image(); img.src = url; img.style.maxWidth = "100%";
      out.append(img, link);
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Convert Image Format"), input, fmt, btn, out);
  }

  function renderImgrotateTool() {
    const input = document.createElement("input");
    input.type = "file"; input.accept = "image/*";
    const angle = makeInput("select", { class: "tool-select-inline" });
    for (const a of ["90", "180", "270", "flipH", "flipV"]) { const o = document.createElement("option"); o.value = a; o.textContent = a; angle.append(o); }
    const canvas = document.createElement("canvas");
    canvas.style.maxWidth = "100%";
    const out = el("div", "tool-output", "");
    const btn = el("button", "primary", "প্রয়োগ করো");
    let currentImg = null;
    input.addEventListener("change", () => loadImageFile(input, (img) => { currentImg = img; out.textContent = "লোড হয়েছে"; }));
    btn.addEventListener("click", () => {
      if (!currentImg) { out.textContent = "❌ ছবি দাও"; out.classList.add("is-error"); return; }
      const w = currentImg.width, h = currentImg.height;
      if (angle.value === "90" || angle.value === "270") { canvas.width = h; canvas.height = w; }
      else { canvas.width = w; canvas.height = h; }
      const ctx = canvas.getContext("2d");
      ctx.save();
      if (angle.value === "90") { ctx.translate(h, 0); ctx.rotate(Math.PI / 2); }
      else if (angle.value === "180") { ctx.translate(w, h); ctx.rotate(Math.PI); }
      else if (angle.value === "270") { ctx.translate(0, w); ctx.rotate(-Math.PI / 2); }
      else if (angle.value === "flipH") { ctx.translate(w, 0); ctx.scale(-1, 1); }
      else if (angle.value === "flipV") { ctx.translate(0, h); ctx.scale(1, -1); }
      ctx.drawImage(currentImg, 0, 0);
      ctx.restore();
      out.textContent = "";
      const link = el("a", "ghost", "ডাউনলোড");
      link.href = canvas.toDataURL("image/png"); link.download = "rotated.png";
      const img = new Image(); img.src = link.href; img.style.maxWidth = "100%";
      out.append(img, link);
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Rotate / Flip Image"), input, angle, btn, out);
  }

  function renderWatermarkTool() {
    const input = document.createElement("input");
    input.type = "file"; input.accept = "image/*";
    const text = makeInput("input", { type: "text", placeholder: "ওয়াটারমার্ক টেক্সট", class: "tool-input" });
    const canvas = document.createElement("canvas");
    canvas.style.maxWidth = "100%";
    const out = el("div", "tool-output", "");
    const btn = el("button", "primary", "ওয়াটারমার্ক দাও");
    let currentImg = null;
    input.addEventListener("change", () => loadImageFile(input, (img) => { currentImg = img; out.textContent = "লোড হয়েছে"; }));
    btn.addEventListener("click", () => {
      if (!currentImg) { out.textContent = "❌ ছবি দাও"; out.classList.add("is-error"); return; }
      canvas.width = currentImg.width; canvas.height = currentImg.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(currentImg, 0, 0);
      ctx.font = Math.max(16, canvas.width / 20) + "px sans-serif";
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.textAlign = "center";
      ctx.fillText(text.value || "Watermark", canvas.width / 2, canvas.height / 2);
      out.textContent = "";
      const link = el("a", "ghost", "ডাউনলোড");
      link.href = canvas.toDataURL("image/png"); link.download = "watermarked.png";
      const img = new Image(); img.src = link.href; img.style.maxWidth = "100%";
      out.append(img, link);
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Add Watermark"), input, text, btn, out);
  }

  function renderCropTool() {
    const input = document.createElement("input");
    input.type = "file"; input.accept = "image/*";
    const x = makeInput("input", { type: "number", placeholder: "X", class: "tool-input" });
    const y = makeInput("input", { type: "number", placeholder: "Y", class: "tool-input" });
    const cw = makeInput("input", { type: "number", placeholder: "প্রস্থ", class: "tool-input" });
    const ch = makeInput("input", { type: "number", placeholder: "উচ্চতা", class: "tool-input" });
    const canvas = document.createElement("canvas");
    canvas.style.maxWidth = "100%";
    const out = el("div", "tool-output", "");
    const btn = el("button", "primary", "ক্রপ করো");
    let currentImg = null;
    input.addEventListener("change", () => loadImageFile(input, (img) => { currentImg = img; out.textContent = "লোড হয়েছে: " + img.width + "×" + img.height; }));
    btn.addEventListener("click", () => {
      if (!currentImg) { out.textContent = "❌ ছবি দাও"; out.classList.add("is-error"); return; }
      const xi = parseInt(x.value, 10) || 0;
      const yi = parseInt(y.value, 10) || 0;
      const wi = parseInt(cw.value, 10) || currentImg.width;
      const hi = parseInt(ch.value, 10) || currentImg.height;
      canvas.width = wi; canvas.height = hi;
      canvas.getContext("2d").drawImage(currentImg, xi, yi, wi, hi, 0, 0, wi, hi);
      out.textContent = "";
      const link = el("a", "ghost", "ডাউনলোড");
      link.href = canvas.toDataURL("image/png"); link.download = "cropped.png";
      const img = new Image(); img.src = link.href; img.style.maxWidth = "100%";
      out.append(img, link);
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Crop Image"), input, x, y, cw, ch, btn, out);
  }

  /* ------------------------------------------------------------ more calculators / student */

  function renderCurrencyTool() {
    const amount = makeInput("input", { type: "number", placeholder: "পরিমাণ", class: "tool-input" });
    const from = makeInput("select", { class: "tool-select-inline" });
    const to = makeInput("select", { class: "tool-select-inline" });
    const rates = { USD: 1, EUR: 0.92, GBP: 0.79, JPY: 149, BDT: 109.5, INR: 83, CAD: 1.36, AUD: 1.52, CHF: 0.88, CNY: 7.24 };
    for (const c of Object.keys(rates)) { for (const sel of [from, to]) { const o = document.createElement("option"); o.value = c; o.textContent = c; sel.append(o); } }
    from.value = "USD"; to.value = "BDT";
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "রূপান্তর");
    btn.addEventListener("click", () => {
      const v = parseFloat(amount.value);
      if (isNaN(v)) { out.textContent = "❌ সংখ্যা দাও"; out.classList.add("is-error"); return; }
      const converted = v * (rates[to.value] / rates[from.value]);
      calcResult(out, v + " " + from.value + " = " + converted.toFixed(2) + " " + to.value + "\n(আনুমানিক রেট)");
    });
    return toolCard(el("h3", "", "Currency Converter"), amount, from, to, btn, out);
  }

  function renderPregnancyTool() {
    const input = makeInput("input", { type: "date", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "ডিউ ডেট বের করো");
    btn.addEventListener("click", () => {
      const d = new Date(input.value);
      if (isNaN(d.getTime())) { out.textContent = "❌ তারিখ দাও"; out.classList.add("is-error"); return; }
      const due = new Date(d.getTime() + 280 * 86400000);
      const now = new Date();
      const weeks = Math.floor((now - d) / (7 * 86400000));
      calcResult(out, "ডিউ ডেট: " + due.toDateString() + "\nসপ্তাহ: " + Math.max(0, weeks) + " / 40");
    });
    return toolCard(el("h3", "", "Pregnancy Due Date"), input, btn, out);
  }

  function renderAssignmentTool() {
    const name = makeInput("input", { type: "text", placeholder: "অ্যাসাইনমেন্টের নাম", class: "tool-input" });
    const due = makeInput("input", { type: "date", class: "tool-input" });
    const list = el("ul", "note-list", "");
    const out = el("div", "tool-output", "");
    const addBtn = el("button", "primary", "যোগ করো");
    const KEY = "dn_assignments_v1";
    function load() { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } }
    function save(d) { localStorage.setItem(KEY, JSON.stringify(d)); }
    function render() {
      const data = load();
      list.textContent = "";
      for (const a of data) {
        const li = el("li", "note", "");
        li.append(el("span", "note-text", a.name + " — " + a.due));
        const del = el("button", "note-del", "×");
        del.addEventListener("click", () => { save(load().filter((x) => x.id !== a.id)); render(); });
        li.append(del);
        list.append(li);
      }
      out.textContent = data.length + "টি অ্যাসাইনমেন্ট";
    }
    addBtn.addEventListener("click", () => {
      if (!name.value.trim()) return;
      const data = load();
      data.push({ id: uid(), name: name.value.trim(), due: due.value });
      save(data);
      name.value = ""; due.value = "";
      render();
    });
    render();
    return toolCard(el("h3", "", "Assignment Tracker"), name, due, addBtn, list, out);
  }

  /* ------------------------------------------------------------ tools registry (extra) */

  /* ------------------------------------------------------------ pdf (minimal) */

  function renderImg2pdfTool() {
    const input = document.createElement("input");
    input.type = "file"; input.accept = "image/*";
    const out = el("div", "tool-output", "");
    const btn = el("button", "primary", "PDF বানাও");
    let currentImg = null;
    input.addEventListener("change", () => loadImageFile(input, (img) => { currentImg = img; out.textContent = "লোড হয়েছে: " + img.width + "×" + img.height; }));
    btn.addEventListener("click", () => {
      if (!currentImg) { out.textContent = "❌ ছবি দাও"; out.classList.add("is-error"); return; }
      const canvas = document.createElement("canvas");
      canvas.width = currentImg.width; canvas.height = currentImg.height;
      canvas.getContext("2d").drawImage(currentImg, 0, 0);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
      const base64 = dataUrl.split(",")[1];
      const w = currentImg.width, h = currentImg.height;
      const imgBytes = atob(base64);

      // Build the PDF as binary, not string. `imgBytes` holds bytes >= 0x80
      // for any real photo, and appending them to a JS string produces UTF-8
      // on Blob (every such byte becomes two bytes) while /Length still
      // counted one — corrupting the image stream. Offsets are therefore
      // tracked in BYTES, not string characters. Page size is points at 72/in
      // with a light downscale so photos aren't enormous.
      const parts = [];
      let total = 0;
      const offsets = [];
      const push = (s) => {
        const chunk = new TextEncoder().encode(s);
        parts.push(chunk);
        total += chunk.length;
      };
      const obj = (body) => {
        offsets.push(total);
        push(body + "\n");
      };

      // Page size in points at 72 dpi, capped so big photos stay sane.
      const scale = Math.min(1, 612 / w, 792 / h);
      const pw = Math.max(1, Math.round(w * scale));
      const ph = Math.max(1, Math.round(h * scale));

      push("%PDF-1.4\n");
      obj("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj");
      obj("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj");
      obj("3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + pw + " " + ph + "] /Contents 4 0 R /Resources << /XObject << /Im0 5 0 R >> >> >>\nendobj");
      const stream = "q " + pw + " 0 0 " + ph + " 0 0 cm /Im0 Do Q";
      obj("4 0 obj\n<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream\nendobj");
      offsets.push(total);
      push("5 0 obj\n<< /Type /XObject /Subtype /Image /Width " + w + " /Height " + h + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + imgBytes.length + " >>\nstream\n");
      const imgChunk = new Uint8Array(imgBytes.length);
      for (let i = 0; i < imgBytes.length; i++) imgChunk[i] = imgBytes.charCodeAt(i);
      parts.push(imgChunk);
      total += imgChunk.length;
      push("\nendstream\nendobj\n");
      const xrefPos = total;
      let tail = "xref\n0 " + (offsets.length + 1) + "\n0000000000 65535 f \n";
      for (const off of offsets) tail += String(off).padStart(10, "0") + " 00000 n \n";
      tail += "trailer\n<< /Size " + (offsets.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xrefPos + "\n%%EOF";
      push(tail);

      const blob = new Blob(parts, { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      out.textContent = "";
      const link = el("a", "ghost", "ডাউনলোড (PDF)");
      link.href = url; link.download = "image.pdf";
      out.append(link);
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "Image to PDF"), input, btn, out);
  }

  function renderIpSubnetTool() {
    const ipInput = makeInput("input", { type: "text", placeholder: "192.168.1.10", class: "tool-input" });
    const maskInput = makeInput("input", { type: "text", placeholder: "255.255.255.0  বা  /24  বা  24", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const btn = el("button", "primary", "হিসাব করো");
    const ipToInt = (ip) => {
      const parts = ip.trim().split(".");
      if (parts.length !== 4) throw new Error("IP ৪টি অংশে হতে হবে (x.x.x.x)");
      let n = 0;
      for (const p of parts) {
        const v = Number(p);
        if (!Number.isInteger(v) || v < 0 || v > 255) throw new Error("প্রতিটি অংশ 0-255 হতে হবে");
        n = (n * 256 + v) >>> 0;
      }
      return n >>> 0;
    };
    const cidrToMask = (cidr) => {
      if (cidr < 0 || cidr > 32) throw new Error("CIDR 0-32 হতে হবে");
      return cidr === 0 ? 0 : ((0xffffffff << (32 - cidr)) >>> 0);
    };
    const intToIp = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
    btn.addEventListener("click", () => {
      try {
        const ip = ipToInt(ipInput.value);
        const m = maskInput.value.trim();
        let mask;
        if (m.startsWith("/")) mask = cidrToMask(Number(m.slice(1)));
        else if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(m)) mask = ipToInt(m);
        else if (/^\d{1,2}$/.test(m)) mask = cidrToMask(Number(m));
        else throw new Error("মাস্ক দিন: 255.255.255.0 বা /24 বা 24");
        const cidr = mask.toString(2).split("1").length - 1;
        const network = (ip & mask) >>> 0;
        const broadcast = (network | ((~mask) >>> 0)) >>> 0;
        const hosts = cidr >= 31 ? (cidr === 32 ? 1 : 2) : Math.pow(2, 32 - cidr) - 2;
        const first = cidr >= 31 ? network : (network + 1) >>> 0;
        const last = cidr >= 31 ? broadcast : (broadcast - 1) >>> 0;
        const wildcard = (~mask) >>> 0;
        const toBin = (n) => (n >>> 0).toString(2).padStart(32, "0").replace(/(.{8})/g, "$1.").replace(/\.$/, "");
        out.textContent =
          "IP Address: " + intToIp(ip) + "\n" +
          "Subnet Mask: " + intToIp(mask) + "  (/" + cidr + ")\n" +
          "Wildcard Mask: " + intToIp(wildcard) + "\n" +
          "Network Address: " + intToIp(network) + "\n" +
          "Broadcast Address: " + intToIp(broadcast) + "\n" +
          "First Usable Host: " + intToIp(first) + "\n" +
          "Last Usable Host: " + intToIp(last) + "\n" +
          "Usable Hosts: " + hosts + "\n" +
          "Total Addresses: " + Math.pow(2, 32 - cidr) + "\n\n" +
          "Binary:\n  IP:      " + toBin(ip) + "\n  Mask:    " + toBin(mask) + "\n  Network: " + toBin(network);
        out.classList.remove("is-error");
      } catch (e) {
        out.textContent = "❌ " + e.message;
        out.classList.add("is-error");
      }
    });
    return toolCard(el("h3", "", "IP Subnet Calculator"), ipInput, maskInput, btn, out);
  }

  function renderMathCalcTool() {
    const display = makeInput("input", { type: "text", class: "tool-input", placeholder: "0" });
    display.readOnly = true;
    display.style.textAlign = "right";
    display.style.fontSize = "1.5rem";
    display.style.fontFamily = "ui-monospace, monospace";
    display.style.padding = "12px";
    let expr = "";
    const refresh = () => { display.value = expr || "0"; };
    const press = (v) => {
      if (v === "C") { expr = ""; refresh(); return; }
      if (v === "CE") { expr = expr.replace(/[^+\-*/().%]*$/, ""); refresh(); return; }
      if (v === "⌫") { expr = expr.slice(0, -1); refresh(); return; }
      if (v === "=") {
        try {
          const safe = expr.replace(/[^0-9+\-*/().%\s]/g, "");
          const val = Function('"use strict"; return (' + safe.replace(/(\d+(?:\.\d+)?)%/g, "($1/100)") + ")")();
          expr = String(val);
        } catch (e) { expr = "Error"; }
        refresh();
        return;
      }
      expr += v;
      refresh();
    };
    const keys = [
      ["C", "CE", "⌫", "÷"],
      ["7", "8", "9", "×"],
      ["4", "5", "6", "−"],
      ["1", "2", "3", "+"],
      ["0", ".", "%", "="],
    ];
    const grid = el("div", "");
    grid.style.display = "grid";
    grid.style.gridTemplateColumns = "repeat(4, 1fr)";
    grid.style.gap = "6px";
    grid.style.marginTop = "8px";
    for (const row of keys) {
      for (const k of row) {
        const b = el("button", k === "=" ? "primary" : "ghost", k);
        b.style.fontSize = "1.15rem";
        b.style.padding = "14px 0";
        b.style.fontWeight = "600";
        b.addEventListener("click", () => press(k === "÷" ? "/" : k === "×" ? "*" : k === "−" ? "-" : k));
        grid.append(b);
      }
    }
    const note = el("p", "muted", "অফলাইন ক্যালকুলেটর — কোনো ডেটা বাইরে যায় না।");
    return toolCard(el("h3", "", "Math Calculator (Dialpad)"), display, grid, note);
  }

  function renderFileTreeTool() {
    const pathsInput = makeInput("textarea", { rows: "10", placeholder: "src/\nsrc/components/\nsrc/components/Button.tsx\nsrc/pages/index.tsx\npublic/\nREADME.md", class: "tool-textarea" });
    const repoInput = makeInput("input", { type: "text", placeholder: "owner/repo  (ঐচ্ছিক, অনলাইনে)", class: "tool-input" });
    const rootInput = makeInput("input", { type: "text", placeholder: "root folder name (ঐচ্ছিক)", class: "tool-input" });
    const out = el("pre", "tool-output", "");
    const actions = el("div", "tool-actions");

    const buildTree = (paths) => {
      const root = {};
      for (const raw of paths) {
        const parts = raw.trim().replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
        if (!parts.length) continue;
        let cur = root;
        for (const part of parts) {
          if (!cur[part]) cur[part] = {};
          cur = cur[part];
        }
      }
      return root;
    };

    const renderAscii = (node, prefix) => {
      const names = Object.keys(node).sort((a, b) => {
        const aDir = Object.keys(node[a]).length > 0;
        const bDir = Object.keys(node[b]).length > 0;
        if (aDir !== bDir) return aDir ? -1 : 1;
        return a.localeCompare(b);
      });
      let result = "";
      names.forEach((name, i) => {
        const isLast = i === names.length - 1;
        const connector = isLast ? "└── " : "├── ";
        const childPrefix = prefix + (isLast ? "    " : "│   ");
        const hasChildren = Object.keys(node[name]).length > 0;
        result += prefix + connector + name + (hasChildren ? "/" : "") + "\n";
        if (hasChildren) result += renderAscii(node[name], childPrefix);
      });
      return result;
    };

    const generateAscii = () => {
      const paths = pathsInput.value.split("\n");
      const tree = buildTree(paths);
      const rootName = rootInput.value.trim() || "project/";
      let ascii = rootName + "\n" + renderAscii(tree, "");
      out.textContent = ascii;
      out.classList.remove("is-error");
      return ascii;
    };

    const generateMermaid = () => {
      const paths = pathsInput.value.split("\n");
      const tree = buildTree(paths);
      const rootName = rootInput.value.trim() || "project";
      const lines = ["graph TD", `  root["${rootName}"]`];
      let counter = 0;
      const walk = (node, parent) => {
        for (const name of Object.keys(node).sort()) {
          const id = "n" + (counter++);
          const hasChildren = Object.keys(node[name]).length > 0;
          lines.push(`  ${id}["${name}${hasChildren ? "/" : ""}"]`);
          lines.push(`  ${parent} --> ${id}`);
          if (hasChildren) walk(node[name], id);
        }
      };
      walk(tree, "root");
      out.textContent = lines.join("\n");
      out.classList.remove("is-error");
      return out.textContent;
    };

    const generateMarkdown = () => {
      const ascii = generateAscii();
      out.textContent = "```\n" + ascii + "```";
      out.classList.remove("is-error");
      return out.textContent;
    };

    const fetchGithub = async () => {
      const repo = repoInput.value.trim();
      if (!repo) throw new Error("owner/repo দিন (যেমন: facebook/react)");
      const parts = repo.split("/");
      if (parts.length < 2) throw new Error("owner/repo ফরম্যাটে দিন");
      out.textContent = "লোড হচ্ছে…";
      const res = await fetch(`https://api.github.com/repos/${parts[0]}/${parts[1]}/git/trees/HEAD?recursive=1`);
      if (!res.ok) throw new Error("GitHub API error: " + res.status);
      const data = await res.json();
      const paths = (data.tree || []).map((e) => e.path);
      pathsInput.value = paths.join("\n");
      generateAscii();
    };

    const copyBtn = el("button", "ghost", "কপি করো");
    copyBtn.addEventListener("click", async () => {
      try {
        if (!(await tauriWriteClipboard(out.textContent))) {
          await navigator.clipboard.writeText(out.textContent);
        }
        out.classList.remove("is-error");
      } catch (_) { /* clipboard unavailable */ }
    });
    const asciiBtn = el("button", "primary", "ASCII Tree");
    asciiBtn.addEventListener("click", generateAscii);
    const mermaidBtn = el("button", "ghost", "Mermaid");
    mermaidBtn.addEventListener("click", generateMermaid);
    const mdBtn = el("button", "ghost", "Markdown");
    mdBtn.addEventListener("click", generateMarkdown);
    const ghBtn = el("button", "ghost", "GitHub থেকে লোড");
    ghBtn.addEventListener("click", () => {
      fetchGithub().catch((e) => { out.textContent = "❌ " + e.message; out.classList.add("is-error"); });
    });

    actions.append(asciiBtn, mermaidBtn, mdBtn, copyBtn, ghBtn);
    const note = el("p", "muted", "প্রতি লাইনে একটি পাথ দিন (folder/ দিয়ে শেষ করলে folder হিসেবে চিহ্নিত হয়)। GitHub repo URL দিলে অনলাইনে tree টেনে আনা যায়।");
    return toolCard(el("h3", "", "File Tree Generator"), pathsInput, repoInput, rootInput, actions, out, note);
  }

  /* ------------------------------------------------------------ sync */
  let syncTimer = 0;
  function renderSync() {
    const providersEl = $("sync-providers");
    const statusEl = $("sync-status");
    const configEl = $("sync-config");
    if (!providersEl) return;
    providersEl.textContent = "";
    configEl.textContent = "";

    const sync = window.DN_SYNC;
    if (!sync) {
      statusEl.textContent = "Sync মডিউল লোড হয়নি।";
      return;
    }

    const connected = sync.connected();
    const providers = [
      { id: "github", name: "GitHub", icon: "🐙", desc: "Private Gist-এ ব্যাকআপ (classic PAT with gist scope, কোনো secret লাগে না)" },
      { id: "google", name: "Google Drive", icon: "🔵", desc: "appDataFolder-এ সেভ (PKCE, client ID দরকার)" },
      { id: "microsoft", name: "Microsoft OneDrive", icon: "🪟", desc: "App folder-এ সেভ (PKCE, client ID দরকার)" },
    ];

    for (const p of providers) {
      const card = el("div", "sync-card");
      const isConnected = connected && connected.provider === p.id;
      card.append(el("div", "sync-card-icon", p.icon));
      const info = el("div", "sync-card-info");
      info.append(el("strong", "", p.name));
      info.append(el("p", "muted", p.desc));
      if (isConnected) {
        info.append(el("p", "muted", "✅ কানেক্টেড: " + (connected.user || p.name) + " · শেষ সিঙ্ক: " + (connected.lastSync ? new Date(connected.lastSync).toLocaleString() : "কখনো না")));
      }
      card.append(info);
      const btn = el("button", isConnected ? "ghost" : "primary", isConnected ? "ডিসকানেক্ট" : "কানেক্ট");
      // Google/Microsoft use PKCE *redirects* back to this page's origin. In
      // the native shells that origin (appassets / app:// / tauri://) can
      // never be a registered OAuth redirect URI, and the consent screen
      // would navigate the app window away for good. GitHub PAT (no redirect)
      // works everywhere, so only these two are disabled in a shell.
      const inNativeShell = !!(window.AndroidUpdater || window.IOSUpdater || window.__TAURI__);
      const redirectUnsupported = !isConnected && p.id !== "github" && inNativeShell;
      if (redirectUnsupported) {
        btn.disabled = true;
        btn.textContent = "ওয়েবে করো";
        info.append(el("p", "muted", "এই provider-এর লগইন শুধু ওয়েব/PWA-তে চলে — ব্রাউজারে Digital Note খুলে কানেক্ট করো।"));
      }
      btn.addEventListener("click", async () => {
        if (isConnected) {
          sync.disconnect();
          renderSync();
          setStatus("ডিসকানেক্ট করা হয়েছে");
          return;
        }
        btn.disabled = true;
        btn.textContent = "কানেক্ট হচ্ছে…";
        try {
          if (p.id === "github") {
            const pat = await showPrompt("GitHub PAT", "github.com/settings/tokens → Generate new token (classic) → 'gist' scope", "", "ghp_...");
            if (!pat) { btn.disabled = false; btn.textContent = "কানেক্ট"; return; }
            const result = await sync.connectGitHub(pat.trim());
            setStatus("✅ GitHub-এ কানেক্ট: " + result.user);
          } else {
            const clientId = await showPrompt(p.name + " Client ID", "OAuth Client ID দিন:", sync.getClientId(p.id), "xxxxxxxx.apps.googleusercontent.com");
            if (!clientId) { btn.disabled = false; btn.textContent = "কানেক্ট"; return; }
            sync.setClientId(p.id, clientId.trim());
            // These providers leave the page for their consent screen, so no
            // "connected" state exists yet. Say what is actually happening
            // instead of claiming a successful connection.
            setStatus(p.name + " লগইনে নিয়ে যাচ্ছে…");
            if (p.id === "google") await sync.connectGoogle(sync.getClientId("google"));
            else await sync.connectMicrosoft(sync.getClientId("microsoft"));
            btn.disabled = false;
            btn.textContent = "কানেক্ট";
            return;
          }
          renderSync();
        } catch (e) {
          btn.disabled = false;
          btn.textContent = "কানেক্ট";
          showAlert("❌ " + e.message);
        }
      });
      card.append(btn);

      // Client ID config input
      const cfg = el("div", "sync-cfg");
      const lbl = el("label", "muted", p.name + " Client ID (ঐচ্ছিক):");
      const inp = makeInput("input", { type: "text", placeholder: "xxxxxxxx.apps.googleusercontent.com", class: "tool-input" });
      inp.value = sync.getClientId(p.id) || "";
      const saveBtn = el("button", "ghost", "সেভ");
      saveBtn.addEventListener("click", () => {
        sync.setClientId(p.id, inp.value.trim());
        setStatus(p.name + " Client ID সেভ হয়েছে");
      });
      cfg.append(lbl, inp, saveBtn);
      providersEl.append(card, cfg);
    }

    if (connected) {
      statusEl.textContent = "✅ " + connected.provider.toUpperCase() + " কানেক্টেড · " + (connected.user || "");
    } else {
      statusEl.textContent = "কোনো অ্যাকাউন্ট কানেক্ট নেই। উপরে থেকে একটা বাছো।";
    }

    const pushBtn = $("sync-push");
    const pullBtn = $("sync-pull");
    const discBtn = $("sync-disconnect");
    if (pushBtn && !pushBtn._wired) {
      pushBtn._wired = true;
      pushBtn.addEventListener("click", async () => {
        if (!sync.connected()) { showAlert("আগে একটা অ্যাকাউন্ট কানেক্ট করো"); return; }
        pushBtn.disabled = true;
        pushBtn.textContent = "ব্যাকআপ হচ্ছে…";
        try {
          await sync.push({ notes, ts: Date.now() });
          for (const note of notes) note.synced = true;
          saveNotesQuiet();
          renderNotes();
          setStatus("✅ ব্যাকআপ সম্পন্ন");
        } catch (e) { showAlert("❌ " + e.message); }
        pushBtn.disabled = false;
        pushBtn.textContent = "⬆️ এখনই ব্যাকআপ নাও";
        renderSync();
      });
    }
    if (pullBtn && !pullBtn._wired) {
      pullBtn._wired = true;
      pullBtn.addEventListener("click", async () => {
        if (!sync.connected()) { showAlert("আগে একটা অ্যাকাউন্ট কানেক্ট করো"); return; }
        pullBtn.disabled = true;
        pullBtn.textContent = "রিস্টোর হচ্ছে…";
        try {
          const data = await sync.pull();
          if (data && data.notes) {
            applyRemote(data.notes);
            setStatus("✅ রিস্টোর সম্পন্ন");
          } else {
            showAlert("কোনো ব্যাকআপ পাওয়া যায়নি");
          }
        } catch (e) { showAlert("❌ " + e.message); }
        pullBtn.disabled = false;
        pullBtn.textContent = "⬇️ রিস্টোর করো";
        renderSync();
      });
    }
    if (discBtn && !discBtn._wired) {
      discBtn._wired = true;
      discBtn.addEventListener("click", () => {
        sync.disconnect();
        renderSync();
        setStatus("ডিসকানেক্ট করা হয়েছে");
      });
    }
  }

  /* auto-sync on note changes (debounced) */
  function scheduleAutoSync() {
    if (!window.DN_SYNC || !window.DN_SYNC.connected()) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(async () => {
      try {
        await window.DN_SYNC.push({ notes, ts: Date.now() });
        let changed = false;
        for (const note of notes) {
          if (!note.synced) { note.synced = true; changed = true; }
        }
        if (changed) {
          saveNotesQuiet();
          // Do not rebuild the list while a checkbox/button in it has focus.
          const active = document.activeElement;
          if (!active || !active.closest || !active.closest("#note-list")) renderNotes();
        }
      } catch (e) { /* silent */ }
    }, 4000);
  }

  /* Apply a cloud snapshot: merge instead of replace, and only flag notes the
     cloud actually contains as synced. */
  function applyRemote(remoteNotes) {
    const remote = normalizeNotes(remoteNotes);
    const remoteIds = new Set(remote.map((note) => note.id));
    notes = mergeNotes(notes, remote).map((note) =>
      remoteIds.has(note.id) ? { ...note, synced: true } : note
    );
    saveNotesQuiet();
    renderNotes();
    return remote.length;
  }

  /* handle OAuth redirect callback on page load */
  (async () => {
    if (!window.DN_SYNC) return;
    try {
      const r = await window.DN_SYNC.handleRedirectCallback();
      if (r && r.provider) {
        setStatus("✅ " + r.provider + " কানেক্ট হয়েছে");
        if (typeof renderSync === "function") renderSync();
      } else if (r && r.error) {
        showAlert("সিঙ্ক এরর: " + r.error);
      }
      const c = window.DN_SYNC.connected();
      if (c) {
        try {
          const data = await window.DN_SYNC.pull();
          if (data && data.notes && data.notes.length) applyRemote(data.notes);
        } catch (e) { /* silent */ }
      }
    } catch (e) { /* silent */ }
  })();

  /* ------------------------------------------------------------ custom modal */

  // One dialog implementation for both prompt and alert: role=dialog,
  // aria-modal, a labelled title, focus moved in, focus returned to the
  // trigger on close, Escape to dismiss and a Tab trap. (Previously the
  // overlay had no role and a screen reader announced nothing.)
  let modalSeq = 0;
  let modalCount = 0;

  function openModal(opts) {
    return new Promise((resolve) => {
      modalCount += 1;
      const titleId = "modal-title-" + (++modalSeq);
      const overlay = el("div", "modal-overlay");
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-modal", "true");
      overlay.setAttribute("aria-labelledby", titleId);

      const card = el("div", "modal-card");
      const heading = el("h3", "modal-title", opts.title);
      heading.id = titleId;
      card.append(heading);
      if (opts.message) card.append(el("p", opts.messageClass || "muted", opts.message));

      let input = null;
      if (opts.withInput) {
        input = makeInput("input", { type: "text", class: "modal-input", placeholder: opts.placeholder || "" });
        input.value = opts.defaultValue || "";
        input.setAttribute("aria-label", opts.inputLabel || opts.title);
        card.append(input);
      }

      const actions = el("div", "modal-actions");
      const cancel = opts.withInput || opts.withCancel ? el("button", "ghost", "বাতিল") : null;
      const ok = el("button", "primary", opts.okLabel || "ঠিক আছে");
      if (cancel) actions.append(cancel, ok);
      else actions.append(ok);
      card.append(actions);
      overlay.append(card);
      document.body.append(overlay);

      const prevFocus = document.activeElement;
      let done = false;
      const finish = (value) => {
        if (done) return;
        done = true;
        modalCount -= 1;
        document.removeEventListener("keydown", onKey, true);
        overlay.remove();
        if (prevFocus && typeof prevFocus.focus === "function") {
          try { prevFocus.focus(); } catch (_) { /* element gone */ }
        }
        resolve(value);
      };

      const focusables = () =>
        [...card.querySelectorAll("button, input, textarea, select, a[href]")].filter((n) => !n.disabled);

      const onKey = (e) => {
        if (e.key === "Escape") { e.preventDefault(); finish(null); return; }
        if (e.key === "Enter" && !e.isComposing) {
          if (input) {
            if (e.target === input) { e.preventDefault(); finish(input.value); }
          } else if (e.target === overlay || e.target === card || e.target === document.body) {
            e.preventDefault();
            finish(opts.withCancel ? true : undefined);
          }
          return;
        }
        if (e.key === "Tab") {
          const list = focusables();
          if (!list.length) return;
          const first = list[0];
          const last = list[list.length - 1];
          const outside = !card.contains(document.activeElement);
          if (e.shiftKey && (document.activeElement === first || outside)) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && (document.activeElement === last || outside)) { e.preventDefault(); first.focus(); }
        }
      };

      if (cancel) cancel.addEventListener("click", () => finish(null));
      ok.addEventListener("click", () => finish(input ? input.value : opts.withCancel ? true : undefined));
      overlay.addEventListener("click", (e) => { if (e.target === overlay) finish(null); });
      document.addEventListener("keydown", onKey, true);

      if (input) { input.focus(); input.select(); }
      else ok.focus();
    });
  }

  function showPrompt(title, label, defaultValue, placeholder) {
    return openModal({
      title,
      message: label,
      messageClass: "muted",
      withInput: true,
      defaultValue,
      placeholder,
      inputLabel: label || title,
    });
  }

  function showAlert(message) {
    return openModal({ title: "বার্তা", message, messageClass: "modal-message" });
  }

  /* ------------------------------------------------------------ wiring */

  function switchTab(name) {
    if (name !== "tools") stopToolTimers();
    // Per-platform calculator behaviour (remember this distinction):
    //  - Mobile apps (Android APK / iOS shell, detected via their updater
    //    bridges): calculator goes FULLSCREEN like a real pocket calculator.
    //  - Web/PWA (incl. a phone browser): normal inline card in the page.
    //  - Tauri desktop (PC): windowed card, keyboard-first — no fullscreen.
    // The egui desktop build has its own native PC-style calculator tab.
    document.body.classList.toggle("calc-fullscreen", name === "calc" && !!androidUpdater());
    for (const tab of document.querySelectorAll(".tab")) {
      const active = tab.dataset.tab === name;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    }

    $("panel-notes").hidden = name !== "notes";
    $("panel-skills").hidden = name !== "skills";
    $("panel-calc").hidden = name !== "calc";
    $("panel-tools").hidden = name !== "tools";
    $("panel-download").hidden = name !== "download";
    $("panel-sync").hidden = name !== "sync";

    if (name === "notes") setStatus("নোট মোড · সব ডেটা অফলাইনে সংরক্ষিত");
    else if (name === "skills") {
      const entries = skills.packs.reduce((sum, pack) => sum + ((pack.entries || []).length), 0);
      setStatus(
        skills.packs.length
          ? `স্কিলস মোড · ${skills.packs.length}টি প্যাক · ${entries} ফরমুলা`
          : "স্কিলস মোড · নলেজ প্যাক লোড হচ্ছে…"
      );
    }
    else if (name === "calc") setStatus("ক্যালকুলেটর · DEG/RAD · ১০০% অফলাইন");
    else if (name === "tools") setStatus("টুলস মোড · অফলাইন ডেভেলপার টুলস");
    else if (name === "sync") setStatus("সিঙ্ক মোড · ক্লাউড ব্যাকআপ");
    else setStatus("ডাউনলোড · তোমার ডিভাইস অনুযায়ী ফাইল");

    if (name === "skills" && skills.packs.length) renderSkills();
    if (name === "calc" && window.DNCalc) window.DNCalc.init();
    if (name === "tools") renderTools();
    if (name === "download") renderDownloads();
    if (name === "sync") renderSync();

    // Each tab is a fresh list: keep the previous scroll offset and the user
    // lands in the middle of the new panel (or past its content). Reset to the
    // top so the sticky header and the first row are always in view.
    window.scrollTo(0, 0);
  }

  function init() {
    $("platform").textContent = platformLabel();

    // The header keeps one fixed box in every scroll position. Earlier builds
    // toggled a condensed class on scroll; that changed its height under the
    // finger and made the header (and the footer it shifted) visibly flash on
    // phones. Purely visual transforms are avoided during scrolling too.

    enforceFooterLayout();
    renderNotes();
    renderDownloads();
    wireInstallPrompt();

    $("note-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const input = $("note-input");
      if (addNote(input.value)) {
        input.value = "";
        input.style.height = "auto";
      }
      input.focus();
    });

    // Enter = new line (default textarea behavior), Ctrl/Cmd+Enter = submit
    $("note-input").addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        $("note-form").requestSubmit();
      }
    });

    // Auto-grow textarea
    $("note-input").addEventListener("input", (event) => {
      const el = event.target;
      el.style.height = "auto";
      el.style.height = Math.min(el.scrollHeight, 200) + "px";
    });

    $("clear-done").addEventListener("click", () => {
      const before = notes.length;
      notes = notes.filter((n) => !n.done);
      if (notes.length !== before) {
        saveNotes();
        renderNotes();
        setStatus("সম্পন্ন নোট মুছে ফেলা হয়েছে");
      }
    });

    // "সিঙ্ক" in the notes header used to mark every note as synced locally
    // (a fake success). It now opens the real cloud-sync panel instead.
    $("sync").addEventListener("click", () => {
      switchTab("sync");
      const pending = notes.filter((n) => !n.synced).length;
      setStatus(
        window.DN_SYNC && window.DN_SYNC.connected()
          ? `ক্লাউড সিঙ্ক · ${pending}টি নোট এখনো ব্যাকআপ হয়নি`
          : "ক্লাউড সিঙ্ক · আগে একটা অ্যাকাউন্ট কানেক্ট করো"
      );
    });

    for (const tab of document.querySelectorAll(".tab")) {
      tab.addEventListener("click", () => switchTab(tab.dataset.tab));
    }

    $("skill-back").addEventListener("click", closeView);

    let searchTimer = 0;
    $("search").addEventListener("input", (event) => {
      clearTimeout(searchTimer);
      const value = event.target.value;
      searchTimer = setTimeout(() => {
        skills.query = value;
        renderSkills();
      }, 90);
    });

    loadPacks().then(() => {
      if (skills.packs.length) renderSkills();
      else {
        // The list lives inside the (hidden) inside view now — surface the
        // failure there instead of appending to an invisible <ul>.
        $("skill-home").hidden = true;
        $("skill-view").hidden = false;
        $("skill-back").hidden = true;
        $("skill-view-title").textContent = "স্কিলস";
        $("skill-list").append(el("li", "muted", "নলেজ প্যাক লোড হয়নি — পেজটা একবার রিফ্রেশ করো।"));
        setStatus("নলেজ প্যাক লোড হয়নি");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
