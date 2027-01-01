// ============ BODYSHOP: smooth lofted shells that windows, doors, lamps and wheel arches are cut out of ============
import { THREE, clamp, lerp } from './config.js';

// Smooth curve through points that never overshoots them
export function curve(P) {
  const n = P.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0] || 1e-6));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => { if (x <= P[0][0]) return P[0][1]; if (x >= P[n - 1][0]) return P[n - 1][1]; let i = 0; while (x > P[i + 1][0]) i++; const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * P[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * P[i + 1][1] + (t3 - t2) * h * m[i + 1]; };
}
const fn = v => typeof v === 'function' ? v : Array.isArray(v) ? curve(v) : () => v;

// ---------- Decals: number plates, liveries and boards share one picture ----------
const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024; const cx = cv.getContext('2d'), cells = {}; let cn = 0;
export const decalTex = new THREE.CanvasTexture(cv); decalTex.colorSpace = THREE.SRGBColorSpace; decalTex.anisotropy = 4;
function cell(t, fg = '#111', bg = null, frame) {
  const k = [t, fg, bg].join('|'); if (cells[k]) return cells[k]; const i = cn++ % 32, x = i % 4 * 512, y = (i >> 2) * 128; cx.clearRect(x, y, 512, 128);
  if (bg) { cx.fillStyle = bg; cx.fillRect(x + 2, y + 2, 508, 124); } if (frame) { cx.strokeStyle = fg; cx.lineWidth = 7; cx.strokeRect(x + 11, y + 11, 490, 106); }
  cx.fillStyle = fg; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.font = '800 84px "Noto Sans Sinhala","Sinhala Sangam MN","Arial Narrow",sans-serif'; cx.fillText(t, x + 256, y + 68, 470); decalTex.needsUpdate = true;
  const w = bg ? 506 : Math.min(470, cx.measureText(t).width) + 16; return cells[k] = Object.assign([(x + 256 - w / 2) / 2048, 1 - (y + 125) / 1024, (x + 256 + w / 2) / 2048, 1 - (y + 3) / 1024], { as: bg ? 0 : w / 122 });
}

// ---------- Materials ----------
// kinds: 0 paint · 1 glass · 2 rubber and plastic · 3 metal · 4 cloth and skin · 6 decal
export const carMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, metalness: .22, clearcoat: 1, clearcoatRoughness: .04, side: THREE.DoubleSide, envMapIntensity: 1.15 });
carMat.onBeforeCompile = s => {
  s.uniforms.dMap = { value: decalTex }; s.vertexShader = 'attribute float mt;attribute vec2 duv;varying float vK;varying vec2 vD;varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=mt;vD=duv;vO=position;');
  s.fragmentShader = 'uniform sampler2D dMap;varying float vK;varying vec2 vD;varying vec3 vO;\n' + s.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
    if(vK>5.5){vec4 q=texture2D(dMap,vD);if(q.a<.5)discard;diffuseColor.rgb=q.rgb;}
    else if(vK<.5){float n=sin(vO.x*3.1+vO.z*1.7)*sin(vO.z*2.3-vO.y*4.)*.5+.5;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.27,.19),smoothstep(1.02,.42,vO.y)*(.12+.3*n));}`)
    .replace('#include <roughnessmap_fragment>', 'float dst=vK<.5?smoothstep(1.,.4,vO.y):0.;float roughnessFactor=vK<.5?roughness+dst*.3:vK<1.5?.06:vK<2.5?.72:vK<3.5?.24:vK<5.5?.85:.45;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vK<.5?metalness:vK<1.5?.3:vK<2.5?0.:vK<3.5?.92:0.;')
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nif(vK>1.5)material.clearcoat=0.;else material.clearcoatRoughness+=dst*.35;\n#endif');
};
export const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0b1214, roughness: .04, metalness: 0, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.5, reflectivity: .7 });
glassMat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a=clamp(diffuseColor.a+dot(totalSpecular,vec3(.4)),0.,1.);\n#include <opaque_fragment>'); };

// ---------- A bag of finished triangles ----------
export class Bag {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.u = []; }
  // Every triangle is wound to face the way its normals point, or the paint would shine like a mirror
  tri(a, b, d, q, k, uv) { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], X = d[0] - a[0], Y = d[1] - a[1], Z = d[2] - a[2], f = (y * Z - z * Y) * (a[3] + b[3] + d[3]) + (z * X - x * Z) * (a[4] + b[4] + d[4]) + (x * Y - y * X) * (a[5] + b[5] + d[5]); for (const v of f < 0 ? [a, d, b] : [a, b, d]) { this.p.push(v[0], v[1], v[2]); this.n.push(v[3], v[4], v[5]); this.c.push(q.r, q.g, q.b); this.m.push(k); uv ? this.u.push(...uv(v)) : this.u.push(0, 0); } }
  add(g, c, k = 0) { const P = g.attributes.position, N = g.attributes.normal, q = new THREE.Color(c), V = i => [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)]; for (let i = 0; i < P.count; i += 3) this.tri(V(i), V(i + 1), V(i + 2), q, k); }
  poly(v, c, k, uv) { const q = new THREE.Color(c); for (let i = 1; i < v.length - 1; i++) this.tri(v[0], v[i], v[i + 1], q, k, uv); }
  geo() { if (!this.p.length) return null; const g = new THREE.BufferGeometry(), at = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); at('position', this.p, 3); at('normal', this.n, 3); at('color', this.c, 3); at('mt', this.m, 1); at('duv', this.u, 2); g.computeBoundingSphere(); return g; }
}

// ---------- The shell ----------
const VIEW = { side: [2, 1, 0], front: [0, 1, 2], top: [0, 2, 1] }, area = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
export const ell = (x, y, a, b = a, n = 18) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.2832) * a, y + Math.sin(i / n * 6.2832) * b]);
export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export function round(P, r = .08, n = 4) { // polygon with its corners rounded off
  const o = []; P.forEach((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), q = Math.min(r, la * .45, lb * .45), A = [lerp(p[0], a[0], q / la), lerp(p[1], a[1], q / la)], B = [lerp(p[0], b[0], q / lb), lerp(p[1], b[1], q / lb)]; for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; o.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]); } }); return o;
}
export const inset = (P, d) => { const s = area(P) > 0 ? 1 : -1, n = P.length; return P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], e = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [-(v[1] - u[1]) / l * s, (v[0] - u[0]) / l * s]; }, A = e(a, p), B = e(p, b), x = A[0] + B[0], y = A[1] + B[1], k = d * 2 / Math.max(.6, x * x + y * y); return [p[0] + x * k, p[1] + y * k]; }); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export class Shell {
  constructor() { this.t = []; this.o = []; this.decals = []; }
  // Rounded-rectangle rings stacked from the sill up to the shoulder, rolled over, then closed along the spine
  loft(o, c, k = 0) {
    const side = fn(o.side ?? 1), front = fn(o.front ?? 0), rear = fn(o.rear ?? 0), top = fn(o.top), bot = fn(o.bot), taper = fn(o.taper ?? 1), { hw, lf, lr, rc = .4, bf = .1, br = .08, rs = .14, rh = .2, re = rh, crown = .05, n = 15, ns = 40, z0 = 0 } = o;
    const half = (w, F, R, r) => { const q = [], f = x => F - bf * (x / w) ** 2, b = x => -R + br * (x / w) ** 2, X = w - r, zf = f(X) - r, zr = b(X) + r; for (let i = 0; i < 9; i++) q.push([X * i / 9, f(X * i / 9)]); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI / 2; q.push([X + Math.sin(a) * r, zf + Math.cos(a) * r]); } for (let i = 0; i <= ns; i++) q.push([w, lerp(zf, zr, i / ns)]); for (let i = 1; i <= 7; i++) { const a = i / 7 * Math.PI / 2; q.push([X + Math.cos(a) * r, zr - Math.sin(a) * r]); } for (let i = 8; i >= 0; i--) q.push([X * i / 9, b(X * i / 9)]); return q; };
    const rows = []; let last; for (let i = 0; i <= n; i++) { const t = i / n; rows.push(half(hw * side(t), lf + front(t), lr + rear(t), rc).map(([x, z]) => (z += z0, [x * taper(z), lerp(bot(z), top(z) - rs, t), z]))); }
    const w1 = hw * side(1), F1 = lf + front(1), R1 = lr + rear(1); for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI / 2, q = 1 - Math.cos(a), s = Math.sin(a); rows.push(last = half(w1 - rh * q, F1 - re * q, R1 - re * q, Math.max(.08, rc - Math.min(rh, re) * q * .6)).map(([x, z]) => (z += z0, [x * taper(z), top(z) - rs + rs * s, z]))); }
    const a0 = F1 - re, b0 = R1 - re; for (const q of [.94, .82, .64, .42, .2, 0]) rows.push(last.map(([x, , z]) => { const e = Math.min(.7, (a0 + b0) * .35), Z = lerp(clamp(z, z0 - b0 + e, z0 + a0 - e), z, q); return [x * q, top(Z) + crown * (1 - q * q), Z]; }));
    const G = rows.map(r => [...r, ...r.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])]), N = G.length, m = G[0].length, nor = G.map((r, i) => r.map((p, j) => { const a = G[Math.min(N - 1, i + 1)][j], b = G[Math.max(0, i - 1)][j], d = r[(j + 1) % m], e = r[(j + m - 1) % m], ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = d[0] - e[0], vy = d[1] - e[1], vz = d[2] - e[2], x = uz * vy - uy * vz, y = ux * vz - uz * vx, z = uy * vx - ux * vy, l = Math.hypot(x, y, z); return l < 1e-7 || i === N - 1 ? [0, 1, 0] : [x / l, y / l, z / l]; }));
    const s = nor[3][20][0] < 0 ? -1 : 1, V = (i, j) => [...G[i][j % m], ...(i === N - 1 ? nor[i][j % m] : nor[i][j % m].map(v => v * s))]; for (let i = 0; i < N - 1; i++) for (let j = 0; j < m; j++) for (const v of [[V(i, j), V(i + 1, j), V(i + 1, j + 1)], [V(i, j), V(i + 1, j + 1), V(i, j + 1)]]) { const T = { v, c, k }; this.t.push(T); this.o.push(T.v); } return this;
  }
  // Cut a flat outline, seen from the side, front or top, out of the surface. s picks which side (+1, -1, or 0 for both)
  cut(view, P, c, k = 0, { s = 0, d = 0, on, del, copy, min = .12 } = {}) {
    const [U, V, D] = VIEW[view]; let tr = [P]; if (area(P) < 0) tr = [P.slice().reverse()]; { const Q = tr[0], n = Q.length; if (!Q.every((p, i) => { const a = Q[(i + 1) % n], b = Q[(i + 2) % n]; return (a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0]) > -1e-6; })) { const v = Q.map(p => new THREE.Vector2(...p)); tr = THREE.ShapeUtils.triangulateShape(v, []).map(f => f.map(i => Q[i])).map(f => area(f) < 0 ? f.reverse() : f); } }
    const got = []; for (const C of tr) { const x0 = Math.min(...C.map(p => p[0])), x1 = Math.max(...C.map(p => p[0])), y0 = Math.min(...C.map(p => p[1])), y1 = Math.max(...C.map(p => p[1])), out = [];
      for (const T of this.t) {
        let a = 1e9, b = -1e9, e = 1e9, f = -1e9, nn = 0; for (const p of T.v) { a = Math.min(a, p[U]); b = Math.max(b, p[U]); e = Math.min(e, p[V]); f = Math.max(f, p[V]); nn += p[3 + D]; } nn /= T.v.length;
        if (b <= x0 || a >= x1 || f <= y0 || e >= y1 || (s ? nn * s : Math.abs(nn)) < min || on && !on(T)) { out.push(T); continue; }
        let v = T.v; const off = []; for (let i = 0; i < C.length && v.length > 2; i++) { const A = C[i], B = C[(i + 1) % C.length], g = p => (B[0] - A[0]) * (p[V] - A[1]) - (B[1] - A[1]) * (p[U] - A[0]), I = [], O = []; for (let j = 0; j < v.length; j++) { const p = v[j], q = v[(j + 1) % v.length], dp = g(p), dq = g(q); (dp >= 0 ? I : O).push(p); if (dp >= 0 !== dq >= 0) { const m = mix(p, q, dp / (dp - dq)); I.push(m); O.push(m); } } if (O.length > 2) off.push(O); v = I; }
        if (v.length < 3) { out.push(T); continue; } if (copy) out.push(T); else for (const q of off) out.push({ ...T, v: q }); const w = d ? v.map(p => [p[0] + p[3] * d, p[1] + p[4] * d, p[2] + p[5] * d, p[3], p[4], p[5]]) : v, N = { ...T, v: w, c, k }; got.push(N); if (!del && !copy) out.push(N);
      } this.t = out; } return got;
  }
  both(view, P, c, k, o) { const M = P.map(([x, y]) => [-x, y]); return [...this.cut(view, P, c, k, o), ...this.cut(view, M, c, k, o)]; } // mirrored left and right
  line(view, pts, w = .024, c = '#08080a', k = 2, o) { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[0] - a[0]) / l * w / 2, y = (b[1] - a[1]) / l * w / 2; this.cut(view, [[a[0] - x - y, a[1] - y + x], [a[0] - x + y, a[1] - y - x], [b[0] + x + y, b[1] + y - x], [b[0] + x - y, b[1] + y + x]], c, k, o); } return this; }
  ring(view, P, w, c, k, o) { return this.line(view, [...P, P[0]], w, c, k, o); }
  text(view, R, t, s = 1, fg, bg, frame) { const ce = cell(t, fg, bg, frame), [u0, v0, u1, v1] = ce; if (ce.as) { const m = (R[0] + R[2]) / 2, w = Math.min(R[2] - R[0], (R[3] - R[1]) * ce.as) / 2; R = [m - w, R[1], m + w, R[3]]; } const [U, V] = VIEW[view], f = view === 'side' ? -s : s; for (const T of this.cut(view, rect(...R), '#fff', 6, { s, d: .012, copy: 1 })) this.decals.push([T.v, p => { let a = (p[U] - R[0]) / (R[2] - R[0]); if (f < 0) a = 1 - a; return [lerp(u0, u1, a), lerp(v0, v1, (p[V] - R[1]) / (R[3] - R[1]))]; }]); return this; }
  // Point and normal on the untouched surface
  at(view, u, v, s = 1) { const [U, V, D] = VIEW[view]; let best = null; for (const t of this.o) { const [a, b, c] = t, d = (b[U] - a[U]) * (c[V] - a[V]) - (c[U] - a[U]) * (b[V] - a[V]); if (Math.abs(d) < 1e-9) continue; const q = ((u - a[U]) * (c[V] - a[V]) - (c[U] - a[U]) * (v - a[V])) / d, r = ((b[U] - a[U]) * (v - a[V]) - (u - a[U]) * (b[V] - a[V])) / d; if (q < -1e-4 || r < -1e-4 || q + r > 1.0001) continue; const p = a.map((x, i) => x + (b[i] - x) * q + (c[i] - x) * r); if (!best || p[D] * s > best[D] * s) best = p; } return best; }
  // Wheel arch: hole, rolled lip and dark liner
  arch(z, y, R, K, { lip = .05, out = .018, c, k = 0, deep = .95, bot = .3 } = {}) {
    this.cut('side', ell(z, y, R, R, 30), null, 0, { del: 1, min: .4, on: T => T.v.reduce((q, p) => q + Math.abs(p[0]), 0) / T.v.length > .62 }); const a0 = Math.asin(clamp((bot - y) / R, -.9, .9)), n = 26;
    for (const s of [-1, 1]) { const rows = [], lin = []; let px = null; for (let i = 0; i <= n; i++) { const a = lerp(a0, Math.PI - a0, i / n), C = Math.cos(a), S = Math.sin(a), q = this.at('side', z + C * (R + lip), y + S * (R + lip), s), X = q ? Math.abs(q[0]) : px ?? 1.4; px = X; if (X < .8) continue; const P = (r, x) => [s * x, y + S * r, z + C * r]; rows.push([P(R + lip, X - .01), P(R + lip * .7, X + out), P(R + lip * .15, X + out), P(R, X + out * .3), P(R, X - .14)]); lin.push([P(R, X - .12), P(R + .02, X - .5), P(R, X - deep)]); } if (rows.length > 1) K.sheet(rows, c, k), K.sheet(lin, '#0b0b0d', 2); }
  }
  emit(out) { for (const T of this.t) { const B = T.k === 1 ? out.glass : T.k === 'H' ? out.head : T.k === 'T' ? out.tail : out.body; B.poly(T.v, T.c ?? '#fff', typeof T.k === 'string' ? 1 : T.k); } for (const [v, uv] of this.decals) out.body.poly(v, '#fff', 6, uv); }
}
// Open sheet of points with smooth normals
export function sheetGeo(G) {
  const n = G.length, m = G[0].length, P = [], Q = [], N = G.map((r, i) => r.map((p, j) => { const a = G[Math.min(n - 1, i + 1)][j], b = G[Math.max(0, i - 1)][j], c = r[Math.min(m - 1, j + 1)], d = r[Math.max(0, j - 1)], x = (a[1] - b[1]) * (c[2] - d[2]) - (a[2] - b[2]) * (c[1] - d[1]), y = (a[2] - b[2]) * (c[0] - d[0]) - (a[0] - b[0]) * (c[2] - d[2]), z = (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0]), l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }));
  // winding follows the normals so double-sided shading picks the right face
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) { P.push(...G[a][b]); Q.push(...N[a][b]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); return g;
}
// Lettering on a flat board: centre, the way the words run, width and height
export function quad(bag, t, [x, y, z], [a, , b], w, h, fg, bg, frame) { const ce = cell(t, fg, bg, frame), [u0, v0, u1, v1] = ce; if (ce.as) w = Math.min(w, h * ce.as); const V = (i, j) => [x + a * w * i, y + h * j, z + b * w * i, -b, 0, a, i, j]; bag.poly([V(-.5, -.5), V(.5, -.5), V(.5, .5), V(-.5, .5)], '#fff', 6, p => [lerp(u0, u1, p[6] + .5), lerp(v0, v1, p[7] + .5)]); }
