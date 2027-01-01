// ============ TUMBLE: full 3D rigid body for vehicles that have left their wheels ============
// Normal driving uses the tyre model in physics.js. When a vehicle rolls, flips or lands badly it is handed over
// here: a box with real rotation, hitting the ground with its corners, until it comes to rest and is put back on its wheels.
import { THREE, G, clamp, hyp, rand, dist } from './config.js';
import { collide, groundY, roadLift } from './world.js';
import { isMoto } from './garage.js';

const GR = 24, V3 = THREE.Vector3, r = new V3(), n = new V3(), t = new V3(), pvel = new V3(), a = new V3(), c = new V3(), L = new V3(), qi = new THREE.Quaternion(), dq = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
export const isTipped = v => !!v.tb;
const height = v => { if (!v.ht) { const g = v.bodyM?.geometry; if (g && !g.boundingBox) g.computeBoundingBox(); v.ht = Math.min(5.5, g?.boundingBox.max.y || 2.6); } return v.ht; };

// Hand a vehicle over. wx, wy, wz: extra spin in its own frame (nose down, turn, roll).
export function tip(v, wx = 0, wy = 0, wz = 0) {
  if (v.tb || v.spec.still || v.type === 'train' || v.sink !== undefined) return; const S = v.spec, mo = isMoto(v.type), H = height(v), hw = mo ? .42 : S.wid ? S.wid / 2 : S.r * .82, hl = S.len / 2 - .15, hc = clamp(v.D.hc * (mo ? 1.7 : 1.05), .7, H * .55);
  e.set(v.nd, v.h, mo ? v.roll || 0 : v.rl); const q = new THREE.Quaternion().setFromEuler(e), w = new V3((v.ndv || 0) + wx, 0, (v.rlv || 0) + wz).applyQuaternion(q); w.y += v.w + wy;
  const top = mo ? H * .8 : H, P = []; for (const z of [-1, 1]) for (const x of [-1, 1]) { P.push([x * hw, .05, z * hl * .82], [x * hw, H * .52, z * hl], [x * hw * (mo ? 1.3 : .78), top, z * hl * (mo ? .3 : .42)]); } if (mo) P.push([-.95, H * .78, hl * .5], [.95, H * .78, hl * .5]);
  for (const p of P) p[1] -= hc; const k = 1.25 / 3; // moments of inertia per unit mass
  v.tb = { q, w, hc, P, I: [k * (hl * hl + H * H / 4), k * (hl * hl + hw * hw), k * (hw * hw * 1.3 + H * H / 4)], t: 0, still: 0, mo, gr: P.map(() => 0), ga: 0 }; v.y += .02; v.nd = v.rl = v.ndv = v.rlv = 0; v.sa *= .5; v.air = false; v.jam = null; v.turns = 0;
}
export function untip(v) { const b = v.tb; if (!b) return; v.tb = null; v.ndv = v.rlv = v.w = v.vy = 0; v.nd = v.rl = v.roll = 0; v.air = false; v.airT = 0; v.gc.fill(groundY(v.x, v.z, v.y)); v.y = Math.max(v.y, v.gc[0]); v.stun = 0; v.dft = 0; }
// world inertia: out = I^-1 * x
const invI = (b, x) => x.applyQuaternion(qi).set(x.x / b.I[0], x.y / b.I[1], x.z / b.I[2]).applyQuaternion(b.q);
const mass = (b, d) => { a.copy(r).cross(d); invI(b, a); return 1 / (1 + a.cross(r).dot(d)); };
const push = (v, b, d, j) => { v.vx += d.x * j; v.vy += d.y * j; v.vz += d.z * j; L.copy(r).cross(d).multiplyScalar(j); b.w.add(invI(b, L)); };
const velAt = (v, b) => pvel.copy(b.w).cross(r).add(c.set(v.vx, v.vy, v.vz));

// hit(power, x, y, z, roof): a hard knock; scrape(x, y, z, speed): metal dragging along the road
export function stepTumble(v, dt, hit, scrape) {
  const b = v.tb, S = v.spec; b.t += dt; if (b.right) return stepRight(v, dt); b.w.y += v.w - (b.wy ?? v.w); let ground = 0, big = 0, bx, by, bz, sc = 0, sx, sy, sz;
  b.ga -= dt; if (b.ga <= 0) { b.ga = .03; b.P.forEach((p, i) => { r.set(p[0], p[1], p[2]).applyQuaternion(b.q); const X = v.x + r.x, Z = v.z + r.z; b.gr[i] = groundY(X, Z, v.y + b.hc + 1.2) + roadLift(X, Z); }); const g = (x, z) => groundY(v.x + x, v.z + z, v.y + b.hc); b.nx = clamp((g(-1.2, 0) - g(1.2, 0)) / 2.4, -.7, .7); b.nz = clamp((g(0, -1.2) - g(0, 1.2)) / 2.4, -.7, .7); }
  const N = Math.max(1, Math.ceil(dt * 120)), h = dt / N;
  for (let s = 0; s < N; s++) {
    v.vy -= GR * h; qi.copy(b.q).invert(); let deep = 0;
    for (let it = 0; it < 3; it++) for (let i = 0; i < b.P.length; i++) { const p = b.P[i]; r.set(p[0], p[1], p[2]).applyQuaternion(b.q); const d = b.gr[i] - (v.y + b.hc + r.y); if (d <= 0) continue; if (!it) { ground++; deep = Math.max(deep, d); } n.set(b.nx, 1, b.nz).normalize(); velAt(v, b); const vn = pvel.dot(n); if (vn >= 0) continue;
      const j = -vn * (1 + (vn < -5 && !it ? .24 : 0)) * mass(b, n); if (!it && -vn > big) { big = -vn; bx = v.x + r.x; by = b.gr[i]; bz = v.z + r.z; b.roof = i % 3 > 0; }
      t.copy(pvel).addScaledVector(n, -vn); const vt = t.length(); push(v, b, n, j); if (vt > .02) { t.multiplyScalar(1 / vt); const mu = i % 3 === 0 && !b.mo ? .75 : .5; push(v, b, t, -Math.min(vt * mass(b, t), j * mu)); if (vt > 5 && !it && i % 3) { sc = vt; sx = v.x + r.x; sy = b.gr[i]; sz = v.z + r.z; } } }
    if (deep > .01) v.y += Math.min(deep * .35, 6 * h + deep * .08);
    b.w.multiplyScalar(Math.exp(-(deep ? .9 : .12) * h)); const wl = b.w.length(); if (wl > 11) b.w.multiplyScalar(11 / wl); if (wl > 1e-4) { dq.setFromAxisAngle(a.copy(b.w).multiplyScalar(1 / wl), Math.min(wl, 11) * h); b.q.premultiply(dq).normalize(); }
    v.x += v.vx * h; v.y += v.vy * h; v.z += v.vz * h;
  }
  // Walls: three balls along the body, pushed out and bounced with an off-centre impulse
  qi.copy(b.q).invert(); const R = Math.min(S.r * .85, 1.9), eL = Math.max(0, S.len / 2 - R); for (const o of [eL, 0, -eL]) { r.set(0, .2, o).applyQuaternion(b.q); const X = v.x + r.x, Z = v.z + r.z, k = collide(X, Z, R, v.y + Math.max(0, b.hc + r.y - 1)); if (!k) continue; v.x += k.x - X; v.z += k.z - Z; n.set(k.nx, 0, k.nz); r.addScaledVector(n, -R * .8); velAt(v, b); const vn = pvel.dot(n); if (vn >= 0) continue; push(v, b, n, -vn * (vn < -6 ? 1.25 : 1) * mass(b, n)); if (-vn > big + 2) { big = -vn; bx = v.x + r.x; by = v.y + b.hc + r.y; bz = v.z + r.z; b.roof = false; } }
  if (big > 5) hit(big, bx, by, bz, b.roof); if (sc) scrape(sx, sy, sz, sc);
  const f = a.set(0, 0, 1).applyQuaternion(b.q), up = c.set(0, 1, 0).applyQuaternion(b.q).y; if (hyp(f.x, f.z) > .3) v.h = v.h + clamp(Math.atan2(Math.sin(Math.atan2(f.x, f.z) - v.h), Math.cos(Math.atan2(f.x, f.z) - v.h)), -6 * dt, 6 * dt); v.vf = v.vx * f.x + v.vz * f.z; v.w = b.wy = b.w.y; v.slip = 0; v.wh = ground ? 1 : 0; b.up = up; b.on = ground > 0;
  const mv = Math.hypot(v.vx, v.vy, v.vz), sl = ground && mv < 1.6 && b.w.length() < .9; b.still = sl ? b.still + dt : 0;
  // Back on its wheels: give it to the tyres again, keeping whatever lean is left
  if (up > .86 && ground && b.t > .25 && Math.abs(v.vy) < 5 && b.w.length() < 2.6) return land(v);
  if (b.still > .3) { v.vx *= .8; v.vz *= .8; b.w.multiplyScalar(.7); }
  const mine = G.player.veh === v, wait = v.wk ? 1e9 : b.mo ? (mine ? .5 : 1e9) : mine ? (Math.abs(v.want || 0) > .3 ? .35 : 1.7) : v.ai && v.ai.k !== 'traffic' ? 1.8 : v.npc || v.ai ? 5 : 9; if (b.still > wait || b.t > 9 && mine && mv < 6) { b.right = { t: 0, q0: b.q.clone(), y: v.y, side: c.set(1, 0, 0).applyQuaternion(b.q).y }; v.righted = 1; }
}
function land(v) { const b = v.tb; e.setFromQuaternion(b.q); const w = b.w.clone().applyQuaternion(qi.copy(b.q).invert()); v.tb = null; v.h = e.y; v.nd = clamp(e.x, -.5, .5); v.rl = b.mo ? 0 : clamp(e.z, -.5, .5); v.ndv = clamp(w.x, -2, 2); v.rlv = clamp(w.z, -2, 2); v.w = w.y; v.airT = 0; }
// Heaved back over: it pivots on its edge, hangs for a moment and drops on its wheels
function stepRight(v, dt) { const b = v.tb, k = b.right; k.t += dt / (b.mo ? .45 : .8); const s = clamp(k.t), u = s * s * (3 - 2 * s), g = groundY(v.x, v.z, v.y + 1); e.set(0, v.h, 0); dq.setFromEuler(e); b.q.copy(k.q0).slerp(dq, u); const hw = v.spec.r * .8; v.y = k.y + (g - k.y) * u + Math.sin(s * Math.PI) * (b.mo ? .1 : hw * .55); v.vx = v.vz = v.vy = v.w = v.vf = 0; b.w.set(0, 0, 0); b.wy = 0; if (s >= 1) { untip(v); v.vy = -2.5; v.y += .15; } }
