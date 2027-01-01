// ============ AI: driving, traffic, police, pedestrians, wanted level ============
import { coast } from './lanka.js';
import { URBAN, UI, G, clamp, rand, pick, hyp, dist, angDiff, stars, OPT } from './config.js';
import { edgesNear, nodes, edges, nearestEdge, route, losClear, terrainH, isWater, collide, groundY } from './world.js';
import { Vehicle, Ped, Foe, inHide, SPEC, someone } from './entities.js';
import { AU } from './audio.js';
import { policeTactics, heliSees } from './guns.js';

export function driveTo(v, x, z, sp, dt, next) {
  if (v.rev > 0) { v.rev -= dt; v.throttle = -1; v.steer = v.revS; return; }
  const d = angDiff(v.h, Math.atan2(x - v.x, z - v.z)); v.steer = clamp(d * 2.6, -1, 1); let want = sp * clamp(1.15 - Math.abs(d) * .85, .22, 1); if (next) { const dd = hyp(x - v.x, z - v.z), tn = Math.abs(angDiff(Math.atan2(x - v.x, z - v.z), Math.atan2(next.x - x, next.z - z))); if (tn > .35) want = Math.min(want, Math.sqrt((tn > 1.1 ? 15 : tn > .7 ? 20 : 30) ** 2 + 2 * 22 * Math.max(0, dd - 12))); } if (Math.abs(v.slip) > 6) want *= .8; v.throttle = v.vf < want - 1 ? 1 : v.vf > want + 3 ? -.8 : .15; v.hand = false;
  if (Math.abs(v.vf) < 1.6) { v.stk = (v.stk || 0) + dt; if (v.stk > 1.3) { v.stk = 0; v.rev = 1.1; v.revS = -Math.sign(d || 1); } } else v.stk = 0;
}
const lane = (a, b, s, off = 3) => { const A = nodes[a], B = nodes[b], l = hyp(B.x - A.x, B.z - A.z), dx = (B.x - A.x) / l, dz = (B.z - A.z) / l; return { x: A.x + dx * s + dz * off, z: A.z + dz * s - dx * off, l, h: Math.atan2(dx, dz) }; }; // +left of travel: Sri Lanka drives on the left
function traffic(v, dt) {
  const q = v.ai, A = nodes[q.a], B = nodes[q.b]; let L = lane(q.a, q.b, 0), s = ((v.x - A.x) * (B.x - A.x) + (v.z - A.z) * (B.z - A.z)) / L.l;
  if (s > L.l - 8) { const o = B.out.map(e => e[0]).filter(i => i !== q.a); const n = o.length ? pick(o) : q.a; q.a = q.b; q.b = n; s = 0; L = lane(q.a, q.b, 0); }
  const t = lane(q.a, q.b, clamp(s + 9, 4, L.l)); let sp = q.sp; if (!q.flee && !q.wild) { const fx = Math.sin(v.h), fz = Math.cos(v.h), look = 7 + v.vf * .45 + v.spec.len / 2; const ahead = o => { const dx = o.x - v.x, dz = o.z - v.z, f = dx * fx + dz * fz; return f > 0 && f < look && Math.abs(dx * fz - dz * fx) < 2.7; }; let block = !G.player.veh && ahead(G.player); if (!block) for (const o of G.actors) if (ahead(o)) { block = true; break; } if (!block) for (const o of G.peds) if (!(o.dg > G.t) && Math.abs(o.x - v.x) < 14 && Math.abs(o.z - v.z) < 14 && ahead(o)) { block = true; break; } if (!block) for (const o of G.vehicles) if (o !== v && ahead(o)) { block = true; break; } if (block) { q.wait = (q.wait || 0) + dt; if (q.wait > 1.5 && Math.random() < dt * .6 && dist(v, G.player) < 45) AU.horn(v.type === 'tuk'); if (q.wait < 7) { v.throttle = v.vf > 1 ? -1 : 0; v.hand = v.vf < 1; v.steer = 0; v.stk = 0; return; } if (q.wait > 9) q.wait = 0; } else q.wait = 0; }
  driveTo(v, t.x, t.z, sp, dt);
}
function chase(v, dt) {
  // Police only know where they last saw you; raiders always know.
  const me = G.player, p = v.cop && !G.seen && G.ls ? G.ls : me, d = dist(v, p), q = v.ai; let tx = p.x, tz = p.z; if (d > 38 || !losClear(v.x, v.z, p.x, p.z)) { q.t = (q.t || 0) - dt; if (q.t <= 0 || !q.path) { q.t = 1.3; q.path = route(v.x, v.z, p.x, p.z); q.i = 1; } while (q.i < q.path.length - 1 && hyp(q.path[q.i].x - v.x, q.path[q.i].z - v.z) < 11) q.i++; const w = q.path[q.i] || p; tx = w.x; tz = w.z; } else if (p.veh) { const l = clamp(d / 40, 0, .7); tx += p.veh.vx * l; tz += p.veh.vz * l; }
  if (p === G.ls ? d < 9 : !p.veh && d < 13) { v.throttle = 0; v.hand = true; v.steer = 0; return; } driveTo(v, tx, tz, v.spec.max * (q.k || .8), dt, q.path && d > 38 ? q.path[q.i + 1] : null);
}
function racer(v, dt) { const q = v.ai, t = q.pts[q.i]; if (!t) { v.throttle = 0; v.hand = true; return; } if (hyp(t.x - v.x, t.z - v.z) < (v.type === 'train' ? 9 : 12)) { q.i++; if (q.i >= q.pts.length) q.done = true; } if (G.raceLock) { v.throttle = 0; return; } const pt = q.pts[G.raceI || 0], lead = q.i - (G.raceI || 0) + (pt ? (dist(G.player, pt) - dist(v, t)) / 70 : 0); driveTo(v, t.x + (q.off || 0), t.z, v.spec.max * q.k * (v.type === 'train' ? 1 : lead > 0 ? Math.max(.42, .9 - lead * .55) : Math.min(1.06, .95 - lead * .06)), dt, v.type === 'train' ? null : q.pts[q.i + 1]); if (v.type === 'train') { v.rev = 0; v.stk = 0; } }

// ---------- Spawning ----------
export function nearRoad(x, z, off = 3) { const e = nearestEdge(x, z), l = lane(e.e.a, e.e.b, clamp(e.t * e.e.len, 6, Math.max(6, e.e.len - 6)), off); return { x: l.x, z: l.z, h: l.h, e: e.e }; }
export function addVehicle(type, x, z, h, o) { const v = new Vehicle(type, x, z, h, o); G.vehicles.push(v); return v; }
export function spawnNear(type, x, z, o) { let r = nearRoad(x, z), k = 0; while (k++ < 8 && G.vehicles.some(v => hyp(v.x - r.x, v.z - r.z) < 7)) r = nearRoad(x + rand(-16, 16), z + rand(-16, 16), k % 2 ? -3 : 3); return addVehicle(type, r.x, r.z, r.h, o); }
function roadPoint(min, max) { const p = G.player, near = edgesNear(p.x, p.z); for (let i = 0; i < 14; i++) { const e = pick(near); if (!e) return null; const a = Math.random() < .5, l = lane(a ? e.a : e.b, a ? e.b : e.a, rand(6, e.len - 6)), d = hyp(l.x - p.x, l.z - p.z); if (d > min && d < max && (d > min + 45 || (l.x - p.x) * Math.sin(G.camYaw) + (l.z - p.z) * Math.cos(G.camYaw) < 0) && !G.vehicles.some(v => hyp(v.x - l.x, v.z - l.z) < 12)) return { ...l, a: a ? e.a : e.b, b: a ? e.b : e.a }; } return null; }
const TT = ['tuk', 'tuk', 'tuk', 'tuk', 'car', 'car', 'car', 'alto', 'alto', 'suv', 'bus', 'bus', 'van', 'bike', 'bike', 'scooter', 'scooter', 'bullet', 'classic', 'beetle', 'pickup', 'pickup', 'tipper', 'ambulance', 'dirt', 'racebike', 'muscle'], TR = ['tractor', 'tractor', 'tipper', 'pickup', 'dirt', 'classic', 'tuk', 'bike', 'bus'];
const FAST = { racebike: 14, muscle: 7, bus: 7, ambulance: 8, tractor: -5, classic: -2, scooter: -1 };
const crowd = (x, z) => pick(z < -11000 ? ['civ0', 'civ1', 'civ2', 'civ4', 'civ7', 'civ9', 'civ10', 'civ14'] : coast(x, z) < 400 && z > 8000 ? ['civ4', 'civ5', 'civ6', 'civ12', 'civ13', 'civ3', 'civ0'] : hyp(x + 20000, z - 7900) < 700 ? ['civ2', 'civ3', 'civ4', 'civ5', 'civ8', 'civ8', 'civ14', 'civ10', 'civ12'] : ['civ0', 'civ1', 'civ2', 'civ3', 'civ4', 'civ6', 'civ7', 'civ9', 'civ11', 'civ13', 'civ14']);
let sT = 0, pT = 0, cT = 0;
export function updateAI(dt) {
  const p = G.player, set = p.x > 20000 || G.arena?.set;
  // traffic population
  if ((sT -= dt) < 0) { sT = .35; const n = G.vehicles.filter(v => v.npc).length; if (!set && !G.muteTraffic && n < 15) { const r = roadPoint(78, 165); if (r) { const t = Math.random() < .35 && !URBAN.has(nodes[r.a].k + '-' + nodes[r.b].k) && !URBAN.has(nodes[r.b].k + '-' + nodes[r.a].k) ? pick(TR) : pick(TT); addVehicle(t, r.x, r.z, r.h, { npc: true, ai: { k: 'traffic', a: r.a, b: r.b, sp: rand(12, 18) + (FAST[t] || 0), wild: (t === 'bus' || t === 'racebike') && Math.random() < .3 } }); } }
    for (const v of G.vehicles) if (!v.keep && v !== p.veh && dist(v, p) > (v.npc || v.cop ? 190 : 260)) v.remove();
    const m = G.peds.length; if (!set && m < 20) { const r = roadPoint(m < 8 ? 22 : 42, 110); if (r) { const e = nodes[r.a], f = nodes[r.b], E = nodes[r.a].k + '-' + nodes[r.b].k, E2 = nodes[r.b].k + '-' + nodes[r.a].k, ok = URBAN.has(E) || URBAN.has(E2) || e.k[0] === 'L' && f.k[0] === 'L' || Math.random() < .25; if (ok) { const s = Math.random() < .5 ? 1 : -1, x = r.x + Math.cos(r.h) * (s * 7.6 - 3), z = r.z - Math.sin(r.h) * (s * 7.6 - 3); if (!collide(x, z, 1, terrainH(x, z)) && !isWater(x, z, 0)) { const q = new Ped(crowd(x, z), x, z, someone()); G.peds.push(q); if (Math.random() < .32) { const f = new Ped(crowd(x, z), x + rand(-1, 1), z + rand(-1, 1), someone()); f.bud = q; f.bs = pick([1, -1]); f.sp = q.sp; if (Math.random() < .5) f.hab = 'talk'; G.peds.push(f); } } } } } for (const q of G.peds) if (!q.keep && dist(q, p) > 125) q.remove(); }
  for (const v of G.vehicles) { if (v === p.veh || v.gone) continue; const q = v.ai; if (!q) { v.throttle = v.steer = 0; v.hand = true; continue; } if ((G.talking || p.locked) && q.k !== 'traffic') { v.throttle = 0; v.hand = true; continue; } q.k === 'traffic' ? traffic(v, dt) : 0; if (q.kind === 'chase') chase(v, dt); else if (q.kind === 'race') racer(v, dt); }
  police(dt, set);
  G.vehicles = G.vehicles.filter(v => !v.gone); G.peds = G.peds.filter(q => !q.gone); G.foes = G.foes.filter(f => !f.gone);
}
// ---------- Wanted level ----------
G.crime = x => { if (G.noHeat) return; const s = stars(); G.heat = Math.min(5, G.heat + x); G.hidden = 0; if (stars() > s) { UI.wanted(); AU.blip(); } };
export const setHeat = n => { if (n > stars()) UI.wanted(); G.heat = n; G.hidden = 0; };
function police(dt, set) {
  const s = stars(), p = G.player; G.smoke -= dt; if (G.heat > 0 && G.heat < 1) G.heat = Math.max(0, G.heat - dt * .03);
  if (s < 1) { G.ls = null; for (const v of G.vehicles) if (v.cop) { v.cop = false; v.npc = true; const e = nearestEdge(v.x, v.z).e; v.ai = { k: 'traffic', a: e.a, b: e.b, sp: 15 }; } for (const f of G.foes) if (f.cop && f.alive) f.remove(); return; }
  const cops = G.vehicles.filter(v => v.cop); policeTactics(dt, s, G.seen, addVehicle); if (!set && (cT -= dt) < 0 && cops.filter(c => !c.block || c.ai).length < Math.min(5, s + 1)) { cT = 2.6; const r = roadPoint(62, 130); if (r) addVehicle('jeep', r.x, r.z, Math.atan2(p.x - r.x, p.z - r.z), { cop: true, ai: { kind: 'chase', k: .7 + s * .055 } }); }
  const h0 = inHide(p) && (!p.veh || Math.abs(p.veh.vf) < 4); let seen = false; for (const c of cops) { const d = dist(c, p); if (d < (h0 ? 6 : 58) && (d < 8 || losClear(c.x, c.z, p.x, p.z))) seen = true; if (d < 17 && !p.veh && !c.out) { c.out = true; for (let i = 0; i < (s > 2 ? 2 : 1); i++) if (G.foes.filter(f => f.cop).length < s + 1) { const f = new Foe(s >= 4 ? 'swat' : 'police', c.x + Math.cos(c.h) * (i ? -3 : 3), c.z - Math.sin(c.h) * (i ? -3 : 3), { cop: true }); if (s >= 3) f.gun = s >= 5 || s === 4 && i ? 'smg' : 'pistol'; G.foes.push(f); } } else if (d > 45) c.out = false; }
  for (const f of G.foes) if (f.cop && f.alive) { const d = dist(f, p); if (d < (h0 ? 4.5 : 28) && (d < 5 || losClear(f.x, f.z, p.x, p.z))) seen = true; f.goal = null; if (d > 75) f.remove(); if (s >= 3 && !f.gun && d > 7 && Math.random() < dt) f.gun = 'pistol'; } if (heliSees() && !h0) seen = true;
  G.softCop = !G.m && s < 3 && G.t - (p.lastAtk ?? -9) > 2.5;
  // Caught standing still with one or two stars: handcuffs, a fine and a selfie
  if (!G.m && s < 3 && !p.veh && p.hp > 0 && !p.koT && G.t - (p.lastAtk ?? -9) > 2.5 && G.foes.some(f => f.cop && f.alive && !f.koT && dist(f, p) < 3.2)) { G.bust = (G.bust || 0) + dt * (hyp(p.vx, p.vz) < 2 ? .55 : .12); UI.bar('bust', 'මාංචු දානවා...', G.bust * 100, '#4a7dff'); if (G.bust >= 1) { G.bust = 0; UI.unbar('bust'); G.onBust?.(s); } } else if (G.bust > 0) { G.bust = Math.max(0, G.bust - dt * .7); UI.bar('bust', 'මාංචු දානවා...', G.bust * 100, '#4a7dff'); if (!G.bust) UI.unbar('bust'); }
  if (G.smoke > 0) seen = false; const h = inHide(p); G.seen = seen; if (seen || !G.ls) G.ls = { x: p.x, z: p.z }; for (const f of G.foes) if (f.cop) { f.goal = seen ? null : G.ls; f.fix = !seen; } if (seen) G.hidden = Math.max(0, G.hidden - dt * 8); else G.hidden += dt * (h ? 4 : 1.5) * (G.smoke > 0 ? 2 : 1); if (s && !seen && (G.lsT = (G.lsT || 0) - dt) < 0 && G.hidden > 3) { G.lsT = 5; const r = roadPoint(35, 120); if (r) G.ls = { x: r.x, z: r.z }; } if (G.hidden > 6) { G.heat = Math.max(0, s - 1); G.hidden = 3; UI.toast(stars() ? 'උන්ට උඹව නැති වෙනවා...' : 'පොලීසියට උඹව නැති වුණා. අනේ පව්.'); }
}
