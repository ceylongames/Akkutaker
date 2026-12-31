// ============ WATER: one swell shared by the shader and by everything that floats, plus ripple rings ============
import { THREE, G, clamp } from './config.js';
export const SEA = -1.2, WU = { uRip: { value: Array.from({ length: 20 }, () => new THREE.Vector4(0, 0, -99, 0)) }, uRn: { value: 0 }, uAm: { value: 1 } };
let ri = 0, ground = () => -4; export const setGround = f => { ground = f; };
export function ripple(x, z, s = 1) { WU.uRip.value[ri].set(x, z, G.t, s); ri = (ri + 1) % 20; }
const WV = [[.105, .07, .85, .34], [-.09, .2, 1.3, .17], [.34, .22, 1.9, .085], [-.31, .47, 2.5, .05]];
export function waveY(x, z) { const d = clamp((SEA - ground(x, z) - .1) / 2.6), a = d * d * (3 - 2 * d) * WU.uAm.value; let h = 0; for (const [i, j, w, k] of WV) h += k * Math.sin(x * i + z * j + G.t * w); return SEA + h * a; }
export const GLSL = { fn: `vec3 swell(vec2 p,float t){vec3 r=vec3(0.);${WV.map(([i, j, w, k]) => `{float q=p.x*${i.toFixed(3)}+p.y*${j.toFixed(3)}+t*${w.toFixed(3)};r+=vec3(${k.toFixed(3)}*sin(q),${(k * i).toFixed(5)}*cos(q),${(k * j).toFixed(5)}*cos(q));}`).join('')}return r;}\n`,
  // rings spreading from splashes, and the pock marks of rain
  rip: `vec2 rn=vec2(0.);float rf=0.;for(int i=0;i<20;i++){vec4 r=uRip[i];float ag=uT-r.z;if(ag<3.4&&ag>=0.){vec2 e=wp-r.xy;float d=length(e),q=d-ag*3.6-.3,k=r.w*exp(-q*q*(d<3.?2.2:1.1))*(1.-ag/3.4)/(1.+ag*.5);rn+=e/max(d,.1)*cos(q*3.6)*k*1.5;rf+=k*k*.55;}}
if(uRn>.05&&vViewPosition.z<70.)for(int j=0;j<2;j++){vec2 g=wp*(j==0?.9:1.37)+float(j)*7.3,c=floor(g);float h=fract(sin(dot(c,vec2(12.98,78.23)))*43758.5),a=fract(uT*1.4+h);vec2 e=fract(g)-.5-vec2(h-.5,fract(h*7.)-.5)*.5;float d=length(e),q=(d-a*.42)*16.;rn+=e/max(d,.02)*cos(q)*exp(-q*q*.5)*(1.-a)*uRn*.8;}` };
// Dense around the camera, stretched out to the horizon: real moving water where you can see it move
export function seaGrid() { const n = 170, g = new THREE.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, f = t => t * 125 + Math.sign(t) * Math.abs(t) ** 9 * 3300; for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i)), 0, f(p.getZ(i))); return g; }
