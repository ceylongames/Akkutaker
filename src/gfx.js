// ============ RENDERING: procedural PBR surfaces, sky + reflections, post-processing ============
import { THREE, G, clamp } from './config.js';

// ---------- Tileable texture library (normal.xy, albedo, roughness) baked into one texture array ----------
const S = 512; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const NT = Array.from({ length: 8 }, () => Float32Array.from({ length: 65536 }, rnd));
const vn = (x, y, p, k = 0) => { const t = NT[k & 7], xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), m = q => ((q % p) + p) % p, x0 = m(xi), x1 = m(xi + 1), y0 = m(yi) * 256, y1 = m(yi + 1) * 256; return (t[y0 + x0] * (1 - u) + t[y0 + x1] * u) * (1 - v) + (t[y1 + x0] * (1 - u) + t[y1 + x1] * u) * v; };
const fbm = (u, v, p, o = 4, k = 0) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * vn(u * p, v * p, p, k + i); p *= 2; a *= .5; } return s; };
const h2 = (a, b, k = 0) => NT[k][((a & 255) << 8) + (b & 255)], st = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// Each returns [height, albedo (0.5 = unchanged), roughness]
const LAY = [
  (u, v) => { const n = fbm(u, v, 8, 4); return [n * .15, .46 + n * .08, .62 + n * .2]; }, // 0 painted / misc
  (u, v) => { const n = fbm(u, v, 6, 5), f = vn(u * 128, v * 128, 128, 3), c = Math.abs(fbm(u, v, 4, 5, 2) - .48), cr = st(.012, .0, c) * st(.45, .6, fbm(u, v, 3, 2, 5)); return [n * .5 + f * .16 - cr * .5, .36 + n * .24 + f * .05 - cr * .22, .86 + f * .1]; }, // 1 plaster
  (u, v) => { const R = 12, C = 16, r = Math.floor(v * R), y = v * R - r, cx = u * C + (r & 1) * .5, c = Math.floor(cx), x = cx - c, a = 1 - (x * 2 - 1) ** 2, t = h2(((c % C) + C) % C, r), n = fbm(u, v, 16, 3); return [Math.sqrt(a) * .9 + (1 - y) * .8 + n * .12, .27 + a * .14 + t * .2 + n * .12 - st(.86, 1, y) * .22, .8 + n * .15]; }, // 2 clay roof tiles
  (u, v) => { const a = vn(u * 170, v * 170, 170, 1), b = vn(u * 85, v * 85, 85, 2), n = fbm(u, v, 4, 4), cr = st(.007, 0, Math.abs(fbm(u, v, 5, 4, 3) - .47)) * st(.5, .6, fbm(u, v, 4, 2, 6)); return [a * .4 + b * .35 - cr * .6, .35 + a * .14 + b * .08 + n * .16 - cr * .1, .84 + a * .1 - n * .1]; }, // 3 asphalt
  (u, v) => { const N = 6, X = u * N, Y = v * N, c = Math.floor(X), r = Math.floor(Y), x = X - c, y = Y - r, e = Math.min(x, 1 - x, y, 1 - y), j = st(0, .035, e), n = fbm(u, v, 16, 4), t = h2(c, r, 1); return [j * .8 + n * .22, .3 + j * .13 + t * .08 + n * .1, .82 + n * .14]; }, // 4 paving slabs
  (u, v) => { const n = fbm(u, v, 10, 4), a = vn(u * 170, v * 170, 170, 1), b = vn(u * 92, v * 92, 92, 2), c = vn(u * 256, v * 256, 256, 3); return [a * .5 + b * .5 + n * .5, .24 + n * .26 + a * .14 + b * .1 + c * .04, .92]; }, // 5 grass
  (u, v) => { const n = fbm(u, v, 8, 5), a = vn(u * 150, v * 150, 150, 1), p = st(.78, .9, vn(u * 46, v * 46, 46, 2)); return [n * .5 + a * .16 + p * .12, .33 + n * .28 + a * .07 + p * .03, .95 - p * .1]; }, // 6 dirt
  (u, v) => { const R = 18, C = 7, r = Math.floor(v * R), y = v * R - r, cx = u * C + (r & 1) * .5, c = Math.floor(cx), x = cx - c, j = st(.0, .04, Math.min(x, 1 - x)) * st(0, .12, Math.min(y, 1 - y)), t = h2(((c % C) + C) % C, r, 2), n = fbm(u, v, 24, 3); return [j * .9 + n * .25, .24 + j * (.1 + t * .16) + n * .12, .85 + n * .1]; }, // 7 brick
  (u, v) => { const N = 6, X = u * N, c = Math.floor(X), x = X - c, j = st(0, .04, Math.min(x, 1 - x)), g = vn(u * 90, v * 6, 90, c), n = fbm(u, v, 6, 4, c); return [j * .7 + g * .3, .27 + j * .1 + g * .14 + n * .1 + h2(c, 3, 3) * .07, .78 + g * .14]; }, // 8 planks / bark
  (u, v) => { const a = 1 - Math.abs(fbm(u, v, 5, 5) * 2 - 1), b = 1 - Math.abs(fbm(u, v, 9, 4, 3) * 2 - 1); return [a * a * 1.6 + b * .8, a, .1]; }, // 9 water ripples
  (u, v) => { const a = Math.sin(u * Math.PI * 2 * 90) * .5 + .5, b = Math.sin(v * Math.PI * 2 * 90) * .5 + .5, n = fbm(u, v, 5, 4); return [a * b * .3 + n * 1.6, .43 + a * b * .05 + n * .07, .9]; }, // 10 cloth weave
];
export const LAYER = { misc: 0, plaster: 1, tile: 2, asphalt: 3, slab: 4, grass: 5, dirt: 6, brick: 7, wood: 8, water: 9, cloth: 10 };
function bake() {
  const d = new Uint8Array(S * S * 4 * LAY.length), H = new Float32Array(S * S); LAY.forEach((f, l) => { const o = l * S * S * 4, K = [2, 3, 4, 2.4, 2.6, 4, 3.5, 3.5, 3.2, 9, 3][l]; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, r = f(x / S, y / S); H[i] = r[0]; d[o + i * 4 + 2] = clamp(r[1]) * 255; d[o + i * 4 + 3] = clamp(r[2]) * 255; }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, nx = (H[y * S + (x + S - 1) % S] - H[y * S + (x + 1) % S]) * K, ny = (H[((y + S - 1) % S) * S + x] - H[((y + 1) % S) * S + x]) * K, n = 1 / Math.hypot(nx, ny, 1); d[o + i * 4] = (nx * n * .5 + .5) * 255; d[o + i * 4 + 1] = (ny * n * .5 + .5) * 255; } });
  const t = new THREE.DataArrayTexture(d, S, S, LAY.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export const GU = { surf: { value: bake() }, wet: { value: 0 }, time: { value: 0 }, sunD: { value: new THREE.Vector3(0, 1, 0) }, sunC: { value: new THREE.Color() }, cloud: { value: new THREE.Vector3() } };
// Shadows of drifting clouds: needs the texture library and a ground position
export const CLOUD = p => `{vec2 cq=${p}*.00062+uCl.xy;float cn=textureLod(uSurf,vec3(cq,6.),2.).b*.62+textureLod(uSurf,vec3(cq*2.7+.37,6.),2.).b*.38;sCl=1.-.55*uCl.z*smoothstep(.485,.535,cn);}`;
const SCALE = '[11](.2,.13,.16,.16,.2,.19,.13,.22,.25,.06,.5)';
// Adds world-space texture detail to a MeshStandardMaterial. mode: 'mt' reads a per-vertex layer, 'ground' blends grass/dirt by colour.
export function surface(m, mode = 'mt', o = {}) {
  const prev = m.onBeforeCompile; m.onBeforeCompile = (s, r) => {
    prev?.(s, r); s.uniforms.uSurf = GU.surf; s.uniforms.uWet = GU.wet; s.uniforms.uCl = GU.cloud;
    s.vertexShader = 'varying vec3 vSW;varying vec3 vSN;' + (mode === 'mt' ? 'attribute float mt;flat varying float vMt;\n' : '\n') + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
vec4 sq=vec4(transformed,1.);vec3 sn=normal;
#ifdef USE_INSTANCING
sq=instanceMatrix*sq;sn=mat3(instanceMatrix)*sn;
#endif
vSW=(modelMatrix*sq).xyz;vSN=mat3(modelMatrix)*sn;${mode === 'mt' ? 'vMt=mt;' : ''}`);
    const obj = o.local ? 'vSL' : 'vSW';
    s.fragmentShader = 'varying vec3 vSW;varying vec3 vSN;uniform highp sampler2DArray uSurf;uniform float uWet;uniform vec3 uCl;\n#define CLOUDS\nfloat sCl=1.;float sR=1.;vec3 sNW;const float sSc[11]=float' + SCALE + ';' + (mode === 'mt' ? 'flat varying float vMt;' : '') + '\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
${CLOUD('vSW.xz')}
{vec3 wn=normalize(vSN);vec2 td=abs(wn.y)>.985?vec2(1.,0.):normalize(vec2(wn.z,-wn.x));vec3 sT=vec3(td.x,0.,td.y),sB=normalize(cross(wn,sT));vec2 uv=vec2(dot(${obj},sT),dot(${obj},sB));vec4 tx;float big=texture(uSurf,vec3(uv*.021,1.)).b*2.;float up=smoothstep(.6,.95,wn.y);float ns=1.;
${mode === 'ground' ? `float gw=smoothstep(.01,.07,diffuseColor.g-diffuseColor.r);float br=texture(uSurf,vec3(uv*.013,6.)).b;gw*=smoothstep(.36,.5,br+.1);vec4 a=texture(uSurf,vec3(uv*.17,5.)),a2=texture(uSurf,vec3(uv.yx*.043,5.)),b=texture(uSurf,vec3(uv*.11,6.));a=mix(a,a2,.4);tx=mix(b,a,gw);diffuseColor.rgb=mix(mix(diffuseColor.rgb,vec3(.33,.24,.14),.45),diffuseColor.rgb,gw);diffuseColor.rgb*=.62+.55*big;`
    : `int L=int(vMt+.5);tx=texture(uSurf,vec3(uv*sSc[L],float(L)));if(L==1||L==4||L==3){diffuseColor.rgb*=.5+.52*big;float str=texture(uSurf,vec3(uv*vec2(.09,.012),1.)).b;if(L==1&&up<.5)diffuseColor.rgb*=.72+.6*str;}if(L==0)ns=.4;`}
diffuseColor.rgb*=tx.b*2.;sR=tx.a;float pud=smoothstep(.36,.46,texture(uSurf,vec3(vSW.xz*.016,1.)).b)*up*uWet;diffuseColor.rgb*=1.-.42*uWet*up-.12*uWet;sR=mix(sR,mix(.38,.04,pud),uWet*up);ns*=1.-pud*.92;vec3 nt=vec3((tx.rg*2.-1.)*ns,1.);sNW=normalize(sT*nt.x+sB*nt.y+wn*nt.z);}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness*sR,.04,1.);').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(sNW,0.)).xyz);');
  }; const pk = m.customProgramCacheKey?.() || ''; m.customProgramCacheKey = () => 'surf' + mode + (o.key || '') + pk; return m;
}

// ---------- Fog: softer exponential falloff everywhere ----------
THREE.ShaderChunk.fog_fragment = '#ifdef USE_FOG\nfloat fogFactor=1.-exp(-pow(max(0.,vFogDepth-fogNear*.25)/fogFar*2.1,1.7));gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogFactor);\n#endif';

// One sun, two shadow maps: a sharp one around the player and a wide one (redrawn only now and then) for everything further off
{ const k = 'lights_fragment_begin', c = THREE.ShaderChunk[k], a = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', i = c.indexOf(a); THREE.ShaderChunk[k] = c.slice(0, i) + `#if NUM_DIR_LIGHTS == 2 && defined( RE_Direct ) && defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2
	getDirectionalLightInfo( directionalLights[ 0 ], directLight );
	#ifdef CLOUDS
	directLight.color *= sCl;
	#endif
	if ( receiveShadow ) { vec3 c0 = vDirectionalShadowCoord[ 0 ].xyz, c1 = vDirectionalShadowCoord[ 1 ].xyz; vec2 e0 = abs( c0.xy - .5 ), e1 = abs( c1.xy - .5 ); float k0 = smoothstep( .44, .495, max( e0.x, e0.y ) ), k1 = smoothstep( .42, .495, max( e1.x, e1.y ) ), s0 = 1., s1 = 1.; DirectionalLightShadow D;
	if ( k0 < 1. ) { D = directionalLightShadows[ 0 ]; s0 = getShadow( directionalShadowMap[ 0 ], D.shadowMapSize, D.shadowBias, D.shadowRadius, vDirectionalShadowCoord[ 0 ] ); }
	if ( k0 > 0. && k1 < 1. ) { D = directionalLightShadows[ 1 ]; s1 = mix( getShadow( directionalShadowMap[ 1 ], D.shadowMapSize, D.shadowBias, D.shadowRadius, vDirectionalShadowCoord[ 1 ] ), 1., k1 ); }
	directLight.color *= mix( s0, s1, k0 ); }
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#elif` + c.slice(i + 3); }

// Highlights are clamped so tiny sun glints cannot overflow the HDR buffer
THREE.ShaderChunk.opaque_fragment += '\ngl_FragColor.rgb=clamp(gl_FragColor.rgb,vec3(0.),vec3(14.));\n';
// ---------- Sky: gradient, sun, moon, stars and drifting clouds ----------
const skyF = `varying vec3 p;uniform vec3 a,b,sc,sd;uniform float n,rain,t,env;
float h(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}float vn(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 q){float s=0.,m=.5;for(int i=0;i<5;i++){s+=m*vn(q);q=q*2.03+vec2(17.1,9.2);m*=.5;}return s;}
void main(){vec3 d=normalize(p);float y=max(d.y,0.);vec3 c=mix(b,a,pow(smoothstep(0.,.62,y),.62));float mu=max(dot(d,sd),0.),day=1.-n;
c+=sc*(pow(mu,6.)*.16+pow(mu,64.)*.5)*day*(1.-rain)*(1.-.4*y);c+=sc*smoothstep(.9994,.99975,mu)*28.*day*(1.-rain)*(1.-env*.7);
if(env<.5){vec2 sg=vec2(atan(d.x,d.z)*110.,d.y*140.),g=floor(sg);c+=step(.988,h(g))*(1.-smoothstep(.03,.04+.1*h(g+3.),length(fract(sg)-.5)))*smoothstep(.55,1.,n)*smoothstep(.05,.3,d.y)*1.1*(1.-rain);}
vec3 md=normalize(vec3(-.5,.34,-.75));float m=distance(d,md);c+=smoothstep(.5,1.,n)*(1.-rain)*((1.-smoothstep(.038,.041,m))*vec3(2.2,2.1,1.8)*(.75+.35*vn(d.xy*40.))+.12*exp(-m*7.)*vec3(.7,.75,1.));
if(d.y>.015){vec2 q=d.xz/(d.y+.16)*1.35+t*.006;float cv=mix(.5,.2,rain),f=fb(q),f2=fb(q*1.02+sd.xz*.16);float k=smoothstep(cv,cv+.3,f)*smoothstep(.015,.16,d.y);float lit=clamp((f-f2)*2.6+.62,0.,1.);vec3 cc=mix(mix(a,b,.55)*.62,sc*(.85*day+.12)+b*.38,lit);cc=mix(cc,vec3(.2,.23,.28)*(1.-.7*n),rain*.8);cc+=sc*pow(mu,10.)*.5*day*(1.-rain);c=mix(c,cc,k*(.88-.25*n));}
if(d.y<0.)c=mix(b,vec3(.16,.17,.12)*(1.1-n*.85),env*smoothstep(0.,-.08,d.y));gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`;
export const skyU = { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, sc: { value: new THREE.Color() }, sd: { value: new THREE.Vector3(0, 1, 0) }, n: { value: 0 }, rain: { value: 0 }, t: { value: 0 }, env: { value: 0 } };
const mkSky = env => new THREE.Mesh(new THREE.SphereGeometry(env ? 40 : 850, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...skyU, env: { value: env } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: skyF }));
export function makeSky(scene) { const s = mkSky(0); s.frustumCulled = false; s.renderOrder = -1; scene.add(s); return s; }

let R, pm, envScene, envRT, lastE = [-9, -9]; const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), fsC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsS = new THREE.Scene(); quad.frustumCulled = false; fsS.add(quad);
const fs = (frag, uniforms, o = {}) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vUv;\n' + frag, ...o });
export function updateEnvMap(scene, key, force) { if (!force && Math.abs(key[0] - lastE[0]) < .12 && Math.abs(key[1] - lastE[1]) < .12) return; lastE = [...key]; const old = envRT; envRT = pm.fromScene(envScene, .01, .1, 100); scene.environment = envRT.texture; old?.dispose(); }

// ---------- Post: HDR target -> ambient occlusion -> bloom -> filmic grade ----------
const V2 = (x, y) => new THREE.Vector2(x, y); let rt, ao, mips = [], M; export const POST = { ao: 1, bloom: .11, exposure: 1.0, speed: 0, hurt: 0, sat: 1.06, tint: new THREE.Color(1, 1, 1) };
export function initGfx(renderer) {
  R = renderer; pm = new THREE.PMREMGenerator(R); envScene = new THREE.Scene(); envScene.add(mkSky(1)); const u = v => ({ value: v });
  M = {
    ao: fs(`uniform sampler2D d;uniform vec2 px;uniform mat4 ip;uniform float pj;vec3 P(vec2 u){u=(floor(u/px)+.5)*px;vec4 c=ip*vec4(vec3(u,texture2D(d,u).r)*2.-1.,1.);return c.xyz/c.w;}
void main(){vec2 U=(floor(gl_FragCoord.xy)*2.+.5)*px;float z=texture2D(d,U).r;if(z>=.99999){gl_FragColor=vec4(1.);return;}vec3 p=P(U);vec3 pr=P(U+vec2(px.x,0.)),pl=P(U-vec2(px.x,0.)),pt=P(U+vec2(0.,px.y)),pb=P(U-vec2(0.,px.y));vec3 dx=abs(pr.z-p.z)<abs(p.z-pl.z)?pr-p:p-pl,dy=abs(pt.z-p.z)<abs(p.z-pb.z)?pt-p:p-pb;vec3 n=normalize(cross(dx,dy));float r0=6.2831*fract((mod(floor(gl_FragCoord.x),4.)*4.+mod(floor(gl_FragCoord.y),4.)*7.)*.4375+mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y)*2.,4.)*.0625);float o=0.;float R=min(1.7*pj/-p.z,.16);
for(int i=0;i<14;i++){float fi=(float(i)+.5)/14.,a=r0+float(i)*2.39996,r=R*fi*fi+px.x*1.5;vec3 q=P(U+vec2(cos(a),sin(a))*r*vec2(px.x/px.y,1.));vec3 v=q-p;float l=dot(v,v);o+=max(dot(v,n)-.02-.0012*-p.z,0.)/(l+.06)*smoothstep(5.,1.,l);}
gl_FragColor=vec4(vec3(clamp(1.-o*.3,0.,1.)),1.);}`, { d: u(null), px: u(V2()), ip: u(new THREE.Matrix4()), pj: u(1) }),
    down: fs(`uniform sampler2D s;uniform vec2 px;uniform float th;void main(){vec3 c=vec3(0.);c+=min(texture2D(s,vUv+px*vec2(-1,-1)).rgb,vec3(40.));c+=min(texture2D(s,vUv+px*vec2(1,-1)).rgb,vec3(40.));c+=min(texture2D(s,vUv+px*vec2(-1,1)).rgb,vec3(40.));c+=min(texture2D(s,vUv+px*vec2(1,1)).rgb,vec3(40.));c*=.25;if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th*.6,th*1.7,l);}gl_FragColor=vec4(c,1.);}`, { s: u(null), px: u(V2()), th: u(0) }),
    up: fs(`uniform sampler2D s;uniform vec2 px;void main(){vec3 c=texture2D(s,vUv).rgb*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=texture2D(s,vUv+o*px).rgb;c+=texture2D(s,vUv+(i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1))*px).rgb*2.;}gl_FragColor=vec4(c/16.,1.);}`, { s: u(null), px: u(V2()) }, { blending: THREE.AdditiveBlending, transparent: true }),
    out: fs(`uniform sampler2D s,a,b,d;uniform vec2 px;uniform float bl,ex,t,sp,sat,aoK,nr,fr;uniform vec3 tint;uniform mat4 ip,pj,cw;uniform highp sampler2DArray sf;uniform float wT,wK,fgF;
float Z(vec2 u){float z=texture2D(d,u).r;return nr*fr/(fr-z*(fr-nr));}vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 x=v*(v+.0245786)-.000090537,y=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(x/y),0.,1.);}
// Water mirrors what is on screen: follow the reflected ray until it runs into something
vec3 mirror(vec3 c,float wa){float d0=texture2D(d,vUv).r;vec4 h=ip*vec4(vec3(vUv,d0)*2.-1.,1.);vec3 P=h.xyz/h.w;float vd=length(P);if(vd>900.)return c;vec3 w=(cw*vec4(P,1.)).xyz,V=P/vd;float q=wT;
vec2 n=texture(sf,vec3(w.xz*.035+vec2(q*.012,q*.009),9.)).rg+texture(sf,vec3(w.zx*.021-vec2(q*.008,-q*.011),9.)).rg+texture(sf,vec3(w.xz*.13+vec2(-q*.03,q*.024),9.)).rg*.6-1.3;vec3 N=normalize(vec3(n.x*.16,1.,n.y*.16)*mat3(cw));N=normalize(mix(N,vec3(0.,1.,0.)*mat3(cw),smoothstep(30.,300.,vd)*.7));
float ct=clamp(-dot(V,N),0.,1.),F=.03+.97*pow(1.-ct,4.);if(F<.04)return c;vec3 r=reflect(V,N);float up=(mat3(cw)*r).y;if(up<.004)return c;F*=smoothstep(.004,.05,up);float st=.35+vd*.02,t=st*(.6+.8*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5));vec2 u;float hit=0.;
for(int i=0;i<30;i++){vec3 Q=P+r*t;if(Q.z>-nr)break;vec4 e=pj*vec4(Q,1.);u=e.xy/e.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float z=Z(u),g=-Q.z-z;if(g>0.&&g<st*2.+.6&&z<fr*.9){float a=t-st,b=t;for(int k=0;k<5;k++){float m=(a+b)*.5;vec3 M=P+r*m;vec4 f=pj*vec4(M,1.);u=f.xy/f.w*.5+.5;if(-M.z>Z(u))b=m;else a=m;}hit=1.;break;}st*=1.16;t+=st;}
if(hit<.5)return c;vec4 R=texture2D(s,u);vec2 ed=smoothstep(vec2(0.),vec2(.09),u)*smoothstep(vec2(0.),vec2(.09),1.-u);return mix(c,min(R.rgb,vec3(6.)),F*.9*wa*wK*ed.x*ed.y*R.a*exp(-pow(vd/fgF*2.1,1.7)));}
void main(){vec2 q=vUv-.5;float r2=dot(q,q);vec3 c=texture2D(s,vUv).rgb;if(sp>.01){float w=sp*smoothstep(.05,.45,r2);for(int i=1;i<6;i++)c+=texture2D(s,vUv-q*float(i)*.012*w).rgb;c/=6.;}
if(wK>0.){float wa=1.-texture2D(s,vUv).a;if(wa>.03)c=mirror(c,wa);}
float z=Z(vUv),o=0.,ww=0.;for(int x=-1;x<3;x++)for(int y=-1;y<3;y++){vec2 u=vUv+(vec2(x,y)-.5)*px*2.;float w=exp(-abs(Z(u)-z)/(z*.02+.05));o+=texture2D(a,u).r*w;ww+=w;}o=mix(1.,o/max(ww,.001),aoK*smoothstep(260.,60.,z));float lum=dot(c,vec3(.2126,.7152,.0722));c*=mix(o,1.,smoothstep(1.2,4.,lum));
c+=texture2D(b,vUv).rgb*bl;c*=ex*1.75*tint;c=aces(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=mix(c,c*c*(3.-2.*c),.12);c*=1.-r2*.36;c+=(fract(sin(dot(gl_FragCoord.xy+t,vec2(12.9898,78.233)))*43758.5453)-.5)*.009;
gl_FragColor=vec4(mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c)),1.);}`, { s: u(null), a: u(null), b: u(null), d: u(null), px: u(V2()), bl: u(0), ex: u(1), t: u(0), sp: u(0), sat: u(1), aoK: u(1), nr: u(.4), fr: u(900), tint: u(POST.tint), ip: u(new THREE.Matrix4()), pj: u(new THREE.Matrix4()), cw: u(new THREE.Matrix4()), sf: GU.surf, wT: GU.time, wK: u(1), fgF: u(1700) }),
  };
}
export function sizeGfx() {
  const s = R.getDrawingBufferSize(V2()), w = Math.max(2, s.x), h = Math.max(2, s.y); rt?.dispose(); rt?.depthTexture?.dispose(); ao?.dispose(); mips.forEach(m => m.dispose()); const H = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  rt = new THREE.WebGLRenderTarget(w, h, { ...H, depthBuffer: true, samples: POST.low ? 0 : 4 }); rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); ao = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false }); mips = [1, 2, 3, 4, 5, 6].map(i => new THREE.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), H));
}
const pass = (m, to) => { quad.material = m; R.setRenderTarget(to); R.render(fsS, fsC); };
export function renderFrame(scene, cam) {
  if (!rt) sizeGfx(); const ac = R.autoClear; R.info.autoReset = false; R.info.reset(); R.setRenderTarget(rt); R.clear(); R.render(scene, cam); const tris = R.info.render.triangles, calls = R.info.render.calls; R.autoClear = false; const w = rt.width, h = rt.height, U = k => M[k].uniforms;
  U('ao').d.value = rt.depthTexture; U('ao').px.value.set(1 / w, 1 / h); U('ao').ip.value.copy(cam.projectionMatrixInverse); U('ao').pj.value = cam.projectionMatrix.elements[5] * .5; pass(M.ao, ao);
  let src = rt.texture; mips.forEach((m, i) => { U('down').s.value = src; U('down').px.value.set(.5 / m.width, .5 / m.height); U('down').th.value = i ? 0 : 1.0; pass(M.down, m); src = m.texture; }); for (let i = mips.length - 1; i > 0; i--) { U('up').s.value = mips[i].texture; U('up').px.value.set(1 / mips[i].width, 1 / mips[i].height); pass(M.up, mips[i - 1]); }
  const o = U('out'); o.s.value = rt.texture; o.a.value = ao.texture; o.b.value = mips[0].texture; o.d.value = rt.depthTexture; o.px.value.set(1 / w, 1 / h); o.bl.value = POST.bloom; o.ex.value = POST.exposure; o.t.value = G.t % 97; o.sp.value = POST.speed; o.sat.value = POST.sat; o.aoK.value = POST.ao; o.ip.value.copy(cam.projectionMatrixInverse); o.pj.value.copy(cam.projectionMatrix); o.cw.value.copy(cam.matrixWorld); o.wK.value = POST.low ? 0 : 1; o.fgF.value = scene.fog?.far || 1700; o.nr.value = cam.near; o.fr.value = cam.far; pass(M.out, null); R.autoClear = ac; POST.tris = tris; POST.calls = calls;
}
