// "Human" bot: plays only through key input (steer, sprint, punch, hold E). Checks routes, timers, races and combat balance.
window.runHuman = async (ids, maxSim = 330) => {
  const A = AK, G = A.G, UI = A.UI, out = []; G.fast = G.manual = G.noAutoPause = true; const sleep = ms => new Promise(r => setTimeout(r, ms)), ad = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  for (const id of ids) {
    delete G.save.done[id]; UI.resetTalk(); UI.hideModal(); if (G.mode !== 'play') A.continueGame(); A.startMission(id); await sleep(4); let sim = 0, real = performance.now(), log = [], last = -1, t0 = 0, minHp = 999, res = 'TIMEOUT', path = null, pt = 0, stuck = 0, lp = { x: 0, z: 0 }, back = 0, fails = 0, eD = false, why = '';
    const steer = (tx, tz, foot) => { const p = G.player, K = G.keys, v = p.veh; K.up = K.down = K.left = K.right = false; if (v) { const d = ad(v.h, Math.atan2(tx - v.x, tz - v.z)); if (back > 0) { back -= .05; K.down = true; K[d > 0 ? 'right' : 'left'] = true; return; } if (d > .06) K.left = true; else if (d < -.06) K.right = true; if (Math.abs(d) < .5 || v.vf < 11) K.up = true; else if (v.vf > 17) K.down = true; } else { G.camYaw = Math.atan2(tx - p.x, tz - p.z) + (back > 0 ? 1.3 : 0); if (back > 0) back -= .05; K.up = true; K.shift = true; } };
    while (sim < maxSim) {
      const m = G.m; if (!m) { res = 'WIN'; break; } if (m.dead || document.querySelector('#modal.fail')) { fails++; why = document.querySelector('#modal p')?.textContent; if (fails > 2) { res = 'FAIL ' + why; break; } const b = document.querySelector('#modal.fail .btn'); if (b) { b.click(); await sleep(310); } else { A.tick(.05); await sleep(20); } continue; }
      const s = m.s, p = G.player; minHp = Math.min(minHp, p.hp); if (s && last !== m.i) { if (last >= 0) log.push((sim - t0).toFixed(0)); t0 = sim; last = m.i; log.push(s.t + ':'); path = null; }
      if (G.talking) { if (document.querySelector('#med.on')) await sleep(30); else { UI.key('KeyE'); UI.key('KeyX'); UI.advance(); } }
      else if (s) {
        const K = G.keys; K.e = K.shift = false; let T = s.target; if (s.t === 'lose') { T = [[-32, 148], [-184, 160], [-452, -22], [290, -48]].map(([x, z]) => ({ x, z })).sort((a, b) => D(a, p) - D(b, p))[0]; } if (p.veh?.type === 'wtuk' && G.vehicles.some(v => v.target && D(v, p) < 50)) A.press('x'), K.space = true; else K.space = false; if (s.t === 'get') T = s.spots.find(o => !o.done) || T; if (s.v && s.t !== 'race' && p.veh !== s.v) T = s.v;
        const foes = G.foes.filter(f => f.alive && !f.patrol).sort((a, b) => D(a, p) - D(b, p)), F = foes[0];
        if (!p.veh && F && D(F, p) < 26 && !['go', 'lose', 'qte', 'mash'].includes(s.t)) { if (D(F, p) > 3) steer(F.x, F.z); else { K.up = false; if ((sim * 20 | 0) % 3 === 0) A.press('Space'); } if (F.st === 'swind' || F.st === 'charge') { steer(p.x + (p.z - F.z), p.z - (p.x - F.x)); } }
        else if (s.t === 'qte') { if ((sim * 20 | 0) % 9 === 0) m.key?.({ W: 'up', A: 'left', S: 'down', D: 'right' }[s.seq[s.i]]); } else if (s.t === 'mash') { if ((sim * 20 | 0) % 3 === 0) A.press('Space'); }
        else if (T) {
          const d = D(T, p), stop = s.t === 'get' ? (s.hold ? p.veh ? 6 : 2.2 : 1) : T.spec ? 2 : 3; const veh = !p.veh && !s.foot && !s.v && d > 60 && G.vehicles.find(v => v.keep && !v.ai && !v.gone && D(v, p) < 40 && !v.spec.still);
          if (veh && s.t !== 'race') { if (D(veh, p) < 3.5 + veh.spec.len / 2) p.enter(veh); else steer(veh.x, veh.z); }
          else if (T.spec && !T.ai && !T.spec.still && d < T.spec.len / 2 + 3 && !p.veh) A.press('KeyE');
          else if (d < stop) { K.up = K.left = K.right = false; K.down = p.veh?.vf > 1; if (s.hold) { K.e = true; } if (s.t === 'bush') A.press('KeyE'); }
          else { if (p.veh && s.t === 'get' && s.guards && d < 20) { p.veh.vx = p.veh.vz = p.veh.vf = 0; p.exit(true); } if ((d > 30 || s.t === 'get' && s.guards && m.def.id === '1-7') && p.x < 1000 && s.t !== 'race') { if (!path || (pt -= .05) < 0) { path = A.route(p.x, p.z, T.x, T.z); path.push(T); pt = 2.5; path.i = Math.min(1, path.length - 1); } while (path.i < path.length - 1 && D(path[path.i], p) < (p.veh ? 10 : 6)) path.i++; steer(path[path.i].x, path[path.i].z); if (p.veh && path[path.i + 1] && D(path[path.i], p) < p.veh.vf * .75 && Math.abs(ad(p.veh.h, Math.atan2(path[path.i + 1].x - path[path.i].x, path[path.i + 1].z - path[path.i].z))) > .6 && p.veh.vf > 17) { K.up = false; K.down = true; } } else { steer(T.x, T.z); if (s.t === 'race' && p.veh) { const v = p.veh, nx = s.P[s.i + 1], d = D(T, p); if (nx) { const tn = Math.abs(ad(Math.atan2(T.x - v.x, T.z - v.z), Math.atan2(nx.x - T.x, nx.z - T.z))); const lim = Math.sqrt((tn > 1.1 ? 14 : tn > .6 ? 20 : 40) ** 2 + 2 * 24 * Math.max(0, d - 9)); if (v.vf > lim) { K.up = false; K.down = v.vf > lim + 2; } } } if (p.veh && s.t !== 'race' && s.t !== 'ram' && s.t !== 'jump' && d < 26 && p.veh.vf > 12) { K.up = false; K.down = true; } } }
          if ((sim * 20 | 0) % 24 === 0) { if (D(lp, p) < 1 && d > stop && K.up && !G.raceLock) { back = 1; } lp = { x: p.x, z: p.z }; }
        } else { K.up = K.down = K.left = K.right = false; }
        if (s.t === 'fish') { if (s.st !== 'wait' && (sim * 20 | 0) % 6 === 0) A.press('Space'); }
      }
      A.tick(.05); sim += .05; if (performance.now() - real > 25) { await sleep(0); real = performance.now(); }
    }
    const s = G.m?.s, p = G.player; out.push(`${res} ${id} ${sim.toFixed(0)}s retries:${fails}${why ? ' (' + why + ')' : ''} minHp:${minHp | 0} ${log.join(' ')}${res === 'WIN' ? '' : ` @${p.x | 0},${p.z | 0} tgt ${s?.target ? (s.target.x | 0) + ',' + (s.target.z | 0) : '-'} ${s?.count} ${s?.sub}`}`); G.keys = {}; if (G.m) { UI.resetTalk(); UI.hideModal(); G.m.dead = false; }
  } G.manual = G.fast = false; return out;
};
