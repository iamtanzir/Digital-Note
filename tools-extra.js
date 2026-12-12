/* Digital Note — extra offline tools
 * ---------------------------------------------------------------
 * Declarative tool specs, modelled on the tool families people use on
 * easyprotools.com. Everything runs locally in the browser (or WebView):
 * no network, no upload, no tracking.
 *
 * Shape of one tool:
 *   { cat, id, name, icon, fields: [{key, ph, rows?, type?}], actions: [{label, run(values)}] }
 * `run` receives an object of the current field values and returns text.
 */
(() => {
  "use strict";

  const NL = (s) => String(s).replace(/\r\n/g, "\n").split("\n");
  const words = (s) => (String(s).trim() ? String(s).trim().split(/\s+/) : []);
  const sentences = (s) => String(s).match(/[^.!?।\n]+[.!?।]*/g) || [];
  const uniq = (a) => [...new Set(a)];
  const n = (v, fallback = 0) => {
    const x = Number(String(v).trim());
    return Number.isFinite(x) ? x : fallback;
  };
  const text = (ph, rows = 6) => ({ key: "text", ph, rows });
  const one = (ph) => ({ key: "text", ph, type: "text" });
  const field = (key, ph, type = "text") => ({ key, ph, type });
  const area = (key, ph, rows = 6) => ({ key, ph, rows });

  const T = [];
  const add = (cat, id, name, icon, fields, actions) =>
    T.push({ cat, id, name, icon, fields, actions });

  /* ------------------------------------------------------------------ Text */
  add("Text", "x-trim-lines", "Line Trimmer", "✂️", [text("প্রতি লাইনে লেখো…")], [{ label: "ট্রিম করো", run: (v) => NL(v.text).map((l) => l.trim()).join("\n") }]);

  add("Text", "x-remove-empty-lines", "Remove Empty Lines", "🧹", [text("লাইনগুলো…")], [{ label: "খালি লাইন মুছো", run: (v) => NL(v.text).filter((l) => l.trim()).join("\n") }]);

  add("Text", "x-add-line-numbers", "Add Line Numbers", "1️⃣", [text("লাইনগুলো…")], [{ label: "নম্বর দাও", run: (v) => NL(v.text).map((l, i) => `${i + 1}. ${l}`).join("\n") }]);

  add("Text", "x-remove-line-numbers", "Remove Line Numbers", "🔢", [text("১. লাইন\n২. লাইন…")], [{ label: "নম্বর মুছো", run: (v) => NL(v.text).map((l) => l.replace(/^\s*\d+[.)\]]?\s*/, "")).join("\n") }]);

  add("Text", "x-find-replace", "Find & Replace", "🔁", [text("টেক্সট…"), field("find", "যা খুঁজবে"), field("replace", "যা বসাবে")], [{ label: "রিপ্লেস", run: (v) => v.find ? v.text.split(v.find).join(v.replace || "") : v.text }]);

  add("Text", "x-duplicate-text", "Text Duplicator", "📑", [text("টেক্সট…"), field("count", "কতবার (ডিফল্ট ২)")], [{ label: "ডুপ্লিকেট", run: (v) => Array(Math.max(1, n(v.count, 2))).fill(v.text).join("\n") }]);

  add("Text", "x-slice-text", "Text Slicer", "✂️", [text("টেক্সট…"), field("start", "শুরু (0)"), field("end", "শেষ (খালি = শেষ)")], [{ label: "কাটো", run: (v) => {
      const s = n(v.start, 0);
      const e = v.end.trim() === "" ? undefined : n(v.end);
      return v.text.slice(s, e);
    } }]);

  add("Text", "x-prefix-lines", "Add Prefix to Lines", "⬅️", [text("লাইনগুলো…"), field("prefix", "প্রিফিক্স")], [{ label: "যোগ করো", run: (v) => NL(v.text).map((l) => v.prefix + l).join("\n") }]);

  add("Text", "x-suffix-lines", "Add Suffix to Lines", "➡️", [text("লাইনগুলো…"), field("suffix", "সাফিক্স")], [{ label: "যোগ করো", run: (v) => NL(v.text).map((l) => l + v.suffix).join("\n") }]);

  add("Text", "x-word-wrap", "Word Wrap", "↩️", [text("টেক্সট…"), field("width", "সর্বোচ্চ অক্ষর/লাইন (40)")], [{ label: "র্যাপ করো", run: (v) => {
      const width = Math.max(10, n(v.width, 40));
      const out = [];
      for (const para of NL(v.text)) {
        if (!para.trim()) { out.push(""); continue; }
        let line = "";
        for (const w of words(para)) {
          if (!line) line = w;
          else if ((line + " " + w).length <= width) line += " " + w;
          else { out.push(line); line = w; }
        }
        if (line) out.push(line);
      }
      return out.join("\n");
    } }]);

  add("Text", "x-indent", "Indent Text", "➡️", [text("টেক্সট…"), field("n", "স্পেস (4)")], [{ label: "ইনডেন্ট", run: (v) => NL(v.text).map((l) => " ".repeat(Math.max(0, n(v.n, 4))) + l).join("\n") }]);

  add("Text", "x-pad-text", "Text Padding", "📐", [text("টেক্সট…"), field("len", "মোট দৈর্ঘ্য"), field("ch", "প্যাড অক্ষর (space)")], [{ label: "বাঁয়ে", run: (v) => v.text.padStart(n(v.len, 20), (v.ch || " ").slice(0, 1)) },
     { label: "ডানে", primary: false, run: (v) => v.text.padEnd(n(v.len, 20), (v.ch || " ").slice(0, 1)) }]);

  add("Text", "x-reverse-words", "Word Order Reverser", "🔄", [text("বাক্য…")], [{ label: "শব্দ উল্টাও", run: (v) => words(v.text).reverse().join(" ") },
     { label: "বাক্য উল্টাও", primary: false, run: (v) => sentences(v.text).reverse().join(" ").trim() },
     { label: "প্যারাগ্রাফ উল্টাও", primary: false, run: (v) => v.text.split(/\n\s*\n/).reverse().join("\n\n") }]);

  add("Text", "x-clean-text", "Text Cleaner", "🧼", [text("নোংরা টেক্সট…")], [{ label: "পরিষ্কার করো", run: (v) => v.text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
      .replace(/\s+/g, " ").trim() }]);

  add("Text", "x-normalize-unicode", "Unicode Normalizer", "🔡", [text("টেক্সট…")], [{ label: "NFC", run: (v) => v.text.normalize("NFC") },
     { label: "NFD", primary: false, run: (v) => v.text.normalize("NFD") },
     { label: "NFKC", primary: false, run: (v) => v.text.normalize("NFKC") }]);

  add("Text", "x-remove-punctuation", "Remove Punctuation", "🚫", [text("টেক্সট…")], [{ label: "মুছো", run: (v) => v.text.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()\[\]"'’‘“”।?]/g, "") }]);

  add("Text", "x-remove-numbers", "Remove Numbers", "🔢", [text("টেক্সট…")], [{ label: "সংখ্যা মুছো", run: (v) => v.text.replace(/[0-9০-৯]/g, "") }]);

  add("Text", "x-extract-numbers", "Extract Numbers", "🔢", [text("টেক্সট…")], [{ label: "বের করো", run: (v) => (v.text.match(/-?\d+(\.\d+)?/g) || []).join("\n") }]);

  add("Text", "x-extract-emails", "Extract Emails", "📧", [text("টেক্সট…")], [{ label: "ইমেইল বের করো", run: (v) => uniq(v.text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g) || []).join("\n") }]);

  add("Text", "x-extract-urls", "Extract URLs", "🔗", [text("টেক্সট…")], [{ label: "URL বের করো", run: (v) => uniq(v.text.match(/https?:\/\/[^\s<>"']+/g) || []).join("\n") }]);

  add("Text", "x-word-frequency", "Word Frequency", "📈", [text("টেক্সট…")], [{ label: "গণনা", run: (v) => {
      const m = new Map();
      for (const w of words(v.text.toLowerCase())) m.set(w, (m.get(w) || 0) + 1);
      return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([w, c]) => `${c} × ${w}`).join("\n");
    } }]);

  add("Text", "x-letter-frequency", "Letter Frequency", "🔠", [text("টেক্সট…")], [{ label: "গণনা", run: (v) => {
      const m = new Map();
      for (const c of v.text.toLowerCase().replace(/[^\p{L}]/gu, "")) m.set(c, (m.get(c) || 0) + 1);
      return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([c, k]) => `${c}: ${k}`).join("\n");
    } }]);

  add("Text", "x-quote", "Quote / Unquote", "❝", [text("টেক্সট…")], [{ label: "কোট করো", run: (v) => NL(v.text).map((l) => "> " + l).join("\n") },
     { label: "কোট খোলো", primary: false, run: (v) => NL(v.text).map((l) => l.replace(/^\s*>\s?/, "")).join("\n") },
     { label: "JSON string", primary: false, run: (v) => JSON.stringify(v.text) }]);

  add("Text", "x-one-line", "Join Lines into One", "↔️", [text("লাইনগুলো…"), field("sep", "জোড়া দেয়ার অক্ষর (space)")], [{ label: "জোড়া দাও", run: (v) => NL(v.text).map((l) => l.trim()).filter(Boolean).join(v.sep || " ") }]);

  add("Text", "x-split-lines", "Split Text into Lines", "↕️", [text("টেক্সট…"), field("sep", "বিভাজক (, ; |)")], [{ label: "ভাগ করো", run: (v) => {
      const sep = v.sep || ",";
      return sep === "\\n" ? NL(v.text).join("\n") : v.text.split(sep).map((s) => s.trim()).join("\n");
    } }]);

  add("Text", "x-case-alternatives", "Case Converter Plus", "🔤", [text("টেক্সট…")], [{ label: "kebab-case", run: (v) => words(v.text.toLowerCase()).join("-") },
     { label: "snake_case", primary: false, run: (v) => words(v.text.toLowerCase()).join("_") },
     { label: "CONSTANT_CASE", primary: false, run: (v) => words(v.text.toUpperCase()).join("_") },
     { label: "camelCase", primary: false, run: (v) => words(v.text.toLowerCase()).map((w, i) => i ? w[0].toUpperCase() + w.slice(1) : w).join("") },
     { label: "PascalCase", primary: false, run: (v) => words(v.text.toLowerCase()).map((w) => w[0].toUpperCase() + w.slice(1)).join("") }]);

  add("Text", "x-word-wrap-justify", "Justify Text", "📏", [text("টেক্সট…"), field("width", "প্রতি লাইনে (60)")], [{ label: "জাস্টিফাই", run: (v) => {
      const width = Math.max(20, n(v.width, 60));
      return NL(v.text).map((line) => {
        const ws = words(line);
        if (ws.length < 2 || line.length >= width) return line;
        const gap = Math.floor((width - ws.join("").length) / (ws.length - 1));
        return ws.join(" ".repeat(Math.max(1, gap)));
      }).join("\n");
    } }]);

  /* ---------------------------------------------------------------- String */
  add("String", "x-str-reverse", "String Reverser", "🔄", [one("টেক্সট…")], [{ label: "উল্টাও", run: (v) => [...v.text].reverse().join("") }]);

  add("String", "x-str-count", "Occurrence Counter", "🔢", [text("টেক্সট…"), field("find", "যা গুনবে")], [{ label: "গণনা", run: (v) => v.find ? String(v.text.split(v.find).length - 1) : "0" }]);

  add("String", "x-str-remove", "Remove Substring", "🗑️", [text("টেক্সট…"), field("remove", "যা মুছবে")], [{ label: "মুছো", run: (v) => v.text.split(v.remove).join("") }]);

  add("String", "x-str-extract", "Extract Between", "✂️", [text("টেক্সট…"), field("start", "শুরু"), field("end", "শেষ")], [{ label: "বের করো", run: (v) => {
      const a = v.text.indexOf(v.start);
      if (a < 0) throw new Error("শুরুর অংশ পাওয়া যায়নি");
      const b = v.text.indexOf(v.end, a + v.start.length);
      if (b < 0) throw new Error("শেষের অংশ পাওয়া যায়নি");
      return v.text.slice(a + v.start.length, b);
    } }]);

  add("String", "x-str-chunk", "Chunk String", "🧱", [one("টেক্সট…"), field("size", "প্রতি চাঙ্কে অক্ষর (8)")], [{ label: "চাঙ্ক করো", run: (v) => {
      const size = Math.max(1, n(v.size, 8));
      return (v.text.match(new RegExp(`.{1,${size}}`, "g")) || []).join("\n");
    } }]);

  add("String", "x-str-truncate", "Truncate String", "✂️", [one("টেক্সট…"), field("len", "সর্বোচ্চ দৈর্ঘ্য (40)")], [{ label: "কাটো", run: (v) => {
      const len = Math.max(1, n(v.len, 40));
      return v.text.length <= len ? v.text : v.text.slice(0, len) + "…";
    } }]);

  add("String", "x-str-insert", "Insert at Position", "➕", [one("টেক্সট…"), field("pos", "অবস্থান (0)"), field("ins", "যা বসাবে")], [{ label: "বসাও", run: (v) => {
      const p = Math.max(0, n(v.pos, 0));
      return v.text.slice(0, p) + v.ins + v.text.slice(p);
    } }]);

  add("String", "x-str-trim-chars", "Trim Characters", "🧽", [one("টেক্সট…"), field("chars", "যেসব অক্ষর কাটবে (space)")], [{ label: "বাঁ থেকে", run: (v) => v.text.replace(new RegExp(`^[${(v.chars || " ").replace(/[\]\\^-]/g, "\\$&")}]+`), "") },
     { label: "ডান থেকে", primary: false, run: (v) => v.text.replace(new RegExp(`[${(v.chars || " ").replace(/[\]\\^-]/g, "\\$&")}]+$`), "") },
     { label: "দুই দিক", primary: false, run: (v) => v.text.replace(new RegExp(`^[${(v.chars || " ").replace(/[\]\\^-]/g, "\\$&")}]+|[${(v.chars || " ").replace(/[\]\\^-]/g, "\\$&")}]+$`, "g"), "") }]);

  add("String", "x-str-char-codes", "Text ⇄ Char Codes", "🔣", [text("টেক্সট বা 72 101 108…")], [{ label: "কোডে", run: (v) => [...v.text].map((c) => c.codePointAt(0)).join(" ") },
     { label: "টেক্সটে", primary: false, run: (v) => v.text.split(/[\s,]+/).filter(Boolean).map((c) => String.fromCodePoint(parseInt(c, 10))).join("") }]);

  add("String", "x-str-compare", "Compare Strings", "⚖️", [field("a", "প্রথম"), field("b", "দ্বিতীয়")], [{ label: "তুলনা", run: (v) => {
      const a = v.a, b = v.b;
      const same = a === b;
      const norm = a.trim().toLowerCase() === b.trim().toLowerCase();
      return `হুবহু এক: ${same ? "হ্যাঁ" : "না"}\n(trim+lowercase) এক: ${norm ? "হ্যাঁ" : "না"}\nদৈর্ঘ্য: ${a.length} vs ${b.length}\n` +
        (same ? "" : `প্রথম ভিন্ন অবস্থান: ${[...a].findIndex((c, i) => c !== b[i])}`);
    } }]);

  add("String", "x-str-pad", "String Padding", "📐", [one("টেক্সট…"), field("len", "দৈর্ঘ্য (10)"), field("ch", "অক্ষর (0)")], [{ label: "বাঁয়ে", run: (v) => v.text.padStart(n(v.len, 10), (v.ch || "0")[0]) },
     { label: "ডানে", primary: false, run: (v) => v.text.padEnd(n(v.len, 10), (v.ch || "0")[0]) }]);

  add("String", "x-str-replace-regex", "Regex Replace", "🔁", [text("টেক্সট…"), field("pattern", "প্যাটার্ন"), field("repl", "রিপ্লেসমেন্ট"), field("flags", "ফ্ল্যাগ (g)")], [{ label: "রিপ্লেস", run: (v) => v.text.replace(new RegExp(v.pattern, v.flags || "g"), v.repl) }]);

  add("String", "x-str-case-check", "Case Inspector", "🔍", [text("টেক্সট…")], [{ label: "দেখো", run: (v) => {
      const t = v.text;
      return `UPPER: ${t === t.toUpperCase()}\nlower: ${t === t.toLowerCase()}\nmixed: ${t !== t.toUpperCase() && t !== t.toLowerCase()}\nletters: ${(t.match(/\p{L}/gu) || []).length}\ndigits: ${(t.match(/\d/g) || []).length}`;
    } }]);

  /* ------------------------------------------------------------------ List */
  add("List", "x-list-sort", "Sort List", "📊", [text("প্রতি লাইনে একটি আইটেম…")], [{ label: "A→Z", run: (v) => NL(v.text).sort((a, b) => a.localeCompare(b)).join("\n") },
     { label: "Z→A", primary: false, run: (v) => NL(v.text).sort((a, b) => b.localeCompare(a)).join("\n") },
     { label: "সংখ্যা অনুসারে", primary: false, run: (v) => NL(v.text).sort((a, b) => n(a) - n(b)).join("\n") },
     { label: "দৈর্ঘ্য অনুসারে", primary: false, run: (v) => NL(v.text).sort((a, b) => a.length - b.length).join("\n") }]);

  add("List", "x-list-unique", "Unique List", "🧹", [text("আইটেমগুলো…")], [{ label: "ইউনিক করো", run: (v) => uniq(NL(v.text)).join("\n") }]);

  add("List", "x-list-shuffle", "Shuffle List", "🔀", [text("আইটেমগুলো…")], [{ label: "শাফল", run: (v) => {
      const a = NL(v.text);
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a.join("\n");
    } }]);

  add("List", "x-list-reverse", "Reverse List", "↕️", [text("আইটেমগুলো…")], [{ label: "উল্টাও", run: (v) => NL(v.text).reverse().join("\n") }]);

  add("List", "x-list-join", "Join List", "🔗", [text("আইটেমগুলো…"), field("sep", "জোড়া দেয়ার অক্ষর (, )")], [{ label: "জোড়া", run: (v) => NL(v.text).filter((s) => s !== "").join(v.sep === undefined ? ", " : v.sep || "") }]);

  add("List", "x-list-stats", "List Statistics", "📈", [text("সংখ্যাগুলো…")], [{ label: "হিসাব", run: (v) => {
      const a = NL(v.text).map((x) => n(x)).filter((x) => Number.isFinite(x));
      const sum = a.reduce((s, x) => s + x, 0);
      const sorted = [...a].sort((x, y) => x - y);
      const med = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
      return `আইটেম: ${a.length}\nযোগফল: ${sum}\nগড়: ${(sum / a.length).toFixed(4)}\nমিডিয়ান: ${med}\nসর্বনিম্ন: ${Math.min(...a)}\nসর্বোচ্চ: ${Math.max(...a)}`;
    } }]);

  add("List", "x-list-chunk", "Chunk List", "🧱", [text("আইটেমগুলো…"), field("size", "প্রতি গ্রুপে (3)")], [{ label: "ভাগ করো", run: (v) => {
      const size = Math.max(1, n(v.size, 3));
      const a = NL(v.text);
      const out = [];
      for (let i = 0; i < a.length; i += size) out.push(a.slice(i, i + size).join(" | "));
      return out.join("\n");
    } }]);

  add("List", "x-list-set-ops", "Set Operations", "🔵", [text("প্রথম লিস্ট…"), area("second", "দ্বিতীয় লিস্ট…", 6)], [{ label: "মিল (∩)", run: (v) => NL(v.text).filter((x) => NL(v.second).includes(x)).filter((x, i, a) => a.indexOf(x) === i).join("\n") },
     { label: "একত্রে (∪)", primary: false, run: (v) => uniq([...NL(v.text), ...NL(v.second)]).join("\n") },
     { label: "শুধু প্রথম (−)", primary: false, run: (v) => NL(v.text).filter((x) => !NL(v.second).includes(x)).join("\n") }]);

  add("List", "x-list-number", "Number the List", "1️⃣", [text("আইটেমগুলো…"), field("start", "শুরু (1)")], [{ label: "নম্বর দাও", run: (v) => {
      let i = n(v.start, 1);
      return NL(v.text).map((l) => `${i++}. ${l}`).join("\n");
    } }]);

  add("List", "x-list-pick", "Pick Random Items", "🎯", [text("আইটেমগুলো…"), field("count", "কতটি (1)")], [{ label: "বাছো", run: (v) => {
      const a = NL(v.text).filter(Boolean);
      const count = Math.min(a.length, Math.max(1, n(v.count, 1)));
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a.slice(0, count).join("\n");
    } }]);

  add("List", "x-list-frequency", "Count Duplicates", "🔢", [text("আইটেমগুলো…")], [{ label: "গণনা", run: (v) => {
      const m = new Map();
      for (const l of NL(v.text)) m.set(l, (m.get(l) || 0) + 1);
      return [...m.entries()].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]).map(([l, c]) => `${c} × ${l}`).join("\n") || "কোনো ডুপ্লিকেট নেই";
    } }]);

  /* ------------------------------------------------------------------ Math */
  add("Math", "x-sum", "Sum Numbers", "➕", [text("সংখ্যাগুলো (প্রতি লাইনে বা কমা দিয়ে)…")], [{ label: "যোগফল", run: (v) => String((v.text.match(/-?\d+(\.\d+)?/g) || []).reduce((s, x) => s + Number(x), 0)) }]);

  add("Math", "x-average", "Average / Mean", "➗", [text("সংখ্যাগুলো…")], [{ label: "গড়", run: (v) => {
      const a = (v.text.match(/-?\d+(\.\d+)?/g) || []).map(Number);
      if (!a.length) throw new Error("কোনো সংখ্যা নেই");
      return (a.reduce((s, x) => s + x, 0) / a.length).toFixed(6);
    } }]);

  add("Math", "x-median", "Median", "📊", [text("সংখ্যাগুলো…")], [{ label: "মিডিয়ান", run: (v) => {
      const a = (v.text.match(/-?\d+(\.\d+)?/g) || []).map(Number).sort((x, y) => x - y);
      if (!a.length) throw new Error("কোনো সংখ্যা নেই");
      return String(a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2);
    } }]);

  add("Math", "x-gcd-lcm", "GCD & LCM", "🔢", [field("a", "প্রথম সংখ্যা"), field("b", "দ্বিতীয় সংখ্যা")], [{ label: "GCD", run: (v) => {
      let a = Math.abs(Math.trunc(n(v.a))), b = Math.abs(Math.trunc(n(v.b)));
      while (b) [a, b] = [b, a % b];
      return String(a);
    } },
     { label: "LCM", primary: false, run: (v) => {
      let a = Math.abs(Math.trunc(n(v.a))), b = Math.abs(Math.trunc(n(v.b)));
      const g = (x, y) => (y ? g(y, x % y) : x);
      return String(a && b ? (a / g(a, b)) * b : 0);
    } }]);

  add("Math", "x-factorial", "Factorial", "❗", [field("n", "n (0-170)")], [{ label: "n!", run: (v) => {
      const k = Math.trunc(n(v.n));
      if (k < 0 || k > 170) throw new Error("0 থেকে 170 দিন");
      let r = 1;
      for (let i = 2; i <= k; i++) r *= i;
      return String(r);
    } }]);

  add("Math", "x-prime-check", "Prime Checker", "🔍", [field("n", "সংখ্যা")], [{ label: "পরীক্ষা", run: (v) => {
      const k = Math.trunc(n(v.n));
      if (k < 2) return `${k} মৌলিক নয়`;
      for (let i = 2; i * i <= k; i++) if (k % i === 0) return `${k} মৌলিক নয় (${i} × ${k / i})`;
      return `${k} মৌলিক সংখ্যা ✅`;
    } }]);

  add("Math", "x-primes", "Prime List", "🔢", [field("n", "কত পর্যন্ত (100)")], [{ label: "তালিকা", run: (v) => {
      const limit = Math.max(2, Math.trunc(n(v.n, 100)));
      const sieve = new Uint8Array(limit + 1).fill(1);
      sieve[0] = sieve[1] = 0;
      for (let i = 2; i * i <= limit; i++) if (sieve[i]) for (let j = i * i; j <= limit; j += i) sieve[j] = 0;
      return sieve.reduce((acc, p, i) => (p ? acc + i + " " : acc), "").trim();
    } }]);

  add("Math", "x-fibonacci", "Fibonacci", "🌀", [field("n", "কতটি (20)")], [{ label: "তালিকা", run: (v) => {
      const count = Math.min(200, Math.max(1, Math.trunc(n(v.n, 20))));
      const out = [];
      let a = 0, b = 1;
      for (let i = 0; i < count; i++) { out.push(a); [a, b] = [b, a + b]; }
      return out.join(", ");
    } }]);

  add("Math", "x-percent-change", "Percentage Change", "📈", [field("a", "আগের মান"), field("b", "নতুন মান")], [{ label: "হিসাব", run: (v) => {
      const a = n(v.a), b = n(v.b);
      if (a === 0) throw new Error("আগের মান ০ হতে পারবে না");
      const change = ((b - a) / Math.abs(a)) * 100;
      return `${change >= 0 ? "+" : ""}${change.toFixed(4)}%`;
    } }]);

  add("Math", "x-round", "Round Numbers", "🔵", [field("n", "সংখ্যা"), field("d", "দশমিক ঘর (2)")], [{ label: "round", run: (v) => {
      const d = Math.max(0, Math.trunc(n(v.d, 2)));
      const f = 10 ** d;
      return String(Math.round(n(v.n) * f) / f);
    } },
     { label: "ceil", primary: false, run: (v) => String(Math.ceil(n(v.n))) },
     { label: "floor", primary: false, run: (v) => String(Math.floor(n(v.n))) }]);

  add("Math", "x-powers", "Powers & Roots", "√", [field("n", "সংখ্যা"), field("p", "ঘাত (2)")], [{ label: "x^y", run: (v) => String(Math.pow(n(v.n), n(v.p, 2))) },
     { label: "√x", primary: false, run: (v) => String(Math.sqrt(n(v.n))) },
     { label: "∛x", primary: false, run: (v) => String(Math.cbrt(n(v.n))) },
     { label: "log10", primary: false, run: (v) => String(Math.log10(n(v.n))) },
     { label: "ln", primary: false, run: (v) => String(Math.log(n(v.n))) }]);

  add("Math", "x-stddev", "Standard Deviation", "📉", [text("সংখ্যাগুলো…")], [{ label: "sample", run: (v) => {
      const a = (v.text.match(/-?\d+(\.\d+)?/g) || []).map(Number);
      const mean = a.reduce((s, x) => s + x, 0) / a.length;
      return Math.sqrt(a.reduce((s, x) => s + (x - mean) ** 2, 0) / Math.max(1, a.length - 1)).toFixed(6);
    } },
     { label: "population", primary: false, run: (v) => {
      const a = (v.text.match(/-?\d+(\.\d+)?/g) || []).map(Number);
      const mean = a.reduce((s, x) => s + x, 0) / a.length;
      return Math.sqrt(a.reduce((s, x) => s + (x - mean) ** 2, 0) / a.length).toFixed(6);
    } }]);

  /* ---------------------------------------------------------------- Random */
  add("Random", "x-random-hex", "Random Hex", "🎲", [field("n", "কত বাইট (8)")], [{ label: "জেনারেট", run: (v) => {
      const size = Math.min(4096, Math.max(1, n(v.n, 8)));
      const b = new Uint8Array(size);
      crypto.getRandomValues(b);
      return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
    } }]);

  add("Random", "x-random-string", "Random String", "🔡", [field("n", "দৈর্ঘ্য (16)"), field("chars", "অক্ষর সেট (A-Za-z0-9)")], [{ label: "জেনারেট", run: (v) => {
      const chars = v.chars || "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
      const out = [];
      const buf = new Uint32Array(Math.min(4096, Math.max(1, n(v.n, 16))));
      crypto.getRandomValues(buf);
      for (const x of buf) out.push(chars[x % chars.length]);
      return out.join("");
    } }]);

  add("Random", "x-coin-flip", "Coin Flip", "🪙", [field("n", "কতবার (1)")], [{ label: "ফ্লিপ", run: (v) => {
      const count = Math.min(10000, Math.max(1, n(v.n, 1)));
      const out = [];
      let heads = 0;
      for (let i = 0; i < count; i++) {
        const h = Math.random() < 0.5;
        heads += h ? 1 : 0;
        out.push(h ? "H" : "T");
      }
      return out.join(" ") + `\n\nH: ${heads} · T: ${count - heads}`;
    } }]);

  add("Random", "x-dice", "Dice Roller", "🎲", [field("count", "কতটি ডাইস (2)"), field("sides", "কত পাশা (6)")], [{ label: "রোল", run: (v) => {
      const count = Math.min(100, Math.max(1, n(v.count, 2)));
      const sides = Math.max(2, n(v.sides, 6));
      const rolls = [];
      for (let i = 0; i < count; i++) rolls.push(1 + Math.floor(Math.random() * sides));
      return rolls.join(" · ") + "\nযোগফল: " + rolls.reduce((s, x) => s + x, 0);
    } }]);

  add("Random", "x-lottery", "Lottery Numbers", "🎟️", [field("count", "কতটি সংখ্যা (6)"), field("max", "সর্বোচ্চ (49)")], [{ label: "তুলে নাও", run: (v) => {
      const count = Math.max(1, n(v.count, 6));
      const max = Math.max(count, n(v.max, 49));
      const pool = Array.from({ length: max }, (_, i) => i + 1);
      const picked = [];
      while (picked.length < count && pool.length) picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      return picked.sort((a, b) => a - b).join(", ");
    } }]);

  /* -------------------------------------------------------------- Encoding */
  add("Encoding", "x-text-hex", "Text ⇄ Hex", "🔢", [text("টেক্সট বা 48 65 6c…")], [{ label: "হেক্সে", run: (v) => [...new TextEncoder().encode(v.text)].map((b) => b.toString(16).padStart(2, "0")).join(" ") },
     { label: "টেক্সটে", primary: false, run: (v) => {
       const clean = v.text.replace(/0x/gi, "").replace(/[^0-9a-f]/gi, "");
       if (clean.length % 2) throw new Error("হেক্স ডিজিট জোড় সংখ্যায় হতে হবে");
       const bytes = new Uint8Array(clean.match(/../g).map((h) => parseInt(h, 16)));
       return new TextDecoder().decode(bytes);
     } }]);

  add("Encoding", "x-text-binary", "Text ⇄ Binary", "💾", [text("টেক্সট বা 01001000 01101001…")], [{ label: "বাইনারিতে", run: (v) => [...new TextEncoder().encode(v.text)].map((b) => b.toString(2).padStart(8, "0")).join(" ") },
     { label: "টেক্সটে", primary: false, run: (v) => {
       const bits = v.text.replace(/[^01]/g, "");
       if (bits.length % 8) throw new Error("৮-বিটের গ্রুপ হতে হবে");
       const groups = bits.match(/.{8}/g) || [];
       return new TextDecoder().decode(new Uint8Array(groups.map((b) => parseInt(b, 2))));
     } }]);

  add("Encoding", "x-text-ascii", "Text ⇄ ASCII", "🔤", [text("টেক্সট বা 72 101 108…")], [{ label: "ASCII কোডে", run: (v) => [...v.text].map((c) => c.charCodeAt(0)).join(" ") },
     { label: "ASCII থেকে", primary: false, run: (v) => v.text.split(/[\s,]+/).filter(Boolean).map((c) => String.fromCharCode(n(c))).join("") }]);

  add("Encoding", "x-text-unicode", "Text ⇄ Unicode Escape", "🈚", [text("টেক্সট বা \\u09ac…")], [{ label: "এস্কেপ", run: (v) => [...v.text].map((c) => "\\u" + c.codePointAt(0).toString(16).padStart(4, "0")).join("") },
     { label: "আনএস্কেপ", primary: false, run: (v) => v.text.replace(/\\u\{?([0-9a-f]{1,6})\}?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))) }]);

  add("Encoding", "x-utf8-bytes", "UTF-8 Byte Inspector", "🧮", [text("টেক্সট…")], [{ label: "বাইট দেখো", run: (v) => {
      const bytes = new TextEncoder().encode(v.text);
      return `অক্ষর: ${[...v.text].length}\nবাইট: ${bytes.length}\n\n` +
        [...bytes].map((b, i) => `${i.toString().padStart(3, "0")}  ${b.toString(16).padStart(2, "0")}  ${b.toString(2).padStart(8, "0")}`).join("\n");
    } }]);

  add("Encoding", "x-base32", "Base32 Encode/Decode", "🔡", [text("টেক্সট…")], [{ label: "এনকোড", run: (v) => {
      const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
      const bytes = new TextEncoder().encode(v.text);
      let bits = 0, value = 0, out = "";
      for (const b of bytes) {
        value = (value << 8) | b; bits += 8;
        while (bits >= 5) { out += A[(value >>> (bits - 5)) & 31]; bits -= 5; }
      }
      if (bits > 0) out += A[(value << (5 - bits)) & 31];
      while (out.length % 8) out += "=";
      return out;
    } },
     { label: "ডিকোড", primary: false, run: (v) => {
       const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
       const clean = v.text.toUpperCase().replace(/=+$/, "").replace(/\s/g, "");
       let bits = 0, value = 0;
       const out = [];
       for (const c of clean) {
         const idx = A.indexOf(c);
         if (idx < 0) throw new Error("অবৈধ Base32");
         value = (value << 5) | idx; bits += 5;
         if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
       }
       return new TextDecoder().decode(new Uint8Array(out));
     } }]);

  add("Encoding", "x-rot13", "ROT13 / Caesar", "🔐", [text("টেক্সট…"), field("shift", "শিফট (13)")], [{ label: "রূপান্তর", run: (v) => {
      const shift = ((n(v.shift, 13) % 26) + 26) % 26;
      return v.text.replace(/[a-z]/gi, (c) => {
        const base = c <= "Z" ? 65 : 97;
        return String.fromCharCode(((c.charCodeAt(0) - base + shift + 26) % 26) + base);
      });
    } }]);

  /* ------------------------------------------------------------------ Data */
  add("Data", "x-json-escape", "JSON Escape / Unescape", "🧩", [text("টেক্সট…")], [{ label: "এস্কেপ", run: (v) => JSON.stringify(v.text).slice(1, -1) },
     { label: "আনএস্কেপ", primary: false, run: (v) => JSON.parse('"' + v.text + '"') }]);

  add("Data", "x-json-keys", "JSON Keys / Values", "🔑", [text('{"a":1,"b":2}')], [{ label: "কীগুলো", run: (v) => Object.keys(JSON.parse(v.text)).join("\n") },
     { label: "ভ্যালুগুলো", primary: false, run: (v) => Object.values(JSON.parse(v.text)).map((x) => (typeof x === "object" ? JSON.stringify(x) : String(x))).join("\n") }]);

  add("Data", "x-ndjson", "JSON ⇄ NDJSON", "📄", [text("JSON অ্যারে বা প্রতি লাইনে একটি JSON…")], [{ label: "NDJSON", run: (v) => {
      const data = JSON.parse(v.text);
      if (!Array.isArray(data)) throw new Error("অ্যারে দিতে হবে");
      return data.map((x) => JSON.stringify(x)).join("\n");
    } },
     { label: "JSON অ্যারে", primary: false, run: (v) => JSON.stringify(NL(v.text).filter(Boolean).map((l) => JSON.parse(l)), null, 2) }]);

  add("Data", "x-delimiter", "Change Delimiter", "🔀", [text("লাইন/CSV…"), field("from", "আগের বিভাজক (,)"), field("to", "নতুন বিভাজক (;)")], [{ label: "বদলাও", run: (v) => v.text.split(v.from || ",").join(v.to || ";") }]);

  add("Data", "x-csv-to-tsv", "CSV ⇄ TSV", "📊", [text("CSV বা TSV…")], [{ label: "CSV → TSV", run: (v) => v.text.replace(/,/g, "\t") },
     { label: "TSV → CSV", primary: false, run: (v) => v.text.replace(/\t/g, ",") }]);

  add("Data", "x-columns", "Extract Column", "🗂️", [text("CSV…"), field("col", "কলাম নম্বর (1)"), field("sep", "বিভাজক (,)")], [{ label: "কলাম নাও", run: (v) => {
      const col = Math.max(0, n(v.col, 1) - 1);
      const sep = v.sep || ",";
      return NL(v.text).map((l) => (l.split(sep)[col] || "").trim()).join("\n");
    } }]);

  add("Data", "x-dedupe-csv", "Dedupe CSV Rows", "🧹", [text("CSV…")], [{ label: "ডুপ্লিকেট সারি মুছো", run: (v) => uniq(NL(v.text)).join("\n") }]);

  add("Data", "x-transpose", "Transpose Table", "🔃", [text("ট্যাব-বিভাজিত টেবিল…")], [{ label: "ট্রান্সপোজ", run: (v) => {
      const rows = NL(v.text).map((l) => l.split("\t"));
      const width = Math.max(...rows.map((r) => r.length));
      return Array.from({ length: width }, (_, c) => rows.map((r) => r[c] || "").join("\t")).join("\n");
    } }]);

  /* ------------------------------------------------------------------- Web */
  add("Web", "x-html-escape", "HTML Escape / Unescape", "🌐", [text("টেক্সট বা &lt;html&gt;…")], [{ label: "এস্কেপ", run: (v) => v.text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;") },
     { label: "আনএস্কেপ", primary: false, run: (v) => {
       const d = document.createElement("textarea");
       d.innerHTML = v.text;
       return d.value;
     } }]);

  add("Web", "x-meta-tags", "Meta Tag Generator", "🏷️", [field("title", "পেজ টাইটেল"), field("desc", "ডেসক্রিপশন"), field("url", "URL")], [{ label: "বানাও", run: (v) =>
      `<title>${v.title}</title>\n<meta name="description" content="${v.desc}" />\n<meta property="og:title" content="${v.title}" />\n<meta property="og:description" content="${v.desc}" />\n<meta property="og:url" content="${v.url}" />\n<meta property="og:type" content="website" />\n<meta name="twitter:card" content="summary_large_image" />` }]);

  add("Web", "x-robots", "robots.txt Generator", "🤖", [one("Sitemap URL (ঐচ্ছিক)")], [{ label: "বানাও", run: (v) => `User-agent: *\nAllow: /\n${v.text ? "Sitemap: " + v.text : ""}`.trim() },
     { label: "সব ব্লক", primary: false, run: () => "User-agent: *\nDisallow: /" }]);

  add("Web", "x-url-parts", "URL Parser", "🔗", [one("https://example.com/path?a=1")], [{ label: "ভাগ করো", run: (v) => {
      const u = new URL(v.text);
      return `protocol: ${u.protocol}\nhost: ${u.host}\npath: ${u.pathname}\nquery: ${u.search}\nhash: ${u.hash}\n` +
        [...u.searchParams.entries()].map(([k, val]) => `  ${k} = ${val}`).join("\n");
    } }]);

  add("Web", "x-query-builder", "Query String Builder", "🧷", [text("key=value প্রতি লাইনে…")], [{ label: "এনকোড", run: (v) => {
      const p = new URLSearchParams();
      for (const line of NL(v.text).filter(Boolean)) {
        const i = line.indexOf("=");
        if (i < 0) p.append(line.trim(), "");
        else p.append(line.slice(0, i).trim(), line.slice(i + 1).trim());
      }
      return "?" + p.toString();
    } }]);

  add("Web", "x-slug-plus", "URL Slug Plus", "🔗", [one("শিরোনাম…")], [{ label: "বানাও", run: (v) => v.text.toLowerCase().normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "") }]);

  /* ------------------------------------------------------------------ Time */
  add("Time", "x-seconds-hms", "Seconds ⇄ h:m:s", "⏱️", [one("সেকেন্ড বা 1:02:03")], [{ label: "h:m:s", run: (v) => {
      let s = Math.max(0, Math.trunc(n(v.text)));
      const h = Math.floor(s / 3600); s %= 3600;
      const m = Math.floor(s / 60);
      return `${h}:${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    } },
     { label: "সেকেন্ড", primary: false, run: (v) => {
       const p = v.text.split(":").map(Number);
       while (p.length < 3) p.unshift(0);
       return String(p[0] * 3600 + p[1] * 60 + p[2]);
     } }]);

  add("Time", "x-date-diff", "Date Difference", "📅", [field("a", "শুরুর তারিখ (2026-01-01)"), field("b", "শেষের তারিখ (2026-12-31)")], [{ label: "হিসাব", run: (v) => {
      const a = new Date(v.a), b = new Date(v.b);
      if (isNaN(a) || isNaN(b)) throw new Error("তারিখ বুঝতে পারিনি");
      const days = Math.round((b - a) / 86400000);
      return `${Math.abs(days)} দিন\n${(Math.abs(days) / 7).toFixed(2)} সপ্তাহ\n${(Math.abs(days) / 30.44).toFixed(2)} মাস\n${(Math.abs(days) / 365.25).toFixed(2)} বছর`;
    } }]);

  add("Time", "x-add-days", "Add / Subtract Days", "➕", [one("তারিখ (2026-01-01)"), field("days", "দিন (±30)")], [{ label: "হিসাব", run: (v) => {
      const d = new Date(v.text);
      if (isNaN(d)) throw new Error("তারিখ বুঝতে পারিনি");
      d.setDate(d.getDate() + Math.trunc(n(v.days)));
      return d.toISOString().slice(0, 10);
    } }]);

  add("Time", "x-weekday", "Weekday Finder", "🗓️", [one("তারিখ (2026-01-01)")], [{ label: "দিন", run: (v) => {
      const d = new Date(v.text);
      if (isNaN(d)) throw new Error("তারিখ বুঝতে পারিনি");
      return ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"][d.getDay()] + ` (${d.toISOString().slice(0, 10)})`;
    } }]);

  add("Time", "x-unix-now", "Unix Clock", "🕒", [one("(খালি রাখো)")], [{ label: "এখন", run: () => {
      const d = new Date();
      return `Unix (s): ${Math.floor(d.getTime() / 1000)}\nUnix (ms): ${d.getTime()}\nISO: ${d.toISOString()}\nLocal: ${d.toString()}`;
    } }]);

  /* ----------------------------------------------------------- Calculators */
  add("Calculators", "x-simple-interest", "Simple Interest", "🏦", [field("p", "আসল (10000)"), field("r", "বার্ষিক হার % (8)"), field("t", "বছর (3)")], [{ label: "হিসাব", run: (v) => {
      const p = n(v.p), r = n(v.r), t = n(v.t);
      const interest = (p * r * t) / 100;
      return `সুদ: ${interest.toFixed(2)}\nমোট: ${(p + interest).toFixed(2)}`;
    } }]);

  add("Calculators", "x-vat", "VAT / Tax Calculator", "🧾", [field("amount", "পরিমাণ"), field("rate", "হার % (15)")], [{ label: "যোগ করো", run: (v) => {
      const amt = n(v.amount), rate = n(v.rate, 15);
      return `ট্যাক্স: ${(amt * rate / 100).toFixed(2)}\nমোট: ${(amt * (1 + rate / 100)).toFixed(2)}`;
    } },
     { label: "বাদ দাও", primary: false, run: (v) => {
       const amt = n(v.amount), rate = n(v.rate, 15);
       return `আসল: ${(amt / (1 + rate / 100)).toFixed(2)}\nট্যাক্স: ${(amt - amt / (1 + rate / 100)).toFixed(2)}`;
     } }]);

  add("Calculators", "x-markup", "Markup / Margin", "🏷️", [field("cost", "কেনা দাম"), field("price", "বিক্রয় দাম")], [{ label: "হিসাব", run: (v) => {
      const cost = n(v.cost), price = n(v.price);
      const profit = price - cost;
      return `লাভ: ${profit.toFixed(2)}\nমার্কআপ: ${cost ? ((profit / cost) * 100).toFixed(2) : "—"}%\nমার্জিন: ${price ? ((profit / price) * 100).toFixed(2) : "—"}%`;
    } }]);

  add("Calculators", "x-bmr", "BMR / Daily Calories", "🔥", [field("w", "ওজন (kg)"), field("h", "উচ্চতা (cm)"), field("a", "বয়স"), field("g", "লিঙ্গ (m/f)")], [{ label: "হিসাব", run: (v) => {
      const w = n(v.w), h = n(v.h), a = n(v.a);
      const male = String(v.g).toLowerCase().startsWith("m");
      const bmr = 10 * w + 6.25 * h - 5 * a + (male ? 5 : -161);
      return `BMR: ${bmr.toFixed(0)} kcal/day\n` +
        `বিশ্রাম: ${(bmr * 1.2).toFixed(0)}\nহালকা: ${(bmr * 1.375).toFixed(0)}\nমাঝারি: ${(bmr * 1.55).toFixed(0)}\nবেশি: ${(bmr * 1.725).toFixed(0)}`;
    } }]);

  add("Calculators", "x-water", "Daily Water Intake", "💧", [field("w", "ওজন (kg)"), field("ex", "ব্যায়ামের মিনিট (0)")], [{ label: "হিসাব", run: (v) => {
      const ml = n(v.w) * 35 + (n(v.ex) / 30) * 350;
      return `${(ml / 1000).toFixed(2)} লিটার/দিন\nপ্রায় ${Math.round(ml / 250)} গ্লাস (২৫০ মি.লি.)`;
    } }]);

  add("Calculators", "x-fuel", "Fuel Cost", "⛽", [field("km", "দূরত্ব (km)"), field("mileage", "মাইলেজ (km/l)"), field("price", "দাম/লিটার")], [{ label: "হিসাব", run: (v) => {
      const km = n(v.km), mil = n(v.mileage, 12), price = n(v.price);
      const litres = km / mil;
      return `প্রয়োজন: ${litres.toFixed(2)} লিটার\nখরচ: ${(litres * price).toFixed(2)}`;
    } }]);

  add("Calculators", "x-loan", "Loan Payoff", "🏦", [field("p", "ঋণ"), field("r", "বার্ষিক হার %"), field("months", "মাস (60)")], [{ label: "হিসাব", run: (v) => {
      const p = n(v.p), r = n(v.r) / 1200, months = Math.max(1, n(v.months, 60));
      const emi = r ? (p * r * (1 + r) ** months) / ((1 + r) ** months - 1) : p / months;
      return `মাসিক কিস্তি: ${emi.toFixed(2)}\nমোট পরিশোধ: ${(emi * months).toFixed(2)}\nসুদ: ${(emi * months - p).toFixed(2)}`;
    } }]);

  /* ------------------------------------------------------ Developer extras */
  add("Developer", "x-uuid-validate", "UUID Validator", "🆔", [one("UUID…")], [{ label: "যাচাই", run: (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v.text.trim())
      ? "✅ বৈধ UUID" : "❌ অবৈধ UUID" }]);

  add("Developer", "x-hex-dump", "Hex Dump", "🧱", [text("টেক্সট…")], [{ label: "ডাম্প", run: (v) => {
      const bytes = [...new TextEncoder().encode(v.text)];
      const lines = [];
      for (let i = 0; i < bytes.length; i += 16) {
        const chunk = bytes.slice(i, i + 16);
        const hex = chunk.map((b) => b.toString(16).padStart(2, "0")).join(" ");
        const ascii = chunk.map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : ".")).join("");
        lines.push(`${i.toString(16).padStart(8, "0")}  ${hex.padEnd(47)}  ${ascii}`);
      }
      return lines.join("\n");
    } }]);

  add("Developer", "x-base64url", "Base64 URL-safe", "🔗", [text("টেক্সট…")], [{ label: "এনকোড", run: (v) => btoa(String.fromCharCode(...new TextEncoder().encode(v.text))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") },
     { label: "ডিকোড", primary: false, run: (v) => {
       const b64 = v.text.replace(/-/g, "+").replace(/_/g, "/");
       const bin = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, "="));
       return new TextDecoder().decode(new Uint8Array([...bin].map((c) => c.charCodeAt(0))));
     } }]);

  add("Developer", "x-cron", "Cron Explainer", "⏰", [one("* * * * *")], [{ label: "ব্যাখ্যা", run: (v) => {
      const p = v.text.trim().split(/\s+/);
      if (p.length !== 5) throw new Error("৫টি ফিল্ড দাও: মিনিট ঘণ্টা দিন মাস বার");
      const names = ["মিনিট", "ঘণ্টা", "দিন", "মাস", "সপ্তাহের দিন"];
      return p.map((x, i) => `${names[i]}: ${x === "*" ? "প্রতি" : x}`);
    } }]);

  add("Developer", "x-diff-lines", "Line Diff Checker", "🔍", [text("আগের টেক্সট…"), area("second", "নতুন টেক্সট…", 6)], [{ label: "তুলনা", run: (v) => {
      const a = NL(v.text), b = NL(v.second);
      const out = [];
      const max = Math.max(a.length, b.length);
      for (let i = 0; i < max; i++) {
        if (a[i] === b[i]) out.push("  " + (a[i] ?? ""));
        else out.push("- " + (a[i] ?? "") + "\n+ " + (b[i] ?? ""));
      }
      return out.join("\n");
    } }]);

  window.DN_EXTRA_TOOLS = T;
})();
