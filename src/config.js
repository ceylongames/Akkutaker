// ============ CONFIG & CONSTANTS ============
import * as THREE from 'three';
import { growIsland, LOC2 } from './island.js';
import { M } from './lanka.js';
export { THREE };

// Shared mutable game state. Every module reads/writes this one object.
export const G = {
  t: 0, mode: 'menu', paused: false, talking: false, hour: 21, timeFlow: true, rain: 0,
  keys: {}, player: null, vehicles: [], foes: [], peds: [], projs: [], picks: [],
  heat: 0, hidden: 0, smoke: 0, m: null, camYaw: Math.PI, shake: 0, camMode: 'follow', arena: null,
  env: { tint: new THREE.Color(1, 1, 1), night: 0 }, save: null, muteTraffic: false,
};

// UI is a shared object that ui.js fills in, so lower layers can call it without import cycles.
export const UI = {};
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.random() * a.length | 0];
export const hyp = Math.hypot;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export const stars = () => Math.min(5, Math.floor(G.heat + 0.001));
export const rs = n => 'Rs. ' + Math.round(n).toLocaleString('en-US');
// Seeded generator so the city is identical on every load.
let seed = 87; export const srand = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
export const spick = a => a[srand(a.length) | 0];

// ---- Road graph (x east, z south). The island is a compressed Sri Lanka. ----
export const NODES = {
  N0: [-130, -100], N1: [-65, -100], N2: [0, -100], N3: [65, -100], N4: [130, -100],
  M0: [-130, -160], M1: [-65, -160], M2: [0, -160], M3: [65, -160], M4: [130, -160],
  W1: [-130, 0], E1: [130, 0],
  S0: [-130, 110], S1: [-65, 110], S2: [0, 110], S3: [65, 110], S4: [130, 110], P1: [-130, 175],
  R1: [-210, 0], R2: [-280, 20], H1: [-360, 20], H2: [-425, 20],
  C00: [-480, -60], C01: [-480, 20], C02: [-480, 100], C10: [-540, -60], C11: [-540, 20], C12: [-540, 100],
  C20: [-610, -60], C21: [-610, 20], C22: [-610, 100], PT: [-610, 165], A1: [-540, -130], A2: [-470, -172],
  Y1: [0, 185], X1: [-100, 255], X2: [-220, 280], X3: [-360, 245], X4: [-480, 175],
  Y2: [45, 260], Y3: [70, 330],
  B1: [-185, -195], B2: [-215, -240], D1: [190, -205], D2: [245, -250], K1: [195, -112], K2: [240, -125],
  V1: [195, -20], V2: [255, -35],
  T1: [200, 145], T2: [270, 165], T3: [335, 215], T4: [400, 180], T5: [390, 110], T6: [320, 90],
  T7: [420, 265], Q0: [436, 265], Q1: [490, 265], T10: [512, 262], T8: [285, 250], T9: [298, 296],
};
for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; NODES['L' + i] = [66 * Math.cos(a), 48 * Math.sin(a)]; }
export const EDGES = `L0-L1 L1-L2 L2-L3 L3-L4 L4-L5 L5-L6 L6-L7 L7-L8 L8-L9 L9-L10 L10-L11 L11-L0
L9-N2 L6-W1 L0-E1 L3-S2 N0-N1 N1-N2 N2-N3 N3-N4 M0-M1 M1-M2 M2-M3 M3-M4 N0-M0 N1-M1 N2-M2 N3-M3 N4-M4
W1-N0 W1-S0 E1-N4 E1-S4 S0-S1 S1-S2 S2-S3 S3-S4 S0-P1 W1-R1 R1-R2 R2-H1 H1-H2 H2-C01
C00-C01 C01-C02 C10-C11 C11-C12 C20-C21 C21-C22 C00-C10 C10-C20 C01-C11 C11-C21 C02-C12 C12-C22 C22-PT C10-A1 A1-A2
S2-Y1 Y1-X1 X1-X2 X2-X3 X3-X4 X4-C02 Y1-Y2 Y2-Y3 M0-B1 B1-B2 M4-D1 D1-D2 N4-K1 K1-K2 E1-V1 V1-V2
S4-T1 T1-T2 T2-T3 T3-T4 T4-T5 T5-T6 T6-T2 T3-T7 T7-Q0 Q0-Q1 Q1-T10 T2-T8 T8-T9`.split(/\s+/).map(e => e.split('-'));
export const URBAN = new Set(`N0-N1 N1-N2 N2-N3 N3-N4 M0-M1 M1-M2 M2-M3 M3-M4 N0-M0 N1-M1 N2-M2 N3-M3 N4-M4 W1-N0 W1-S0 E1-N4 E1-S4 S0-S1 S1-S2 S2-S3 S3-S4 L6-W1 L0-E1 L3-S2 L9-N2
C00-C01 C01-C02 C10-C11 C11-C12 C20-C21 C21-C22 C00-C10 C10-C20 C01-C11 C11-C21 C02-C12 C12-C22`.split(/\s+/));

growIsland(NODES, EDGES, URBAN);
// ---- Named mission locations ----
export const LOC = {
  home: [-146, 158], bush: [-186, 168], yard: [-184, 158], race: [-66, 0], mill: [-97, -14], police: [-97, -116], armory: [-113, -118],
  office: [97, -113], kottu: [-32, -113], roof: [-32, -132], campus: [-245, -12], pond: [98, 132], alley: [-32, 150], chichi: [148, 60],
  temple: [95, -29], thero: [-97, 22], cave: [268, -40], caveIn: [290, -48], bahira: [-222, -250], bahira0: [-190, -200], launch: [256, -262], launch0: [200, -214],
  citadel: [250, -128], citadel0: [205, -113], market: [22, -113], clock: [-30, -78], bus: [32, -88], fuel: [32, 124], lakeS: [0, 58], lakeN: [0, -58],
  tea: [350, 224], nuwara: [404, 176], ella: [420, 258], bridge0: [440, 265], bridge1: [486, 265], ellaEnd: [512, 262], yala: [72, 338], yala0: [45, 262], adam0: [298, 292], adam: [300, 334],
  falls1: [230, 208], falls2: [350, 124], falls3: [436, 150], falls4: [165, 212], toll: [-360, 26], pera: [-210, 6], pera2: [-300, 24],
  pent: [-510, 1], mall: [-575, 32], museum: [-510, 34], studio: [-575, 2], club: [-575, -70], incubator: [-510, -70], garage: [-466, 60], parking: [-452, -22], cinnamon: [-510, 110],
  galle: [-641, 20], port: [-638, 160], yacht: [-628, 140], ramp: [-650, 140], negombo: [-640, -96], airport: [-466, -180], runway0: [-560, -225], runway1: [-365, -225],
  dup: [-540, 60], exp1: [-100, 255], exp2: [-220, 280], exp3: [-360, 245], exp4: [-480, 175], south: [0, 185], scrap: [165, 115], lab: [150, 72], train: [40000, 0], ...LOC2,
};
export const L = k => { const a = Array.isArray(k) ? k : LOC[k] || NODES[k]; if (!a) throw new Error('No location ' + k); const [x, z] = M(a[0], a[1]); return { x, z }; };
export const L0 = k => { const a = Array.isArray(k) ? k : LOC[k] || NODES[k]; return { x: a[0], z: a[1] }; }; // where it stands on the drawing board

export const LAKE = { x: 0, z: 0, rx: 53, rz: 35 };
export const HIDES = [{ x: -32, z: 146, r: 15, n: 'Dark Alley' }, { x: -184, z: 160, r: 18, n: 'Pilikanna' }, { x: -452, z: -22, r: 15, n: 'Basement Parking' }, { x: 290, z: -48, r: 15, n: 'Spooky Cave' }];

export const UPGRADES = [
  { id: 'hp', n: 'හයිලන්ඩ් කිරි ඩයට්', d: 'පණ +40', cost: 15000, i: '🥛' },
  { id: 'shoes', n: 'ටර්බෝ බාටා දෙක', d: 'දුවන වේගය +15%', cost: 12000, i: '🩴' },
  { id: 'fist', n: 'කොත්තු අත්', d: 'පහරේ සැර +30%', cost: 25000, i: '💪' },
  { id: 'bike', n: 'CT 100 ටියුන් එක', d: 'හැම බයික් එකකම වේගය +18%', cost: 30000, i: '🏍️' },
  { id: 'armor', n: 'යකඩ බම්පරේ', d: 'වාහන වලට හානිය 40%ක් අඩුයි', cost: 40000, i: '🛡️' },
];

// ---- Save system ----
const KEY = 'akuteka_save_v1';
export const freshSave = () => ({ v: 1, cash: 500, resp: 0, done: {}, akuteka: false, v2: false, upg: {}, guns: {}, ammo: {}, own: {}, flags: {}, unlockAll: false });
export const loadSave = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 ? { ...freshSave(), ...s } : null; } catch { return null; } };
export const writeSave = () => { try { localStorage.setItem(KEY, JSON.stringify(G.save)); } catch { /* private mode: play on without saving */ } };
const OKEY = 'akuteka_opts';
export const OPT = { audio: true, voice: true };
try { Object.assign(OPT, JSON.parse(localStorage.getItem(OKEY)) || {}); } catch { /* defaults */ }
export const writeOpt = () => { try { localStorage.setItem(OKEY, JSON.stringify(OPT)); } catch { /* ignore */ } };
