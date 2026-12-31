// Sinhala text of the story, looked up by the original line. EN goes the other way (used to choose gestures).
import SI_MAP from '../si/si.json';
export const EN = {}; for (const k in SI_MAP) EN[SI_MAP[k]] ??= k;
export const tr = s => SI_MAP[s] || s;
const F = new Set(['n', 'd', 'sub', 'text', 'verb', 'spot', 'cargo', 'l']), A = new Set(['lines', 'say', 'dec', 'bark', 'oneShot', 'rage']), line = s => { if (typeof s !== 'string' || s[0] === '@') return s; const i = s.indexOf(':'); return s.slice(0, i + 1) + tr(s.slice(i + 1)); };
const seen = new Set(); export function translate(v) { if (!v || typeof v !== 'object' || seen.has(v)) return; seen.add(v); for (const k in v) { const x = v[k]; if (typeof x === 'string' && F.has(k)) v[k] = tr(x); else if (A.has(k) && Array.isArray(x)) v[k] = x.map(line); else translate(x); } }
