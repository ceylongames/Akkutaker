// ============ ENTITIES: particles, characters, player, vehicles, projectiles ============
import { Ragdoll, initBody, stepVehicle, wallHits, pairHit, dent, hitProps } from './physics.js';
import { UI, THREE, G, L, HIDES, clamp, lerp, rand, pick, hyp, dist, angDiff, stars } from './config.js';
import { AU } from './audio.js';
import { Model } from './models.js';
import { rbox, carBody, wheelParts, paintMat, kindOf } from './carbody.js';
import { rig, lensG } from './rigs.js';
import { LOOKS, emojiTex, glowTex, shadowTex, ringTex } from './sprites.js';
import { scene, roadLift, groundY, isWater, collide, Batch, part, vehMat, trainModel, nearestEdge, nodes } from './world.js';

// ---------- Particles (single Points cloud) ----------
const PN = 900, pp = new Float32Array(PN * 3), pc = new Float32Array(PN * 4), ps = new Float32Array(PN), pd = []; let pi = 0, pGeo;
export function initParticles() {
  pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pGeo.setAttribute('col', new THREE.BufferAttribute(pc, 4)); pGeo.setAttribute('size', new THREE.BufferAttribute(ps, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: glowTex }, h: { value: 900 } }, vertexShader: 'attribute vec4 col;attribute float size;varying vec4 c;uniform float h;void main(){c=col;vec4 v=modelViewMatrix*vec4(position,1.);c.a*=smoothstep(1.5,5.,-v.z);gl_PointSize=min(size*h*.8/-v.z,h*.16);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5);if(d>.5||c.a<.01)discard;vec2 q=gl_PointCoord-.5;float e=1.12-(q.y+.1)*.7;gl_FragColor=vec4(c.rgb*e,c.a*smoothstep(.5,.0,d));\n#include <colorspace_fragment>\n}' });
  const p = new THREE.Points(pGeo, m); p.frustumCulled = false; p.renderOrder = 5; scene.add(p); for (let i = 0; i < PN; i++) pd.push({ l: 0 });
}
const pcol = new THREE.Color();
export function burst(x, y, z, { n = 8, c = '#fff', v = 6, up = 4, size = .6, life = .6, g = 14, grow = 0, a = 1 } = {}) {
  for (let i = 0; i < n; i++) { const d = pd[pi], k = rand(6.283), s = rand(.3, 1) * v; d.vx = Math.cos(k) * s; d.vz = Math.sin(k) * s; d.vy = rand(.3, 1) * up; d.g = g; d.l = d.L = life * rand(.6, 1.2); d.s = size * rand(.6, 1.2); d.grow = grow; d.a = a; pp.set([x, y, z], pi * 3); pcol.set(Array.isArray(c) ? pick(c) : c); pc.set([pcol.r, pcol.g, pcol.b, a], pi * 4); pi = (pi + 1) % PN; }
}
export function updateParticles(dt) { for (let i = 0; i < PN; i++) { const d = pd[i]; if (d.l <= 0) { ps[i] = 0; continue; } d.l -= dt; d.vy -= d.g * dt; pp[i * 3] += d.vx * dt; pp[i * 3 + 1] += d.vy * dt; pp[i * 3 + 2] += d.vz * dt; const k = Math.max(0, d.l / d.L); ps[i] = d.s * (d.grow ? 1 + (1 - k) * d.grow : k * .7 + .3); pc[i * 4 + 3] = d.a * Math.min(1, k * 2); } for (const a of ['position', 'col', 'size']) pGeo.attributes[a].needsUpdate = true; }
export const smokePuff = (x, y, z, n = 3, c = ['#666', '#888', '#aaa']) => burst(x, y, z, { n, c, v: 1.5, up: 3, g: -1, size: 1.2, grow: 2, life: 1, a: .55 });
export const shake = a => { G.shake = Math.min(1.6, Math.max(G.shake, a)); };

// ---------- Characters ----------
const shGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: .3 }), tintC = new THREE.Color();
export class Char {
  constructor(look, x, z, o = {}) {
    this.x = x; this.z = z; this.y = o.y ?? groundY(x, z, 99 * (o.high || 0)); this.vx = this.vz = this.kx = this.kz = 0; this.vy = 0; this.flip = 0; this.back = false; this.phase = rand(6); this.punchT = 0; this.flash = 0; this.koT = 0; this.r = .7; this.alive = true; this.yaw = rand(6.28);
    this.model = new Model(look); this.mat = this.model.mat; this.mesh = this.model.root; this.sh = new THREE.Mesh(shGeo, shMat); this.sh.renderOrder = 1; scene.add(this.mesh, this.sh); this.setLook(look); Object.assign(this, o); this.scale = (o.scale || 1) * (LOOKS[look].tall || 1); this.place(0);
  }
  setLook(k) { this.look = k; this.name = LOOKS[k].n; if (this.model.look !== k) { this.model.set(k); this.model.look = k; } this.scale = LOOKS[k].tall || 1; }
  remove() { scene.remove(this.mesh, this.sh); this.mat.dispose(); this.bar && scene.remove(this.bar.a, this.bar.b); this.gone = true; }
  // Kinematic step with knockback, walls and water
  step(dt, sp) {
    if (this.rag) return;
    const nx = this.x + (this.vx + this.kx) * dt, nz = this.z + (this.vz + this.kz) * dt; const k = Math.exp(-5 * dt); this.kx *= k; this.kz *= k;
    const ox = this.x, oz = this.z, c = collide(nx, nz, this.r, this.y); this.x = c ? c.x : nx; this.z = c ? c.z : nz; if (isWater(this.x, this.z, this.y)) { this.x = ox; this.z = oz; this.wet = true; } else this.wet = false;
    const A = G.arena; if (A && !this.free) { this.x = clamp(this.x, A.x - A.hw, A.x + A.hw); this.z = clamp(this.z, A.z - A.hd, A.z + A.hd); }
    const g = groundY(this.x, this.z, this.y); if (this.y > g + .4) { this.vy -= 30 * dt; this.y = Math.max(g, this.y + this.vy * dt); } else { this.y = g; this.vy = 0; }
  }
  place(dt) {
    const sp = hyp(this.vx, this.vz), s = this.scale, M = this.model; if (sp > .5) { this.phase += dt * (3.2 + sp * .78); if (this !== G.player || !(this.punchT > 0)) this.yaw += angDiff(this.yaw, this.faceA ?? Math.atan2(this.vx, this.vz)) * Math.min(1, dt * (this === G.player ? 15 : 11)); } else if (this.faceA !== undefined) this.yaw += angDiff(this.yaw, this.faceA) * Math.min(1, dt * 11);
    if (this.koT > 0 || !this.alive) this.yaw += (this.spin || 0) * dt; this.punchT -= dt; this.flash -= dt; if (this.punchT > 0 && !this.pun) this.arm = !this.arm; this.pun = this.punchT > 0; const ko = this.koT > 0 || !this.alive;
    if (ko && !this.rag && !this.sit && M.d.kind === 'human' && dist(this, G.player) < 110) { M.root.position.set(this.x, this.y + .12, this.z); M.root.rotation.set(0, this.yaw, 0); M.root.scale.setScalar(s); this.rag = new Ragdoll(M, s, this.vx + this.kx, Math.min(11, this.vy * .8), this.vz + this.kz); }
    if (this.rag) { if (ko) { this.rag.step(dt); const c = this.rag.c; this.x = c.x; this.z = c.z; this.y = groundY(c.x, c.z, c.y); this.sh.position.set(c.x, this.y + .33, c.z); this.sh.scale.set(2.3 * s, 1, 2.3 * s); this.mat.emissive.setScalar(0); if (this.flash > 0) this.mat.emissive.setRGB(.25, .04, .02); if (this.bar) this.bar.a.visible = this.bar.b.visible = false; return; } this.rag = null; M.rest(); M.fall = 1; this.kx = this.kz = this.vy = 0; }
    M.pose({ dt, sp: ko ? 0 : sp, ph: this.phase, punch: this.pun ? 1 : 0, arm: this.arm, ko, sit: this.sit, t: G.t + this.r * 3, carry: this.carry, act: this.act, talk: this.talk, far: this === G.player || G.mode !== 'play' ? 0 : dist(this, G.player) > 70 ? 3 : dist(this, G.player) > 38 ? 2 : 0 }); this.mesh.position.set(this.x, this.y + (this.lift || 0) - (this.stool ? .6 : 0) + (this.sit && !this.stool || G.arena ? 0 : roadLift(this.x, this.z) + .02), this.z); this.mesh.rotation.set(0, this.yaw, this.sit ? this.mesh.rotation.z : 0); this.mesh.scale.setScalar(s);
    this.sh.position.set(this.x, this.y + (G.arena ? .1 : roadLift(this.x, this.z) + .09), this.z); this.sh.scale.set(1.7 * s, 1, 1.7 * s); if (this.flash > 0) this.mat.emissive.setRGB(.34, .05, .03); else this.mat.emissive.setScalar(0);
    if (this.bar) { const v = this.hp < this.max && this.alive && !this.boss, y = this.y + 3.5 * s; this.bar.a.visible = this.bar.b.visible = v; if (v) { this.bar.a.position.set(this.x, y, this.z); this.bar.b.position.copy(this.bar.a.position); this.bar.b.scale.x = 1.55 * clamp(this.hp / this.max); } }
  }
  show(v) { this.mesh.visible = this.sh.visible = !!v; }
}
const barA = new THREE.SpriteMaterial({ color: 0x17121f, depthTest: false }), barB = new THREE.SpriteMaterial({ color: 0xff4438, depthTest: false });
export function addBar(c) { const a = new THREE.Sprite(barA), b = new THREE.Sprite(barB); a.center.set(.5, .5); a.scale.set(1.7, .24, 1); b.center.set(.5, .5); b.scale.set(1.55, .12, 1); a.renderOrder = 8; b.renderOrder = 9; scene.add(a, b); c.bar = { a, b }; }

// Hard crash on a bike, tuk or cart: the rider flies off, tumbles and gets back up.
export function throwOff(v, p) { const P = G.player; if (P.veh !== v || P.hp <= 0) return; P.exit(true); P.koT = 1.5; P.kx = v.vx * .3 + Math.sin(v.h) * p * .55; P.kz = v.vz * .3 + Math.cos(v.h) * p * .55; P.vy = 7; P.inv = 2; v.vx *= .4; v.vz *= .4; UI.toast('විසි වුණා! තාප්ප බලාගෙන පදපන්.'); }
// Tyre marks: a ring buffer of dark quads laid on the road
const SKN = 700, skP = new Float32Array(SKN * 18), skG = new THREE.BufferGeometry(); let skI = 0; skG.setAttribute('position', new THREE.BufferAttribute(skP, 3)); const skM = new THREE.Mesh(skG, new THREE.MeshBasicMaterial({ color: 0x0c0c0e, transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); skM.frustumCulled = false; skM.renderOrder = 1;
function skid(v, sd, x, z) { if (!skM.parent) scene.add(skM); const K = v.sk || (v.sk = {}), q = K[sd]; if (q) { const dx = x - q[0], dz = z - q[2], d = hyp(dx, dz); if (d < .5) return; if (d < 5) { const y = groundY(x, z, v.y) + roadLift(x, z) + .07, nx = -dz / d * .24, nz = dx / d * .24, A = [q[0] - nx, q[1], q[2] - nz], B = [q[0] + nx, q[1], q[2] + nz], C = [x - nx, y, z - nz], D = [x + nx, y, z + nz]; skP.set([...A, ...B, ...C, ...B, ...D, ...C], skI * 18); skI = (skI + 1) % SKN; skG.attributes.position.needsUpdate = true; K[sd] = [x, y, z]; return; } } K[sd] = [x, groundY(x, z, v.y) + roadLift(x, z) + .07, z]; }
function seat(c, v, q, pax) { c.x = v.x + Math.sin(v.h) * q[1]; c.z = v.z + Math.cos(v.h) * q[1]; c.y = v.y; c.lift = q[0]; c.sit = pax ? 'pax' : v.type === 'bike' ? 'bike' : 'car'; c.yaw = v.h; c.faceA = v.h; c.vx = c.vz = 0; c.mesh.rotation.z = v.type === 'bike' ? v.roll : v.rl; c.mesh.rotation.x = v.nd; }
// ---------- Player ----------
export class Player extends Char {
  constructor(x, z) { super('akkuwa', x, z); this.hp = 100; this.combo = 0; this.cd = 0; this.sinceHit = 9; this.slamCd = 0; this.inv = 0; this.dir = 0; this.light = new THREE.PointLight(0x9d4edd, 0, 26, 1.5); scene.add(this.light); }
  get max() { return 100 + (G.save.upg.hp ? 40 : 0); }
  setAura(on, quiet) {
    if (this.aura === on) return; this.aura = on; this.setLook(on ? 'akuteka' : 'akkuwa'); burst(this.x, this.y + 2, this.z, { n: 34, c: ['#7b2cbf', '#240046', '#c77dff', '#111'], v: 10, up: 6, size: .8, life: .8, g: 2, grow: 1 });
    if (!quiet) { if (on) { AU.gong(); AU.thunder(); UI.flash(); shake(.7); G.smoke = 3.5; } else AU.swing(); } UI.aura(on);
  }
  update(dt) {
    this.sinceHit += dt; this.cd -= dt; this.slamCd -= dt; this.inv -= dt; if (this.sinceHit > 5 && this.hp > 0) this.hp = Math.min(this.max, this.hp + dt * (this.aura ? 9 : 5));
    if (this.koT > 0) { this.koT -= dt; this.vx = this.vz = 0; if (!this.veh) { this.place(dt); this.light.position.set(this.x, this.y + 3, this.z); if (this.koT <= 0) { this.koT = 0; if (this.rag) this.place(0); } return; } this.koT = 0; }
    const busy = G.talking || UI.phoneOpen || this.locked || this.fishing || G.work && !G.work.free || G.mode !== 'play', K = G.keys; let ix = 0, iz = 0; if (!busy) { ix = (K.right ? 1 : 0) - (K.left ? 1 : 0); iz = (K.up ? 1 : 0) - (K.down ? 1 : 0); }
    if (this.boarding) { if (busy || this.hp <= 0) this.boarding = null; else if (this.boardTick(dt)) return; }
    if (this.hop) { const h = this.hop; h.t += dt; const k = clamp(h.t / .3); this.x = lerp(h.a, h.c, k); this.z = lerp(h.b, h.d, k); this.vx = this.vz = 0; this.sit = null; this.lift = 0; this.y = h.y + Math.sin(k * Math.PI) * .4; if (k >= 1 || this.veh) { this.hop = null; this.y = h.y; } this.show(true); this.place(dt); return; }
    if (G.work?.own && !this.veh) { this.vx = this.vz = 0; this.lift = 0; this.sit = null; this.faceA = undefined; this.yaw += angDiff(this.yaw, this.dir) * Math.min(1, dt * 14); this.show(true); this.place(dt); this.mesh.rotation.z = this.tiltZ || 0; this.light.position.set(this.x, this.y + 3, this.z); return; }
    if (this.veh) { const v = this.veh; v.throttle = iz; v.steer = -ix; v.hand = !busy && K.space && v.type !== 'wtuk'; v.nitro = !busy && K.shift; if (busy) { v.throttle = 0; v.hand = true; } if (v.type === 'wtuk' && K.space && !busy) v.fire(); this.x = v.x; this.z = v.z; this.y = v.y; this.vx = this.vz = 0; this.dir = v.h; }
    else {
      const sp = (K.shift ? 13 : 7.6) * (this.aura ? 1.4 : 1) * (G.save.upg.shoes ? 1.15 : 1) * (this.slow || 1), n = hyp(ix, iz) || 1, s = Math.sin(G.camYaw), c = Math.cos(G.camYaw); const tx = (s * iz - c * ix) / n * sp, tz = (c * iz + s * ix) / n * sp, k = 1 - Math.exp(-14 * dt); this.vx = lerp(this.vx, tx, k); this.vz = lerp(this.vz, tz, k); if (this.punchT > .08) { this.vx *= .6; this.vz *= .6; }
      if (ix || iz) { this.dir = Math.atan2(this.vx, this.vz); AU.step(K.shift); if (K.shift && Math.random() < dt * 14) burst(this.x, this.y + .2, this.z, { n: 1, c: '#d8c9a5', v: 1, up: 1, size: .8, g: 0, grow: 1.5, life: .4, a: .6 }); }
      this.step(dt); if (this.wet && this.sinceSplash !== (G.t | 0)) { this.sinceSplash = G.t | 0; AU.splash(); burst(this.x, this.y + .5, this.z, { n: 10, c: ['#fff', '#9be7f5'], up: 7 }); }
    }
    this.light.position.set(this.x, this.y + 3, this.z); this.light.intensity = lerp(this.light.intensity, this.aura ? 45 : 0, .1);
    if (this.aura && Math.random() < dt * 34) { const a = G.t * 3 + rand(.8), r = 1.1; burst(this.x + Math.cos(a) * r, this.y + .3, this.z + Math.sin(a) * r, { n: 1, c: ['#7b2cbf', '#3c096c', '#c77dff', '#10002b'], v: .5, up: 3.5, g: -3, size: .38, life: .8, a: .55 }); }
    const vis = (!this.veh || this.veh.spec.open) && !G.view; this.show(vis); this.lift = 0; if (!this.stool) this.sit = null; this.faceA = this.punchT > 0 || this.look2 || this.fishing || G.work ? this.dir : undefined; if (this.veh && vis) { seat(this, this.veh, this.veh.spec.seat); this.place(dt); this.x = this.veh.x; this.z = this.veh.z; this.sh.visible = false; } else this.place(dt);
  }
  attack() {
    if (this.cd > 0 || this.veh || this.hp <= 0 || this.koT > 0) return; this.combo = G.t - (this.lastAtk || 0) < .8 ? (this.combo + 1) % 3 : 0; this.lastAtk = G.t; const big = this.combo === 2; this.cd = big ? .42 : .25; this.punchT = .19; AU.swing();
    const reach = this.aura ? 4.4 : 3.5, foes = G.foes.filter(f => f.alive && dist(f, this) < reach + f.r).sort((a, b) => dist(a, this) - dist(b, this)); let t = foes; if (!foes.length) t = G.peds.filter(p => p.alive && !p.koT && dist(p, this) < 2.8).slice(0, 1);
    const dmg = (big ? 25 : 13) * (this.aura ? 1.8 : 1) * (G.save.upg.fist ? 1.3 : 1); const face = t[0]; if (face) { this.dir = Math.atan2(face.x - this.x, face.z - this.z); this.kx = Math.sin(this.dir) * 5; this.kz = Math.cos(this.dir) * 5; }
    (big || this.aura ? t.slice(0, 4) : t.slice(0, 1)).forEach(f => f.hurt(dmg, this, (big ? 17 : 6) * (this.aura ? 1.6 : 1), big)); if (this.aura && big) { ring(this.x, this.y, this.z, 7, '#c77dff', .35); }
    G.m?.onAttack?.();
  }
  slam() { if (this.slamCd > 0 || !this.aura || !G.save.v2 || this.veh) return; this.slamCd = 4; this.punchT = .4; AU.slam(); shake(1.3); ring(this.x, this.y, this.z, 13, '#c77dff', .55); burst(this.x, this.y + .5, this.z, { n: 40, c: ['#c77dff', '#7b2cbf', '#fff', '#6b5a44'], v: 18, up: 9, size: 1.1, life: .8 }); for (const f of G.foes) if (f.alive && dist(f, this) < 13) f.hurt(48, this, 26, true); for (const v of G.vehicles) if (dist(v, this) < 13) { v.damage(35); const a = Math.atan2(v.x - this.x, v.z - this.z); v.vx += Math.sin(a) * 16; v.vz += Math.cos(a) * 16; } for (const p of G.peds) if (dist(p, this) < 13) p.ko(this); }
  hurt(d, src, kb = 8) { if (this.inv > 0 || this.hp <= 0 || this.locked || G.talking || G.mode !== 'play') return; if (this.aura) d *= .75; this.hp -= d; this.sinceHit = 0; this.inv = .28; this.flash = .16; AU.punch(d > 14); AU.hurt(); shake(.35 + d * .02); UI.hurt(); if (G.m) G.m.dmg += d; if (src && !this.veh) { const a = Math.atan2(this.x - src.x, this.z - src.z); this.kx = Math.sin(a) * kb; this.kz = Math.cos(a) * kb; } burst(this.x, this.y + 3, this.z, { n: 6, c: ['#ffd23f', '#fff', '#e84a3a'] }); if (this.hp <= 0) { this.hp = 0; this.koT = 9; G.onDeath(src); } }
  // Walk to the nearest door, pull the driver out if there is one, climb in
  board(v) { if (this.boarding || this.hop) return; if (G.fast) return this.enter(v); this.boarding = { v, t: 0, n: 0 }; if (v.ai && v.npc) { v.ai = null; v.throttle = 0; v.hand = true; } }
  boardTick(dt) {
    const b = this.boarding, v = b.v, K = G.keys; b.t += dt; if (v.gone || dist(v, this) > v.spec.len / 2 + 6 || b.t > 2.6 || !b.n && b.t > .2 && (K.up || K.down || K.left || K.right)) { this.boarding = null; return false; } const c = Math.cos(v.h), s = Math.sin(v.h), sd = b.sd ??= (this.x - v.x) * c - (this.z - v.z) * s > 0 ? 1 : -1, off = (v.type === 'bike' ? .6 : v.spec.wid ? v.spec.wid / 2 : v.spec.r) + .75, se = v.spec.seat || [0, 0], dx = v.x + c * sd * off + s * se[1] - this.x, dz = v.z - s * sd * off + c * se[1] - this.z, d = hyp(dx, dz); v.throttle = 0; v.hand = true;
    if (!b.n) { const sp = Math.min(8.5, d * 9 + 1.5); this.vx = dx / (d || 1) * sp; this.vz = dz / (d || 1) * sp; if (d > .3) { this.dir = Math.atan2(dx, dz); this.x += this.vx * dt; this.z += this.vz * dt; } if (d < .4 || b.t > 1.5) { b.n = .001; b.x = this.x; b.z = this.z; if (v.npc) { this.jack(v, sd); b.w = .45; } AU.door(); } }
    else { b.n += dt; this.vx = this.vz = 0; this.dir = Math.atan2(-c * sd, s * sd); this.act = 'give'; const k = clamp((b.n - (b.w || 0)) / .34); if (k > 0) { this.act = null; this.x = lerp(b.x, v.x + s * se[1], k); this.z = lerp(b.z, v.z + c * se[1], k); this.y = v.y + Math.sin(k * Math.PI) * .35 + k * Math.max(0, se[0]); } if (k >= 1) { this.boarding = null; this.act = null; this.y = v.y; AU.door(true); this.enter(v); return true; } }
    this.faceA = this.dir; this.place(dt); return true;
  }
  jack(v, sd = 1) { v.npc = false; const c = Math.cos(v.h) * sd, s = -Math.sin(v.h) * sd, p = new Ped(pick(['civ0', 'civ2', 'civ4']), v.x + c * (v.spec.r + 1.3), v.z + s * (v.spec.r + 1.3)); p.panic = 8; p.koT = 1.1; p.kx = c * 9; p.kz = s * 9; p.vy = 3.5; v.drv?.remove(); v.drv = null; G.peds.push(p); UI.bubble(p, pick(['අඩෝ! මගේ වාහනේ!', 'මල්ලි ඕකේ බ්‍රේක් නෑ!', 'දැන් ලීසිං ගෙව්වා විතරයි!', 'PickMe එකේ තරු එකයි දෙන්නේ!', 'ඕකේ පෙට්‍රල් නෑ බං!'])); G.crime(.6); }
  enter(v) { if (this.veh) this.exit(); if (v.ai) { v.ai = null; } v.drv?.remove(); v.drv = null; if (v.npc) this.jack(v); this.veh = v; v.used = true; this.kx = this.kz = 0; AU.blip(); UI.vehName(v.spec.name); G.m?.onEnter?.(v); }
  exit(force) { const v = this.veh; if (!v) return; if (!force && Math.abs(v.vf) > 14) { UI.toast('ඉස්සෙල්ලා ස්ලෝ කරපන් වීරයෝ.'); return; } this.veh = null; v.throttle = v.steer = 0; v.hand = true; const s = v.spec.r + 1.6; let best = null; for (const [a, b] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) { const q = b ? v.spec.len / 2 + 1.5 : s, x = v.x + (Math.cos(v.h) * a + Math.sin(v.h) * b) * q, z = v.z + (-Math.sin(v.h) * a + Math.cos(v.h) * b) * q; if (!collide(x, z, .9, v.y) && !isWater(x, z, v.y)) { best = [x, z]; break; } } [this.x, this.z] = best || [v.x, v.z]; this.y = v.y; this.show(true); this.boarding = null; if (!force && !G.fast) { this.hop = { t: 0, a: v.x, b: v.z, c: this.x, d: this.z, y: v.y }; this.dir = Math.atan2(this.x - v.x, this.z - v.z); } AU.door(true); }
}

// ---------- Pedestrians ----------
const YELPS = ['අයියෝ!', 'අම්මෝ!', 'මගේ කකුල!', 'උඹට පිස්සුද?!', 'මගේ කොත්තුව!', 'බුදු අම්මෝ!', 'මම මාමට කෝල් කරනවා!', 'මගේ බත් පාර්සලේ!'], SCARED = ['අර... අකුටේකා නේද?!', 'අකුටේකා! දුවපල්ලා!', 'මූගේ ඕරා එක සැරයි බං!', 'අම්මට සිරි!', 'ෆෝන් එක ගන්න සර්!', 'මම මුකුත් දැක්කේ නෑ!'];
export class Ped extends Char {
  constructor(look, x, z) { super(look, x, z); this.sp = rand(2, 3); this.panic = 0; this.hp = 30; }
  think(dt) {
    if (this.koT > 0) { this.koT -= dt; this.vx = this.vz = 0; this.step(dt); this.spin = lerp(this.spin || 0, 0, dt * 5); this.place(dt); if (this.koT <= 0) { this.koT = 0; this.panic = 6; } return; }
    const p = G.player, d = dist(p, this); if (p.aura && d < 13 && !this.panic && !p.veh) { this.panic = 5; if (Math.random() < .5) UI.bubble(this, pick(SCARED)); }
    if (this.panic > 0) { this.panic = Math.max(0, this.panic - dt); const a = Math.atan2(this.x - p.x, this.z - p.z); this.vx = Math.sin(a) * 8; this.vz = Math.cos(a) * 8; this.tgt = null; }
    else { if (!this.tgt || dist(this, this.tgt) < 2 || (this.tT -= dt) < 0) { const e = nearestEdge(this.x, this.z), A = nodes[e.e.a], B = nodes[e.e.b]; const f = Math.random() < .5 ? A : B, dx = (B.x - A.x) / e.e.len, dz = (B.z - A.z) / e.e.len, s = Math.sign((this.x - e.x) * -dz + (this.z - e.z) * dx) || 1; this.tgt = { x: f.x - dz * s * 7.6, z: f.z + dx * s * 7.6 }; this.tT = 12; } const a = Math.atan2(this.tgt.x - this.x, this.tgt.z - this.z); this.vx = Math.sin(a) * this.sp; this.vz = Math.cos(a) * this.sp; }
    this.step(dt); this.place(dt);
  }
  ko(src, sp = 10) { if (this.koT > 0) return; this.koT = 3.5; const a = Math.atan2(this.x - src.x, this.z - src.z); this.kx = Math.sin(a) * sp * 1.5; this.kz = Math.cos(a) * sp * 1.5; this.y += .5; this.vy = 6 + sp * .3; this.spin = 4; UI.bubble(this, pick(YELPS)); burst(this.x, this.y + 3, this.z, { n: 7, c: ['#ffd23f', '#fff'] }); }
  hurt() { AU.punch(); this.flash = .15; this.ko(G.player); G.crime(.35); }
}

// ---------- Foes ----------
export const FOES = { guard: [55, 8, 8], thug: [45, 8.5, 7], shadow: [60, 9, 8], bro: [80, 7, 11], spy: [50, 9.5, 8], swat: [75, 8.8, 9], police: [50, 9.4, 7], yakka: [38, 8.6, 8], boar: [42, 12, 9], leopard: [580, 16, 9], kottu: [680, 9.5, 9], rosky: [850, 10.5, 9], copycat: [780, 11.5, 9], mecha: [1400, 9, 11], guru: [560, 8, 11], minister: [760, 7.5, 12], crypto: [90, 11, 6], dev: [40, 6, 4], namal: [300, 9, 10] };
const TAUNT = { guard: ['ඇපොයින්ට්මන්ට් නැත්තං ඇතුල් වෙන්න බෑ!', 'සර් මීටින් එකක!'], thug: ['ෆෝන් එක දීපන් මචං!', 'උඹයි තව කවුද?', 'එළියට බැහැපන්!'], bro: ['බ්‍රෝ උඹ ජිම් යනවද?', 'ප්‍රෝටීන්!'], shadow: ['...', 'අපි හෙවණැලි.'], swat: ['ඉලක්කය පේනවා! කෙසෙල් එක!'], police: ['ලයිසන්! රෙවනිව්! ඉන්ෂුවරන්ස්!', 'දඩ කොළේ නාමයෙන් නවතියන්!', 'පැත්තට කරපන්!'], yakka: ['හූඌඌ... ගිනි පෙට්ටියක් තියෙනවද?', 'අපි වෘත්තීය සමිති යක්කු!'], spy: ['ප්ලෑන් එක දීපන්!'], boar: ['*හූම්! හූම්!*'], leopard: ['*උඹව විනිශ්චය කරනවා*'], kottu: ['ටක් ටකා ටක් ටකා!', 'උඹව චීස් දාලා කොටනවා!'], rosky: ['උඹේ මූණට ෆීඩ්බැක් එකක්!', 'මගේ කලින් ඊමේල් එකේ කිව්වා: මැරියන්!'], copycat: ['වේදනාවට සබ්ස්ක්‍රයිබ් කරපන්!', 'මට ෆලෝවර්ස් ලක්ෂ විස්සයි!'], mecha: ['සිනර්ජි වැඩියි!', 'මානව සම්පත් ඉවරයි!'], guru: ['ගහ වැටෙන්නම ඕන!'], minister: ['උඹ දන්නවද මම කවුද කියලා?!'] };
export class Foe extends Char {
  constructor(kind, x, z, o = {}) { super(kind, x, z, o); const f = FOES[kind] || FOES.thug; this.kind = kind; this.max = this.hp = o.hp || f[0]; this.sp = f[1] * rand(.7, .82); this.dmg = f[2]; this.boss = !!o.boss; this.st = 'chase'; this.tm = rand(.2, 1); this.spT = 4; if (this.boss) { this.r = 1.5; this.scale *= 1.15; } addBar(this); this.warn = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex('❗'), depthTest: false })); this.warn.scale.setScalar(1.1); this.warn.visible = false; scene.add(this.warn); if (Math.random() < .5 && TAUNT[kind] && !o.patrol) UI.bubble(this, pick(TAUNT[kind])); }
  remove() { super.remove(); scene.remove(this.warn); this.cone && scene.remove(this.cone); }
  think(dt) {
    this.place(dt); this.warn.visible = this.st === 'wind' && this.alive; if (this.warn.visible) this.warn.position.set(this.x, this.y + 3.9 * this.scale, this.z);
    if (!this.alive) { this.deadT -= dt; this.step(dt); this.spin = lerp(this.spin || 0, 0, dt * 6); if (this.deadT < 0) this.remove(); return; }
    if (this.koT > 0) { this.koT -= dt; this.vx = this.vz = 0; this.step(dt); return; }
    if (G.talking || G.player.locked) { this.vx = this.vz = 0; return; } if (this.patrol) { this.patrolThink(dt); return; }
    const p = G.player, T = this.goal && (dist(this, p) > 9 || this.fix) ? this.goal : p, d = dist(this, T), a = Math.atan2(T.x - this.x, T.z - this.z), reach = 2.5 * (this.boss ? 1.3 : 1) + (T === p ? p.veh ? p.veh.spec.r : 0 : T.r || 0); this.tm -= dt; this.spT -= dt; this.vx = this.vz = 0; this.faceA = this.st === 'chase' ? undefined : a; if (this.st === 'charge') this.faceA = this.sa;
    if (this.st === 'chase') {
      let sx = Math.sin(a) * this.sp, sz = Math.cos(a) * this.sp; for (const o of G.foes) if (o !== this && o.alive) { const q = dist(o, this); if (q < 2.2 && q > .01) { sx += (this.x - o.x) / q * 6; sz += (this.z - o.z) / q * 6; } }
      if (d > reach * .8) { this.vx = sx; this.vz = sz; if (this.lastX !== undefined && hyp(this.x - this.lastX, this.z - this.lastZ) < this.sp * dt * .25) this.stk = (this.stk || 0) + dt; else this.stk = 0; if (this.stk > .4) this.side = { t: .7, a: a + (Math.random() < .5 ? 1.4 : -1.4) }; if (this.side && (this.side.t -= dt) > 0) { this.vx = Math.sin(this.side.a) * this.sp; this.vz = Math.cos(this.side.a) * this.sp; } this.lastX = this.x; this.lastZ = this.z; } else if (this.fix) this.vx = this.vz = 0; else if (this.tm < 0) { this.st = 'wind'; this.tm = this.boss ? .42 : .5; }
      if (this.boss && this.spT < 0 && d < 40) { this.spT = rand(3.4, 5) * (this.hp < this.max * .4 ? .65 : 1); const s = pick(this.kind === 'leopard' ? ['charge'] : this.kind === 'mecha' ? ['charge', 'ring', 'throw', 'throw'] : ['charge', 'ring', 'throw']); this.sa = a; this.special = s; this.st = 'swind'; this.tm = .65; UI.bubble(this, pick(TAUNT[this.kind] || ['!']), 1.4); this.warn.visible = true; }
    } else if (this.st === 'wind') { if (this.tm < 0) { this.punchT = .25; AU.swing(); this.st = 'rest'; this.tm = rand(.55, 1.1); if (dist(this, T) < reach + 1.1) T === p ? this.strike(p) : T.hit?.(this.dmg); } }
    else if (this.st === 'swind') { this.warn.visible = true; this.warn.position.set(this.x, this.y + 3.9 * this.scale, this.z); this.flash = Math.sin(G.t * 40) > 0 ? .05 : 0; if (this.tm < 0) { if (this.special === 'charge') { this.st = 'charge'; this.tm = .75; this.sa = a; AU.screech(); } else if (this.special === 'ring') { AU.slam(); shake(.8); waves.push({ x: this.x, z: this.z, y: this.y, r: 1, hit: false, dmg: this.dmg * 1.2 }); this.st = 'rest'; this.tm = 1; } else { for (const q of this.kind === 'mecha' ? [-.3, -.1, .1, .3] : [-.22, 0, .22]) shoot(this, a + q, { e: { kottu: '🍳', rosky: '📎', copycat: '🤳', mecha: '🚀', guru: '🔮', minister: '📜' }[this.kind] || '🪨', dmg: this.dmg * .8 }); this.st = 'rest'; this.tm = .9; } } }
    else if (this.st === 'charge') { this.vx = Math.sin(this.sa) * 30; this.vz = Math.cos(this.sa) * 30; smokePuff(this.x, this.y + .5, this.z, 1, ['#c9b48a']); if (dist(this, p) < 2.7) { this.strike(p, 1.5, 24); this.tm = 0; } if (this.tm < 0) { this.st = 'rest'; this.tm = 1.2; } }
    else if (this.tm < 0) { this.st = 'chase'; this.tm = rand(.1, .5); }
    this.step(dt);
  }
  strike(p, k = 1, kb = 9) { p.veh ? (p.veh.damage(this.dmg * .5), AU.crash(.3)) : p.hurt(this.dmg * k, this, kb); }
  patrolThink(dt) { // stealth guard with a visible vision cone
    const P = this.patrol, w = P[this.pi || 0], d = dist(this, w); if (d < 1.4) { this.pw = (this.pw ?? 1.4) - dt; this.vx = this.vz = 0; if (this.pw < 0) { this.pi = ((this.pi || 0) + 1) % P.length; this.pw = undefined; } } else { const a = Math.atan2(w.x - this.x, w.z - this.z); this.look1 = a; this.vx = Math.sin(a) * 2.8; this.vz = Math.cos(a) * 2.8; } this.step(dt);
    this.fa = (this.fa ?? 0) + angDiff(this.fa ?? 0, this.look1 || 0) * Math.min(1, dt * 5); if (!this.cone) { const g = new THREE.CircleGeometry(12, 14, -.5, 1); g.rotateX(-Math.PI / 2); g.rotateY(-Math.PI / 2); this.cone = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .32, depthWrite: false, side: THREE.DoubleSide })); this.cone.renderOrder = 2; scene.add(this.cone); }
    this.faceA = this.fa; this.cone.position.set(this.x, this.y + .45, this.z); this.cone.rotation.y = this.fa; const p = G.player, dd = dist(p, this), see = dd < 12 && Math.abs(angDiff(this.fa, Math.atan2(p.x - this.x, p.z - this.z))) < .52 || dd < 2.4; this.sus = clamp((this.sus || 0) + (see ? dt * (G.keys.shift ? 3 : 1.9) : -dt), 0, 1); this.cone.material.color.setHSL(.13 - this.sus * .13, 1, .58); if (this.sus >= 1) { this.sus = 0; this.onSpot?.(this); }
  }
  hurt(d, src, kb = 8, big) {
    if (!this.alive) return; if (this.patrol) { d *= 3; const cb = this.onSpot; if (this.hp > d) cb?.(this); } this.hp -= d; this.flash = .13; AU.punch(big); const a = Math.atan2(this.x - src.x, this.z - src.z); const k = this.boss ? .3 : 1; this.kx = Math.sin(a) * kb * k; this.kz = Math.cos(a) * kb * k; if (big && !this.boss) { this.st = 'rest'; this.tm = .7; } else if (this.st === 'wind' && !this.boss && Math.random() < .6) { this.st = 'rest'; this.tm = .35; }
    burst(this.x, this.y + 2.1, this.z, { n: big ? 12 : 6, c: ['#ffd23f', '#fff', '#ff8a2a'], v: 8 }); if (big) { shake(.35); word(this.x, this.y + 3.9, this.z, pick(['ඩෝං!', 'ඩොක්!', 'බොක්ක!', 'කොත්තු!', 'ටොක්!'])); }
    if (this.hp <= 0) { this.alive = false; this.deadT = 5; this.kx *= 2.2; this.kz *= 2.2; this.y += .3; this.vy = 9; this.spin = 5; this.patrol = null; this.cone && (this.cone.visible = false); if (this.boss) { shake(1.5); AU.boom(); burst(this.x, this.y + 3, this.z, { n: 60, c: ['#ffd23f', '#ff8a2a', '#e84a3a', '#fff'], v: 20, up: 16, size: 1.5, life: 1.3 }); } this.onKO?.(this); G.onFoeKO?.(this); }
  }
}

// ---------- Rings, floating words, projectiles ----------
const fxs = [], waves = [];
export function ring(x, y, z, r, c, t = .5) { const m = new THREE.Mesh(shGeo, new THREE.MeshBasicMaterial({ map: ringTex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(x, y + .5, z); scene.add(m); fxs.push({ m, t, T: t, f: k => { m.scale.setScalar(2 * r * (.15 + k * .85)); m.material.opacity = 1 - k; } }); }
export function word(x, y, z, w) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: wordTex(w), depthTest: false })); m.position.set(x, y, z); m.renderOrder = 9; scene.add(m); fxs.push({ m, t: .6, T: .6, f: k => { m.position.y += .015; const s = 1 + Math.min(1, k * 7) * .35; m.scale.set(2.7 * s, 1.35 * s, 1); m.material.opacity = k > .6 ? (1 - k) * 2.5 : 1; } }); }
const wt = {}; function wordTex(w) { if (wt[w]) return wt[w]; const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.translate(128, 64); x.rotate(-.1); x.font = '900 50px Impact,"Sinhala Sangam MN","Noto Sans Sinhala","Nirmala UI",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 14; x.strokeStyle = '#17121f'; x.strokeText(w, 0, 0); x.fillStyle = '#ffd23f'; x.fillText(w, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return wt[w] = t; }
export function shoot(src, a, { e = '🎆', dmg = 20, sp = 24, mine = false, y = 1.6 } = {}) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(e) })); s.scale.setScalar(1.3); scene.add(s); G.projs.push({ s, x: src.x + Math.sin(a) * 2.5, z: src.z + Math.cos(a) * 2.5, y: src.y + y, vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, l: 2.2, dmg, mine }); mine ? AU.firework() : AU.swing(); }
export function explode(x, y, z, r, dmg, mine) { AU.boom(); shake(clamp(1.4 - hyp(x - G.player.x, z - G.player.z) / 60, 0, 1.2)); ring(x, y, z, r * 1.3, '#ffb347', .4); burst(x, y + 1, z, { n: 34, c: ['#ffd23f', '#ff8a2a', '#e84a3a', '#fff', '#444'], v: 15, up: 13, size: 1.4, life: .9 }); smokePuff(x, y + 1, z, 9); for (const f of G.foes) if (f.alive && hyp(f.x - x, f.z - z) < r) f.hurt(dmg, { x, z }, 18, true); for (const v of G.vehicles) if (v !== G.player.veh && hyp(v.x - x, v.z - z) < r + 1) v.damage(dmg * 1.3, mine); for (const p of G.peds) if (hyp(p.x - x, p.z - z) < r) p.ko({ x, z }); if (!mine && dist(G.player, { x, z }) < r) G.player.hurt(dmg * .5, { x, z }, 16); }
export function updateFx(dt) {
  for (let i = fxs.length; i--;) { const f = fxs[i]; f.t -= dt; if (f.t <= 0) { scene.remove(f.m); f.m.material.dispose(); fxs.splice(i, 1); } else f.f(1 - f.t / f.T); }
  for (let i = waves.length; i--;) { const w = waves[i]; w.r += dt * 19; if (((w.r * 2) | 0) % 2 === 0) ring(w.x, w.y, w.z, w.r, '#ff6a3a', .16); const d = dist(G.player, w); if (!w.hit && Math.abs(d - w.r) < 1.1 && !G.player.veh) { w.hit = true; if (!(G.keys.shift && hyp(G.player.vx, G.player.vz) > 10)) G.player.hurt(w.dmg, w, 15); } if (w.r > 17) waves.splice(i, 1); }
  for (let i = G.projs.length; i--;) { const p = G.projs[i]; p.l -= dt; p.x += p.vx * dt; p.z += p.vz * dt; let boom = p.l < 0; p.s.position.set(p.x, p.y, p.z); p.s.material.rotation += dt * 9; if (Math.random() < .5) burst(p.x, p.y, p.z, { n: 1, c: p.mine ? ['#ff4fa3', '#ffd23f', '#7cf5ff'] : '#ccc', v: 1, up: 1, size: .7, life: .4, g: 0 });
    if (p.mine) { for (const f of G.foes) if (f.alive && hyp(f.x - p.x, f.z - p.z) < 2.4 * f.scale) boom = true; for (const v of G.vehicles) if (v !== G.player.veh && hyp(v.x - p.x, v.z - p.z) < v.spec.r + 1.8) boom = true; } else if (dist(G.player, p) < 1.9) { G.player.veh ? G.player.veh.damage(p.dmg) : G.player.hurt(p.dmg, { x: p.x - p.vx, z: p.z - p.vz }); p.l = -1; scene.remove(p.s); G.projs.splice(i, 1); continue; }
    if (collide(p.x, p.z, .3, p.y - 1)) boom = true; if (boom) { if (p.mine) explode(p.x, groundY(p.x, p.z, p.y), p.z, 6, p.dmg, true); else burst(p.x, p.y, p.z, { n: 6, c: '#ccc' }); scene.remove(p.s); G.projs.splice(i, 1); } }
}

// ---------- Vehicles ----------
export const SPEC = {
  bike: { name: 'රතු බජාජ් CT 100', max: 41, acc: 27, turn: 2.9, grip: 7, mass: .6, r: 1.15, len: 4, hp: 100, open: 1, seat: [.36, -.4], pseat: [.36, -1.2], col: ['#d9202b'], light: 1 },
  tuk: { name: 'ත්‍රීවිල් එක', max: 31, acc: 21, turn: 3.2, grip: 4.6, mass: 1, r: 1.7, len: 4.8, hp: 120, open: 1, seat: [.1, .55], pseat: [.4, -.85], col: ['#d42b2b', '#1f8f5f', '#2566b8', '#e8a317'] },
  wtuk: { name: 'යුද ත්‍රීවිල් එක', max: 37, acc: 27, turn: 3.1, grip: 6, mass: 2.4, r: 1.9, len: 5.2, hp: 420, open: 1, seat: [.1, .55], pseat: [.4, -.85], col: ['#4b5563'] },
  lorry: { name: 'අරලිය හාල් ලොරිය', max: 29, acc: 12, turn: 1.75, grip: 8, mass: 4.5, r: 2.2, len: 10, hp: 300, col: ['#1f7a4d'] },
  van: { name: 'ඩිලිවරි වෑන් එක', max: 32, acc: 17, turn: 2.1, grip: 6.5, mass: 2.4, r: 2, len: 7.4, hp: 190, col: ['#f3f0e6'] },
  sports: { name: 'නාමල්ගේ ස්පෝට්ස් කාර් එක', max: 54, acc: 36, turn: 2.6, grip: 4.2, mass: 1.3, r: 1.8, len: 6.4, hp: 170, nitro: 1, col: ['#ff7a00'] },
  porsche: { name: 'ඇත්තටම පෝෂ් එකක්', max: 50, acc: 33, turn: 2.5, grip: 5, mass: 1.3, r: 1.8, len: 6.4, hp: 170, nitro: 1, col: ['#ffd23f'] },
  jeep: { name: 'පොලිස් ජීප් එක', max: 41, acc: 27, turn: 2.5, grip: 6, mass: 1.9, r: 1.95, len: 6.4, hp: 170, col: ['#2f5fa8'] },
  suv: { name: 'කළු ප්‍රාඩෝ එක', max: 41, acc: 24, turn: 2.2, grip: 6, mass: 2.1, r: 2, len: 6.8, hp: 200, col: ['#24222e', '#eee', '#3b4a5e'] },
  alto: { name: 'ටියුන් කරපු ඇල්ටෝ එක', max: 47, acc: 31, turn: 2.8, grip: 5.4, mass: 1, r: 1.6, len: 5.2, hp: 120, nitro: 1, col: ['#e84a3a', '#5fb3d9', '#f2f2f2', '#7ac74f'] },
  car: { name: 'ලීසිං කාර් එක', max: 37, acc: 21, turn: 2.4, grip: 6, mass: 1.5, r: 1.8, len: 6.4, hp: 150, col: ['#a9b8c8', '#c0392b', '#e8d9b0', '#3d6b8e', '#6a7f52'] },
  bus: { name: 'ප්‍රයිවට් බස් (බ්‍රේක් නෑ)', max: 34, acc: 13, turn: 1.5, grip: 7, mass: 5, r: 2.3, len: 11.5, hp: 340, col: ['#e84a3a', '#2b9bd6'] },
  cart: { name: 'බඩු ට්‍රොලිය', max: 35, acc: 24, turn: 3, grip: 6, mass: .9, r: 1.5, len: 4.4, hp: 130, open: 1, seat: [.2, .1], pseat: [.6, -1.2], col: ['#e8a317'] },
  barricade: { name: 'බැරියර් එක', max: 0, acc: 0, turn: 0, grip: 9, mass: 3, r: 2, len: 6.4, hp: 90, still: 1, col: ['#d42b2b'] },
  train: { name: 'ඇල්ල ඔඩිසි', max: 40, acc: 9, turn: 1, grip: 9, mass: 60, r: 3, len: 20, hp: 9999, col: ['#1d5fae'] },
};
const mCache = {}, lampM = new THREE.MeshBasicMaterial({ color: 0xfff3c0 }), beamG = new THREE.PlaneGeometry(9, 17).rotateX(-Math.PI / 2).translate(0, .5, 9);
export { lampM };
const whG = {}; const wheelG = (w, m) => whG[w + '' + m] ||= (() => { const b = new Batch(); wheelParts((g, c, k) => b.add(g, 0, 0, 0, 1, 1, 1, c, 0, 0, 0, undefined, k), w, m); return b.geos()[0]; })();
export const beamM = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffe7a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
function vehGeo(type, col) {
  const k = type + col; if (mCache[k]) return mCache[k]; const a = new Batch(), b = new Batch(), P = (g, x, y, z, sx, sy, sz, c, ry = 0, rx = 0, rz = 0, ink = .16) => { const q = g === 'box' && rbox(sx, sy, sz); q ? a.add(q, x, y, z, 1, 1, 1, c, ry, rx, rz, undefined, kindOf(c)) : a.add(g, x, y, z, sx, sy, sz, c, ry, rx, rz, undefined, kindOf(c)); }, gl = '#26323d'; let wh, L = SPEC[type].len, tail = [[-.9, 1.1], [.9, 1.1]], head = [[-.9, 1.1], [.9, 1.1]];
  const R = rig(type, (g, c, k) => a.add(g, 0, 0, 0, 1, 1, 1, c, 0, 0, 0, undefined, k), col, SPEC[type]);
  if (!['bike', 'tuk', 'wtuk', 'lorry', 'bus', 'van', 'cart', 'barricade'].includes(type)) {
    const jeep = type === 'jeep' || type === 'suv', sp = type === 'sports' || type === 'porsche', al = type === 'alto', w = al ? 2.7 : sp ? 3.1 : 3, l = (L - .3) / 2;
    // side profile (z forward, y up): lower body, then glasshouse, then roof
    const D = jeep ? [[-l, 1.8], [-l + .12, 1.95], [.9, 1.95], [l - .4, 1.82], [l, 1.5]] : sp ? [[-l, 1.32], [-l + .25, 1.52], [-1.4, 1.5], [.8, 1.4], [l - .7, 1.3], [l - .2, 1.12], [l, .9]] : [[-l, 1.25], [-l + .25, 1.5], [-l * .62, 1.58], [.95, 1.54], [l - .5, 1.38], [l, 1.1]];
    const C = jeep ? [[.95, 1.9], [.45, 2.95], [-l + .35, 2.95], [-l + .12, 1.9]] : sp ? [[.85, 1.32], [-.25, 2.12], [-1.15, 2.12], [-2.3, 1.45]] : al ? [[1, 1.5], [.35, 2.5], [-l + .55, 2.5], [-l + .12, 1.55]] : [[1.05, 1.5], [.3, 2.4], [-1.25, 2.4], [-2.05, 1.55]]; carBody((g, c, k) => a.add(g, 0, 0, 0, 1, 1, 1, c, 0, 0, 0, undefined, k), { w, l, deck: D, cab: C, bot: jeep ? .62 : sp ? .42 : .5, wheel: [l * .62, -l * .62], col, tall: jeep });
  }
  if (R) { wh = R.wh; head = R.head; tail = R.tail; }
  return mCache[k] = { a: a.geos()[0], b: b.geos()[0], wh, tail, head };
}
export class Vehicle {
  constructor(type, x, z, h = 0, o = {}) {
    this.type = type; const S = this.spec = SPEC[type]; this.x = x; this.z = z; this.h = h; this.y = groundY(x, z, o.y ?? 99) + (o.y || SPEC[type].still ? 0 : roadLift(x, z)); this.vx = this.vz = this.vf = this.vy = 0; this.throttle = this.steer = 0; this.hp = o.hp || S.hp; this.max = this.hp; this.nit = 1; this.wr = 0; this.roll = 0; Object.assign(this, o); this.hp = this.max; initBody(this); this.gc.fill(this.y);
    const g = this.g = new THREE.Group(); g.rotation.order = 'YXZ'; this.inner = new THREE.Group(); g.add(this.inner);
    if (type === 'train') { this.inner.add(trainModel(4)); this.wheels = []; this.br = []; scene.add(g); this.sync(0); return; }
    const M = vehGeo(type, o.col || pick(S.col)), a = this.bodyM = new THREE.Mesh(M.a, paintMat); a.castShadow = true; this.inner.add(a);
    this.wheels = M.wh.map(([wx, wz]) => { const p = new THREE.Group(), w = new THREE.Mesh(wheelG(type === 'bike' ? .22 : .46, type === 'bike'), paintMat); w.castShadow = true; if (type === 'bike') w.scale.set(1, 1.05, 1.05); if (type === 'lorry' || type === 'bus') w.scale.setScalar(1.35); p.position.set(wx, type === 'lorry' || type === 'bus' ? .85 : .62, wz); p.add(w); p.w = w; p.front = wz > 0; p.y0 = p.position.y; g.add(p); return p; });
    this.brM = new THREE.MeshBasicMaterial({ color: 0x7a1018 }); const put = (l, mt, z) => { const m = new THREE.Mesh(lensG, mt); if (l.length > 2) { m.position.set(l[0], l[1], l[2]); m.scale.set(l[3], l[4], l[5]); } else { m.position.set(l[0], l[1] + .1, z); m.scale.set(.4, .26, .14); } this.inner.add(m); }; for (const l of M.head) put(l, lampM, S.len / 2 - .1); for (const l of M.tail) put(l, this.brM, .1 - S.len / 2);
    if (M.head.length) { this.beam = new THREE.Mesh(beamG, beamM); this.beam.renderOrder = 2; g.add(this.beam); }
    if (type === 'jeep') { this.lb = [-.6, .6].map((lx, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.85, .34, .45), new THREE.MeshBasicMaterial({ color: i ? 0x2255ff : 0xff2222 })); m.position.set(lx, 3.42, -.4); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: i ? 0x3366ff : 0xff3333, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(4); s.position.y = .3; m.add(s); this.inner.add(m); return m; }); }
    scene.add(g); if (this.npc && S.open) this.drv = new Char(pick(['civ0', 'civ2', 'civ4']), x, z); this.sync(0);
  }
  remove() { scene.remove(this.g); this.gone = true; if (G.player.veh === this) G.player.exit(true); this.pax?.remove(); this.drv?.remove(); }
  update(dt) {
    const S = this.spec, mine = G.player.veh === this; if (this.type === 'train') return this.rail(dt); if (S.still) { const k = Math.exp(-3.4 * dt); this.vx *= k; this.vz *= k; this.w *= k; this.x += this.vx * dt; this.z += this.vz * dt; this.h += this.w * dt; if (hyp(this.vx, this.vz) > .5) wallHits(this, () => { }); this.y = groundY(this.x, this.z, this.y); this.sync(dt); return; }
    const vf = this.vf; let max = S.max * (this.cap || 1), acc = S.acc; if (mine && G.save.upg.bike && this.type === 'bike') { max *= 1.18; acc *= 1.15; }
    let nit = false; if (this.nitro && S.nitro && this.nit > .02 && this.throttle > 0 && !this.nlock) { max *= 1.3; acc *= 1.7; this.nit -= dt * .38; nit = true; if (this.nit < .03) this.nlock = true; } else { this.nit = Math.min(1, this.nit + dt * .14); if (this.nit > .3) this.nlock = false; }
    // Throttle, brake and reverse become forces at the driven wheels; the tyres decide how much of it reaches the road.
    const t = this.throttle, dr = this.dr || (this.dr = { a: 0, b: 0 }); dr.a = dr.b = 0; if (t > 0) { if (vf < -1) dr.b = 40; else dr.a = t * acc * 1.12 * Math.max(0, 1 - (Math.max(0, vf) / (max * 1.06)) ** 2.4); if (vf > max) dr.b = 6; } else if (t < 0) { if (vf > 1) dr.b = 44 * -t; else if (vf > -12) dr.a = acc * .7 * t; } else if (this.hand && Math.abs(vf) < 3) dr.b = 20;
    const wasAir = this.air, ox = this.x, oz = this.z, fx = Math.sin(this.h), fz = Math.cos(this.h); stepVehicle(this, dt, dr); wallHits(this, (p, x, z) => this.crash(p, x, z));
    if (this.slip > 5 && !this.air) { if (mine || this.slip > 9) AU.screech(); for (const sd of [-1, 1]) { const rx = this.x - fx * this.wb / 2 + fz * S.r * .8 * sd, rz = this.z - fz * this.wb / 2 - fx * S.r * .8 * sd; if (mine || this.slip > 9) skid(this, sd, rx, rz); if (Math.random() < Math.min(.6, this.slip * .035)) burst(rx, this.y + .3, rz, { n: 1, c: this.surf > .5 ? ['#a08a62', '#8f7a55'] : ['#cfcfcf', '#b5b5b5', '#e2e2e2'], v: 1.2, up: 1.6, g: -.8, size: 1.1, grow: 2.6, life: 1.1, a: .3 }); } } else if (this.sk) this.sk = null;
    if (mine && this.surf > .6 && Math.abs(vf) > 9 && Math.random() < .35) burst(this.x - fx * this.wb / 2, this.y + .3, this.z - fz * this.wb / 2, { n: 1, c: ['#a08a62', '#8c7a50', '#6f7f42'], v: 2, up: 2.5, size: .7, grow: 1.6, life: .7, a: .45 });
    if (nit) burst(this.x - fx * 3.2, this.y + .9, this.z - fz * 3.2, { n: 2, c: ['#7cf5ff', '#ff8a2a', '#fff'], v: 2, up: 1, size: .5, life: .25, g: 0 });
    if (isWater(this.x, this.z, this.y) && !this.air) { this.x = ox; this.z = oz; this.vx *= -.5; this.vz *= -.5; if (mine) { AU.splash(); burst(this.x, this.y + 1, this.z, { n: 14, c: ['#fff', '#9be7f5'], up: 9 }); } }
    const g = groundY(this.x, this.z, this.y); if (this.wh === 0 && this.y - g > .7) { if (!this.air) { this.air = true; this.airT = 0; } this.airT += dt; } else if (this.air) { this.air = false; if (mine && this.airT > .35) { shake(clamp(this.airT * .6, .2, .9)); AU.crash(.4); if (this.airT > .7) UI.toast(`අහසේ තත්පර ${this.airT.toFixed(1)}ක්!`); } }
    if (!this.air && !wasAir) for (const r of G.ramps) if (hyp(this.x - r.x, this.z - r.z) < 4.6 && this.vf > 17 && Math.cos(angDiff(this.h, r.h)) > .6) { this.air = true; this.airT = 0; this.vy = 9 + this.vf * .13; this.y += .5; this.ndv = -.5; AU.swing(); r.hit = this; }
    // Wedged between walls with the throttle down: a passer-by shoves the vehicle back onto the road
    if (mine && t && !G.raceLock && !this.air) { const k = this.jam || (this.jam = { x: this.x, z: this.z, t: 0 }); if (hyp(this.x - k.x, this.z - k.z) > 2.5) { k.x = this.x; k.z = this.z; k.t = 0; } else if ((k.t += dt) > 4.5) { this.jam = null; const e = nearestEdge(this.x, this.z), A = nodes[e.e.a], B = nodes[e.e.b]; if (this.x < 900) { const L = hyp(B.x - A.x, B.z - A.z), ux = (B.x - A.x) / L, uz = (B.z - A.z) / L, free = [0, 14, -14, 28, -28, 42, -42].map(k => clamp(e.t * L + k, 8, L - 8)).find(q => !G.vehicles.some(o => o !== this && hyp(o.x - A.x - ux * q, o.z - A.z - uz * q) < 9)) ?? e.t * L; this.x = A.x + ux * free; this.z = A.z + uz * free; this.h = Math.atan2(B.x - A.x, B.z - A.z); this.y = groundY(this.x, this.z, 99); this.vx = this.vz = this.vy = this.w = this.nd = this.rl = 0; G.camSnap = true; UI.toast('පාරේ යන කෙනෙක් වාහනේ තල්ලු කරලා දුන්නා.'); } } } else this.jam = null;
    if (this.near = dist(this, G.player) < 90) hitProps(this, S.r, S.len, hyp(this.vx, this.vz), S.mass);
    // run people over
    const sp = hyp(this.vx, this.vz); if (sp > 6 && Math.abs(this.y - G.player.y) < 9) { for (const p of G.peds) if (!p.koT && dist(p, this) < S.r + 1.3) { p.ko(this, sp * .7); if (mine) { AU.crash(.4); G.crime(.4); G.m?.onPed?.(); } } for (const f of G.foes) if (f.alive && !(this.cop && f.cop) && !(this.team && !mine) && dist(f, this) < S.r + 1.4 && !(f.hitT > G.t)) { f.hitT = G.t + .5; f.hurt(sp * (f.boss ? .7 : 2.2), this, sp, true); } if (!mine && !G.player.veh && dist(G.player, this) < S.r + 1 && G.player.inv <= 0) { G.player.hurt(sp * .7, this, sp * .8); G.player.inv = .9; } }
    if (this.hp < this.max * .35 && Math.random() < dt * 9) smokePuff(this.x + fx * S.len * .35, this.y + 2, this.z + fz * S.len * .35, 1, this.hp < this.max * .15 ? ['#222', '#ff8a2a'] : ['#777', '#999']);
    this.sync(dt);
  }
  rail(dt) { const S = this.spec, k = clamp(this.vf + clamp(this.throttle * S.max - this.vf, -1, 1) * S.acc * dt, -5, S.max); this.vf = k; this.h += this.steer * clamp(k / 11) * dt; this.vx = Math.sin(this.h) * k; this.vz = Math.cos(this.h) * k; this.x += this.vx * dt; this.z += this.vz * dt; this.y = groundY(this.x, this.z, this.y); if (dist(G.player, this) < S.r + 1 && G.player.inv <= 0 && k > 4) { G.player.hurt(k, this, k); G.player.inv = .9; } this.sync(dt); }
  crash(p, x, z) { const mine = G.player.veh === this; if (mine || dist(this, G.player) < 60) { AU.crash(clamp(p / 28, .2, 1)); burst(x, this.y + 1.2, z, { n: 9, c: ['#ffd23f', '#fff', '#ff8a2a'], v: 10 }); } if (this.near !== false) dent(this, this.bodyM, x, z, p); if (mine) { shake(clamp(p / 22, .2, 1.3)); G.m?.onCrash?.(p); if (p > 26 && this.spec.open && this.type !== 'wtuk') throwOff(this, p); } this.damage((p - 5) * (mine ? .75 : 1.1)); }
  damage(d, byPlayer) { if (G.player.veh === this) d *= .6; if (this.gone || d <= 0) return; if (this === G.player.veh && G.save.upg.armor) d *= .6; if (this.god) return; this.hp -= d; if (byPlayer && this.cop && !(G.player.veh && Math.abs(G.player.veh.vf) < 6)) G.crime(.3); if (this.hp <= 0) { this.gone = true; const me = G.player.veh === this; if (me) G.player.exit(true); this.dead = true; explode(this.x, this.y, this.z, 7, 30, true); scene.remove(this.g); this.pax?.show(false); this.drv?.remove(); this.drv = null; if (me) { G.player.inv = 0; G.player.hurt(30, this, 14); UI.toast(pick(['වාහනේ දැන් කොත්තු.', 'ඉන්ෂුවරන්ස් එක ඉවරයි.', 'ඒක කුලියට ගත්ත එකක්.'])); } this.onDead?.(this); } }
  fire() { if ((this.fcd || 0) > G.t) return; this.fcd = G.t + .32; let a = this.h, best = null, bd = 60; for (const t of [...G.foes.filter(f => f.alive), ...G.vehicles.filter(v => v !== this && (v.team || v.cop || v.target))]) { const d = dist(t, this), q = Math.abs(angDiff(this.h, Math.atan2(t.x - this.x, t.z - this.z))); if (d < bd && q < .6) { bd = d; best = t; } } if (best) a = Math.atan2(best.x - this.x, best.z - this.z); shoot(this, a, { e: '🎆', dmg: 34, sp: 52, mine: true, y: 2.4 }); shake(.15); }
  sync(dt) {
    const g = this.g, S = this.spec; g.position.set(this.x, this.y + (S.still ? roadLift(this.x, this.z) : 0), this.z); g.rotation.y = this.h;
    if (this.type === 'train' || S.still) { if (this.type === 'train') { const l = 8, a = groundY(this.x + Math.sin(this.h) * l, this.z + Math.cos(this.h) * l, this.y), b = groundY(this.x - Math.sin(this.h) * l, this.z - Math.cos(this.h) * l, this.y); g.rotation.x = lerp(g.rotation.x, -Math.atan2(clamp(a - b, -4, 4), 2 * l), .3); } }
    else {
      const bike = this.type === 'bike'; if (bike) { const lean = clamp(-Math.atan(this.vf * this.w / 26), -.75, .75); this.roll = lerp(this.roll, this.air ? this.roll * .98 : lean, Math.min(1, dt * 7)); g.rotation.z = this.roll; } else { this.roll = this.rl; g.rotation.z = this.rl; } g.rotation.x = this.nd; this.inner.position.y = -(this.sag || 0) + (bike ? 0 : Math.sin(G.t * 38 + this.x) * (this.type === 'tuk' ? .018 : .006) * (this.ai || G.player.veh === this ? 1 : 0));
      this.wr += this.vf * dt / .62; for (const w of this.wheels) { const f = w.front, lx = w.position.x, lz = w.position.z, i = (lz > 0 ? 0 : 2) + (lx > 0 ? 1 : 0), yb = this.y - lz * this.nd + lx * (bike ? 0 : this.rl); w.position.y = w.y0 + clamp((lx ? this.gc[i] : (this.gc[i & 2] + this.gc[(i & 2) + 1]) / 2) - yb, -.32, .1); if (!(this.hand && !f && this.throttle <= 0)) w.w.rotation.x = this.wr; if (f) w.rotation.y = this.sa; }
    }
    if (this.brM) { const on = this.throttle < 0 || this.hand; this.brM.color.setHex(on ? 0xff2030 : G.env.night > .4 ? 0xb01525 : 0x5a0c12).multiplyScalar(on ? 5 : G.env.night > .4 ? 2.4 : 1); } if (this.beam) this.beam.visible = G.env.night > .25 && (this.ai || G.player.veh === this); if (this.lb) { const on = this.cop && G.heat >= 1, f = Math.sin(G.t * 14) > 0; this.lb[0].children[0].visible = !!(on && f); this.lb[1].children[0].visible = !!(on && !f); }
    if (this.pax) { seat(this.pax, this, S.pseat || S.seat || [0, 0], true); this.pax.place(dt); this.pax.show(!!S.open); this.pax.sh.visible = false; }
    if (this.drv) { seat(this.drv, this, S.seat); this.drv.place(dt); this.drv.show(true); this.drv.sh.visible = false; }
  }
}
export function collideVehicles() {
  const V = G.vehicles; for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) { const a = V[i], b = V[j], R = (a.spec.len + b.spec.len) / 2; if (a.gone || b.gone || Math.abs(a.x - b.x) > R || Math.abs(a.z - b.z) > R || Math.abs(a.y - b.y) > 4) continue; let bd = 0, nx, nz; const ea = a.spec.len / 2 - a.spec.r * .8, eb = b.spec.len / 2 - b.spec.r * .8;
    for (const p of [ea, 0, -ea]) for (const q of [eb, 0, -eb]) { const dx = b.x + Math.sin(b.h) * q - a.x - Math.sin(a.h) * p, dz = b.z + Math.cos(b.h) * q - a.z - Math.cos(a.h) * p, d = hyp(dx, dz) || .01, o = (a.spec.r + b.spec.r) * .92 - d; if (o > bd) { bd = o; nx = dx / d; nz = dz / d; } }
    if (!bd) continue; const ma = a.spec.mass, mb = b.spec.mass, t = ma + mb; a.x -= nx * bd * mb / t; a.z -= nz * bd * mb / t; b.x += nx * bd * ma / t; b.z += nz * bd * ma / t; const X = a.x + nx * a.spec.r + (b.x - a.x - nx * (a.spec.r + b.spec.r)) * .5, Z = a.z + nz * a.spec.r + (b.z - a.z - nz * (a.spec.r + b.spec.r)) * .5; const rv = -pairHit(a, b, nx, nz, X, Z); if (rv < 0) { if (rv < -6 || rv < -2.5 && (a.spec.still || b.spec.still)) { const p = -rv, x = X, z = Z, me = G.player.veh; if (p > 7 && dist(a, G.player) < 90) { dent(a, a.bodyM, x, z, p); dent(b, b.bodyM, x, z, p); } if (a === me || b === me) { const o = a === me ? b : a; o.damage(p * (o.spec.still ? 3 : 1.25) * Math.min(2.2, me.spec.mass / o.spec.mass + .5), true); me.crash(p * Math.min(1.3, o.spec.mass / me.spec.mass + .3), x, z); if (o.npc && Math.random() < .4) UI.bubble(o, pick(['අඩෝ! උඹට ඇස් පේන්නේ නැද්ද?', 'කවුද උඹට ලයිසන් දුන්නේ?!', 'මගේ බම්පරේ! මගේ ලස්සන බම්පරේ!', 'ගූගල් මැප් එකේ යන්න කිව්වා!', 'සිග්නල් දාපන් මෝඩයෝ!'])); if (o.cop) G.crime(.25); } else if (dist(a, G.player) < 50) AU.crash(.3); } }
  }
}
export const inHide = p => HIDES.find(h => hyp(p.x - h.x, p.z - h.z) < h.r);
