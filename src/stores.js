// ============ STORES: places on the map where cash turns into guns, vehicles and kottu ============
import { THREE, UI, G, L, rs, rand, pick, hyp, dist, writeSave, clamp } from './config.js';
import { AU } from './audio.js';
import { TOWNS } from './island.js';
import { GUNS, giveGun, gunMesh, gunSt } from './guns.js';
import { PRICE, SPEC2 } from './garage.js';
import { SPEC, Vehicle } from './entities.js';
import { spawnNear } from './ai.js';
import { W, scene, terrainH, verge, part, addBox, sign, nearestEdge } from './world.js';

export const STORES = W.stores = []; // { k: 'gun' | 'car' | 'food', x, z, ry }
export const KINDS = { gun: ['ආයුධ කඩේ', '#ff5a3c', '🔫'], car: ['වාහන සේල් එක', '#35e0ff', '🚗'], food: ['කොත්තු කරත්තේ', '#8df07a', '🍛'] };
const near = [['gun', 40, -92], ['car', -52, -100], ['food', 24, -66], ['gun', -500, -40], ['car', -470, 70], ['food', -560, 20], ['food', 390, 70], ['car', 430, 40], ['food', -110, 150]];
export function stall(k, q, y, ry) { const c = Math.cos(ry), s = Math.sin(ry), P = (g, X, Y, Z, a, b, d, col, r = 0, rx = 0, rz = 0) => part(g, q.x + X * c + Z * s, y + Y, q.z - X * s + Z * c, a, b, d, col, ry + r, rx, rz); 
    if (k === 'gun') { P('box', 0, .7, 1, 5.6, 1.4, .8, '#5a4a2a'); P('box', 0, 1.45, 1, 5.9, .12, 1.1, '#8a6a45'); P('box', 0, 2, -1.2, 5.6, 4, .2, '#4b5a3a'); for (const X of [-2.7, 2.7]) { P('box', X, 2, 0, .2, 4, 2.4, '#4b5a3a'); } P('box', 0, 4.1, .3, 6.4, .2, 3.6, '#3c4a2e', 0, .1); for (let i = 0; i < 4; i++) { P('box', -1.8 + i * 1.2, 2.2 + i % 2 * .7, -1.05, .95, .09, .08, '#26262b'); P('box', -2 + i * 1.2, 2.05 + i % 2 * .7, -1.05, .3, .2, .07, '#7a4a26'); } for (let i = 0; i < 3; i++) P('box', 3.8, .4 + i * .7, .2 - i * .15, 1.3, .7, 1, '#6b7a4a', i * .2); addBox(q.x, q.z, 6, 2.6, 4, ry); sign(['Boom Boom Stores', 'ආයුධ කඩේ', '#3c4a2e', '#ffd23f'], q.x + s * 2, y + 4.7, q.z + c * 2, 5.6, ry); }
    if (k === 'food') { P('box', 0, 1, 0, 4.2, 1.5, 1.8, '#d42b2b'); P('box', 0, 1.82, 0, 4.5, .12, 2.1, '#c9ced6'); for (const X of [-2, 2]) { P('cyl', X, 2.9, .8, .09, 2.2, .09, '#ddd'); P('cyl', X, 2.9, -.8, .09, 2.2, .09, '#ddd'); P('cyl', X * .8, .4, 1, .8, .18, .8, '#17171a', 0, Math.PI / 2); } for (let i = 0; i < 6; i++) P('box', -2 + i * .8, 4.05, 0, .8, .14, 2.9, i % 2 ? '#fff' : '#ffd23f'); P('cyl', -1, 1.98, 0, 1.1, .1, 1.1, '#26262b'); P('ball', -1, 2.05, 0, .8, .25, .8, '#e8a317'); for (let i = 0; i < 4; i++) P('cyl', .5 + i * .4, 2.08, .3, .24, .4, .24, ['#e8842a', '#3f8f3a', '#c8242f', '#ffd23f'][i]); addBox(q.x, q.z, 4.3, 2, 3, ry); sign(['Kottu 24 Hours', 'කොත්තු කරත්තේ', '#d42b2b', '#fff'], q.x + s * 1.5, y + 4.6, q.z + c * 1.5, 4.4, ry); }
    if (k === 'car') { P('box', 0, .06, -1, 16.5, .12, 10, '#8f959c'); P('box', 6.6, 1.6, -4, 3.2, 3.2, 3, '#f4f1ea'); P('box', 6.6, 3.3, -4, 3.7, .2, 3.6, '#c8242f'); P('box', 6.6, 1.8, -2.45, 2, 1.2, .06, '#0c1216'); addBox(q.x + 6.6 * c - 4 * s, q.z - 6.6 * s - 4 * c, 3.2, 3, 3, ry); for (const X of [-8, 8]) { P('cyl', X, 3, 3.6, .14, 6, .14, '#ddd'); } for (let i = 0; i < 22; i++) P('cone', -7.6 + i * .72, 5.7 - Math.sin(i / 21 * Math.PI) * .9, 3.6, .42, .6, .05, ['#ffd23f', '#d42b2b', '#2566b8', '#1f8f5f'][i % 4], 0, Math.PI); sign(['Lucky Auto Sale', 'වාහන සේල් එක', '#1d3f78', '#ffd23f'], q.x - 5.4 * s, y + 4.9, q.z - 5.4 * c, 8, ry); for (const X of [-3.6, 3.6]) P('cyl', X, 2.3, -5.4, .16, 4.8, .16, '#777'); } };
// Built with the rest of the world: a stall on the verge, never on the road
export function buildStores() {
  const put = (k, x, z) => { const q = verge(x, z, k === 'car' ? 17 : 6.5); if (!q || STORES.some(s => hyp(s.x - q.x, s.z - q.z) < 20)) return; const y = terrainH(q.x, q.z), e = nearestEdge(q.x, q.z), ry = Math.atan2(e.x - q.x, e.z - q.z); STORES.push({ k, x: q.x, z: q.z, ry }); stall(k, q, y, ry); };
  for (const [k, x, z] of near) put(k, x, z); TOWNS.forEach(([, , x, z, nx, nz], i) => { const dx = (nx - 1) * 34, dz = (nz - 1) * 31; put('food', x - dx * .4, z + dz); put(i % 2 ? 'gun' : 'car', x + dx + 16, z - dz); if (i % 3 === 0) put(i % 2 ? 'car' : 'gun', x - dx - 16, z + dz * .3); });
}
export const nearStore = p => p.veh || p.x > 20000 ? null : STORES.find(s => hyp(s.x - p.x, s.z - p.z) < (s.k === 'car' ? 8.5 : 5.6));

// Two vehicles for sale stand on each yard while you are close to it
let yT = 0; const PAIRS = [['gt', 'classic'], ['racebike', 'muscle'], ['formula', 'beetle'], ['bullet', 'sports'], ['pickup', 'dirt'], ['tractor', 'porsche']];
export function storeTick(dt) {
  const p = G.player; if ((yT -= dt) > 0) return; yT = .7; STORES.forEach((s, i) => { if (s.k !== 'car') return; const d = hyp(s.x - p.x, s.z - p.z); if (d < 130 && !s.show) { const c = Math.cos(s.ry), n = Math.sin(s.ry); s.show = PAIRS[i % PAIRS.length].map((t, j) => { const X = j ? 1.6 : -4.4, v = new Vehicle(t, s.x + X * c - 1.4 * n, s.z - X * n - 1.4 * c, s.ry + (j ? -.5 : .5)); v.y += .12; v.g.position.y += .12; return v; }); } else if (d > 170 && s.show) { for (const v of s.show) v.remove(); s.show = null; } });
}
G.nearStore = p => { const s = nearStore(p); return s && KINDS[s.k][0]; }; G.useStore = () => useStore();
export function useStore() { const s = nearStore(G.player); if (!s || G.m || G.talking) return false; UI.prompt(null); UI.phone(true, 'st-' + s.k); return true; }

// ---------- Buying ----------
export const pay = n => { const s = G.save; if (s.cash < n) { UI.toast('සල්ලි මදි. PickMe දුවපන්, නැත්තං මිෂන් එකක් කරපන්.'); AU.dry?.(); return false; } s.cash -= n; UI.money(-n); AU.coin(); return true; };
export const buyGun = (id, k = 1) => { const g = GUNS[id], own = G.save.guns?.[id], c = Math.round((own ? g.pc : g.cost) * k); if (own && g.melee || !pay(c)) return false; if (own) { G.save.ammo[id] = (G.save.ammo[id] || 0) + g.pack; gunSt.sel = id; } else { giveGun(id); UI.toast(`${g.n} දැන් උඹේ! ${Object.keys(GUNS).indexOf(id) + 1} ඔබලා ගනින්.`); } writeSave(); return true; };
export const deliverCar = (t, col) => { const p = G.player; if (G.arena || p.x > 20000) { UI.toast('මෙතනට වාහනයක් ගේන්න බෑ බං.'); return null; } for (const v of G.vehicles) if (v.mine === t && v !== p.veh) v.remove(); const v = spawnNear(t, p.x, p.z, { col }); v.keep = true; v.mine = t; return v; };
export const buyCar = (t, col) => { const s = G.save; if (s.own?.[t] || !pay(PRICE[t])) return false; (s.own ||= {})[t] = col || 1; writeSave(); deliverCar(t, col); UI.toast(`${SPEC[t].name} ළඟම පාරේ. යතුර සාක්කුවේ!`); return true; };
export const MENU = [['kottu', 'චීස් කොත්තු', 'පණ සම්පූර්ණයෙන්ම', 900, 999, '🍛'], ['wade', 'ඉස්සෝ වඩේ', 'පණ +45', 250, 45, '🦐'], ['thambili', 'තැඹිලි ගෙඩිය', 'පණ +30, මහන්සිය යනවා', 150, 30, '🥥'], ['plain', 'ප්ලේන් ටී', 'පණ +15, ප්‍රශ්න ඔක්කොම විසඳෙනවා', 60, 15, '🍵']];
export const eat = m => { const p = G.player; if (p.hp >= p.max && m[4]) return UI.toast('බඩ පිරිලා බං.'); if (!pay(m[3])) return; p.hp = clamp(p.hp + m[4], 0, p.max); UI.bubble(p, pick(['ම්ම්ම්... පට්ට!', 'අම්මගෙ එක තරම් නෑ. ඒත් හොඳයි.', 'තව එකක් දාපන්!'])); };

// ---------- Product pictures, drawn once by the game's own renderer ----------
const pics = {}; let R; export function pic(key, make, w = 200, h = 124) {
  if (pics[key]) return pics[key]; const S = new THREE.Scene(), c = new THREE.PerspectiveCamera(26, w / h, .1, 100); R ||= G.renderer; S.environment = scene.environment; S.add(new THREE.HemisphereLight(0xffffff, 0x9a8a7a, 1.6)); const l = new THREE.DirectionalLight(0xffffff, 2.4); l.position.set(4, 7, 5); S.add(l); const o = make(); S.add(o); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o), s = b.getBoundingSphere(new THREE.Sphere()); c.position.copy(s.center).add(new THREE.Vector3(-.75, .42, 1).normalize().multiplyScalar(s.radius / Math.sin(.227) * .64)); c.lookAt(s.center); c.updateMatrixWorld();
  const T = new THREE.WebGLRenderTarget(w * 2, h * 2, { samples: 4, colorSpace: THREE.SRGBColorSpace }), px = new Uint8Array(w * h * 16), was = R.getRenderTarget(), cc = new THREE.Color(), ca = R.getClearAlpha(); R.getClearColor(cc); R.setClearColor(0, 0); R.setRenderTarget(T); R.clear(); R.render(S, c); R.readRenderTargetPixels(T, 0, 0, w * 2, h * 2, px); R.setRenderTarget(was); R.setClearColor(cc, ca); T.dispose(); const cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2; const x = cv.getContext('2d'), I = x.createImageData(w * 2, h * 2); for (let j = 0; j < h * 2; j++) for (let i = 0; i < w * 8; i++) { const q = px[(h * 2 - 1 - j) * w * 8 + i]; I.data[j * w * 8 + i] = i % 4 === 3 ? q : 255 * Math.pow(q / 255, 1 / 1.55); } x.putImageData(I, 0, 0); return pics[key] = cv.toDataURL();
}
export const carPic = (t, col) => pic('v' + t + (col || ''), () => { const v = new Vehicle(t, 0, 0, 0, { col: col || SPEC[t].col[0] }), g = v.g; scene.remove(g); if (v.beam) g.remove(v.beam); g.traverse(o => { if (o.isSprite) o.visible = false; }); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); return g; });
export const gunPic = id => pic('g' + id, () => { const m = gunMesh(id); m.rotation.y = 1.05; return m; });
void L; void dist; void rand; void SPEC2;
