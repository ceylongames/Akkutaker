// Joins the numbered Sinhala lines (si/1-3.txt) with their English originals (si/en.json) into si/si.json, which the game reads
import { readFileSync, writeFileSync } from 'node:fs';
const en = JSON.parse(readFileSync('si/en.json', 'utf8')), si = {}; for (const f of ['1', '2', '3']) for (const l of readFileSync(`si/${f}.txt`, 'utf8').split('\n')) { const i = l.indexOf('|'); if (i > 0) si[+l.slice(0, i)] = l.slice(i + 1).trim(); }
const out = {}, miss = []; en.forEach(([e], i) => { if (si[i]) out[e] = si[i]; else miss.push(i); }); writeFileSync('si/si.json', JSON.stringify(out, null, 0)); console.log(Object.keys(out).length + ' lines', miss.length ? 'missing ' + miss : '');
