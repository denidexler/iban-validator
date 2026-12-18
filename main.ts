import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
for (const name of readdirSync(inDir)) {
  if (!name.endsWith('.in')) continue;
  const buf = readFileSync(inDir + '/' + name);
  const out = new Array(1024);
  let outLen = 0;
  let len = 0, rem = 0, bad = 0, c0 = 0, c1 = 0, first4 = 0;
  // first4 packs values of first 4 chars for rearrangement: we process chars 4..end first via two passes per line is complex;
  // instead accumulate rem over chars in order then adjust: value = body*10^k + head; handle by storing head digits string values
  let head = [];
  const flush = () => {
    if (c0 < 65 || c0 > 90 || c1 < 65 || c1 > 90) { out[outLen++] = 'XX INVALID'; }
    else {
      let ok = !bad && len >= 15 && len <= 34;
      if (ok) {
        let r = rem;
        for (const v of head) r = v >= 10 ? (r * 100 + v) % 97 : (r * 10 + v) % 97;
        ok = r === 1;
      }
      out[outLen++] = String.fromCharCode(c0, c1) + (ok ? ' VALID' : ' INVALID');
    }
    len = 0; rem = 0; bad = 0; c0 = 0; c1 = 0; head = [];
  };
  for (let i = 0; i < buf.length; i++) {
    let b = buf[i];
    if (b === 10) { flush(); continue; }
    if (b === 32) continue;
    if (b >= 97 && b <= 122) b -= 32;
    const pos = len++;
    if (pos === 0) c0 = b; else if (pos === 1) c1 = b;
    let v;
    if (b >= 48 && b <= 57) v = b - 48;
    else if (b >= 65 && b <= 90) v = b - 55;
    else { bad = 1; continue; }
    if (pos < 2 && v < 10) bad = 1;
    if ((pos === 2 || pos === 3) && v >= 10) bad = 1;
    if (pos < 4) head.push(v);
    else rem = v >= 10 ? (rem * 100 + v) % 97 : (rem * 10 + v) % 97;
  }
  writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', out.slice(0, outLen).join('\n') + '\n');
}
