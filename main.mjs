// Bulk IBAN checksum validator: pure JavaScript, no compiled code.
// Per line: strip spaces, uppercase, CC + check digits + body;
// valid iff 15-34 chars, pattern LLDD[A-Z0-9]+, rearranged number = 1 mod 97.
// Body is scanned two bytes at a time: the input is viewed as a
// Uint16Array (little-endian pairs) into a packed pair table,
// entry = (r << 7) | lengthDelta, where r is a compact row index for
// (multiplierCode, lengthDelta, pairValue mod 97) -- 328 rows -- and
// an invalid pair is code 64. Rows are split by lengthDelta and each
// transition row is offset by that delta, so the accumulator (always
// 0-96 in the pair loop) advances as TR[entry + acc], avoiding
// multiply, modulo and masking per pair; the pair loop is unrolled
// four deep with a bit-64 test for special pairs. Length deltas are
// summed by accumulating the entries themselves: the row part is a
// multiple of 128, so the low 7 bits of the sum are the total delta
// (lines over 128 bytes recount exactly). Invalid bytes fold into
// the target accumulator (tgt = -1, never matched). Newlines are
// fused into the pair table (codes 66-69) and sentinel newlines are
// appended past the real input, so the pair loop needs no bounds
// check; a single-char table aligns odd body starts to even offsets.
// The header fast path uses letter/digit value tables (255 = wrong
// class, one OR test) and folds the header into a required
// body-accumulator target via a 520-entry REDT table (10^6 mod 97 =
// 27, and 27 inverse mod 97 is 18), so validity is one compare.
// Output lines are written as two little-endian u32 stores via DataView.
import { readdirSync, openSync, fstatSync, readSync, closeSync, writeFileSync } from 'node:fs';

const T = new Uint8Array(256).fill(255); // char -> value (digit 0-9, letter 10-35)
for (let c = 48; c <= 57; c++) T[c] = c - 48;
for (let c = 65; c <= 90; c++) T[c] = c - 55;
for (let c = 97; c <= 122; c++) T[c] = c - 87;
const HT = new Uint8Array(256).fill(255); // letter -> value 10-35, else 255
const DT = new Uint8Array(256).fill(255); // digit -> value 0-9, else 255
for (let c = 48; c <= 57; c++) DT[c] = c - 48;
for (let c = 65; c <= 90; c++) HT[c] = c - 55;
for (let c = 97; c <= 122; c++) HT[c] = c - 87;

// Pair table, indexed by little-endian byte pair b1 | (b2 << 8).
// Default entry 64 = length delta 64 (invalid pair).
// Only alnum/space pairs (63 x 63) need real entries.
const PK = new Uint16Array(65536).fill(64);
// Single-char table for aligning odd body starts: (r << 7) | delta,
// delta 64 invalid, 70 newline, 0 space.
const ST = new Uint16Array(256).fill(64);
{
  const V = new Uint8Array(256);        // char -> value (space = 0)
  const MC = new Uint8Array(256);       // char -> multiplier code (0, 1, 2)
  const DL = new Uint8Array(256);       // char -> length delta (space = 0)
  const NM = new Uint8Array(256).fill(1); // multiplier applied to previous value
  const chars = [32];
  for (let c = 48; c <= 57; c++) { V[c] = c - 48; MC[c] = 1; DL[c] = 1; NM[c] = 10; chars.push(c); }
  for (let c = 65; c <= 90; c++) { V[c] = c - 55; MC[c] = 2; DL[c] = 1; NM[c] = 100; chars.push(c); }
  for (let c = 97; c <= 122; c++) { V[c] = c - 87; MC[c] = 2; DL[c] = 1; NM[c] = 100; chars.push(c); }
  for (const b1 of chars) {
    const v1 = V[b1], mc1 = MC[b1], dl1 = DL[b1];
    for (const b2 of chars) {
      const mc = mc1 + MC[b2];
      const dl = dl1 + DL[b2];
      const vm = (v1 * NM[b2] + V[b2]) % 97;
      const r = mc === 0 ? 0 : mc === 1 ? 1 + vm : mc === 2 ? (dl === 1 ? 1 + vm : 37 + vm) : mc === 3 ? 134 + vm : 231 + vm;
      PK[b1 | (b2 << 8)] = (r << 7) | dl;
    }
  }
  for (let b = 0; b < 256; b++) {
    if (b === 32) PK[b | (10 << 8)] = 67;
    else if (DL[b]) PK[b | (10 << 8)] = ((1 + V[b]) << 7) | 66;
    else PK[b | (10 << 8)] = 68;
    PK[10 | (b << 8)] = 69;
  }
  ST[32] = 0;
  for (let c = 48; c <= 57; c++) ST[c] = ((1 + (c - 48)) << 7) | 1;
  for (let c = 65; c <= 90; c++) ST[c] = ((1 + (c - 55)) << 7) | 1;
  for (let c = 97; c <= 122; c++) ST[c] = ((1 + (c - 87)) << 7) | 1;
  ST[10] = 70;
}

// Transition table: TR[(r << 7) + dl + acc] = (acc * 10^mc + vm) mod 97
// for the (mc, dl, vm) row r encodes, so TR[entry + acc] advances the
// accumulator. Built incrementally.
const TR = new Uint8Array(328 * 128);
{
  const step = [1, 10, 3, 30, 9]; // 10^mc mod 97 for mc = 0..4
  const row = (mc, vm, dl, r) => {
    const st = step[mc];
    const base = (r << 7) + dl;
    let val = vm;
    for (let acc = 0; acc < 97; acc++) {
      TR[base + acc] = val;
      val += st;
      if (val >= 97) val -= 97;
    }
  };
  row(0, 0, 0, 0);
  for (let vm = 0; vm < 10; vm++) row(1, vm, 1, 1 + vm);
  for (let vm = 10; vm <= 35; vm++) row(2, vm, 1, 1 + vm);
  for (let vm = 0; vm < 97; vm++) { row(2, vm, 2, 37 + vm); row(3, vm, 2, 134 + vm); row(4, vm, 2, 231 + vm); }
}

// TGT: header value mod 97 -> required body accumulator for validity.
// REDT: header index v0 * 9 + v1 * 3 + v2 * 10 + v3 (header value mod
// 97, since 100 = 3 mod 97) -> acc target. Index range is 120..519.
const TGT = new Uint8Array(97);
const REDT = new Uint8Array(520);
{
  for (let hm = 0; hm < 97; hm++) { let t = ((1 - hm) * 18) % 97; if (t < 0) t += 97; TGT[hm] = t; }
  for (let i = 0; i < 520; i++) REDT[i] = TGT[i % 97];
}

// Slow header scan for lines whose first four bytes are not LLDD
// (spaces, invalid pattern, short lines). Results via H:
// [i, c1, c2, bad, accTarget, pos, ended]; accTarget valid iff pos = 4.
const H = new Int32Array(7);
function slowHeader(bytes, i) {
  let c1 = 88, c2 = 88, bad = 0, hacc = 0, pos = 0, ended = 0;
  while (pos < 4) {
    const b = bytes[i];
    if (b === 10) { i++; ended = 1; break; }
    i++;
    if (b === 32) continue;
    const v = T[b];
    if (pos < 2) {
      if (v < 10 || v > 35) { bad = 1; c1 = 88; c2 = 88; }
      else { if (pos === 0) c1 = v + 55; else if (!bad) c2 = v + 55; hacc = hacc * 100 + v; }
    } else {
      if (v > 9) bad = 1; else hacc = hacc * 10 + v;
    }
    pos++;
    if (pos === 4) hacc = TGT[hacc % 97];
  }
  H[0] = i; H[1] = c1; H[2] = c2; H[3] = bad; H[4] = hacc; H[5] = pos; H[6] = ended;
}

let outBuf = null;
let outView = null; // reused across files; written out before the next solve

// buf holds n real bytes plus at least 64 sentinel newlines past n,
// and buf.byteOffset is even so the Uint16Array view is aligned.
function solve(buf, n) {
  const bytes = new Uint8Array(buf.buffer, buf.byteOffset, n + 64);
  const pairs = new Uint16Array(buf.buffer, buf.byteOffset, (n + 64) >> 1);
  const PKl = PK, TRl = TR, STl = ST, HTl = HT, DTl = DT, REDTl = REDT;
  const need = (n >> 1) + 1024;
  if (!outBuf || outBuf.length < need) { outBuf = new Uint8Array(need); outView = new DataView(outBuf.buffer); }
  let out = outBuf;
  let o = 0, s = 0;
  while (s < n) {
    let i = s, cc = 0x5858, pos = 0, acc = 0, ended = 0, tgt = -1, posAcc = 0;
    {
      const v0 = HTl[bytes[s]], v1 = HTl[bytes[s + 1]], v2 = DTl[bytes[s + 2]], v3 = DTl[bytes[s + 3]];
      if ((v0 | v1 | v2 | v3) !== 255) {
        cc = (v0 + 55) | ((v1 + 55) << 8);
        tgt = REDTl[v0 * 9 + v1 * 3 + v2 * 10 + v3];
        pos = 4; i = s + 4;
      }
    }
    if (pos === 0) {
      slowHeader(bytes, i);
      i = H[0]; cc = H[1] | (H[2] << 8); tgt = H[5] === 4 && !H[3] ? H[4] : -1; pos = H[5]; ended = H[6];
    }
    if (!ended) {
      if (i & 1) {
        const x = STl[bytes[i]];
        const d = x & 127;
        i++;
        if (d === 70) ended = 1;
        else if (d === 64) tgt = -1;
        else { acc = TRl[x + acc]; pos += d; }
      }
      if (!ended) {
        let j = i >> 1;
        while (true) {
          let x;
          while (true) {
            x = PKl[pairs[j++]];
            if (x & 64) break;
            const y = PKl[pairs[j++]];
            if (y & 64) {
              acc = TRl[x + acc];
              posAcc += x;
              x = y;
              break;
            }
            const z = PKl[pairs[j++]];
            if (z & 64) {
              acc = TRl[x + acc];
              acc = TRl[y + acc];
              posAcc += x + y;
              x = z;
              break;
            }
            const p = PKl[pairs[j++]];
            if (p & 64) {
              acc = TRl[x + acc];
              acc = TRl[y + acc];
              acc = TRl[z + acc];
              posAcc += x + y + z;
              x = p;
              break;
            }
            acc = TRl[x + acc];
            acc = TRl[y + acc];
            acc = TRl[z + acc];
            acc = TRl[p + acc];
            posAcc += x + y + z + p;
          }
          const d = x & 127;
          if (d === 64) { tgt = -1; continue; }
          if (d === 66) { acc = TRl[(x & ~127) + 1 + acc]; pos++; }
          else if (d === 68) tgt = -1;
          i = ((j - 1) << 1) + (d === 69 ? 1 : 2);
          break;
        }
      }
    }
    if (i - s > 128) { pos = 0; for (let k = s; k < i; k++) { const b = bytes[k]; if (b !== 32 && b !== 10) pos++; } }
    else pos += posAcc & 127;
    if (pos < 2) cc = 0x5858;
    if (o + 11 > out.length) {
      const no = new Uint8Array(out.length * 2);
      no.set(out.subarray(0, o));
      out = no;
      outBuf = out;
      outView = new DataView(out.buffer);
    }
    const valid = acc === tgt && ((pos - 15) >>> 0) <= 19;
    if (valid) {
      outView.setUint32(o, cc | 0x56200000, true);
      outView.setUint32(o + 4, 0x44494c41, true);
      out[o + 8] = 10; o += 9;
    } else {
      outView.setUint32(o, cc | 0x49200000, true);
      outView.setUint32(o + 4, 0x4c41564e, true);
      out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10; o += 11;
    }
    s = i;
  }
  return out.subarray(0, o);
}

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
for (const name of readdirSync(inDir)) {
  if (!name.endsWith('.in')) continue;
  const fd = openSync(inDir + '/' + name, 'r');
  const size = fstatSync(fd).size;
  let buf = Buffer.allocUnsafe(size + 64);
  if (buf.byteOffset & 1) buf = Buffer.from(buf); // keep u16 view aligned
  let read = 0;
  while (read < size) {
    const got = readSync(fd, buf, read, size - read, read);
    if (!got) break;
    read += got;
  }
  closeSync(fd);
  buf.fill(10, read, read + 64);
  writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', solve(buf, read));
}
