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
      file: "DigitalNote-Windows-x64.exe",
      size: "3.8 MB",
      hint: "ডাবল-ক্লিক করো। SmartScreen সতর্কতা দেখালে More info → Run anyway।",
    },
    {
      key: "macos",
      label: "macOS (Intel + Apple Silicon)",
      file: "DigitalNote-macOS-universal",
      size: "8.8 MB",
      hint: "প্রথমবার right-click → Open, অথবা টার্মিনালে chmod +x করে চালাও।",
    },
    {
      key: "linux",
      label: "Linux (64-bit)",
      file: "DigitalNote-Linux-x64",
      size: "9.7 MB",
      hint: "chmod +x DigitalNote-Linux-x64 && ./DigitalNote-Linux-x64",
    },
    {
      key: "android",
      label: "Android (APK)",
      file: "DigitalNote-Android.apk",
      size: "3.9 MB",
      hint: "অজানা সোর্স থেকে ইনস্টলের অনুমতি দিয়ে ইনস্টল করো।",
    },
    {
      key: "ios",
      label: "iPhone / iPad",
      file: "DigitalNote-iOS-unsigned.ipa",
      size: "1.4 MB",
      hint: "সাইন করা দরকার (Sideloadly/AltStore)। অথবা সাফারিতে এই সাইটটাই Add to Home Screen করো — সবচেয়ে সহজ।",
    },
  ];
  const PACKS = [
    { file: "excel_formulas.json", icon: "📊" },
    { file: "math.json", icon: "🧮" },
    { file: "chemistry.json", icon: "🧪" },
    { file: "physics.json", icon: "⚛️" },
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

  const platformLabel = () => {
    const ua = navigator.userAgent;
    if (/Android/i.test(ua)) return "Android";
    if (/iPhone|iPad|iPod/i.test(ua)) return "iOS";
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
      $("dl-sub").textContent = `${match.file} · ${match.size} — ${match.hint}`;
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
      info.append(
        el("strong", "", platform.label),
        el("small", "", `${platform.file} · ${platform.size}`)
      );

      const link = el("a", "ghost", "ডাউনলোড");
      link.href = RELEASES + platform.file;
      link.rel = "noopener";

      li.append(info, link);
      list.append(li);
    }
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

  /* ------------------------------------------------------------ notes */

  let notes = loadNotes();

  function loadNotes() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveNotes() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch (_) {
      setStatus("সেভ করা যায়নি — ব্রাউজার স্টোরেজ বন্ধ থাকতে পারে");
    }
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
        saveNotes();
        renderNotes();
      });

      const body = el("div", "note-body");
      body.append(
        el("span", "note-text", note.text),
        el("span", "note-meta", `${note.created || today()} · ${note.synced ? "সিঙ্ক" : "শুধু ডিভাইসে"}`)
      );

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

      li.append(check, body, del);
      list.append(li);
    }

    $("count").textContent = String(notes.length);
    $("empty").hidden = notes.length > 0;
  }

  function addNote(text) {
    const value = text.trim();
    if (!value) return false;

    notes.unshift({
      id: Date.now(),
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

  const skills = {
    packs: [],
    pack: 0,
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
          return { ...pack, icon: pack.icon || meta.icon };
        } catch (_) {
          return null;
        }
      })
    );

    skills.packs = loaded.filter(Boolean);
  }

  function currentPack() {
    return skills.packs[skills.pack] || null;
  }

  function filteredEntries() {
    const pack = currentPack();
    if (!pack) return [];

    const query = skills.query.trim().toLowerCase();
    return (pack.entries || []).filter((entry) => {
      const categoryOk = !skills.category || entry.category === skills.category;
      if (!categoryOk) return false;
      if (!query) return true;
      return (
        entry.title.toLowerCase().includes(query) ||
        (entry.syntax || "").toLowerCase().includes(query) ||
        (entry.description || "").toLowerCase().includes(query) ||
        (entry.tags || []).some((tag) => tag.toLowerCase().includes(query))
      );
    });
  }

  function renderPacks() {
    const box = $("packs");
    box.textContent = "";

    skills.packs.forEach((pack, index) => {
      const button = el("button", "pack" + (index === skills.pack ? " is-active" : ""), `${pack.icon} ${pack.name}`);
      button.type = "button";
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", index === skills.pack ? "true" : "false");
      button.addEventListener("click", () => {
        skills.pack = index;
        skills.query = "";
        skills.category = null;
        skills.selected = null;
        $("search").value = "";
        renderSkills();
      });
      box.append(button);
    });
  }

  function renderCategories() {
    const pack = currentPack();
    const box = $("cats");
    box.textContent = "";
    if (!pack) return;

    const categories = [...new Set((pack.entries || []).map((e) => e.category))].sort();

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

    for (const entry of entries) {
      const li = document.createElement("li");
      const button = el("button", "skill-item" + (entry.id === skills.selected ? " is-active" : ""));
      button.type = "button";
      button.append(el("span", "", entry.title), el("small", "", entry.category));
      button.addEventListener("click", () => {
        skills.selected = entry.id;
        renderSkills();
      });
      li.append(button);
      list.append(li);
    }
  }

  function renderDetail(entries) {
    const box = $("skill-detail");
    box.textContent = "";

    const entry = entries.find((e) => e.id === skills.selected);
    if (!entry) {
      box.append(el("p", "muted", "বামে থেকে একটি এন্ট্রি বাছো।"));
      return;
    }

    box.append(el("h3", "", entry.title), el("p", "cat-name", entry.category));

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
    renderPacks();
    renderCategories();

    const entries = filteredEntries();
    if (!entries.some((e) => e.id === skills.selected)) {
      skills.selected = entries.length ? entries[0].id : null;
    }

    $("result-count").textContent = `${entries.length} টি এন্ট্রি পাওয়া গেছে`;
    renderSkillList(entries);
    renderDetail(entries);
  }

  /* ------------------------------------------------------------ wiring */

  function switchTab(name) {
    for (const tab of document.querySelectorAll(".tab")) {
      const active = tab.dataset.tab === name;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    }

    $("panel-notes").hidden = name !== "notes";
    $("panel-skills").hidden = name !== "skills";
    $("panel-download").hidden = name !== "download";

    if (name === "notes") setStatus("নোট মোড · সব ডেটা অফলাইনে সংরক্ষিত");
    else if (name === "skills") setStatus("স্কিলস মোড · Excel / গণিত / রসায়ন");
    else setStatus("ডাউনলোড · তোমার ডিভাইস অনুযায়ী ফাইল");

    if (name === "skills" && skills.packs.length) renderSkills();
    if (name === "download") renderDownloads();
  }

  function init() {
    $("platform").textContent = platformLabel();
    renderNotes();
    renderDownloads();
    wireInstallPrompt();

    $("note-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const input = $("note-input");
      if (addNote(input.value)) input.value = "";
      input.focus();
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

    $("sync").addEventListener("click", () => {
      const pending = notes.filter((n) => !n.synced).length;
      for (const note of notes) note.synced = true;
      saveNotes();
      renderNotes();
      setStatus(`✅ ${pending}টি নোট সিঙ্ক হয়েছে (simulated)`);
    });

    for (const tab of document.querySelectorAll(".tab")) {
      tab.addEventListener("click", () => switchTab(tab.dataset.tab));
    }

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
      else $("skill-detail").append(el("p", "muted", "নলেজ প্যাক লোড হয়নি।"));
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
