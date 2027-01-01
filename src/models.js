// ============ 3D CHARACTER MODELS (procedural, jointed) ============
import { THREE, clamp, lerp } from './config.js';
import { LOOKS } from './sprites.js';
import { Batch } from './world.js';
import { humanGeo, cloth, faceZ, lidGeo } from './body.js';
import { PPL, Skin, onDress } from './people.js';
import { dress } from './wardrobe.js';
onDress((k, g, T) => { const w = dress(k, LOOKS[k]); for (const m of w.crown) g.add(m); g.position.copy(T.eye); g.scale.setScalar(1 / T.s); });

const G_ = { ball: new THREE.SphereGeometry(.5, 20, 14), cyl: new THREE.CylinderGeometry(.5, .5, 1, 18), taper: new THREE.CylinderGeometry(.5, .36, 1, 12), flare: new THREE.CylinderGeometry(.36, .5, 1, 14, 1, true), cone: new THREE.ConeGeometry(.5, 1, 12), box: new THREE.BoxGeometry(1, 1, 1), cap: new THREE.CapsuleGeometry(.5, 1, 5, 14), dome: new THREE.SphereGeometry(.5, 20, 12, 0, 7, 0, 1.75) };
// Lathe profiles [radius, height] for a body that reads as anatomy instead of stacked balls
const la = (pts, seg = 22) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.sort((a, b) => a[1] - b[1]).map(([r, y]) => new THREE.Vector2(r, y))).getPoints(pts.length * 3).map(v => (v.x = Math.max(0, v.x), v)), seg);
Object.assign(G_, { torso: la([[.001, -.22], [.3, -.16], [.39, 0], [.375, .16], [.345, .32], [.385, .5], [.45, .68], [.475, .8], [.42, .92], [.27, 1], [.15, 1.04], [.001, 1.05]], 28), thigh: la([[.001, .1], [.13, .06], [.178, -.06], [.17, -.25], [.142, -.48], [.118, -.66], [.112, -.74], [.001, -.78]]), shin: la([[.001, .07], [.1, .03], [.118, -.06], [.13, -.2], [.108, -.36], [.078, -.5], [.074, -.6], [.001, -.64]]), upper: la([[.001, .1], [.11, .06], [.142, -.04], [.125, -.2], [.1, -.36], [.094, -.46], [.001, -.52]]), fore: la([[.001, .06], [.085, .03], [.1, -.07], [.092, -.2], [.066, -.36], [.056, -.43], [.001, -.45]]) });
for (const k in G_) G_[k] = G_[k].toNonIndexed(); // keeps the smooth normals
const lower = (c, k = .8) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
const cache = {};
// Joint heights in world units (1 unit = ~0.6 m, so an adult is ~2.9)
export const PEL = 1.42; const SHO = .79, HEAD = 1.19, UA = .46, TH = .7;

function beast(L) {
  const P = {}, mk = k => P[k] = new Batch(), a = (b, g, x, y, z, sx, sy, sz, c, ry = 0, rx = 0, rz = 0) => b.add(G_[g], x, y, z, sx, sy, sz, c, ry, rx, rz);
  if (L.beast === 'mecha') { const m = '#8d99ae', d = '#4b5570', r = '#d43a2c', t = mk('torso'); a(t, 'box', 0, .55, 0, 1.3, 1.05, .9, m); a(t, 'cyl', 0, .02, 0, .8, .3, .7, d); a(t, 'ball', 0, .6, .4, .8, .7, .4, '#9fe8ff'); a(t, 'box', 0, .12, .46, .9, .13, .06, '#ffd23f'); for (const s of [-1, 1]) { a(t, 'cyl', s * .45, .7, -.62, .42, 1.3, .42, '#fff'); a(t, 'cone', s * .45, 1.55, -.62, .42, .45, .42, r); a(t, 'cone', s * .45, -.05, -.62, .5, .35, .5, '#ff9d2e'); a(t, 'ball', s * .76, .9, 0, .56, .5, .56, r); } const h = mk('head'); a(h, 'box', 0, .08, 0, .5, .46, .5, m); a(h, 'box', 0, .12, .25, .42, .12, .06, '#ff3b30'); a(h, 'cone', 0, .5, 0, .4, .5, .4, r); const u = mk('ua'); a(u, 'cyl', 0, -.24, 0, .3, .5, .3, d); const fa = mk('fa'); a(fa, 'box', 0, -.24, 0, .42, .52, .42, m); a(fa, 'box', 0, -.6, 0, .5, .3, .5, r); const th = mk('th'); a(th, 'cyl', 0, -.35, 0, .4, .7, .4, d); const sh = mk('sh'); a(sh, 'box', 0, -.3, 0, .46, .62, .5, m); a(sh, 'box', 0, -.64, .1, .54, .15, .8, r); return { kind: 'human', wd: .82, P }; }
  const b = L.beast === 'boar', c = b ? '#5a3d2e' : '#d9952f', t = mk('torso'); a(t, 'cap', 0, 0, 0, b ? .85 : .62, b ? .75 : 1.1, b ? .85 : .66, c, 0, 1.57); a(t, 'ball', 0, .1, .6, b ? .85 : .66, b ? .9 : .7, .7, c); if (b) for (let i = 0; i < 9; i++) a(t, 'cone', 0, .48, -.6 + i * .16, .1, .3, .1, '#2c1d15'); else for (let i = 0; i < 26; i++) { const q = i * 2.4; a(t, 'ball', Math.cos(q) * .3, Math.abs(Math.sin(q)) * .3, -.9 + i * .068, .13, .13, .16, '#2a180c'); }
  a(t, 'cap', 0, b ? .1 : .25, b ? -.95 : -1.35, .1, b ? .2 : .8, .1, c, 0, b ? .8 : 1.1); const h = mk('head'); a(h, 'ball', 0, 0, .1, .56, .52, .66, c); a(h, b ? 'cyl' : 'ball', 0, -.08, .5, .3, b ? .4 : .28, b ? .3 : .4, b ? '#8a6250' : '#f3dcae', 0, b ? 1.57 : 0); for (const s of [-1, 1]) { a(h, b ? 'cone' : 'ball', s * .2, .3, 0, .17, .26, .1, c); a(h, 'ball', s * .17, .1, .38, .09, .09, .07, b ? '#d22' : '#9dff57'); if (b) a(h, 'cone', s * .16, -.04, .62, .07, .28, .07, '#fff'); }
  const l = mk('th'); a(l, 'cap', 0, -.3, 0, .22, .34, .24, c); const s = mk('sh'); a(s, 'cap', 0, -.16, 0, .15, .28, .16, lower(c, .8)); return { kind: 'beast', P };
}
function def(look) { if (cache[look]) return cache[look]; const L = { ...LOOKS[look], look }, d = L.beast ? beast(L) : humanGeo(L); if (d.P) { d.g = {}; for (const k in d.P) d.g[k] = d.P[k].geos()[0]; delete d.P; } return cache[look] = d; }

const browG = new THREE.SphereGeometry(.5, 14, 8), browM = {}, MOOD = { angry: [.38, -.012], point: [.2, 0], cry: [-.42, .012], scared: [-.3, .035], shrug: [-.16, .03], laugh: [-.1, .025], wave: [-.08, .025], dance: [-.1, .025], phone: [-.05, .012], talk: [-.06, .01], kneel: [-.4, 0], cross: [.22, 0], think: [.12, .01], koka: [-.02, .02] }; // eyebrow tilt and lift per gesture
const blinkG = lidGeo(-.9, 1.3), mouthM = new THREE.MeshBasicMaterial({ color: 0x2a0a0a }); // open mouth, only visible while someone talks
// One instance = a little skeleton of meshes sharing cached geometry and one material (so it can flash red).
// Cloth, skin, hair, gloss and leather share one material; the vertex kind picks the finish
function bodyMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.vertexShader = 'attribute float mt;varying float vK;varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=mt;vO=position;');
    s.fragmentShader = 'varying float vK;varying vec3 vO;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vK<.5?.92:vK<1.5?.56:vK<2.5?.48:vK<3.5?.16:.42;').replace('#include <color_fragment>', '#include <color_fragment>\nif(vK<.5){vec3 w=sin(vO*vec3(260.,260.,260.));diffuseColor.rgb*=1.+.018*(w.x*w.y+w.z*w.y);}').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nif(vK>.5&&vK<1.5){float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.5,.16,.08)*rim*.35;}'); }; m.customProgramCacheKey = () => 'body'; return m;
}
export class Model {
  constructor(look, v = 0) { this.v = v; this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.root.add(this.tilt); this.root.rotation.order = 'YXZ'; this.mat = bodyMat(); this.set(look); this.fall = 0; }
  set(look) {
    if (this.skin) { this.root.remove(this.skin.root, this.skin.crown, this.skin.chest, this.skin.hips, ...this.skin.grip); this.skin.dispose(); this.skin = null; }
    this.look = look; this.tilt.clear(); if (PPL[look]) return this.wear(look); const d = this.d = def(look); const map = LOOKS[look].beast ? null : cloth({ ...LOOKS[look], look }); if (this.mat.map !== map) { this.mat.map = map; this.mat.needsUpdate = true; } const M = (k, par, x, y, z) => { const p = new THREE.Group(), m = new THREE.Mesh(d.g[k], this.mat); m.castShadow = true; p.add(m); p.position.set(x, y, z); par.add(p); return p; };
    if (d.kind === 'human') { const b = this.body = M('torso', this.tilt, 0, PEL, 0); this.head = M('head', b, 0, HEAD, 0); this.ua = [-1, 1].map(s => M('ua', b, s * (d.wd - .04), SHO, 0)); this.fa = this.ua.map(u => M('fa', u, 0, -UA, 0)); this.th = [-1, 1].map(s => M('th', this.tilt, s * .19, PEL, 0)); this.sh = this.th.map(t => M('sh', t, 0, -TH, 0)); this.skirt = d.g.skirt ? M('skirt', this.tilt, 0, PEL, 0) : null; this.mouth = null; this.lids = null; if (!LOOKS[look].beast) { const m = this.mouth = new THREE.Mesh(G_.ball, mouthM); this.mz = faceZ(0, -.081, d.face); m.position.set(0, -.081, this.mz - .006); m.scale.set(.085, .001, .05); this.head.add(m); const Q = LOOKS[look]; this.bz = faceZ(.09, .19, d.face); if (!Q.glasses) { const l = this.lids = new THREE.Group(), mt = browM['l' + Q.skin] ||= new THREE.MeshStandardMaterial({ color: new THREE.Color(Q.skin).multiplyScalar(.85), roughness: .6, side: THREE.DoubleSide }); for (const s of [-1, 1]) { const e = new THREE.Mesh(blinkG, mt); e.position.set(s * .09, .128, faceZ(.09, .128, d.face) - .014); e.scale.setScalar(.0475); l.add(e); } l.visible = false; this.head.add(l); } this.brow = Q.glasses ? null : [-1, 1].map(s => { const c = Q.hair && Q.hs !== 'bald' ? Q.hair : '#3a2414', b = new THREE.Mesh(browG, browM[c] ||= new THREE.MeshStandardMaterial({ color: new THREE.Color(c).multiplyScalar(.7), roughness: .9 })); b.scale.set(Q.fem ? .11 : .128, Q.fem ? .017 : .032, .036); this.head.add(b); return b; }); this.mood = Q.eyes || ['rosky', 'thug', 'guard', 'kottu'].includes(look) ? .3 : .05; } }
    else { const b = this.body = M('torso', this.tilt, 0, 1, 0); this.head = M('head', b, 0, .22, 1.05); this.th = [[-.24, .6], [.24, .6], [-.24, -.6], [.24, -.6]].map(([x, z]) => M('th', this.tilt, x, .95, z)); this.sh = this.th.map(t => M('sh', t, 0, -.5, 0)); }
  }
  // Realistic body: bare joints here, the skinned person follows them
  wear(look) {
    const L = LOOKS[look], G = (par, x, y, z) => { const p = new THREE.Group(); p.position.set(x, y, z); par.add(p); return p; }; this.d = { kind: 'human', wd: L.fem ? .34 : .4 }; this.skirt = this.mouth = this.lids = this.brow = null;
    const b = this.body = G(this.tilt, 0, PEL, 0); this.head = G(b, 0, HEAD, 0); this.ua = [-1, 1].map(s => G(b, s * .34, SHO, 0)); this.fa = this.ua.map(u => G(u, 0, -UA, 0)); this.th = [-1, 1].map(s => G(this.tilt, s * .19, PEL, 0)); this.sh = this.th.map(t => G(t, 0, -TH, 0));
    const k = this.skin = new Skin(look, { fat: (L.fat || 1) * (this.v ? .9 + (this.v * .6180339 % 1) * .24 : 1), fem: !!L.fem, v: this.v }), w = dress(look, L, this.v); k.mad = L.eyes || ['rosky', 'thug', 'guard', 'kottu', 'swat'].includes(look) ? .35 : 0; k.smile = ['namal', 'tharindu', 'crypto', 'amma'].includes(look) ? .3 : 0; for (const q of ["crown", "chest", "hips"]) for (const m of w[q]) k[q].add(m); for (const [g, m] of w.cloth) k.hang(g, m); this.root.add(k.root, k.crown, k.chest, k.hips, ...k.grip); this.mat.emissive = k.em;
  }
  get hands() { return this.skin ? this.skin.grip : this.fa; }
  rest() { this.tilt.traverse(o => { if (!o.isMesh) o.rotation.set(0, 0, 0); }); this.tilt.position.set(0, 0, 0); if (this.d.kind === 'human') { this.body.position.set(0, PEL, 0); [-1, 1].forEach((s, i) => this.th[i].position.set(s * .19, PEL, 0)); } }
  // sp speed · ph walk phase · punch 0..1 · ko · sit · t time
  pose(o) { this.base(o); if (this.d.kind === 'human' && !o.ko) this.acting(o); if (this.skin) { if (o.far && (this.sk = (this.sk || 0) + 1) % o.far) return; this.skin.update(this, o.far ? { ...o, dt: o.dt * o.far } : o); } }
  base({ dt, sp, ph, punch = 0, arm = 1, ko, sit, t, carry, dip = 0 }) {
    if (this.skirt) { const q = clamp(sp / 9), z = Math.abs(Math.sin(ph)); this.skirt.rotation.set(sit ? -1.15 : .1 * q, 0, 0); this.skirt.scale.set(1, sit ? .78 : 1, sit ? .8 : 1 + .42 * q * z); this.skirt.position.y = (this.skin ? 0 : PEL) + (sit ? -.02 : 0); }
    const k = clamp(sp / 9), S = Math.sin(ph), run = clamp((sp - 7) / 6); this.fall += ((ko ? 1 : 0) - this.fall) * Math.min(1, dt * (this.gu > 0 ? 3.6 : 9)); const F = this.fall; this.tilt.rotation.x = -1.5 * F; this.tilt.position.y = .3 * Math.abs(F);
    if (this.d.kind === 'beast') { this.th.forEach((l, i) => { l.rotation.x = Math.sin(ph * 1.2 + (i % 3 ? Math.PI : 0)) * .85 * k; this.sh[i].rotation.x = Math.max(0, Math.cos(ph * 1.2 + (i % 3 ? Math.PI : 0))) * .8 * k; }); this.body.position.y = 1 + Math.abs(S) * .12 * k; this.head.rotation.x = punch ? -.5 : Math.sin(t * 2) * .05; return; }
    const A = lerp(.5, .95, run) * k; if (sit) { this.body.rotation.set(sit === 'bike' ? .34 : .05, 0, 0); this.body.position.y = PEL; for (const i of [0, 1]) { const s = i ? 1 : -1; this.th[i].rotation.set(-1.35, 0, s * .22); this.sh[i].rotation.x = 1.4; this.ua[i].rotation.set(sit === 'pax' ? -.45 : -1.05, 0, s * .12); this.fa[i].rotation.x = -.42; } this.head.rotation.set(sit === 'bike' ? -.28 : 0, 0, 0); return; }
    this.body.position.y = PEL + Math.abs(Math.cos(ph)) * .09 * k + Math.sin(t * 2) * .012; this.body.rotation.set(.06 * k + .22 * run + (punch ? .12 : 0), -S * .16 * k + (punch ? (arm ? 1 : -1) * .5 * punch : 0), 0); this.head.rotation.set(-.05 * k - .16 * run, Math.sin(t * .7) * .16 * (1 - k), 0);
    for (const i of [0, 1]) { const s = i ? 1 : -1, w = S * s; this.th[i].rotation.set(-w * A - (F ? F * .3 * s : 0), 0, s * .03); this.sh[i].rotation.x = Math.max(0, Math.sin(ph * 1 + (i ? 0 : Math.PI) - 1.9)) * lerp(.7, 1.5, run) * k + .04; this.ua[i].rotation.set(w * A * .95 - (F ? 1.6 * F : 0), 0, s * (.12 + F * .7)); this.fa[i].rotation.set(-lerp(.16, 1.35, run * k) - .18 * k, 0, 0); }
    if (dip > .01) { for (const i of [0, 1]) { this.th[i].rotation.x -= dip * .95; this.sh[i].rotation.x += dip * 1.8; this.ua[i].rotation.z += (i ? 1 : -1) * dip * .5; } this.body.rotation.x += dip * .5; this.tilt.position.y -= dip * .3; }
    if (punch) { const i = arm ? 1 : 0; this.ua[i].rotation.set(-1.52 * punch, 0, 0); this.fa[i].rotation.x = -.1; this.ua[1 - i].rotation.x = -.7; this.fa[1 - i].rotation.x = -1.7; } if (this.skin?.hold) { this.ua[1].rotation.set(-.62, 0, .1); this.fa[1].rotation.set(-1.55, 0, -.12); } if (carry) for (const i of [0, 1]) { this.ua[i].rotation.set(0, 0, (i ? 1 : -1) * .3); this.fa[i].rotation.x = -.1; }
  }
  // Gestures for story scenes, blended over the walk / idle pose
  acting({ dt, act, talk, t, sit }) {
    if (this.lids) this.lids.visible = (t + this.mz * 97) % 3.7 < .13; if (this.mouth) this.mouth.scale.y = talk ? .014 + Math.abs(Math.sin(t * 15) * Math.sin(t * 6.1)) * .052 : .001; if (this.brow) { const [r, y] = MOOD[act] || [this.mood, 0], k = Math.min(1, dt * 8); this.bR = lerp(this.bR ?? this.mood, act ? Math.max(r, this.mood > .2 ? .1 : -1) : this.mood, k); this.bY = lerp(this.bY || 0, y + (talk ? Math.max(0, Math.sin(t * 2.7)) * .012 : 0), k); this.brow.forEach((b, i) => { const s = i ? 1 : -1; b.position.set(s * .09, .196 + this.bY, this.bz); b.rotation.set(-.2, s * .3, s * (this.bR + .05)); }); } if (act !== this.act0) { this.act0 = act; this.aw = 0; this.aT = 0; } if (!act) { if (talk) this.head.rotation.x += Math.sin(t * 7) * .04; return; }
    const w = this.aw = Math.min(1, (this.aw || 0) + dt * 5), a = this.aT = (this.aT || 0) + dt, S = Math.sin, R = (o, x, y, z) => { const r = o.rotation; if (x != null) r.x = lerp(r.x, x, w); if (y != null) r.y = lerp(r.y, y, w); if (z != null) r.z = lerp(r.z, z, w); }, [ul, ur] = this.ua, [fl, fr] = this.fa, H = this.head, B = this.body;
    const both = (x, z, f) => { R(ul, x, 0, -z); R(ur, x, 0, z); R(fl, f); R(fr, f); }, down = y => { this.tilt.position.y = lerp(this.tilt.position.y, y, w); }, legs = (th, sh, z = 0) => { for (const i of [0, 1]) { R(this.th[i], th, 0, (i ? 1 : -1) * z); R(this.sh[i], sh); } };
    switch (act) {
      case 'talk': R(ur, -.55 + S(a * 3.1) * .22, 0, .16 + S(a * 2.3) * .1); R(fr, -1.15 + S(a * 4.7) * .3); R(ul, -.25 + S(a * 2.2 + 1) * .15, 0, -.14); R(fl, -.75 + S(a * 3.3 + 2) * .25); R(H, S(a * 6) * .06, S(a * 1.3) * .1); break;
      case 'wave': R(ur, -.25, 0, 2.5 + S(a * 10) * .28); R(fr, -.25); R(H, -.08, 0, .1); break;
      case 'point': R(ur, -1.45 + S(a * 9) * .06 * (a < 1 ? 1 : 0), 0, .05); R(fr, -.05); R(B, .1); break;
      case 'laugh': { const b = S(a * 1.7) > .2, j = Math.abs(S(a * 13)); if (b) { both(-.75, .02, -1.5); R(B, .34 + j * .1); R(H, .1 + j * .08); } else { R(ur, -.95, 0, .25); R(fr, -1.7); R(ul, -.45, .1, 0); R(fl, -1.55); R(B, -.2 + j * .08); R(H, -.34 + j * .06); } legs(-.12, .22, .08); break; }
      case 'cry': both(-1.25, -.28, -2.05); R(H, .5); R(B, .26 + S(a * 11) * .03); break;
      case 'shrug': both(-.35, .5 + S(Math.min(a * 4, 1.57)) * .15, -1.35); R(H, 0, 0, .14); break;
      case 'angry': R(ur, -2 + S(a * 13) * .3, 0, .2); R(fr, -1.1); R(ul, -.1, 0, -.6); R(fl, -1.4); R(B, .14); R(H, .08, S(a * 13) * .08); break;
      case 'give': R(ur, -1.25, 0, .05); R(fr, -.35); R(H, .12); break;
      case 'phone': R(ur, -1.63, 0, .34); R(fr, -2.25, 0, -.03); R(H, .04, .06, .12); R(ul, -.1, 0, -.1); break;
      case 'think': R(ur, -.95, 0, -.12); R(fr, -2.3); R(ul, -.4, 1.1, 0); R(fl, -1.5); R(H, .14, -.12); break;
      case 'clap': { const c = Math.abs(S(a * 9)) * .3; both(-1.05, -.22 + c, -.75); break; }
      case 'bow': both(-.7, -.3, -1.9); R(B, .4 * S(Math.min(a * 2.2, 1.57))); R(H, .25); break;
      case 'cross': R(ul, -.42, 1.15, -.1); R(ur, -.36, -1.15, .1); R(fl, -1.5); R(fr, -1.62); R(H, -.06); break;
      case 'still': both(0, .1, -.12); R(H, .1); break;
      case 'dance': R(ul, -2.6 + S(a * 7) * .4, 0, -.4); R(ur, -2.6 - S(a * 7) * .4, 0, .4); R(B, 0, S(a * 3.5) * .4, S(a * 7) * .16); down(Math.abs(S(a * 7)) * .12 - .05); R(this.th[0], -.25 - S(a * 7) * .2); R(this.th[1], -.25 + S(a * 7) * .2); R(this.sh[0], .4); R(this.sh[1], .4); break;
      case 'dance2': { const q = a * 5.3, k = S(q), l = S(q * .5); R(ul, -1.15 + k * .35, 0, -.35 - l * .2); R(ur, -1.15 - k * .35, 0, .35 - l * .2); R(fl, -1.2 + S(q * 2) * .3); R(fr, -1.2 - S(q * 2) * .3); R(B, .06, l * .45, k * .2); R(H, S(q * 2) * .1, -l * .3, -k * .12); down(-.12 + Math.abs(k) * .12); R(this.th[0], -.3 - k * .28, 0, -.16 - k * .1); R(this.th[1], -.3 + k * .28, 0, .16 - k * .1); R(this.sh[0], .55 + k * .3); R(this.sh[1], .55 - k * .3); break; }
      case 'dance3': { const q = a * 6.2, k = S(q), up = (a % 5) > 3.4; if (up) both(-2.75 + k * .2, .35 + k * .2, -.4); else { R(ur, -1.5 + S(q * 2) * .5, 0, .5); R(fr, -1.6 - S(q * 2) * .5); R(ul, -1.5 - S(q * 2) * .5, 0, -.5); R(fl, -1.6 + S(q * 2) * .5); } R(B, .16, k * .25, 0); R(H, Math.abs(k) * .18, 0, k * .1); down(Math.max(0, S(q * 2)) * .16 - .08); for (const i of [0, 1]) { const u = Math.max(0, S(q + i * Math.PI)); R(this.th[i], -.2 - u * .95, 0, (i ? 1 : -1) * .14); R(this.sh[i], .35 + u * 1.15); } break; }
      case 'cheer': { const q = a * 8.5, h = Math.max(0, S(q)); both(-2.75 + h * .25, .42 + S(q * .5) * .16, -.45 + h * .35); down(h * .55 - .1); legs(-.15 - (1 - h) * .5, .3 + (1 - h) * .85, .14); R(B, -.06 + (1 - h) * .16); R(H, -.24); break; }
      case 'aim': R(ur, -1.52 + (this.kick || 0) * -.35, -.06, .04); R(fr, -.06); R(ul, -1.42, .62, .1); R(fl, -.42); R(H, .02, .05, .04); R(B, .04, -.12, 0); break;
      case 'aim2': R(ur, -1.05, -.12, .1); R(fr, -1.05 - (this.kick || 0) * .2); R(ul, -1.4, .55, .1); R(fl, -.3); R(H, .08, .1, .12); R(B, .1 - (this.kick || 0) * .1, -.3, 0); break;
      case 'block': both(-1.45, .32, -1.75); R(B, .16); R(H, .2); legs(-.3, .55, .1); break;
      case 'eat': { const b = Math.max(0, S(a * 2.4)); R(ur, -.85 - b * .25, 0, .05 - b * .2); R(fr, -.5 - b * 1.65); R(ul, -.6, 0, -.1); R(fl, -.8); R(H, .2 - b * .14); R(B, .16); if (this.mouth && !talk) this.mouth.scale.y = b > .8 ? .07 : .012 + Math.abs(S(a * 9)) * .025; break; }
      case 'kneel': down(-.68); legs(-.12, 1.62, .06); both(-.35, -.1, -1.3); R(B, .34 + S(a * 5) * .03); R(H, .3); break;
      case 'lotus': down(-1.2); legs(-1.45, 2.15, .75); both(-.55, .35, -.55); R(H, .06); B.position.y += S(a * 1.6) * .012; break;
      case 'hips': both(.12, .72, -1.5); R(B, -.04); break;
      case 'carry': both(-.95, .02, -.75); break;
      case 'koka': R(ur, -1.5, 0, .05); R(fr, -.15); R(ul, .1, 0, -.7); R(fl, -1.5); R(H, .05, 0, .16); break;
      case 'type': both(-.8, -.12, -1.0); fr.rotation.x += S(a * 22) * .1; fl.rotation.x += S(a * 19) * .1; R(H, .25); break;
      case 'jump': legs(-.75, 1.15, .12); this.th[0].rotation.x = -.25; both(-.5, .55, -.8); R(B, .14); break;
      case 'swim': { const q = a * 4.2; R(ul, -1.6 - S(q) * 1.5, 0, -.12); R(ur, -1.6 + S(q) * 1.5, 0, .12); R(fl, -.35 - Math.max(0, S(q + 1.2)) * .7); R(fr, -.35 - Math.max(0, -S(q + 1.2)) * .7); for (const i of [0, 1]) { const k = S(a * 11 + i * Math.PI); R(this.th[i], k * .3, 0, 0); R(this.sh[i], .22 + k * .16); } R(B, -.05, S(q) * .16); R(H, -.62); break; }
      case 'tread': { const q = a * 3; both(-1.05, .75 + S(q) * .3, -.45); for (const i of [0, 1]) { R(this.th[i], -.55 + S(q + i * Math.PI) * .4, 0, (i ? 1 : -1) * .16); R(this.sh[i], .85 + S(q + i * Math.PI + 1) * .4); } R(H, -.12); break; }
      case 'reach': { const c = this.cp || 0; R(ur, -2.1 + S(c) * .35, 0, .1); R(fr, -.5); R(ul, -1.9 - S(c) * .35, 0, -.15); R(fl, -.55); R(H, -.18); break; }
      case 'press': both(-1.75, .12, -.3); R(H, -.1); R(B, .08); break;
      case 'spray': R(ur, -1.45, -(this.cp || 0) * .9, .05); R(fr, -.12); R(ul, .1, 0, -.35); R(fl, -1.2); break;
      case 'photo': both(-1.35, -.3, -1.7); R(H, .04); break;
      case 'knock': R(ur, -1.5, 0, .05); R(fr, -1.2 + S(a * 22) * .35); break;
      case 'crouch': down(-.62); legs(-1.15, 1.75, .12); both(-.75, -.05, -.75); fr.rotation.x += S(a * 12) * .12; R(B, .42); R(H, -.05); break;
      case 'tug': { const c = this.cp || 0; both(-1.25, .05, -.6); R(B, .1 - c * .16, c * .18); legs(-.35, .6, .12); down(-.12); break; }
      case 'push': both(-1.5, .08, -.12); R(B, .5); R(H, -.35); this.th[0].rotation.x = -.55 + S(a * 5) * .45; this.th[1].rotation.x = -.55 - S(a * 5) * .45; R(this.sh[0], .7); R(this.sh[1], .7); down(-.14); break;
      case 'rod': R(ur, -.85, 0, .05); R(fr, -.75); R(ul, -.75, 0, .12); R(fl, -1.05); break;
      case 'chop': R(ur, -2.2 + Math.max(0, S(a * 7)) * 1.5, 0, .05); R(fr, -.5); R(ul, -.3, 0, -.2); R(fl, -.9); R(B, .14); break;
      case 'climb': { const c = this.cp || 0; for (const i of [0, 1]) { const s = i ? 1 : -1, k = c * s; R(this.ua[i], -2.35 - k * .42, 0, s * -.12); R(this.fa[i], -.62 + k * .3); R(this.th[i], -1.25 + k * .38, 0, s * .5); R(this.sh[i], 1.75 - k * .3); } R(B, .08); R(H, -.3); break; }
      case 'climbcut': R(ul, -2.3, 0, .1); R(fl, -.7); R(ur, -2.6 + Math.max(0, S(a * 8)) * .7, 0, .25); R(fr, -.5); legs(-1.3, 1.8, .5); R(H, -.45); break;
      case 'rope': { const c = this.cp || 0; both(-2.85, .12, -.12); for (const i of [0, 1]) { const s = i ? 1 : -1; R(this.th[i], c * s * .34, 0, 0); R(this.sh[i], .1); } R(H, .22); break; }
      case 'hug': both(-1.25, -.15, -.7); break;
      case 'scared': both(-1.9, .25, -1.5); R(B, -.14 + S(a * 24) * .02); R(H, -.05); break;
    }
  }
}
