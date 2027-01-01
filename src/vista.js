// ============ THE FAR VIEW: simple land, roads, towns and woods beyond the part that is really loaded ============
import { THREE, hyp } from './config.js';
import { coarse, farTown, FT, fNodes, fEdges, woods, high, dryness, CH } from './farmap.js';
import { GU, CLOUD } from './gfx.js';
import { home } from './world.js';
import { PATCH } from './lanka.js';
const NP = 6;
const GS = 80, N = 89, HALF = (N - 1) / 2 * GS, MN = 32, mask = new Uint8Array(MN * MN), mTex = new THREE.DataTexture(mask, MN, MN, THREE.RedFormat, THREE.UnsignedByteType);
const U = { uMk: { value: mTex }, uMo: { value: new THREE.Vector2() }, uHo: { value: Array.from({ length: NP }, () => new THREE.Vector4(1, 1, 0, 0)) } };
// Anything that stands where the real world is loaded disappears
const TEST = 'uniform sampler2D uMk;uniform vec2 uMo;uniform vec4 uHo[6];bool gone(vec2 p){for(int i=0;i<6;i++)if(p.x>uHo[i].x&&p.y>uHo[i].y&&p.x<uHo[i].z&&p.y<uHo[i].w)return true;vec2 q=(p/' + CH.toFixed(1) + '-uMo)/' + MN.toFixed(1) + ';return q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.&&texture2D(uMk,q).r>.5;}';
const land = new THREE.MeshLambertMaterial({ vertexColors: true }), item = new THREE.MeshLambertMaterial({ vertexColors: true }), way = new THREE.MeshLambertMaterial({ vertexColors: true });
land.onBeforeCompile = s => { Object.assign(s.uniforms, U, { uSurf: GU.surf, uCl: GU.cloud }); s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vP;void main() {vP=position.xz;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vP;uniform highp sampler2DArray uSurf;uniform vec3 uCl;\n#define CLOUDS\nfloat sCl=1.;' + TEST + 'void main() {if(gone(vP))discard;' + CLOUD('vP') + 'float dt=textureLod(uSurf,vec3(vP*.004,5.),1.).b;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.5+1.15*dt;'); };
for (const [m, r] of [[item, 400], [way, 0]]) m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { uNr: { value: r } }); s.vertexShader = s.vertexShader.replace('void main() {', TEST + 'uniform float uNr;void main() {').replace('#include <begin_vertex>', 'vec3 transformed=position;vec2 io=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);if(gone(io)&&(uNr<1.||distance(io,cameraPosition.xz)<uNr))transformed*=0.;'); };
// ---------- Simple shapes ----------
const merge = (...l) => { const P = [], M = [], C = [], c = new THREE.Color(); for (const [g0, col] of l) { const g = g0.index ? g0.toNonIndexed() : g0; c.set(col); P.push(...g.attributes.position.array); M.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b); } const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['normal', M], ['color', C]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return g; };
const roof = () => { const g = new THREE.ConeGeometry(.82, .42, 4, 1, true).rotateY(Math.PI / 4).translate(0, 1.16, 0); return g; }, box = () => new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
// A tree from far away: three lumps, dark below and light on top
const clump = () => { const g = merge(...[[0, .05, 0, .82], [.5, -.18, .25, .55], [-.45, -.1, -.3, .6]].map(([x, y, z, r]) => [new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), '#ffffff'])), P = g.attributes.position, C = g.attributes.color; for (let i = 0; i < P.count; i++) { const k = 1 + .22 * Math.sin(P.getX(i) * 9 + P.getY(i) * 7) * Math.sin(P.getZ(i) * 8), v = .5 + .62 * Math.min(1, Math.max(0, P.getY(i) * .6 + .5)); P.setXYZ(i, P.getX(i) * k, P.getY(i) * k, P.getZ(i) * k); C.setXYZ(i, v, v, v * .9); } return g; };
let ready = 0, mesh, back, hh = null, X = 1e9, Z = 1e9, job = null, sets = {}, sent = 0;
function init(scene) {
  const mk = () => { const g = new THREE.BufferGeometry(), I = []; for (const k of ['position', 'normal', 'color']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(N * N * 3), 3)); for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const q = j * N + i; I.push(q, q + N, q + 1, q + N, q + N + 1, q + 1); } g.setIndex(I); const m = new THREE.Mesh(g, land); m.frustumCulled = false; m.visible = false; scene.add(m); return m; }; mesh = mk(); back = mk();
  const inst = (g, n, mt = item) => { const m = new THREE.InstancedMesh(g, mt, n); m.frustumCulled = false; m.count = 0; m.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(m); return m; };
  sets = { house: inst(merge([box(), '#ffffff'], [roof(), '#c0553a']), 3400), block: inst(merge([box(), '#ffffff']), 1100), tree: inst(clump(), 3600), road: inst(merge([new THREE.BoxGeometry(1, .5, 1), '#77767a']), 2400, way) };
  ready = 1;
}
export const KH = {}; // how tall each kind of building is, filled in by far.js
const O = new THREE.Object3D(), C = new THREE.Color(), out = [0, 0, 0], PAL = ['#f0d9a8', '#e8b98a', '#a9d0c5', '#f3c6b5', '#d9d2c2', '#f6e3a1', '#b9c8e0'];
const begin = (x, z) => { job = { x: Math.round(x / GS) * GS, z: Math.round(z / GS) * GS, j: 0, h: new Float32Array(N * N) }; };
function rows(n) {
  const g = back.geometry, P = g.attributes.position.array, A = g.attributes.color.array; for (let e = Math.min(N, job.j + n); job.j < e; job.j++) for (let i = 0; i < N; i++) { const q = job.j * N + i, x = job.x - HALF + i * GS, z = job.z - HALF + job.j * GS; let y = coarse(x, z, home, out); if (i === 0 || job.j === 0 || i === N - 1 || job.j === N - 1) y = Math.min(y, -6); job.h[q] = y; P[q * 3] = x; P[q * 3 + 1] = y - .7; P[q * 3 + 2] = z; A[q * 3] = out[0]; A[q * 3 + 1] = out[1]; A[q * 3 + 2] = out[2]; }
  if (job.j < N) return; const M = g.attributes.normal.array, h = job.h; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N + i, nx = h[j * N + Math.max(0, i - 1)] - h[j * N + Math.min(N - 1, i + 1)], nz = h[Math.max(0, j - 1) * N + i] - h[Math.min(N - 1, j + 1) * N + i], l = Math.hypot(nx, GS * 2, nz); M[q * 3] = nx / l; M[q * 3 + 1] = GS * 2 / l; M[q * 3 + 2] = nz / l; }
  for (const k in g.attributes) g.attributes[k].needsUpdate = true; [mesh, back] = [back, mesh]; mesh.visible = true; back.visible = false; X = job.x; Z = job.z; hh = h; job = null; fill();
}
const at = (x, z) => { const u = (x - X + HALF) / GS, v = (z - Z + HALF) / GS, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return -9; const a = u - i, b = v - j, q = j * N + i; return a + b < 1 ? hh[q] + (hh[q + 1] - hh[q]) * a + (hh[q + N] - hh[q]) * b : hh[q + N + 1] + (hh[q + N] - hh[q + N + 1]) * (1 - a) + (hh[q + 1] - hh[q + N + 1]) * (1 - b); };
// Houses of every town in sight, woods, and the roads between
function fill() {
  const n = { house: 0, block: 0, tree: 0, road: 0 }, put = (k, x, y, z, sx, sy, sz, ry, col) => { const m = sets[k]; if (n[k] >= m.instanceMatrix.count) return; O.position.set(x, y, z); O.rotation.set(0, ry, 0); O.scale.set(sx, sy, sz); O.updateMatrix(); m.setMatrixAt(n[k], O.matrix); m.setColorAt(n[k]++, C.set(col)); };
  for (const t of FT.filter(t => hyp(t.x - X, t.z - Z) < 3100).sort((a, b) => hyp(a.x - X, a.z - Z) - hyp(b.x - X, b.z - Z))) for (const o of t.items || []) { const H = KH[o.k]; if (!H || o.hero) continue; const big = H[2] > 12, y = at(o.x, o.z), c = PAL[Math.abs(o.x * 7 + o.z * 3 | 0) % 7]; put(big || /^sh|fuel|halt/.test(o.k) && H[2] > 6.5 ? 'block' : 'house', o.x, y - 1.5, o.z, H[0] * 1.8, H[2] * (big ? 1 : .8) + 1.5, H[1] * 1.8, o.ry, c); }
  for (const p of PATCH) if (hyp(p.mx - X, p.mz - Z) < 3300) for (const o of p.items || []) put(o.h > 12 ? 'block' : 'house', o.x, o.y - 1.5, o.z, o.w, o.h * (o.h > 12 ? 1 : .8) + 1.5, o.d, o.ry, PAL[Math.abs(o.x * 7 + o.z * 3 | 0) % 7]);
  const q = 60, gx = Math.round(X / q) * q, gz = Math.round(Z / q) * q; for (let r = 7; r < 42; r++) for (let s = -r; s < r; s++) for (const [i, j] of [[s, -r], [r, s], [-s, r], [-r, -s]]) { const a = gx + i * q, b = gz + j * q, h = Math.abs(Math.sin(a * 12.9 + b * 78.2) * 43758.5) % 1, h2 = h * 97 % 1, x = a + h * 50, z = b + h2 * 50, w = woods(x, z); if (h2 > w * 1.15 + (high(x, z) > .5 ? .12 : -.12) - dryness(x, z) * .12) continue; const y = at(x, z); if (y < 1.5 || farTown(x, z, 10)) continue; const g = 5.5 + h * 5; put('tree', x, y + g * .5, z, g * (1 + h2 * .7), g, g * 1.2, h * 6, ['#4f7a35', '#5d8a3a', '#47702f', '#6a8f42'][h * 40 & 3]); }
  for (const e of fEdges) { const A = fNodes[e.a], B = fNodes[e.b], x = (A.x + B.x) / 2, z = (A.z + B.z) / 2; if (Math.abs(x - X) > 2100 || Math.abs(z - Z) > 2100) continue; const ya = Math.max(at(A.x, A.z), A.y) + .5, yb = Math.max(at(B.x, B.z), B.y) + .5; if (n.road >= 2400) break; const L = hyp(B.x - A.x, B.z - A.z); O.position.set(x, (ya + yb) / 2, z); O.rotation.set(-Math.atan2(yb - ya, L), Math.atan2(B.x - A.x, B.z - A.z), 0, 'YXZ'); O.scale.set(e.urban ? 11 : 13, 1, L + 4); O.updateMatrix(); O.rotation.order = 'XYZ'; sets.road.setMatrixAt(n.road, O.matrix); sets.road.setColorAt(n.road++, C.set('#ffffff')); }
  for (const k in sets) { const m = sets[k]; m.count = n[k]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } sent = Object.values(n).reduce((a, b) => a + b);
}
export const vista = { on: true, stats: () => ({ X, Z, sent, busy: !!job }) };
export function vistaTick(x, z, live, scene, away) {
  if (!ready) init(scene); const vis = vista.on && !away; mesh.visible = vis && X < 1e8; for (const k in sets) sets[k].visible = vis; if (!vis) return;
  let np = 0; for (const p of PATCH) { const on = hyp(Math.max(p.W[0] - x, 0, x - p.W[2]), Math.max(p.W[1] - z, 0, z - p.W[3])) < 700 && np < NP; if (p.mesh) p.mesh.visible = on; if (on) U.uHo.value[np++].set(p.W[0] + 4, p.W[1] + 4, p.W[2] - 4, p.W[3] - 4); } while (np < NP) U.uHo.value[np++].set(1, 1, 0, 0);
  const ox = Math.floor(x / CH) - MN / 2, oz = Math.floor(z / CH) - MN / 2; U.uMo.value.set(ox, oz); if (live) { mask.fill(0); for (const c of live.values()) { const i = c.ci - ox, j = c.cj - oz; if (i >= 0 && j >= 0 && i < MN && j < MN) mask[j * MN + i] = 255; } mTex.needsUpdate = true; }
  const d = Math.max(Math.abs(x - X), Math.abs(z - Z)); if (!job && d > 420) begin(x, z); if (job) rows(d > 2200 ? N : 3);
}
