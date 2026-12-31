// Plans the lines that have no clip yet into recordings of up to two speakers → appended to si/batches.json
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const L = JSON.parse(readFileSync('si/lines.json')), { voices } = JSON.parse(readFileSync('si/cast.json')), redo = new Set(JSON.parse(readFileSync('si/redo.json'))), B = JSON.parse(readFileSync('si/batches.json')).filter((_, i) => existsSync(`si/rec/${i}.wav`) || i < 36), MAX = 1750, P = [];
const V = {}; for (const who in L) for (const [k, t] of L[who]) if (redo.has(k) || !existsSync(`si/clips/${k}.mp3`)) (V[voices[who]] ||= []).push([k, t, who]);
for (const voice in V) { const l = V[voice], tot = l.reduce((a, x) => a + x[1].length, 0), parts = Math.max(1, Math.ceil(tot / 1100)), lim = tot / parts; let cur = null; for (const x of l) { if (!cur || cur.n >= lim) P.push(cur = { who: x[2], voice, n: 0, lines: [] }); cur.lines.push(x); cur.n += x[1].length; } }
P.sort((a, b) => b.n - a.n); const out = []; while (P.length) { const a = P.shift(), j = P.findIndex(b => b.voice !== a.voice && a.n + b.n <= MAX); out.push([a, ...(j < 0 ? [] : P.splice(j, 1))]); }
writeFileSync('si/batches.json', JSON.stringify([...B, ...out], null, 1)); out.forEach((b, i) => console.log(B.length + i, b.map(p => `${p.who}/${p.voice} ${p.lines.length}l ${p.n}`).join(' + '))); console.log(out.length, 'recordings left');
