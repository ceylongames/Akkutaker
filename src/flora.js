// ============ FOLIAGE: leaf atlas, card trees, palm fronds, grass field ============
import { THREE, G, clamp } from './config.js';
export const WIND = { value: new THREE.Vector2(0, 1) }; // time, strength
const S = 1024; let sd = 99; const R = (a = 1, b) => { sd = sd * 16807 % 2147483647; const r = sd / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
// Atlas (y down in canvas = v): leaves 0-512², frond 512-1024 × 0-256, banana 512-1024 × 256-480, opaque white corner
export const leafAtlas = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'); const g = v => `rgb(${v},${v},${v})`;
  const leaf = (x, y, l, w, a, v) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = g(v); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * .45, -w, l, 0); c.quadraticCurveTo(l * .45, w, 0, 0); c.fill(); c.strokeStyle = g(Math.min(255, v + 28)); c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 0); c.lineTo(l * .92, 0); c.stroke(); c.restore(); };
  // Twigs carrying leaves, darker ones behind
  for (let L = 0; L < 3; L++) for (let q = 0; q < 9; q++) { const a = q / 9 * 6.283 + L * .33 + R(-.15, .15), len = [225, 190, 140][L] * R(.82, 1), bend = R(-.5, .5); let x = 256, y = 256; const n = 11; for (let i = 0; i < n; i++) { const t = i / n, b = a + bend * t, X = x + Math.cos(b) * len / n, Y = y + Math.sin(b) * len / n; c.strokeStyle = g(70 + L * 22); c.lineWidth = 4 - t * 2.6; c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke(); x = X; y = Y; if (i) for (const s of [-1, 1]) leaf(x, y, R(30, 46), R(8, 12.5), b + s * R(.55, 1.05), 88 + L * 48 + R(-16, 26) | 0); } leaf(x, y, R(36, 46), 11, a + bend, 120 + L * 44); }
  // Feathery leaves (mara, flamboyant, bamboo)
  for (let L = 0; L < 2; L++) for (let q = 0; q < 13; q++) { const a = q / 13 * 6.283 + L * .24, len = [215, 165][L] * R(.85, 1); for (let i = 2; i < 21; i++) { const t = i / 21, x = 256 + Math.cos(a) * len * t, y = 736 + Math.sin(a) * len * t; for (const s of [-1, 1]) leaf(x, y, 34 * Math.sin(Math.PI * Math.min(1, t * .85 + .12)) + 6, 4.6, a + s * 1.1, 105 + L * 60 + R(-20, 34) | 0); } }
  // Petals in a mass (flamboyant)
  for (let i = 0; i < 150; i++) { const a = R(6.283), r = Math.sqrt(R()) * 88, x = 640 + Math.cos(a) * r, y = 640 + Math.sin(a) * r, v = 150 + i * .6 + R(-20, 15) | 0; for (let k = 0; k < 5; k++) leaf(x, y, R(13, 19), 6, k * 1.257 + a, v); }
  // White temple flowers with a yellow heart
  for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 24 * Math.sqrt(i), x = 896 + Math.cos(a) * r, y = 640 + Math.sin(a) * r; for (let k = 0; k < 5; k++) leaf(x, y, 31, 12, k * 1.257 + a, 232 + R(20) | 0); const h = c.createRadialGradient(x, y, 1, x, y, 15); h.addColorStop(0, '#ffb400'); h.addColorStop(1, 'rgba(255,200,40,0)'); c.fillStyle = h; c.beginPath(); c.arc(x, y, 15, 0, 7); c.fill(); }
  c.strokeStyle = g(190); c.lineWidth = 7; c.beginPath(); c.moveTo(514, 128); c.lineTo(1010, 128); c.stroke(); for (let i = 0; i < 46; i++) { const t = i / 46, x = 520 + t * 480, l = 122 * Math.sin(Math.PI * Math.min(1, t * .82 + .16)) * R(.86, 1); for (const s of [-1, 1]) leaf(x, 128, l, 5.2, s * (1.05 - t * .55), 150 + R(-35, 60) | 0); }
  c.fillStyle = g(178); c.beginPath(); c.moveTo(514, 368); c.bezierCurveTo(600, 250, 900, 250, 1016, 368); c.bezierCurveTo(900, 486, 600, 486, 514, 368); c.fill(); for (let i = 0; i < 70; i++) { const x = 535 + i * 6.7; for (const s of [-1, 1]) { c.strokeStyle = g(150 + R(75) | 0); c.lineWidth = 3; c.beginPath(); c.moveTo(x, 368); c.lineTo(x + 32, 368 + s * 104); c.globalCompositeOperation = 'source-atop'; c.stroke(); c.globalCompositeOperation = 'source-over'; } } c.strokeStyle = g(238); c.lineWidth = 7; c.beginPath(); c.moveTo(514, 368); c.lineTo(1008, 368); c.stroke(); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9; i++) { const x = 580 + R(370), s = i % 2 ? 1 : -1; c.beginPath(); c.moveTo(x, 368 + s * 14); c.lineTo(x + 26, 368 + s * 125); c.lineTo(x + 36, 368 + s * 125); c.fill(); } c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#fff'; c.fillRect(0, 960, 64, 64);
  const d = new Uint8Array(c.getImageData(0, 0, S, S).data.buffer); for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) d[i] = d[i + 1] = d[i + 2] = 130;
  const t = new THREE.DataTexture(d, S, S); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
export const WHITE = [.03, .97];
const geo = (p, n, u) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.userData.uv = true; return g; };
// A curved, V-folded frond or banana leaf using an atlas strip
export function leafGeo(len, wid, droop, n = 6, banana) {
  const p = [], N = [], u = [], v0 = banana ? .254 : .004, v1 = banana ? .466 : .246, W = wid * (banana ? 1.15 : 1.9); const at = i => { const t = i / n; return [t * len * (1 - .15 * droop * t), Math.sin(t * 2.2) * len * .32 - droop * t * t * len * .55, t]; };
  for (let i = 0; i < n; i++) { const [x, y, t] = at(i), [X, Y, T] = at(i + 1), a = Math.atan2(Y - y, X - x), nx = -Math.sin(a), ny = Math.cos(a); for (const s of [-1, 1]) { const f = -.3 * W, q = [[x, y, 0, t], [X, Y, 0, T], [x, y + f, s * W, t], [X, Y, 0, T], [X, Y + f, s * W, T], [x, y + f, s * W, t]]; for (const [a1, b1, c1, tt] of q) { p.push(a1, b1, c1); N.push(nx * .8, ny * .8 + .2, s * .35); u.push(.502 + tt * .49, c1 ? (s < 0 ? v0 : v1) : (v0 + v1) / 2); } } }
  return geo(p, N, u);
}
const TILE = [[.01, .01, .48], [.01, .48, .48], [.502, .502, .246], [.752, .502, .246]];
// Leaf cards scattered over an ellipsoid; normals point away from the crown so it shades as one soft volume.
export function cards(n, cx, cy, cz, rx, ry, rz, size, up = .35, tile = 0) {
  const [tu, tv, ts] = TILE[tile], sh = [], p = [], N = [], u = [], X = new THREE.Vector3(), Y = new THREE.Vector3(), O = new THREE.Vector3(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996 + R(.5), k = R(.72, 1.02); O.set(Math.cos(a) * r, y, Math.sin(a) * r); const px = cx + O.x * rx * k, py = cy + O.y * ry * k, pz = cz + O.z * rz * k; Q.setFromUnitVectors(Z, X.copy(O).add(Y.set(R(-.7, .7), R(-.2, .9), R(-.7, .7))).normalize()); const s = size * R(.75, 1.2) / 2, w = R(6.283); X.set(Math.cos(w), Math.sin(w), 0).applyQuaternion(Q).multiplyScalar(s); Y.set(-Math.sin(w), Math.cos(w), 0).applyQuaternion(Q).multiplyScalar(s);
    for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const vx = px + X.x * e + Y.x * f, vy = py + X.y * e + Y.y * f, vz = pz + X.z * e + Y.z * f; p.push(vx, vy, vz); let nx = (vx - cx) / rx, ny = (vy - cy) / ry + up, nz = (vz - cz) / rz; const l = Math.hypot(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l); u.push(tu + (e < 0 ? 0 : ts), tv + (f < 0 ? 0 : ts)); const ly = (vy - cy) / ry, lr = Math.hypot((vx - cx) / rx, ly, (vz - cz) / rz); sh.push(Math.min(1.45, .8 + .32 * Math.min(1.2, lr) + .3 * ly)); } }
  const g = geo(p, N, u); g.userData.sh = sh; return g;
}
// Foliage shading: no back-face flip (keeps cards soft), light bleeding through, alpha kept solid in the distance
export function leafy(m) {
  const prev = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { prev?.(s, r); s.uniforms.uWd = WIND; s.vertexShader = 'uniform vec2 uWd;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
{mat3 im=mat3(1.);vec3 io=vec3(0.);
#ifdef USE_INSTANCING
im=mat3(instanceMatrix);io=instanceMatrix[3].xyz;
#endif
float hy=clamp(position.y/9.,0.,1.4),lf=step(uv.y,.94),ph=uWd.x+(io.x+io.z)*.13,gu=.65+.35*sin(uWd.x*.31+io.x*.02+io.z*.013);vec3 w=vec3(.35+.65*sin(ph*1.1),0.,.5*cos(ph*.83))*hy*hy*.16;
w+=lf*(vec3(sin(uWd.x*3.1+position.x*1.7+position.z*2.3+io.x),sin(uWd.x*2.7+position.y*2.1+position.x*1.3),cos(uWd.x*3.4+position.z*1.9+position.y))*.035+vec3(0.,sin(ph*1.9+position.x*.4+position.z*.7)*length(position.xz)*.022,0.))*(.3+hy);transformed+=(w*uWd.y*gu)*im;}`); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <map_fragment>', '#include <map_fragment>\n{vec2 dx=dFdx(vMapUv*1024.),dy=dFdy(vMapUv*1024.);diffuseColor.a*=1.+max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))))*.3;}')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS>0\n{float bk=pow(max(0.,dot(-geometryViewDir,directionalLights[0].direction)),3.)*.5+max(0.,-dot(normal,directionalLights[0].direction))*.22;reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.15,1.25,.5)*directionalLights[0].color*bk*.4;}\n#endif'); }; const k = m.customProgramCacheKey?.() || ''; m.customProgramCacheKey = () => 'leafy' + k; return m;
}

// ---------- Grass: a tile of tufts that wraps around the camera; height and colour come from terrain textures ----------
export function makeGrass(HT, CT, box, n) {
  const T = 84, B = 6, p = [], c = [], g = new THREE.InstancedBufferGeometry(); for (let i = 0; i < B; i++) { const a = R(6.283), dx = Math.cos(a), dz = Math.sin(a), ox = R(-.28, .28), oz = R(-.28, .28), h = R(.24, .62), w = R(.018, .036), bx = R(-.25, .25), bz = R(-.25, .25); const v = (s, t) => { p.push(ox + dx * w * s * (1 - t) + bx * t * t, h * t, oz + dz * w * s * (1 - t) + bz * t * t); c.push(t); }; v(-1, 0); v(1, 0); v(1, .55); v(-1, 0); v(1, .55); v(-1, .55); v(-1, .55); v(1, .55); v(0, 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('gt', new THREE.Float32BufferAttribute(c, 1)); const o = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) o[i] = R(); g.setAttribute('off', new THREE.InstancedBufferAttribute(o, 3)); g.instanceCount = n;
  const U = { uH: { value: HT }, uC: { value: CT }, uB: { value: box }, uCam: { value: new THREE.Vector2() }, uT: { value: 0 }, uP: { value: new THREE.Vector3() }, uS: { value: new THREE.Vector3() } };
  const m = new THREE.MeshStandardMaterial({ roughness: .85, side: THREE.DoubleSide }); m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = 'attribute vec3 off;attribute float gt;uniform sampler2D uH,uC;uniform vec4 uB;uniform vec2 uCam;uniform float uT;uniform vec3 uP,uS;varying vec3 vG;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec2 b=off.xy*${T}.;vec2 w=b+floor((uCam-b)/${T}.+.5)*${T}.;vec4 gc=texture2D(uC,(w-uB.xy)/uB.zw);float d=distance(w,uCam);float k=smoothstep(.35,.6,gc.a+off.z*.15)*smoothstep(${T / 2}.,${T / 2 - 16}.,d)*(.6+.75*off.z)*mix(.22,1.,smoothstep(uS.z-2.5,uS.z,distance(w,uS.xy)));float an=off.z*6.283;mat2 ro=mat2(cos(an),sin(an),-sin(an),cos(an));vec3 transformed=position*k;transformed.xz=ro*transformed.xz;float wd=sin(uT*1.7+w.x*.16+w.y*.11)+.5*sin(uT*3.1+w.x*.4);transformed.xz+=vec2(.11,.07)*wd*gt*gt*k;vec2 pd=w-uP.xz;float pl=length(pd);transformed.xz+=pd/max(pl,.1)*gt*k*.5*smoothstep(1.7,.4,pl);transformed.y*=1.-.5*smoothstep(1.5,.3,pl);transformed.xz+=w;transformed.y+=texture2D(uH,(w-uB.xy)/uB.zw).r-.03;if(k<.05)transformed=vec3(0.,-99.,0.);vG=gc.rgb*mix(.5,1.5,gt)*(.8+.4*off.z);`);
    s.fragmentShader = 'varying vec3 vG;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=vG;').replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.userData.U = U; return mesh;
}
