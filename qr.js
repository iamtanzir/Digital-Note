/* Digital Note — offline QR Code encoder
 * ---------------------------------------------------------------
 * A small, dependency-free QR encoder (byte mode, error-correction level M)
 * so the QR tool works with no network and no external library. Versions 1–20
 * cover up to ~660 UTF-8 bytes, which is far more than a URL or a text note.
 *
 * Exposes window.DN_QR:
 *   encode(text[, ecc])      -> { version, size, modules }
 *   toCanvas(canvas, text)   -> { version, size }
 *   toSvg(text)              -> SVG string
 *
 * Algorithm follows ISO/IEC 18004: Reed–Solomon over GF(256), BCH format and
 * version information, the eight data masks with the standard penalty score.
 */
(() => {
  "use strict";

  /* ---------------------------------------------------------------- tables */

  // Error-correction level M: [ecCodewordsPerBlock, blocks1, data1, blocks2, data2]
  const EC_M = [
    null,
    [10, 1, 16, 0, 0],
    [16, 1, 28, 0, 0],
    [26, 1, 44, 0, 0],
    [18, 2, 32, 0, 0],
    [24, 2, 43, 0, 0],
    [16, 4, 27, 0, 0],
    [18, 4, 31, 0, 0],
    [22, 2, 38, 2, 39],
    [22, 3, 36, 2, 37],
    [26, 4, 43, 1, 44],
    [30, 1, 50, 4, 51],
    [22, 6, 36, 2, 37],
    [22, 8, 37, 1, 38],
    [24, 4, 40, 5, 41],
    [24, 5, 41, 5, 42],
    [28, 7, 45, 3, 46],
    [28, 10, 46, 1, 47],
    [26, 9, 43, 4, 44],
    [26, 3, 44, 11, 45],
    [26, 3, 41, 13, 42],
  ];

  const ALIGN = [
    [],
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50],
    [6, 30, 54],
    [6, 32, 58],
    [6, 34, 62],
    [6, 26, 46, 66],
    [6, 26, 48, 70],
    [6, 26, 50, 74],
    [6, 30, 54, 78],
    [6, 30, 56, 82],
    [6, 30, 58, 86],
    [6, 34, 62, 90],
  ];

  const MAX_VERSION = EC_M.length - 1;

  /* ------------------------------------------------------------- GF(256) */

  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

  function generatorPoly(degree) {
    let g = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(g.length + 1).fill(0);
      for (let j = 0; j < g.length; j++) {
        next[j] ^= g[j];
        next[j + 1] ^= gfMul(g[j], EXP[i]);
      }
      g = next;
    }
    return g;
  }

  function rsEncode(data, ecLength) {
    const gen = generatorPoly(ecLength);
    const res = data.concat(new Array(ecLength).fill(0));
    for (let i = 0; i < data.length; i++) {
      const factor = res[i];
      if (factor === 0) continue;
      for (let j = 0; j < gen.length; j++) res[i + j] ^= gfMul(gen[j], factor);
    }
    return res.slice(data.length);
  }

  /* ----------------------------------------------------------------- BCH */

  const bchDigit = (data) => {
    let digit = 0;
    while (data !== 0) { digit++; data >>>= 1; }
    return digit;
  };

  function bchTypeInfo(data) {
    const G15 = 0x537;
    const G15_MASK = 0x5412;
    let d = data << 10;
    while (bchDigit(d) - bchDigit(G15) >= 0) d ^= G15 << (bchDigit(d) - bchDigit(G15));
    return ((data << 10) | d) ^ G15_MASK;
  }

  function bchTypeNumber(data) {
    const G18 = 0x1f25;
    let d = data << 12;
    while (bchDigit(d) - bchDigit(G18) >= 0) d ^= G18 << (bchDigit(d) - bchDigit(G18));
    return (data << 12) | d;
  }

  /* -------------------------------------------------------------- encoding */

  function dataCodewords(version) {
    const [, blocks1, data1, blocks2, data2] = EC_M[version];
    return blocks1 * data1 + blocks2 * data2;
  }

  function utf8Bytes(text) {
    return Array.from(new TextEncoder().encode(String(text)));
  }

  function buildCodewords(bytes, version) {
    const capacity = dataCodewords(version) * 8;
    const bits = [];
    const pushBits = (value, length) => {
      for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
    };

    pushBits(0b0100, 4); // byte mode
    pushBits(bytes.length, version < 10 ? 8 : 16);
    for (const byte of bytes) pushBits(byte, 8);

    for (let i = 0; i < 4 && bits.length < capacity; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let value = 0;
      for (let j = 0; j < 8; j++) value = (value << 1) | bits[i + j];
      codewords.push(value);
    }
    const PAD = [0xec, 0x11];
    let p = 0;
    while (codewords.length < dataCodewords(version)) codewords.push(PAD[p++ % 2]);
    return codewords;
  }

  function interleave(codewords, version) {
    const [ecPerBlock, blocks1, data1, blocks2, data2] = EC_M[version];
    const blocks = [];
    let offset = 0;
    for (let i = 0; i < blocks1; i++) {
      blocks.push({ data: codewords.slice(offset, offset + data1), ec: [] });
      offset += data1;
    }
    for (let i = 0; i < blocks2; i++) {
      blocks.push({ data: codewords.slice(offset, offset + data2), ec: [] });
      offset += data2;
    }
    for (const block of blocks) block.ec = rsEncode(block.data, ecPerBlock);

    const out = [];
    const maxData = Math.max(...blocks.map((b) => b.data.length));
    for (let i = 0; i < maxData; i++) {
      for (const block of blocks) if (i < block.data.length) out.push(block.data[i]);
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (const block of blocks) out.push(block.ec[i]);
    }
    return out;
  }

  /* --------------------------------------------------------------- matrix */

  function createMatrix(version) {
    const size = version * 4 + 17;
    const modules = [];
    for (let r = 0; r < size; r++) modules.push(new Array(size).fill(null));
    return { version, size, modules };
  }

  function placeFinder(m, row, col) {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = row + r;
        const cc = col + c;
        if (rr < 0 || rr >= m.size || cc < 0 || cc >= m.size) continue;
        const dark =
          (r >= 0 && r <= 6 && (c === 0 || c === 6)) ||
          (c >= 0 && c <= 6 && (r === 0 || r === 6)) ||
          (r >= 2 && r <= 4 && c >= 2 && c <= 4);
        m.modules[rr][cc] = dark;
      }
    }
  }

  function placeAlignment(m) {
    const centers = ALIGN[m.version];
    for (const row of centers) {
      for (const col of centers) {
        if (m.modules[row][col] !== null) continue;
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            m.modules[row + r][col + c] =
              r === -2 || r === 2 || c === -2 || c === 2 || (r === 0 && c === 0);
          }
        }
      }
    }
  }

  function placeTiming(m) {
    for (let i = 8; i < m.size - 8; i++) {
      if (m.modules[i][6] === null) m.modules[i][6] = i % 2 === 0;
      if (m.modules[6][i] === null) m.modules[6][i] = i % 2 === 0;
    }
  }

  function placeVersion(m) {
    if (m.version < 7) return;
    const bits = bchTypeNumber(m.version);
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) === 1;
      m.modules[Math.floor(i / 3)][(i % 3) + m.size - 8 - 3] = dark;
      m.modules[(i % 3) + m.size - 8 - 3][Math.floor(i / 3)] = dark;
    }
  }

  function placeFormat(m, mask) {
    const bits = bchTypeInfo((0b00 << 3) | mask); // level M = 00
    for (let i = 0; i < 15; i++) {
      const dark = ((bits >>> i) & 1) === 1;
      // vertical strip next to the top-left finder
      if (i < 6) m.modules[i][8] = dark;
      else if (i < 8) m.modules[i + 1][8] = dark;
      else m.modules[m.size - 15 + i][8] = dark;
      // horizontal strip, plus the copy along the bottom-left/top-right
      if (i < 8) m.modules[8][m.size - i - 1] = dark;
      else if (i < 9) m.modules[8][15 - i - 1 + 1] = dark;
      else m.modules[8][15 - i - 1] = dark;
    }
    m.modules[m.size - 8][8] = true; // dark module
  }

  const MASK_FN = [
    (i, j) => (i + j) % 2 === 0,
    (i) => i % 2 === 0,
    (i, j) => j % 3 === 0,
    (i, j) => (i + j) % 3 === 0,
    (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0,
    (i, j) => ((i * j) % 2) + ((i * j) % 3) === 0,
    (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2 === 0,
    (i, j) => (((i + j) % 2) + ((i * j) % 3)) % 2 === 0,
  ];

  function placeData(m, data, mask) {
    let inc = -1;
    let row = m.size - 1;
    let bitIndex = 7;
    let byteIndex = 0;

    for (let col = m.size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (;;) {
        for (let c = 0; c < 2; c++) {
          const cc = col - c;
          if (m.modules[row][cc] !== null) continue;
          let dark = false;
          if (byteIndex < data.length) dark = ((data[byteIndex] >>> bitIndex) & 1) === 1;
          if (MASK_FN[mask](row, cc)) dark = !dark;
          m.modules[row][cc] = dark;
          bitIndex--;
          if (bitIndex === -1) { byteIndex++; bitIndex = 7; }
        }
        row += inc;
        if (row < 0 || row >= m.size) { row -= inc; inc = -inc; break; }
      }
    }
  }

  function penalty(m) {
    const n = m.size;
    const grid = m.modules;
    let score = 0;

    // N1: runs of five or more modules in a row or column
    for (let i = 0; i < n; i++) {
      let runRow = 1;
      let runCol = 1;
      for (let j = 1; j < n; j++) {
        if (grid[i][j] === grid[i][j - 1]) runRow++;
        else { if (runRow >= 5) score += 3 + (runRow - 5); runRow = 1; }
        if (grid[j][i] === grid[j - 1][i]) runCol++;
        else { if (runCol >= 5) score += 3 + (runCol - 5); runCol = 1; }
      }
      if (runRow >= 5) score += 3 + (runRow - 5);
      if (runCol >= 5) score += 3 + (runCol - 5);
    }

    // N2: 2x2 blocks of the same colour
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const v = grid[r][c];
        if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) score += 3;
      }
    }

    // N3: finder-like 1:1:3:1:1 patterns
    const patternA = [true, false, true, true, true, false, true, false, false, false, false];
    const patternB = [false, false, false, false, true, false, true, true, true, false, true];
    const matches = (line, start, pattern) => {
      for (let k = 0; k < pattern.length; k++) if (line[start + k] !== pattern[k]) return false;
      return true;
    };
    for (let i = 0; i < n; i++) {
      const row = grid[i];
      const col = grid.map((r) => r[i]);
      for (let j = 0; j + 11 <= n; j++) {
        if (matches(row, j, patternA) || matches(row, j, patternB)) score += 40;
        if (matches(col, j, patternA) || matches(col, j, patternB)) score += 40;
      }
    }

    // N4: deviation from a 50% dark ratio
    let dark = 0;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (grid[r][c]) dark++;
    const ratio = (dark * 100) / (n * n);
    score += Math.floor(Math.abs(ratio - 50) / 5) * 10;
    return score;
  }

  /* ---------------------------------------------------------------- public */

  function encode(text) {
    const bytes = utf8Bytes(text);
    let version = 0;
    for (let v = 1; v <= MAX_VERSION; v++) {
      const header = 4 + (v < 10 ? 8 : 16);
      if (header + bytes.length * 8 <= dataCodewords(v) * 8) { version = v; break; }
    }
    if (!version) {
      throw new Error(`টেক্সট অনেক বড় (${bytes.length} bytes) — ছোট করে আবার চেষ্টা করো`);
    }

    const data = interleave(buildCodewords(bytes, version), version);
    let best = null;
    for (let mask = 0; mask < 8; mask++) {
      const m = createMatrix(version);
      placeFinder(m, 0, 0);
      placeFinder(m, m.size - 7, 0);
      placeFinder(m, 0, m.size - 7);
      placeAlignment(m);
      placeTiming(m);
      placeVersion(m);
      placeFormat(m, mask);
      placeData(m, data, mask);
      const score = penalty(m);
      if (!best || score < best.score) best = { score, m };
    }
    return { version, size: best.m.size, modules: best.m.modules };
  }

  function toCanvas(canvas, text, options) {
    const opts = options || {};
    const quiet = opts.quiet == null ? 4 : opts.quiet;
    const scale = opts.scale || 6;
    const qr = encode(text);
    const total = qr.size + quiet * 2;
    const pixels = total * scale;

    canvas.width = pixels;
    canvas.height = pixels;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = opts.light || "#ffffff";
    ctx.fillRect(0, 0, pixels, pixels);
    ctx.fillStyle = opts.dark || "#000000";
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (!qr.modules[r][c]) continue;
        ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
    }
    return { version: qr.version, size: qr.size, pixels };
  }

  function toSvg(text, options) {
    const opts = options || {};
    const quiet = opts.quiet == null ? 4 : opts.quiet;
    const scale = opts.scale || 6;
    const qr = encode(text);
    const total = qr.size + quiet * 2;
    const pixels = total * scale;
    const rects = [];
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (!qr.modules[r][c]) continue;
        rects.push(`<rect x="${(c + quiet) * scale}" y="${(r + quiet) * scale}" width="${scale}" height="${scale}"/>`);
      }
    }
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${pixels}" height="${pixels}" viewBox="0 0 ${pixels} ${pixels}">` +
      `<rect width="${pixels}" height="${pixels}" fill="${opts.light || "#ffffff"}"/>` +
      `<g fill="${opts.dark || "#000000"}">${rects.join("")}</g></svg>`
    );
  }

  window.DN_QR = { encode, toCanvas, toSvg, MAX_VERSION };
})();
