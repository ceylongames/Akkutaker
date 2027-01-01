// ============ REALISTIC PEOPLE: skinned Rocketbox bodies that follow the jointed puppet in models.js, blended with motion capture ============
import { THREE, clamp, lerp } from './config.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { AU } from './audio.js';
const PEL = 1.42, EYE = .128, Q = THREE.Quaternion, V = THREE.Vector3, DOWN = new V(0, -1, 0), ID = new Q();
export const PPL = {}; const CLIP = { male: {}, female: {} }, SPD = { male: { walk: 1.012, stroll: .693 }, female: { walk: 1.214, stroll: .926 } };
const N = s => 'Bip01_' + s, CORE = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...['L', 'R'].flatMap(s => ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot'].map(b => `${s}_${b}`))].map(N);
const bin = async id => { const e = document.getElementById(id); if (!e) return null; const b = await fetch('data:application/octet-stream;base64,' + e.textContent.trim()); e.textContent = ''; return new Response(b.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };
export async function loadPeople(prog = () => { }) {
  const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), ids = [...document.querySelectorAll('script[id^="p-"]')].map(e => e.id); let n = 0;
  for (const s of ['male', 'female']) { const b = await bin('an-' + s); if (!b) continue; const g = await L.parseAsync(b, ''); for (const a of g.animations) { const c = CLIP[s][a.name] = { d: a.duration, q: {} }; for (const t of a.tracks) { const [b0, p] = t.name.split('.'); if (p === 'quaternion') c.q[b0] = t.createInterpolant(new Float32Array(4)); else if (p === 'position' && /Pelvis/.test(b0)) { c.p = t.createInterpolant(new Float32Array(3)); c.p0 = [...t.values.slice(0, 3)]; } } } }
  const one = async id => { const b = await bin(id); if (!b) return; const g = await L.parseAsync(b, ''), k = id.slice(2); PPL[k] = template(g.scene); prog(++n / ids.length); };
  const q = ids.slice(); await Promise.all(Array.from({ length: 6 }, async () => { while (q.length) await one(q.shift()); }));
}
function template(scene) {
  scene.updateMatrixWorld(true); const T = { scene, B: {}, P: {}, C: {}, W: {}, M: {} }, b = {}; scene.traverse(o => { if (o.isBone || /^Bip01/.test(o.name)) b[o.name] = o; if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = true; const m = o.material; if (m.transparent) { m.alphaTest = .32; m.transparent = false; m.depthWrite = true; m.side = THREE.DoubleSide; m.roughness = .55; } m.metalness = 0; m.envMapIntensity = .7; } });
  for (const k in b) { T.B[k] = b[k].getWorldQuaternion(new Q()); T.P[k] = b[k].getWorldPosition(new V()); T.W[k] = b[k].parent?.name; T.M[k] = b[k].matrixWorld.clone(); }
  for (const s of ['L', 'R']) for (const [a, c] of [['UpperArm', 'Forearm'], ['Forearm', 'Hand'], ['Thigh', 'Calf'], ['Calf', 'Foot']]) T.C[N(`${s}_${a}`)] = new Q().setFromUnitVectors(T.P[N(`${s}_${c}`)].clone().sub(T.P[N(`${s}_${a}`)]).normalize(), DOWN);
  for (const s of ['L', 'R']) { T.C[N(s + '_Hand')] = T.C[N(s + '_Forearm')]; T.C[N(s + '_Foot')] = T.C[N(s + '_Calf')]; }
  T.sex = T.P[N('Head')].y && scene.getObjectByName('Mesh') ? null : null; T.py = T.P[N('Pelvis')].y; T.s = PEL / Math.max(T.py, .8); T.side = T.P[N('L_UpperArm')].x > 0 ? ['R', 'L'] : ['L', 'R']; T.foot = T.P[N('L_Foot')].y; T.eye = T.P[N('LEye')].clone().add(T.P[N('REye')]).multiplyScalar(.5); return T;
}
const t1 = new Q(), t2 = new Q(), t3 = new Q(), v1 = new V(), v2 = new V(), m1 = new THREE.Matrix4(), sm = x => x * x * (3 - 2 * x);
const MOCAP = { talk: 'talk', wave: 'wave', phone: 'phone_talk', listen: 'listen', text: 'phone_text', drink: 'drink', yawn: 'yawn', look: 'idle_look_around' }, HOLD = /UpperArm|Forearm|Hand/, UPPER = /Clavicle|Arm|Hand|Neck|Head|Spine1|Spine2|Finger/;
// Skin that lets a little light through, moist eyes, soft cloth edges, and each passer-by's own dye and complexion
const PATCH = s => {
  s.vertexShader = 'uniform mat4 uK;varying vec3 vB;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=(uK*vec4(position,1.)).xyz;');
  s.fragmentShader = 'uniform vec4 uD;uniform vec3 uT,uW,uE1,uE2,uA,uH[2],uF[2];uniform float uK2;varying vec3 vB;float skM,eyM;\n' + s.fragmentShader
    .replace('#include <map_fragment>', `#include <map_fragment>
    {vec3 c=sqrt(max(diffuseColor.rgb,0.));float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),st=(mx-mn)/(mx+.001),gr=(c.g-c.b)/(c.r-c.b+.001);
    skM=step(c.b,c.g)*step(c.g,c.r)*smoothstep(.17,.27,st)*(1.-smoothstep(.6,.72,st))*(1.-smoothstep(.6,.7,gr))*smoothstep(.16,.28,c.r);
    #ifdef HEAD
    skM=max(skM,smoothstep(.2,.32,c.r)*.75);eyM=1.-smoothstep(.0125,.0135,min(distance(vB,uE1),distance(vB,uE2)));skM*=1.-eyM;
    #ifdef ABAYA
    diffuseColor.rgb=mix(diffuseColor.rgb,uA*clamp(dot(diffuseColor.rgb,vec3(.3,.59,.11))/.62,.55,1.25),1.-smoothstep(uK2-.005,uK2+.005,vB.y));
    #endif
    #else
    eyM=0.;float hd=0.;for(int i=0;i<2;i++){vec3 d=vB-uH[i];hd=max(hd,smoothstep(-.012,.004,dot(d,uF[i]))*(1.-smoothstep(.22,.24,length(d))));}
    #ifdef ABAYA
    hd*=step(c.b,c.r);
    #endif
    skM=max(skM,hd);
    #ifdef ABAYA
    {float wh=1.-smoothstep(.16,.3,st),l=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(uA*clamp(l/mix(.2,.62,wh),.55,1.25),diffuseColor.rgb,skM);}
    #endif
    #endif
    #ifdef HAIR
    skM=0.;
    #ifdef ABAYA
    if(vB.y<uK2)discard;
    #endif
    #endif
    diffuseColor.rgb*=mix(vec3(1.),uT,skM);
    if(uD.w>0.){float q=1.-skM,co=cos(uD.x),si=sin(uD.x);vec3 k=vec3(.57735),v=diffuseColor.rgb,h=v*co+cross(k,v)*si+k*dot(k,v)*(1.-co);h=max(h,0.);float l=dot(h,vec3(.3,.59,.11));h=mix(vec3(l),h,uD.y)*uD.z;h*=mix(vec3(1.),uW,(1.-smoothstep(.12,.3,st))*smoothstep(.45,.7,mx));diffuseColor.rgb=mix(v,h,q*uD.w);}}`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.86,.47,skM),.06,eyM);')
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    {float nv=saturate(dot(geometryNormal,geometryViewDir)),f=pow(1.-nv,3.);
    #if NUM_DIR_LIGHTS>0
    float nl=dot(geometryNormal,directionalLights[0].direction),w=max(0.,(nl+.42)/1.42);w=w*w-max(nl,0.)*.5;reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*RECIPROCAL_PI*max(w,0.)*mix(vec3(.05),vec3(.34,.12,.07),skM);
    #endif
    reflectedLight.indirectDiffuse*=1.+f*mix(1.1,.5,skM);reflectedLight.indirectDiffuse+=diffuseColor.rgb*irradiance*RECIPROCAL_PI*mix(.12,.22,skM);}`);
};
const hsh = (v, n) => { const x = Math.sin(v * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
// How freely each passer-by's clothes may be dyed: 1 any colour, a fraction only a shade of the same
const DYE = { civ0: 1, civ1: 1, civ3: 1, civ4: .5, civ5: 1, civ6: 1, civ8: .25, civ10: .35, civ11: .8, civ12: 1, civ13: .7, civ14: 1, civ2: .12, civ7: .1 }, WHITES = ['#ffffff', '#bcd6f2', '#f6d9b8', '#cfe6c6', '#f2c4cf', '#e9e3a8', '#c9c4ea', '#ffffff'];
export class Skin {
  constructor(look, { fat = 1, fem = false, v = 0 }) {
    const T = this.T = PPL[look]; this.fem = fem; this.set = CLIP[fem ? 'female' : 'male']; this.spd = SPD[fem ? 'female' : 'male']; this.root = clone(T.scene); this.s = T.s; this.root.scale.set(T.s * (1 + (fat - 1) * .6), T.s, T.s * (1 + (fat - 1) * .7)); this.b = {}; this.mats = []; this.em = new THREE.Color(0, 0, 0);
    this.root.traverse(o => { if (/^Bip01/.test(o.name)) this.b[o.name] = o; if (o.isMesh) { o.material = o.material.clone(); o.material.emissive = this.em; o.material.emissiveMap = null; this.coat(o, look, v); this.mats.push(o.material); if (o.morphTargetDictionary && Object.keys(o.morphTargetDictionary).length > 5) this.face = o; if (o.isSkinnedMesh) { o.computeBoundingSphere(); o.boundingSphere.radius *= 1.7; } } });
    this.ch = {}; for (const k of CORE) this.ch[k] = new Q(); this.root0 = T.B.Bip01 || ID; this.loc = {}; this.seed = Math.random() * 50; this.bl = 0; this.cur = null; this.ct = 0; this.fade = 1; this.wu = this.wl = 1; this.mo = {}; this.lift = 0;
    this.grip = [0, 1].map(() => new THREE.Group()); this.crown = new THREE.Group(); this.chest = new THREE.Group(); this.hips = new THREE.Group();
    this.fing = Object.keys(this.b).filter(k => /Finger/.test(k)); const id = this.set.idle; if (id) for (const k of this.fing) { const r = id.q[k]?.evaluate(0); if (r) this.b[k].quaternion.fromArray(r); }
  }
  coat(o, look, v) {
    const m = o.material, T = this.T, head = /head/.test(m.name), hair = /opacity/.test(m.name), d = v && DYE[look] || 0, K = new THREE.Matrix4(), hb = N('Head'), sk = o.skeleton, i = sk ? sk.bones.findIndex(b => b.name === hb) : -1; if (i >= 0) K.copy(T.M[hb]).multiply(sk.boneInverses[i]).multiply(o.bindMatrix);
    const tone = v ? lerp(.72, 1.12, hsh(v, 1)) : 1, hue = d >= .8 ? hsh(v, 2) * 6.283 : (hsh(v, 2) - .5) * 2.4 * d, D = head || hair || !d ? new THREE.Vector4(0, 0, 0, 0) : new THREE.Vector4(hue, lerp(.45, .85, hsh(v, 3)), lerp(.72, 1.12, hsh(v, 4)), 1), U = { uK: { value: K }, uD: { value: D }, uT: { value: new THREE.Vector3(tone, tone * lerp(1, .97, 1 - tone), tone * lerp(1, .93, 1 - tone)) }, uW: { value: new THREE.Color(d > .2 ? WHITES[hsh(v, 5) * 8 | 0] : '#ffffff') }, uK2: { value: T.P[N('Neck')].y - .05 }, uA: { value: new THREE.Color(v ? ['#14595e', '#2b2b33', '#5a2f4a', '#2f4a7a', '#6b5a3a', '#3f5f45'][v % 6] : '#14595e') }, uH: { value: [0, 1].map(i => T.P[N(T.side[i] + '_Hand')]) }, uF: { value: [0, 1].map(i => T.P[N(T.side[i] + '_Hand')].clone().sub(T.P[N(T.side[i] + '_Forearm')]).normalize()) }, uE1: { value: T.P[N('LEye')] }, uE2: { value: T.P[N('REye')] } };
    m.defines = { ...m.defines }; if (head) m.defines.HEAD = 1; if (hair) m.defines.HAIR = 1; if (look === 'civ9') m.defines.ABAYA = 1; m.onBeforeCompile = s => { Object.assign(s.uniforms, U); PATCH(s); }; m.customProgramCacheKey = () => 'person';
  }
  // Cloth that hangs from the waist follows the hips, thighs and shins like real fabric
  hang(geo, material, fat = 1) {
    const T = this.T, names = ['Pelvis', T.side[0] + '_Thigh', T.side[1] + '_Thigh', T.side[0] + '_Calf', T.side[1] + '_Calf'].map(N), P = T.P[names[0]], g = geo.clone(), p = g.attributes.position, wt = new Float32Array(p.count * 4), ix = new Uint16Array(p.count * 4), S = (a, b, x) => sm(clamp((x - a) / (b - a)));
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), leg = S(.1, -.4, y) * .94, k = S(-.45, -.95, y) * .8, r = S(-.13, .13, x); const w = [1 - leg, leg * (1 - r) * (1 - k), leg * r * (1 - k), leg * (1 - r) * k, leg * r * k]; const o = [0, 1, 2, 3, 4].sort((a, b) => w[b] - w[a]).slice(0, 4), t = o.reduce((a, j) => a + w[j], 0); o.forEach((j, n) => { ix[i * 4 + n] = j; wt[i * 4 + n] = w[j] / t; }); p.setXYZ(i, x / T.s + P.x, y / T.s + P.y, p.getZ(i) / T.s + P.z); }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(ix, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(wt, 4)); g.computeBoundingSphere(); const o = new THREE.SkinnedMesh(g, material); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.root.add(o); o.bind(new THREE.Skeleton(names.map(n => this.b[n]), names.map(n => new THREE.Matrix4().copy(T.M[n]).invert())), new THREE.Matrix4()); this.cloth = (this.cloth || []).concat(o);
  }
  dispose() { this.root.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); for (const c of this.cloth || []) { c.geometry.dispose(); c.skeleton.dispose(); } for (const m of this.mats) m.dispose(); }
  play(n) { if (this.cur === n) return; this.prev = this.cur; this.pt = this.ct; this.cur = n; this.ct = n === 'wave' ? .2 : n === 'walk' || n === 'stroll' ? this.ct % 1 : this.seed % (this.set[n]?.d || 1); this.fade = this.prev ? 0 : 1; }
  // o: the pose request; M: the puppet, already posed for this frame
  update(M, o, rag) {
    const { b, T, ch } = this, { dt = .016, sp = 0, act, talk, sit, t = 0, punch, ko, carry } = o, still = sp < .4, C = this.set;
    // --- which motion capture clip, and how much of it to use
    let clip = null, U = 0, D = 0; if (!rag && !ko) {
      if (sit) { U = 0; D = 0; } else if (!act || MOCAP[act]) { if (still) { clip = act ? MOCAP[act] : talk ? 'talk' : this.seed % 3 < 1 ? 'idle_breathe' : this.seed % 3 < 2 ? 'idle' : 'listen'; U = D = 1; } else if (sp < 4.6) { clip = 'walk'; U = D = 1 - sm(clamp((sp - 3.4) / 1.2)); if (act) { U = 0; } } } else if (!/lotus|kneel|dance|climb|rope|crouch|tug|push|jump|swim|tread|cheer/.test(act)) { clip = still ? 'idle' : 'walk'; D = still ? 1 : 1 - sm(clamp((sp - 3.4) / 1.2)); }
      if (punch || carry) U = 0; if (punch) D = 0;
    } if (clip && !C[clip]) clip = null; if (clip) this.play(clip); else U = D = 0; if (this.cloth) D *= still ? .35 : .8; const kf = Math.min(1, dt * (punch ? 30 : 9)); this.wu += (U - this.wu) * kf; this.wl += (D - this.wl) * kf; if (rag) this.wu = this.wl = 0;
    const cl = C[this.cur], rate = this.cur === 'walk' ? clamp(sp / (this.spd.walk * this.s * .98), .5, 2.6) : 1; if (cl) { this.ct = (this.ct + dt * rate) % cl.d; if (this.prev) { this.fade = Math.min(1, this.fade + dt * 4); this.pt = (this.pt + dt) % C[this.prev].d; if (this.fade >= 1) this.prev = null; } }
    // --- puppet joint orientations in character space
    const HS = `_${T.side[1]}_`, qt = this.qt ||= new Q(), qb = this.qb ||= new Q(), qh = this.qh ||= new Q(); qt.copy(M.tilt.quaternion); qb.copy(qt).multiply(M.body.quaternion); qh.copy(qb).multiply(M.head.quaternion);
    const aim = (k, P) => { const bk = b[k]; if (!bk) return; const par = T.W[k], pq = ch[par] || T.B[par] || ID, loc = t1.copy(pq).invert().multiply(P), w = this.hold && HOLD.test(k) && k.includes(HS) ? 0 : UPPER.test(k) ? this.wu : this.wl; if (w > .002 && cl) { const r = cl.q[k]; if (r) { t2.fromArray(r.evaluate(this.ct)); if (this.prev) { const r0 = C[this.prev].q[k]; if (r0) t2.copy(t3.fromArray(r0.evaluate(this.pt)).slerp(t2b.fromArray(r.evaluate(this.ct)), sm(this.fade))); } loc.slerp(t2, w); } } bk.quaternion.copy(loc); (ch[k] ||= new Q()).copy(pq).multiply(loc); };
    const mix = (a, c, f) => tp.copy(a).slerp(c, f);
    aim(N('Pelvis'), mix(qt, qb, rag ? 1 : .3).multiply(T.B[N('Pelvis')])); aim(N('Spine'), mix(qt, qb, rag ? 1 : .5).multiply(T.B[N('Spine')])); aim(N('Spine1'), mix(qt, qb, rag ? 1 : .78).multiply(T.B[N('Spine1')])); aim(N('Spine2'), tp.copy(qb).multiply(T.B[N('Spine2')])); aim(N('Neck'), mix(qb, qh, .45).multiply(T.B[N('Neck')])); aim(N('Head'), tp.copy(qh).multiply(T.B[N('Head')]));
    for (const i of [0, 1]) {
      const S = T.side[i], k = x => N(`${S}_${x}`), q = tq; aim(k('Clavicle'), tp.copy(qb).multiply(T.B[k('Clavicle')]));
      q.copy(qb).multiply(M.ua[i].quaternion); aim(k('UpperArm'), tp.copy(q).multiply(T.C[k('UpperArm')]).multiply(T.B[k('UpperArm')])); q.multiply(M.fa[i].quaternion); aim(k('Forearm'), tp.copy(q).multiply(T.C[k('Forearm')]).multiply(T.B[k('Forearm')])); aim(k('Hand'), tp.copy(q).multiply(T.C[k('Hand')]).multiply(T.B[k('Hand')]));
      q.copy(qt).multiply(M.th[i].quaternion); aim(k('Thigh'), tp.copy(q).multiply(T.C[k('Thigh')]).multiply(T.B[k('Thigh')])); q.multiply(M.sh[i].quaternion); aim(k('Calf'), tp.copy(q).multiply(T.C[k('Calf')]).multiply(T.B[k('Calf')])); if (!rag) { const a = q.angleTo(qt); if (a > .001) q.slerp(qt, Math.min(1, .75 / a) * .85); } aim(k('Foot'), tp.copy(q).multiply(T.C[k('Foot')]).multiply(T.B[k('Foot')]));
    }
    // --- hips: puppet height, plus the bob and sway from the clip
    const pel = b[N('Pelvis')], bp = v1.copy(M.body.position).applyQuaternion(M.tilt.quaternion).add(M.tilt.position); let bx = 0, by = 0; if (cl?.p && this.wl > 0) { const r = cl.p.evaluate(this.ct); bx = (r[0] - cl.p0[0]) * this.wl; by = (r[1] - T.py * 1) * this.wl * .9; if (Math.abs(by) > .2) by = 0; }
    pel.position.set(bp.x / this.s + bx, bp.y / this.s * (1) + by, bp.z / this.s);
    if (!rag && !sit && !/lotus|dance|climb|rope|jump|swim|tread|cheer/.test(act || '')) { this.root.updateMatrixWorld(true); m1.copy(M.root.matrixWorld).invert(); let lo = 9; for (const s of ['L', 'R']) { const y = v2.setFromMatrixPosition(b[N(s + '_Foot')].matrixWorld).applyMatrix4(m1).y; lo = Math.min(lo, y); } if (act !== 'kneel' && act !== 'crouch') { const run = clamp((sp - 5) / 5), want = T.foot * this.s, d = want - lo; pel.position.y += clamp(d, -.35, .35) / this.s * (ko ? 0 : d > 0 ? 1 : 1 - run * .55); } }
    if (M.gu > 0 && this.snap && !rag) this.rise(M, dt); this.attach(M); this.faceUp(o, t);
  }
  // Getting up: remember how the body was lying, then ease out of that into the standing animation
  freeze(yaw, dx, dy, dz, s) { const n = this.snap ||= {}, pel = N('Pelvis'), b = this.b, T = this.T; for (const k in b) if (this.ch[k]) (n[k] ||= new Q()).copy(b[k].quaternion); t1.setFromAxisAngle(v1.set(0, 1, 0), -yaw); const par = T.W[pel], pq = this.ch[par] || T.B[par] || ID; n[pel].copy(pq).invert().multiply(t1).multiply(this.ch[pel]); this.sp0 = (this.sp0 || new V()).copy(b[pel].position).add(v1.set(dx, dy, dz).multiplyScalar(1 / (s * this.s))).applyQuaternion(t1); }
  rise(M, dt) { M.gu = Math.max(0, M.gu - dt / .95); const w = sm(clamp(M.gu * 1.25 - .1)), { b, ch, T } = this, pel = N('Pelvis'); if (w <= 0) return; b[pel].position.lerp(this.sp0, w); for (const k in ch) { if (!b[k] || !this.snap[k]) continue; b[k].quaternion.slerp(this.snap[k], w); const par = T.W[k]; ch[k].copy(ch[par] || T.B[par] || ID).multiply(b[k].quaternion); } }
  attach(M) {
    if (this.umb) { const i = this.inv ||= new THREE.Matrix4(); this.root.updateMatrixWorld(true); i.copy(M.root.matrixWorld).invert(); this.umb.visible = !!this.hold; this.umb.position.setFromMatrixPosition(this.b[N(T_(this) + '_Hand')].matrixWorld).applyMatrix4(i); this.umb.position.y -= .02; this.umb.position.z += .05; }
    const { b, T, s, ch } = this, inv = this.inv ||= new THREE.Matrix4(); if (!this.kids && !(this.kids = [this.crown, this.chest, this.hips, ...this.grip].some(g => g.children.length))) return; this.root.updateMatrixWorld(true); inv.copy(M.root.matrixWorld).invert(); const at = (k, out) => out.setFromMatrixPosition(b[k].matrixWorld).applyMatrix4(inv), put = (g, k, off) => { g.quaternion.copy(ch[k]).multiply(t1.copy(T.B[k]).invert()); g.position.copy(at(k, v2)).add(v1.copy(off).applyQuaternion(g.quaternion)); };
    const O = this.off ||= { crown: T.eye.clone().sub(T.P[N('Head')]).multiplyScalar(s), chest: T.P[N('Pelvis')].clone().sub(T.P[N('Spine2')]).multiplyScalar(s), hips: new V() }; put(this.crown, N('Head'), O.crown); put(this.chest, N('Spine2'), O.chest); put(this.hips, N('Pelvis'), O.hips);
    for (const i of [0, 1]) { const S = T.side[i], k = N(S + '_Hand'), g = this.grip[i]; g.quaternion.copy(ch[k]).multiply(t1.copy(T.B[k]).invert()).multiply(t2.copy(T.C[k]).invert()); g.position.copy(at(k, v2)).add(v1.set(0, .46, 0).applyQuaternion(g.quaternion)); }
  }
  faceUp({ act, talk, dt = .016, ko }, t) {
    const f = this.face; if (!f) return; const D = f.morphTargetDictionary, I = f.morphTargetInfluences, m = this.mo, set = (k, v, r = 12) => { m[k] = lerp(m[k] || 0, v, Math.min(1, dt * r)); if (D[k] !== undefined) I[D[k]] = m[k]; };
    const bt = (t + this.seed) % 4.1, bl = ko ? 1 : bt < .16 ? Math.sin(bt / .16 * Math.PI) : 0; for (const k of ['AK_09_EyeBlinkLeft', 'AK_10_EyeBlinkRight']) set(k, act === 'laugh' ? Math.max(.45, bl) : act === 'cry' ? Math.max(.55, bl) : bl, 60);
    const lv = talk ? clamp(AU.level ? AU.level() : .55 + Math.sin(t * 17) * .45) : 0, v = Math.floor(t * 8 + this.seed), r = Math.abs(Math.sin(v * 12.9898) * 43758.5453) % 1; set('AA_VI_10_aa', talk && r < .45 ? lv : act === 'laugh' ? .6 : act === 'eat' ? Math.max(0, Math.sin(t * 9)) * .3 : 0, 22); set('AA_VI_13_O', talk && r >= .45 && r < .65 ? lv * .9 : act === 'scared' ? .5 : 0, 22); set('AA_VI_11_E', talk && r >= .65 && r < .88 ? lv * .9 : 0, 22); set('AA_VI_01_PP', talk && r >= .88 ? .7 : 0, 22);
    const smile = /laugh|wave|dance|clap|hug|koka|cheer/.test(act) ? .8 : this.smile || 0, sad = /cry|scared/.test(act) ? .8 : 0, mad = /angry|point|cross/.test(act) ? .9 : this.mad || 0; set('AK_44_MouthSmileLeft', smile); set('AK_45_MouthSmileRight', smile); set('AK_30_MouthFrownLeft', Math.max(sad, mad * .4)); set('AK_31_MouthFrownRight', Math.max(sad, mad * .4)); set('AK_01_BrowDownLeft', mad); set('AK_02_BrowDownRight', mad); set('AK_03_BrowInnerUp', Math.max(sad, /shrug|think|phone/.test(act) ? .5 : 0)); set('AK_21_EyeWideLeft', act === 'scared' ? .8 : 0); set('AK_22_EyeWideRight', act === 'scared' ? .8 : 0);
  }
}
const T_ = k => k.T.side[1], tp = new Q(), tq = new Q(), t2b = new Q();
// Small rendered head shots for the dialogue box, phone and wanted posters
let pr, ps, pc; const shots = {};
export function headshot(k) {
  if (shots[k]) return shots[k]; const T = PPL[k]; if (!T) return null; if (!pr) { pr = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true }); pr.setSize(192, 192); pr.toneMapping = THREE.ACESFilmicToneMapping; ps = new THREE.Scene(); ps.add(new THREE.HemisphereLight(0xfff4e0, 0x6a5566, 2.4)); const a = new THREE.DirectionalLight(0xffe2b8, 3.4); a.position.set(1.4, 1.6, 2); const c = new THREE.DirectionalLight(0x8a6cff, 2.2); c.position.set(-2, 1, -1.5); ps.add(a, c); pc = new THREE.PerspectiveCamera(17, 1, .1, 20); }
  ps.background = new THREE.Color(k === 'akuteka' ? '#241a3a' : '#c98a3c'); const s = clone(T.scene), ex = new THREE.Group(); s.updateMatrixWorld(true); const e = T.eye; shots.dress?.(k, ex, T); ps.add(s, ex); pc.position.set(e.x + .28, e.y + .03, e.z + 1.15); pc.lookAt(e.x, e.y - .05, e.z - .06); pr.render(ps, pc); ps.remove(s, ex); return shots[k] = pr.domElement.toDataURL('image/jpeg', .86);
}
export const onDress = f => { shots.dress = f; };
