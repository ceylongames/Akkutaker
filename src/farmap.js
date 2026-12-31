// ============ THE MAINLAND: plan of a 20 km land around the first island (towns, highways, hills, lakes). Pure maths, no drawing ============
import { THREE, NODES, clamp, lerp, smooth, hyp } from './config.js';
export const FX = 610, FZ = -100, FR = 16400, CH = 320, ST = 10, FN = CH / ST; // centre, half size (1 unit = 0.6 m, so about 20 km across), chunk, mesh step
const h2 = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = h2(i, j), b = h2(i + 1, j), c = h2(i, j + 1), d = h2(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
export const rng = s => { let a = Math.imul(s ^ 0x9e3779b9, 2654435761) >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
export const sIn = (x, z) => (((x - FX) / 1290) ** 4 + ((z - FZ) / 1600) ** 4) ** .25;
export const sOut = (x, z) => (((x - FX) / FR) ** 4 + ((z - FZ) / FR) ** 4) ** .25 + .05 * (noise(x / 2600 + 9, z / 2600) - .5) + .012 * (noise(x / 420, z / 420 + 5) - .5);
export const high = (x, z) => smooth(.52, .72, noise(x / 3300 + 31, z / 3300 + 7)); // hill country
export const dryness = (x, z) => smooth(.45, .62, noise(x / 4100 + 3, z / 4100 + 61));
const lake = (x, z) => noise(x / 1150 + 77, z / 1150 + 13);
export function nat(x, z) { // the land before roads and towns are cut into it
  const a = sIn(x, z), b = sOut(x, z); if (a < 1.2 || b > 1.01) return -4; const hl = high(x, z);
  let h = 1.6 + 2 * noise(x / 640, z / 640) + hl * (noise(x / 980 + 4, z / 980) ** 1.6 * 84 + noise(x / 270, z / 270 + 8) * 17) + (1 - hl) * Math.max(0, noise(x / 420 + 6, z / 420) - .62) * 52;
  const l = lake(x, z); if (l < .24) h = lerp(-4, h, smooth(.15, .235, l)); return lerp(-4, lerp(h, -4, smooth(.978, .998, b)), smooth(1.22, 1.34, a));
}
// ---------- Names ----------
const A = [['Pol', 'පොල්'], ['Kos', 'කොස්'], ['Amba', 'අඹ'], ['Del', 'දෙල්'], ['Kesel', 'කෙසෙල්'], ['Mee', 'මී'], ['Rath', 'රත්'], ['Kalu', 'කළු'], ['Sudu', 'සුදු'], ['Maha', 'මහ'], ['Kuda', 'කුඩා'], ['Gal', 'ගල්'], ['Uda', 'උඩ'], ['Pahala', 'පහළ'], ['Nelum', 'නෙළුම්'], ['Thal', 'තල්'], ['Kithul', 'කිතුල්'], ['Bo', 'බෝ'], ['Weli', 'වැලි'], ['Hal', 'හල්']];
const B = [['gama', 'ගම'], ['watta', 'වත්ත'], ['deniya', 'දෙණිය'], ['pitiya', 'පිටිය'], ['thota', 'තොට'], ['kanda', 'කන්ද'], ['wewa', 'වැව'], ['mulla', 'මුල්ල'], ['goda', 'ගොඩ'], ['oya', 'ඔය']];
// ---------- Towns, streets and highways ----------
export const FT = [], fNodes = [], fEdges = []; const fAt = new Map();
const node = (k, x, z, y, fix) => { const i = fNodes.length; fNodes.push({ k, x, z, y, fix, out: [] }); return i; }, link = (a, b, urban) => { const p = fNodes[a], q = fNodes[b]; fEdges.push({ a, b, len: hyp(p.x - q.x, p.z - q.z), urban: !!urban, bridge: false }); };
{ const R = rng(2027), used = new Set(), GS = 2300, grid = {};
  for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) for (let k = 0; k < 14; k++) {
    const x = FX + i * GS + (R() - .5) * 900, z = FZ + j * GS + (R() - .5) * 900, r0 = R(); if (sOut(x, z) > .955 || sIn(x, z) < 1.75 || nat(x, z) < 1.2 || lake(x, z) < .3) continue;
    const big = r0 < .16, nx = big ? 4 + (R() * 2 | 0) : 2 + (R() * 2.4 | 0), nz = big ? 4 : 2 + (R() * 2.2 | 0); let n; do n = R() * 200 | 0; while (used.has(n)); used.add(n); const a = A[n % 20], b = B[n / 20 | 0]; let y = 0; for (let q = 0; q < 8; q++) y += nat(x + Math.cos(q * .785) * 110, z + Math.sin(q * .785) * 110) / 8;
    const t = { i: FT.length, key: 'f' + FT.length, x, z, nx, nz, big, y: Math.max(1.8, y), en: a[0] + b[0], si: a[1] + b[1], r: hyp(nx * 34, nz * 31) + 14, hl: high(x, z), dry: dryness(x, z) }; FT.push(t); grid[i + ',' + j] = t;
    t.N = []; for (let p = 0; p < nx; p++) for (let q = 0; q < nz; q++) t.N.push(node(t.key + '_' + p + q, x + (p - (nx - 1) / 2) * 68, z + (q - (nz - 1) / 2) * 62, t.y, 1)); for (let p = 0; p < nx; p++) for (let q = 0; q < nz; q++) { if (p + 1 < nx) link(t.N[p * nz + q], t.N[(p + 1) * nz + q], 1); if (q + 1 < nz) link(t.N[p * nz + q], t.N[p * nz + q + 1], 1); } break; }
  const near = (t, x, z) => t.N.reduce((b, i) => hyp(fNodes[i].x - x, fNodes[i].z - z) < hyp(fNodes[b].x - x, fNodes[b].z - z) ? i : b); let rn = 0;
  const road = (a, b, major) => { const P = fNodes[a], Q = fNodes[b], D = hyp(P.x - Q.x, P.z - Q.z), nx = -(Q.z - P.z) / D, nz = (Q.x - P.x) / D, m = Math.max(2, Math.round(D / 72)), am = (R() - .5) * D * .16, s = R() * 50; let last = a; for (let i = 1; i < m; i++) { const t = i / m, e = smooth(0, .15, t) * smooth(1, .85, t), o = Math.sin(t * Math.PI) * am + e * (noise(t * D / 420 + s, s) - .5) * 230, x = lerp(P.x, Q.x, t) + nx * o, z = lerp(P.z, Q.z, t) + nz * o, k = node((major ? 'Hf' : 'zf') + rn++, x, z, Math.max(1.4, nat(x, z)), 0); link(last, k); last = k; } link(last, b); };
  for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) { const t = grid[i + ',' + j]; if (!t) continue; for (const [di, dj] of [[1, 0], [0, 1]]) { let u = null; for (let k = 1; k < 4 && !u; k++) u = grid[(i + di * k) + ',' + (j + dj * k)]; if (!u) continue; let ok = 1; for (let q = 1; q < 24; q++) if (sIn(lerp(t.x, u.x, q / 24), lerp(t.z, u.z, q / 24)) < 1.5) ok = 0; if (ok) road(near(t, u.x, u.z), near(u, t.x, t.z), t.big || u.big || (di ? j % 2 === 0 : i % 2 === 0)); } }
  // Causeways from the first island
  for (const k of ['gwN', 'gwE', 'gwS', 'gwW']) { const [x, z] = NODES[k], g = node(k, x, z, 1.3, 1), t = FT.reduce((b, q) => hyp(q.x - x, q.z - z) < hyp(b.x - x, b.z - z) ? q : b); fNodes[g].gate = 1; road(g, near(t, x, z), 1); }
  // Gentle gradients: pull neighbouring road heights together
  for (let k = 0; k < 60; k++) for (const e of fEdges) { const a = fNodes[e.a], b = fNodes[e.b], d = b.y - a.y, mx = e.len * .085, o = Math.abs(d) - mx; if (o <= 0 || a.fix && b.fix) continue; const s = Math.sign(d) * o * (a.fix || b.fix ? 1 : .5); if (!a.fix) a.y += s; if (!b.fix) b.y -= s; } }
// ---------- Fast lookups ----------
const EC = 160, eb = new Map(), tb = new Map(), key = (i, j) => i * 4096 + j, put = (m, k, v) => { const l = m.get(k); l ? l.push(v) : m.set(k, [v]); };
for (const e of fEdges) { const a = fNodes[e.a], b = fNodes[e.b], n = Math.ceil(e.len / 60), seen = new Set(); for (let q = 0; q <= n; q++) { const x = lerp(a.x, b.x, q / n), z = lerp(a.z, b.z, q / n); for (const dx of [-85, 0, 85]) for (const dz of [-85, 0, 85]) { const k = key(Math.floor((x + dx) / EC), Math.floor((z + dz) / EC)); if (!seen.has(k)) { seen.add(k); put(eb, k, e); } } } }
for (const t of FT) for (let i = Math.floor((t.x - t.r - 110) / 640); i <= Math.floor((t.x + t.r + 110) / 640); i++) for (let j = Math.floor((t.z - t.r - 110) / 640); j <= Math.floor((t.z + t.r + 110) / 640); j++) put(tb, key(i, j), t);
export const farRoads = (x, z) => eb.get(key(Math.floor(x / EC), Math.floor(z / EC)));
export const farTown = (x, z, pad = 0) => (tb.get(key(Math.floor(x / 640), Math.floor(z / 640))) || []).find(t => hyp(t.x - x, t.z - z) < t.r + pad);
const RD = { d: 1e9, y: 0, e: null };
function roadAt(x, z) { RD.d = 1e9; const l = farRoads(x, z); if (l) for (const e of l) { const a = fNodes[e.a], b = fNodes[e.b], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (e.len * e.len)), d = hyp(x - a.x - dx * t, z - a.z - dz * t); if (d < RD.d) { RD.d = d; RD.y = a.y + (b.y - a.y) * t; RD.e = e; } } return RD; }
const C = c => new THREE.Color(c), K = { grass: C('#74933f'), hill: C('#4b7f38'), dry: C('#9a9a4c'), p1: C('#86b544'), p2: C('#a3b84a'), p3: C('#5f8f38'), sand: C('#e6d29a'), rock: C('#8b887c'), town: C('#a39884'), jungle: C('#3f7033'), verge: C('#9a8f62'), bund: C('#8f8a4a') }, k = new THREE.Color();
export const paddy = (x, z) => smooth(.5, .62, noise(x / 700 + 41, z / 700)) * (1 - high(x, z)) * (1 - dryness(x, z) * .6);
export const woods = (x, z) => noise(x / 520 + 15, z / 520 + 90);
// One chunk's grid of heights and colours. home(x, z) gives the first island's own height inside its area, or null.
const cache = new Map(); export function lattice(ci, cj, home) {
  const id = key(ci, cj); let L = cache.get(id); if (L) return L; if (cache.size > 500) { let n = 0; for (const q of cache.keys()) { cache.delete(q); if (++n > 200) break; } }
  const N = FN + 1, h = new Float32Array(N * N), c = new Float32Array(N * N * 3), p = new Float32Array(N * N); let mx = -9;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = ci * CH + i * ST, z = cj * CH + j * ST, q = j * N + i, o = home(x, z), a = sIn(x, z); let y, d = 1e9; if (o !== null) y = o; else { y = nat(x, z); const t = farTown(x, z, 100); if (t) y = lerp(t.y, y, smooth(t.r, t.r + 95, hyp(t.x - x, t.z - z))); roadAt(x, z); d = RD.d; if (d < 85) y = lerp(RD.y, y, smooth(17, 17 + clamp(Math.abs(RD.y - y) * 2.2, 12, 62), d)); }
    h[q] = y; if (y > mx) mx = y; const hl = high(x, z), dr = dryness(x, z), pd = o === null && y < 6 ? paddy(x, z) : 0; k.copy(K.grass).lerp(K.hill, clamp(hl * .8 + y / 60)).lerp(K.dry, dr * (1 - hl) * .75); k.lerp(K.jungle, smooth(.55, .75, woods(x, z)) * .6);
    if (pd > .05 && d > 24) { const u = Math.floor(x / 30), v = Math.floor(z / 20), e = (x % 30 + 30) % 30 < ST || (z % 20 + 20) % 20 < ST; k.lerp(e ? K.bund : [K.p1, K.p2, K.p3][Math.abs(u * 7 + v * 5) % 3], pd * .9); } p[q] = pd;
    if (y > 66) k.lerp(K.rock, clamp((y - 66) / 30) * .45); if (y < 1) k.lerp(K.sand, smooth(1, .2, y)); const t = farTown(x, z, 14); if (t) k.lerp(K.town, .5 * smooth(t.r + 14, t.r - 20, hyp(t.x - x, t.z - z))); if (d < 16) k.lerp(K.verge, .3); if (a < 1.3 && y > 0) k.lerp(K.sand, .5);
    const s = .88 + .24 * noise(x / 37, z / 41); c[q * 3] = k.r * s; c[q * 3 + 1] = k.g * s; c[q * 3 + 2] = k.b * s; }
  L = { h, c, p, mx }; cache.set(id, L); return L;
}
export function farH(x, z, home) { const ci = Math.floor(x / CH), cj = Math.floor(z / CH), L = lattice(ci, cj, home).h, fx = (x - ci * CH) / ST, fz = (z - cj * CH) / ST, i = Math.min(FN - 1, fx | 0), j = Math.min(FN - 1, fz | 0), u = fx - i, v = fz - j, q = j * (FN + 1) + i, a = L[q], b = L[q + 1], c = L[q + FN + 1], d = L[q + FN + 2]; return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); }
export const farC = (x, z, home, out) => { const ci = Math.floor(x / CH), cj = Math.floor(z / CH), c = lattice(ci, cj, home).c, q = (Math.round((z - cj * CH) / ST) * (FN + 1) + Math.round((x - ci * CH) / ST)) * 3; out[0] = c[q]; out[1] = c[q + 1]; out[2] = c[q + 2]; };
