/**
 * Lightweight self-contained QR Code SVG & Canvas renderer (ISO/IEC 18004, Byte mode, ECC Level M).
 * Supports Versions 1..10 (up to 152+ bytes depending on version; V10-M supports 213 bytes).
 */
(function (global) {
  'use strict';

  // Format: [totalCodewords, dataCodewords, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data]
  // Exact ISO/IEC 18004 Level M parameters for Versions 1..10
  const VERSION_SPECS = {
    1:  { total: 26,  data: 16,  ecPerBlock: 10, g1Blocks: 1, g1Data: 16, g2Blocks: 0, g2Data: 0, align: [] },
    2:  { total: 44,  data: 28,  ecPerBlock: 16, g1Blocks: 1, g1Data: 28, g2Blocks: 0, g2Data: 0, align: [6, 18] },
    3:  { total: 70,  data: 44,  ecPerBlock: 26, g1Blocks: 1, g1Data: 44, g2Blocks: 0, g2Data: 0, align: [6, 22] },
    4:  { total: 100, data: 64,  ecPerBlock: 18, g1Blocks: 2, g1Data: 32, g2Blocks: 0, g2Data: 0, align: [6, 26] },
    5:  { total: 134, data: 86,  ecPerBlock: 24, g1Blocks: 2, g1Data: 43, g2Blocks: 0, g2Data: 0, align: [6, 30] },
    6:  { total: 172, data: 108, ecPerBlock: 16, g1Blocks: 4, g1Data: 27, g2Blocks: 0, g2Data: 0, align: [6, 34] },
    7:  { total: 196, data: 124, ecPerBlock: 18, g1Blocks: 4, g1Data: 31, g2Blocks: 0, g2Data: 0, align: [6, 22, 38] },
    8:  { total: 242, data: 154, ecPerBlock: 22, g1Blocks: 2, g1Data: 38, g2Blocks: 2, g2Data: 39, align: [6, 24, 42] },
    9:  { total: 292, data: 182, ecPerBlock: 22, g1Blocks: 3, g1Data: 36, g2Blocks: 2, g2Data: 37, align: [6, 26, 46] },
    10: { total: 346, data: 216, ecPerBlock: 26, g1Blocks: 4, g1Data: 43, g2Blocks: 1, g2Data: 44, align: [6, 28, 50] }
  };

  // GF(256) log/exp tables with primitive polynomial 0x11D
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      EXP[i] = EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const root = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], root);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeECC(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const buf = new Uint8Array(data.length + ecLen);
    buf.set(data);
    for (let i = 0; i < data.length; i++) {
      const factor = buf[i];
      if (factor !== 0) {
        for (let j = 0; j < gen.length; j++) {
          buf[i + j] ^= gfMul(gen[j], factor);
        }
      }
    }
    return buf.slice(data.length);
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    const out = [];
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c < 128) out.push(c);
      else out.push(c & 0xff);
    }
    return out;
  }

  function chooseVersion(byteLen) {
    for (let v = 1; v <= 10; v++) {
      const spec = VERSION_SPECS[v];
      const countBits = v <= 9 ? 8 : 16;
      const neededBits = 4 + countBits + byteLen * 8;
      if (neededBits <= spec.data * 8) return v;
    }
    throw new Error('URL too long for QR V1..V10');
  }

  function buildDataCodewords(bytes, version) {
    const spec = VERSION_SPECS[version];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) {
        bits.push((val >>> i) & 1);
      }
    };
    // Byte mode indicator: 0100
    pushBits(0b0100, 4);
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    for (const b of bytes) pushBits(b, 8);

    const maxBits = spec.data * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      codewords.push(byte);
    }
    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (codewords.length < spec.data) {
      codewords.push(padBytes[padIdx % 2]);
      padIdx++;
    }
    return codewords;
  }

  function interleaveBlocks(dataCodewords, version) {
    const spec = VERSION_SPECS[version];
    const blocks = [];
    const eccBlocks = [];
    let offset = 0;

    for (let b = 0; b < spec.g1Blocks; b++) {
      const slice = dataCodewords.slice(offset, offset + spec.g1Data);
      offset += spec.g1Data;
      blocks.push(slice);
      eccBlocks.push(rsComputeECC(slice, spec.ecPerBlock));
    }
    for (let b = 0; b < spec.g2Blocks; b++) {
      const slice = dataCodewords.slice(offset, offset + spec.g2Data);
      offset += spec.g2Data;
      blocks.push(slice);
      eccBlocks.push(rsComputeECC(slice, spec.ecPerBlock));
    }

    const result = [];
    const maxDataLen = Math.max(spec.g1Data, spec.g2Data);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < blocks.length; b++) {
        if (i < blocks[b].length) result.push(blocks[b][i]);
      }
    }
    for (let i = 0; i < spec.ecPerBlock; i++) {
      for (let b = 0; b < eccBlocks.length; b++) {
        result.push(eccBlocks[b][i]);
      }
    }
    return result;
  }

  function makeMatrix(version) {
    const size = 17 + 4 * version;
    const mod = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    function setFunc(r, c, val) {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        mod[r][c] = val ? 1 : 0;
        isFunc[r][c] = 1;
      }
    }

    function drawFinder(top, left) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = top + dr;
          const c = left + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const dark =
            inBox &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setFunc(r, c, dark);
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      const bit = i % 2 === 0 ? 1 : 0;
      setFunc(6, i, bit);
      setFunc(i, 6, bit);
    }

    // Alignment patterns
    const coords = VERSION_SPECS[version].align;
    for (let i = 0; i < coords.length; i++) {
      for (let j = 0; j < coords.length; j++) {
        const cr = coords[i];
        const cc = coords[j];
        if (isFunc[cr][cc]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setFunc(cr + dr, cc + dc, dark);
          }
        }
      }
    }

    // Dark module
    setFunc(4 * version + 9, 8, 1);

    // Reserve format info modules
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) setFunc(8, i, 0);
      if (!isFunc[i][8]) setFunc(i, 8, 0);
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, size - 1 - i, 0);
      if (i < 7) setFunc(size - 1 - i, 8, 0);
    }

    // Version info for V >= 7
    if (version >= 7) {
      let rem = version;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      const bits = (version << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const bit = (bits >>> i) & 1;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    return { size, mod, isFunc };
  }

  function placeData(matrix, codewords) {
    const { size, mod, isFunc } = matrix;
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    let upward = true;

    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5; // skip vertical timing column
      for (let vert = 0; vert < size; vert++) {
        const r = upward ? size - 1 - vert : vert;
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          if (isFunc[r][c]) continue;
          let bit = 0;
          if (bitIdx < totalBits) {
            bit = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          mod[r][c] = bit;
        }
      }
      upward = !upward;
    }
  }

  function maskCondition(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  function writeFormatBits(mod, size, mask) {
    // EC level M = 00 in format bits; bit 14 is MSB, bit 0 is LSB
    const data = (0b00 << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = ((data << 10) | rem) ^ 0x5412;

    // Copy 1 (top-left finder perimeter): bits 14..0
    for (let i = 0; i <= 5; i++) mod[8][i] = (bits >>> (14 - i)) & 1;
    mod[8][7] = (bits >>> 8) & 1;
    mod[8][8] = (bits >>> 7) & 1;
    mod[7][8] = (bits >>> 6) & 1;
    for (let i = 0; i <= 5; i++) mod[i][8] = (bits >>> i) & 1;

    // Copy 2 (bottom-left col 8: bits 14..8; top-right row 8: bits 7..0)
    for (let k = 0; k < 7; k++) mod[size - 1 - k][8] = (bits >>> (14 - k)) & 1;
    for (let k = 0; k < 8; k++) mod[8][size - 8 + k] = (bits >>> (7 - k)) & 1;
  }

  function computePenalty(mod, size) {
    let penalty = 0;
    // Rule 1: adjacent modules in row/col
    for (let r = 0; r < size; r++) {
      let runColor = mod[r][0], runLen = 1;
      for (let c = 1; c < size; c++) {
        if (mod[r][c] === runColor) runLen++;
        else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runColor = mod[r][c];
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }
    for (let c = 0; c < size; c++) {
      let runColor = mod[0][c], runLen = 1;
      for (let r = 1; r < size; r++) {
        if (mod[r][c] === runColor) runLen++;
        else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runColor = mod[r][c];
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }
    // Rule 2: 2x2 blocks
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = mod[r][c];
        if (v === mod[r][c + 1] && v === mod[r + 1][c] && v === mod[r + 1][c + 1]) {
          penalty += 3;
        }
      }
    }
    // Rule 3: finder-like 1:1:3:1:1 patterns
    const checkLine = (arr) => {
      for (let i = 0; i <= arr.length - 11; i++) {
        const p1 = arr[i]===1 && arr[i+1]===0 && arr[i+2]===1 && arr[i+3]===1 && arr[i+4]===1 && arr[i+5]===0 && arr[i+6]===1 && arr[i+7]===0 && arr[i+8]===0 && arr[i+9]===0 && arr[i+10]===0;
        const p2 = arr[i]===0 && arr[i+1]===0 && arr[i+2]===0 && arr[i+3]===0 && arr[i+4]===1 && arr[i+5]===0 && arr[i+6]===1 && arr[i+7]===1 && arr[i+8]===1 && arr[i+9]===0 && arr[i+10]===1;
        if (p1 || p2) penalty += 40;
      }
    };
    for (let r = 0; r < size; r++) checkLine(mod[r]);
    for (let c = 0; c < size; c++) {
      const col = new Int8Array(size);
      for (let r = 0; r < size; r++) col[r] = mod[r][c];
      checkLine(col);
    }
    // Rule 4: dark ratio
    let dark = 0;
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (mod[r][c]) dark++;
    const pct = (dark * 100) / (size * size);
    penalty += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return penalty;
  }

  function encodeQR(text) {
    const bytes = utf8Bytes(text);
    const version = chooseVersion(bytes.length);
    const dataCW = buildDataCodewords(bytes, version);
    const interleaved = interleaveBlocks(dataCW, version);
    const base = makeMatrix(version);
    placeData(base, interleaved);

    let bestMask = 0;
    let bestScore = Infinity;
    let bestMod = null;

    for (let mask = 0; mask < 8; mask++) {
      const candidate = base.mod.map((row) => new Int8Array(row));
      for (let r = 0; r < base.size; r++) {
        for (let c = 0; c < base.size; c++) {
          if (!base.isFunc[r][c] && maskCondition(mask, r, c)) {
            candidate[r][c] ^= 1;
          }
        }
      }
      writeFormatBits(candidate, base.size, mask);
      const score = computePenalty(candidate, base.size);
      if (score < bestScore) {
        bestScore = score;
        bestMask = mask;
        bestMod = candidate;
      }
    }

    return { version, size: base.size, mask: bestMask, modules: bestMod };
  }

  function toSVG(text, opts) {
    const o = Object.assign({ quietZone: 4, fg: '#0f172a', bg: '#ffffff', sizePx: 260 }, opts || {});
    const qr = encodeQR(text);
    const dim = qr.size + o.quietZone * 2;
    const paths = [];
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          paths.push(`M${c + o.quietZone},${r + o.quietZone}h1v1h-1z`);
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${o.sizePx}" height="${o.sizePx}" shape-rendering="crispEdges" role="img" aria-label="QR code for ${text.replace(/"/g, '&quot;')}"><rect width="${dim}" height="${dim}" fill="${o.bg}"/><path d="${paths.join('')}" fill="${o.fg}"/></svg>`;
  }

  global.MOCQR = { encodeQR, toSVG };
})(typeof window !== 'undefined' ? window : globalThis);
