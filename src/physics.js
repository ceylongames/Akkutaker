// ============ PHYSICS: tyres, suspension, impulses, loose props, ragdolls ============
import { toOld } from './lanka.js';
import { THREE, G, clamp, lerp, hyp, rand } from './config.js';
import { AU } from './audio.js';
import { burst } from './fx.js';
import { collide, groundY, roadGap, roadLift, isWater } from './world.js';
import { SEA, waveY, ripple } from './water.js';
import { DYN2, isMoto } from './garage.js';
import { tip } from './tumble.js';

const GR = 24, KS = 100, S0 = GR / KS; // gravity, spring rate per unit mass, resting spring travel
// mu = tyre grip as acceleration · loose = how much rear grip hard throttle can eat · hc = centre-of-mass height
export const DYN = {
  bike: { mu: 40, loose: .9, hc: .5, zeta: .5 }, tuk: { mu: 29, loose: .9, hc: 1.35, zeta: .28 }, wtuk: { mu: 34, loose: .9, hc: .8, zeta: .4 }, lorry: { mu: 26, loose: .95, hc: 1.8, zeta: .3 }, van: { mu: 30, loose: .92, hc: 1.4, zeta: .34 },
  sports: { mu: 47, loose: .62, hc: .5, zeta: .6 }, porsche: { mu: 49, loose: .68, hc: .5, zeta: .6 }, jeep: { mu: 38, loose: .85, hc: 1.25, zeta: .34 }, suv: { mu: 36, loose: .88, hc: 1.25, zeta: .34 }, alto: { mu: 41, loose: .85, hc: .75, zeta: .42 },
  car: { mu: 37, loose: .88, hc: .85, zeta: .36 }, bus: { mu: 25, loose: .96, hc: 1.95, zeta: .26 }, cart: { mu: 34, loose: .8, hc: .7, zeta: .4 }, train: { mu: 200, loose: 1, hc: 0, zeta: 1 }, barricade: { mu: 14, loose: 1, hc: .8, zeta: .5 }, ...DYN2,
};
const curve = a => Math.sin(1.45 * Math.atan(11 * a)); // tyre force vs slip angle: rises, peaks near 0.17 rad, then falls away
export function initBody(v) { const S = v.spec; v.w = 0; v.sa = 0; v.nd = v.rl = v.ndv = v.rlv = 0; v.D = DYN[v.type] || DYN.car; v.wb = S.len * .62; v.tw = S.r * .82; v.I = (S.len ** 2 + (2 * S.r) ** 2) / 12 * 1.15; v.gc = [0, 0, 0, 0]; v.comp = [S0, S0, S0, S0]; v.slip = 0; v.surf = 0; }

// Impulse at a world contact point. r is the arm from the centre of mass; positive w turns toward +h.
export function impulse(v, jx, jz, rx, rz) { const m = v.spec.mass; v.vx += jx / m; v.vz += jz / m; v.w = clamp(v.w + (rz * jx - rx * jz) / (m * v.I), -7, 7); }
const effMass = (v, nx, nz, rx, rz) => 1 / v.spec.mass + (rz * nx - rx * nz) ** 2 / (v.spec.mass * v.I);
const pv = (v, rx, rz) => [v.vx + v.w * rz, v.vz - v.w * rx];

// Gearbox: ratios as the share of top speed each gear runs out at. Bikes and race cars have six, trucks four.
const GEARS = { 4: [.2, .42, .7, 1.1], 5: [.17, .33, .52, .76, 1.12], 6: [.15, .28, .43, .6, .8, 1.12] };
const gearsOf = v => v.gs || (v.gs = GEARS[/bus|lorry|tipper|tractor|tuk|scooter/.test(v.type) ? 4 : /racebike|formula|gt|sports|porsche/.test(v.type) ? 6 : 5]);
// Torque at the wheels for this throttle: strong in low gears, a dip while the clutch is down, engine braking off the gas
export function engine(v, dt, a, max) {
  const g = gearsOf(v), sp = Math.abs(v.vf) / max; v.gear ??= 0; v.clu = Math.max(0, (v.clu || 0) - dt); let r = sp / g[v.gear];
  if (!v.clu && !v.air) { if (r > .97 && v.gear < g.length - 1 && a > 0) { v.gear++; v.clu = g.length > 5 ? .1 : .2; } else if (v.gear && sp < g[v.gear - 1] * (a > 0 ? .62 : .5)) { v.gear--; v.clu = .1; } r = sp / g[v.gear]; }
  const spin = v.air ? (a ? 1 : .3) : Math.max(a ? .3 : .14, r) + (v.slip > 5 && a ? .2 : 0); v.rpm = lerp(v.rpm || .14, clamp(spin, .12, 1.08), Math.min(1, dt * (v.clu ? 9 : 14)));
  const tq = 1 - .55 * (clamp(r, 0, 1.1) - .62) ** 2, low = 1.16 - .2 * v.gear / (g.length - 1); return v.clu && a > 0 ? a * .3 : a * tq * low;
}
const Fw = [S0, S0, S0, S0]; // spring force on each wheel this substep, per unit mass
export function stepVehicle(v, dt, drive) {
  const S = v.spec, D = v.D, mine = G.player.veh === v, L = v.wb, a = L / 2, mo = isMoto(v.type), T = v.tw;
  if (mine) { v.sT = (v.sT || 0) - dt; if (v.sT < 0) { v.sT = .12; v.surf = v.y > 3 && groundY(v.x, v.z, v.y) > groundY(v.x, v.z, -99) + 1 ? 0 : clamp((roadGap(v.x, v.z) - 6.5) / 3) * (([x, z]) => Math.abs(x) < 150 && Math.abs(z) < 125 ? .35 : z < -170 && x < -320 && z > -300 ? 0 : 1)(toOld(v.x, v.z)); } }
  const wing = D.wing || 0, mu = D.mu * (S.wet || 1) * (1 - .2 * (G.rain || 0)) * (1 - .24 * v.surf * (1 - (D.off || 0))) * (v.stun > 0 ? .5 : 1) * (1 + wing * clamp(v.vf / S.max) ** 2); if (v.stun > 0) v.stun -= dt;
  const ld = v.ld || (v.ld = [.25, .25, .25, .25]), n = Math.max(1, Math.ceil(dt * (mine || v.near !== false ? 90 : 60))), h = dt / n; let axs = 0, als = 0, slip = 0, sf = 0;
  for (let q = 0; q < n; q++) {
    const fx = Math.sin(v.h), fz = Math.cos(v.h), sx = fz, sz = -fx, vf = v.vx * fx + v.vz * fz, vl = v.vx * sx + v.vz * sz, av = Math.abs(vf);
    // Steering: lock shrinks with speed so the front tyres stay near their peak; slides get automatic counter-steer.
    const beta = av > 4 ? Math.atan2(vl, av) : 0, cap = Math.min(.62, Math.atan(L * mu / (vf * vf + 8)) + .1); let tgt = v.steer * cap; if (Math.abs(beta) > .1 && vf > 4) tgt += clamp(beta * .7, -.5, .5) * (mine ? 1 : .8);
    v.sa += clamp(tgt - v.sa, -5.5 * h, 5.5 * h) + (tgt - v.sa) * Math.min(1, 6 * h);
    // A handbrake flick starts a drift; holding throttle and steering keeps it going until you straighten up.
    if (mine) v.dft = v.hand && av > 8 ? 1 : v.throttle > 0 && Math.abs(v.steer) > .3 && Math.abs(beta) > .1 && av > 7 ? (v.dft || 0) : Math.max(0, (v.dft || 0) - 3.5 * h); const df = mine ? v.dft || 0 : 0;
    let ax = 0, al = 0;
    if (!v.air) {
      // Every tyre works with the weight that is on it right now: braking loads the nose, corners load the outside,
      // and a doubled load gives less than double the grip, so heavy transfer costs cornering force.
      for (let i = 0; i < 4; i++) ld[i] += (clamp(v.comp[i] / S0, 0, 2.4) * .25 - ld[i]) * Math.min(1, 16 * h);
      const g = x => x * (1.07 - .28 * x), Nf = Math.max(g(ld[0]) + g(ld[1]), mo ? .1 : 0), Nr = g(ld[2]) + g(ld[3]), dir = vf < 0 ? -1 : 1, d = v.sa, vfr = Math.max(av, 1.5), sl = Math.atan2(vl + v.w * a, vfr) - d * dir, ar = Math.atan2(vl - v.w * a, vfr), Yf = -mu * Nf * curve(sl); let Yr = -mu * 1.17 * Nr * curve(ar); sf = Math.abs(sl);
      let X = drive.a * (v.hand ? .45 : 1), lim = mu * Nr * .96; v.spinW = X > lim * 1.02 && av < 14 ? 1 : 0; if (X > lim) X = lim; if (X > 0) Yr *= Math.max(mine ? D.loose : .94, Math.sqrt(Math.max(0, 1 - (X / (mu * Nr + .01)) ** 2)));
      Yr *= 1 - .5 * df; if (df) X += Math.max(0, drive.a) * .35 * df;
      if (v.hand) { const rl = vl - v.w * a, m = hyp(vf, rl) || 1, k = mu * Nr * .62 * Math.min(1, m / 2); X += -k * vf / m * (v.throttle > 0 ? .35 : 1); Yr = -k * rl / m; }
      if (drive.b) X -= dir * Math.min(drive.b, mu * (Nf + Nr), av / h);
      X -= vf * (drive.a ? .03 + v.surf * .16 : .16 + v.surf * .25) + dir * vf * vf * .0016;
      ax = X - Yf * Math.sin(d); al = Yf * Math.cos(d) + Yr; let tq = a * (Yf * Math.cos(d) - Yr) / v.I;
      if (!v.hand && Math.abs(beta) > .16 + .42 * df && vf > 6) tq += (beta - Math.sign(beta) * (.16 + .42 * df)) * (mine ? 16 + 10 * df : 26); // stability help once a slide gets big
      const k = clamp((hyp(vf, vl) - 1) / 4); v.vx += (fx * ax + sx * al * k) * h; v.vz += (fz * ax + sz * al * k) * h; v.w = lerp(vf * Math.tan(d) / L, v.w + tq * h, k); v.w *= Math.exp(-.7 * h);
      if (k < 1) { const e = 1 - Math.exp(-(1 - k) * 12 * h), l2 = v.vx * sx + v.vz * sz; v.vx -= sx * l2 * e; v.vz -= sz * l2 * e; }
      if (!drive.a && hyp(vf, vl) < .9 && (v.hand || drive.b)) { v.vx *= .8; v.vz *= .8; }
      al *= k; axs += ax / n; als += al / n; slip = Math.max(slip, Math.abs(vl - v.w * a) * k);
    } else if (mine) { const e = 1 - Math.exp(-1.6 * h); v.ndv += clamp(v.throttle * .9 - v.nd * 2.4 - v.ndv * 1.2, -4, 4) * h * 1.3; v.rlv += clamp(-v.rl * 3 - v.rlv, -4, 4) * h * 1.3; v.w += (v.steer * 1.1 - v.w) * e; } // a little body English in the air
    v.h += v.w * h; v.x += v.vx * h; v.z += v.vz * h; body(v, h, ax, al, mine, mo);
  }
  v.ax = lerp(v.ax || 0, axs, .5); v.al = lerp(v.al || 0, als, .5); v.slip = slip; v.push = sf; const fx = Math.sin(v.h), fz = Math.cos(v.h); v.vf = v.vx * fx + v.vz * fz;
  // ground under each corner, sampled once per frame
  const l = v.wb / 2; for (let i = 0; i < 4; i++) { const z = i < 2 ? l : -l, x = i & 1 ? T : -T; const X = v.x + fx * z + fz * x, Z = v.z + fz * z - fx * x; v.gc[i] = groundY(X, Z, v.y) + roadLift(X, Z); }
  // gravity pulls it down a slope, along and across
  const s1 = (v.gc[0] + v.gc[1] - v.gc[2] - v.gc[3]) / (4 * l); if (!v.air && v.wh && Math.abs(s1) < 1) { v.vx -= fx * s1 * GR * .3 * dt; v.vz -= fz * s1 * GR * .3 * dt; }
  // Past the balance point, or landing on its nose: the wheels have lost it
  if (!mo && Math.abs(v.rl) > .72 || Math.abs(v.nd) > (mo ? 1.15 : .92)) tip(v);
}
// Sprung mass on four springs with anti-roll bars: heave, pitch (nd = nose down) and roll (rl)
function body(v, h, ax, al, mine, mo) {
  const l = v.wb / 2, t = v.tw, D = v.D, hc = D.hc * (mo ? 1.5 : 1), c = 2 * D.zeta * Math.sqrt(KS); let F = 0, P = 0, R = 0, n = 0;
  for (let i = 0; i < 4; i++) { const z = i < 2 ? l : -l, x = i & 1 ? t : -t, y = v.y - z * v.nd + x * v.rl, yv = v.vy - z * v.ndv + x * v.rlv, comp = S0 - (y - v.gc[i]); v.comp[i] = comp; if (comp <= 0) { Fw[i] = 0; continue; } n++; let f = KS * comp - c * yv; if (comp > .5) f += (comp - .5) * 700 - yv * 9; Fw[i] = Math.max(0, f) / 4; }
  for (const i of [0, 2]) if (Fw[i] && Fw[i + 1]) { const q = clamp((v.comp[i] - v.comp[i + 1]) * KS * .05, -Fw[i + 1], Fw[i]); Fw[i] += Math.min(q, Fw[i + 1]); Fw[i + 1] -= Math.min(q, Fw[i + 1]); }
  for (let i = 0; i < 4; i++) { F += Fw[i]; P -= Fw[i] * (i < 2 ? l : -l); R += Fw[i] * (i & 1 ? t : -t); }
  // Drivers ease off before they tip over on a plain corner; only knocks, kerbs, ramps and handbrake turns get past that.
  const hold = mo ? 0 : !mine ? .6 : Math.abs(v.rl) > .2 && !v.hand ? .55 : 1;
  v.vy += (F - GR) * h; const px = l * l * 1.25, rx = t * t * 1.6; v.ndv += (P - (n ? ax * hc * .95 : 0)) / px * h; v.rlv += (R + (n ? al * hc * 1.35 * hold : 0)) / rx * h; if (n) { const e = Math.exp(-(n < 3 ? .8 : 2.2) * h); v.ndv *= e; v.rlv *= e; if (mo) v.rlv *= Math.exp(-9 * h); }
  v.y += v.vy * h; v.nd += v.ndv * h; v.rl = mo ? clamp(v.rl + v.rlv * h, -.3, .3) : v.rl + v.rlv * h; const lo = Math.min(...v.gc) - .1, av = (v.gc[0] + v.gc[1] + v.gc[2] + v.gc[3]) / 4; if (v.y < Math.max(lo, av - .5)) { v.y = Math.max(lo, av - .5); if (v.vy < 0) v.vy = 0; } v.wh = n;
}
// Walls: three circles down the body, each contact is an off-centre impulse with friction, so glancing hits spin the car.
export function wallHits(v, onHit) {
  const S = v.spec, e = S.len / 2 - S.r * .8, R = S.r * .9, fx = Math.sin(v.h), fz = Math.cos(v.h);
  for (const o of [e, -e, 0]) { const cx = v.x + fx * o, cz = v.z + fz * o, c = collide(cx, cz, R, v.y); if (!c) continue; v.x += c.x - cx; v.z += c.z - cz; const nx = c.nx, nz = c.nz, rx = fx * o - nx * R * .8, rz = fz * o - nz * R * .8, [px, pz] = pv(v, rx, rz), vn = px * nx + pz * nz; if (vn >= 0) continue;
    const j = -(1 + (vn < -8 ? .22 : .02)) * vn / effMass(v, nx, nz, rx, rz); impulse(v, j * nx, j * nz, rx, rz); const tx = -nz, tz = nx, vt = px * tx + pz * tz, jt = clamp(-vt / effMass(v, tx, tz, rx, rz), -j * .28, j * .28); impulse(v, jt * tx, jt * tz, rx, rz);
    if (vn < -7) { v.ndv += clamp(-vn * .05, 0, 1.6) * Math.sign(o || 1) * Math.abs(nx * fx + nz * fz); v.vy += Math.min(3, -vn * .07); v.stun = Math.min(.55, -vn * .02); const sd = nx * fz - nz * fx; if (-vn * Math.abs(sd) > 9) v.rlv += sd * Math.min(5, -vn * .11) * v.D.hc; if (-vn > 21 && Math.random() < (-vn - 16) * .03) tip(v, rand(-1, 1), 0, sd * 3 + rand(-1.5, 1.5)); onHit(-vn, v.x + rx, v.z + rz); } }
}
// Vehicle against vehicle. Returns the closing speed at the contact, or 0.
export function pairHit(a, b, nx, nz, x, z) {
  const ax = x - a.x, az = z - a.z, bx = x - b.x, bz = z - b.z, A = pv(a, ax, az), B = pv(b, bx, bz), rx = B[0] - A[0], rz = B[1] - A[1], vn = rx * nx + rz * nz; if (vn >= 0) return 0;
  const j = -(1 + (vn < -8 ? .25 : .05)) * vn / (effMass(a, nx, nz, ax, az) + effMass(b, nx, nz, bx, bz)); impulse(a, -j * nx, -j * nz, ax, az); impulse(b, j * nx, j * nz, bx, bz);
  const tx = -nz, tz = nx, vt = rx * tx + rz * tz, jt = clamp(-vt / (effMass(a, tx, tz, ax, az) + effMass(b, tx, tz, bx, bz)), -j * .3, j * .3); impulse(a, -jt * tx, -jt * tz, ax, az); impulse(b, jt * tx, jt * tz, bx, bz);
  // The blow lands below or above the middle of the car, so the struck one rocks away from it; a big enough one goes over
  if (vn < -6) for (const [v, s] of [[a, -1], [b, 1]]) { const dv = j / v.spec.mass, sd = (nx * Math.cos(v.h) - nz * Math.sin(v.h)) * s; v.stun = Math.min(.8, -vn * .028); if (v.tb) continue; v.vy += Math.min(3.2, dv * .14); v.rlv -= sd * Math.min(4.2, dv * .15) * Math.min(1.5, v.D.hc + .4); v.ndv += rand(-.4, .4); const over = dv * Math.abs(sd) * (.6 + v.D.hc * .4) / (isMoto(v.type) ? .5 : 1); if (over > 15 && Math.random() < (over - 11) * .07) { v.vy += Math.min(5, dv * .2); tip(v, rand(-.8, .8), 0, -sd * Math.min(6, dv * .22)); } } return -vn;
}
// Crumple the body mesh around a hit (each damaged car gets its own copy of the geometry).
const m4 = new THREE.Matrix4(), hp = new THREE.Vector3();
export function dent(v, mesh, x, z, p, y) {
  if (!mesh || v.type === 'train') return; if (v.glassM && mesh === v.bodyM) dent(v, v.glassM, x, z, p, y ??= v.y + rand(.8, 1.5)); const U = mesh.userData; if (!U.g0) { const o = mesh.geometry, g = o.clone(); for (const n in o.attributes) if (n !== 'position' && n !== 'normal') g.setAttribute(n, o.attributes[n]); mesh.geometry = g; v.dented = 1; U.g0 = g.attributes.position.array.slice(); } mesh.updateWorldMatrix(true, false); hp.set(x, y ?? v.y + rand(.8, 1.5), z).applyMatrix4(m4.copy(mesh.matrixWorld).invert());
  const P = mesh.geometry.attributes.position, R = 1.3 + Math.min(1.1, p * .035), D = Math.min(.5, p * .017), dx = -hp.x, dz = -hp.z, l = hyp(dx, dz) || 1, tri = new Set(); for (let i = 0; i < P.count; i++) { const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i), d = Math.hypot(X - hp.x, (Y - hp.y) * .8, Z - hp.z); if (d > R) continue; tri.add(i / 3 | 0); const k = (1 - d / R) ** 1.3 * D * (.75 + .5 * Math.abs(Math.sin(X * 9.1 + Y * 13.7 + Z * 7.3))), i3 = i * 3; const mx = Math.hypot(X - U.g0[i3], Z - U.g0[i3 + 2]); if (mx > .75) continue; P.setXYZ(i, X + dx / l * k, Y - k * .25, Z + dz / l * k); } P.needsUpdate = true; for (const t of tri) { const i = t * 3; va.fromBufferAttribute(P, i); vb.fromBufferAttribute(P, i + 1).sub(va); vc.fromBufferAttribute(P, i + 2).sub(va); vb.cross(vc); if (vb.lengthSq() < 1e-9) continue; vb.normalize(); const Nn = mesh.geometry.attributes.normal; for (let k = 0; k < 3; k++) { va.fromBufferAttribute(Nn, i + k); const f = va.dot(vb) < 0 ? -1 : 1; va.addScaledVector(vb, .9 * f).normalize(); Nn.setXYZ(i + k, va.x, va.y, va.z); } Nn.needsUpdate = true; }
}

// ---------- Loose street props: stand still until something hits them ----------
export const loose = []; const lq = new THREE.Quaternion(), lv = new THREE.Vector3(), lm = new THREE.Matrix4(), one = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), tq = new THREE.Quaternion();
// p: { m: [[instancedMesh, index]...], x, y, z, q, s, half (height/2), rad, mass, need (speed to break) }
export function hitProps(o, r, len, sp, mass) {
  if (sp < 3) return; const ux = o.vx / sp, uz = o.vz / sp; for (const p of loose) { if (p.br) continue; const dx = p.x - o.x, dz = p.z - o.z; if (Math.abs(dx) > 9 || Math.abs(dz) > 9 ) continue; const ps = p.on ? p.vx * ux + p.vz * uz : 0; if (ps > sp * .7) continue; // already moving with it: no second blow
     const fx = Math.sin(o.h), fz = Math.cos(o.h), f = dx * fx + dz * fz, s = dx * fz - dz * fx; if (Math.abs(f) > len / 2 + p.rad || Math.abs(s) > r + p.rad || sp < p.need) continue;
    const k = p.mass < .3 ? 1.15 : .75; p.on = true; p.t = 0; p.vx = o.vx * k + s * 1.5 * fz + rand(-2, 2); p.vz = o.vz * k - s * 1.5 * fx + rand(-2, 2); p.vy = rand(2, 5) + sp * .1; const w = sp / (p.half + .8) * .55; p.wx = o.vz / sp * w; p.wy = rand(-2, 2); p.wz = -o.vx / sp * w; p.hit?.(sp); if (p.smash && sp > p.smash[0]) breakProp(p, o.vx * .5, o.vz * .5); const c = 1 - clamp(p.mass / mass * .22, 0, .45) * clamp(1 - ps / sp); o.vx *= c; o.vz *= c; o.w += clamp(-s * p.mass * .2, -1, 1); }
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

// ---------- Verlet ragdoll: 13 points, sticks for bones, limits for joints ----------
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), vd = new THREE.Vector3(), mb = new THREE.Matrix4(), aX = new THREE.Vector3(), aY = new THREE.Vector3(), aZ = new THREE.Vector3();
// points: 0,1 hips · 2,3 shoulders · 4 head · 5,6 elbows · 7,8 hands · 9,10 knees · 11,12 feet. IM: how easily each is moved (1 / mass)
const RAD = [.24, .24, .22, .22, .3, .12, .12, .12, .12, .16, .16, .14, .14], IM = [.55, .55, .6, .6, .9, 1.7, 1.7, 2.2, 2.2, 1, 1, 1.6, 1.6], CORE5 = [0, 1, 2, 3, 4];
const ST = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2], [4, 2], [4, 3], [4, 0], [4, 1], [2, 5], [3, 6], [5, 7], [6, 8], [0, 9], [1, 10], [9, 11], [10, 12]], MIN = [[11, 0, .6], [12, 1, .6], [9, 10, .28], [11, 12, .26], [7, 2, .36], [8, 3, .36], [5, 1, .5], [6, 0, .5], [9, 2, .8], [10, 3, .8], [4, 9, .95], [4, 10, .95], [7, 8, .2], [7, 4, .42], [8, 4, .42], [5, 6, .55], [11, 10, .24], [12, 9, .24]];
const part = (p, a, b, k) => { const w = IM[a] + IM[b]; p[a].addScaledVector(va, k * IM[a] / w); p[b].addScaledVector(va, -k * IM[b] / w); };
export class Ragdoll {
  constructor(M, s, vx, vy, vz, trip) {
    this.M = M; this.s = s; M.root.updateMatrixWorld(true); const w = (o, x, y, z) => o.localToWorld(new THREE.Vector3(x, y, z)); const [t0, t1] = M.th, P = [w(t0, 0, 0, 0), w(t1, 0, 0, 0), w(M.ua[0], 0, 0, 0), w(M.ua[1], 0, 0, 0), w(M.head, 0, .12, 0), w(M.fa[0], 0, 0, 0), w(M.fa[1], 0, 0, 0), w(M.fa[0], 0, -.47, 0), w(M.fa[1], 0, -.47, 0), w(M.sh[0], 0, 0, 0), w(M.sh[1], 0, 0, 0), w(M.sh[0], 0, -.62, 0), w(M.sh[1], 0, -.62, 0)];
    this.p = P; const yb = P[0].y - 1.4 * s; this.o = P.map(p => { const k = clamp((p.y - yb) / (2.6 * s), 0, 1); return p.clone().sub(va.set(vx * (trip ? 1.25 - k * .7 : .45 + k * .75) + rand(-.8, .8), vy * (trip ? 1.15 - k * .25 : .8 + k * .3), vz * (trip ? 1.25 - k * .7 : .45 + k * .75) + rand(-.8, .8)).multiplyScalar(1 / 60)); });
    this.len = ST.map(([a, b]) => P[a].distanceTo(P[b])); this.acc = 0; this.t = 0; this.pp = P.map(p => p.clone()); this.dr = P.map(p => p.clone()); this.sp = 9; this.still = 0; this.thT = 0; this.g = P.map(() => -99); this.gi = 0; this.dir = new THREE.Vector3(vx, 0, vz); if (this.dir.lengthSq() > .01) this.dir.normalize();
  }
  step(dt) {
    this.t += dt; this.thT -= dt; const c = this.p[0]; this.cars = G.vehicles.filter(v => !v.gone && Math.abs(v.x - c.x) < 9 && Math.abs(v.z - c.z) < 9 && Math.abs(v.y - c.y) < 7 && v.type !== 'train'); this.wet = isWater(c.x, c.z, 0); if (this.wet && !this.wt && c.y < SEA + .5) { this.wt = 1; AU.splash(); ripple(c.x, c.z, 1.6); burst(c.x, SEA + .2, c.z, { n: 24, k: 'water', c: ['#fff', '#d5f1f6'], v: 5, up: 9, size: .9 }); }
    // Lying still: stop solving until something comes near
    if (this.still > .5 && !this.cars.some(v => v.tb || hyp(v.vx, v.vz) > 1)) { this.sp = 0; if (this.c) return; }
    this.acc = Math.min(this.acc + dt, .05); while (this.acc >= 1 / 60) { this.acc -= 1 / 60; for (let i = 0; i < 13; i++) this.pp[i].copy(this.p[i]); this.sub(1 / 60); }
    const k = this.acc * 60; for (let i = 0; i < 13; i++) this.dr[i].copy(this.pp[i]).lerp(this.p[i], k); this.apply();
  }
  sub(h) {
    const { p, o, s } = this, tone = clamp(1 - (this.t - .15) / 1.1), moving = this.sp > 3; let sp = 0, hit = 0;
    for (let i = 0; i < 13; i++) { va.copy(p[i]); vb.copy(p[i]).sub(o[i]).multiplyScalar(.995); const l = vb.length(); if (l > 1.1) vb.multiplyScalar(1.1 / l); if (i < 5) sp += l / h / 5; p[i].add(vb); p[i].y -= GR * h * h; o[i].copy(va); } this.sp = sp; this.still = sp < .55 ? this.still + h : 0;
    // ground heights: a few points refreshed each step, all of them while travelling fast
    for (let i = 0; i < 13; i++) if (moving || this.g[i] === -99 || i % 4 === this.gi) this.g[i] = groundY(p[i].x, p[i].z, p[i].y + 1); this.gi = (this.gi + 1) % 4;
    // Reflexes, fading as the breath goes out: hands reach for the ground ahead, knees draw up
    if (tone > 0 && moving) { const q = tone * 20 * h * h; for (const i of [7, 8]) { vb.copy(p[4]).addScaledVector(this.dir, .75 * s); vb.y = Math.min(vb.y, p[4].y - .25 * s); vb.sub(p[i]); p[i].addScaledVector(vb, Math.min(.2, q * 2.2 / (vb.length() + .2))); } if (p[0].y > this.g[0] + .9 * s) for (const i of [0, 1]) { va.copy(p[i]).sub(p[11 + i]).multiplyScalar(q * .3); p[11 + i].add(va); p[i].addScaledVector(va, -.35); } }
    for (let k = 0; k < 8; k++) {
      for (let i = 0; i < ST.length; i++) { const [a, b] = ST[i]; va.copy(p[b]).sub(p[a]); const d = va.length() || .01; part(p, a, b, (d - this.len[i]) / d); }
      for (const [a, b, m] of MIN) { va.copy(p[b]).sub(p[a]); const d = va.length() || .01, r = m * s; if (d < r) part(p, a, b, (d - r) / d); }
      if (k < 6) this.joints();
      for (let i = 0; i < 13; i++) { const g = this.g[i] + RAD[i] * s + .08; if (p[i].y >= g) continue; const fall = (o[i].y - p[i].y) / h; p[i].y = g; if (k) continue;
        // Coulomb friction: a hard landing grips, a flat slide loses speed steadily
        const dx = p[i].x - o[i].x, dz = p[i].z - o[i].z, l = hyp(dx, dz), grip = Math.min(l, ((i < 5 ? .62 : .5) * (GR * h * 1.6 + Math.max(0, fall - 1) * .3) + .05) * h); if (l > 1e-5) { o[i].x += dx / l * grip; o[i].z += dz / l * grip; } o[i].y = g + Math.min(0, -fall * h) * (i < 5 ? .22 : .12); if (i < 5 && fall > hit) { hit = fall; this.hp = i; } }
    }
    if (hit > 7 && this.thT < 0) { this.thT = .22; const q = p[this.hp]; if (hyp(q.x - G.player.x, q.z - G.player.z) < 45) { hit > 12 ? AU.punch(true) : AU.step(true); burst(q.x, this.g[this.hp] + .15, q.z, { n: 3 + Math.min(5, hit * .25) | 0, k: 'dust', c: ['#cbbf9f', '#a8997a'], v: 2.4, up: .8, g: 0, size: .9, grow: 1.5, life: .7, a: .38 }); } }
    if (this.wet) { const wy = waveY(p[0].x, p[0].z); for (let i = 0; i < 13; i++) if (p[i].y < wy) { p[i].y += (GR + Math.min(1.2, wy - p[i].y) * 26) * h * h; o[i].lerp(p[i], .06); } this.still = 0; }
    for (const v of this.cars) this.car(v, h);
    for (let i = 0; i < 13; i++) { if (i > 4 && !moving) break; const c = collide(p[i].x, p[i].z, RAD[i] * s, p[i].y); if (c) { const vn = (p[i].x - o[i].x) * c.nx + (p[i].z - o[i].z) * c.nz; p[i].x = c.x; p[i].z = c.z; if (vn < 0) { o[i].x = c.x - (c.x - o[i].x) * .55; o[i].z = c.z - (c.z - o[i].z) * .55; o[i].x += c.nx * vn * .25; o[i].z += c.nz * vn * .25; if (-vn / h > 9 && i < 5 && this.thT < 0) { this.thT = .25; AU.punch(true); } } } }
  }
  // Joints only bend the way they do in life: knees back, elbows forward, hips and neck within their range
  joints() {
    const { p, s } = this; aY.copy(p[2]).add(p[3]).sub(p[0]).sub(p[1]).normalize(); aX.copy(p[3]).sub(p[2]); aX.addScaledVector(aY, -aX.dot(aY)).normalize(); aZ.copy(aX).cross(aY);
    // every correction is shared out by mass, so a limit can never lift or push the body by itself
    const lim = (i, j, ax, d) => { const w = IM[i] + IM[j]; p[i].addScaledVector(ax, d * .7 * IM[i] / w); p[j].addScaledVector(ax, -d * .7 * IM[j] / w); };
    const mid = (m, a, b, d) => { const l = d * .7 / (IM[m] + (IM[a] + IM[b]) * .25); p[m].addScaledVector(aZ, l * IM[m]); p[a].addScaledVector(aZ, -.5 * l * IM[a]); p[b].addScaledVector(aZ, -.5 * l * IM[b]); };
    for (const i of [0, 1]) { const k = 9 + i, f = 11 + i, e = 5 + i, hn = 7 + i, sd = i ? 1 : -1;
      vd.copy(p[i]).add(p[f]).multiplyScalar(.5); let d = vb.copy(p[k]).sub(vd).dot(aZ); if (d < .02 * s) mid(k, i, f, .02 * s - d); // knee stays in front of the hip-to-foot line
      vb.copy(p[k]).sub(p[i]); const z = vb.dot(aZ), x = vb.dot(aX) * sd; if (z < -.32 * s) lim(k, i, aZ, -.32 * s - z); if (x < -.16 * s) lim(k, i, aX, sd * (-.16 * s - x)); else if (x > .5 * s) lim(k, i, aX, sd * (.5 * s - x)); const up = vb.dot(aY); if (up > .32 * s) lim(k, i, aY, .32 * s - up);
      vd.copy(p[2 + i]).add(p[hn]).multiplyScalar(.5); d = vb.copy(p[e]).sub(vd).dot(aZ); if (d > .03 * s) mid(e, 2 + i, hn, .03 * s - d); vb.copy(p[e]).sub(p[2 + i]); const bz = vb.dot(aZ), bx = vb.dot(aX) * sd; if (bz < -.34 * s) lim(e, 2 + i, aZ, -.34 * s - bz); if (bx < -.1 * s) lim(e, 2 + i, aX, sd * (-.1 * s - bx)); }
  }
  // Bodies roll over bonnets, slide off roofs and bounce off bumpers
  car(v, h) {
    const { p, o, s } = this; if (!v.ht) { const g = v.bodyM?.geometry; if (g && !g.boundingBox) g.computeBoundingBox(); v.ht = Math.min(5.5, g?.boundingBox.max.y || 2.6); } const S = Math.sin(v.h), C = Math.cos(v.h), hw = isMoto(v.type) ? .35 : v.spec.r * .72, hl = v.spec.len / 2, low = /^(car|alto|sports|porsche|classic|gt|formula|beetle|muscle)$/.test(v.type);
    for (let i = 0; i < 13; i++) { const r = RAD[i] * s, dx = p[i].x - v.x, dz = p[i].z - v.z, a = dx * C - dz * S, b = dx * S + dz * C, X = hw + r - Math.abs(a), Z = hl + r - Math.abs(b); if (X <= 0 || Z <= 0) continue;
      // bonnet, then a sloping windscreen up to the roof
      const scr = low ? clamp((b / hl - .02) / .3) : 0, top = v.y + (v.tb ? lerp(isMoto(v.type) ? .5 : v.spec.r * 1.5, v.ht, Math.abs(v.tb.up ?? 1)) : v.ht * (1 - .44 * scr)) + r, Y = top - p[i].y; if (Y <= 0 || p[i].y < v.y + .15) continue;
      let nx = 0, nz = 0, q = 0; if (Y < X && Y < Z + .25 || scr > 0 && scr < 1 && Y < 1.1) { o[i].y += Math.max(0, Y - .12); p[i].y = top; if (scr > 0 && scr < 1) { nx = S; nz = C; q = Y * .35; } } else if (X < Z) { const g = a < 0 ? -1 : 1; nx = C * g; nz = -S * g; q = X; } else { const g = b < 0 ? -1 : 1; nx = S * g; nz = C * g; q = Z; }
      // moved out of the metal without gaining speed from it; then it takes up the vehicle's own speed
      p[i].x += nx * q; p[i].z += nz * q; o[i].x += nx * q; o[i].z += nz * q; const rx = p[i].x - o[i].x - v.vx * h, rz = p[i].z - o[i].z - v.vz * h, vn = rx * nx + rz * nz; if (vn < 0) { o[i].x += nx * vn * 1.15; o[i].z += nz * vn * 1.15; } o[i].x += (rx - Math.min(0, vn) * nx) * .05; o[i].z += (rz - Math.min(0, vn) * nz) * .05; }
  }
  apply() {
    const { dr: p, M, s } = this, H = va.copy(p[0]).add(p[1]).multiplyScalar(.5).clone(), y = p[2].clone().add(p[3]).multiplyScalar(.5).sub(H).normalize(), x = p[3].clone().sub(p[2]); x.addScaledVector(y, -x.dot(y)).normalize(); const z = x.clone().cross(y), Q = new THREE.Quaternion().setFromRotationMatrix(mb.makeBasis(x, y, z)), Qi = Q.clone().invert();
    M.root.position.set(0, 0, 0); M.root.rotation.set(0, 0, 0); M.tilt.position.set(0, 0, 0); M.tilt.rotation.set(0, 0, 0); M.body.position.copy(H).multiplyScalar(1 / s); M.body.quaternion.copy(Q); 
    const limb = (a, b, par) => { vb.copy(p[b]).sub(p[a]).normalize(); vc.set(0, -1, 0).applyQuaternion(par); return qa.setFromUnitVectors(vc, vb).multiply(par).clone(); };
    for (const i of [0, 1]) { const t = limb(i, 9 + i, Q), sh = limb(9 + i, 11 + i, t); M.th[i].position.copy(p[i]).multiplyScalar(1 / s); M.th[i].quaternion.copy(t); M.sh[i].quaternion.copy(qb.copy(t).invert().multiply(sh)); const u = limb(2 + i, 5 + i, Q), f = limb(5 + i, 7 + i, u); M.ua[i].quaternion.copy(qb.copy(Qi).multiply(u)); M.fa[i].quaternion.copy(qb.copy(u).invert().multiply(f)); }
    vb.copy(p[4]).sub(va.copy(p[2]).add(p[3]).multiplyScalar(.5)).normalize(); vc.copy(y); qa.setFromUnitVectors(vc, vb).multiply(Q); M.head.quaternion.copy(qb.copy(Qi).multiply(qa)); this.c = H; this.up = y.clone(); this.fz = z.clone(); if (M.skin) M.skin.update(M, { dt: .016, ko: true, t: 0 }, true);
  }
}
