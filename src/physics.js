// ============ PHYSICS: tyres, suspension, impulses, loose props, ragdolls ============
import { THREE, G, clamp, lerp, hyp, rand } from './config.js';
import { AU } from './audio.js';
import { burst } from './fx.js';
import { collide, groundY, roadGap, roadLift, isWater } from './world.js';
import { SEA, waveY, ripple } from './water.js';
import { DYN2, isMoto } from './garage.js';

const GR = 24, KS = 100, S0 = GR / KS; // gravity, spring rate per unit mass, resting spring travel
// mu = tyre grip as acceleration · loose = how much rear grip hard throttle can eat · hc = centre-of-mass height
export const DYN = {
  bike: { mu: 40, loose: .9, hc: .5, zeta: .5 }, tuk: { mu: 29, loose: .9, hc: 1, zeta: .28 }, wtuk: { mu: 34, loose: .9, hc: .8, zeta: .4 }, lorry: { mu: 26, loose: .95, hc: 1.4, zeta: .3 }, van: { mu: 30, loose: .92, hc: 1.15, zeta: .34 },
  sports: { mu: 47, loose: .62, hc: .5, zeta: .6 }, porsche: { mu: 49, loose: .68, hc: .5, zeta: .6 }, jeep: { mu: 38, loose: .85, hc: 1.05, zeta: .34 }, suv: { mu: 36, loose: .88, hc: 1.05, zeta: .34 }, alto: { mu: 41, loose: .85, hc: .75, zeta: .42 },
  car: { mu: 37, loose: .88, hc: .75, zeta: .36 }, bus: { mu: 25, loose: .96, hc: 1.5, zeta: .26 }, cart: { mu: 34, loose: .8, hc: .7, zeta: .4 }, train: { mu: 200, loose: 1, hc: 0, zeta: 1 }, barricade: { mu: 14, loose: 1, hc: .8, zeta: .5 }, ...DYN2,
};
const curve = a => Math.sin(1.45 * Math.atan(11 * a)); // tyre force vs slip angle: rises, peaks near 0.17 rad, then falls away
export function initBody(v) { const S = v.spec; v.w = 0; v.sa = 0; v.nd = v.rl = v.ndv = v.rlv = 0; v.D = DYN[v.type] || DYN.car; v.wb = S.len * .62; v.tw = S.r * .82; v.I = (S.len ** 2 + (2 * S.r) ** 2) / 12 * 1.15; v.gc = [0, 0, 0, 0]; v.comp = [S0, S0, S0, S0]; v.slip = 0; v.surf = 0; }

// Impulse at a world contact point. r is the arm from the centre of mass; positive w turns toward +h.
export function impulse(v, jx, jz, rx, rz) { const m = v.spec.mass; v.vx += jx / m; v.vz += jz / m; v.w = clamp(v.w + (rz * jx - rx * jz) / (m * v.I), -7, 7); }
const effMass = (v, nx, nz, rx, rz) => 1 / v.spec.mass + (rz * nx - rx * nz) ** 2 / (v.spec.mass * v.I);
const pv = (v, rx, rz) => [v.vx + v.w * rz, v.vz - v.w * rx];

export function stepVehicle(v, dt, drive) {
  const S = v.spec, D = v.D, mine = G.player.veh === v, L = v.wb, a = L / 2;
  if (mine) { v.sT = (v.sT || 0) - dt; if (v.sT < 0) { v.sT = .12; v.surf = v.y > 3 && groundY(v.x, v.z, v.y) > groundY(v.x, v.z, -99) + 1 ? 0 : clamp((roadGap(v.x, v.z) - 6.5) / 3) * (Math.abs(v.x) < 150 && Math.abs(v.z) < 125 ? .35 : v.z < -170 && v.x < -320 ? 0 : 1); } }
  const mu = D.mu * (S.wet || 1) * (1 - .2 * (G.rain || 0)) * (1 - .24 * v.surf * (1 - (D.off || 0))) * (v.stun > 0 ? .5 : 1); if (v.stun > 0) v.stun -= dt;
  const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; let axs = 0, als = 0, slip = 0;
  for (let q = 0; q < n; q++) {
    const fx = Math.sin(v.h), fz = Math.cos(v.h), sx = fz, sz = -fx, vf = v.vx * fx + v.vz * fz, vl = v.vx * sx + v.vz * sz, av = Math.abs(vf);
    // Steering: lock shrinks with speed so the front tyres stay near their peak; slides get automatic counter-steer.
    const beta = av > 4 ? Math.atan2(vl, av) : 0, cap = Math.min(.62, Math.atan(L * mu / (vf * vf + 8)) + .1); let tgt = v.steer * cap; if (Math.abs(beta) > .1 && vf > 4) tgt += clamp(beta * .7, -.5, .5) * (mine ? 1 : .8);
    v.sa += clamp(tgt - v.sa, -5.5 * h, 5.5 * h) + (tgt - v.sa) * Math.min(1, 6 * h);
    // A handbrake flick starts a drift; holding throttle and steering keeps it going until you straighten up.
    if (mine) v.dft = v.hand && av > 8 ? 1 : v.throttle > 0 && Math.abs(v.steer) > .3 && Math.abs(beta) > .1 && av > 7 ? (v.dft || 0) : Math.max(0, (v.dft || 0) - 3.5 * h); const df = mine ? v.dft || 0 : 0;
    if (!v.air) {
      const tr = clamp((v.ax || 0) * D.hc / (L * GR), -.26, .26), Nf = .5 - tr, Nr = .5 + tr, dir = vf < 0 ? -1 : 1, d = v.sa;
      const vfr = Math.max(av, 1.5), af = Math.atan2(vl + v.w * a, vfr) - d * dir, ar = Math.atan2(vl - v.w * a, vfr), Yf = -mu * Nf * curve(af); let Yr = -mu * 1.17 * Nr * curve(ar);
      let X = drive.a * (v.hand ? .45 : 1), lim = mu * Nr * .96; if (X > lim) X = lim; if (X > 0) Yr *= Math.max(mine ? D.loose : .94, Math.sqrt(Math.max(0, 1 - (X / (mu * Nr)) ** 2)));
      Yr *= 1 - .5 * df; if (df) X += Math.max(0, drive.a) * .35 * df;
      if (v.hand) { const rl = vl - v.w * a, m = hyp(vf, rl) || 1, k = mu * Nr * .62 * Math.min(1, m / 2); X += -k * vf / m * (v.throttle > 0 ? .35 : 1); Yr = -k * rl / m; }
      if (drive.b) X -= dir * Math.min(drive.b, mu, av / h);
      X -= vf * (drive.a ? .05 + av * .0012 + v.surf * .16 : .2 + av * .004 + v.surf * .25);
      let ax = X - Yf * Math.sin(d), al = Yf * Math.cos(d) + Yr, tq = a * (Yf * Math.cos(d) - Yr) / v.I;
      if (!v.hand && Math.abs(beta) > .16 + .42 * df && vf > 6) tq += (beta - Math.sign(beta) * (.16 + .42 * df)) * (mine ? 16 + 10 * df : 26); // stability help once a slide gets big
      const k = clamp((hyp(vf, vl) - 1) / 4); v.vx += (fx * ax + sx * al * k) * h; v.vz += (fz * ax + sz * al * k) * h; v.w = lerp(vf * Math.tan(d) / L, v.w + tq * h, k); v.w *= Math.exp(-.7 * h);
      if (k < 1) { const e = 1 - Math.exp(-(1 - k) * 12 * h), l2 = v.vx * sx + v.vz * sz; v.vx -= sx * l2 * e; v.vz -= sz * l2 * e; }
      if (!drive.a && av < .6 && (v.hand || drive.b)) { v.vx *= .8; v.vz *= .8; }
      axs += ax / n; als += al * k / n; slip = Math.max(slip, Math.abs(vl - v.w * a) * k);
    }
    v.h += v.w * h; v.x += v.vx * h; v.z += v.vz * h; body(v, h, axs, als);
  }
  v.ax = lerp(v.ax || 0, axs, .5); v.slip = slip; const fx = Math.sin(v.h), fz = Math.cos(v.h); v.vf = v.vx * fx + v.vz * fz;
  // ground under each corner, sampled once per frame
  const l = v.wb / 2; for (let i = 0; i < 4; i++) { const z = i < 2 ? l : -l, x = i & 1 ? v.tw : -v.tw; const X = v.x + fx * z + fz * x, Z = v.z + fz * z - fx * x; v.gc[i] = groundY(X, Z, v.y) + roadLift(X, Z); }
  if (v.gc[0] + v.gc[1] > v.gc[2] + v.gc[3] || v.vf) { const sl = (v.gc[0] + v.gc[1] - v.gc[2] - v.gc[3]) / (4 * l); if (!v.air && Math.abs(sl) < 1) { v.vx -= fx * sl * GR * .3 * dt; v.vz -= fz * sl * GR * .3 * dt; } }
}
// Sprung mass on four springs: heave, pitch (nd = nose down) and roll (rl)
function body(v, h, ax, al) {
  const l = v.wb / 2, t = v.tw, D = v.D, c = 2 * D.zeta * Math.sqrt(KS); let F = 0, P = 0, R = 0, n = 0;
  for (let i = 0; i < 4; i++) { const z = i < 2 ? l : -l, x = i & 1 ? t : -t, y = v.y - z * v.nd + x * v.rl, yv = v.vy - z * v.ndv + x * v.rlv, comp = S0 - (y - v.gc[i]); v.comp[i] = comp; if (comp <= 0) continue; n++; let f = KS * comp - c * yv; if (comp > .5) f += (comp - .5) * 700 - yv * 9; f = Math.max(0, f) / 4; F += f; P -= f * z; R += f * x; }
  v.vy += (F - GR) * h; const px = l * l * 1.25, rx = t * t * 1.6; v.ndv += (P - (n ? ax * D.hc * .95 : 0)) / px * h; v.rlv += (R + (n ? al * D.hc * 1.15 : 0)) / rx * h; if (n) { v.ndv *= Math.exp(-2.2 * h); v.rlv *= Math.exp(-2.2 * h); }
  v.y += v.vy * h; v.nd = clamp(v.nd + v.ndv * h, -.95, .95); v.rl = clamp(v.rl + v.rlv * h, -.6, .6); const lo = Math.min(...v.gc) - .1, av = (v.gc[0] + v.gc[1] + v.gc[2] + v.gc[3]) / 4; if (v.y < Math.max(lo, av - .5)) { v.y = Math.max(lo, av - .5); if (v.vy < 0) v.vy = 0; } v.wh = n;
}
// Walls: three circles down the body, each contact is an off-centre impulse with friction, so glancing hits spin the car.
export function wallHits(v, onHit) {
  const S = v.spec, e = S.len / 2 - S.r * .8, R = S.r * .9, fx = Math.sin(v.h), fz = Math.cos(v.h);
  for (const o of [e, -e, 0]) { const cx = v.x + fx * o, cz = v.z + fz * o, c = collide(cx, cz, R, v.y); if (!c) continue; v.x += c.x - cx; v.z += c.z - cz; const nx = c.nx, nz = c.nz, rx = fx * o - nx * R * .8, rz = fz * o - nz * R * .8, [px, pz] = pv(v, rx, rz), vn = px * nx + pz * nz; if (vn >= 0) continue;
    const j = -(1 + (vn < -8 ? .22 : .02)) * vn / effMass(v, nx, nz, rx, rz); impulse(v, j * nx, j * nz, rx, rz); const tx = -nz, tz = nx, vt = px * tx + pz * tz, jt = clamp(-vt / effMass(v, tx, tz, rx, rz), -j * .28, j * .28); impulse(v, jt * tx, jt * tz, rx, rz);
    if (vn < -7) { v.ndv += clamp(-vn * .05, 0, 1.6) * Math.sign(o || 1) * Math.abs(nx * fx + nz * fz); v.vy += Math.min(3, -vn * .07); v.stun = Math.min(.55, -vn * .02); onHit(-vn, v.x + rx, v.z + rz); } }
}
// Vehicle against vehicle. Returns the closing speed at the contact, or 0.
export function pairHit(a, b, nx, nz, x, z) {
  const ax = x - a.x, az = z - a.z, bx = x - b.x, bz = z - b.z, A = pv(a, ax, az), B = pv(b, bx, bz), rx = B[0] - A[0], rz = B[1] - A[1], vn = rx * nx + rz * nz; if (vn >= 0) return 0;
  const j = -(1 + (vn < -8 ? .25 : .05)) * vn / (effMass(a, nx, nz, ax, az) + effMass(b, nx, nz, bx, bz)); impulse(a, -j * nx, -j * nz, ax, az); impulse(b, j * nx, j * nz, bx, bz);
  const tx = -nz, tz = nx, vt = rx * tx + rz * tz, jt = clamp(-vt / (effMass(a, tx, tz, ax, az) + effMass(b, tx, tz, bx, bz)), -j * .3, j * .3); impulse(a, -jt * tx, -jt * tz, ax, az); impulse(b, jt * tx, jt * tz, bx, bz);
  if (vn < -6) for (const v of [a, b]) { v.stun = Math.min(.8, -vn * .028); v.vy += Math.min(2.6, -vn * .06); v.rlv += rand(-1, 1) * Math.min(1.4, -vn * .04); } return -vn;
}
// Crumple the body mesh around a hit (each damaged car gets its own copy of the geometry).
const m4 = new THREE.Matrix4(), hp = new THREE.Vector3();
export function dent(v, mesh, x, z, p) {
  if (!mesh || v.type === 'train') return; if (!v.dented) { mesh.geometry = mesh.geometry.clone(); v.dented = 1; v.g0 = mesh.geometry.attributes.position.array.slice(); } mesh.updateWorldMatrix(true, false); hp.set(x, v.y + rand(.8, 1.5), z).applyMatrix4(m4.copy(mesh.matrixWorld).invert());
  const P = mesh.geometry.attributes.position, R = 1.3 + Math.min(1.1, p * .035), D = Math.min(.5, p * .017), dx = -hp.x, dz = -hp.z, l = hyp(dx, dz) || 1, tri = new Set(); for (let i = 0; i < P.count; i++) { const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i), d = Math.hypot(X - hp.x, (Y - hp.y) * .8, Z - hp.z); if (d > R) continue; tri.add(i / 3 | 0); const k = (1 - d / R) ** 1.3 * D * (.75 + .5 * Math.abs(Math.sin(X * 9.1 + Y * 13.7 + Z * 7.3))), i3 = i * 3; const mx = Math.hypot(X - v.g0[i3], Z - v.g0[i3 + 2]); if (mx > .75) continue; P.setXYZ(i, X + dx / l * k, Y - k * .25, Z + dz / l * k); } P.needsUpdate = true; for (const t of tri) { const i = t * 3; va.fromBufferAttribute(P, i); vb.fromBufferAttribute(P, i + 1).sub(va); vc.fromBufferAttribute(P, i + 2).sub(va); vb.cross(vc); if (vb.lengthSq() < 1e-9) continue; vb.normalize(); const Nn = mesh.geometry.attributes.normal; for (let k = 0; k < 3; k++) { va.fromBufferAttribute(Nn, i + k); const f = va.dot(vb) < 0 ? -1 : 1; va.addScaledVector(vb, .9 * f).normalize(); Nn.setXYZ(i + k, va.x, va.y, va.z); } Nn.needsUpdate = true; }
}

// ---------- Loose street props: stand still until something hits them ----------
export const loose = []; const lq = new THREE.Quaternion(), lv = new THREE.Vector3(), lm = new THREE.Matrix4(), one = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), tq = new THREE.Quaternion();
// p: { m: [[instancedMesh, index]...], x, y, z, q, s, half (height/2), rad, mass, need (speed to break) }
export function hitProps(o, r, len, sp, mass) {
  if (sp < 3) return; for (const p of loose) { if (p.br) continue; const dx = p.x - o.x, dz = p.z - o.z; if (Math.abs(dx) > 9 || Math.abs(dz) > 9 || p.on && p.t > .1 && hyp(p.vx, p.vz) > sp * .8) continue; const fx = Math.sin(o.h), fz = Math.cos(o.h), f = dx * fx + dz * fz, s = dx * fz - dz * fx; if (Math.abs(f) > len / 2 + p.rad || Math.abs(s) > r + p.rad || sp < p.need) continue;
    const k = p.mass < .3 ? 1.15 : .75; p.on = true; p.t = 0; p.vx = o.vx * k + s * 1.5 * fz + rand(-2, 2); p.vz = o.vz * k - s * 1.5 * fx + rand(-2, 2); p.vy = rand(2, 5) + sp * .1; const w = sp / (p.half + .8) * .55; p.wx = o.vz / sp * w; p.wy = rand(-2, 2); p.wz = -o.vx / sp * w; p.hit?.(sp); if (p.smash && sp > p.smash[0]) breakProp(p, o.vx * .5, o.vz * .5); const c = 1 - clamp(p.mass / mass * .22, 0, .45); o.vx *= c; o.vz *= c; o.w += clamp(-s * p.mass * .2, -1, 1); }
}
export function breakProp(p, vx = 0, vz = 0) { if (p.br) return; p.br = true; writeProp(p); p.smash[1](p, vx, vz); }
// On foot: light things get kicked over, heavy things stop you
export function walkProps(c) { if (c.y > 60) return; const sp = hyp(c.vx, c.vz); for (const p of loose) { const dx = p.x - c.x, dz = p.z - c.z; if (dx > 2 || dx < -2 || dz > 2 || dz < -2 || p.br || Math.abs(p.y - p.half - c.y) > 1.4) continue; const d = hyp(dx, dz) || .01, R = p.rad * .9 + .45; if (d > R) continue; if (p.mass <= .16 && sp > 5) { if (p.on && p.t < .3) continue; p.on = true; p.t = 0; p.vx = c.vx * .75 + dx / d * 2; p.vz = c.vz * .75 + dz / d * 2; p.vy = 1.6 + sp * .12; p.wx = c.vz * .55; p.wy = rand(-3, 3); p.wz = -c.vx * .55; AU.punch(); c.vx *= .8; c.vz *= .8; } else { const k = R - d; c.x -= dx / d * k; c.z -= dz / d * k; if (p.mass <= .16 && sp > 1) { p.x += dx / d * k * .7; p.z += dz / d * k * .7; writeProp(p); } } } }
export function blastProps(x, z, r, pow) { for (const p of loose) { const dx = p.x - x, dz = p.z - z; if (p.br || Math.abs(dx) > r || Math.abs(dz) > r) continue; const d = hyp(dx, dz) || .1; if (d > r) continue; const k = pow * (1 - d / r) / (.6 + p.mass * 2); if (k < p.need * .5) continue; if (p.smash && k > p.smash[0] * .7) { breakProp(p, dx / d * k, dz / d * k); continue; } p.on = true; p.t = 0; p.vx = dx / d * k; p.vz = dz / d * k; p.vy = k * .8 + 2; p.wx = dz / d * k * .5; p.wy = rand(-4, 4); p.wz = -dx / d * k * .5; p.hit?.(k); } }
let rp = 0;
export function stepProps(dt) {
  if (loose.length) { const p = loose[rp = (rp + 1) % loose.length], P = G.player; if (p.far && !p.on && hyp(p.x - P.x, p.z - P.z) > 190 && hyp(p.home[0] - P.x, p.home[2] - P.z) > 190) { [p.x, p.y, p.z] = p.home; p.q.copy(p.home[3]); p.br = false; if (p.pool) { p.m.push(p.pool); p.pool = null; p.out = false; } writeProp(p); p.far = false; } }
  for (const p of loose) { if (!p.on) continue; if (p.br) { p.on = false; continue; } p.t += dt; p.vy -= GR * dt; if (p.y < 0 && isWater(p.x, p.z, 0)) { const w = waveY(p.x, p.z) + (p.mass > .4 ? -9 : p.half * .2); if (!p.wt && p.y < w) { p.wt = 1; AU.splash(); ripple(p.x, p.z, 1); burst(p.x, SEA + .1, p.z, { n: 14, k: 'water', c: ['#fff', '#d5f1f6'], v: 3, up: 7, size: .7 }); } if (p.y < w) { p.vy += (GR + Math.min(1.5, w - p.y) * 40) * dt; const e = Math.exp(-2.4 * dt); p.vy *= e; p.vx *= e; p.vz *= e; p.wx *= e; p.wy *= e; p.wz *= e; } if (p.t < 60) p.t = Math.min(p.t, .9 + p.t * .001); } else p.wt = 0; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const wl = Math.hypot(p.wx, p.wy, p.wz); if (wl > .001) { lq.setFromAxisAngle(lv.set(p.wx / wl, p.wy / wl, p.wz / wl), wl * dt); p.q.premultiply(lq); }
    lv.copy(UP).applyQuaternion(p.q); const ext = Math.abs(lv.y) * p.half + Math.sqrt(1 - Math.min(1, lv.y * lv.y)) * p.rad, g = groundY(p.x, p.z, p.y); if (p.y - ext < g) { p.y = g + ext; if (p.vy < -5 && p.t > .15) { AU.step(true); if (hyp(p.x - G.player.x, p.z - G.player.z) < 50) burst(p.x, g + .15, p.z, { n: 3, k: 'dust', c: '#b3a384', v: 1.8, up: .7, g: 0, size: .6, grow: 1.6, life: .6, a: .35 }); } if (p.vy < 0) p.vy *= -.34; const f = Math.exp(-3.2 * dt); p.vx *= f; p.vz *= f; const w = Math.exp(-4 * dt); p.wx *= w; p.wy *= w; p.wz *= w; if (p.half > p.rad * 1.3) { one.set(lv.x, 0, lv.z); if (one.lengthSq() < .001) one.set(1, 0, 0); tq.setFromUnitVectors(lv, one.normalize()); lq.identity().slerp(tq, Math.min(1, dt * 7)); p.q.premultiply(lq); } }
    const c = collide(p.x, p.z, p.rad, p.y); if (c) { p.x = c.x; p.z = c.z; const vn = p.vx * c.nx + p.vz * c.nz; if (vn < 0) { p.vx -= 1.4 * vn * c.nx; p.vz -= 1.4 * vn * c.nz; } }
    if (hyp(p.vx, p.vz) > 2.5) for (const q of loose) { if (q === p || q.br || q.on || Math.abs(q.x - p.x) > 2 || Math.abs(q.z - p.z) > 2 || q.mass > p.mass * 3 || q.need > 5 || hyp(q.x - p.x, q.z - p.z) > p.rad + q.rad) continue; q.on = true; q.t = 0; q.vx = p.vx * .6; q.vz = p.vz * .6; q.vy = 1.5; q.wx = p.vz * .5; q.wy = rand(-2, 2); q.wz = -p.vx * .5; p.vx *= .55; p.vz *= .55; }
    if (p.t > 1 && hyp(p.vx, p.vz) < .3 && Math.abs(p.vy) < 1.2) p.on = false; writeProp(p); }
}
export function writeProp(p) { lv.set(0, -p.half, 0).applyQuaternion(p.q); lm.compose(lv.add(one.set(p.x, p.y, p.z)), p.q, p.br ? one.set(0, 0, 0) : one.set(p.s, p.s, p.s)); for (const [m, i] of p.m) { m.setMatrixAt(i, lm); m.instanceMatrix.needsUpdate = true; } if (p.far !== true) { p.far = true; for (const [m] of p.m) m.frustumCulled = false; } }

// ---------- Verlet ragdoll: 13 points, sticks for bones ----------
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), mb = new THREE.Matrix4();
const N = { h0: 0, h1: 1, s0: 2, s1: 3, hd: 4, e0: 5, e1: 6, a0: 7, a1: 8, k0: 9, k1: 10, f0: 11, f1: 12 }, RAD = [.2, .2, .2, .2, .3, .12, .12, .12, .12, .15, .15, .14, .14];
const ST = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2], [4, 2], [4, 3], [4, 0], [4, 1], [2, 5], [3, 6], [5, 7], [6, 8], [0, 9], [1, 10], [9, 11], [10, 12]], MIN = [[11, 0, .75], [12, 1, .75], [9, 10, .3], [11, 12, .28], [7, 2, .4], [8, 3, .4], [5, 1, .55], [6, 0, .55], [9, 2, .95], [10, 3, .95], [4, 9, 1.2], [4, 10, 1.2]];
export class Ragdoll {
  constructor(M, s, vx, vy, vz, trip) {
    this.M = M; this.s = s; M.root.updateMatrixWorld(true); const w = (o, x, y, z) => o.localToWorld(new THREE.Vector3(x, y, z)); const [t0, t1] = M.th, P = [w(t0, 0, 0, 0), w(t1, 0, 0, 0), w(M.ua[0], 0, 0, 0), w(M.ua[1], 0, 0, 0), w(M.head, 0, .12, 0), w(M.fa[0], 0, 0, 0), w(M.fa[1], 0, 0, 0), w(M.fa[0], 0, -.47, 0), w(M.fa[1], 0, -.47, 0), w(M.sh[0], 0, 0, 0), w(M.sh[1], 0, 0, 0), w(M.sh[0], 0, -.62, 0), w(M.sh[1], 0, -.62, 0)];
    this.p = P; const yb = P[0].y - 1.4 * s; this.o = P.map(p => { const k = clamp((p.y - yb) / (2.6 * s), 0, 1); return p.clone().sub(va.set(vx * (trip ? 1.25 - k * .7 : .45 + k * .75) + rand(-.8, .8), vy * (trip ? 1.15 - k * .25 : .8 + k * .3), vz * (trip ? 1.25 - k * .7 : .45 + k * .75) + rand(-.8, .8)).multiplyScalar(1 / 60)); }); this.len = ST.map(([a, b]) => P[a].distanceTo(P[b])); this.acc = 0; this.t = 0;
  }
  step(dt) { this.t += dt; const c = this.p[0]; this.cars = G.vehicles.filter(v => !v.gone && Math.abs(v.x - c.x) < 9 && Math.abs(v.z - c.z) < 9 && Math.abs(v.y - c.y) < 7 && v.type !== 'train'); this.wet = isWater(c.x, c.z, 0); if (this.wet && !this.wt && c.y < SEA + .5) { this.wt = 1; AU.splash(); ripple(c.x, c.z, 1.6); burst(c.x, SEA + .2, c.z, { n: 24, k: 'water', c: ['#fff', '#d5f1f6'], v: 5, up: 9, size: .9 }); } this.acc = Math.min(this.acc + dt, .05); while (this.acc >= 1 / 60) { this.acc -= 1 / 60; this.sub(1 / 60); } this.apply(); }
  sub(h) {
    const { p, o, s } = this; for (let i = 0; i < 13; i++) { va.copy(p[i]); vb.copy(p[i]).sub(o[i]).multiplyScalar(.992); if (vb.lengthSq() > 1.2) vb.setLength(1.09); p[i].add(vb); p[i].y -= GR * h * h; o[i].copy(va); }
    for (let k = 0; k < 7; k++) { ST.forEach(([a, b], i) => { va.copy(p[b]).sub(p[a]); const d = va.length() || .01; va.multiplyScalar((d - this.len[i]) / d * .5); p[a].add(va); p[b].sub(va); }); for (const [a, b, m] of MIN) { va.copy(p[b]).sub(p[a]); const d = va.length() || .01, r = m * s; if (d < r) { va.multiplyScalar((d - r) / d * .5); p[a].add(va); p[b].sub(va); } }
      for (let i = 0; i < 13; i++) { const r = RAD[i] * s, g = groundY(p[i].x, p[i].z, p[i].y + 1) + r + .1; if (p[i].y < g) { const vy = p[i].y - o[i].y; p[i].y = g; if (!k) { o[i].x = lerp(o[i].x, p[i].x, .3); o[i].z = lerp(o[i].z, p[i].z, .3); o[i].y = g + Math.min(0, vy) * .2; } } } }
    if (this.wet) { const wy = waveY(p[0].x, p[0].z); for (let i = 0; i < 13; i++) if (p[i].y < wy) { p[i].y += (GR + Math.min(1.2, wy - p[i].y) * 26) * h * h; o[i].lerp(p[i], .06); } }
    // Bodies roll over bonnets, slide off roofs and bounce off bumpers
    for (const v of this.cars) { if (!v.ht) { const g = v.bodyM?.geometry; if (g && !g.boundingBox) g.computeBoundingBox(); v.ht = Math.min(5.5, g?.boundingBox.max.y || 2.6); } const S = Math.sin(v.h), C = Math.cos(v.h), hw = isMoto(v.type) ? .35 : v.spec.r * .72, hl = v.spec.len / 2, low = /^(car|alto|sports|porsche|classic|gt|formula|beetle|muscle)$/.test(v.type);
      for (let i = 0; i < 13; i++) { const r = RAD[i] * s, dx = p[i].x - v.x, dz = p[i].z - v.z, a = dx * C - dz * S, b = dx * S + dz * C, X = hw + r - Math.abs(a), Z = hl + r - Math.abs(b); if (X <= 0 || Z <= 0) continue; const top = v.y + v.ht * (low && b > hl * .3 ? .56 : 1) + r, Y = top - p[i].y; if (Y <= 0 || p[i].y < v.y + .15) continue; if (Y < X && Y < Z + .25) p[i].y = top; else if (X < Z) { const q = X * (a < 0 ? -1 : 1); p[i].x += q * C; p[i].z -= q * S; } else { const q = Z * (b < 0 ? -1 : 1); p[i].x += q * S; p[i].z += q * C; } o[i].x = lerp(o[i].x, p[i].x - v.vx * h, .3); o[i].z = lerp(o[i].z, p[i].z - v.vz * h, .3); } }
    for (const i of [0, 2, 4, 11, 12]) { const c = collide(p[i].x, p[i].z, RAD[i] * s, p[i].y); if (c) { p[i].x = c.x; p[i].z = c.z; } }
  }
  apply() {
    const { p, M, s } = this, H = va.copy(p[0]).add(p[1]).multiplyScalar(.5).clone(), y = p[2].clone().add(p[3]).multiplyScalar(.5).sub(H).normalize(), x = p[3].clone().sub(p[2]); x.addScaledVector(y, -x.dot(y)).normalize(); const z = x.clone().cross(y), Q = new THREE.Quaternion().setFromRotationMatrix(mb.makeBasis(x, y, z)), Qi = Q.clone().invert();
    M.root.position.set(0, 0, 0); M.root.rotation.set(0, 0, 0); M.tilt.position.set(0, 0, 0); M.tilt.rotation.set(0, 0, 0); M.body.position.copy(H).multiplyScalar(1 / s); M.body.quaternion.copy(Q); const down = y.clone().negate();
    const limb = (a, b, par) => { vb.copy(p[b]).sub(p[a]).normalize(); vc.set(0, -1, 0).applyQuaternion(par); return qa.setFromUnitVectors(vc, vb).multiply(par).clone(); };
    for (const i of [0, 1]) { const t = limb(i, 9 + i, Q), sh = limb(9 + i, 11 + i, t); M.th[i].position.copy(p[i]).multiplyScalar(1 / s); M.th[i].quaternion.copy(t); M.sh[i].quaternion.copy(qb.copy(t).invert().multiply(sh)); const u = limb(2 + i, 5 + i, Q), f = limb(5 + i, 7 + i, u); M.ua[i].quaternion.copy(qb.copy(Qi).multiply(u)); M.fa[i].quaternion.copy(qb.copy(u).invert().multiply(f)); }
    vb.copy(p[4]).sub(va.copy(p[2]).add(p[3]).multiplyScalar(.5)).normalize(); vc.copy(y); qa.setFromUnitVectors(vc, vb).multiply(Q); M.head.quaternion.copy(qb.copy(Qi).multiply(qa)); this.c = H; this.dn = down; if (M.skin) M.skin.update(M, { dt: .016, ko: true, t: 0 }, true);
  }
  end() { const M = this.M; M.rest(); }
}
