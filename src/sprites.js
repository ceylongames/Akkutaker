// ============ CHARACTER LOOKS, 2D PORTRAIT ART & PROCEDURAL TEXTURES ============
import { THREE, clamp } from './config.js';
const INK = '#15101c';
export const LOOKS = {
  akkuwa: { n: 'අක්කුවා', skin: '#b87a4b', hair: '#1d1512', hs: 'messy', top: '#f2b632', print: '🍌', leg: '#3c5f95', shoe: '#2d7fd0', brow: 1, slip: 1 },
  akuteka: { n: 'අකුටේකා', skin: '#a8714a', hair: '#140e18', hs: 'long', hat: 'taker', top: '#221c2e', coat: '#171320', leg: '#17131d', shoe: '#0b090e', eyes: '#c77dff', tall: 1.14 },
  nisansala: { n: 'නිසංසලා', skin: '#cf9566', hair: '#23130e', hs: 'fem', top: '#e0528a', leg: '#7d2a55', skirt: '#c23b73', shoe: '#7a2347', fem: 1 },
  tharindu: { n: 'තරිඳු', skin: '#a86c40', hair: '#18120f', hs: 'short', hat: 'cap', hatc: '#d42b2b', top: '#d42b2b', print: 'CT', leg: '#33363f', shoe: '#eee' },
  namal: { n: 'නාමල්', skin: '#c08a5c', hair: '#120d0b', hs: 'slick', glasses: 1, top: '#18a7a0', stripe: '#fff', leg: '#f3f0e6', shoe: '#ff5a36' },
  thero: { n: 'සීලරතන හාමුදුරුවෝ', skin: '#a9703f', hair: '', hs: 'bald', top: '#d9701e', robe: '#e8842a', leg: '#c5611a', shoe: '#6b3d1c', slip: 1, len: 1.22 },
  samare: { n: 'සමරේ අයියා', skin: '#8d5930', hair: '#8b8b8b', hs: 'short', mou: 1, top: '#f4efe2', leg: '#326b5a', skirt: '#326b5a', check: 1, shoe: '#3a2516', slip: 1, shirt: 1 },
  rosky: { n: 'රොස්කි', skin: '#d6a071', hair: '#3a2010', hs: 'slick', top: '#fff', suit: '#6d1f38', leg: '#51162a', shoe: '#1b1014', brow: 1, tie: '#c9a227' },
  shadow: { n: 'ෂැඩෝ', skin: '#54404e', hair: '#111', hs: 'hood', top: '#2b2836', leg: '#1d1b26', shoe: '#0e0d12', eyes: '#ff5c5c' },
  chichi: { n: 'චිචී', skin: '#b67d4e', hair: '#e9e6f2', hs: 'wild', goggles: 1, top: '#6cc04a', suit: '#f3f5f7', leg: '#5a6275', shoe: '#333', tie: '#7b2cbf' },
  kottu: { n: 'කොත්තු කිං', skin: '#9a5f36', hair: '#161010', hs: 'band', mou: 1, top: '#e8452c', apron: '#fff4dc', leg: '#31323a', shoe: '#222', fat: 1.35, tall: 1.12, shirt: 0 },
  police: { n: 'පොලීසිය', skin: '#94603a', hair: '#111', hs: 'short', hat: 'police', mou: 1, top: '#b79a63', leg: '#a3884f', shoe: '#20160f', belt: 1, shirt: 1 },
  swat: { n: 'STF කමාන්ඩෝ', skin: '#94603a', hair: '#111', hs: 'short', hat: 'helmet', top: '#3e4b38', vest: '#22291f', leg: '#39452f', shoe: '#15120f' },
  guard: { n: 'මුරකාරයා', skin: '#8a5833', hair: '#111', hs: 'short', glasses: 1, top: '#23262f', leg: '#1b1d25', shoe: '#000', fat: 1.12, shirt: 1, btn: '#777' },
  thug: { n: 'මැරයා', skin: '#9d663d', hair: '#141010', hs: 'messy', beard: 1, top: '#4c7a3d', leg: '#5c4a35', shoe: '#2a2018', shirt: 1, pat: 'flower' },
  bro: { n: 'ජිම් බ්‍රෝ', skin: '#a8703f', hair: '#111', hs: 'slick', top: '#ff3d7f', leg: '#22252e', shoe: '#fff', fat: 1.4, tall: 1.05 },
  spy: { n: 'ඔත්තුකාරයා', skin: '#caa07a', hair: '#111', hs: 'slick', glasses: 1, top: '#e8e8e8', suit: '#2c3e5b', leg: '#22314a', shoe: '#111', tie: '#222' },
  yakka: { n: 'යකා', skin: '#3fae8a', hair: '#e33b2e', hs: 'wild', fangs: 1, top: '#8e2436', leg: '#5c1624', shoe: '#2e7f65', eyes: '#ffe14d', tall: 1.05 },
  copycat: { n: 'බොරු අකුටේකා', skin: '#d8a273', hair: '#ff4fa3', hs: 'long', hat: 'taker', hatc: '#5a2a6e', top: '#ff4fa3', coat: '#5a2a6e', leg: '#2b1836', shoe: '#fff', tall: 1.1 },
  crypto: { n: 'ක්‍රිප්ටෝ බ්‍රෝ', skin: '#d8a273', hair: '#c79a3a', hs: 'slick', glasses: 1, top: '#f7931a', print: '₿', leg: '#e9e9ef', shoe: '#fff' },
  minister: { n: 'ඇමති තුමා', skin: '#a9703f', hair: '#ddd', hs: 'slick', mou: 1, top: '#fbfaf4', leg: '#fbfaf4', skirt: '#fbfaf4', shoe: '#6b3d1c', fat: 1.3, sash: '#8c1c2b', slip: 1, garland: 1, shirt: 1, len: 1.24 },
  guru: { n: 'සාත්තරකාරයා', skin: '#80502c', hair: '#dcd8ce', hs: 'wild', beard: 1, beardc: '#dcd8ce', top: '#7a4fb0', leg: '#5c3a86', skirt: '#5c3a86', shoe: '#442', slip: 1, garland: 1, len: 1.2 },
  amma: { n: 'අම්මා', skin: '#a9703f', hair: '#4a4038', hs: 'fem', top: '#e6a93b', skirt: '#8a4b9c', leg: '#8a4b9c', shoe: '#532', fem: 1, slip: 1, len: 1.15, border: '#e8b83a', pat: 'flower' },
  dev: { n: 'හෙම්බත් ඩිවලොපර්', skin: '#b67d4e', hair: '#1b1411', hs: 'wild', glasses: 2, top: '#4a5668', print: '</>', leg: '#6b7280', shoe: '#999' },
  reporter: { n: 'වාර්තාකාරිය', skin: '#c58c5c', hair: '#1e120d', hs: 'fem', top: '#2f6fd6', suit: '#2f6fd6', leg: '#1f3f77', shoe: '#111', fem: 1 },
  civ0: { n: 'අංකල්', skin: '#8d5930', hair: '#777', hs: 'short', mou: 1, top: '#8fc1d9', leg: '#6a5b48', shoe: '#321', slip: 1, shirt: 1, pat: 'plaid' },
  civ1: { n: 'නැන්දා', skin: '#a9703f', hair: '#20140f', hs: 'fem', top: '#2fa36b', skirt: '#e7b83c', leg: '#2fa36b', shoe: '#532', fem: 1, slip: 1, len: 1.0, border: '#c8242f', pat: 'flower' },
  civ2: { n: 'කැම්පස් මල්ලි', skin: '#b87a4b', hair: '#111', hs: 'messy', top: '#fff', leg: '#2a3c66', shoe: '#111', shirt: 1 },
  civ3: { n: 'අක්කා', skin: '#c48b5b', hair: '#2a1710', hs: 'fem', top: '#7c5cd6', skirt: '#4b3699', leg: '#4b3699', shoe: '#222', fem: 1 },
  civ4: { n: 'මල්ලි', skin: '#a56b3e', hair: '#111', hs: 'short', hat: 'cap', hatc: '#2266cc', top: '#f06f3c', leg: '#3a3a44', shoe: '#eee', jean: 1 },
  civ5: { n: 'නංගි', skin: '#a56b3e', hair: '#111', hs: 'short', top: '#777', leg: '#444', shoe: '#222', fem: 1 },
  civ6: { n: 'පොඩි මල්ලි', skin: '#a56b3e', hair: '#111', hs: 'short', top: '#777', leg: '#444', shoe: '#222' },
  civ7: { n: 'නර්ස් අක්කා', skin: '#a56b3e', hair: '#111', hs: 'short', top: '#777', leg: '#444', shoe: '#222', fem: 1 },
  civ8: { n: 'ඔෆිස් අක්කා', skin: '#a56b3e', hair: '#111', hs: 'short', top: '#777', leg: '#444', shoe: '#222', fem: 1 },
  civ9: { n: 'ෆාතිමා', skin: '#a56b3e', hair: '#111', hs: 'short', top: '#777', leg: '#444', shoe: '#222', fem: 1 },
  civ10: { n: 'නානා', skin: '#a56b3e', hair: '#111', hs: 'short', top: '#777', leg: '#444', shoe: '#222' },
  civ11: { n: 'බාස් උන්නැහේ', skin: '#a56b3e', hair: '#111', hs: 'short', top: '#777', leg: '#444', shoe: '#222' },
  civ12: { n: 'ටුවරිස්ට් අක්කා', skin: '#a56b3e', hair: '#111', hs: 'short', top: '#777', leg: '#444', shoe: '#222', fem: 1 },
  civ13: { n: 'DJ මල්ලි', skin: '#a56b3e', hair: '#111', hs: 'short', top: '#777', leg: '#444', shoe: '#222' },
  civ14: { n: 'ටීචර්', skin: '#a56b3e', hair: '#111', hs: 'short', top: '#777', leg: '#444', shoe: '#222', fem: 1 },
  soldier: { n: 'Soldier', skin: '#a56b3e', hair: '#111', hs: 'short', top: '#777', leg: '#444', shoe: '#222' },
  boar: { n: 'වල් ඌරා', beast: 'boar' }, leopard: { n: 'කේන්ති ගිය කොටියා', beast: 'leopard' },
  mecha: { n: 'රොබෝ රොකට් CEO', beast: 'mecha', tall: 1.7 },
  phone: { n: 'නාඳුනන අංකයක්', skin: '#777', hair: '#444', hs: 'hood', top: '#333', leg: '#222', shoe: '#111' },
};
const F = { idle: { l: -9, r: 9, a: .18, b: .18 }, walkA: { l: -20, r: 15, a: .85, b: -.55, up: 3 }, walkB: { l: 13, r: -11, a: -.55, b: .85, up: 3 }, punch: { l: -17, r: 17, a: -.7, b: 1.55, lean: 6 }, ko: { ko: 1, l: -14, r: 14, a: 1.3, b: 1.3 } };

function blob(c, col, fn, lw = 4.5) { c.beginPath(); fn(); c.fillStyle = col; c.fill(); if (lw) { c.strokeStyle = INK; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); } }
function limb(c, pts, w, col) { c.lineCap = c.lineJoin = 'round'; for (const [ww, cc] of [[w + 8, INK], [w, col]]) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.lineWidth = ww; c.strokeStyle = cc; c.stroke(); } }

function head(c, L, back, ko) {
  const x = 66, y = 58, skin = L.skin;
  if (L.hs === 'long' || L.hs === 'fem') blob(c, L.hair, () => { c.moveTo(34, 50); c.quadraticCurveTo(26, 96, 36, L.fem ? 112 : 100); c.lineTo(94, L.fem ? 112 : 100); c.quadraticCurveTo(104, 92, 97, 50); c.closePath(); });
  if (L.hs === 'hood') blob(c, L.top, () => c.ellipse(x - 1, y + 1, 37, 37, 0, 0, 7));
  if (L.hs === 'wild') blob(c, L.hair, () => { for (let i = 0; i <= 18; i++) { const a = -3.6 + i * .235, r = i % 2 ? 46 : 32; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y - 4 + Math.sin(a) * r); } c.closePath(); });
  if (!back) blob(c, skin, () => c.ellipse(35, 63, 6, 8, 0, 0, 7), 4);
  blob(c, skin, () => { c.moveTo(38, 48); c.quadraticCurveTo(38, 28, 66, 28); c.quadraticCurveTo(95, 28, 95, 52); c.quadraticCurveTo(96, 86, 68, 88); c.quadraticCurveTo(40, 87, 38, 48); });
  if (back) { if (L.hair && L.hs !== 'hood') blob(c, L.hair, () => { c.ellipse(66, L.fem || L.hs === 'long' ? 64 : 52, 31, L.fem || L.hs === 'long' ? 38 : 27, 0, 0, 7); }); if (L.hs === 'hood') blob(c, L.top, () => c.ellipse(66, 58, 36, 36, 0, 0, 7)); }
  else {
    // eyes
    const ex = [60, 82];
    if (ko) { c.strokeStyle = INK; c.lineWidth = 4; for (const e of ex) { c.beginPath(); c.moveTo(e - 5, 53); c.lineTo(e + 5, 63); c.moveTo(e + 5, 53); c.lineTo(e - 5, 63); c.stroke(); } }
    else if (L.glasses) { for (const e of ex) blob(c, L.glasses === 2 ? '#dff' : '#16161f', () => c.roundRect(e - 10, 50, 19, 14, 5), 3.5); c.strokeStyle = '#fff8'; c.lineWidth = 2.5; for (const e of ex) { c.beginPath(); c.moveTo(e - 5, 60); c.lineTo(e + 1, 53); c.stroke(); } if (L.glasses === 2) { c.fillStyle = INK; for (const e of ex) c.fillRect(e - 1, 55, 4, 5); } }
    else if (L.eyes) { c.save(); c.shadowColor = L.eyes; c.shadowBlur = 12; c.fillStyle = L.eyes; for (const e of ex) { c.beginPath(); c.ellipse(e, 58, 8, 5, e < 70 ? .25 : -.25, 0, 7); c.fill(); c.fill(); } c.restore(); c.fillStyle = '#fff'; for (const e of ex) c.fillRect(e - 2, 56, 4, 3); }
    else for (const e of ex) { blob(c, '#fff', () => c.ellipse(e, 58, 7.5, 9, 0, 0, 7), 3); c.fillStyle = INK; c.beginPath(); c.arc(e + 2, 59, 3.6, 0, 7); c.fill(); if (L.fem) { c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(e - 8, 52); c.lineTo(e - 11, 48); c.stroke(); } }
    if (!L.glasses) { c.strokeStyle = L.eyes ? INK : (L.hair || '#3a2414'); c.lineWidth = L.brow ? 6 : 4.5; c.lineCap = 'round'; c.beginPath(); const by = L.brow || L.eyes ? [42, 48, 48, 42] : [45, 43, 42, 43]; c.moveTo(51, by[0]); c.lineTo(65, by[1]); c.moveTo(77, by[2]); c.lineTo(90, by[3]); c.stroke(); }
    c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(74, 62); c.quadraticCurveTo(79, 69, 72, 70); c.stroke();
    if (L.beard) blob(c, L.beardc || L.hair, () => { c.moveTo(42, 68); c.quadraticCurveTo(66, 74, 94, 66); c.quadraticCurveTo(92, L.beardc ? 118 : 94, 68, L.beardc ? 116 : 94); c.quadraticCurveTo(46, 94, 42, 68); });
    if (L.mou) blob(c, L.hair, () => { c.moveTo(56, 76); c.quadraticCurveTo(71, 66, 88, 76); c.quadraticCurveTo(71, 82, 56, 76); }, 3);
    else if (L.fangs) { blob(c, '#7a0f1d', () => c.roundRect(54, 72, 34, 11, 5), 3); c.fillStyle = '#fff'; for (const f of [57, 79]) { c.beginPath(); c.moveTo(f, 72); c.lineTo(f + 7, 72); c.lineTo(f + 3, 87); c.fill(); } }
    else { c.beginPath(); c.moveTo(62, 77); c.quadraticCurveTo(72, ko ? 72 : L.eyes ? 76 : 84, 82, 76); c.stroke(); }
    if (L.robe) { c.fillStyle = '#0002'; c.beginPath(); c.ellipse(66, 36, 22, 7, 0, 0, 7); c.fill(); }
    if (L.hs === 'hood') { c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.ellipse(66, 58, 30, 31, 0, 0, 7); c.stroke(); }
    // fringe
    const h = L.hair;
    if (L.hs === 'messy') blob(c, h, () => { c.moveTo(35, 56); c.lineTo(33, 34); c.lineTo(42, 34); c.lineTo(42, 20); c.lineTo(56, 26); c.lineTo(64, 14); c.lineTo(74, 24); c.lineTo(88, 16); c.lineTo(90, 30); c.lineTo(100, 34); c.lineTo(96, 48); c.lineTo(84, 38); c.lineTo(74, 44); c.lineTo(62, 37); c.lineTo(50, 45); c.lineTo(44, 42); c.closePath(); });
    else if (L.hs === 'short' || L.hs === 'band') blob(c, h, () => { c.moveTo(36, 54); c.quadraticCurveTo(32, 22, 66, 21); c.quadraticCurveTo(98, 22, 97, 46); c.quadraticCurveTo(82, 36, 62, 38); c.quadraticCurveTo(46, 40, 43, 54); c.closePath(); });
    else if (L.hs === 'slick') blob(c, h, () => { c.moveTo(35, 56); c.quadraticCurveTo(28, 18, 62, 17); c.quadraticCurveTo(98, 12, 98, 42); c.quadraticCurveTo(80, 30, 58, 34); c.quadraticCurveTo(44, 38, 42, 54); c.closePath(); });
    else if (L.hs === 'fem' || L.hs === 'long') blob(c, h, () => { c.moveTo(34, 66); c.quadraticCurveTo(28, 20, 66, 19); c.quadraticCurveTo(102, 20, 99, 62); c.quadraticCurveTo(94, 40, 78, 34); c.quadraticCurveTo(60, 44, 44, 44); c.closePath(); });
    if (L.goggles) { limb(c, [[40, 38], [94, 36]], 5, '#6b4a2a'); for (const e of [60, 82]) blob(c, '#8ff0ff', () => c.arc(e, 37, 9, 0, 7), 4); }
    if (L.hs === 'band') limb(c, [[39, 40], [95, 37]], 7, '#ffd23f');
  }
  if (L.hat === 'cap') { blob(c, L.hatc, () => { c.moveTo(36, 42); c.quadraticCurveTo(36, 16, 66, 16); c.quadraticCurveTo(96, 16, 96, 40); c.closePath(); }); if (!back) blob(c, L.hatc, () => { c.moveTo(66, 38); c.lineTo(112, 41); c.quadraticCurveTo(112, 32, 94, 29); c.closePath(); }); }
  if (L.hat === 'taker') { const h = L.hatc || '#120e18'; blob(c, h, () => c.ellipse(66, 38, 48, 10, -.04, 0, 7)); blob(c, h, () => { c.moveTo(40, 38); c.lineTo(44, 10); c.quadraticCurveTo(66, 18, 88, 9); c.lineTo(93, 37); c.quadraticCurveTo(66, 44, 40, 38); }); limb(c, [[43, 32], [90, 31]], 4, L.hatc ? '#ff4fa3' : '#7b2cbf'); }
  if (L.hat === 'police') { blob(c, '#8c1f2d', () => c.rect(38, 28, 57, 12)); blob(c, '#c9ab70', () => { c.moveTo(30, 28); c.quadraticCurveTo(66, 0, 104, 26); c.closePath(); }); if (!back) { blob(c, '#1a1512', () => c.ellipse(74, 41, 24, 5, 0, 0, 7), 3); blob(c, '#ffd86b', () => c.arc(70, 27, 5, 0, 7), 3); } }
  if (L.hat === 'helmet') { blob(c, '#2c3527', () => { c.moveTo(32, 50); c.quadraticCurveTo(30, 13, 66, 13); c.quadraticCurveTo(102, 13, 100, 47); c.closePath(); }); if (!back) blob(c, '#7fd3e8aa', () => c.roundRect(48, 46, 48, 20, 7)); }
}

function body(c, L, f, back) {
  const fat = L.fat || 1, X = v => 64 + (v - 64) * fat, lean = f.lean || 0;
  const sleeve = L.coat || L.suit || L.top, hip = 134, foot = 172;
  const arm = (sx, a, dir) => { const ax = X(sx) + lean; const ex = ax + Math.sin(a) * 17 * dir, ey = 104 + Math.cos(a) * 17, hx = ex + Math.sin(a * 1.25) * 16 * dir, hy = ey + Math.cos(a * 1.25) * 16; limb(c, [[ax, 102], [ex, ey], [hx, hy]], 11 * (fat > 1.2 ? 1.3 : 1), L.robe && dir < 0 ? L.robe : sleeve); blob(c, L.skin, () => c.arc(hx, hy, 7.5, 0, 7), 4); };
  arm(42, f.a, -1);
  // legs
  for (const [hx, off] of [[57, f.l], [72, f.r]]) { const fx = 64 + off; limb(c, [[hx, hip - 4], [(hx + fx) / 2 + 2, 152], [fx, foot - 5]], L.skirt ? 9 : 13, L.skirt ? L.skin : L.leg); blob(c, L.shoe, () => c.ellipse(fx + (back ? 0 : 4), foot, 11, 6, 0, 0, 7), 4); }
  if (L.coat) blob(c, L.coat, () => { c.moveTo(X(42) + lean, 98); c.lineTo(X(34) + f.l * .3, 164); c.lineTo(X(94) + f.r * .3, 164); c.lineTo(X(86) + lean, 98); c.closePath(); });
  if (L.skirt) blob(c, L.skirt, () => { c.moveTo(X(46), 122); c.lineTo(X(40) + f.l * .3, 160); c.lineTo(X(88) + f.r * .3, 160); c.lineTo(X(82), 122); c.closePath(); });
  const tors = (col, w = 0) => blob(c, col, () => { c.moveTo(X(42 - w) + lean, 96); c.quadraticCurveTo(64 + lean, 86, X(86 + w) + lean, 96); c.lineTo(X(83 + w), 136); c.quadraticCurveTo(64, 141, X(45 - w), 136); c.closePath(); });
  tors(L.top);
  if (L.suit && !back) { for (const s of [-1, 1]) blob(c, L.suit, () => { c.moveTo(X(64 + s * 22) + lean, 95); c.lineTo(X(64 + s * 6) + lean, 93); c.lineTo(X(64 + s * 5), 139); c.lineTo(X(64 + s * 21), 137); c.closePath(); }, 3.5); } else if (L.suit) tors(L.suit);
  if (L.coat) { if (back) tors(L.coat); else for (const s of [-1, 1]) blob(c, L.coat, () => { c.moveTo(X(64 + s * 23) + lean, 95); c.lineTo(X(64 + s * 9) + lean, 91); c.lineTo(X(64 + s * 12), 150); c.lineTo(X(64 + s * 26), 158); c.closePath(); }, 3.5); }
  if (L.robe) blob(c, L.robe, () => { c.moveTo(X(40), 97); c.lineTo(X(56), 92); c.lineTo(X(90), 128); c.lineTo(X(84), 142); c.lineTo(X(44), 140); c.closePath(); }, 3.5);
  if (L.stripe) { c.fillStyle = L.stripe; c.fillRect(X(46), 112, 38 * fat, 7); }
  if (L.apron && !back) blob(c, L.apron, () => c.roundRect(X(50), 104, 28 * fat, 48, 5), 3.5);
  if (L.vest) blob(c, L.vest, () => c.roundRect(X(46), 97, 36 * fat, 32, 5), 3.5);
  if (L.sash && !back) limb(c, [[X(46), 98], [X(80), 134]], 6, L.sash);
  if (L.belt) limb(c, [[X(47), 134], [X(82), 134]], 5, '#2a1b12');
  if (L.check) { c.strokeStyle = '#fff5'; c.lineWidth = 2; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(46 + i * 9, 126); c.lineTo(44 + i * 10, 158); c.stroke(); } }
  if (L.print && !back) { c.font = 'bold 17px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(L.print, 65 + lean, 122); }
  arm(86, f.b, 1);
  c.save(); c.translate(lean * 1.2, 4 - (f.up || 0)); head(c, L, back, f.ko); c.restore();
}

function beast(c, L, f, name) {
  const run = name === 'walkA' || name === 'bA' ? 9 : name === 'walkB' || name === 'bB' ? -9 : 0;
  if (L.beast === 'mecha') {
    const m = '#8d99ae', d = '#4b5570'; limb(c, [[50, 130], [44 - run, 170]], 18, d); limb(c, [[78, 130], [84 + run, 170]], 18, d);
    limb(c, [[30, 84], [14, 112], [name === 'punch' ? 0 : 20, 134]], 16, m); limb(c, [[98, 84], [116, name === 'punch' ? 80 : 112], [name === 'punch' ? 122 : 108, name === 'punch' ? 70 : 134]], 16, m);
    blob(c, m, () => c.roundRect(28, 64, 72, 72, 12)); blob(c, '#e84a3a', () => { c.moveTo(38, 64); c.lineTo(64, 8); c.lineTo(90, 64); c.closePath(); });
    blob(c, '#baf', () => c.arc(64, 98, 19, 0, 7)); c.save(); c.translate(35, 72); c.scale(.43, .43); head(c, LOOKS.rosky, false, name === 'ko'); c.restore();
    blob(c, '#ffd23f', () => c.roundRect(40, 122, 48, 9, 3), 3); return;
  }
  const b = L.beast === 'boar', col = b ? '#6b4a3a' : '#e8a53a'; c.save(); c.translate(0, b ? 36 : 28);
  for (const [x, s] of [[34, 1], [50, -1], [84, 1], [98, -1]]) limb(c, [[x, 112], [x + run * s, 140]], 9, col);
  if (!b) limb(c, [[22, 92], [6, 78], [10, 58]], 7, col);
  blob(c, col, () => c.ellipse(62, 96, 44, b ? 27 : 21, 0, 0, 7)); blob(c, col, () => c.ellipse(100, 80, 22, 20, 0, 0, 7)); for (const x of [90, 106]) blob(c, col, () => c.ellipse(x, 62, 6, 8, 0, 0, 7), 4);
  if (b) { blob(c, '#c98b7a', () => c.ellipse(118, 86, 8, 9, 0, 0, 7), 4); limb(c, [[106, 94], [113, 82]], 4, '#fff'); for (let i = 0; i < 7; i++) limb(c, [[28 + i * 9, 74 - Math.sin(i / 2) * 4], [25 + i * 9, 62]], 2, '#3a2820'); }
  else { c.fillStyle = INK; for (let i = 0; i < 14; i++) { c.beginPath(); c.arc(28 + (i * 37 % 68), 84 + (i * 19 % 25), 4, 0, 7); c.fill(); } blob(c, '#fff', () => c.ellipse(112, 88, 9, 7, 0, 0, 7), 3); }
  c.fillStyle = '#fff'; c.beginPath(); c.arc(103, 76, 5, 0, 7); c.fill(); c.fillStyle = '#d11'; c.beginPath(); c.arc(105, 76, 3, 0, 7); c.fill(); c.restore();
}

function drawFrame(c, L, name) {
  const back = name[0] === 'b'; const f = F[back ? { bIdle: 'idle', bA: 'walkA', bB: 'walkB' }[name] : name];
  c.save(); if (f.ko) { c.translate(64, 128); c.rotate(-1.45); c.scale(.66, .66); c.translate(-64, -98); }
  L.beast ? beast(c, L, f, name) : body(c, L, f, back); c.restore();
}
const pCache = {};
export const FACE = { shot: null };
export function portrait(key) { const hs = FACE.shot?.(key); if (hs) return hs;
  if (pCache[key]) return pCache[key]; const L = LOOKS[key] || LOOKS.phone, cv = document.createElement('canvas'); cv.width = cv.height = 220; const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 220, 220); g.addColorStop(0, '#f6b93b'); g.addColorStop(1, '#a01f3c'); c.fillStyle = g; c.fillRect(0, 0, 220, 220);
  c.fillStyle = '#0002'; for (let y = 0; y < 220; y += 14) for (let x = 0; x < 220; x += 14) { c.beginPath(); c.arc(x + (y / 14 % 2) * 7, y, 1 + y / 70, 0, 7); c.fill(); }
  c.scale(1.85, 1.85); c.translate(L.beast ? -4 : -6, L.beast === 'mecha' ? 0 : L.beast ? -50 : 0); drawFrame(c, L, 'idle'); return pCache[key] = cv.toDataURL();
}
export function canvasTex(w, h, fn, rep) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const eCache = {};
export const emojiTex = e => eCache[e] ||= canvasTex(128, 128, c => { c.font = e.length > 2 && /^[\w!?+ .]+$/.test(e) ? '900 40px Impact, sans-serif' : '92px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#000'; c.shadowBlur = 7; c.fillStyle = '#ffd23f'; c.fillText(e, 64, 70); });
export const glowTex = canvasTex(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#fff8'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
export const shadowTex = canvasTex(64, 64, c => { const g = c.createRadialGradient(32, 32, 6, 32, 32, 31); g.addColorStop(0, '#000c'); g.addColorStop(.6, '#0008'); g.addColorStop(1, '#0000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
export const ringTex = canvasTex(256, 256, c => { c.strokeStyle = '#fff'; c.lineWidth = 13; c.beginPath(); c.arc(128, 128, 112, 0, 7); c.stroke(); c.globalAlpha = .55; c.lineWidth = 9; c.setLineDash([36, 26]); c.beginPath(); c.arc(128, 128, 88, 0, 7); c.stroke(); const g = c.createRadialGradient(128, 128, 20, 128, 128, 110); g.addColorStop(0, '#fff0'); g.addColorStop(1, '#fff9'); c.globalAlpha = .5; c.fillStyle = g; c.beginPath(); c.arc(128, 128, 112, 0, 7); c.fill(); });
