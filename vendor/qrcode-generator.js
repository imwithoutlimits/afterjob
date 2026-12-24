/* ------------------------------------------------------------------
   AfterJob QR — local QR code encoder (byte mode, versions 1-5, ECC level M)
   Original implementation written for AfterJob. No dependencies.
   Renders to SVG or PNG. Designed for review-request links.

   Public API (window.AJQR):
     encode(text)                -> { size, version, modules[][] } | null
     isDark(qr, row, col)        -> bool
     svg(qr, opts)               -> SVG markup string
     pngDataURL(text, opts)      -> data URL (browser only)
   ------------------------------------------------------------------ */
(function (global) {
  'use strict';

  /* ---------- Galois field GF(256), primitive polynomial 0x11D ---------- */
  var EXP = new Array(512), LOG = new Array(256);
  (function initGF() {
    var v = 1;
    for (var i = 0; i < 255; i++) { EXP[i] = v; LOG[v] = i; v <<= 1; if (v > 255) v ^= 0x11d; }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();
  function gmul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }

  /* ---------- Reed-Solomon ---------- */
  function rsDivisor(ecLen) {
    var d = new Array(ecLen); for (var i = 0; i < ecLen; i++) d[i] = 0;
    d[ecLen - 1] = 1; /* monic generator, leading term omitted */
    var root = 1;
    for (var r = 0; r < ecLen; r++) {
      for (var k = 0; k < ecLen; k++) {
        d[k] = gmul(d[k], root);
        if (k + 1 < ecLen) d[k] ^= d[k + 1];
      }
      root = gmul(root, 2);
    }
    return d;
  }
  function rsRemainder(data, div) {
    var rem = new Array(div.length); for (var i = 0; i < rem.length; i++) rem[i] = 0;
    for (var b = 0; b < data.length; b++) {
      var factor = data[b] ^ rem.shift();
      rem.push(0);
      for (var k = 0; k < div.length; k++) rem[k] ^= gmul(div[k], factor);
    }
    return rem;
  }

  /* ---------- version table (ECC level M) ---------- */
  var VERSIONS = [
    null,
    { size: 21, totalCW: 26, blocks: [{ data: 16, ec: 10 }], align: 0 },
    { size: 25, totalCW: 44, blocks: [{ data: 28, ec: 16 }], align: 18 },
    { size: 29, totalCW: 70, blocks: [{ data: 44, ec: 26 }], align: 22 },
    { size: 33, totalCW: 100, blocks: [{ data: 32, ec: 18 }, { data: 32, ec: 18 }], align: 26 },
    { size: 37, totalCW: 122, blocks: [{ data: 43, ec: 18 }, { data: 43, ec: 18 }], align: 30 }
  ];
  function dataCwOf(v) { var n = 0; VERSIONS[v].blocks.forEach(function (b) { n += b.data; }); return n; }
  function byteCapacity(v) { return Math.floor((dataCwOf(v) * 8 - 12) / 8); }
  function pickVersion(len) {
    for (var v = 1; v <= 5; v++) if (len <= byteCapacity(v)) return v;
    return null; /* > 84 bytes unsupported by design (links are short) */
  }

  /* ---------- bit buffer ---------- */
  function BitBuf() { this.buf = []; this.bits = 0; }
  BitBuf.prototype.put = function (val, len) { for (var i = len - 1; i >= 0; i--) this.putBit((val >>> i) & 1); };
  BitBuf.prototype.putBit = function (b) {
    if (this.bits % 8 === 0) this.buf.push(0);
    if (b) this.buf[this.buf.length - 1] |= (1 << (7 - (this.bits % 8)));
    this.bits++;
  };

  /* ---------- encode text to codeword blocks ---------- */
  function encodeText(text) {
    var bytes = new TextEncoder().encode(text);
    var v = pickVersion(bytes.length);
    if (!v) return { error: 'TOO_LONG' };
    var dataCW = dataCwOf(v);
    var bb = new BitBuf();
    bb.put(4, 4);                      /* byte mode */
    bb.put(bytes.length, 8);           /* count (versions 1-9 use 8 bits) */
    for (var i = 0; i < bytes.length; i++) bb.put(bytes[i], 8);
    bb.put(0, Math.min(4, dataCW * 8 - bb.bits)); /* terminator */
    while (bb.bits % 8 !== 0) bb.putBit(0);
    var pads = [0xec, 0x11], pi = 0;
    while (bb.buf.length < dataCW) { bb.buf.push(pads[pi]); pi = 1 - pi; }
    var spec = VERSIONS[v], blocks = [], ecBlocks = [], off = 0;
    for (var bi = 0; bi < spec.blocks.length; bi++) {
      var blk = spec.blocks[bi];
      var chunk = bb.buf.slice(off, off + blk.data); off += blk.data;
      blocks.push(chunk);
      ecBlocks.push(rsRemainder(chunk, rsDivisor(blk.ec)));
    }
    var final = [], dMax = 0, eMax = 0;
    blocks.forEach(function (d) { dMax = Math.max(dMax, d.length); });
    ecBlocks.forEach(function (e) { eMax = Math.max(eMax, e.length); });
    for (var dI = 0; dI < dMax; dI++) blocks.forEach(function (d) { if (dI < d.length) final.push(d[dI]); });
    for (var eI = 0; eI < eMax; eI++) ecBlocks.forEach(function (e) { if (eI < e.length) final.push(e[eI]); });
    return { error: null, version: v, size: spec.size, codewords: final, blocks: blocks, ecBlocks: ecBlocks, ecLen: spec.blocks[0].ec };
  }

  /* ---------- BCH(15,5) format bits ---------- */
  function bitsLen(x) { var n = 0; while (x !== 0) { n++; x >>>= 1; } return n; }
  function formatBits(mask) {
    var data = (0 << 3) | mask;         /* ECC level M = 0b00 */
    var d = data << 10;
    while (bitsLen(d) - 11 >= 0) d ^= (0x537 << (bitsLen(d) - 11));
    return (((data << 10) | d) ^ 0x5412);
  }

  /* ---------- mask predicates ---------- */
  function maskOn(m, r, c) {
    switch (m) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r * c) % 3) + ((r + c) % 2)) % 2 === 0;
    }
    return false;
  }

  /* ---------- format module coordinates ---------- */
  function formatPositions(size) {
    var pos = [];
    for (var i = 0; i < 15; i++) {
      if (i < 6) pos.push([i, 8]);
      else if (i < 8) pos.push([i + 1, 8]);
      else pos.push([size - 15 + i, 8]);
    }
    for (var k = 0; k < 15; k++) {
      if (k < 8) pos.push([8, size - k - 1]);
      else if (k < 9) pos.push([8, 15 - k]);
      else pos.push([8, 14 - k]);
    }
    return pos;
  }

  /* ---------- penalty score for mask selection ---------- */
  function penalty(mtx) {
    var n = mtx.length, score = 0, r, c, run, v;
    for (r = 0; r < n; r++) {           /* rule 1: rows */
      run = 1;
      for (c = 1; c < n; c++) {
        if (mtx[r][c] === mtx[r][c - 1]) { run++; if (run === 5) score += 3; else if (run > 5) score += 1; }
        else run = 1;
      }
    }
    for (c = 0; c < n; c++) {           /* rule 1: columns */
      run = 1;
      for (r = 1; r < n; r++) {
        if (mtx[r][c] === mtx[r - 1][c]) { run++; if (run === 5) score += 3; else if (run > 5) score += 1; }
        else run = 1;
      }
    }
    for (r = 0; r < n - 1; r++) {       /* rule 2: 2x2 blocks */
      for (c = 0; c < n - 1; c++) {
        v = mtx[r][c];
        if (v === mtx[r][c + 1] && v === mtx[r + 1][c] && v === mtx[r + 1][c + 1]) score += 3;
      }
    }
    var rows = [], cols = [];
    for (r = 0; r < n; r++) { var s = ''; for (c = 0; c < n; c++) s += mtx[r][c]; rows.push(s); }
    for (c = 0; c < n; c++) { var t = ''; for (r = 0; r < n; r++) t += mtx[r][c]; cols.push(t); }
    rows.concat(cols).forEach(function (str) { /* rule 3: finder-like patterns */
      for (var i = 0; i <= str.length - 11; i++) {
        var seg = str.substr(i, 11);
        if (seg === '10111010000' || seg === '00001011101') score += 40;
      }
    });
    var dark = 0;                        /* rule 4: dark ratio */
    for (r = 0; r < n; r++) for (c = 0; c < n; c++) if (mtx[r][c]) dark++;
    score += Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5) * 10;
    return score;
  }

  /* ---------- matrix assembly ---------- */
  function buildMatrix(version, codewords) {
    var size = VERSIONS[version].size;
    var modules = [], reserved = [];
    for (var r = 0; r < size; r++) { modules.push(new Array(size).fill(0)); reserved.push(new Array(size).fill(0)); }
    function set(r, c, dark) { modules[r][c] = dark ? 1 : 0; reserved[r][c] = 1; }

    [[0, 0], [0, size - 7], [size - 7, 0]].forEach(function (p) { /* finders + separators */
      for (var dr = -1; dr <= 7; dr++) for (var dc = -1; dc <= 7; dc++) {
        var rr = p[0] + dr, cc = p[1] + dc;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        var dark = false;
        if (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) {
          dark = (dr === 0 || dr === 6 || dc === 0 || dc === 6) || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
        }
        set(rr, cc, dark);
      }
    });
    for (var t = 8; t <= size - 9; t++) { /* timing */
      set(6, t, t % 2 === 0);
      set(t, 6, t % 2 === 0);
    }
    var A = VERSIONS[version].align;     /* alignment (v2-5: single, at (A,A)) */
    if (A) {
      for (var ar = -2; ar <= 2; ar++) for (var ac = -2; ac <= 2; ac++) set(A + ar, A + ac, Math.max(Math.abs(ar), Math.abs(ac)) !== 1);
    }
    var fpos = formatPositions(size);
    fpos.forEach(function (p) { reserved[p[0]][p[1]] = 1; });
    reserved[size - 8][8] = 1;           /* dark module position */

    /* zigzag data placement */
    var bitIdx = 0, totalBits = codewords.length * 8, placed = 0, nonReserved = 0;
    for (var rr2 = 0; rr2 < size; rr2++) for (var cc2 = 0; cc2 < size; cc2++) if (!reserved[rr2][cc2]) nonReserved++;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var jj = 0; jj < 2; jj++) {
          var col = right - jj;
          var up = ((right + 1) & 2) === 0;
          var row = up ? size - 1 - vert : vert;
          if (!reserved[row][col]) {
            if (bitIdx < totalBits) {
              modules[row][col] = (codewords[bitIdx >> 3] >>> (7 - (bitIdx & 7))) & 1;
            }
            bitIdx++; placed++;
          }
        }
      }
    }

    /* mask selection */
    var best = null, bestScore = Infinity, bestMask = 0;
    for (var m = 0; m < 8; m++) {
      var trial = modules.map(function (rw) { return rw.slice(); });
      for (var r3 = 0; r3 < size; r3++) for (var c3 = 0; c3 < size; c3++) {
        if (!reserved[r3][c3] && maskOn(m, r3, c3)) trial[r3][c3] ^= 1;
      }
      var sc = penalty(trial);
      if (sc < bestScore) { bestScore = sc; best = trial; bestMask = m; }
    }

    /* format bits for chosen mask */
    var fb = formatBits(bestMask);
    for (var i2 = 0; i2 < 15; i2++) {
      var bit = (fb >> i2) & 1;
      var p1 = fpos[i2]; best[p1[0]][p1[1]] = bit;          /* vertical copy */
      var p2 = fpos[15 + i2]; best[p2[0]][p2[1]] = bit;     /* horizontal copy */
    }
    best[size - 8][8] = 1; /* dark module */

    return { size: size, version: version, modules: best, mask: bestMask, placed: placed, nonReserved: nonReserved, formatBits: fb };
  }

  /* ---------- public API ---------- */
  function encode(text) {
    var e = encodeText(String(text));
    if (e.error) return null;
    return buildMatrix(e.version, e.codewords);
  }
  function svg(qr, opts) {
    opts = opts || {};
    var qz = opts.quiet != null ? opts.quiet : 4;
    var dim = qr.size + qz * 2;
    var dark = opts.dark || '#09090B', light = opts.light || '#FFFFFF';
    var path = '';
    for (var r = 0; r < qr.size; r++) for (var c = 0; c < qr.size; c++) {
      if (qr.modules[r][c]) path += 'M' + (c + qz) + ' ' + (r + qz) + 'h1v1h-1z';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + dim + ' ' + dim +
      '" role="img" aria-label="QR code"><rect width="' + dim + '" height="' + dim + '" fill="' + light + '"/>' +
      '<path d="' + path + '" fill="' + dark + '"/></svg>';
  }
  function pngDataURL(text, opts) {
    opts = opts || {};
    var qr = encode(text);
    if (!qr) return null;
    var px = opts.size || 320;
    var qz = opts.quiet != null ? opts.quiet : 4;
    var dim = qr.size + qz * 2;
    var scale = Math.max(1, Math.floor(px / dim));
    var real = dim * scale;
    var canvas = document.createElement('canvas');
    canvas.width = real; canvas.height = real;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = opts.light || '#FFFFFF'; ctx.fillRect(0, 0, real, real);
    ctx.fillStyle = opts.dark || '#09090B';
    for (var r = 0; r < qr.size; r++) for (var c = 0; c < qr.size; c++) {
      if (qr.modules[r][c]) ctx.fillRect((c + qz) * scale, (r + qz) * scale, scale, scale);
    }
    return canvas.toDataURL('image/png');
  }

  global.AJQR = {
    encode: encode,
    isDark: function (qr, r, c) { return qr.modules[r][c] === 1; },
    svg: svg,
    pngDataURL: pngDataURL,
    _internals: { encodeText: encodeText, buildMatrix: buildMatrix, rsDivisor: rsDivisor, rsRemainder: rsRemainder, formatBits: formatBits, gmul: gmul, gexp: EXP, VERSIONS: VERSIONS }
  };
})(typeof window !== 'undefined' ? window : globalThis);
