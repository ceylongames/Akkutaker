// ============ AUDIO ENGINE (100% synthesised) ============
import { isMoto } from './garage.js';
import { G, OPT, writeOpt, clamp, rand } from './config.js';
import { spoken, vkey } from './spoken.js';
let ctx, master, fx, mus, noiseBuf, eng, sir, rainN, lastStep = 0;
const last = {};
const throttle = (k, ms) => { const n = performance.now(); if (n - (last[k] || 0) < ms) return true; last[k] = n; return false; };

function tone(f, dur, { type = 'sine', vol = .2, to, at = 0, dest, attack = .005 } = {}) {
  if (!ctx) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(dest || fx); o.start(t); o.stop(t + dur + .05);
}
function noise(dur, { vol = .3, type = 'lowpass', f = 1200, to, q = 1, at = 0, dest } = {}) {
  if (!ctx) return; const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(b).connect(g).connect(dest || fx); s.start(t, rand(1)); s.stop(t + dur + .02);
}
const hz = n => 110 * 2 ** (n / 12); // semitones above A2

// Step-sequenced tracks. null = rest. 24 steps = two bars of 6/8, the baila feel.
const _ = null;
const T = {
  baila: { step: .118, bass: [0,_,_,7,_,_,0,_,7,_,5,_, 5,_,_,0,_,_,7,_,7,_,2,_], lead: [24,_,28,31,_,28,29,_,28,26,_,_, 29,_,33,31,_,29,28,26,_,24,_,_], lt: 'square', kick: [0,6,12,18], sn: [3,9,15,21], hat: 2, vol: .05 },
  sad: { step: .34, bass: [0,_,_,_,_,_,-4,_,_,_,_,_, -7,_,_,_,_,_,-5,_,_,_,_,_], lead: [27,_,24,_,31,_,27,_,_,24,_,22, 20,_,24,_,27,_,26,_,_,_,22,_], lt: 'triangle', kick: [], sn: [], hat: 0, vol: .12 },
  tense: { step: .125, bass: [0,_,0,_,0,0,_,0,1,_,0,_, 0,_,0,_,0,0,_,0,3,_,1,_], lead: [_,_,_,_,_,_,_,_,_,_,24,25, _,_,_,_,_,_,_,_,27,_,25,_], lt: 'sawtooth', kick: [0,4,8,12,16,20], sn: [6,18], hat: 1, vol: .035 },
  boss: { step: .11, bass: [0,0,_,0,0,_,3,3,_,1,1,_, 0,0,_,0,0,_,6,_,5,_,3,1], lead: [24,_,_,27,_,_,30,_,29,_,27,_, 24,_,_,27,_,_,31,30,_,27,_,25], lt: 'sawtooth', kick: [0,3,6,9,12,15,18,21], sn: [4,10,16,22], hat: 1, vol: .045 },
  menu: { step: .3, bass: [-12,_,_,_,_,_,_,_,_,_,_,_, -11,_,_,_,_,_,_,_,_,_,_,_], lead: [12,_,_,19,_,_,15,_,_,_,_,_, 13,_,_,20,_,_,16,_,_,_,_,_], lt: 'triangle', kick: [0,12], sn: [], hat: 0, vol: .09 },
};
let track = null, si = 0, nextT = 0;
function sequence() {
  if (!track || !ctx) return; const tr = T[track];
  if (nextT < ctx.currentTime - .5) nextT = ctx.currentTime + .05;
  while (nextT < ctx.currentTime + .15) {
    const at = Math.max(0, nextT - ctx.currentTime), i = si % 24, b = tr.bass[i], l = tr.lead[i];
    if (b !== _) tone(hz(b - 12), tr.step * 3, { type: 'triangle', vol: .22, at, dest: mus });
    if (l !== _) tone(hz(l), tr.step * 2.4, { type: tr.lt, vol: tr.vol, at, dest: mus });
    if (tr.kick.includes(i)) tone(120, .16, { to: 42, vol: .35, at, dest: mus });
    if (tr.sn.includes(i)) noise(.09, { vol: .1, type: 'highpass', f: 1800, at, dest: mus });
    if (tr.hat && i % tr.hat === 0) noise(.03, { vol: .035, type: 'highpass', f: 7000, at, dest: mus });
    nextT += tr.step; si++;
  }
}

export const AU = {
  init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = OPT.audio ? .8 : 0; master.connect(comp);
    fx = ctx.createGain(); fx.connect(master); mus = ctx.createGain(); mus.gain.value = .55; mus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Engine: two detuned oscillators through a lowpass
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 400; g.gain.value = 0; o1.connect(f); o2.connect(f); f.connect(g).connect(fx); o1.start(); o2.start(); eng = { o1, o2, f, g };
    const so = ctx.createOscillator(), sg = ctx.createGain(), sf = ctx.createBiquadFilter(); so.type = 'square'; sf.type = 'lowpass'; sf.frequency.value = 1600; sg.gain.value = 0; so.connect(sf).connect(sg).connect(fx); so.start(); sir = { so, sg };
    const rs = ctx.createBufferSource(), rf = ctx.createBiquadFilter(), rg = ctx.createGain(); rs.buffer = noiseBuf; rs.loop = true; rf.type = 'bandpass'; rf.frequency.value = 1400; rf.Q.value = .4; rg.gain.value = 0; rs.connect(rf).connect(rg).connect(fx); rs.start(); rainN = rg;
  },
  door(shut) { if (throttle('door', 90)) return; noise(shut ? .12 : .09, { vol: shut ? .5 : .28, f: shut ? 520 : 1500, to: shut ? 90 : 700 }); if (shut) tone(95, .12, { type: 'triangle', vol: .3, to: 50 }); else tone(620, .04, { type: 'square', vol: .05 }); },
  toggle() { OPT.audio = !OPT.audio; writeOpt(); if (master) master.gain.setTargetAtTime(OPT.audio ? .8 : 0, ctx.currentTime, .05); if (!OPT.audio) window.speechSynthesis?.cancel(); },
  music(n) { if (track === n) return; track = n; si = 0; nextT = ctx ? ctx.currentTime + .08 : 0; },
  get track() { return track; },
  update(dt) {
    if (!ctx) return; const n = ctx.currentTime, v = G.player?.veh, live = G.mode === 'play' && !G.paused;
    sequence();
    if (live && v) { // pitch follows the engine through the gearbox in physics.js
      const sp = Math.abs(v.vf) / v.spec.max, rp = v.rpm || .15, on = v.throttle > 0 && !v.clu ? 1 : 0, big = v.spec.mass > 2 ? .55 : isMoto(v.type) || v.type === 'tuk' || v.type === 'wtuk' ? 1.5 : 1;
      const f = (34 + rp * 104) * big;
      eng.o1.frequency.setTargetAtTime(f, n, .05); eng.o2.frequency.setTargetAtTime(f * .503, n, .05); eng.f.frequency.setTargetAtTime(260 + rp * 900 + on * 450 + sp * 500, n, .06); eng.g.gain.setTargetAtTime(.06 + rp * .035 + on * .028, n, .06);
    } else eng.g.gain.setTargetAtTime(0, n, .1);
    let near = 1e9; if (live && G.heat >= 1) for (const c of G.vehicles) if (c.cop) near = Math.min(near, Math.hypot(c.x - G.player.x, c.z - G.player.z));
    sir.sg.gain.setTargetAtTime(clamp(1 - near / 130) * .05, n, .15); sir.so.frequency.setTargetAtTime((n * 1.6 % 1) < .5 ? 720 : 960, n, .03);
    rainN.gain.setTargetAtTime(live || G.mode === 'prologue' ? G.rain * .16 : 0, n, .4);
    if (live && G.env.night > .6 && !v && !G.rain && Math.random() < dt * .8) for (let i = 0; i < 3; i++) tone(4300 + rand(300), .05, { vol: .012, at: i * .07 });
  },
  step(run) { if (throttle('st', run ? 190 : 290)) return; lastStep ^= 1; noise(.06, { vol: .1, f: lastStep ? 700 : 520 }); tone(lastStep ? 180 : 150, .05, { vol: .04, to: 80 }); },
  swing() { noise(.12, { vol: .12, type: 'bandpass', f: 900, to: 2600, q: 2 }); },
  punch(big) { noise(.12, { vol: big ? .5 : .32, f: 900, to: 200 }); tone(big ? 150 : 210, .14, { vol: .4, to: 50 }); },
  hurt() { tone(300, .18, { type: 'square', vol: .1, to: 120 }); },
  crash(p = 1) { if (throttle('cr', 110)) return; noise(.4, { vol: clamp(.2 + p * .4, 0, .6), f: 3200, to: 200 }); tone(90, .25, { vol: .5 * p, to: 35 }); for (const f of [523, 811, 1190]) tone(f * rand(.9, 1.1), .3, { type: 'square', vol: .03 * p }); },
  gun(k = 'pistol', v = 1) { const q = { pistol: [.14, 3200, 190], smg: [.09, 3800, 230], shotgun: [.34, 2200, 95], rifle: [.17, 3000, 150], sniper: [.5, 2600, 80], rocket: [.6, 1400, 70] }[k] || [.14, 3200, 190]; noise(q[0], { vol: .55 * v, f: q[1], to: 180 }); tone(q[2], q[0] * .8, { type: 'square', vol: .22 * v, to: 38 }); if (q[0] > .15) noise(q[0] * 2.6, { vol: .13 * v, f: 900, to: 90, at: .05 }); },
  reload(end) { noise(.05, { vol: .22, type: 'highpass', f: 2200 }); tone(end ? 420 : 260, .05, { type: 'square', vol: .06, to: end ? 700 : 180 }); }, dry() { tone(900, .03, { type: 'square', vol: .06, to: 500 }); }, block() { noise(.08, { vol: .3, f: 700, to: 200 }); tone(120, .08, { vol: .3, to: 70 }); },
  boom() { noise(1.2, { vol: .8, f: 1500, to: 60 }); tone(80, .9, { vol: .7, to: 24 }); },
  screech() { if (throttle('sc', 140)) return; noise(.2, { vol: .09, type: 'bandpass', f: 2300 + rand(300), q: 9 }); tone(1150 + rand(200), .18, { type: 'sawtooth', vol: .012 }); },
  horn(tuk) { if (throttle('hn', 700)) return; const f = tuk ? 640 : 390; tone(f, .22, { type: 'square', vol: .035 }); tone(f * 1.25, .22, { type: 'square', vol: .03 }); },
  splash() { noise(.6, { vol: .35, type: 'bandpass', f: 700, to: 2200, q: .7 }); tone(300, .2, { vol: .15, to: 90 }); },
  reel() { for (let i = 0; i < 6; i++) tone(1500 + i * 60, .03, { type: 'square', vol: .04, at: i * .04 }); },
  coin() { tone(988, .08, { type: 'square', vol: .07 }); tone(1319, .25, { type: 'square', vol: .07, at: .07 }); },
  blip() { tone(660, .05, { type: 'square', vol: .035 }); },
  type() { if (!throttle('ty', 55)) tone(420 + rand(120), .025, { type: 'square', vol: .016 }); },
  sms() { tone(1200, .09, { vol: .13 }); tone(1600, .09, { vol: .13, at: .11 }); tone(1200, .09, { vol: .13, at: .3 }); tone(1600, .13, { vol: .13, at: .41 }); },
  ring() { [31, 29, 21, 23, 28, 26, 17, 19, 26, 24, 16, 19, 24].forEach((s, i) => tone(hz(s + 9), .11, { type: 'square', vol: .06, at: i * .125 })); },
  win() { [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => { tone(hz(s + 24), .28, { type: 'square', vol: .08, at: i * .11 }); tone(hz(s + 12), .3, { type: 'triangle', vol: .14, at: i * .11 }); }); noise(.6, { vol: .1, type: 'highpass', f: 5000, at: .66 }); },
  fail() { [0, -1, -2, -3].forEach((s, i) => tone(hz(s + 15), i === 3 ? .9 : .28, { type: 'sawtooth', vol: .1, at: i * .27, to: i === 3 ? hz(9) : undefined })); },
  gong() { for (const [f, v] of [[55, .55], [82.7, .3], [110.8, .25], [147, .14], [196.6, .1], [263, .06]]) tone(f, 5, { vol: v, attack: .01 }); noise(.08, { vol: .3, f: 500 }); },
  thunder() { noise(.12, { vol: .7, type: 'highpass', f: 1200 }); noise(2.6, { vol: .65, f: 900, to: 50, at: .06 }); },
  drone() { for (const f of [41, 41.6, 61.8]) tone(f, 5.5, { type: 'sawtooth', vol: .06, attack: 1.2 }); },
  awaken() { this.gong(); this.thunder(); this.drone(); },
  heart() { tone(58, .16, { vol: .6, to: 38 }); tone(52, .2, { vol: .45, to: 34, at: .24 }); },
  bell() { for (const [f, v] of [[523, .1], [1046, .06], [1568, .03], [2700, .015]]) tone(f, 3, { vol: v }); },
  mosquito() { for (let i = 0; i < 5; i++) tone(620 + rand(160), .55, { type: 'sawtooth', vol: .018, at: i * .5, to: 560 + rand(260), attack: .15 }); },
  slam() { tone(70, .8, { vol: .8, to: 22 }); noise(.7, { vol: .5, f: 700, to: 60 }); },
  firework() { noise(.25, { vol: .2, type: 'bandpass', f: 900, to: 3500, q: 3 }); },
  rocket() { noise(6, { vol: .8, f: 300, to: 2200 }); tone(50, 6, { vol: .5, type: 'sawtooth', to: 110 }); },
};

// ---------- Voices: every character speaks through recorded Sinhala lines; without one, a Sinhala browser voice if there is one, cast by name, pitch and speed ----------
const GB = n => `${n} (English (United Kingdom))`, US = n => `${n} (English (United States))`;
const VO = { // [preferred voices, pitch, rate, female]
  narr: [['Daniel', 'Google UK English Male', 'Microsoft Ryan', 'Microsoft George'], .82, .95], akkuwa: [['Rishi', 'Microsoft Ravi', 'Microsoft Prabhat'], 1.12, 1.08], akuteka: [['Daniel', 'Google UK English Male', 'Microsoft George'], .3, .8], nisansala: [['Tessa', 'Samantha', 'Microsoft Neerja', 'Microsoft Heera', 'Google UK English Female'], 1.2, 1.04, 1],
  tharindu: [['Rishi', 'Microsoft Ravi'], .86, 1.18], namal: [[US('Reed'), 'Google US English'], 1.05, 1.1], thero: [[GB('Grandpa'), 'Daniel'], .9, .92], samare: [['Ralph', US('Grandpa')], .95, .95], rosky: [[GB('Reed'), 'Microsoft George'], .95, 1.08], chichi: [[GB('Eddy'), 'Junior'], 1.45, 1.2], kottu: [[US('Rocko'), 'Fred'], .55, 1.05],
  amma: [[GB('Grandma'), 'Microsoft Heera'], 1.05, 1.08, 1], police: [[GB('Rocko'), 'Daniel'], .85, 1.02], swat: [[US('Rocko')], .7, 1.05], guard: [[GB('Rocko')], .7, 1], shadow: [['Whisper', GB('Reed')], .6, .95], bro: [[US('Rocko')], .95, 1.08], spy: [[GB('Reed')], .8, 1], yakka: [['Whisper', 'Ralph'], .4, 1], thug: [[US('Eddy')], .7, 1.1],
  copycat: [[US('Eddy'), 'Junior'], 1.35, 1.18], crypto: [[US('Reed')], 1.3, 1.2], minister: [[US('Grandpa'), 'Ralph'], .75, .95], guru: [['Ralph', GB('Grandpa')], .7, .88], dev: [['Fred', US('Reed')], .9, .9], reporter: [['Karen', 'Moira', 'Google UK English Female'], 1.08, 1.12, 1], mecha: [['Zarvox', 'Trinoids', 'Fred'], .6, 1], phone: [['Whisper'], .8, .9],
  civ0: [[US('Grandpa')], 1, 1.05], civ1: [['Moira', GB('Sandy')], 1, 1.1, 1], civ2: [[GB('Eddy')], 1.1, 1.1], civ3: [[GB('Shelley'), 'Samantha'], 1.1, 1.1, 1], civ4: [['Junior', US('Eddy')], 1.2, 1.15],
};
let bank = []; const loadV = () => { bank = (window.speechSynthesis?.getVoices() || []).filter(v => /^si/i.test(v.lang)); }; if (window.speechSynthesis) { loadV(); speechSynthesis.addEventListener?.('voiceschanged', loadV); }
const femN = /samantha|tessa|karen|moira|female|zira|heera|neerja|sonia|jenny|aria|victoria|susan|hazel|kathy|shelley|sandy|flo|grandma/i, novel = /bad news|good news|bahh|bells|boing|bubbles|cellos|jester|organ|superstar|wobble|trinoids|zarvox|albert|whisper/i, vc = {};
function voiceOf(who) { if (vc[who]?.n === bank.length) return vc[who].v; const q = VO[who] || VO.civ2; let v = null; for (const n of q[0]) if (v = bank.find(b => b.name === n || b.name.startsWith(n + ' '))) break; if (!v) { const ok = bank.filter(b => !novel.test(b.name)), s = ok.filter(b => femN.test(b.name) === !!q[3]); let h = 0; for (const c of who) h = h * 31 + c.charCodeAt(0) & 1023; v = (s.length ? s : ok)[h % ((s.length || ok.length) || 1)] || null; } vc[who] = { n: bank.length, v }; return v; }
let cur = null, limit = 0, src = null, broken = false; const duck = on => { if (ctx && mus) mus.gain.setTargetAtTime(on ? .2 : .55, ctx.currentTime, .15); };
const ana = { on: false, b: new Float32Array(512) }; AU.level = () => { if (!ana.on || !ana.n) return Math.max(0, .5 + Math.sin(performance.now() / 60) * .5); ana.n.getFloatTimeDomainData(ana.b); let s = 0; for (const v of ana.b) s += v * v; return Math.min(1, Math.sqrt(s / 512) * 5); };
export const speaking = () => !!cur && performance.now() < limit;
export function hush() { cur = null; if (src) { try { src.stop(); } catch { } src = null; } if (window.speechSynthesis?.speaking) speechSynthesis.cancel(); duck(false); }
// Little vowel-like blips when there is no voice at all
function mumble(n, q) { const f = 130 * q[1] * (q[3] ? 1.6 : 1); for (let i = 0; i < Math.min(26, n / 4); i++) tone(f * (1 + Math.sin(i * 2.3) * .12), .09, { type: 'sawtooth', vol: .05, at: i * .115, attack: .02 }); }
// Recorded lines are built into the page (see tools/voices.mjs); decoded when first needed
const buf = new Map(); function clip(key) { const b = window.VX?.[key]; if (!b || !ctx) return null; let p = buf.get(key); if (!p) { const s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); p = ctx.decodeAudioData(a.buffer).catch(() => null); buf.set(key, p); if (buf.size > 40) buf.delete(buf.keys().next().value); } return p; }
export const preload = (who, text) => { if (OPT.voice && !G.fast) clip(vkey(who, spoken(text))); };
export function speak(text, who = 'narr', phone = false) {
  hush(); if (!OPT.voice || !OPT.audio || G.fast) return false; const t = spoken(text); if (!/[\p{L}\d]/u.test(t)) return false; duck(true); const me = {}, done = () => { if (cur === me) { cur = null; src = null; ana.on = false; duck(false); } }; cur = me; limit = performance.now() + 2500 + t.length * 130; const c = clip(vkey(who, t));
  if (c) { c.then(b => { if (cur !== me) return; if (!b) return tts(t, who, me, done); const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = 1.25; let o = s; if (phone) { const h = ctx.createBiquadFilter(), l = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 480; l.type = 'lowpass'; l.frequency.value = 2900; s.connect(h).connect(l); o = l; g.gain.value = 1.9; } o.connect(g).connect(master); if (ctx) { ana.n ||= Object.assign(ctx.createAnalyser(), { fftSize: 512 }); g.connect(ana.n); ana.on = true; } s.onended = done; src = s; limit = performance.now() + b.duration * 1000 + 600; AU.lastVoice = [who, b.duration]; s.start(); }); return true; }
  tts(t, who, me, done); return true;
}
// Lines without a recording use the browser's own voices, then blips
function tts(t, who, me, done) {
  const q = VO[who] || VO.civ2; if (!bank.length) loadV(); const blips = () => { if (cur !== me) return; mumble(t.length, q); const d = Math.min(3200, t.length * 30); limit = performance.now() + d; setTimeout(done, d); }; if (!bank.length || broken) return blips();
  const u = new SpeechSynthesisUtterance(t), t0 = performance.now(); u.voice = voiceOf(who); u.lang = 'si-LK'; u.pitch = q[1]; u.rate = q[2]; me.u = u; u.onend = u.onerror = () => { if (cur === me && performance.now() - t0 < 60) { broken = true; blips(); } else done(); }; speechSynthesis.resume?.(); speechSynthesis.speak(u);
}
