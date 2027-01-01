// ============ MAIN GAME LOOP ============
import { Model } from './models.js';
import { loadPeople, headshot } from './people.js';
import { FACE } from './sprites.js';
import { iconProp } from './props3d.js';
import { sceneCam, sceneTick, montage } from './cine.js';
import { PROLOGUE } from './story.js';
import { UI, THREE, G, L, LOC, clamp, lerp, rand, hyp, dist, angDiff, loadSave, freshSave, writeSave, stars, OPT } from './config.js';
import { AU } from './audio.js';
import { solidAt, route, collide, buildWorld, updateWorld, W, U, terrainH, groundY, walls, boxes, isWater, roadLift, roadGap, nearestEdge, nodes, edges, home } from './world.js';
import { Foe, Ped, Player, initParticles, updateParticles, updateFx, collideVehicles, beamM, lampM, shake, leaves, explode, confetti } from './entities.js';
import { initGfx, sizeGfx, renderFrame, updateEnvMap, makeSky, skyU, GU, POST } from './gfx.js';
import { stepProps, loose } from './physics.js';
import { updateAI, setHeat, addVehicle } from './ai.js';
import { initEngine, updateEngine, startMission, interact, cleanup, freeSpot, teleport, nextMain, next, fail } from './engine.js';
import { R, roam, rest, JOBS, RACES, FISHING, EVENTS, bus } from './roam.js';
import { workKey, begin, ACTS } from './acts.js';
import { WU, waveY, ripple } from './water.js'; import * as FX from './fx.js'; import { shopU } from './shops.js'; import { FU } from './fx.js';
import { fishStep } from './fishing.js';
import { MIS, MAIN } from './missions.js';
import { farTick, farStats } from './far.js';
import { TOURS, TOUR_RACES } from './tours.js';
import { DEST } from './sites.js';
import { FT, farC, high, dryness, woods, paddy } from './farmap.js';
import { buildStores, storeTick, STORES, buyCar, buyGun, carPic, gunPic } from './stores.js';
import { gunTick, gunSt, gunKey, cycleGun, canShoot, foeGun, giveGun, GUNS, cast } from './guns.js';
import './ui.js';

await loadPeople(k => { const e = document.querySelector('#load'); if (e) e.style.setProperty('--k', k); }); FACE.shot = headshot;
const canvas = document.querySelector('#gl'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = G.camera = new THREE.PerspectiveCamera(50, 1, .4, 900); scene.fog = new THREE.Fog(0xffffff, 110, 420); initGfx(renderer); G.renderer = renderer; W.extra = buildStores;
const sun = new THREE.DirectionalLight(0xffffff, 3), hemi = new THREE.HemisphereLight(0xffffff, 0x6a7a55, .3); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -58, right: 58, top: 58, bottom: -58, near: 5, far: 330 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .07; scene.add(sun, sun.target, hemi);
G.ramps = []; G.rainT = 0; G.save = loadSave() || freshSave();
{ const t = performance.now(); buildWorld(scene); W.ms = performance.now() - t; } initParticles(scene); initEngine();
const sky = makeSky(scene), sunDir = new THREE.Vector3(0, 1, 0);
// Real light sources at night: the four nearest street lamps and the player's headlights
const street = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xffb262, 0, 30, 1.5); scene.add(l); return l; }), headL = new THREE.SpotLight(0xfff0d0, 0, 75, .5, .75, 1.15); scene.add(headL, headL.target); let stT = 0;
function nightLights(n) {
  if (n > .1 && --stT < 0) { stT = 8; const F = G.focus, near = W.lamps.filter(l => !l.out && Math.abs(l.x - F.x) < 60 && Math.abs(l.z - F.z) < 60).map(l => [hyp(l.x - F.x, l.z - F.z), l]).sort((a, b) => a[0] - b[0]); street.forEach((L, i) => { const q = near[i]; L.userData.k = q ? clamp(1.3 - q[0] / 45) : 0; if (q) { const a = q[1].q; c3.set(1.75, 2.6, 0).applyQuaternion(a); L.position.set(q[1].x + c3.x, q[1].y + c3.y, q[1].z + c3.z); } }); }
  for (const L of street) L.intensity = n > .1 ? n * 150 * (L.userData.k || 0) : 0; const v = G.player.veh; headL.intensity = v && n > .1 ? n * 420 : 0; if (v) { const f = Math.sin(v.h), g = Math.cos(v.h), e = v.spec.len / 2; headL.position.set(v.x + f * e, v.y + 1.5, v.z + g * e); headL.target.position.set(v.x + f * 30, v.y - v.nd * 24, v.z + g * 30); }
}
// rain streaks
const RN = 700, rP = new Float32Array(RN * 6), rG = new THREE.BufferGeometry(); rG.setAttribute('position', new THREE.BufferAttribute(rP, 3)); const rainM = new THREE.LineBasicMaterial({ color: 0xdff0ff, transparent: true, opacity: 0, depthWrite: false }), rainL = new THREE.LineSegments(rG, rainM); rainL.frustumCulled = false; scene.add(rainL); const drops = Array.from({ length: RN }, () => [rand(-45, 45), rand(0, 40), rand(-45, 45)]);

// ---------- Day / sunset / night ----------
const C = h => new THREE.Color(h), KEYS = [ // hour, zenith, horizon, sun colour, sun power, ambient, sprite tint, night, exposure
  [0, C('#050a1c'), C('#16203c'), C('#8fa8ff'), .75, .5, C('#8f9ae0'), 1, 1.35], [4.8, C('#0a1230'), C('#2c3050'), C('#8fa8ff'), .7, .5, C('#8f9ae0'), 1, 1.3], [6.2, C('#3a5f98'), C('#e8a884'), C('#ffb27a'), 2.6, .35, C('#ffe2cf'), .25, 1.05], [8, C('#2f6cb4'), C('#b9d3e4'), C('#ffe9c9'), 4.4, .3, C('#ffffff'), 0, .92], [15.5, C('#2a66b0'), C('#bcd4e2'), C('#fff0d4'), 4.6, .3, C('#ffffff'), 0, .9], [16.6, C('#2f66a8'), C('#cfd2cc'), C('#ffe2b4'), 4.5, .3, C('#fff6ea'), 0, .92], [17.7, C('#46649c'), C('#f0a06a'), C('#ff9448'), 3.9, .35, C('#ffd9b8'), .12, 1], [19, C('#1c2048'), C('#7a4a62'), C('#d08a9a'), .8, .45, C('#c3a5dc'), .8, 1.25], [20.4, C('#050a1c'), C('#16203c'), C('#8fa8ff'), .75, .5, C('#8f9ae0'), 1, 1.35], [24, C('#050a1c'), C('#16203c'), C('#8fa8ff'), .75, .5, C('#8f9ae0'), 1, 1.35]];
const c1 = new THREE.Color(), c2 = new THREE.Color();
function updateEnv(dt) {
  const gx = 1.4705882; W.sea.position.x = Math.round(cam.position.x / gx) * gx; W.sea.position.z = Math.round(cam.position.z / gx) * gx; WU.uRn.value = G.rain; WU.uAm.value = 1 + G.rain * .8;
  FU.h.value = renderer.domElement.height; FU.sun.value.copy(sun.color).multiplyScalar(sun.intensity * .16).add(c2.copy(hemi.color).multiplyScalar(.12 + hemi.intensity * .5)); FU.fc.value.copy(scene.fog.color); FU.ff.value = scene.fog.far;
  if (G.mode === 'play' && !G.talking) G.hour = (G.hour + dt / 40) % 24; const h = G.hour; let i = 0; while (KEYS[i + 1][0] <= h) i++; const a = KEYS[i], b = KEYS[i + 1], t = (h - a[0]) / (b[0] - a[0]), k = G.t < .3 || G.envSnap-- > 0 ? 1 : Math.min(1, dt * 5); G.rain = lerp(G.rain, G.rainT || 0, Math.min(1, dt * 1.3)); const r = G.rain;
  c1.copy(a[1]).lerp(b[1], t).lerp(c2.set('#3c454f').multiplyScalar(1 - a[7] * .85), r * .75); skyU.a.value.lerp(c1, k); c1.copy(a[2]).lerp(b[2], t).lerp(c2.set('#59646d').multiplyScalar(1 - a[7] * .85), r * .75); skyU.b.value.lerp(c1, k); scene.fog.color.copy(skyU.b.value);  sun.color.lerp(c1.copy(a[3]).lerp(b[3], t), k); sun.intensity = lerp(a[4], b[4], t) * (1 - r * .45); hemi.intensity = lerp(a[5], b[5], t); hemi.color.copy(skyU.b.value).lerp(c1.set('#fff'), .55); G.env.tint.lerp(c1.copy(a[6]).lerp(b[6], t).lerp(c2.set('#8fa0b8'), r * .4), k); const n = G.env.night = lerp(a[7], b[7], t); skyU.n.value = n; skyU.rain.value = r; skyU.t.value = G.t; GU.wet.value = clamp((GU.wet.value || 0) + (r > .3 ? dt * .16 : -dt * .035)); POST.exposure = lerp(a[8], b[8], t) * (1 + r * .12); POST.sat = 1.08 - r * .22; nightLights(n);
  scene.fog.near = lerp(120, 80, Math.max(r, n * .5)); scene.fog.far = lerp(430, 250, r); W.win.emissiveIntensity = smoothN(n) * 1.1; W.winB.emissiveIntensity = 0; shopU.value = n; W.signMat.emissiveIntensity = lerp(.05, .85, n); W.bulbMat.color.set('#a9a9a9').lerp(c1.set('#ffcf86'), n).multiplyScalar(1 + n * 9); lampM.color.setHex(0xfff3c0).multiplyScalar(1 + n * 6); W.poolMat.opacity = n * .13; W.pools.visible = n > .05; beamM.opacity = n * .1;
  const F = G.focus, an = ((h - 6) / 12) * Math.PI, day = n < .8; if (day) c3.set(Math.cos(an) * 95, 20 + Math.max(0, Math.sin(an)) * 100, 46); else c3.set(-62, 78, -72); c3.normalize(); if (day !== sunDir.day || !k) sunDir.day = day; sunDir.copy(c3); skyU.sd.value.copy(sunDir); skyU.sc.value.copy(sun.color).multiplyScalar(day ? clamp((.8 - n) * 6) : 0); sun.intensity *= clamp(Math.abs(n - .8) * 9); sun.target.position.set(Math.round(F.x / 2) * 2, F.y, Math.round(F.z / 2) * 2); sun.position.copy(sun.target.position).addScaledVector(sunDir, 160); updateEnvMap(scene, [h * 1.2, r, day ? 1 : 0]); rainM.opacity = r * .42; rainL.visible = r > .02;
  if (rainL.visible) { for (let j = 0; j < RN; j++) { const d = drops[j]; d[1] -= dt * 62; if (d[1] < 0) { d[1] = 38; d[0] = rand(-45, 45); d[2] = rand(-45, 45); } const x = F.x + d[0], y = F.y + d[1], z = F.z + d[2]; rP.set([x, y, z, x + .25, y + 1.9, z], j * 6); } rG.attributes.position.needsUpdate = true; if (r > .7 && Math.random() < dt * .07) { UI.flash(); AU.thunder(); } }
}
const smoothN = n => clamp((n - .1) * 1.4), c3 = new THREE.Vector3(); G.focus = new THREE.Vector3(); G.pitch = .25; let cd = 8, cd2 = 8; const camP = new THREE.Vector3(), look = new THREE.Vector3();

// ---------- Spring-damped 3/4 chase camera ----------
function updateCamera(dt) {
  const p = G.player; if (G.view && G.mode === 'play' && !G.talking) { const V = G.view; cam.position.copy(V.pos); look.set(V.pos.x + Math.sin(V.yaw) * Math.cos(V.pitch), V.pos.y - Math.sin(V.pitch), V.pos.z + Math.cos(V.yaw) * Math.cos(V.pitch)); cam.lookAt(look); if (Math.abs(cam.fov - V.fov) > .1) { cam.fov = lerp(cam.fov, V.fov, Math.min(1, dt * 9)); cam.updateProjectionMatrix(); } G.focus.set(p.x, p.y + 2, p.z); G.camSnap = true; cam.updateMatrixWorld(); U.uPV.value.set(0, 0, -.1); return; } if (sceneCam(cam)) { G.shake = 0; cam.updateMatrixWorld(); U.uPV.value.set(0, 0, -.1); return; }
  if (G.mode !== 'play') { const b = L('bush'), t = G.t, pro = G.mode === 'prologue', y = terrainH(b.x, b.z), a = pro ? 2.5 + Math.sin(t * .1) * .15 : 2.55 + Math.sin(t * .13) * .22, r = pro ? 21 : 27; G.focus.set(b.x - 4, y, b.z); cam.position.set(b.x - 4 + Math.sin(a + Math.PI) * -r, y + (pro ? 7 : 8.5), b.z + Math.cos(a + Math.PI) * -r * -1); cam.position.set(b.x - 4 - Math.sin(a) * r, y + (pro ? 6.5 : 7.5), b.z - Math.cos(a) * r); look.set(b.x - 4 + (pro ? 0 : 5), y + (pro ? 4.4 : 6.5), b.z); cam.lookAt(look); U.uPV.value.set(0, 0, -.1); G.camYaw = a; return; }
  // Low third-person camera: sits behind the player or vehicle, mouse look overrides, then it drifts back.
  const v = p.veh, K = G.keys, sp = v ? Math.abs(v.vf) : 0, T = G.camLook, idle = G.t - (G.mouseT ?? -9);
  if (!v && !G.talking) G.camYaw += ((K.rl ? 1 : 0) - (K.rr ? 1 : 0)) * dt * 2.4;
  const aK = v ? 0 : G.aimK || 0; if (idle > (v ? 1.1 : 1.6) && !(aK > .05) && !(G.shotT > G.t)) { G.pitch = lerp(G.pitch, v ? .2 : .25, Math.min(1, dt * 2)); if (v) { if (sp > 2) G.camYaw += angDiff(G.camYaw, v.vf < -3 ? v.h + Math.PI : v.h) * Math.min(1, dt * 3.4); } else if (hyp(p.vx, p.vz) > 2) { const q = angDiff(G.camYaw, p.dir); if (Math.abs(q) < 2.2) G.camYaw += q * Math.min(1, dt * 1.15); } }
  const want = v ? 7.4 + v.spec.len * .62 + sp * .05 : p.aura ? 8.4 : 7.4, th = v ? 2.5 + (v.spec.len > 8 ? 1.4 : 0) : 2.55 * p.scale; cd = lerp(cd, want, 1 - Math.exp(-dt * 3)); const f = G.focus; look.set(T ? T.x : p.x, (T ? T.y : p.y) + th, T ? T.z : p.z); if (G.camSnap) { f.copy(look); G.camSnap = false; cd = want; cd2 = want; } if (aK > .01) { cd = lerp(cd, lerp(want, 4.1, aK), Math.min(1, dt * 12)); look.x -= Math.cos(G.camYaw) * 1.15 * aK; look.z += Math.sin(G.camYaw) * 1.15 * aK; look.y += .25 * aK; } const kf = 1 - Math.exp(-dt * (v ? 22 : 16)); f.x = lerp(f.x, look.x, kf); f.z = lerp(f.z, look.z, kf); f.y = lerp(f.y, look.y, 1 - Math.exp(-dt * 9));
  const pt = T ? .12 : G.pitch - (G.recoil || 0) * .035, dd = T ? 58 : cd, cx = -Math.sin(G.camYaw) * Math.cos(pt), cy2 = Math.sin(pt), cz = -Math.cos(G.camYaw) * Math.cos(pt); let free = dd; if (!T) for (let d = .8; d <= dd; d += .35) if (solidAt(f.x + cx * d, f.z + cz * d, f.y + cy2 * d)) { free = Math.max(1.1, d - .5); break; } cd2 = free < cd2 ? lerp(cd2, free, Math.min(1, dt * 22)) : lerp(cd2, free, Math.min(1, dt * 4)); G.camD = cd2; camP.set(f.x + cx * cd2, f.y + cy2 * cd2, f.z + cz * cd2); camP.y = Math.max(camP.y, groundY(camP.x, camP.z, f.y) + .7); const sq = T ? 0 : clamp((4.2 - cd2) / 3); camP.y += sq * 1.7; cam.position.copy(camP); look.set(f.x - cx * 6, f.y - cy2 * lerp(3, 6, aK) - sq * 1.2, f.z - cz * 6); cam.lookAt(look);
  const fv = aK > .4 ? GUNS[gunSt.sel]?.zoom || 46 : 58 + clamp(sp / 50) * 13 + (cam.aspect < 1.2 ? 10 : 0); if (Math.abs(cam.fov - fv) > .1) { cam.fov = lerp(cam.fov, fv, Math.min(1, dt * (aK > .02 ? 13 : 4))); cam.updateProjectionMatrix(); }
  if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt * 2.2); const s = G.shake * G.shake * .28; cam.position.x += rand(-s, s); cam.position.y += rand(-s, s); cam.position.z += rand(-s, s); } cam.updateMatrixWorld(); if (T) U.uPV.value.set(0, 0, -.1); else U.uPV.value.set(p.x, p.y + 1.7, p.z).applyMatrix4(cam.matrixWorldInverse);
}
// ---------- Game flow ----------
export function menuTo() { if (G.m) cleanup(); UI.resetTalk(); UI.phone(false); UI.map(false); UI.clearBars(); setHeat(0); G.mode = 'menu'; G.paused = false; G.hour = 22; G.rain = G.rainT = 0; G.player.aura && G.player.setAura(false, true); G.player.exit(true); UI.hud(false); UI.menu(true); }
function enterPlay() { AU.init(); UI.menu(false); UI.hud(true); G.mode = 'play'; G.paused = false; const l = L('home'); if (!G.placed) { teleport(l.x, l.z); G.placed = true; } G.camYaw = -Math.PI / 2; G.camSnap = true; G.save.started = true; G.player.hp = G.player.max; G.player.koT = 0; writeSave(); }
export function newGame() { AU.init(); const u = G.save.unlockAll; G.save = freshSave(); G.save.unlockAll = u; G.placed = false; UI.menu(false); G.mode = 'prologue'; G.hour = 22; UI.playPrologue = cb => montage(PROLOGUE.shots, PROLOGUE.lines, cb); UI.prologue(() => { enterPlay(); G.hour = 7.2; rest(22); UI.toast('සුබ උදෑසනක්! ටිකක් ඇවිදපන්. ෆෝන් එක ළඟදි වදියි.'); }); }
export function continueGame(id) { enterPlay(); if (typeof id === 'string') startMission(id); else { G.hour = 9; rest(8); UI.toast('ලංකාවම උඹේ. M ගහලා සිතියම බලපන්.'); } }
function pickMusic() { if (G.mode === 'prologue' || G.creditsOn && !AU.track) return G.creditsOn ? 'baila' : null; if (G.creditsOn) return 'baila'; if (G.mode === 'menu') return 'menu'; const m = G.m; if (m?.music) return m.music; if (stars() >= 2) return 'tense'; return G.player.veh || G.player.dancing ? 'baila' : null; }

// ---------- Input ----------
const MAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'space', ShiftLeft: 'shift', ShiftRight: 'shift', KeyE: 'e', KeyZ: 'rl', KeyX: 'rr' }; let eT = 0, eUsed = true, slamD = false;
export function press(c) {
  const p = G.player; if (G.mode === 'prologue') { if (c === 'Escape' || c === 'KeyX') UI.proSkip?.(); else if (c === 'KeyE' || c === 'Space' || c === 'Enter') UI.advance(); return; } if (G.mode !== 'play') { if (c === 'Escape') UI.hideModal(); return; } if (c === 'Escape') return UI.pause(); if (G.paused) return; if (UI.key(c)) return; if (c === 'KeyP') return UI.phone(!UI.phoneOpen); if (c === 'KeyM') { G.miniZoom = false; return UI.map(!UI.mapOpen); } if (UI.phoneOpen || p.hp <= 0) return;
  if (G.work && workKey(c)) return;
  if (gunKey(c)) return; if (c === 'KeyC') { G.rmb = true; return; } if (c === 'KeyF') { G.fight && G.foes.some(f => f.alive && dist(f, p) < 9) && !p.jumped ? p.dodge() : p.jump(); return; } if (c === 'KeyG') { p.party(); return; }
  if (G.m?.key && MAP[c]) { G.m.key(MAP[c]); } if (c === 'KeyE') { eT = G.t; slamD = false; eUsed = p.locked ? true : interact(); } if (c === 'KeyQ' && !p.locked) toggleAura(); if (c === 'Space') { const s = G.m?.s; if (s?.space && s.space() !== false) return; if (!p.locked) G.fight || p.veh ? p.attack() : p.jump(); }
}
function toggleAura() { const p = G.player; if (p.veh) return; if (!G.save.akuteka) { UI.toast('උඹේ ඕරා එක තාම "බත්" මට්ටමේ.'); return; } p.setAura(!p.aura); }
export function release(c) { if (c === 'KeyC') G.rmb = false; if (c === 'Space') gunSt.trig = false; if (c === 'KeyE' && !eUsed && !slamD && G.mode === 'play' && !G.talking && !G.player.locked) { eUsed = true; toggleAura(); } }
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey) return; const k = MAP[e.code]; if ((k || e.code === 'KeyP') && G.mode === 'play') e.preventDefault(); if (e.repeat) return; if (k) G.keys[k] = true; press(e.code); }); addEventListener('keyup', e => { const k = MAP[e.code]; if (k) G.keys[k] = false; release(e.code); }); addEventListener('blur', () => { G.keys = {}; G.rmb = gunSt.trig = false; }); addEventListener('pointerdown', () => AU.init());
// Mouse look (pointer lock). Losing the lock with Esc opens the pause menu, like any PC action game.
const wantLock = () => G.mode === 'play' && !G.paused && !UI.phoneOpen && !UI.mapOpen && !document.querySelector('#incoming.on,#credits.on'); let letGo = false, noLock = false; // noLock: browser refused capture, so plain mouse movement turns the camera
document.addEventListener('pointerlockerror', () => { noLock = true; });
canvas.addEventListener('mousedown', e => { if (!wantLock()) return; if (document.pointerLockElement !== canvas) { if (!noLock) { try { canvas.requestPointerLock().catch?.(() => { noLock = true; }); } catch { noLock = true; } return; } } if (e.button === 2) { if (!G.talking) G.rmb = true; return; } if (G.talking) return void UI.advance(); if (e.button === 0) { if (canShoot() && !G.m?.s?.space) { gunSt.trig = true; return; } if (G.player.veh?.type === 'wtuk') G.keys.space = true; else if (!G.player.veh) { if (G.work || G.m?.s?.space) press('Space'); else if (!G.player.locked) G.player.attack(); } } });
canvas.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('wheel', e => { if (!wantLock() || document.pointerLockElement !== canvas && !noLock || G.player.veh || Math.abs(e.deltaY) < 4) return; const n = performance.now(); if (n - whT < 180) return; whT = n; cycleGun(e.deltaY > 0 ? 1 : -1); }, { passive: true }); let whT = 0;
G.foeGun = foeGun; G.gunTap = () => { if (!canShoot()) return false; gunSt.trig = true; gunSt.was = false; if (!G.keys.space) setTimeout(() => { gunSt.trig = false; }, 60); return true; }; G.gunId = () => gunSt.sel && G.save.guns?.[gunSt.sel] ? gunSt.sel : null;
addEventListener('mouseup', e => { if (e.button === 2) { G.rmb = false; return; } gunSt.trig = false; if (G.player.veh) G.keys.space = false; }); addEventListener('mousemove', e => { if (document.pointerLockElement !== canvas && !noLock || !wantLock()) return; const sn = 1 - (G.aimK || 0) * (gunSt.sel === 'sniper' ? .82 : .45); G.camYaw -= e.movementX * .0026 * sn; G.pitch = clamp(G.pitch + e.movementY * .002 * sn, lerp(-.12, -.75, G.aimK || (G.gunId() ? .5 : 0)), 1.05); G.mouseT = G.t; });
let lockT = 0; document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === canvas) { lockT = performance.now(); return; } if (performance.now() - lockT < 700) { noLock = true; return; } if (!letGo && wantLock()) UI.pause(); letGo = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play' && !G.paused && !G.noAutoPause) UI.pause(); });
function resize() { renderer.setSize(innerWidth, innerHeight, false); sizeGfx(); cam.aspect = innerWidth / innerHeight;  cam.updateProjectionMatrix(); } addEventListener('resize', resize); resize();

// ---------- Update ----------
export function tick(dt) {
  if (document.pointerLockElement && !wantLock() && !letGo) { letGo = true; document.exitPointerLock(); }
  G.t += dt; U.uT.value = G.t; const p = G.player;
  if (G.mode === 'play' && !G.paused) {
    G.fight = !!G.arena || G.foes.some(f => f.alive && !f.patrol && dist(f, p) < 15) || G.t - (p.lastAtk ?? -9) < 1.5;
    p.update(dt); updateAI(dt); for (const v of G.vehicles) v.update(dt); collideVehicles(); stepProps(dt); if (p.veh) { p.x = p.veh.x; p.z = p.veh.z; p.y = p.veh.y; } for (const q of G.peds) q.think(dt); for (const f of G.foes) f.think(dt); gunTick(dt); storeTick(dt); if (G.keys.e && !eUsed && !slamD && p.aura && G.save.v2 && G.t - eT > .42) { slamD = true; p.slam(); } updateFx(dt); updateEngine(dt);
  }
  if (G.partyT > 0) { G.partyT -= dt; if (G.paused && !p.veh) { p.vx = p.vz = 0; p.place(dt); for (const q of G.peds) if (dist(q, p) < 26 && !q.koT) { q.vx = q.vz = 0; q.act = q.act && /dance|cheer|clap/.test(q.act) ? q.act : ['cheer', 'clap', 'dance2', 'dance3'][Math.random() * 4 | 0]; q.joy = 2.5; q.faceA = Math.atan2(p.x - q.x, p.z - q.z); q.place(dt); } if ((G.cfT = (G.cfT || 0) - dt) < 0) { G.cfT = .16; confetti(p.x, p.y, p.z, 9); } } if (G.partyT <= 0 && /dance|cheer/.test(p.act || '')) p.act = null; }
  sceneTick(dt); updateParticles(dt); updateWorld(dt); farTick(dt); updateEnv(dt); updateCamera(dt); sky.position.copy(cam.position); UI.update(dt); AU.music(pickMusic()); AU.update(dt);
}
G.player = new Player(...Object.values(L('home'))); G.player.y = groundY(G.player.x, G.player.z, 0); UI.init(); G.hour = 22; UI.menu(true); document.body.classList.add('ready');
// Quality steps down on its own if the frame rate drops: resolution, then anti-aliasing and shadows, then grass
let q = 0; function setQuality(n) { q = n; renderer.setPixelRatio(n ? 1 : Math.min(devicePixelRatio, 1.5)); POST.low = n > 1; const s = n > 1 ? 2048 : 4096; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null; } W.grass.visible = n < 3; W.grass.geometry.instanceCount = n > 1 ? 10000 : 23000; resize(); }
function stepDown() { slow = 0; if (q < 3) setQuality(q + 1); }
const draw = () => { const v = G.player.veh; POST.speed = v ? clamp((Math.abs(v.vf) - 26) / 45) * (v.nitro ? 1.5 : .8) : 0; renderFrame(scene, cam); if (G.snap) { const f = G.snap; G.snap = null; f(canvas.toDataURL('image/jpeg', .7)); } };
let lastT = performance.now(), slow = 0; function frame(t) { requestAnimationFrame(frame); const raw = (t - lastT) / 1000, dt = clamp(raw, 0, .05); lastT = t; if (G.manual) return; tick(dt); draw(); if (raw < .2) slow = lerp(slow, dt, .015); if (slow > .028 && G.t > 6 && !document.hidden) stepDown(); } requestAnimationFrame(frame);
if (/[?&]debug/.test(location.search)) window.AK = { TOURS, TOUR_RACES, DEST, farTick, sky, FT, farStats, farC, high, dryness, woods, paddy, home, nodes, edges, STORES, buyCar, buyGun, carPic, gunPic, Foe, gunSt, giveGun, GUNS, cast, Ped, waveY, ripple, FX, explode, walls, boxes, roadGap, nearestEdge, terrainH, loose, leaves, isWater, roadLift, camTick: updateCamera, begin, EVENTS, ACTS, fishStep, workKey, R, JOBS, RACES, FISHING, bus, headshot, addVehicle, G, UI, AU, tick, startMission, press, release, renderer, scene, cam, setHeat, render: draw, POST, W, setQuality, continueGame, newGame, L, teleport, next, fail, MIS, MAIN, route, LOC, collide, groundY, Model, iconProp, THREE };
