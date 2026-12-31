// ============ MISSION STEPS BUILT FROM REAL WORK: gather, deliver, do ============
import { UI, THREE, G, L, LOC, clamp, lerp, rand, pick, hyp, dist } from './config.js';
import { AU } from './audio.js';
import { scene, W, roadLift, groundY, isWater, nearestEdge, collide } from './world.js';
import { Char, Foe, Ped, burst, word, smokePuff } from './entities.js';
import { emojiTex, ringTex } from './sprites.js';
import { iconProp, propDone, hasProp } from './props3d.js';
import { begin, wallNear, parapet, park, besideCar, doorNear, sideSpot, nutPalm, toddyTrees, hold, unhold, Follower, drop, stopWork } from './acts.js';

let E; export const wire = e => { E = e; }; // helpers from the engine: freeSpot, setTarget, ensureRide, needVeh, inVeh, next, fail, alarm, bonus
const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const mkRing = (q, r = 5) => { const m = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: ringTex, color: 0xffd23f, transparent: true, depthWrite: false })); m.scale.set(r, 1, r); m.position.set(q.x, q.y + .42, q.z); m.renderOrder = 3; scene.add(m); return m; };
const mkIcon = ic => { const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(ic) })); e.scale.setScalar(1.3); scene.add(e); return e; };
const seaFrom = c => { let b = null; for (let i = 0; i < 24; i++) for (let r = 4; r < 90; r += 2) { const x = c.x + Math.cos(i * .2618) * r, z = c.z + Math.sin(i * .2618) * r; if (isWater(x, z, 0)) { if (!b || r < b.r) b = { r, x: c.x + Math.cos(i * .2618) * (r - 3), z: c.z + Math.sin(i * .2618) * (r - 3), wx: x + Math.cos(i * .2618) * 5, wz: z + Math.sin(i * .2618) * 5 }; break; } } return b || { x: c.x + 8, z: c.z }; };

export const getStep = {
  start(s, m) {
    const list = Array.isArray(s.at) && typeof s.at[0] === 'string', p = G.player; s.c = list ? null : E.hereOr(s.at); s.spots = []; s.got = 0; s.extra = [];
    for (let i = 0; i < s.n; i++) {
      const c0 = list ? L(s.at[i]) : s.c, off = list && !LOC[s.at[i]] ? 9 : 0, c = { x: c0.x + off, z: c0.z + off }, ic = (s.icons || [s.icon])[i % (s.icons?.length || 1)], used = s.spots; let q = null, o = { i, ic, p: 0 };
      if (s.place === 'wall') { q = wallNear(c.x, c.z, used, s.want || 1.2); if (!q) q = parapet(c.x, c.z, i); }
      else if (s.place === 'parapet') { q = parapet(c.x, c.z, i) || wallNear(c.x, c.z, used, 2.4); }
      if (q) { o.fx = new THREE.Group(); o.fx.position.set(q.wx, q.y + (s.wy || q.wy || 1.95), q.wz); o.fx.rotation.y = q.ry; scene.add(o.fx); s.extra.push(o.fx); if (q.g) { s.extra.push(q.g); q.g = undefined; } o.onWall = 1; if (s.mount && hasProp(ic)) { o.g = iconProp(ic); o.g.position.set(0, -(s.wy || 1.95) + (s.mount === 'high' ? .55 : 0), .32); o.fx.add(o.g); } }
      else if (s.place === 'car') { const v = o.car = s.oneCar && used[0] ? used[0].car : park(s.car || 'suv', c.x, c.z, i, s.carCol); q = besideCar(v, s.fwd ?? -1.6); }
      else if (s.place === 'palm') { const t = sideSpot(E.freeSpot, c, s.spread || 14, 4), T = o.tree = nutPalm(t.x, t.z); s.extra.push(T.g, ...T.nuts); q = { x: T.x - Math.cos(T.r) * 1.3, z: T.z + Math.sin(T.r) * 1.3, y: T.y, face: Math.atan2(Math.cos(T.r), -Math.sin(T.r)) }; }
      else if (s.place === 'toddy') { const T = toddyTrees(c), A = o.tree = T.A; o.tree2 = T.B; s.extra.push(A.g, T.B.g, T.rope, ...A.nuts, ...T.B.nuts); q = { x: A.x - Math.cos(A.r) * 1.3, z: A.z + Math.sin(A.r) * 1.3, y: A.y, face: Math.atan2(Math.cos(A.r), -Math.sin(A.r)) }; }
      else {
        q = s.guards ? Array.from({ length: 7 }, () => E.freeSpot(c.x, c.z, s.spread || 5, (s.spread || 5) * .5)).sort((a, b) => dist(b, p) - dist(a, p))[0] : s.at === 'here' || G.arena ? E.freeSpot(c.x, c.z, s.spread || 5, s.n > 1 ? 2.5 : 0) : sideSpot(E.freeSpot, c, s.spread || (list ? 3 : 5), s.n > 1 && !list ? 2.5 : 0); q = { ...q };
        const nk = s.npcs?.[i] || s.npc; if (nk) { o.npc = new Char(nk, q.x, q.z); if (s.seat) { const v = park(s.seat, q.x, q.z, 0); o.car = v; const b = besideCar(v, 0, v.sd, 1.2); o.npc.x = b.x; o.npc.z = b.z; q.x = b.x; q.z = b.z; q.y = b.y; } }
        else if (s.place === 'tree' || s.place === 'plant') { const g = o.g = new THREE.Mesh(s.place === 'tree' ? W.geo.tree : W.geo.banana, W.leafMat); g.castShadow = true; g.position.set(q.x, q.y - .1, q.z); g.scale.setScalar(s.place === 'tree' ? .95 : 1.05); g.rotation.y = rand(6.28); scene.add(g); s.extra.push(g); o.keep = 1; o.nuts = Array.from({ length: s.place === 'tree' ? 5 : 1 }, (_, k) => { const f = iconProp(ic), a = k * 1.26, r = s.place === 'tree' ? 1.5 : .45; f.position.set(q.x + Math.cos(a) * r, q.y + (s.place === 'tree' ? 4.1 + k % 2 * .5 : 1.75), q.z + Math.sin(a) * r); if (s.place === 'plant') f.scale.setScalar(.8); scene.add(f); s.extra.push(f); return f; }); this.front(o, q, 1.35, p); }
        else if (hasProp(ic)) { o.g = iconProp(ic); o.g.position.set(q.x, q.y + roadLift(q.x, q.z), q.z); const e = nearestEdge(q.x, q.z); o.g.rotation.y = list ? Math.atan2(e.x - q.x, e.z - q.z) : Math.atan2(p.x - q.x, p.z - q.z); if (s.size) o.g.scale.setScalar(s.size); scene.add(o.g); if (s.act && !s.run && !s.hunt) this.front(o, q, s.pole ? .7 : s.far1 || 1.45, null, o.g.rotation.y); if (s.pole) o.tree = { x: q.x, z: q.z, y: q.y }; }
      }
      Object.assign(o, { ...q, ...(o.sx !== undefined && { x: o.sx, z: o.sz, face: o.sf }) }); o.y = q.y; if (o.sx !== undefined) { o.wx = q.x; o.wz = q.z; } if (o.g && !o.onWall) o.top = Math.min(6.6, new THREE.Box3().setFromObject(o.g).max.y - q.y + .8);
      o.e = mkIcon(ic); if (o.g) o.e.scale.setScalar(.85); o.r = mkRing(o, s.act ? 3.2 : 5); s.spots.push(o); if (s.run) { o.hx = o.x; o.hz = o.z; o.a = rand(6.28); }
    }
    if (s.drop) { const D = s.drop; if (D === 'sea') s.dp = seaFrom(s.c); else if (D === 'road') { const e = nearestEdge(s.c.x, s.c.z), k = 5.5 / (e.d || 1); s.dp = { x: e.x + (s.c.x - e.x) * k, z: e.z + (s.c.z - e.z) * k }; } else if (D === 'van') { const v = park(s.dropCar || 'van', s.c.x, s.c.z, 2); s.dp = besideCar(v, -v.spec.len / 2 + .3); s.dv = v; } else s.dp = { ...L(D) }; s.dp.y = groundY(s.dp.x, s.dp.z, 0); s.dp.drop = true; }
    if (s.heat) E.setHeat(s.heat); if (list || s.c && dist(p, s.c) > 70) E.ensureRide();
    if (s.guards) for (let i = 0; i < s.guards; i++) { const c = s.c, R = s.spread || 8, A = E.freeSpot(c.x, c.z, R + 6, 6), B = E.freeSpot(c.x, c.z, R + 6, 6), f = new Foe(s.gk || 'guard', A.x, A.z, { patrol: [A, B, E.freeSpot(c.x, c.z, R + 3, 3)] }); f.onSpot = () => E.alarm(s, f); G.foes.push(f); m.foes.push(f); }
  },
  // Where to stand to work on something: on its front side, facing it
  front(o, q, r, to, ang) { let a = ang ?? Math.atan2(to.x - q.x, to.z - q.z); for (let i = 0; i < 8; i++) { const b = a + [0, .6, -.6, 1.2, -1.2, 2, -2, 3.14][i], x = q.x + Math.sin(b) * r, z = q.z + Math.cos(b) * r; if (!collide(x, z, .6, q.y) || i === 7) { o.sx = x; o.sz = z; o.sf = Math.atan2(q.x - x, q.z - z); if (i && ang !== undefined && !o.nuts) o.g.rotation.y = b; return; } } },
  update(s, m, dt) {
    const p = G.player; let best = null, bd = 1e9; const cam = G.view;
    for (const o of s.spots) {
      if (o.g?.fall && o.g.rotation.x > -1.5) { o.g.fall += dt * 6; o.g.rotation.x = Math.max(-1.5, o.g.rotation.x - o.g.fall * dt); }
      if (o.fly) { o.fly += dt; o.g.position.y += dt * (3 + o.fly * 5); o.g.position.x += Math.sin(o.a) * dt * 9; o.g.position.z += Math.cos(o.a) * dt * 9; o.g.rotation.z = Math.sin(G.t * 26) * .25; if (o.fly > 4) { o.g.visible = false; o.fly = 0; } }
      if (o.swim) { o.g.position.x += (s.dp.wx - o.g.position.x) * dt * .4; o.g.position.z += (s.dp.wz - o.g.position.z) * dt * .4; o.g.position.y = groundY(o.g.position.x, o.g.position.z, 0) < -.3 ? -.4 : groundY(o.g.position.x, o.g.position.z, 0); o.g.rotation.z = Math.sin(G.t * 9) * .12; }
      if (o.npc && !o.npc.gone && !(o.npc.rag)) { if (!G.work || G.work.o !== o || G.view) { o.npc.faceA = Math.atan2(p.x - o.npc.x, p.z - o.npc.z); o.npc.place(dt); } else if (G.work.name !== 'knock') o.npc.place(dt); }
      if (o.done || s.load) { o.r.visible = o.e.visible = false; if (o.done || o !== s.load) continue; } else if (!s.hunt) o.r.visible = o.e.visible = !cam; if (o === s.load) continue;
      if (s.run) this.run(s, o, dt, p); const d = dist(o, p); if (d < bd) { bd = d; best = o; } const y = o.y + (o.npc ? 4.1 : o.onWall ? 3.1 : o.car ? 3.6 : o.top || 1.5) + Math.sin(G.t * 3 + o.x) * .12; o.e.position.set(o.wx ?? o.x, y, o.wz ?? o.z); o.r.rotation.y += dt; if (s.hunt) { const v = d < 4.5; o.e.visible = o.r.visible = v; if (o.g && !s.lie) o.g.visible = v; }
    }
    s.count = `${s.got}/${s.n}`; s.near = null; if (G.work && !G.work.free) { p.slow = 0; return; }
    if (s.load) { p.act = p.veh ? null : 'carry'; p.slow = .8; E.setTarget(s, s.dp, 3.2); s.mini = false; if (p.veh) { s.sub = 'බහින්න. මේක අතින් ගෙනියන්න ඕන.'; return; } s.sub = s.dropText || 'එතනට ගිහින් තියපන්'; if (dist(p, s.dp) < 3.4) { s.near = s.dp; UI.prompt('E: ' + (s.dropVerb || 'තියන්න')); } return; }
    p.slow = 0; s.sub = ''; if (!best) { if ((s.w = (s.w || 0) + dt) > .5) return true; return; }
    if (s.hunt) { UI.bar('sig', s.hunt, clamp(1 - (bd - 2) / 26) * 100, '#7cf5c4'); s.bt = (s.bt || 0) - dt; if (bd < 26 && s.bt < 0) { s.bt = clamp(bd / 26, .08, 1); AU.blip(); } E.setTarget(s, s.c && dist(p, s.c) > (s.spread || 10) + 6 ? s.c : null, 6); s.mini = false; } else { E.setTarget(s, best, 2.6); s.mini = true; }
    if (s.run) return void this.runNear(s, best, bd, p, dt);
    if (s.act || s.drop) { const R = s.act === 'photo' ? 13 : s.act === 'paintcar' ? 5 : 2.4; if (bd < R) { if (p.veh) { UI.prompt('E: බහින්න'); return; } s.near = best; UI.prompt(`E: ${s.verb || 'ගන්න'}`); } return; }
    if (s.hold) { if (bd < 3.8 && !p.veh) { s.near = best; UI.prompt(`E ඔබාගෙන: ${s.verb || 'ගන්න'} ${s.icon}`, best.p / s.hold); if (G.keys.e) { best.p += dt; if (best.p >= s.hold) this.take(s, best); } else best.p = Math.max(0, best.p - dt); } } else if (bd < (p.veh ? 5 : 2.2)) this.take(s, best);
  },
  // E pressed next to something
  use(s) {
    const p = G.player, o = s.near; if (!o || G.work) return; if (o.drop) return this.put(s); if (s.act) { const cfg = { ...s.cfg }; if (s.guards) cfg.alarm = () => E.alarm(s, G.foes.find(f => f.patrol) || p); if (s.cfgs) Object.assign(cfg, s.cfgs[o.i % s.cfgs.length]); if (s.act === 'photo' && dist(o, p) < 3.5) return UI.toast('ළඟ වැඩියි! නහය විතරයි පේන්නෙ. පස්සට වෙයන්.'); if (s.act === 'photo') p.dir = Math.atan2(o.x - p.x, o.z - p.z); else if (o.npc) { const a = Math.atan2(p.x - o.npc.x, p.z - o.npc.z); o.face = a + Math.PI; o.x = o.npc.x + Math.sin(a) * 1.7; o.z = o.npc.z + Math.cos(a) * 1.7; } begin(s.act, o, cfg, () => s.drop ? this.lift(s, o) : this.take(s, o)); } else if (s.drop) begin('grab', o, {}, () => this.lift(s, o));
  },
  lift(s, o) { s.load = o; if (o.g) o.g.visible = false; hold(o.ic, true, s.liftS || .55); AU.swing(); },
  put(s) { const p = G.player, o = s.load; s.load = null; unhold(); p.act = null; p.slow = 0; o.done = true; s.got++; AU.coin(); p.punchT = .2; if (o.g) { o.g.visible = true; o.g.position.set(p.x + Math.sin(p.dir) * 1.1, p.y + 1.6, p.z + Math.cos(p.dir) * 1.1); o.g.scale.setScalar(s.size || 1); if (s.drop === 'sea') { o.swim = 1; } else if (s.drop === 'van') { o.g.visible = false; AU.door(true); } else drop(o.g, Math.sin(p.dir) * (s.fling || 1.5), Math.cos(p.dir) * (s.fling || 1.5)); } if (s.puts) { const t = s.puts[(s.got - 1) % s.puts.length]; UI.toast(t); } s.onPut?.(s); },
  take(s, o) {
    o.done = true; o.p = 0; s.got++; AU.coin(); burst(o.wx ?? o.x, o.y + 2, o.wz ?? o.z, { n: 12, c: ['#ffd23f', '#fff', '#7cf5c4'], up: 8, size: .4 }); if (o.g && !o.keep) propDone(o.g, o.ic, s.after); G.keys.e = false; if (s.topple && o.g) o.g.fall = .01;
    if (o.nuts && s.place !== 'palm') for (const n of o.nuts) s.place === 'plant' ? n.visible = false : 0;
    if (s.npcSay && o.npc) UI.bubble(o.npc, s.npcSay[o.i % s.npcSay.length], 3); if (o.npc && s.follow) { const f = new Follower(o.npc.look, o.npc.x, o.npc.z, s.got - 1); f.lines = s.follow; o.npc.remove(); o.npc = null; G.m.crew.push(f); } else if (o.npc && s.flee) { const q = new Ped(o.npc.look, o.npc.x, o.npc.z); q.panic = 9; UI.bubble(q, pick(s.flee), 2.6); o.npc.remove(); o.npc = null; G.peds.push(q); if (o.car && s.seat === 'bike') { o.car.h += .3; } } else if (o.npc && !s.npcSay && !s.act) word(o.x, o.y + 4, o.z, pick(['හරි!', 'එළ!', 'ෂා!']));
  },
  run(s, o, dt, p) {
    const d = dist(o, p), g = o.g; if (o.fly) return; let sp = 0; if (s.run === 'crab') { const R = (s.spread || 15) * 1.3; if (d < 7 && !p.veh) { const a = Math.atan2(o.x - p.x, o.z - p.z) + Math.sin(G.t * 3 + o.hx) * .9; o.a = a; sp = 6.8; } else if ((o.w = (o.w || 0) - dt) < 0) { o.w = rand(1, 3); o.a = rand(6.28); o.st = Math.random() < .5; } else sp = o.st ? 1.2 : 0; if (hyp(o.x - o.hx, o.z - o.hz) > R) o.a = Math.atan2(o.hx - o.x, o.hz - o.z); } else { if (d < 8 && !p.veh) { o.a = Math.atan2(o.x - p.x, o.z - p.z); sp = 4.6; } else if ((o.w = (o.w || 0) - dt) < 0) { o.w = rand(1.5, 4); o.a = rand(6.28); o.st = Math.random() < .4; } else sp = o.st ? 1 : 0; }
    const x = o.x + Math.sin(o.a) * sp * dt, z = o.z + Math.cos(o.a) * sp * dt; if (!collide(x, z, .5, o.y) && !isWater(x, z, 0)) { o.x = x; o.z = z; } else o.a += 1.7 + rand(.5); o.y = groundY(o.x, o.z, 1); if (g) { g.position.set(o.x, o.y + roadLift(o.x, o.z) + Math.abs(Math.sin(G.t * 16)) * (sp > 2 ? .09 : 0), o.z); g.rotation.y = o.a + (s.run === 'crab' ? Math.PI / 2 : 0); } o.r.position.set(o.x, o.y + .42, o.z);
  },
  runNear(s, o, d, p, dt) { if (s.run === 'crab') { if (d < 1.7 && !p.veh) { p.punchT = .2; if (Math.random() < .25 && !o.nip) { o.nip = 1; UI.toast('අම්මෝ! ඇඟිල්ල මිරිකුවා!'); AU.hurt(); UI.hurt(); p.hp = Math.max(10, p.hp - 5); o.a = p.dir; o.x += Math.sin(p.dir) * 2; o.z += Math.cos(p.dir) * 2; return; } this.take(s, o); } else if (d < 9) UI.prompt('SHIFT: දුවලා අල්ලපන්!'); return; }
    if (d < 7 && !p.veh) { o.push = (o.push || 0) + dt * (G.keys.e ? 1 : .22); UI.prompt('E ඔබාගෙන: හූඌඌ කියාගෙන පස්සෙන් පන්නපන්!', o.push / 1.6); if (G.keys.e && Math.random() < dt * 2.4) { word(p.x, p.y + 4, p.z, pick(['හූඌඌ!', 'හූෂ්!', 'පලයන්!'])); AU.horn(true); } if (o.push > 1.6) { o.fly = .01; const g = o.g; o.g = null; this.take(s, o); o.g = g; UI.toast(pick(['ෆ්ලයිට් PK-01 ගුවන්ගත විය.', 'මොනරා: "සේවාව හොඳ නෑ. තරු එකයි."', 'ගමන් මලු නැතුව ගියා.'])); } } else o.push = Math.max(0, (o.push || 0) - dt); },
  end(s) { const p = G.player; s.spots.forEach(o => { scene.remove(o.e, o.r); if (o.g && !o.onWall) s.leave ? G.m?.junk.push(o.g) : scene.remove(o.g); o.npc?.remove(); }); for (const g of s.extra) s.leave || s.place === 'wall' || s.place === 'parapet' ? G.m?.junk.push(g) : scene.remove(g); unhold(); p.slow = 0; p.act = null; },
};

// ---------- Deliveries: pick it up, keep it hot, find the door, hand it over ----------
export const deliverStep = {
  start(s, m) {
    s.k = 0; s.heat = 100; s.spill = 100; s.A = []; s.got = 0; s.E = []; const used = []; s.box = null; const lk = s.looks || ['civ7', 'civ0', 'civ9', 'civ3', 'civ14', 'civ1'];
    s.to.forEach((k, i) => { const c = L(k); let q = s.mode === 'toss' || s.mode === 'desk' ? null : doorNear(c.x, c.z, used, 5); if (!q) { q = sideSpot(E.freeSpot, c, 4, 1.5); q = { ...q, face: 0 }; if (s.mode !== 'toss' && s.mode !== 'desk') q.door = { x: q.x, z: q.z + 1.4, nx: 0, nz: -1 }, q.face = 0; } used.push({ wx: q.wx ?? q.x, wz: q.wz ?? q.z }); const o = { ...q, i, y: groundY(q.x, q.z, 0) }; if (s.mode === 'toss') { o.G = [0, 1, 2].map(j => { const c = new Char(lk[(i * 3 + j) % lk.length], q.x + (j - 1) * 1.3, q.z + (j % 2) * .9); c.act = j === 1 ? 'wave' : null; return c; }); } if (s.mode === 'desk') { o.npc = new Char(lk[i % lk.length], q.x, q.z); if (s.sleep) o.npc.act = 'lotus'; } s.A.push(o); });
    if (s.shop) { const c = L(s.shop), q = sideSpot(E.freeSpot, c, 3, 0), g = iconProp(s.bench || '🍳'), n = s.chef ? new Char(s.chef, q.x, q.z - 1.05) : null; g.position.set(q.x, q.y + roadLift(q.x, q.z), q.z); scene.add(g); s.E.push(g); if (n) { n.faceA = 0; n.yaw = 0; } s.S = { ...q, z: q.z + 1.35, wx: q.x, wz: q.z, face: Math.PI, npc: n, chef: 1 }; s.st = 0; } else s.st = 1;
    s.ring = mkRing(s.S || s.A[0], 3.2); s.ic = mkIcon(s.icon); if (s.veh) E.needVeh(s, s.veh); else E.ensureRide(); s.crash = pw => { if (s.st) { s.spill -= Math.max(0, pw - 4) * (s.frag || 1.1); if (pw > 7) UI.toast(pick(s.oops || ['අයියෝ! පාර්සලේ පෙරළුණා!', 'හොදි ටික සීට් එකේ!'])); if (s.spill <= 0) E.fail(s.lost || 'පාර්සලේ දැන් පාරේ. බල්ලො ස්තූතියි කියනවා.'); } };
    s.space = () => { const p = G.player; if (s.mode !== 'toss' || p.veh !== s.v || !s.v) return false; G.keys.space = false; const o = s.A[s.k]; if (!o || s.fl) return; const d = dist(o, p); if (d > 26) return UI.toast('ළඟට යපන්. උඹ ක්‍රිකට් කාරයෙක් නෙවෙයි.'); const g = iconProp(s.icon); g.position.set(p.x, p.y + 2.4, p.z); scene.add(g); s.E.push(g); AU.swing(); s.fl = { g, t: 0, a: g.position.clone(), ok: d < 14, b: { x: o.x + (d < 14 ? 0 : rand(-7, 7)), z: o.z + (d < 14 ? 1.4 : rand(-7, 7)) }, o }; };
  },
  update(s, m, dt) {
    const p = G.player; s.count = `${s.k}/${s.A.length}`; s.near = null; for (const o of s.A) { for (const c of o.G || []) { c.faceA = Math.atan2(p.x - c.x, p.z - c.z); c.place(dt); } if (o.npc && s.mode === 'desk') { if (!s.sleep || o.woke) o.npc.faceA = Math.atan2(p.x - o.npc.x, p.z - o.npc.z); o.npc.place(dt); } else if (o.npc && o.i < s.k) { const c = o.npc; if ((o.gt = (o.gt || 0) + dt) > 1.6 && !c.gone) { c.vx = -o.door.nx * 2; c.vz = -o.door.nz * 2; c.x += c.vx * dt; c.z += c.vz * dt; c.place(dt); if (o.gt > 2.5) { c.remove(); AU.door(true); } } else if (!c.gone) c.place(dt); } } if (s.S?.npc) { s.S.npc.act = G.work?.o === s.S ? 'type' : null; s.S.npc.place(dt); }
    if (s.fl) { const f = s.fl; f.t += dt * 1.5; const k = Math.min(1, f.t); f.g.position.set(lerp(f.a.x, f.b.x, k), lerp(f.a.y, f.o.y + .1, k) + Math.sin(k * Math.PI) * 4, lerp(f.a.z, f.b.z, k)); f.g.rotation.x = k * 6.28; if (k >= 1) { s.fl = null; AU.punch(true); burst(f.b.x, f.o.y + .5, f.b.z, { n: 10, c: ['#fff6e0', '#e8a317'], up: 5 }); if (f.ok) { for (const c of f.o.G) c.act = 'dance'; UI.bubble(f.o.G[1], pick(s.bye || ['ජය වේවා! චිකන් තියෙනවද?', 'ඡන්දෙත් දෙනවා! තව එකක් දෙනවද?', 'එන්වලප් එකත් තියෙනවා!']), 3); AU.coin(); s.k++; } else { UI.toast('වැරදුණා! බල්ලෙක්ට දානයක්. ළඟින් දාපන්.'); s.spill -= 12; if (s.spill <= 0) return E.fail('පාර්සල් ඔක්කොම පාරේ.'); } } }
    if (G.work && !G.work.free) return; const tgt = s.st ? s.A[s.k] : s.S; if (!tgt) { if ((s.w = (s.w || 0) + dt) > 1.7) return true; s.ring.visible = s.ic.visible = false; return; }
    s.ring.position.set(tgt.x, tgt.y + .42, tgt.z); s.ic.position.set(tgt.x, tgt.y + 4.2, tgt.z); const d = dist(tgt, p); E.setTarget(s, d > 3 ? tgt : null, 3);
    if (s.st) { if (s.secs) { s.heat -= dt * 100 / s.secs; UI.bar('heat', s.heatN || 'කොත්තුවේ රස්නෙ', s.heat, s.heat > 50 ? '#ff7a3a' : s.heat > 22 ? '#ffb52e' : '#5fb3d9'); if (s.heat <= 0) return E.fail(s.cold || 'කොත්තුව අයිස්ක්‍රීම් වුණා. චීස් එක දැන් ගඩොලක්.'); } UI.bar('spill', s.spillN || 'පාර්සලේ', s.spill, '#7cf5c4'); this.carry(s, p); }
    if (s.mode === 'toss') { if (!E.inVeh(s)) return; s.sub = ''; if (d < 26) UI.prompt(d < 14 ? 'SPACE: පෙට්ටිය වීසි කරපන්!' : 'තව ටිකක් ළඟට...'); return; }
    if (d < 2.6) { if (p.veh) { UI.prompt('E: බහින්න'); return; } s.near = tgt; UI.prompt('E: ' + (s.st ? s.verb || 'දොරට තට්ටු කරපන්' : s.take || 'පාර්සල් ගන්න')); } s.sub = s.st && s.addr ? s.addr[s.k] : '';
  },
  carry(s, p) { if (!s.bag) return; if (p.veh) { if (s.held) { unhold(); s.held = 0; p.act = null; } if (s.box?.parent !== p.veh.g) { s.box ||= iconProp('📦'); const b = p.veh.type === 'bike'; s.box.scale.setScalar(b ? .75 : .8); s.box.position.set(0, b ? 1.42 : 2.9, b ? -1.75 : -.6); p.veh.g.add(s.box); } } else { if (s.box?.parent) s.box.removeFromParent(); if (!s.held) { hold(s.bag, true, .8); s.held = 1; } p.act = 'carry'; } },
  use(s) {
    const o = s.near; if (!o || G.work) return; if (o === s.S) { const go = () => { s.st = 1; AU.coin(); if (s.S.npc && s.shout) UI.bubble(s.S.npc, s.shout, 3); }; return void (s.prep ? begin(s.prep, o, s.prepCfg, go) : begin('serve', o, { say: [s.shout || 'මෙන්න!'] }, go)); }
    const tip = () => { const t = Math.round((s.secs ? s.heat : 80) * s.spill / 100 * 6 / 10) * 10; m_bonus(t); UI.toast(`ටිප් එක: රු. ${t}` + (t > 400 ? ' රස්නෙයි! ලස්සනයි!' : t < 150 ? ' ...ටිකක් සීතලයි කිව්වා.' : '')); s.k++; s.held = 0; };
    if (s.mode === 'desk') { if (s.sleep) o.woke = 1; begin(s.act || 'serve', o, { ...s.cfg, say: s.bye, react: s.react }, () => { if (s.act && s.bye) UI.bubble(o.npc, s.bye[o.i % s.bye.length], 3); if (s.act) o.npc.act = s.react || 'laugh'; tip(); }); const a = Math.atan2(G.player.x - o.npc.x, G.player.z - o.npc.z); o.face = a + Math.PI; o.x = o.npc.x + Math.sin(a) * 1.7; o.z = o.npc.z + Math.cos(a) * 1.7; return; }
    unhold(); begin('knock', o, { look: (s.looks || [])[o.i], ask: s.ask, bye: s.byes?.[o.i], pass: () => { s.held = 1; }, wrong: () => { s.heat -= 3; } }, () => { s.held = 0; tip(); });
  },
  end(s) { unhold(); G.player.act = null; s.box?.removeFromParent(); s.ring && scene.remove(s.ring, s.ic); s.E.forEach(g => scene.remove(g)); s.S?.npc?.remove(); for (const o of s.A) { o.npc && !o.npc.gone && o.npc.remove(); o.G?.forEach(c => c.remove()); } },
};
const m_bonus = n => { if (G.m) G.m.bonus += n; };

// ---------- One piece of work right here, right now ----------
export const actStep = {
  start(s) { const p = G.player; s.o = { x: p.x, z: p.z, y: p.y, face: p.dir, i: 0 }; if (s.push) { const v = park('bus', p.x, p.z, 0); s.v0 = v; const b = v.spec.len / 2 + .9; s.o = { x: v.x - Math.sin(v.h) * b, z: v.z - Math.cos(v.h) * b, y: p.y, face: v.h, i: 0 }; } if (s.car) { const q = sideSpot(E.freeSpot, p, 5, 2), v = park(s.car, q.x, q.z, 0), b = besideCar(v, 0); s.v0 = v; s.o = { ...b, i: 0, car: v }; } s.go = () => begin(s.act, s.o, { ...s.cfg, ...(s.push && { on: k => { const v = s.v0, q = k * .05; v.x += Math.sin(v.h) * q; v.z += Math.cos(v.h) * q; s.o.x += Math.sin(v.h) * q; s.o.z += Math.cos(v.h) * q; } }) }, () => { s.ok = true; }); },
  update(s) { if (s.ok) { if (s.v0) AU.horn(); return true; } if (G.work) return; const p = G.player, d = dist(p, s.o); if (p.veh) return UI.prompt('E: බහින්න'); E.setTarget(s, d > 3 ? s.o : null, 3); if (!s.tried && d < 5) { s.tried = 1; s.go(); } else if (d < 3.2) { s.near = s.o; UI.prompt('E: ආයෙ පටන් ගන්න'); } },
  use(s) { s.near = null; s.go(); }, end(s) { stopWork(false); },
};
