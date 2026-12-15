/* Digital Note — offline scientific calculator
 * ---------------------------------------------------------------
 * A real expression engine (tokenizer → recursive-descent parser → AST
 * evaluator), not eval(). It supports the same operations a physical
 * scientific calculator exposes:
 *
 *   +  −  ×  ÷  ^  ( )  %  !  ±
 *   sin cos tan  asin acos atan  sinh cosh tanh
 *   ln log  √  x²  x³  |x|  π  e  Ans
 *   DEG / RAD angle mode, memory (MC MR M+ M− MS), history
 *
 * Percent follows calculator convention: `200 + 10 %` is 220, while a
 * standalone `50 %` is 0.5. Everything runs locally — no network, no eval.
 *
 * Exposes `window.DNCalc = { init }`. init() is idempotent, so app.js can
 * call it whenever the tab is opened.
 */
(function () {
  "use strict";

  const STORE_KEY = "dn_calc_v1";
  const FUNCTIONS = {
    sin: (x) => Math.sin(x),
    cos: (x) => Math.cos(x),
    tan: (x) => Math.tan(x),
    asin: (x) => Math.asin(x),
    acos: (x) => Math.acos(x),
    atan: (x) => Math.atan(x),
    sinh: (x) => Math.sinh(x),
    cosh: (x) => Math.cosh(x),
    tanh: (x) => Math.tanh(x),
    asinh: (x) => Math.asinh(x),
    acosh: (x) => Math.acosh(x),
    atanh: (x) => Math.atanh(x),
    ln: (x) => Math.log(x),
    log: (x) => Math.log10(x),
    log10: (x) => Math.log10(x),
    log2: (x) => Math.log2(x),
    sqrt: (x) => Math.sqrt(x),
    cbrt: (x) => Math.cbrt(x),
    abs: (x) => Math.abs(x),
    exp: (x) => Math.exp(x),
    floor: (x) => Math.floor(x),
    ceil: (x) => Math.ceil(x),
    round: (x) => Math.round(x),
    sign: (x) => Math.sign(x),
  };
  // Trig functions receive radians internally; the angle mode converts first.
  const TRIG = new Set(["sin", "cos", "tan"]);
  const ATRIG = new Set(["asin", "acos", "atan"]);
  const HYPER = new Set(["sinh", "cosh", "tanh", "asinh", "acosh", "atanh"]);

  const CONSTANTS = { "π": Math.PI, pi: Math.PI, e: Math.E };

  /* ------------------------------------------------------------------ token */

  class CalcError extends Error {}

  function createNumber(raw) {
    const value = Number(raw);
    if (!Number.isFinite(value)) throw new CalcError("সংখ্যাটা বোঝা যাচ্ছে না");
    return { type: "num", value };
  }

  function tokenize(source) {
    const src = String(source)
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/−|–|—/g, "-");
    const tokens = [];
    let i = 0;

    while (i < src.length) {
      const ch = src[i];
      if (ch === " " || ch === "\t" || ch === "\n" || ch === ",") {
        i += 1;
        continue;
      }

      // A number may carry an uppercase exponent: 1.5E3. Lower-case `e` is
      // Euler's constant. (Typed/pasted expressions can use E notation even
      // though there is no EXP key — xʸ followed by an exponent covers it.)
      if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(src[i + 1] || ""))) {
        const match = /^(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?/.exec(src.slice(i));
        if (!match) throw new CalcError("সংখ্যাটা বোঝা যাচ্ছে না");
        tokens.push(createNumber(match[0]));
        i += match[0].length;
        continue;
      }

      if (ch === "π" || ch === "√") {
        tokens.push({ type: "ident", name: ch === "√" ? "sqrt" : "π" });
        i += 1;
        continue;
      }

      if (/[A-Za-z]/.test(ch)) {
        const match = /^[A-Za-z]+/.exec(src.slice(i));
        tokens.push({ type: "ident", name: match[0].toLowerCase() });
        i += match[0].length;
        continue;
      }

      if ("+-*/^".includes(ch)) {
        tokens.push({ type: "op", op: ch });
        i += 1;
        continue;
      }
      if (ch === "(") {
        tokens.push({ type: "lparen" });
        i += 1;
        continue;
      }
      if (ch === ")") {
        tokens.push({ type: "rparen" });
        i += 1;
        continue;
      }
      if (ch === "!") {
        tokens.push({ type: "fact" });
        i += 1;
        continue;
      }
      if (ch === "%") {
        tokens.push({ type: "percent" });
        i += 1;
        continue;
      }

      throw new CalcError(`অচেনা চিহ্ন: ${ch}`);
    }

    // Implicit multiplication: 2π, 2(3+4), (2)(3), 2sin(30), 3!2, 50%2.
    const startsValue = (t) =>
      t.type === "num" ||
      t.type === "lparen" ||
      (t.type === "ident" && (t.name in FUNCTIONS || t.name in CONSTANTS));
    const endsValue = (t) =>
      t.type === "num" ||
      t.type === "rparen" ||
      t.type === "fact" ||
      t.type === "percent" ||
      (t.type === "ident" && t.name in CONSTANTS);

    const out = [];
    for (const token of tokens) {
      const prev = out[out.length - 1];
      if (prev && startsValue(token) && endsValue(prev)) {
        out.push({ type: "op", op: "*" });
      }
      out.push(token);
    }
    return out;
  }

  /* ----------------------------------------------------------------- parser */

  function parse(tokens) {
    let at = 0;

    const peek = () => tokens[at];
    const take = () => tokens[at++];
    const expect = (type) => {
      const token = take();
      if (!token || token.type !== type) {
        throw new CalcError("বন্ধনী বা চিহ্ন ঠিক নেই");
      }
      return token;
    };

    function expression() {
      return addSub();
    }

    function addSub() {
      let node = mulDiv();
      while (peek() && peek().type === "op" && (peek().op === "+" || peek().op === "-")) {
        const op = take().op;
        node = { type: "bin", op, left: node, right: mulDiv() };
      }
      return node;
    }

    function mulDiv() {
      let node = unary();
      while (peek() && peek().type === "op" && (peek().op === "*" || peek().op === "/")) {
        const op = take().op;
        node = { type: "bin", op, left: node, right: unary() };
      }
      return node;
    }

    function unary() {
      const token = peek();
      if (token && token.type === "op" && (token.op === "+" || token.op === "-")) {
        take();
        return { type: "unary", op: token.op, arg: unary() };
      }
      return power();
    }

    function power() {
      const base = postfix();
      if (peek() && peek().type === "op" && peek().op === "^") {
        take();
        // Right-associative, and the exponent may be signed: 2^-3, 2^3^2.
        return { type: "bin", op: "^", left: base, right: unary() };
      }
      return base;
    }

    function postfix() {
      let node = primary();
      for (;;) {
        const token = peek();
        if (!token) return node;
        if (token.type === "fact") {
          take();
          node = { type: "fact", arg: node };
        } else if (token.type === "percent") {
          take();
          node = { type: "percent", arg: node };
        } else {
          return node;
        }
      }
    }

    function primary() {
      const token = take();
      if (!token) throw new CalcError("সমীকরণ অসম্পূর্ণ");
      if (token.type === "num") return token;
      if (token.type === "lparen") {
        const node = expression();
        expect("rparen");
        return node;
      }
      if (token.type === "ident") {
        const name = token.name;
        if (name in CONSTANTS) return { type: "const", name };
        if (name === "pi") return { type: "const", name: "π" };
        if (!(name in FUNCTIONS)) throw new CalcError(`অজানা ফাংশন: ${name}`);
        // A function takes a parenthesised argument. `√9` also works because
        // the √ key inserts `√(`, but accept a bare unary for convenience.
        if (peek() && peek().type === "lparen") {
          take();
          const arg = expression();
          expect("rparen");
          return { type: "call", name, arg };
        }
        return { type: "call", name, arg: unary() };
      }
      throw new CalcError("সমীকরণ ঠিক নেই");
    }

    const node = expression();
    if (at < tokens.length) throw new CalcError("অতিরিক্ত চিহ্ন");
    return node;
  }

  /* ------------------------------------------------------------- evaluation */

  function factorial(value) {
    if (!Number.isInteger(value) || value < 0) {
      throw new CalcError("n! শুধু ০ বা ধনাত্মক পূর্ণসংখ্যায় চলে");
    }
    if (value > 170) throw new CalcError("সংখ্যাটা n! এর জন্য অনেক বড়");
    let result = 1;
    for (let i = 2; i <= value; i += 1) result *= i;
    return result;
  }

  function evaluateNode(node, mode) {
    switch (node.type) {
      case "num":
        return node.value;
      case "const":
        return CONSTANTS[node.name];
      case "unary": {
        const value = evaluateNode(node.arg, mode);
        return node.op === "-" ? -value : value;
      }
      case "percent":
        // Standalone percent is the usual /100. Context-sensitive handling for
        // + − × ÷ happens in the binary branches below.
        return evaluateNode(node.arg, mode) / 100;
      case "fact":
        return factorial(evaluateNode(node.arg, mode));
      case "bin": {
        const op = node.op;
        const left = evaluateNode(node.left, mode);

        if (op === "+" || op === "-") {
          if (node.right.type === "percent") {
            const pct = evaluateNode(node.right.arg, mode) / 100;
            const delta = left * pct;
            return op === "+" ? left + delta : left - delta;
          }
          const right = evaluateNode(node.right, mode);
          return op === "+" ? left + right : left - right;
        }
        if (op === "*" || op === "/") {
          const right =
            node.right.type === "percent"
              ? evaluateNode(node.right.arg, mode) / 100
              : evaluateNode(node.right, mode);
          if (op === "/") {
            if (right === 0) throw new CalcError("শূন্য দিয়ে ভাগ করা যায় না");
            return left / right;
          }
          return left * right;
        }
        if (op === "^") {
          const right = evaluateNode(node.right, mode);
          const result = Math.pow(left, right);
          if (Number.isNaN(result)) {
            throw new CalcError("এই ঘাতের মান বাস্তব সংখ্যায় নেই");
          }
          return result;
        }
        throw new CalcError("অজানা অপারেটর");
      }
      case "call": {
        const fn = FUNCTIONS[node.name];
        let arg = evaluateNode(node.arg, mode);
        if (TRIG.has(node.name)) {
          if (mode === "DEG") {
            // tan(90°) is undefined, not 1.6e16. Say so instead of printing a
            // number that would look like a valid result.
            if (node.name === "tan") {
              const normalized = ((arg % 180) + 180) % 180;
              if (Math.abs(normalized - 90) < 1e-12) {
                throw new CalcError("tan 90° অসংজ্ঞায়িত");
              }
            }
            arg = (arg * Math.PI) / 180;
          }
          return fn(arg);
        }
        if (ATRIG.has(node.name)) {
          if (node.name === "asin" && (arg < -1 || arg > 1)) {
            throw new CalcError("asin এর ইনপুট −1 থেকে 1 এর মধ্যে হতে হবে");
          }
          if (node.name === "acos" && (arg < -1 || arg > 1)) {
            throw new CalcError("acos এর ইনপুট −1 থেকে 1 এর মধ্যে হতে হবে");
          }
          const result = fn(arg);
          return mode === "DEG" ? (result * 180) / Math.PI : result;
        }
        if (node.name === "ln" && arg <= 0) throw new CalcError("ln এর ইনপুট ০ এর চেয়ে বড় হতে হবে");
        if ((node.name === "log" || node.name === "log10") && arg <= 0) {
          throw new CalcError("log এর ইনপুট ০ এর চেয়ে বড় হতে হবে");
        }
        if (node.name === "sqrt" && arg < 0) {
          throw new CalcError("ঋণাত্মক সংখ্যার বর্গমূল নেই");
        }
        return fn(arg);
      }
      default:
        throw new CalcError("সমীকরণ ঠিক নেই");
    }
  }

  /* --------------------------------------------------------------- formatting */

  function trimExponential(text) {
    const parts = text.split(/e/i);
    if (parts.length !== 2) return text;
    let mantissa = parts[0];
    if (mantissa.indexOf(".") !== -1) {
      mantissa = mantissa.replace(/0+$/, "").replace(/\.$/, "");
    }
    const exponent = String(Number(parts[1]));
    return mantissa + "e" + exponent;
  }

  function formatNumber(value) {
    if (!Number.isFinite(value)) throw new CalcError("ফলাফল অসীম");
    if (Object.is(value, -0)) value = 0;
    if (value === 0) return "0";
    if (Number.isInteger(value) && Math.abs(value) < 1e15) return String(value);

    const abs = Math.abs(value);
    if (abs >= 1e12 || abs < 1e-7) {
      return trimExponential(value.toExponential(9));
    }

    let out = value.toPrecision(12);
    if (/e/i.test(out)) return trimExponential(out);
    if (out.indexOf(".") !== -1) out = out.replace(/0+$/, "").replace(/\.$/, "");
    return out;
  }

  /** Evaluate an expression string; returns a formatted result. */
  function calculate(source, mode) {
    const trimmed = String(source).trim();
    if (!trimmed) throw new CalcError("আগে কিছু লেখো");
    let prepared = trimmed;
    // Close any parentheses the user left open.
    const open = (prepared.match(/\(/g) || []).length;
    const close = (prepared.match(/\)/g) || []).length;
    if (open > close) prepared += ")".repeat(open - close);
    // A dangling binary operator means "use the value so far" (5 + = 5).
    prepared = prepared.replace(/[+\-*/^]+$/, "");
    if (!prepared) throw new CalcError("আগে কিছু লেখো");
    return formatNumber(evaluateNode(parse(tokenize(prepared)), mode));
  }

  function rawValue(source, mode) {
    let prepared = String(source).trim();
    if (!prepared) return null;
    const open = (prepared.match(/\(/g) || []).length;
    const close = (prepared.match(/\)/g) || []).length;
    if (open > close) prepared += ")".repeat(open - close);
    prepared = prepared.replace(/[+\-*/^]+$/, "");
    if (!prepared) return null;
    try {
      const value = evaluateNode(parse(tokenize(prepared)), mode);
      return Number.isFinite(value) ? value : null;
    } catch (err) {
      return null;
    }
  }

  /* -------------------------------------------------------------------- state */

  function readStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return {};
      const data = JSON.parse(raw);
      return data && typeof data === "object" ? data : {};
    } catch (err) {
      return {};
    }
  }

  const saved = readStore();
  const state = {
    expr: "",
    result: "",
    error: "",
    mode: saved.mode === "RAD" ? "RAD" : "DEG",
    layout: saved.layout === "standard" ? "standard" : "scientific",
    memory: Number.isFinite(Number(saved.memory)) ? Number(saved.memory) : 0,
    history: Array.isArray(saved.history)
      ? saved.history
          .filter((h) => h && typeof h.expr === "string" && typeof h.result === "string")
          .slice(0, 30)
      : [],
    last: Number.isFinite(Number(saved.last)) ? Number(saved.last) : null,
    justEvaluated: false,
  };

  function save() {
    try {
      localStorage.setItem(
        STORE_KEY,
        JSON.stringify({
          mode: state.mode,
          layout: state.layout,
          memory: state.memory,
          history: state.history.slice(0, 30),
          last: state.last,
        })
      );
    } catch (err) {
      /* storage may be full or blocked; the calculator still works */
    }
  }

  /* ------------------------------------------------------------------- markup */

  const LAYOUT = [
    ["MC", "MR", "M+", "M−", "MS"],
    ["sin", "cos", "tan", "ln", "log"],
    ["asin", "acos", "atan", "√", "x²"],
    ["(", ")", "π", "e", "xʸ"],
    ["7", "8", "9", "÷", "C"],
    ["4", "5", "6", "×", "⌫"],
    ["1", "2", "3", "−", "%"],
    ["0", ".", "x³", "+", "±"],
    ["|x|", "n!", "Ans", "="],
  ];

  const LABELS = {
    "M+": "M প্লাস",
    "M−": "M মাইনাস",
    "MS": "মেমোরিতে রাখো",
    MC: "মেমোরি মুছো",
    MR: "মেমোরি পড়ো",
    sin: "সাইন",
    cos: "কোসাইন",
    tan: "ট্যানজেন্ট",
    asin: "ইনভার্স সাইন",
    acos: "ইনভার্স কোসাইন",
    atan: "ইনভার্স ট্যানজেন্ট",
    ln: "ন্যাচারাল লগ",
    log: "বেস ১০ লগ",
    "√": "বর্গমূল",
    "x²": "বর্গ",
    "xʸ": "ঘাত",
    "x³": "ঘন",
    "|x|": "পরম মান",
    "n!": "ফ্যাক্টোরিয়াল",
    Ans: "শেষ ফলাফল",
    "=": "হিসাব করো",
    C: "সব মুছো",
    "⌫": "শেষ অক্ষর মুছো",
    "±": "চিহ্ন বদলাও",
    "%": "শতাংশ",
  };

  let mounted = false;
  let nodes = null;
  let keyHandler = null;

  function init() {
    if (mounted) return;
    const pad = document.getElementById("calc-pad");
    if (!pad) return;
    mounted = true;

    const exprNode = document.getElementById("calc-expr");
    const resultNode = document.getElementById("calc-result");
    const flagsNode = document.getElementById("calc-flags");
    const memoryNode = document.getElementById("calc-memory");
    const historyNode = document.getElementById("calc-history");
    const copyNode = document.getElementById("calc-copy");
    const degNode = document.getElementById("calc-deg");
    const radNode = document.getElementById("calc-rad");
    nodes = { exprNode, resultNode, flagsNode, memoryNode, historyNode, degNode, radNode };

    /* ---------------------------------------------------------------- render */

    // Display-only thousands grouping for the result line (the stored and
    // copied values stay raw): "1234567.5" -> "1,234,567.5". Scientific
    // notation and non-numeric text pass through untouched.
    function groupThousands(text) {
      const m = /^(-?)(\d+)(\.\d+)?$/.exec(text);
      if (!m) return text;
      return m[1] + m[2].replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (m[3] || "");
    }

    function render() {
      exprNode.textContent = state.expr || "0";
      exprNode.classList.toggle("is-error", Boolean(state.error));
      exprNode.dataset.empty = state.expr ? "false" : "true";

      if (state.error) {
        resultNode.textContent = state.error;
        resultNode.classList.add("is-error");
      } else if (state.result) {
        resultNode.textContent = "= " + groupThousands(state.result);
        resultNode.classList.remove("is-error");
      } else {
        const live = state.expr ? rawValue(state.expr, state.mode) : null;
        if (live === null) {
          resultNode.textContent = state.expr ? "…" : "";
        } else {
          try {
            resultNode.textContent = "= " + groupThousands(formatNumber(live));
          } catch (err) {
            resultNode.textContent = "";
          }
        }
        resultNode.classList.remove("is-error");
      }

      flagsNode.textContent =
        state.mode +
        (state.memory ? " · M = " + formatNumber(state.memory) : "") +
        (state.last !== null ? " · Ans = " + formatNumber(state.last) : "");

      degNode.classList.toggle("is-active", state.mode === "DEG");
      radNode.classList.toggle("is-active", state.mode === "RAD");
      degNode.setAttribute("aria-pressed", state.mode === "DEG" ? "true" : "false");
      radNode.setAttribute("aria-pressed", state.mode === "RAD" ? "true" : "false");
      memoryNode.textContent = state.memory ? "M = " + formatNumber(state.memory) : "M = 0";
      renderHistory();
    }

    function renderHistory() {
      historyNode.textContent = "";
      if (!state.history.length) {
        const empty = document.createElement("p");
        empty.className = "calc-empty";
        empty.textContent = "হিসাব করলে এখানে ইতিহাস দেখা যাবে।";
        historyNode.append(empty);
        return;
      }
      for (const item of state.history) {
        const row = document.createElement("button");
        row.type = "button";
        row.className = "calc-history-row";
        row.innerHTML = "";
        const left = document.createElement("span");
        left.className = "calc-history-expr";
        left.textContent = item.expr;
        const right = document.createElement("span");
        right.className = "calc-history-result";
        right.textContent = "= " + item.result;
        row.append(left, right);
        row.addEventListener("click", () => {
          state.expr = item.expr;
          state.error = "";
          state.result = "";
          state.justEvaluated = false;
          render();
        });
        historyNode.append(row);
      }
    }

    /* --------------------------------------------------------------- actions */

    function currentValue() {
      if (!state.expr) return null;
      const value = rawValue(state.expr, state.mode);
      return value === null ? null : value;
    }

    function setExpr(next, options) {
      state.expr = next;
      state.error = "";
      if (!options || !options.keepResult) state.result = "";
      state.justEvaluated = false;
      render();
    }

    function evaluate() {
      try {
        const preparedExpr = state.expr.trim();
        const valueText = calculate(preparedExpr, state.mode);
        const value = rawValue(preparedExpr, state.mode);
        state.result = valueText;
        state.error = "";
        state.justEvaluated = true;
        if (value !== null) state.last = value;
        const first = state.history[0];
        const duplicate = first && first.expr === preparedExpr && first.result === valueText;
        if (preparedExpr && !duplicate) {
          state.history.unshift({ expr: preparedExpr, result: valueText });
          state.history = state.history.slice(0, 30);
          save();
        }
        render();
      } catch (err) {
        state.error = err instanceof CalcError ? err.message : "হিসাব করা যাচ্ছে না";
        state.result = "";
        // Next keypress starts clean instead of appending to a broken
        // expression (physical calculators clear on error too).
        state.justEvaluated = true;
        render();
      }
    }

    function append(text) {
      if (state.justEvaluated) {
        const startsFresh = /^[0-9.(πe]/.test(text) || /^(sin|cos|tan|asin|acos|atan|ln|log|√)/.test(text);
        if (startsFresh) {
          state.expr = "";
        } else {
          state.expr = state.last !== null ? formatNumber(state.last) : "";
        }
        state.result = "";
        state.error = "";
        state.justEvaluated = false;
      }
      state.expr += text;
      state.error = "";
      state.result = "";
      render();
    }

    function backspace() {
      if (state.justEvaluated) {
        state.justEvaluated = false;
        state.result = "";
      }
      // Remove a trailing function name as one unit so "sin(" does not become
      // "si" after one tap and leave the parser stuck.
      const match = /(asin|acos|atan|sinh|cosh|tanh|sqrt|sin|cos|tan|log|ln|exp|abs)\($/.exec(state.expr);
      if (match) state.expr = state.expr.slice(0, -match[0].length);
      else state.expr = state.expr.slice(0, -1);
      state.error = "";
      state.result = "";
      render();
    }

    function clearAll() {
      state.expr = "";
      state.result = "";
      state.error = "";
      state.justEvaluated = false;
      render();
    }

    function toggleSign() {
      if (!state.expr) {
        state.expr = "-";
        render();
        return;
      }
      const numberMatch = /(\d+\.?\d*|\.\d+)$/.exec(state.expr);
      if (numberMatch) {
        const before = state.expr.slice(0, numberMatch.index);
        const value = numberMatch[0];
        // Toggle an existing leading minus right before the number.
        if (before.endsWith("(-")) {
          state.expr = before.slice(0, -2) + value;
        } else {
          state.expr = before + "(-" + value + ")";
        }
      } else {
        state.expr = "-(" + state.expr + ")";
      }
      state.error = "";
      state.result = "";
      state.justEvaluated = false;
      render();
    }

    function memory(action) {
      const value = currentValue();
      if (action === "MC") state.memory = 0;
      else if (action === "MR") {
        if (state.memory !== 0 || state.expr) append(formatNumber(state.memory));
        else append("0");
        return;
      } else {
        if (value === null) {
          state.error = "মেমোরিতে রাখার মতো সংখ্যা নেই";
          render();
          return;
        }
        if (action === "MS") state.memory = value;
        if (action === "M+") state.memory += value;
        if (action === "M−") state.memory -= value;
      }
      save();
      render();
    }

    function handle(key) {
      switch (key) {
        case "C":
          clearAll();
          return;
        case "⌫":
          backspace();
          return;
        case "=":
          evaluate();
          return;
        case "±":
          toggleSign();
          return;
        case "|x|":
          append("abs(");
          return;
        case "x²":
          append("^2");
          return;
        case "xʸ":
          append("^");
          return;
        case "√":
          append("√(");
          return;
        case "n!":
          append("!");
          return;
        case "x³":
          append("^3");
          return;
        case "Ans":
          append(state.last !== null ? formatNumber(state.last) : "0");
          return;
        case "MC":
        case "MR":
        case "M+":
        case "M−":
        case "MS":
          memory(key);
          return;
        case "sin":
        case "cos":
        case "tan":
        case "asin":
        case "acos":
        case "atan":
        case "ln":
        case "log":
          append(key + "(");
          return;
        default:
          append(key);
      }
    }

    /* ---------------------------------------------------------------- buttons */

    // LED-backlight press glow (styles.css .key-lit): same light for every
    // key. Pointer presses toggle it directly; keyboard presses flash the
    // matching button for 180ms via keyHandler below.
    const lightTimers = new WeakMap();
    function lightButton(button) {
      button.classList.add("key-lit");
      clearTimeout(lightTimers.get(button));
      lightTimers.set(button, setTimeout(() => button.classList.remove("key-lit"), 180));
    }

    for (let rowIndex = 0; rowIndex < LAYOUT.length; rowIndex++) {
      const row = LAYOUT[rowIndex];
      for (const key of row) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "calc-key";
        button.textContent = key;
        button.dataset.key = key;
        button.setAttribute("aria-label", LABELS[key] || key);
        if (key === "=") button.classList.add("calc-equals");
        if (key === "C") button.classList.add("calc-clear");
        if ("+-−×÷^".includes(key) && key.length === 1) button.classList.add("calc-op");
        if (/^[0-9.]$/.test(key)) button.classList.add("calc-digit");
        if (/^(MC|MR|M\+|M−|MS)$/.test(key)) button.classList.add("calc-mem");
        if (/^(sin|cos|tan|asin|acos|atan|ln|log|√|x²|x³|xʸ|\|x\||n!|Ans)$/.test(key)) {
          button.classList.add("calc-fn");
        }
        if (key === "%") button.classList.add("calc-fn");
        // Memory/trig/constant rows exist only in Scientific mode; Standard
        // hides them via body.calc-standard (styles.css), like a real
        // Standard/Scientific calculator toggle.
        if (rowIndex < 4) button.classList.add("calc-row-fn");
        button.addEventListener("click", () => handle(key));
        button.addEventListener("pointerdown", () => {
          button.classList.add("key-lit");
          // Haptic tick like a physical calculator (Android WebView/Chrome;
          // silently unsupported on iOS/desktop).
          try { if (navigator.vibrate) navigator.vibrate(6); } catch (_) {}
        });
        for (const ev of ["pointerup", "pointerleave", "pointercancel"]) {
          button.addEventListener(ev, () => button.classList.remove("key-lit"));
        }
        pad.append(button);
      }
    }

    copyNode.addEventListener("click", async () => {
      const text = state.result || (state.expr ? resultNode.textContent.replace(/^= /, "") : "");
      if (!text) return;
      try {
        // Tauri desktop shell: prefer the native clipboard plugin when present.
        const t = window.__TAURI__;
        if (t && t.clipboardManager && typeof t.clipboardManager.writeText === "function") {
          await t.clipboardManager.writeText(text);
        } else {
          await navigator.clipboard.writeText(text);
        }
        copyNode.textContent = "✅ কপি হয়েছে";
        setTimeout(() => {
          copyNode.textContent = "📋 ফলাফল কপি";
        }, 1200);
      } catch (err) {
        state.error = "কপি করা যায়নি — ফলাফলটা হাতে সিলেক্ট করো";
        render();
      }
    });

    degNode.addEventListener("click", () => {
      state.mode = "DEG";
      state.result = "";
      state.error = "";
      save();
      render();
    });
    radNode.addEventListener("click", () => {
      state.mode = "RAD";
      state.result = "";
      state.error = "";
      save();
      render();
    });

    // Standard/Scientific layout toggle (persisted): Standard hides the
    // memory/trig/constant rows via body.calc-standard in styles.css.
    function applyLayout() {
      document.body.classList.toggle("calc-standard", state.layout === "standard");
      const std = document.getElementById("calc-std");
      const sci = document.getElementById("calc-sci");
      if (std && sci) {
        const standard = state.layout === "standard";
        std.classList.toggle("is-active", standard);
        sci.classList.toggle("is-active", !standard);
        std.setAttribute("aria-pressed", String(standard));
        sci.setAttribute("aria-pressed", String(!standard));
      }
    }
    const stdNode = document.getElementById("calc-std");
    const sciNode = document.getElementById("calc-sci");
    if (stdNode) stdNode.addEventListener("click", () => { state.layout = "standard"; save(); applyLayout(); });
    if (sciNode) sciNode.addEventListener("click", () => { state.layout = "scientific"; save(); applyLayout(); });
    applyLayout();

    const clearHistory = document.getElementById("calc-history-clear");
    if (clearHistory) {
      clearHistory.addEventListener("click", () => {
        state.history = [];
        save();
        render();
      });
    }

    /* --------------------------------------------------------------- keyboard */

    keyHandler = (event) => {
      const panel = document.getElementById("panel-calc");
      if (!panel || panel.hidden) return;
      const target = event.target;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }

      const key = event.key;
      // Flash the matching physical button with the same LED glow a tap
      // gives (all keys, uniform light — see .key-lit in styles.css).
      const litKey = { "*": "×", "/": "÷", "-": "−", Enter: "=", "=": "=", Backspace: "⌫", Escape: "C", Delete: "C", p: "π", P: "π" }[key] || key;
      try {
        const btn = pad.querySelector(`button[data-key="${CSS.escape(litKey)}"]`);
        if (btn) lightButton(btn);
      } catch (_) { /* CSS.escape unavailable: glow is decorative only */ }
      if (key === "Enter" || key === "=") {
        event.preventDefault();
        evaluate();
        return;
      }
      if (key === "Backspace") {
        event.preventDefault();
        backspace();
        return;
      }
      if (key === "Escape" || key === "Delete") {
        event.preventDefault();
        clearAll();
        return;
      }
      if (key === "!" || key === "%" || key === "^" || key === "(" || key === ")") {
        event.preventDefault();
        append(key);
        return;
      }
      if (key === "*") {
        event.preventDefault();
        append("×");
        return;
      }
      if (key === "/") {
        event.preventDefault();
        append("÷");
        return;
      }
      if (key === "+" || key === "-") {
        event.preventDefault();
        append(key);
        return;
      }
      if (key === ".") {
        event.preventDefault();
        append(".");
        return;
      }
      if (/^[0-9]$/.test(key)) {
        event.preventDefault();
        append(key);
        return;
      }
      if (key === "p" || key === "P") {
        event.preventDefault();
        append("π");
      }
    };

    document.addEventListener("keydown", keyHandler);
    render();
  }

  window.DNCalc = {
    init,
    calculate: (expression, mode) => calculate(expression, mode === "RAD" ? "RAD" : "DEG"),
    _tokens: tokenize,
    _parse: parse,
  };
})();
