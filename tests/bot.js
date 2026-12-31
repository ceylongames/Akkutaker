// Test bot: plays missions through the real step handlers (real update loop, no rendering), teleporting between objectives.
// Usage in the console of akuteka.html?debug:  await fetch('tests/bot.js').then(r=>r.text()).then(eval); await runBot(['1-1'])
window.runBot = async (ids, maxSim = 420) => {
  const A = window.AK, G = A.G, UI = A.UI, out = []; G.fast = true; G.manual = true; G.noAutoPause = true; const sleep = ms => new Promise(r => setTimeout(r, ms)); const tick = n => { for (let i = 0; i < n; i++) A.tick(.05); };
  const errs = []; const oe = e => errs.push(String(e.error?.stack || e.message || e.reason).slice(0, 300)); addEventListener('error', oe); addEventListener('unhandledrejection', oe);
  for (let id of ids) {
    let sim = 0, log = [], last = null, err = null; const def = typeof id === 'string' ? id : id; if (typeof id !== 'string') { id = def.id; } delete G.save.done[id];
    try {
      A.UI.resetTalk(); G.paused = false; if (G.mode !== 'play') A.continueGame(); A.startMission(def); await sleep(4); let real = performance.now(), stT = 0;
      while (sim < maxSim) {
        const m = G.m; if (!m) break; if (m.dead) { log.push('FAILED:' + document.querySelector('#modal p')?.textContent); break; } const s = m.s, p = G.player; p.hp = p.max; if (s && last !== m.i) { last = m.i; stT = 0; log.push(s.t); }
        if (G.talking) { if (document.querySelector('#credits.on')) { document.querySelector('#credits .btn').click(); } else if (!document.querySelector('#med.on')) { UI.key('KeyE'); UI.key('KeyX'); UI.advance(); } else await sleep(30); }
        else if (s) {
          stT++; const v = p.veh, at = (x, z) => { if (v) { v.x = x; v.z = z; v.vx = v.vz = 0; v.y = 0; } else { p.x = x; p.z = z; } };
          if (s.v && !s.v.gone && p.veh !== s.v && !(s.t === 'race' && s.cd > 0)) { p.veh && p.exit(true); p.enter(s.v); if (s.heat && s.t === 'go') G.heat = 0; }
          else if (s.t === 'go' && s.dest) { if (s.foot && v) p.exit(true); if (s.noRest) { G.keys.up = true; G.camYaw = Math.atan2(s.dest.x - p.x, s.dest.z - p.z); } else if (stT > 40) at(s.dest.x, s.dest.z); }
          else if (s.t === 'get') { const o = s.spots.find(o => !o.done); if (o) { v && p.exit(true); at(o.x, o.z); G.keys.e = true; } }
          else if (s.t === 'fight' || s.t === 'survive') { if (!s.on) { v && p.exit(true); at(s.c.x, s.c.z); } else for (const f of s.foes) if (f.alive && stT % 6 === 0) f.hurt(60, p, 2); if (s.t === 'survive' && s.on) { s.left -= .4; if (Math.hypot(p.x - s.c.x, p.z - s.c.z) > 30) at(s.c.x, s.c.z); } }
          else if (s.t === 'lose') { G.heat = Math.max(0, G.heat - .1); }
          else if (s.t === 'race') { if (!(s.cd > 0) && s.P[s.i] && stT % 8 === 0) at(s.P[s.i].x, s.P[s.i].z); }
          else if (s.t === 'ram') { const t = s.V.find(v => !v.gone); if (t && stT % 10 === 0) t.damage(60, true); }
          else if (s.t === 'qte') { if (stT % 5 === 0) m.key?.({ W: 'up', A: 'left', S: 'down', D: 'right' }[s.seq[s.i]]); }
          else if (s.t === 'mash') { if (stT % 2) s.space(); }
          else if (s.t === 'fish') { s.far ? at(s.at.x, s.at.z) : at(98, 133); if (s.st !== 'wait' && stT % 4 === 0) s.space(); }
          else if (s.t === 'bush') { v && p.exit(true); at(s.d.x, s.d.z); if (s.near && !s.busy) A.press('KeyE'); }
          else if (s.t === 'jump') { if (!s.fly && s.v) { s.v.h = s.rp.h; s.v.x = s.rp.x + 3; s.v.z = s.rp.z; s.v.vx = -35; s.v.vz = 0; } }
          else if (s.t === 'drift' && s.v) { at(s.c.x, s.c.z); s.v.vx = 14; s.v.vz = 14; }
        }
        tick(2); sim += .1; G.keys.up = false; if (performance.now() - real > 25) { await sleep(0); real = performance.now(); }
      }
    } catch (e) { err = e.stack.slice(0, 400); }
    G.keys = {}; const ok = (def.gig ? !G.m : !!G.save.done[id]) && !err; out.push(`${ok ? 'OK ' : 'BAD'} ${id} ${sim.toFixed(0)}s ${log.join('>')}${err ? ' ERR ' + err : ''}`); if (G.m) { UI.hideModal(); G.m.dead = false; UI.resetTalk(); } UI.hideModal(); G.paused = false; if (errs.length) out.push('  window error: ' + [...new Set(errs)].join(' | ')), errs.length = 0;
  }
  removeEventListener('error', oe); G.manual = false; G.fast = false; return out;
};
