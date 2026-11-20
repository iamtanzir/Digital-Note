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

  /* ------------------------------------------------------------ tools */

  const TOOLS = [
    { id: "json", name: "JSON ফরম্যাট / ভ্যালিডেট", icon: "🧩" },
    { id: "base64", name: "Base64 এনকোড / ডিকোড", icon: "🔤" },
    { id: "url", name: "URL এনকোড / ডিকোড", icon: "🔗" },
    { id: "base", name: "সংখ্যার বেস রূপান্তর", icon: "🔢" },
    { id: "unit", name: "ইউনিট রূপান্তর", icon: "📏" },
    { id: "color", name: "কালার রূপান্তর", icon: "🎨" },
    { id: "password", name: "পাসওয়ার্ড জেনারেটর", icon: "🔐" },
    { id: "uuid", name: "UUID জেনারেটর", icon: "🆔" },
    { id: "counter", name: "শব্দ / অক্ষর কাউন্টার", icon: "📊" },
    { id: "regex", name: "Regex টেস্টার", icon: "🔍" },
    { id: "timestamp", name: "টাইমস্ট্যাম্প ↔ তারিখ", icon: "⏱️" },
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

  function renderTools() {
    const select = $("tool-select");
    if (!select.options.length) {
      for (const t of TOOLS) {
        const opt = document.createElement("option");
        opt.value = t.id;
        opt.textContent = t.icon + " " + t.name;
        select.append(opt);
      }
      select.value = toolsState.active;
      select.addEventListener("change", () => {
        toolsState.active = select.value;
        renderToolArea();
      });
    }
    $("tool-count").textContent = String(TOOLS.length);
    renderToolArea();
  }

  function renderToolArea() {
    const area = $("tool-area");
    area.textContent = "";
    const fn = TOOL_RENDERERS[toolsState.active];
    if (fn) area.append(fn());
  }

  const TOOL_RENDERERS = {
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
  };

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
      const n = parseInt(input.value.trim(), 10);
      if (isNaN(n)) { out.textContent = "❌ সংখ্যা দাও"; out.classList.add("is-error"); return; }
      out.textContent = "দশমিক: " + n + "\\nহেক্স: 0x" + n.toString(16).toUpperCase() + "\\nবাইনারি: 0b" + n.toString(2) + "\\nঅক্টাল: 0o" + n.toString(8);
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
      out.textContent = "HEX: #" + m[1].toUpperCase() + "\\nRGB: rgb(" + r + ", " + g + ", " + b + ")\\nHSL: hsl(" + Math.round(h) + ", " + Math.round(s * 100) + "%, " + Math.round(l * 100) + "%)";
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
      let p = "";
      const arr = new Uint32Array(n);
      crypto.getRandomValues(arr);
      for (let i = 0; i < n; i++) p += chars[arr[i] % chars.length];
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
      const words = t.trim() ? t.trim().split(/\\s+/).length : 0;
      const chars = t.length;
      const lines = t ? t.split("\\n").length : 0;
      const sentences = t.trim() ? (t.match(/[.!?।]+/g) || []).length : 0;
      out.textContent = "শব্দ: " + words + "\\nঅক্ষর: " + chars + "\\nলাইন: " + lines + "\\nবাক্য: " + sentences;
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
        out.textContent = matches.length + "টি মিল\\n" + matches.map(m => m[0]).join("\\n");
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
        out.textContent = d.toString() + "\\nISO: " + d.toISOString();
      } else {
        const t = Date.parse(v);
        if (isNaN(t)) { out.textContent = "❌ বুঝতে পারিনি"; out.classList.add("is-error"); return; }
        out.textContent = "Unix (s): " + Math.floor(t / 1000) + "\\nUnix (ms): " + t;
      }
      out.classList.remove("is-error");
    });
    return toolCard(el("h3", "", "টাইমস্ট্যাম্প ↔ তারিখ"), input, btn, out);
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
    $("panel-tools").hidden = name !== "tools";
    $("panel-download").hidden = name !== "download";

    if (name === "notes") setStatus("নোট মোড · সব ডেটা অফলাইনে সংরক্ষিত");
    else if (name === "skills") setStatus("স্কিলস মোড · Excel / গণিত / রসায়ন");
    else if (name === "tools") setStatus("টুলস মোড · অফলাইন ডেভেলপার টুলস");
    else setStatus("ডাউনলোড · তোমার ডিভাইস অনুযায়ী ফাইল");

    if (name === "skills" && skills.packs.length) renderSkills();
    if (name === "tools") renderTools();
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
