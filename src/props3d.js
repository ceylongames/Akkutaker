// ============ MISSION PROPS: real 3D objects for everything the story asks you to pick up, plant or break ============
import { THREE, rand } from './config.js';
import { Batch, vehMat } from './world.js';
import { portrait } from './sprites.js';
import { rbox, kindOf, paintMat } from './carbody.js';
const cache = {}, tex = {}, ni = g => g.index ? g.toNonIndexed() : g, R = { ball: ni(new THREE.SphereGeometry(.5, 22, 15)), cyl: ni(new THREE.CylinderGeometry(.5, .5, 1, 28)), cone: ni(new THREE.ConeGeometry(.5, 1, 22)) };
const WOOD = /^#(6b4a2a|8a6238|b08a56|a57f4c|7a5638|5f4226)$/, dk = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString(), FLAT = /^#(f|e9dfc4|d9d2c2|c98a3e|b98a5a|3f8f3a|2f6b2a|8a3fa0|a65a3c|e2d3a8|e8c46a)/;
// Rounded edges, plank-built wood, bevelled lids and the right finish for each surface
const maker = b => (g, x, y, z, sx, sy, sz, c, ry = 0, rx = 0, rz = 0) => {
  const kind = WOOD.test(c) || FLAT.test(c) ? 2 : c === '#1c1c20' || c === '#222' ? 2 : kindOf(c) || (/^#(e8b83a|c9982a|c9ced6|8d99ae|777|555|c8743a|a5582a|e9edf2)$/.test(c) ? 3 : 0), M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1)), put = (G, X, Y, Z, a, e, f, C, k = kind) => b.add(G, X, Y, Z, a, e, f, C, 0, 0, 0, M, k), bx = (X, Y, Z, a, e, f, C, k) => { const q = rbox(a, e, f); q ? put(q, X, Y, Z, 1, 1, 1, C, k) : put('box', X, Y, Z, a, e, f, C, k); };
  if (g === 'box' && WOOD.test(c) && Math.min(sx, sy, sz) > .38) { bx(0, 0, 0, sx * .93, sy * .94, sz * .93, dk(c, .55)); const n = Math.max(2, Math.round(sy / .26)), h = sy / n; for (let i = 0; i < n; i++) { const Y = -sy / 2 + h * (i + .5), t = dk(c, .92 + (i * 37 % 5) * .05); for (const s of [-1, 1]) { bx(0, Y, s * (sz / 2 - .02), sx * .96, h * .88, .05, t); bx(s * (sx / 2 - .02), Y, 0, .05, h * .88, sz * .96, t); } } for (const s of [-1, 1]) for (const q of [-1, 1]) { bx(s * (sx / 2 - .035), 0, q * (sz / 2 - .035), .1, sy, .1, dk(c, .78)); for (const u of [-1, 1]) put(R.ball, s * (sx / 2 - .035), u * (sy / 2 - .1), q * (sz / 2 + .02), .035, .035, .02, '#c9ced6', 3); } const m = Math.max(2, Math.round(sz / .24)), w = sz / m; for (let i = 0; i < m; i++) bx(0, sy / 2 - .01, -sz / 2 + w * (i + .5), sx, .045, w * .9, dk(c, .95 + i % 3 * .06)); return; }
  if (g === 'box') return bx(0, 0, 0, sx, sy, sz, c); if (g === 'cyl' && sy > .3 && sx > .3 && sx === sz && kind !== 2) { put(R.cyl, 0, 0, 0, sx, sy, sz, c); for (const s of [-1, 1]) put(R.cyl, 0, s * (sy / 2 - .03), 0, sx * 1.04, .05, sz * 1.04, dk(c, .75)); return; } put(R[g] || g, 0, 0, 0, sx, sy, sz, c);
}; const face = k => tex[k] ||= (() => { const t = new THREE.TextureLoader().load(portrait(k)); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: .8, side: THREE.DoubleSide }); })();
const plane = (w, h, y, z, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), face(k)); m.position.set(0, y, z); return m; };
// A printed election poster: portrait, name and a promise
export function facePlane(k, w, h, lines) { const cv = document.createElement('canvas'), c = cv.getContext('2d'), P = 320, H = Math.round(P * h / w), t = new THREE.CanvasTexture(cv); cv.width = P; cv.height = H; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const draw = im => { c.fillStyle = '#e8842a'; c.fillRect(0, 0, P, H); c.fillStyle = '#fff3d8'; c.fillRect(14, 14, P - 28, H - 28); if (im) c.drawImage(im, 40, 62, P - 80, P - 80); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#a3241c'; c.font = '900 42px "Noto Sans Sinhala","Sinhala Sangam MN",sans-serif'; c.fillText(lines[0], P / 2, 42, P - 40); c.fillStyle = '#e8842a'; c.fillRect(14, H - 104, P - 28, 90); c.fillStyle = '#fff'; c.font = '900 50px "Noto Sans Sinhala","Sinhala Sangam MN",sans-serif'; c.fillText(lines[1], P / 2, H - 58, P - 44); t.needsUpdate = true; }; draw(); const im = new Image(); im.onload = () => draw(im); const u = portrait(k); im.src = u; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 })); m.receiveShadow = true; return m; }
const grid = (n, f) => { for (let i = 0; i < n; i++) f(i); };
const D = {
  '🔑': b => { b('box', 0, .5, 0, 1, 1, .8, '#6b4a2a'); b('box', 0, 1.02, 0, 1.1, .08, .9, '#8a6238'); b('cyl', -.15, 1.1, 0, .3, .06, .3, '#e8b83a'); b('box', .15, 1.1, 0, .5, .05, .09, '#e8b83a'); b('box', .32, 1.1, .08, .06, .05, .14, '#e8b83a'); },
  '📜': b => { for (const s of [-1, 1]) b('box', s * .9, 1.4, 0, .12, 2.8, .12, '#6b4a2a'); b('box', 0, 1.9, 0, 2, 1.6, .08, '#b08a56'); },
  '🍚': b => { b('ball', 0, .5, 0, 1.2, 1.1, .8, '#e9dfc4'); b('cyl', 0, 1.05, 0, .35, .25, .3, '#e9dfc4'); b('box', 0, .5, .38, .6, .45, .06, '#1f7a4d'); },
  '🍞': b => { b('box', 0, .35, 0, 1.1, .1, .7, '#8a6238'); grid(3, i => b('ball', -.32 + i * .32, .62, 0, .4, .45, .55, '#c98a3e')); },
  '💥': b => { b('cyl', 0, .6, 0, .9, 1.2, .9, '#7a4a24'); for (const y of [.25, .95]) b('cyl', 0, y, 0, .95, .1, .95, '#333'); b('box', 0, .6, .44, .5, .4, .06, '#c8242f'); },
  '🍷': b => { b('rock', 0, .35, 0, 1.2, .7, 1.1, '#6b6076'); b('cyl', 0, 1, 0, .3, .7, .3, '#5a1020'); b('cyl', 0, 1.45, 0, .12, .35, .12, '#5a1020'); b('box', 0, 1, .15, .22, .3, .03, '#fff6e0'); },
  '🍛': b => { b('cyl', 0, .4, 0, .1, .8, .1, '#777'); b('cyl', 0, .82, 0, 1.1, .06, 1.1, '#ccc'); b('box', 0, 1, 0, .6, .3, .5, '#fff6e0'); b('ball', 0, 1.15, 0, .5, .3, .42, '#e8a317'); },
  '⛽': b => { b('box', 0, .55, 0, .8, 1, .4, '#c8242f'); b('box', .1, 1.15, 0, .5, .1, .12, '#7a1018'); b('cyl', -.3, 1.15, 0, .14, .25, .14, '#222'); b('cyl', .6, .12, .2, .9, .12, .9, '#222'); },
  '🥛': b => { grid(3, i => b('box', -.4 + i * .4, .35, i % 2 * .2, .36, .6, .2, '#f4f6fa')); grid(3, i => b('box', -.4 + i * .4, .35, i % 2 * .2 + .11, .3, .22, .02, '#2566b8')); },
  '🍳': b => { b('box', 0, .5, 0, 1.4, 1, .8, '#5a5f66'); b('box', 0, 1.05, 0, 1.3, .06, .7, '#2a2d33'); for (const s of [-1, 1]) b('box', s * .3, 1.12, 0, .3, .05, .4, '#c9ced6'); },
  '📡': b => { b('box', 0, .9, 0, 1, 1.8, .6, '#8d99ae'); b('box', 0, .95, .32, .8, 1.4, .05, '#5a6275'); grid(5, i => b('box', -.25 + i * .12, 1, .36, .05, .9, .04, ['#e84a3a', '#ffd23f', '#2fa36b', '#2566b8', '#fff'][i])); },
  '📋': b => { b('box', 0, .5, 0, 1.2, 1, .8, '#8a6238'); b('box', 0, 1.04, 0, .6, .05, .45, '#fff'); b('cyl', .4, 1.12, .1, .18, .24, .18, '#c8242f'); },
  '💵': b => { grid(4, i => b('box', 0, .12 + i * .12, 0, .8, .1, .42, i % 2 ? '#7aa35a' : '#5f8a45')); },
  '🛞': b => { b('cyl', 0, .8, 0, 1.6, .5, 1.6, '#1c1c20', 0, Math.PI / 2); b('cyl', 0, .8, .1, .95, .5, .95, '#c9ced6', 0, Math.PI / 2); },
  '📦': b => { b('box', 0, .45, 0, 1.1, .9, .9, '#b08a56'); b('box', 0, .91, 0, .2, .03, .92, '#e8d9b0'); b('box', .15, 1.15, 0, .7, .5, .6, '#a57f4c', .3); },
  '📍': b => { b('cyl', 0, .12, 0, .5, .16, .5, '#333'); b('ball', 0, .26, 0, .22, .2, .22, '#ff3344'); },
  '📱': b => { b('box', 0, .5, 0, .42, .86, .06, '#15151a'); b('box', 0, .5, .035, .36, .76, .01, '#7fd3e8'); },
  '🔊': b => { b('box', 0, 1.1, 0, 1.4, 2.2, 1, '#1c1c20'); for (const y of [.65, 1.6]) { b('cyl', 0, y, .5, .9, .08, .9, '#444', 0, Math.PI / 2); b('cyl', 0, y, .55, .35, .08, .35, '#888', 0, Math.PI / 2); } },
  '🍱': b => { grid(6, i => b('box', -.4 + i % 3 * .4, .2 + (i / 3 | 0) * .3, 0, .36, .26, .5, '#fff6e0')); b('box', 0, .04, 0, 1.4, .08, .8, '#8a6238'); },
  '🎤': b => { b('cyl', 0, .05, 0, .7, .1, .7, '#222'); b('cyl', 0, 1.1, 0, .06, 2.1, .06, '#777'); b('ball', 0, 2.25, 0, .24, .32, .24, '#444'); },
  '🎨': b => { b('box', 0, 1.3, 0, 3, 2.6, .25, '#d9d2c2'); b('cyl', 1.1, .25, .5, .22, .5, .22, '#e84a3a'); b('cyl', .75, .25, .55, .22, .5, .22, '#2566b8'); },
  '🍵': b => { b('box', 0, .5, 0, 1, 1, .7, '#8a6238'); grid(3, i => b('cyl', -.28 + i * .28, 1.14, 0, .18, .26, .18, '#8a3a1a')); },
  '🪴': b => { b('cyl', 0, .4, 0, .9, .8, .9, '#a65a3c'); grid(9, i => b('ball', Math.cos(i * 2.4) * .35, 1.1 + i * .1, Math.sin(i * 2.4) * .35, .55, .3, .55, i % 2 ? '#3f8f3a' : '#2f6b2a')); },
  '💻': b => { b('box', 0, .5, 0, 1.6, 1, .8, '#6b4a2a'); b('box', 0, 1.04, .1, .75, .04, .5, '#c9ced6'); b('box', 0, 1.3, -.17, .75, .5, .04, '#222', 0, -.2); b('box', 0, 1.3, -.14, .66, .42, .03, '#5fb3d9', 0, -.2); },
  '🍽️': b => { b('cyl', 0, .5, 0, .2, 1, .2, '#777'); b('cyl', 0, 1.02, 0, 1.7, .08, 1.7, '#fff'); grid(5, i => b('ball', Math.cos(i * 1.26) * .4, 1.12, Math.sin(i * 1.26) * .4, .25, .16, .25, '#b8742e')); },
  '📁': b => { grid(4, i => b('box', rand(-.04, .04), .12 + i * .14, 0, .8, .12, .6, i % 2 ? '#e8c46a' : '#c8242f')); },
  '🔪': b => { b('cyl', 0, .6, 0, 1.2, .45, 1.2, '#1c1c20', 0, Math.PI / 2); b('cyl', 0, .6, .08, .7, .4, .7, '#c9ced6', 0, Math.PI / 2); },
  '❄️': b => { b('box', 0, .8, 0, 1.8, 1.5, .8, '#e9edf2'); b('cyl', .3, .8, .4, 1.1, .06, 1.1, '#3a3f4a', 0, Math.PI / 2); grid(4, i => b('box', -.65, .45 + i * .22, .42, .35, .06, .03, '#9aa3b0')); },
  '🍾': b => { b('box', 0, .5, 0, 1, 1, .7, '#8a6238'); for (const s of [-1, 1]) { b('cyl', s * .2, 1.25, 0, .2, .5, .2, '#3a1d0c'); b('cyl', s * .2, 1.6, 0, .08, .25, .08, '#e8b83a'); } },
  '🧵': b => { grid(4, i => b('cyl', 0, .1 + i * .1, 0, 1 - i * .12, .1, 1 - i * .12, i % 2 ? '#c8743a' : '#a5582a')); },
  '🎍': b => { grid(3, i => b('cyl', -.25 + i * .25, .9 + i % 2 * .2, 0, .2, 1.8 + i % 2 * .4, .2, '#7a9c4c')); b('cone', 0, 2.2, 0, .3, .5, .3, '#c8242f'); b('box', 0, .1, 0, 1.2, .2, .8, '#6b4a2a'); },
  '💧': b => { b('cyl', 0, .5, 0, .6, .9, .6, '#7fd3e8'); b('cyl', 0, 1.05, 0, .25, .25, .25, '#2566b8'); },
  '🧘': b => { b('box', 0, .08, 0, 1.8, .14, 1.2, '#8a3fa0'); b('box', 0, .16, 0, 1.6, .02, 1, '#e8b83a'); },
  '🍌': b => { grid(6, i => b('ball', Math.sin(i - 2.5) * .28, .45 + Math.cos(i * 1.3) * .1, .1 * (i % 2), .2, .75, .2, '#ffcf1a', 0, 0, (i - 2.5) * .22)); b('cyl', 0, .9, 0, .14, .25, .14, '#6b4a2a'); },
  '📊': b => { for (const s of [-1, 1]) b('box', s * .6, .9, -.1, .08, 1.9, .08, '#6b4a2a'); b('box', 0, 1.5, 0, 1.8, 1.3, .06, '#fff'); grid(4, i => b('box', -.5 + i * .33, 1.1 + i * .1, .05, .22, .2 + i * .2, .03, ['#e84a3a', '#ffd23f', '#2fa36b', '#2566b8'][i])); },
  '🖥️': b => { b('box', 0, .7, 0, .9, 1.4, .9, '#1c1c20'); grid(3, i => { b('box', 0, .3 + i * .42, .46, .78, .32, .03, '#33363d'); b('cyl', 0, .3 + i * .42, .49, .26, .03, .26, '#2fd6a3', 0, Math.PI / 2); }); },
  '🧋': b => { b('box', 0, .5, 0, 1, 1, .7, '#8a6238'); grid(3, i => { b('cyl', -.28 + i * .28, 1.2, 0, .2, .4, .2, '#b98a5a'); b('cyl', -.26 + i * .28, 1.5, 0, .03, .3, .03, '#e84a3a'); }); },
  '📺': b => { for (const s of [-1, 1]) b('cyl', s * 1.6, 2.2, 0, .22, 4.4, .22, '#555'); b('box', 0, 4.6, 0, 4.6, 2.8, .3, '#222'); b('box', 0, 4.6, .16, 4.3, 2.5, .03, '#5fb3d9'); },
  '🪵': b => { grid(5, i => b('cyl', -.4 + i % 3 * .4 + (i > 2 ? .2 : 0), .2 + (i > 2 ? .35 : 0), 0, .38, 1.5, .38, i % 2 ? '#7a5638' : '#6a4a30', 0, Math.PI / 2)); },
  '🐟': b => { b('box', 0, .35, 0, 1.4, .7, .9, '#5fb3d9'); grid(5, i => b('ball', -.45 + i * .22, .74, i % 2 * .2 - .1, .22, .16, .6, '#c9d6e0', i)); },
  '🖌️': b => { grid(3, i => { b('cyl', -.45 + i * .45, .35, 0, .4, .7, .4, '#c9ced6'); b('cyl', -.45 + i * .45, .71, 0, .34, .02, .34, ['#e84a3a', '#ffd23f', '#2566b8'][i]); }); },
  '📶': b => { for (const [x, z] of [[-.7, -.7], [.7, -.7], [0, .8]]) b('cyl', x * .6, 3, z * .6, .14, 6.2, .14, '#c8242f', 0, -z * .12, x * .12); grid(4, i => b('box', 0, 1 + i * 1.3, 0, 1.1 - i * .2, .1, 1.1 - i * .2, '#fff')); b('ball', 0, 6.2, 0, .4, .4, .4, '#ff3344'); },
  '📷': b => { b('cyl', 0, 1.8, 0, .16, 3.6, .16, '#777'); b('box', 0, 3.7, .1, .5, .45, .8, '#e9edf2'); b('cyl', 0, 3.7, .55, .3, .12, .3, '#111', 0, Math.PI / 2); },
  '🔩': b => { grid(3, i => b('box', 0, .1 + i * .1, 0, 1.4, .08, .9, i % 2 ? '#8d99ae' : '#6b7280', i * .2)); },
  '🎆': b => { b('box', 0, .3, 0, .9, .6, .7, '#8a6238'); grid(4, i => { b('cyl', -.27 + i * .18, .85, 0, .14, .7, .14, i % 2 ? '#c8242f' : '#ffd23f'); b('cone', -.27 + i * .18, 1.3, 0, .18, .25, .18, '#2566b8'); }); },
  '🔋': b => { b('cyl', 0, .15, 0, 1.2, .3, 1.2, '#4b5570'); b('cyl', 0, 1.1, 0, .5, 1.8, .5, '#7cff6a'); b('cyl', 0, 2.05, 0, .6, .15, .6, '#ffd23f'); },
  '🪙': b => { grid(6, i => b('cyl', Math.cos(i * 1.05) * .3, .08 + i * .09, Math.sin(i * 1.05) * .3, .5, .08, .5, '#e8b83a')); },
  '🏍️': b => { b('cyl', 0, .3, 0, 2.2, .6, 2.2, '#c9c2b2'); b('box', 0, 1.35, 0, .3, .5, 1.5, '#e8b83a'); for (const s of [-1, 1]) b('cyl', 0, 1, s * .8, .75, .15, .75, '#c9982a', 0, 0, Math.PI / 2); b('box', 0, 1.85, .55, .9, .1, .1, '#e8b83a'); },
  '📐': b => { b('box', 0, .5, 0, 1.8, 1, 1.1, '#6b4a2a'); b('box', 0, 1.03, 0, 1.5, .03, .9, '#2566b8'); grid(3, i => b('box', -.4 + i * .4, 1.06, 0, .04, .02, .7, '#fff')); },
  '🥥': b => { b('ball', 0, .3, 0, .6, .68, .6, '#7d8f35'); b('cone', 0, .62, 0, .2, .12, .2, '#6b4a2a'); },
  '🏺': b => { b('ball', 0, .3, 0, .62, .6, .62, '#a65a3c'); b('cyl', 0, .62, 0, .34, .16, .34, '#8a4a30'); b('cyl', 0, .7, 0, .42, .05, .42, '#a65a3c'); },
  '🥭': b => { b('ball', 0, .2, 0, .34, .44, .3, '#e8a317', 0, 0, .3); b('cyl', .08, .42, 0, .03, .12, .03, '#6b4a2a'); },
  '🦀': b => { b('ball', 0, .28, 0, .85, .34, .6, '#d9542b'); for (const s of [-1, 1]) { grid(3, i => b('cyl', s * .55, .18, -.2 + i * .2, .07, .5, .07, '#c8432a', 0, 0, s * 1.05)); b('ball', s * .55, .34, .42, .34, .22, .3, '#e8653a'); b('cone', s * .55, .36, .62, .16, .26, .1, '#e8653a', 0, 1.57); b('ball', s * .14, .5, .24, .09, .14, .09, '#111'); } },
  '🦚': b => { b('ball', 0, .95, 0, .6, .62, 1.1, '#1c5fae'); b('cyl', 0, 1.45, .42, .18, .95, .18, '#2566b8', 0, .15); b('ball', 0, 1.98, .52, .28, .28, .32, '#2566b8'); b('cone', 0, 1.96, .76, .1, .22, .1, '#e8c46a', 0, 1.57); grid(3, i => b('cyl', (i - 1) * .07, 2.2, .5, .02, .24, .02, '#1f8f5f', 0, 0, (i - 1) * -.3)); for (const s of [-1, 1]) b('cyl', s * .14, .32, 0, .06, .7, .06, '#777'); grid(9, i => { const a = (i - 4) * .2; b('ball', Math.sin(a) * .5, .85 + (4 - Math.abs(i - 4)) * .05, -1.25, .2, .07, 1.9, '#1f8f5f', a, -.12); b('ball', Math.sin(a) * .88, .95, -1.95, .17, .09, .2, '#ffd23f', a); }); },
  '🐢': b => { b('ball', 0, .2, 0, .5, .3, .6, '#4a6b3a'); b('ball', 0, .12, 0, .54, .14, .64, '#c9b98a'); b('ball', 0, .18, .38, .18, .16, .22, '#6b8a4a'); for (const s of [-1, 1]) { b('ball', s * .3, .1, .18, .3, .06, .14, '#6b8a4a', s * -.4); b('ball', s * .24, .1, -.24, .18, .06, .12, '#6b8a4a', s * .5); } },
  '🩴': b => { b('ball', 0, .06, 0, .42, .1, 1, '#2566b8'); b('ball', 0, .1, 0, .38, .06, .94, '#f4f6fa'); for (const s of [-1, 1]) b('cyl', s * .1, .2, .12, .05, .42, .05, '#2566b8', s * .4, .9); },
  '💎': b => { b('ball', 0, .1, 0, 1.1, .24, .9, '#6b4a2a'); b('cone', 0, .3, 0, .36, .34, .36, '#2f6fe0', 0, Math.PI); b('cyl', 0, .5, 0, .36, .08, .36, '#6fa8ff'); },
  '🪁': b => { b('box', 0, .5, 0, .8, .8, .04, '#e84a3a', 0, 0, .785); b('box', 0, .5, .03, .04, 1.1, .03, '#6b4a2a'); b('box', 0, .5, .03, 1.1, .04, .03, '#6b4a2a'); grid(3, i => b('box', 0, -.05 - i * .16, .02, .2, .07, .03, i % 2 ? '#ffd23f' : '#2566b8')); },
  '🛍️': b => { b('box', 0, .32, 0, .5, .6, .3, '#fff6e0'); b('box', 0, .36, .16, .3, .28, .02, '#e8532b'); for (const s of [-1, 1]) b('box', s * .1, .7, 0, .04, .2, .04, '#e8532b'); },
  '🪣': b => { b('cyl', 0, .35, 0, .6, .66, .6, '#8d99ae'); b('cyl', 0, .68, 0, .66, .06, .66, '#c9ced6'); },
  '🪧': b => { for (const s of [-1, 1]) b('box', s * 1, 1.6, -.15, .16, 3.4, .16, '#6b4a2a'); b('box', 0, 3.1, -.03, 3, 4, .1, '#f4efe2'); },
};
const FACE = { '🪧': ['minister', 2.7, 3.2, 3.2, .04], '📺2': ['akuteka', 2.5, 2.5, 4.6, .2], '📜2': ['thero', 1.4, 1.4, 1.95, .06] };
const STAY = new Set(['📜', '📡', '🔊', '🎤', '🎨', '🪴', '📷', '📺', '❄️', '🧘', '🏍️', '🍽️', '🍵', '📍', '🧋', '🍛', '🍱', '📋', '🖌️']), FALL = new Set(['🪧', '📶']);
export const hasProp = i => !!D[i];
export function iconProp(i) {
  const g = new THREE.Group(), f = D[i]; if (!f) return g; if (!cache[i]) { const b = new Batch(); f(maker(b)); cache[i] = b.geos()[0]; } const m = new THREE.Mesh(cache[i], paintMat); m.castShadow = m.receiveShadow = true; g.add(m); if (FACE[i]) { const [k, w, h, y, z] = FACE[i]; g.add(plane(w, h, y, z, k)); } return g;
}
// What happens to the object once the job is done: it gets a poster, topples over, or is picked up.
export function propDone(g, i, paste) {
  if (paste && i === '📜' || i === '📺') { const [k, w, h, y, z] = FACE[i + '2']; g.add(plane(w, h, y, z, k)); return; } if (i === '🎨') { g.add(plane(2.2, 2.2, 1.35, .14, 'thero')); return; } if (FALL.has(i)) { g.fall = .01; return; } if (!STAY.has(i) || i === '📜') g.visible = false;
}
let tbl; export function bathTable() {
  if (!tbl) { const b = new Batch(), A = maker(b); A('box', 0, 1.35, 0, 1.5, .1, 1.15, '#8a6238'); for (const x of [-.62, .62]) for (const z of [-.45, .45]) A('box', x, .67, z, .1, 1.34, .1, '#5f4226'); for (const s of [-1, 1]) { A('cyl', 0, .86, s * 1.25, .75, .1, .75, '#c8242f'); for (const [x, z] of [[-.22, -.2], [.22, -.2], [0, .25]]) A('cyl', x, .42, s * 1.25 + z, .07, .84, .07, '#777'); A('box', 0, 1.42, s * .3, .62, .03, .44, '#3f8f3a'); A('ball', 0, 1.47, s * .3, .42, .16, .32, '#fff6e0'); A('ball', .12, 1.52, s * .3, .16, .08, .14, '#e8a317'); A('ball', -.1, 1.52, s * .34, .14, .08, .12, '#8a2a1a'); A('cyl', .55, 1.5, s * .3, .12, .22, .12, '#b98a5a'); } tbl = b.geos()[0]; }
  const m = new THREE.Mesh(tbl, paintMat), g = new THREE.Group(); m.scale.y = .7; m.castShadow = m.receiveShadow = true; g.add(m); return g;
}
