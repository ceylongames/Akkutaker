// ============ CUTSCENES: actors, staging, film cameras, narrated shots ============
import { EN } from './si.js';
import { UI, THREE, G, L, clamp, lerp, rand, hyp, dist, angDiff } from './config.js';
import { AU } from './audio.js';
import { scene, W, groundY, terrainH, collide, solidAt, isWater, roadGap, roadLift } from './world.js';
import { Char } from './entities.js';
import { iconProp, bathTable } from './props3d.js';

let S = null, seq = 0; // the running scene
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), isMe = w => w === 'akkuwa' || w === 'akuteka';
const HOME = { nisansala: 'campus', tharindu: 'mill', amma: 'home', rosky: 'office', police: 'police', samare: 'pond', chichi: 'chichi', thero: 'thero', dev: 'incubator', namal: 'race' };
G.actors = [];

// ---------- Actors ----------
export class Actor extends Char {
  constructor(look, x, z, o) { super(look, x, z, o); G.actors.push(this); }
  think(dt) { drive(this, dt); if (this.leaving && ((this.leaving += dt) > 9 || !this.goal || dist(this, G.player) > 34) || !S && dist(this, G.player) > 90) this.remove(); }
  remove() { super.remove(); this.held && (this.held = null); }
}
function drive(c, dt) {
  c.vx = c.vz = 0; if (c.goal) { const dx = c.goal.x - c.x, dz = c.goal.z - c.z, d = hyp(dx, dz), sp = c.goal.sp || 5.2; if (d < .3) { c.goal = null; c.stk = 0; } else { c.vx = dx / d * Math.min(sp, d * 6 + 1); c.vz = dz / d * Math.min(sp, d * 6 + 1); const ox = c.x, oz = c.z; c.faceA = undefined; if (!c.stool) c.step(dt); if (hyp(c.x - ox, c.z - oz) < sp * dt * .3 && (c.stk = (c.stk || 0) + dt) > .5) { if (c.leaving) c.remove(); else { c.x = c.goal.x; c.z = c.goal.z; } c.goal = null; c.stk = 0; } } }
  if (c.gone) return; if (!c.goal && c.look2 && !c.look2.gone) c.faceA = Math.atan2(c.look2.x - c.x, c.look2.z - c.z); c.place(dt);
}
const me = () => G.player;
const eye = c => c.y + roadLift(c.x, c.z) + 2.62 * c.scale - (c.stool ? .52 : 0) - (c.act === 'kneel' ? .75 : 0);

// ---------- Staging ----------
const open = (x, z, y, pad = .8) => !solidAt(x, z, y + 1.6, pad) && !isWater(x, z, 9) && Math.abs(groundY(x, z, y + 1) - y) < 2.2;
function stage() {
  const p = me(), m = G.m; if (p.veh) { if (m) m.reVeh = p.veh; p.veh.vx = p.veh.vz = p.veh.w = 0; p.exit(true); }
  if (!G.arena && p.x < 20000 && roadGap(p.x, p.z) < 8.4) { let best = null, bs = 1e9; for (let r = 2; r < 24; r += 2.5) for (let i = 0; i < 14; i++) { const x = p.x + Math.cos(i * .449) * r, z = p.z + Math.sin(i * .449) * r; if (roadGap(x, z) < 8.6 || collide(x, z, 1.3, p.y) || !open(x, z, p.y)) continue; let c = 0; for (let k = 0; k < 8; k++) if (!open(x + Math.cos(k * .785) * 4.5, z + Math.sin(k * .785) * 4.5, p.y)) c += 5; if (r + c < bs) { bs = r + c; best = { x, z }; } } if (best) { p.x = best.x; p.z = best.z; p.y = groundY(p.x, p.z, p.y); } }
  let ba = p.dir, bs = -1e9; for (let i = 0; i < 16; i++) { const a = p.dir + i * .3927, s = Math.sin(a), c = Math.cos(a); let k = -Math.abs(angDiff(p.dir, a)) * .35; for (const [f, w, v] of [[3.1, 0, 5], [6, 0, 2], [11, 0, 2], [1.6, 6, 2], [1.6, -6, 2], [-2, 0, 2], [3, 2.4, 2], [3, -2.4, 2]]) if (open(p.x + s * f + c * w, p.z + c * f - s * w, p.y)) k += v; for (const v of G.vehicles) if (!v.gone && hyp(v.x - p.x - s * 3, v.z - p.z - c * 3) < v.spec.len / 2 + 1.2) k -= 6; if (G.arena) k += Math.abs(c) * 6; if (k > bs) { bs = k; ba = a; } }
  S = { cast: {}, n: 0, line: 0, ang: ba, t: 0, side: Math.random() < .5 ? 1 : -1, tmp: [], id: ++seq }; p.act = null; p.look2 = null; p.dir = ba; p.vx = p.vz = 0; document.body.classList.add('cine');
}
const slot = i => { const a = S.ang + [0, .72, -.72, 1.35, -1.35, 1.9][i % 6], p = me(), r = i ? 3.4 : 3; return { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r, a }; };
function cast(who) {
  if (isMe(who)) return me(); let c = S.cast[who]; if (c && !c.gone) return c; const m = G.m, i = S.n++, q = slot(i), p = me();
  c = m?.crew.find(a => a.look === who) || G.foes.find(f => f.look === who && f.alive && !f.cop && dist(f, p) < 26) || G.actors.find(a => a.look === who && !a.gone && dist(a, p) < 22);
  const down = !c && m?.foes.some(f => f.look === who && !f.alive);
  if (c) { c.leaving = 0; if (dist(c, p) > 5.5 || dist(c, p) < 1.6) c.goal = { x: q.x, z: q.z }; } else { let far = 10; while (far > 0 && !open(q.x + Math.sin(q.a) * far, q.z + Math.cos(q.a) * far, p.y, 1)) far -= 2; if (G.fast || down) far = 0; c = new Actor(who, q.x + Math.sin(q.a) * far, q.z + Math.cos(q.a) * far, { y: p.y }); c.yaw = q.a + Math.PI; if (far > 0) c.goal = { x: q.x, z: q.z, sp: 5.4 }; if (down) c.hold = 'kneel'; }
  c.look2 = p; c.casting = S.id; return S.cast[who] = c;
}
export const inScene = c => S && c.casting === S.id;

// ---------- Cameras: each shot is a function so it tracks people who are still walking ----------
const clear = (a, b) => { const d = a.distanceTo(b), n = Math.ceil(d / .35); for (let i = 1; i <= n; i++) { const t = i / n; if (solidAt(lerp(a.x, b.x, t), lerp(a.z, b.z, t), lerp(a.y, b.y, t), .3, true)) return false; } return b.y > groundY(b.x, b.z, b.y) + .5; };
function frame(sp, li, kind) {
  const mk = (k, sd, w = .45) => () => { const ax = sp.goal && k !== 'two' ? sp.goal.x : sp.x, az = sp.goal && k !== 'two' ? sp.goal.z : sp.z, a = Math.atan2(li.x - ax, li.z - az), d = hyp(li.x - ax, li.z - az) || 3, push = 1 - Math.min(.12, S.t * .014), e = eye(sp), l = eye(li);
    if (k === 'ots') { const r = a + Math.PI / 2 * sd; return [V(li.x + Math.sin(a) * 1.35 + Math.sin(r) * .95, l + .22, li.z + Math.cos(a) * 1.35 + Math.cos(r) * .95), V(ax, e - .28, az), 40 * push]; }
    if (k === 'two') { const mx = (li.x + ax) / 2, mz = (li.z + az) / 2, r = a + Math.PI / 2 * sd, D = Math.min(9, 3.6 + d * .75) * push; return [V(mx + Math.sin(r) * D, Math.max(e, l) + .3, mz + Math.cos(r) * D), V(mx, (e + l) / 2 - .65, mz), 44]; }
    const r = a + w * sd, D = 2.7 * push * sp.scale; return [V(ax + Math.sin(r) * D, e + .02, az + Math.cos(r) * D), V(ax, e - .13, az), 36]; };
  const list = kind === 'two' ? [mk('two', S.side), mk('two', -S.side), mk('ots', S.side)] : kind === 'ots' ? [mk('ots', S.side), mk('ots', -S.side)] : []; for (const w of [.45, .9, 1.4, 2]) for (const s of [S.side, -S.side]) list.push(mk('cu', s, w));
  for (const f of list) { const [p, l] = f(); if (clear(l, p)) return f; } return list[list.length - 1];
}
const shot = f => { S.f = f; S.t = 0; };

// ---------- Acting ----------
const gesture = (t, who) => who === 'akuteka' ? 'still' : /haha|hehe|\*laugh/i.test(t) ? 'laugh' : /\*sob|\*cry|aligning|useful brother/i.test(t) ? 'talk' : /^(ado|hello|hey|akkuwaa|you came)/i.test(t) ? 'wave' : /^\(/.test(t) ? 'think' : /^\.{3}/.test(t) ? null : t.replace(/[^A-Z]/g, '').length > t.length * .3 ? 'angry' : /\?$/.test(t) ? 'shrug' : /!$/.test(t) && Math.random() < .5 ? 'point' : 'talk';
UI.onLine = (who, text, remote) => {
  if (!S) return; for (const c of [...Object.values(S.cast), me()]) { c.act = c.hold || null; c.talk = false; } S.sp = null; if (who === 'narr') return; S.line++;
  const phone = remote || /^\*ෆෝන් එකෙන්/.test(text), voice = /^\*(පඳුර අස්සෙන්|ලවුඩ්ස්පීකරෙන්)/.test(text) || who === 'phone';
  if (phone && !isMe(who)) { const c = caller(who); c.talk = true; S.sp = c; if (c.shot) shot(c.shot); return; }
  if (voice) { const o = Object.values(S.cast)[0]; if (o) shot(frame(me(), o, 'cu')); else solo(); return; }
  const sp = cast(who); S.sp = sp; sp.talk = true; const others = Object.values(S.cast).filter(c => c !== sp && c !== me()), li = isMe(who) ? S.last || others[0] : me(); if (!isMe(who)) S.last = sp;
  if (!sp.hold) sp.act = gesture(EN[text] || text, who); if (isMe(who) && who !== me().look && (who === 'akkuwa' || G.save.akuteka)) { S.aura ??= !!me().aura; me().setAura(who === 'akuteka', true); }
  if (!li || li.gone) return solo(); sp.look2 = li; for (const c of [...others, me()]) if (c !== sp) c.look2 = sp; shot(frame(sp, li, S.line === 1 || S.line % 6 === 0 ? 'two' : S.line % 3 === 0 ? 'cu' : 'ots'));
};
function solo() { const p = me(), q = { x: p.x + Math.sin(S.ang) * 3, z: p.z + Math.cos(S.ang) * 3, y: p.y, scale: 1 }; p.look2 = q; shot(frame(p, q, 'cu')); }
// The other end of a phone call gets its own location and shot
function caller(who) { S.rem ||= {}; if (S.rem[who]) return S.rem[who]; const h = L(HOME[who] || 'market'); let q = h; for (let i = 0; i < 40; i++) { const a = i * 2.4, x = h.x + Math.cos(a) * i * .4, z = h.z + Math.sin(a) * i * .4, y = groundY(x, z, 0); if (!collide(x, z, 1.4, y) && !isWater(x, z, 0) && roadGap(x, z) > 8.6 && dist({ x, z }, me()) > 25) { q = { x, z }; break; } } const c = new Actor(who, q.x, q.z); c.hold = c.act = 'phone'; hold(c, '📱'); c.tmp = true; S.tmp.push(c); const tm = {}; for (let i = 0; i < 12 && !tm.f; i++) { const a = i * .55; tm.a = a; const f = () => [V(c.x + Math.sin(a) * 3.5, eye(c) + .1, c.z + Math.cos(a) * 3.5), V(c.x, eye(c) - .3, c.z), 38 * (1 - Math.min(.1, S.t * .012))], [p, l] = f(); if (clear(l, p)) tm.f = f; } c.shot = tm.f; c.yaw = tm.a; c.faceA = tm.a + .25; return S.rem[who] = c; }

// ---------- Stage directions: "@who:act", "@bath:nisansala", "@shot:3", "@title:2" ... return how long to hold ----------
UI.onAct = l => {
  const i = l.indexOf(':'), w = l.slice(0, i), a = l.slice(i + 1);
  if (w === 'title') { UI.chapterCard(+a); return 3.4; } if (w === 'sfx') { AU[a]?.(); return .05; } if (w === 'hour') { G.hour = +a; G.envSnap = 3; return .05; } if (w === 'music') { if (G.m) G.m.music = a || null; return .05; }
  if (w === 'shot') { play(S.shots[+a]); return .05; } if (!S) return .05;
  if (w === 'wide') { const o = Object.values(S.cast)[0]; if (o) shot(frame(o, me(), 'two')); return +a || 1; }
  if (w === 'bath') { bath(a); return 3.2; } if (w === 'unbath') { unbath(); return .3; }
  if (w === 'prop') { const [k, ic] = a.split(','), c = cast(k); hold(c, ic); return .05; }
  if (w === 'join') { const [k, o] = a.split(','), c = cast(k), t = cast(o), r = S.ang + Math.PI / 2, tx = (t.goal || t).x, tz = (t.goal || t).z; c.goal = { x: tx + Math.sin(r) * 1.25, z: tz + Math.cos(r) * 1.25 }; return .6; }
  const c = cast(w), keep = a[0] === '+', k = a.replace('+', ''); if (k === 'enter') { S.line = 1; S.sp = c; shot(frame(c, me(), 'two')); return c.goal ? 1.7 : .4; }
  if (k === 'leave') { leave(c); delete S.cast[w]; if (S.last === c) S.last = null; shot(frame(me(), c, 'ots')); return 1.8; }
  c.act = k; if (keep) c.hold = k; else if (k === 'free') { c.hold = c.act = null; return .05; } const li = c === me() ? S.last || Object.values(S.cast)[0] : me(); if (li) shot(frame(c, li, S.line++ % 2 ? 'ots' : 'cu')); return 1.7;
};
function hold(c, ic) { const f = c.model.hands?.[1]; if (c.model.skin) c.model.skin.kids = null; if (!f) return; if (c.held) f.remove(c.held); c.held = null; if (!ic) return; const g = iconProp(ic); if (ic === '📱') { g.scale.setScalar(.3); g.position.set(-.052, -.72, .01); g.rotation.y = -Math.PI / 2; } else { g.scale.setScalar(.42); g.position.set(0, -.62, .1); } f.add(g); c.held = g; }
function leave(c) { const p = me(), a = Math.atan2(c.x - p.x, c.z - p.z); let b = a; for (const k of [0, .6, -.6, 1.2, -1.2, 1.8, -1.8]) if (open(c.x + Math.sin(a + k) * 6, c.z + Math.cos(a + k) * 6, p.y) && open(c.x + Math.sin(a + k) * 13, c.z + Math.cos(a + k) * 13, p.y)) { b = a + k; break; } c.hold = c.act = null; c.talk = false; c.look2 = null; c.leaving = .01; c.goal = { x: c.x + Math.sin(b) * 26, z: c.z + Math.cos(b) * 26, sp: 5.5 }; }
function bath(who) { const c = cast(who), p = me(), r = S.ang, mx = p.x + Math.sin(r) * 1.5, mz = p.z + Math.cos(r) * 1.5, t = bathTable(); t.position.set(mx, groundY(mx, mz, p.y) + roadLift(mx, mz), mz); t.rotation.y = r; scene.add(t); S.table = t; S.back = [p.x, p.z]; const put = (q, s) => { q.x = mx + Math.sin(r) * s; q.z = mz + Math.cos(r) * s; q.goal = null; q.stool = true; q.sit = 'pax'; q.hold = q.act = 'eat'; q.faceA = q.yaw = r + (s > 0 ? Math.PI : 0); }; put(c, 1.25); put(p, -1.25); S.last = c; S.line = 3; c.look2 = p; p.look2 = c; shot(frame(c, p, 'two')); }
function unbath() { if (!S?.table) return; scene.remove(S.table); S.table = null; for (const c of [...Object.values(S.cast), me()]) { if (c.stool) { c.stool = false; c.sit = null; c.hold = c.act = null; } } }

// ---------- Narrated montage shots ----------
function play(d) {
  for (const c of S.tmp) c.remove(); S.tmp = []; const o = L(d.at), x = o.x + (d.dx || 0), z = o.z + (d.dz || 0), y = groundY(x, z, d.high ? 99 : 0); if (d.hour !== undefined) { G.hour = d.hour; G.envSnap = 3; } G.rainT = d.rain || 0; if (d.rain) G.rain = d.rain;
  for (const [look, cx, cz, deg, act, q] of d.cast || []) { const c = new Actor(look, x + cx, z + cz, { y: groundY(x + cx, z + cz, d.high ? 99 : 0) }); c.faceA = c.yaw = deg * Math.PI / 180; c.hold = c.act = act || null; c.tmp = true; if (act === 'phone') hold(c, '📱'); if (q?.stool) { c.stool = true; c.sit = 'pax'; } if (q?.go) c.goal = { x: c.x + q.go[0], z: c.z + q.go[1], sp: q.sp || 3 }; if (q?.prop) hold(c, q.prop); S.tmp.push(c); }
  if (d.table) { const t = bathTable(); t.position.set(x, y + roadLift(x, z), z); t.rotation.y = d.table === true ? 0 : d.table; scene.add(t); S.tmp.push({ remove: () => scene.remove(t) }); }
  let A = d.a || 0; const at = V(x, y + (d.lh ?? 2.2), z), pos = a => V(x + Math.sin(a) * d.d, y + d.h, z + Math.cos(a) * d.d); const orb = d.orb ?? .05, zoom = d.zoom ?? -.02, who = S.tmp.filter(c => c.model), hd = who.map(c => V(c.x + (c.goal ? c.goal.x - c.x : 0) * .4, eye(c) - .2, c.z + (c.goal ? c.goal.z - c.z : 0) * .4));
  // Pick the bearing nearest the planned one where nothing blocks the view and nobody hides anybody
  let ba = A, bc = 1e9; for (let i = 0; i < 21; i++) { const k = Math.ceil(i / 2) * .3 * (i % 2 ? 1 : -1), p = pos(A + k), e = pos(A + k + orb * 6); let c = Math.abs(k) * .8 + (clear(at, p) ? 0 : 9) + (clear(at, e) ? 0 : 5); hd.forEach((h, n) => { if (!clear(h, p)) c += 6; const v = V().copy(h).sub(p), l = v.length(); v.normalize(); const cd = who[n].faceA - Math.atan2(p.x - h.x, p.z - h.z); if (!d.fix) c += (1 - Math.cos(cd)) * .5; hd.forEach((g, m) => { if (m === n) return; const w = V().copy(g).sub(p), t = w.dot(v); if (t < l && t > 0 && w.sub(V().copy(v).multiplyScalar(t)).length() < .75) c += 3; }); }); if (c < bc) { bc = c; ba = A + k; } } A = ba;
  S.sp = { x, y, z, scale: 1 }; shot(() => { const p = pos(A + S.t * orb); p.lerp(at, clamp(-zoom * S.t, -.4, .5)); p.y = Math.max(p.y, groundY(p.x, p.z, p.y) + .7); return [p, at, d.fov || 45]; });
}

// ---------- API ----------
// Speak a list of lines on stage. The scene stays up until sceneEnd(), so choices and calls can continue it.
export function perform(lines, cb, shots) { if (!S) stage(); if (shots) S.shots = shots; UI.talk(lines, cb); }
export function montage(shots, lines, cb) { S = { cast: {}, n: 0, line: 0, ang: 0, t: 0, side: 1, tmp: [], shots, id: ++seq, film: true }; me().model.root.visible = false; document.body.classList.add('cine'); UI.talk(lines, () => { sceneEnd(); cb(); }); }
export function sceneChoice(who) { if (!S) stage(); if (!isMe(who)) { const c = cast(who); c.look2 = me(); me().look2 = c; S.last = c; S.sp = c; c.act = c.hold || 'talk'; shot(frame(c, me(), 'ots')); } }
export function sceneCall() { if (!S) stage(); me().hold = me().act = 'phone'; hold(me(), '📱'); solo(); }
export function hangUp() { if (!S) return; me().hold = me().act = null; hold(me(), null); }
export function sceneEnd(stay) {
  if (!S) return; unbath(); me().light.color.setHex(0x9d4edd); me().light.intensity = 0; const s = S; S = null; if (s.film) me().model.root.visible = true; for (const c of s.tmp) c.remove(); for (const k in s.rem) s.rem[k].remove(); const p = me(); for (const c of Object.values(s.cast)) { c.act = c.hold = null; c.talk = false; c.look2 = null; c.casting = 0; if (c instanceof Actor && !c.gone) stay ? c.remove() : leave(c); } if (p) { hold(p, null); p.act = p.hold = p.look2 = p.goal = null; p.talk = p.stool = false; if (s.aura !== undefined) p.setAura(s.aura, true); G.camYaw = p.dir = s.ang || p.dir; } G.camSnap = true; document.body.classList.remove('cine');
}
export function sceneTick(dt) {
  for (const a of G.actors) if (!a.gone) a.think(dt); G.actors = G.actors.filter(a => !a.gone); if (!S) return; S.t += dt; if (S.film) me().model.root.visible = false; const d = UI.lineBusy; for (const c of [...Object.values(S.cast), ...S.tmp, me()]) if (c.talk && !d) c.talk = false;
  for (const c of Object.values(S.cast)) if (!(c instanceof Actor)) drive(c, dt); const p = me(); if (G.mode !== 'play') return; if (p.look2 && !p.veh) { if (!p.stool) p.dir = Math.atan2(p.look2.x - p.x, p.look2.z - p.z); }
}
export function sceneCam(cam) { const gs = W.grass.userData.U.uS.value; if (!S?.f) { gs.z = 0; return false; } const [p, l, f] = S.f(); cam.position.copy(p); cam.lookAt(l); if (Math.abs(cam.fov - f) > .05) { cam.fov = f; cam.updateProjectionMatrix(); } G.focus.set(l.x, l.y, l.z); gs.set(lerp(l.x, p.x, .35), lerp(l.z, p.z, .35), 9.5); const K = me().light, dx = l.x - p.x, dz = l.z - p.z, d = hyp(dx, dz) || 1; K.color.setHex(0xffe0c0); K.intensity = lerp(5, 15, G.env.night) * clamp(d / 3, .8, 2.6); K.position.set(p.x - dz / d * 1.5, p.y + 1.1, p.z + dx / d * 1.5); G.camYaw = Math.atan2(l.x - p.x, l.z - p.z); return true; }
UI.sceneAbort = () => { if (S) sceneEnd(true); };
G.sceneOn = () => !!S;
