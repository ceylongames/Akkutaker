// node tools/script.mjs <recording>: prints what each speaker says and its checksum
import { readFileSync } from 'node:fs'; import { vkey } from '../src/spoken.js';
for (const p of JSON.parse(readFileSync('si/batches.json'))[+process.argv[2]]) { const t = p.lines.map(l => l[1]).join('\n\n'); console.log(`## ${p.who} ${p.voice} ${t.length} ${vkey('', t)}\n${t}`); }
