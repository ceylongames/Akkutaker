// Cuts one recording (WAV) into its lines at the silences that best fit the length of each line.
import { execFileSync } from 'node:child_process';
export function pcm(file, sr = 24000) { const b = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-ac', '1', '-ar', String(sr), '-f', 's16le', '-'], { maxBuffer: 1 << 29 }); return new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~1))); }
export function split(x, texts, sr = 24000) {
  const H = sr / 100, n = Math.floor(x.length / H), e = Array.from({ length: n }, (_, i) => { let s = 0; for (let j = 0; j < H; j++) s += x[i * H + j] ** 2; return Math.sqrt(s / H); }), th = Math.max(60, [...e].sort((a, b) => a - b)[Math.floor(n * .9)] * .045);
  let a = 0, z = n - 1; while (a < n && e[a] < th) a++; while (z > a && e[z] < th) z--;
  const gaps = []; for (let i = a, s = -1; i <= z; i++) { if (e[i] < th) { if (s < 0) s = i; } else { if (s >= 0 && i - s >= 12) gaps.push([s, i]); s = -1; } }
  const N = texts.length; if (gaps.length < N - 1) return { ok: false, why: `${gaps.length} pauses for ${N} lines` };
  // spoken frames before each gap, so pauses inside a line do not count as speech
  const quiet = gaps.map((g, i) => gaps.slice(0, i).reduce((s, q) => s + q[1] - q[0], 0)), total = z - a - gaps.reduce((s, g) => s + g[1] - g[0], 0), at = gaps.map((g, i) => g[0] - a - quiet[i]), W = texts.map(t => t.replace(/[^\p{L}\d]/gu, '').length + 2), sum = W.reduce((p, q) => p + q), want = W.map(w => w / sum * total);
  const cost = (i, d) => { const r = Math.log(Math.max(d, 5) / want[i]); return r * r * 6; }, pause = g => -Math.min(1.6, (g[1] - g[0]) / 60) * 1.5;
  let D = [new Map([[-1, [0, null]]])]; for (let i = 0; i < N - 1; i++) { const M = new Map(); for (const [p, node] of D[i]) for (let g = p + 1; g < gaps.length - (N - 2 - i); g++) { const c = node[0] + cost(i, at[g] - (p < 0 ? 0 : at[p])) + pause(gaps[g]); if (!M.has(g) || M.get(g)[0] > c) M.set(g, [c, p]); } D.push(M); }
  let best = Infinity, last = -1; for (const [g, node] of D[N - 1]) { const c = node[0] + cost(N - 1, total - (g < 0 ? 0 : at[g])); if (c < best) { best = c; last = g; } }
  const cuts = []; for (let i = N - 1, g = last; i > 0; i--) { cuts.unshift(g); g = D[i].get(g)[1]; }
  const seg = [], P = 5; for (let i = 0; i < N; i++) { const s = i ? gaps[cuts[i - 1]][1] : a, t = i < N - 1 ? gaps[cuts[i]][0] : z + 1; seg.push([Math.max(0, s - P) * H / sr, Math.min(n, t + P) * H / sr]); }
  const warn = seg.map(([s, t], i) => [i, +((t - s) * 100 / want[i]).toFixed(2)]).filter(([, r]) => r > 2.4 || r < .4); return { ok: true, seg, warn };
}
