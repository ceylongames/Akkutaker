// Groups the spoken lines into recordings of at most two speakers → si/batches.json
import { readFileSync, writeFileSync } from 'node:fs';
const L = JSON.parse(readFileSync('si/lines.json')), { voices } = JSON.parse(readFileSync('si/cast.json')), MAX = 950, parts = [];
for (const who in L) { if (!voices[who]) throw Error('no voice for ' + who); let cur = null; for (const [k, t] of L[who]) { if (!cur || cur.n + t.length > MAX || cur.lines.length >= 20) parts.push(cur = { who, voice: voices[who], n: 0, lines: [] }); cur.lines.push([k, t]); cur.n += t.length + 6; } }
parts.sort((a, b) => b.n - a.n); const out = []; while (parts.length) { const a = parts.shift(), j = parts.findIndex(b => b.who !== a.who && b.voice !== a.voice && a.n + b.n <= MAX); out.push([a, ...(j < 0 ? [] : parts.splice(j, 1))]); }
writeFileSync('si/batches.json', JSON.stringify(out, null, 1)); console.log(out.length, 'recordings', out.flat().reduce((s, p) => s + p.lines.length, 0), 'lines');
