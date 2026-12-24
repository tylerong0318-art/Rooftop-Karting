// Driving, items, bots, race rules and the on-screen display.
const Game = (() => {
  let T = null, W = null;                                  // the loaded track and city
  const $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v, LAPS = 3, G = 30, MAXV = 31, HOVER = 1;
  const angd = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
  const BOTS = ['Gus', 'Pip', 'Marlow', 'Dot', 'Ziggy', 'Bex'];
  const BLOW = 3.2;                                          // seconds of leaf blower
  const ITEMS = { blower: 'Leaf Blower', grapple: 'Grappling Hook', pigeons: 'Pigeon Swarm', paint: 'Wet Paint', umbrella: 'Umbrella', fan: 'Street Fan' };
  let state = 'menu', karts = [], me = null, clock = 0, race = 0, count = 0, haz = [], hid = 0, paused = false, results = null, endAt = 0, firstFin = 0, online = false, lastBeep = 9;
  const keys = {}, touch = { l: 0, r: 0, drift: 0, brake: 0, on: false }; let profile = { name: '', ci: 0 };
  try { profile = { ...profile, ...JSON.parse(localStorage.getItem('rk-me') || '{}') }; } catch (e) { } profile.ci = clamp(profile.ci | 0, 0, 5); profile.name = String(profile.name || '').slice(0, 12); profile.build = Parts.clean(profile.build);
  const save = () => { try { localStorage.setItem('rk-me', JSON.stringify(profile)); } catch (e) { } };
  const human = k => !k.bot, busy = () => state === 'count' || state === 'race' || state === 'done';

  // ---------- maps ----------
  let mapId = 'tokyo', playMap = 'tokyo'; if (Maps.ok(profile.map)) mapId = profile.map;
  function useMap(id) { if (!Maps.ok(id)) id = 'tokyo'; if (T && T.def.id === id) return; Gfx.load(id); T = Track; W = World; pv = null; mapLines(); cam.init = false; }
  // Building a city takes a moment, so show what is happening and let the screen paint first.
  const TIPS = ['Hold Shift in a bend, then let go for a boost. The longer you hold, the bigger it is.', 'A drift keeps charging while you are in the air.', 'The Leaf Blower pushes you along for three seconds. Save it for a straight.', 'Every city has a shortcut. Look for the yellow sign.', 'The Grappling Hook drags the kart ahead back. Use it while falling and it saves you.', 'Press the gas just before the light turns green for a fast start.', 'Game running slowly? Set Graphics to Low on the main menu.', 'Hit the speed pads: they only sit where the road ahead is straight.', 'Climbs slow you down and drops speed you up.', 'Kart parts change how you drive. Try the Garage.'];
  let coverAt = 0, tip = Math.floor(Math.random() * TIPS.length);
  // The city's lap drawn from its corners, with a dot on the start line.
  function lapShape(m) { const P = m.line, n = P.length, x = P.map(p => -p[0]), z = P.map(p => -p[1]), a = Math.min(...x), b = Math.min(...z), k = 170 / Math.max(Math.max(...x) - a, Math.max(...z) - b), X = i => 15 + (x[i % n] - a) * k, Z = i => 15 + (z[i % n] - b) * k; let d = ''; for (let i = 0; i < n; i++) { const p = (i + n - 1) % n, q = i + 1, r = (P[i][2] || 0) * k, c = (j, t) => { const l = Math.hypot(X(j) - X(i), Z(j) - Z(i)) || 1, f = Math.min(.5, r / l); return (X(i) + (X(j) - X(i)) * f).toFixed(1) + ' ' + (Z(i) + (Z(j) - Z(i)) * f).toFixed(1); }; d += (i ? 'L' : 'M') + c(p) + 'Q' + X(i).toFixed(1) + ' ' + Z(i).toFixed(1) + ' ' + c(q); } d += 'Z'; return `<path d="${d}" stroke="#241a2e" stroke-width="17"/><path d="${d}" stroke="#fff1d0" stroke-width="8"/><circle cx="${X(0)}" cy="${Z(0)}" r="9" fill="#ff5a3c" stroke="#241a2e" stroke-width="4"/>`; }
  function cover(id) { const b = $('building'), m = Maps.get(id); $('bart').innerHTML = Posters[id]; $('bname').textContent = m.name; $('btag').textContent = m.tag; $('btip').textContent = TIPS[tip++ % TIPS.length]; b.hidden = false; b.classList.remove('out', 'go', 'fin'); $('bmap').innerHTML = lapShape(m); document.documentElement.style.setProperty('--kart', hex(profile.ci)); void b.offsetWidth; b.classList.add('go'); coverAt = performance.now(); }
  // The kart shoots over the finish line, then the picture fades.
  function uncover() { const b = $('building'); if (b.hidden || b.classList.contains('fin')) return; b.classList.add('fin'); setTimeout(() => { if (!b.classList.contains('fin')) return; b.classList.add('out'); setTimeout(() => { if (b.classList.contains('out')) b.hidden = true; }, 320); }, 330); }
  const later = (min, fn) => setTimeout(fn, Math.max(0, min - (performance.now() - coverAt)));
  function withMap(id, done) { if (T && T.def.id === id) return done(); if (window.RK_MANUAL) { useMap(id); return done(); } cover(id); setTimeout(() => { try { useMap(id); } catch (e) { console.error(e); } done(); requestAnimationFrame(() => requestAnimationFrame(() => later(1000, uncover))); }, 80); }

  // ---------- setup ----------
  function clear() { if (!T) return; karts.forEach(k => W.scene.remove(k.v.g)); karts = []; haz.forEach(h => W.scene.remove(h.m)); haz = []; T.boxes.forEach(b => b.until = 0); T.glass.crack.fill(0); T.glass.until.fill(0); W.glassLook(); me = null; }
  function start(list, mine, map) {
    useMap(map || mapId); clear(); unpreview(); if (Net.mode !== 'off') uncover(); online = Net.mode !== 'off'; const host = Net.mode !== 'guest', used = list.map(p => p.ci), names = BOTS.filter(n => !list.some(p => p.name === n)); const all = list.map(p => ({ ...p, bot: false }));
    while (all.length < 6) { let ci = 0; while (used.includes(ci)) ci++; if (ci > 5) ci = 0; used.push(ci); all.push({ name: names.shift() || 'Bot', ci, bot: true, build: Parts.random() }); }
    all.forEach((p, i) => { const slot = 5 - i, s = T.L - 6 - Math.floor(slot / 1) * 4.6, lat = i % 2 ? 4 : -4, q = T.pos(s, lat);
      const k = { i, name: p.name, ci: p.ci, bot: p.bot, own: i === mine || (p.bot && host), x: q.x, y: q.y, z: q.z, yaw: q.yaw, vx: 0, vy: 0, vz: 0, s, prog: s - T.L, lat, mode: 'drive', mt: 0, ground: true, safe: s, safeLat: lat, gy: q.y, air: 0,
        drift: 0, charge: 0, boost: 0, spin: 0, inv: 0, birds: 0, umb: 0, blow: 0, item: null, roll: 0, pullT: 0, fin: 0, steer: 0, gas: 0, pane: -1, skill: .92 + ((i * 37) % 10) / 170, line: ((i * 53) % 9 - 4), think: 1 + i * .4, use: 0, roty: 0, lapSeen: 0, wrong: 0, best: 0, lapT: 0, rx: q.x, ry: q.y, rz: q.z, ryaw: q.yaw, seen: 0 };
      k.build = Parts.clean(p.build); k.st = Parts.stats(k.build); k.v = W.kart(p.ci, i === mine ? '' : p.name, k.build); karts.push(k); });
    karts.filter(k => k.bot).sort(() => Math.random() - .5).forEach((k, i, a) => k.dare = i < Math.max(1, Math.ceil(a.length * .5)) ? .7 : 0);   // about half the bots, different ones each race
    me = karts[mine]; state = 'count'; count = 3.6; lastBeep = 9; race = 0; results = null; endAt = 0; firstFin = 0; paused = false; cam.init = false; show('hud'); $('lights').hidden = false; toast(''); board(); if (me) me.gasAt = 0;
  }

  // ---------- events shared with other players ----------
  function emit(v) { if (online) Net.event(v); apply(v); }
  function onEvent(v) { if (busy() && v && karts[v.i]) try { apply(v, true); } catch (e) { console.warn(e); } }
  const num = v => Number.isFinite(v);
  function apply(v, remote) {
    const k = karts[v.i], near = q => me && Math.hypot(q.x - me.x, q.z - me.z) < 45;
    if (v.e === 'box') { const b = T.boxes[v.b]; if (b) { b.until = clock + 5; W.burst(b.x, b.y + 1.5, b.z, 14, 0xffb52e, 6, .5); } }
    else if (v.e === 'glass') { const g = T.glass; if (!(v.p >= 0 && v.p < 6) || g.crack[v.p] >= 2) return;                // cracks are only for show: the glass never breaks
      g.crack[v.p]++; g.until[v.p] = clock + 9; W.glassLook(); const c = T.pos(g.a + (Math.floor(v.p / 2) + .5) * g.len, v.p % 2 ? 2.5 : -2.5); if (near(c)) Sound.play('crack'); }
    else if (v.e === 'blow') { k.blow = BLOW; if (k.own) k.boost = Math.max(k.boost, BLOW); if (near(k)) { Sound.play('blow'); Sound.play('boost'); } if (k === me) toast('Full blast!'); }   // the leaf blower points backwards and pushes you along
    else if (v.e === 'pull') { const o = karts[v.to]; if (!o) return; W.rope(() => k.v.g.position, () => o.v.g.position, 1.1); if (near(k) || near(o)) Sound.play('rope'); if (k === me) toast('Hooked ' + o.name); if (o.own && o.mode === 'drive' && o.umb <= 0 && o.inv <= 0) { o.pullT = 1.1; o.boost = o.blow = 0; if (o === me) toast('Hooked by ' + k.name); } }   // the hook drags the kart ahead back and never moves the one who threw it
    else if (v.e === 'reel') { const q = { x: v.x, y: v.y, z: v.z }; W.rope(() => k.v.g.position, () => q, .7); if (near(k)) Sound.play('rope'); }
    else if (v.e === 'birds') { const o = karts[v.to]; if (!o) return; o.birds = 4; if (o === me) { Sound.play('birds'); toast(k.name + ' sent pigeons at you'); flock(); } else if (k === me) toast('Pigeons sent to ' + o.name); }
    else if (v.e === 'umb') { k.umb = 3.6; if (near(k)) Sound.play('umb'); W.burst(k.x, k.y + 1, k.z, 12, 0xffffff, 5, .5); if (k.own) { k.vy = Math.max(k.vy, 0) + 8.5; k.y += .2; k.ground = false; k.boost = Math.max(k.boost, .8); } }
    else if (v.e === 'drop') { if (!num(v.x) || !num(v.z) || haz.length > 40) return; const h = { id: String(v.id), type: v.type === 'fan' ? 'fan' : 'paint', x: v.x, y: v.y, z: v.z, s: T.nearest(v.x, v.z).s, lat: T.nearest(v.x, v.z).lat, t: clock + 28, by: v.i, arm: clock + .7 }; h.m = W.hazardMesh(h.type, v.x, v.y, v.z, v.yaw); haz.push(h); if (near(h)) Sound.play('drop'); }
    else if (v.e === 'hit') { const j = haz.findIndex(h => h.id === String(v.id)); if (j < 0) return; const h = haz[j]; W.burst(h.x, h.y + .5, h.z, 20, h.type === 'fan' ? 0xffffff : 0xff4fa0, 6, .6); if (near(h)) Sound.play(h.type === 'fan' ? 'blow' : 'hit'); W.scene.remove(h.m); haz.splice(j, 1); if (k.own) { if (h.type === 'fan') { k.vy = 13 * Math.sqrt(k.st.steady); k.y += .3; k.ground = false; k.spin = .8 * k.st.spin; k.vx *= .75; k.vz *= .75; } else { k.spin = 1.2 * k.st.spin; k.vx *= 1 - .45 * k.st.spin; k.vz *= 1 - .45 * k.st.spin; } k.drift = 0; k.charge = 0; k.boost = k.blow = 0; if (k === me) { shake = .6; toast(h.type === 'fan' ? 'Launched by a fan' : 'You hit wet paint'); } } }
    else if (v.e === 'poof') { const w = T.splash(k.x, k.z, k.s); if (w[1]) { W.burst(k.x, w[0] + .3, k.z, 34, 0xeafaff, 6, 1.1, 1, 13, 17); W.burst(k.x, w[0] + .2, k.z, 16, 0x8fd6ea, 9, 1.8, .8, 4, 12); } else W.burst(k.x, w[0] + .4, k.z, 26, 0xc9a680, 7, 1.6, .9, 5, 9); if (near(k)) Sound.play(w[1] ? 'splash' : 'bump'); if (k === me) toast(w[1] ? 'Splash!' : 'Mind the roadworks'); }
    else if (v.e === 'fin') { if (!k.fin && num(v.at)) { k.fin = v.at; if (!firstFin && !k.bot) firstFin = clock; if (k !== me) toast(k.name + ' finished'); } }
    if (remote && v.e === 'drop') hid++;
  }

  // ---------- items ----------
  const order = () => [...karts].sort((a, b) => (a.fin && b.fin) ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.prog - a.prog);
  const rank = k => order().indexOf(k);
  function give(k) { const r = rank(k), bag = r === 0 ? ['paint', 'paint', 'fan', 'fan', 'umbrella', 'blower'] : r < 3 ? ['blower', 'blower', 'paint', 'fan', 'grapple', 'umbrella', 'pigeons'] : ['grapple', 'grapple', 'pigeons', 'umbrella', 'blower', 'blower']; k.item = bag[Math.floor(Math.random() * bag.length)]; k.roll = 1; k.use = 1.5 + Math.random() * 5; if (k === me) Sound.play('box'); }
  function useItem(k) {
    if (!k.item || k.roll > 0 || state !== 'race' || k.mode === 'carry' || k.mode === 'reel') return; const it = k.item, falling = fell(k), o = order(), r = o.indexOf(k);
    if (it === 'grapple' && falling) { const s = T.safe(k.safe), p = T.pos(s, 0); k.item = null; emit({ e: 'reel', i: k.i, x: p.x, y: p.y, z: p.z }); k.mode = 'reel'; k.mt = 0; k.from = { x: k.x, y: k.y, z: k.z }; k.to = { ...p, s }; return; }
    if (k.mode !== 'drive') return;
    if (it === 'grapple') { const t = r > 0 ? o[r - 1] : null; if (!t || t.fin || Math.hypot(t.x - k.x, t.z - k.z) > 75) { if (k === me) toast(r ? 'Nobody close enough ahead. Save it for a fall' : 'You are in first. Save it for a fall'); return; } emit({ e: 'pull', i: k.i, to: t.i }); }
    else if (it === 'pigeons') { const t = r > 0 ? o.find(q => !q.fin && q !== k) : o[1]; if (t) emit({ e: 'birds', i: k.i, to: t.i }); }
    else if (it === 'blower') emit({ e: 'blow', i: k.i });
    else if (it === 'umbrella') emit({ e: 'umb', i: k.i });
    else { const x = k.x - Math.sin(k.yaw) * 3.4, z = k.z - Math.cos(k.yaw) * 3.4, g = T.ground(x, z); if (!g.on || k.y > g.y + 2) { if (k === me) toast('Drop it while you are on the road'); return; } emit({ e: 'drop', i: k.i, id: k.i + '-' + (++hid) + '-' + Math.floor(clock * 10), type: it, x, y: g.y, z, yaw: k.yaw }); }
    if (Math.random() < k.st.keep) { k.roll = .5; if (k === me) toast('Lucky charm: you kept it'); } else k.item = null;
  }

  // ---------- one kart, one step ----------
  function drive(k, inp, dt) {
    for (const t of ['boost', 'blow', 'spin', 'inv', 'birds', 'umb', 'roll', 'pullT', 'shove']) if (k[t] > 0) k[t] -= dt;
    if (k.mode === 'carry') { k.mt += dt; const q = clamp(k.mt / (1.5 * k.st.drone), 0, 1), e = 1 - (1 - q) ** 2, p = k.to; k.x = p.x; k.z = p.z; k.y = p.y + 9 * (1 - e); k.yaw = p.yaw; k.vx = k.vy = k.vz = 0; if (q >= 1) land(k); return; }
    if (k.mode === 'reel') { k.mt += dt; const q = clamp(k.mt / .7, 0, 1), e = q * q * (3 - 2 * q), f = k.from, p = k.to; k.x = f.x + (p.x - f.x) * e; k.z = f.z + (p.z - f.z) * e; k.y = f.y + (p.y - f.y) * e + Math.sin(q * Math.PI) * 4; k.yaw += angd(p.yaw, k.yaw) * q; if (q >= 1) { k.yaw = p.yaw; land(k); k.vx = Math.sin(k.yaw) * 14; k.vz = Math.cos(k.yaw) * 14; } return; }
    if (k.off > 0 && (k.off -= dt) <= 0) { rescue(k); return; }
    let fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), vf = k.vx * fx + k.vz * fz, sp = Math.abs(vf); const steer = k.spin > 0 ? 0 : clamp(inp.steer, -1, 1); k.steer += (steer - k.steer) * Math.min(1, dt * 11); k.gas = inp.gas;
    if (inp.drift && !k.drift && k.ground && Math.abs(steer) > .25 && vf > 13 && k.spin <= 0) { k.drift = Math.sign(steer); k.charge = 0; }
    if (k.drift && (!inp.drift || vf < 9 || k.spin > 0)) { const c = k.charge; if (k.spin <= 0 && c > .65) { k.boost = Math.max(k.boost, (c > 2.1 ? 1.7 : c > 1.3 ? 1.15 : .65) * k.st.boost); if (k === me) Sound.play('boost'); } k.drift = 0; k.charge = 0; }
    if (k.drift) k.charge += dt * k.st.drift * (.75 + .5 * Math.max(0, k.steer * k.drift));
    // Plain steering gets heavier with speed; drifting is how you make the tight corners.
    const turn = k.drift ? k.drift * 1.35 + k.steer * 1.0 : k.steer * (k.bot || k.fin ? 2.15 : clamp(1.95 - vf * .034, .85, 1.7) * k.st.turn * k.st.grip);
    k.yaw -= turn * clamp(vf / 9, -1, 1) * (k.ground ? 1 : k.umb > 0 ? .8 : .4 * k.st.air) * dt;
    fx = Math.sin(k.yaw); fz = Math.cos(k.yaw); vf = k.vx * fx + k.vz * fz; const rx = -fz, rz = fx; let vl = k.vx * rx + k.vz * rz;
    const rs = T.at(k.s), hill = k.ground ? T.slope(k.s) * (fx * rs.tx + fz * rs.tz) : 0;   // uphill is positive: climbs cost speed, drops give it
    const top = (k.bot ? MAXV * k.skill * k.band : MAXV) * k.st.top * (k.boost > 0 ? 1 + .36 * k.st.kick : 1) * (k.birds > 0 && k.bot ? .8 : 1) * (1 - clamp(hill, -.32, .32) * .55);
    if (k.ground) {
      vf -= hill * 13 * dt;
      if (k.spin > 0) vf *= Math.exp(-1.1 * dt); else if (inp.brake) vf += (vf > .5 ? -34 : vf > -9 ? -14 : 0) * dt; else if (inp.gas) vf += vf < top ? Math.min(top - vf, (k.boost > 0 ? 46 : (21 * (1.12 - vf / top) + 3) * k.st.acc) * dt) : (top - vf) * Math.min(1, dt * 1.6); else vf *= Math.exp(-.7 * dt);
      vl *= Math.exp(-(k.shove > 0 ? 1.6 : k.spin > 0 ? 2 : k.drift ? 4.2 : 9 * k.st.grip) * dt); if (Math.abs(k.steer) > .6 && !k.drift && k.boost <= 0) vf *= Math.exp(-(k.bot ? .09 : .2) * dt);
    } else { if (k.umb > 0 && inp.gas && vf < top) vf += 14 * dt; vl *= Math.exp(-(k.umb > 0 ? 2.5 : .3) * dt); }
    if (k.pullT > 0 && k.ground && vf > 13) vf = Math.max(13, vf * Math.exp(-2 * dt));                    // hooked: hauled back until the rope lets go
    k.vx = fx * vf + rx * vl; k.vz = fz * vf + rz * vl;
    const ox = k.x, oz = k.z; k.x += k.vx * dt; k.z += k.vz * dt; let g = T.ground(k.x, k.z);
    if (bang(k, dt)) g = T.ground(k.x, k.z);
    k.vy -= (k.umb > 0 && k.vy < 0 ? 5 : G * k.st.grav) * dt; if (k.umb > 0 && k.vy < -4) k.vy = -4; k.y += k.vy * dt; const was = k.ground;
    if (g.on) {
      if (k.y <= g.y + (was && k.vy < 2 ? .28 : 0)) {
        if (k.y > g.y - 1.5) { const up = clamp((g.y - k.gy) / dt, -14, 14); if (!was) { if (k.vy < -7) W.burst(k.x, g.y, k.z, 8, 0xe8cdbb, 5, .6, .5); if (k === me && k.air > .3) Sound.play('bump'); k.sq = Math.min(1, -k.vy / 14); k.vy = 0; } else k.vy = k.gyOn ? up : 0; k.y = g.y; k.ground = true; k.gyOn = true;
          // Fast over the brow of a hill: if the road drops away quicker than a kart can fall, it takes off.
          const sl = T.slope(g.s), al = k.vx * rs.tx + k.vz * rs.tz; if (was && al > 20 && Math.abs(sl) > .02 && T.ramp(g.s) === 0) { const r = sl * al, q = T.at(g.s + al * .34), y = g.y + r * .34 - .5 * G * k.st.grav * .1156; if (y - q.y > .5 && T.secAt(g.s + al * .34) === g.sec) { k.vy = Math.max(r, 0) + 1.2; k.y += .3; k.ground = false; } } }
        else { k.x = ox; k.z = oz; k.vx *= -.25; k.vz *= -.25; k.ground = false; }   // smacked into the side of a building
      } else k.ground = false; k.gy = g.y;
    } else { k.ground = false; k.gyOn = false; }
    if (k.ground && Math.abs(g.lat) < T.RW - 1.6 && T.ramp(g.s) > .6) k.rampT = .12; else if (k.ground) k.rampT = 0; else if (k.rampT > 0) { k.rampT = 0; k.vy = Math.max(k.vy, 8.6); }
    if (!k.ground) { k.air += dt; k.gyOn = false; if (g.on) k.gy = g.y; } else k.air = 0;
    // progress round the track
    const d = T.delta(g.s, k.s); k.prog += d; k.s = g.s; k.lat = g.lat;
    if (k.ground && !g.crane && g.edge > 1.4 && Math.abs(g.lat) < 16) { k.safe = g.s; k.safeLat = clamp(g.lat, -4.5, 4.5); }
    // glass panes
    if (k.ground && g.pane !== k.pane) { k.pane = g.pane; if (g.pane >= 0) emit({ e: 'glass', i: k.i, p: g.pane }); } else if (!k.ground) k.pane = -1;
    if (k.y < CLOUD + 16 && k.y < T.splash(k.x, k.z, k.s)[0] && !g.on) { emit({ e: 'poof', i: k.i }); rescue(k); return; }
    if (!k.ground && k.y < T.floor(k.s) - 24) { rescue(k); return; }        // a long way down: the drone does not wait for the splash
    if (state !== 'race') return;
    // Never leave anyone trapped: if a kart cannot move for a few seconds, the drone fetches it.
    if (k.mode === 'drive' && !k.fin && (k.bot && !inp.brake && inp.gas || !k.bot && (inp.gas || inp.brake))) { k.stuckT = (k.stuckT || 0) + dt; if (k.stuckT > (k.bot ? 3 : 4.5)) { const moved = Math.abs(k.prog - (k.stuckP ?? k.prog - 99)); k.stuckT = 0; k.stuckP = k.prog; if (moved < 8) { rescue(k); if (k === me) toast('Stuck? The drone has you'); return; } } } else { k.stuckT = 0; k.stuckP = k.prog; }
    if (k.ground || k.y < k.gy + 2) {
      for (const p of T.pads) if (Math.abs(T.delta(k.s, p.s)) < 3 && Math.abs(k.lat - p.lat) < 3 && k.boost < .75) { k.boost = .95; if (k === me) Sound.play('boost'); }
      if (k.boost < .75 && k.ground && Math.hypot(k.x - T.crane.pad.x, k.z - T.crane.pad.z) < 3.6) { k.boost = .95; if (k === me) Sound.play('boost'); }
      if (!k.item) for (let b = 0; b < T.boxes.length; b++) { const q = T.boxes[b]; if (q.until < clock && ((q.x - k.x) ** 2 + (q.z - k.z) ** 2 < 5 && Math.abs(q.y - k.y) < 3 || (q.x - k.x) ** 2 + (q.z - k.z) ** 2 < 5 * k.st.magnet ** 2 && Math.abs(q.y - k.y) < 3)) { emit({ e: 'box', i: k.i, b }); give(k); break; } }
      if (k.inv <= 0) for (const h of haz) if ((h.by !== k.i || clock > h.arm) && (h.x - k.x) ** 2 + (h.z - k.z) ** 2 < (h.type === 'fan' ? 2.6 : 5.5) && Math.abs(h.y - k.y) < 1.4) { emit({ e: 'hit', i: k.i, id: h.id }); break; }
    }
    if (k.inv <= 0) for (const o of karts) if (o !== k && o.mode === 'drive' && o.inv <= 0) ram(k, o);
    const lap = Math.floor(k.prog / T.L); if (lap > k.lapSeen) { if (k.lapT) k.best = Math.min(k.best || 1e9, race - k.lapT); else k.best = race; k.lapSeen = lap; k.lapT = race; if (lap >= LAPS && !k.fin) { emit({ e: 'fin', i: k.i, at: race }); if (k === me) { Sound.play('win'); endAt = clock + 3; } } else if (k === me) { Sound.play('lap'); toast(lap === LAPS - 1 ? 'Final lap' : 'Lap ' + (lap + 1)); } }
  }
  // Karts are two circles each, front and back, so noses and tails hit where they look like they should.
  function ram(k, o) {
    const dx = k.x - o.x, dz = k.z - o.z; if (dx * dx + dz * dz > 17 || Math.abs(k.y - o.y) > 1.6) return; let best = 0, nx = 0, nz = 0; const kx = Math.sin(k.yaw) * .8, kz = Math.cos(k.yaw) * .8, ox = Math.sin(o.yaw) * .8, oz = Math.cos(o.yaw) * .8;
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = dx + kx * a - ox * b, z = dz + kz * a - oz * b, l = Math.hypot(x, z), p = 2.2 - l; if (p > best && l > .01) { best = p; nx = x / l; nz = z / l; } } if (!best) return;
    k.x += nx * best * .5; k.z += nz * best * .5; if (o.own) { o.x -= nx * best * .5; o.z -= nz * best * .5; }
    const rv = (k.vx - o.vx) * nx + (k.vz - o.vz) * nz; if (rv >= 0) return; const j = Math.min(9, -rv * .78), mk = k.st.mass / k.st.steady ** .5, mo = o.st.mass / o.st.steady ** .5, jk = j * 2 * mo / (mk + mo), jo = j * 2 * mk / (mk + mo); k.vx += nx * jk; k.vz += nz * jk; if (o.own) { o.vx -= nx * jo; o.vz -= nz * jo; } if (rv < -2.5) { k.shove = Math.max(k.shove || 0, .14); if (o.own) o.shove = Math.max(o.shove || 0, .14); }
    if (rv < -3) { W.burst((k.x + o.x) / 2, k.y + .7, (k.z + o.z) / 2, 7, 0xffe27a, 6, .28, .35); if (k === me || o === me) { Sound.play('bump'); shake = Math.max(shake, Math.min(.35, -rv * .03)); } }
  }
  // Solid scenery: rooftop units, posts, the crane mast and every building in the city.
  function bang(k, dt) {
    const R = 1.2; let hit = false;
    for (const q of T.solids) { if (q.mv && k.inv > 0) continue; const dx = k.x - q.x, dz = k.z - q.z, far = q.r + R; if (dx > far || dx < -far || dz > far || dz < -far || k.y > q.top || k.y < q.y0) continue; const c = Math.cos(q.yaw), s = Math.sin(q.yaw), u = dx * c - dz * s, v = dx * s + dz * c, cu = clamp(u, -q.hx, q.hx), cv = clamp(v, -q.hz, q.hz); let nu = u - cu, nv = v - cv, d = Math.hypot(nu, nv); if (d >= R) continue;
      if (k.vy < 0 && k.y > q.top + k.vy * dt * 2 - .5) { k.y = q.top; if (q.off) { k.vy = -k.vy * .25; k.vx *= .96; k.vz *= .96; if (!(k.off > 0)) { k.off = 1; if (k === me) { Sound.play('bump'); shake = .3; } } } else k.vy = 7; k.ground = false; hit = true; continue; }   // came down on top
      let pen = R - d; if (d < 1e-4) { const a = q.hx - Math.abs(u), b = q.hz - Math.abs(v); if (a < b) { nu = Math.sign(u) || 1; nv = 0; pen = a + R; } else { nu = 0; nv = Math.sign(v) || 1; pen = b + R; } } else { nu /= d; nv /= d; }
      const nx = nu * c + nv * s, nz = -nu * s + nv * c, vn = k.vx * nx + k.vz * nz; k.x += nx * pen; k.z += nz * pen; hit = true;
      if (q.mv) { const rv = (k.vx - q.vx) * nx + (k.vz - q.vz) * nz, hit = q.def?.hit ? q.def.hit : q.mv === 'train' ? 21 : q.mv === 'cable' ? 13 : 11; k.vx = k.vx * .35 + nx * hit + q.vx * .35; k.vz = k.vz * .35 + nz * hit + q.vz * .35; k.vy = Math.max(k.vy, q.mv === 'train' ? 6 : 3); k.y += .1; k.ground = false; k.spin = .8 * k.st.spin; k.inv = 1.4; k.drift = k.charge = k.boost = k.blow = 0; k.shove = .5; W.burst(k.x - nx, k.y + 1, k.z - nz, 16, 0xffe27a, 8, .4, .5); if (k === me) { Sound.play('hit'); shake = .7; toast(q.def?.say || { train: 'Hit by the train', cable: 'Hit by a cable car', dragon: 'Bumped by the dragon' }[q.mv]); } return true; }
      // Pushing against a long wall gently turns the kart to run along it, so nobody gets pinned nose-first.
      if (q.soft && !q.prop && Math.max(q.hx, q.hz) > 3) { const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), into = -(fx * nx + fz * nz); if (into > .5 && k.gas) { let al = fx * -nz + fz * nx; if (Math.abs(al) < .25) { const c = T.at(k.s + 16); al = -nz * c.tx + nx * c.tz; } const d = al >= 0 ? 1 : -1; k.yaw += clamp(angd(Math.atan2(-nz * d, nx * d), k.yaw), -1, 1) * dt * 2.6; } }
      if (q.soft) { if (vn < 0) { k.vx -= nx * vn * 1.08; k.vz -= nz * vn * 1.08; if (vn < -6) { W.burst(k.x - nx, k.y + .6, k.z - nz, 4, 0xffd45a, 5, .25, .35); if (k === me) Sound.play('bump'); } } continue; }
      if (vn < 0) { k.vx -= nx * vn * 1.4; k.vz -= nz * vn * 1.4; if (vn < -3) { k.boost = k.blow > 0 ? k.blow : 0; k.shove = Math.max(k.shove || 0, .2); if (vn < -9) { k.drift = 0; k.charge = 0; } W.burst(k.x - nx, k.y + .8, k.z - nz, 10, 0xffe27a, 7, .3, .45); if (k === me) { Sound.play(vn < -12 ? 'hit' : 'bump'); shake = Math.max(shake, Math.min(.6, -vn * .025)); } } } }
    return hit;
  }
  function rescue(k) { const s = T.safe(k.safe); let lat = T.secAt(s).type === 'bridge' ? clamp(k.safeLat, -2.5, 2.5) : clamp(k.safeLat, -4.5, 4.5); k.mode = 'carry'; k.mt = 0; k.to = { ...T.pos(s, lat), s }; k.drift = k.charge = k.boost = k.blow = k.umb = k.spin = k.off = 0; k.pullT = 0; }
  const fell = k => !k.ground && k.y < Math.min(k.gy, T.floor(k.s)) - 1.5;
  function land(k) { k.off = 0; k.px = null; k.mode = 'drive'; k.y = k.to.y; k.gy = k.y; k.vx = k.vy = k.vz = 0; k.ground = true; k.gyOn = false; k.inv = 2; k.boost = 0; k.prog += T.delta(k.to.s, k.s); k.s = k.to.s; k.safe = k.s; k.pane = -1; }

  // ---------- bots ----------
  function brain(k, dt) {
    const v = Math.hypot(k.vx, k.vz), lead = order()[0], hp = me ? me.prog : lead.prog; k.band = k.fin ? .9 : clamp(1 + (hp - k.prog) / 900, .87, 1.06); k.think -= dt;
    if (k.think <= 0) { k.think = 1.2 + Math.random() * 2; k.line = (Math.random() - .5) * 9; if (!k.item) { const bs = T.boxes.filter(b => b.until < clock && T.delta(b.s, k.s) > 8 && T.delta(b.s, k.s) < 60); if (bs.length) k.line = bs[Math.floor(Math.random() * bs.length)].lat; } k.dodge = Math.random() < .72; }
    const cut = shortcut(k, v); if (cut) { if (k.item === 'grapple' && k.roll <= 0 && fell(k) && k.y < Math.min(k.gy, T.floor(k.s)) - 2.6) useItem(k); return cut; }
    const look = 9 + v * .42, s = k.s + look, sec = T.secAt(s), hw = sec.type === 'bridge' ? 6 : 9; let lat = clamp(k.line, -hw + 2.6, hw - 2.6); for (const b of T.bridges) { const d = T.delta(b.a, k.s); if (d > -26 && d < 26) lat = clamp(lat, -2.6, 2.6); }
    for (const g of T.gaps) { const d = T.delta(g.a, k.s); if (d > -14 && d < 32) lat = clamp(lat, -3, 3); }
    if (k.dodge) for (const h of haz) { const d = T.delta(h.s, k.s); if (d > 0 && d < 26 && Math.abs(h.lat - lat) < 3) lat = clamp(h.lat + (h.lat > 0 ? -4 : 4), -hw + 2, hw - 2); }
    const p = T.pos(s, lat), a = Math.atan2(p.x - k.x, p.z - k.z); let st = -angd(a, k.yaw) * 2.8; if (k.birds > 0) st += Math.sin(clock * 5 + k.i) * .35;
    // look out for trains, cable cars and dragons: wait for the train, swerve round the others
    let halt = false; for (const c of T.cross) { const d = T.delta(c.s, k.s); if (d < 2 || d > 46) continue; const eta = d / Math.max(v, 8), P = T.at(c.s); for (const m of c.list) { const f = m.at(race + eta), g = f.off ? null : f; if (!g) continue; const l = (g.x - P.x) * P.rx + (g.z - P.z) * P.rz, al = (g.x - P.x) * P.tx + (g.z - P.z) * P.tz; if (c.kind === 'train') { for (const u of [-.5, 0, .5]) { const e = m.at(race + eta + u); if (!e.off && Math.abs((e.x - P.x) * P.rx + (e.z - P.z) * P.rz) < 15 && d < 34 && d > 7) halt = true; } } else if (Math.abs(l) < 11 && Math.abs(al) < 9 && Math.abs(l - k.lat) < 6) st += clamp((l > 0 ? 1 : -1) * -.55 * (k.nerve || 1), -.8, .8); } }
    const q = T.at(k.s + 5), r = T.at(k.s + 21), cur = Math.abs(angd(Math.atan2(r.tx, r.tz), Math.atan2(q.tx, q.tz))) / 16, vm = 1.95 / Math.max(cur, .01);
    if (k.item && k.roll <= 0 && state === 'race') { if (fell(k) && k.item === 'grapple') { if (k.y < Math.min(k.gy, T.floor(k.s)) - 2.6) useItem(k); } else { k.use -= dt; if (k.use <= 0 && k.ground) { if (k.item !== 'blower' || T.bend(k.s, 0, 70) < .35 || k.use < -9) { if (k.item !== 'umbrella' || (cur < .015 && T.gaps.every(g => { const d = T.delta(g.a, k.s); return d < -15 || d > 75; }))) useItem(k); if (k.item) k.use = 2; } } } }
    return { steer: st, gas: !halt && v < vm ? 1 : 0, brake: (halt && v > 3) || v > vm + 4 ? 1 : 0, drift: 0 };
  }
  // Daring bots try the crane. They decide once a lap, as they pass its entrance, and carry on normally if they miss it.
  function shortcut(k, v) {
    const C = T.crane, d = T.delta(C.s, k.s), al = (k.x - C.A.x) * C.dx + (k.z - C.A.z) * C.dz;
    if (!k.cut) { if (d < 2 && d > -10 && k.cutLap !== k.lapSeen) { k.cutLap = k.lapSeen; k.cut = Math.random() < (k.dare || 0); k.cutOff = (Math.random() - .5) * 3; } if (!k.cut) return null; }
    if (k.mode !== 'drive' || k.spin > 0 || al > C.len + 2 || (al > 30 && Math.abs((k.z - C.A.z) * C.dx - (k.x - C.A.x) * C.dz) > 14)) { k.cut = false; k.line = clamp(k.lat, -6, 6); k.dodge = true; k.think = 2.5; return null; }   // over, or knocked off course
    const L = Math.max(5, al + 9 + v * .25), off = k.cutOff * Math.min(1, L / C.len), x = C.A.x + C.dx * L - C.dz * off, z = C.A.z + C.dz * L + C.dx * off;
    let st = -angd(Math.atan2(x - k.x, z - k.z), k.yaw) * 2.8; if (k.birds > 0) st += Math.sin(clock * 5 + k.i) * .35;
    return { steer: st, gas: 1, brake: 0, drift: 0 };
  }
  const zero = { steer: 0, gas: 0, brake: 0, drift: 0 };
  function input() { let s = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0) + touch.r - touch.l, b = keys.ArrowDown || keys.KeyS || touch.brake ? 1 : 0; return { steer: s, gas: (keys.ArrowUp || keys.KeyW || (touch.on && !b)) ? 1 : 0, brake: b, drift: keys.ShiftLeft || keys.ShiftRight || keys.Space || touch.drift ? 1 : 0 }; }

  // ---------- network state ----------
  const r2 = v => Math.round(v * 100) / 100, MODES = ['drive', 'carry', 'reel'];
  const pack = k => [k.i, r2(k.x), r2(k.y), r2(k.z), r2(k.yaw), r2(k.vx), r2(k.vy), r2(k.vz), r2(k.prog), MODES.indexOf(k.mode), (k.boost > 0 ? 1 : 0) | (k.spin > 0 ? 2 : 0) | (k.umb > 0 ? 4 : 0) | (k.inv > 0 ? 8 : 0) | (k.ground ? 16 : 0), r2(k.steer), k.drift, r2(Math.max(0, k.charge))];
  function onState(a) { if (!busy() || !Array.isArray(a) || a.length < 14 || !a.every(num)) return; const k = karts[a[0]]; if (!k || k.own) return; [, k.x, k.y, k.z, k.yaw, k.vx, k.vy, k.vz, k.prog] = a; k.mode = MODES[a[9]] || 'drive'; const f = a[10]; k.boost = f & 1 ? .3 : 0; k.spin = f & 2 ? Math.max(k.spin, .25) : 0; k.umb = f & 4 ? .3 : 0; k.inv = f & 8 ? .3 : 0; k.ground = !!(f & 16); k.steer = a[11]; k.drift = a[12]; k.charge = a[13]; k.s = T.wrap(k.prog); k.seen = clock; }
  let sendT = 0;

  function step(dt) {
    clock += dt;
    if (state === 'menu' || state === 'lobby') return;
    if (state === 'count') { count -= dt; const n = Math.ceil(count - .6); if (n !== lastBeep) { lastBeep = n; if (n >= 1 && n <= 3) { Sound.play('beep'); } lights(n); } if (me) { const g = input().gas; if (g && !me.gasAt) me.gasAt = count; if (!g) me.gasAt = 0; }
      if (count <= .6) { state = 'race'; Sound.play('go'); lights(0); setTimeout(() => $('lights').hidden = true, 900); if (me && me.gasAt && me.gasAt - .6 < .75) { me.boost = 1; Sound.play('boost'); toast('Perfect start'); } } }
    else race += dt; T.move(race);
    const live = state !== 'count'; for (const k of karts) { k.px = k.x; k.py = k.y; k.pz = k.z; k.pyaw = k.yaw; }
    for (const k of karts) if (k.own) { k.band = k.band || 1; drive(k, !live ? zero : (k.bot || k.fin) ? brain(k, dt) : input(), dt); } else { k.x += k.vx * dt; k.z += k.vz * dt; if (!k.ground) { k.y += k.vy * dt; if (k.mode === 'drive') k.vy -= (k.umb > 0 ? 5 : G) * dt; } else k.y += k.vy * dt; for (const t of ['birds', 'spin']) if (k[t] > 0) k[t] -= dt; }
    for (let i = haz.length - 1; i >= 0; i--) if (haz[i].t < clock) { W.scene.remove(haz[i].m); haz.splice(i, 1); }
    const g = T.glass; for (let i = 0; i < 6; i++) if (g.crack[i] && g.until[i] < clock) { g.crack[i] = 0; W.glassLook(); }
    if (online && live) { sendT -= dt; if (sendT <= 0) { sendT = 1 / 18; if (Net.mode === 'host') Net.all(karts.map(pack)); else if (me) Net.state(pack(me)); } }
    if (state === 'race' && Net.mode !== 'guest') { const h = karts.filter(human), all = h.length && h.every(k => k.fin); if ((all && clock > endAt) || (firstFin && clock > firstFin + 35)) finish(); }
  }
  function finish() {
    const o = order(), slow = Math.max(race, ...o.map(k => k.fin)); let t = slow; const r = o.map(k => { if (k.fin) return { i: k.i, t: k.fin, dnf: 0 }; if (k.bot) { t = Math.max(t + .2, race + (LAPS * T.L - k.prog) / 28); return { i: k.i, t, dnf: 0 }; } return { i: k.i, t: 0, dnf: 1 }; });
    if (online) Net.end(r); onEnd(r);
  }
  function onEnd(r) { if (!busy() || !Array.isArray(r)) return; results = r.filter(q => karts[q.i]); state = 'done'; const p = results.findIndex(q => karts[q.i] === me); $('place').textContent = p < 0 ? 'Race over' : ['You won the race', 'Second place', 'Third place', 'Fourth place', 'Fifth place', 'Sixth place'][p];
    $('rows').replaceChildren(...results.map((q, n) => { const k = karts[q.i], li = document.createElement('li'); if (k === me) li.className = 'me'; const a = document.createElement('b'), d = document.createElement('i'), s = document.createElement('span'), e = document.createElement('em'); a.textContent = n + 1; d.style.background = hex(k.ci); s.textContent = k === me ? k.name + ' (you)' : k.name; e.textContent = q.dnf ? 'Did not finish' : time(+q.t || 0); li.append(a, d, s, e); return li; }));
    $('best').textContent = me && me.best ? 'Your best lap: ' + time(me.best) : ''; $('again').textContent = online ? 'Back to the room' : 'Race again'; show('results'); }
  function onLeft(slot, name) { const k = karts[slot]; if (busy() && k && !k.own) { k.bot = true; k.own = true; k.band = 1; k.s = T.nearest(k.x, k.z).s; k.safe = k.s; if (k.mode !== 'drive') { k.to = { ...T.pos(T.safe(k.s), 0), s: T.safe(k.s) }; land(k); } toast(name + ' left. A bot took over'); } }
  function onHostLeft() { clear(); state = 'menu'; show('menu'); menuView('race'); say('The host left, so the room closed.'); }

  // ---------- drawing ----------
  const cam = { init: false, x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, f: 66 }; let shake = 0;
  function view(dt, mix = 1) {
    for (const k of karts) { const v = k.v, a = k.own ? 1 : 1 - Math.exp(-15 * dt); let tx = k.x, ty = k.y, tz = k.z, tw = k.yaw; if (mix < 1 && k.px != null && Math.abs(k.x - k.px) + Math.abs(k.z - k.pz) < 3) { tx = k.px + (tx - k.px) * mix; ty = k.py + (ty - k.py) * mix; tz = k.pz + (tz - k.pz) * mix; tw = k.pyaw + angd(k.yaw, k.pyaw) * mix; }
      if (!k.own && Math.hypot(tx - k.rx, tz - k.rz) > 14) { k.rx = tx; k.ry = ty; k.rz = tz; } k.rx += (tx - k.rx) * a; k.ry += (ty - k.ry) * a; k.rz += (tz - k.rz) * a; k.ryaw += angd(tw, k.ryaw) * a; v.g.position.set(k.rx, k.ry, k.rz); v.g.rotation.y = k.ryaw;
      const sp = Math.hypot(k.vx, k.vz); let pitch = 0; if (k.ground) { const f = T.ground(k.rx + Math.sin(k.ryaw) * 1.4, k.rz + Math.cos(k.ryaw) * 1.4); pitch = f.on && Math.abs(f.y - k.ry) < 1.5 ? -Math.atan((f.y - k.ry) / 1.4) : 0; } else pitch = clamp(-k.vy * .03, -.4, .7); v.b.rotation.x += (pitch - v.b.rotation.x) * Math.min(1, dt * 10);
      k.sq = (k.sq || 0) * Math.exp(-9 * dt); v.b.scale.set(1 + k.sq * .2, 1 - k.sq * .35, 1); v.b.rotation.z += (k.steer * sp * .0025 - v.b.rotation.z) * Math.min(1, dt * 8); k.roty += ((k.drift ? -k.drift * .42 : 0) - k.roty) * Math.min(1, dt * 9); v.b.rotation.y = k.roty + (k.spin > 0 ? k.spin * 11 : 0);
      v.w[0].rotation.y = v.w[1].rotation.y = -k.steer * .42; for (const w of v.w) w.userData.i.rotation.x += sp * dt / .46; v.d.rotation.z = k.steer * .16; v.um.visible = k.umb > 0; v.bub.visible = k.inv > 0 && Math.sin(clock * 18) > -.4; v.dr.visible = k.mode === 'carry'; if (v.tag) { const q = Math.hypot(k.rx - W.camera.position.x, k.rz - W.camera.position.z); v.tag.material.opacity = clamp((q - 8) / 5, 0, 1) * clamp((95 - q) / 25, 0, 1); v.tag.visible = v.tag.material.opacity > .02; } if (v.dr.visible) v.rot.forEach(r => r.rotation.y += dt * 40);
      for (const f of v.fl) { f.visible = k.boost > 0; f.scale.z = .8 + Math.random() * .6; }
      if (k.blow > 0) { const bx = -Math.sin(k.ryaw), bz = -Math.cos(k.ryaw), c = [0xfff1d0, 0xd98a3a, 0x8fbf4a, 0xff7a3c]; for (let i = 0; i < 2; i++) W.burst(k.rx + bx * 2, k.ry + 1, k.rz + bz * 2, 1, c[Math.floor(Math.random() * 4)], 5, .6, .5, 2, 1); }
      if (k.drift && sp > 9) { const c = k.charge > 2.1 ? 0xff5a3c : k.charge > 1.3 ? 0xffc21f : k.charge > .65 ? 0x7fe3ea : 0xeadbd5, e = Math.random() < .5 ? -1 : 1, bx = -Math.sin(k.ryaw), bz = -Math.cos(k.ryaw); W.burst(k.rx + bx * 1.2 - bz * e, k.ry + .25, k.rz + bz * 1.2 + bx * e, 1, c, 2, k.charge > .65 ? .34 : .6, .4, 2); }
      if (k.birds > 0 && k !== me && Math.random() < .3) W.burst(k.rx, k.ry + 2.6, k.rz, 1, 0x8d8aa0, 3, .5, .4, 2, 0); }
    W.placeMovers(state === 'race' || state === 'done' ? Math.max(0, race - (1 - mix) * TICK) : state === 'count' ? 0 : clock); W.stage.visible = state === 'menu' || state === 'lobby';
    for (const h of haz) if (h.m.userData.f) h.m.userData.f.rotation.y += dt * 22;
    const c = W.camera; let focus;
    if (me && state !== 'menu' && state !== 'lobby') { const k = me, x = k.rx, y = k.ry, z = k.rz, fall = fell(k) && k.mode === 'drive', look = keys.KeyC ? -1 : 1;
      // The camera is fixed to the kart and only its angle, height and distance ease, so speed never makes it stutter.
      const jump = !cam.init || Math.hypot(x - cam.kx, z - cam.kz) > 6; cam.kx = x; cam.kz = z; if (jump) { cam.init = true; cam.yaw = k.ryaw; cam.y = y + 3.5; cam.bk = 7.6; cam.fb = 0; }
      cam.yaw += angd(k.ryaw - k.drift * .1, cam.yaw) * (1 - Math.exp(-9 * dt)); cam.bk += (7.4 + (k.boost > 0 ? 1.2 : 0) - cam.bk) * (1 - Math.exp(-5 * dt)); cam.y += (y + 3.5 - cam.y) * (1 - Math.exp(-14 * dt)); cam.fb += ((fall ? 1 : 0) - cam.fb) * (1 - Math.exp(-(fall ? 7 : 12) * dt));
      const yaw = cam.yaw + (state === 'done' || k.fin ? Math.sin(clock * .3) * 1.8 + 2 : 0), sx = Math.sin(yaw) * look, sz = Math.cos(yaw) * look, e = cam.fb, p = T.at(k.s), sg = Math.abs(k.lat) > 5 ? Math.sign(k.lat) * 5 : 0; shake = Math.max(0, shake - dt * 1.4); const q = shake * shake * 2, j = () => (Math.random() - .5) * q;
      const mx3 = (a, b) => a + (b - a) * e; c.position.set(mx3(x - sx * cam.bk, x + p.rx * sg - p.tx * 1.5) + j(), mx3(cam.y - (cam.sl || 0) * 2.2, k.gy + 9) + j(), mx3(z - sz * cam.bk, z + p.rz * sg - p.tz * 1.5) + j()); cam.sl = (cam.sl || 0) + ((k.ground ? T.slope(k.s) * look : 0) - (cam.sl || 0)) * (1 - Math.exp(-5 * dt)); c.lookAt(mx3(x + sx * 4, x), y + 1.5 + cam.sl * 4.5 * (1 - e), mx3(z + sz * 4, z));
      const f = 66 + (k.boost > 0 ? 12 : 0) + Math.hypot(k.vx, k.vz) * .16 + (c.aspect < 1 ? 14 : 0); cam.f += (f - cam.f) * Math.min(1, dt * 5); focus = k.v.g.position; }
    else { if (!pv) preview(); const sh = T.def.show, P = W.stage.position, gar = !$('garage').hidden, wide = c.aspect >= 1, a = sh.cam + Math.sin(clock * .13) * .14, q = (gar ? 8 : 8.2) + (wide ? 0 : 4), cx = P.x + Math.sin(a) * q, cz = P.z + Math.cos(a) * q, fx = P.x - cx, fz = P.z - cz, l = Math.hypot(fx, fz), off = wide ? (gar ? 3.2 : 1.2) : 0, up = wide ? (gar ? 1 : 1.75) : (gar ? -2.6 : -.6);
      pv.g.rotation.y = gar ? sh.cam - .7 + clock * .35 : a + .25 + Math.sin(clock * .5) * .7; for (const w of pv.w) w.userData.i.rotation.x += dt * 2; c.position.set(cx, P.y + sh.lift, cz); c.lookAt(P.x + fz / l * off, P.y + up, P.z - fx / l * off); cam.f = wide ? 56 : 66; focus = P; }
    if (Math.abs(c.fov - cam.f) > .05) { c.fov = cam.f; c.updateProjectionMatrix(); }
    W.tick(dt, focus); W.render();
  }

  // ---------- HUD ----------
  const hex = i => '#' + W.COLORS[i].toString(16).padStart(6, '0'), time = t => Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0'), ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
  const set = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
  let toastT = 0, itemShown = '', wrongT = 0; function toast(s) { set('toast', s); $('toast').classList.toggle('on', !!s); toastT = clock + 2; }
  function lights(n) { [3, 2, 1].forEach((q, j) => $('l' + j).className = n === 0 ? 'go' : n <= q ? 'on' : ''); }
  function flock() { const b = $('birds'); b.replaceChildren(...Array.from({ length: 26 }, () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 100 70'); s.innerHTML = '<path d="M50 42C38 14 18 8 2 14c12 6 18 16 24 28 8 14 20 20 32 18 10-2 16-8 18-16l14-2-12-8c-4-8-12-8-16-2C72 18 84 8 98 6 78-2 60 12 50 42z"/><circle cx="77" cy="35" r="2.4" fill="#fff"/>'; const z = 14 + Math.random() * 18; s.style.cssText = `left:${Math.random() * 90}%;top:${Math.random() * 78}%;width:${z}%;animation-delay:${-Math.random() * 1}s;fill:${['#6d6a80', '#8d8aa0', '#514d66'][Math.floor(Math.random() * 3)]}`; return s; })); b.hidden = false; }
  function board() { $('stand').replaceChildren(...karts.map(() => { const li = document.createElement('li'); li.append(document.createElement('i'), document.createElement('span')); return li; })); }
  const mc = $('map'), mx = mc.getContext('2d'), base = document.createElement('canvas'); base.width = base.height = 390; let mb;
  function mapLines() { { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; T.P.forEach(p => { a = Math.min(a, p.x); b = Math.max(b, p.x); c = Math.min(c, p.z); d = Math.max(d, p.z); }); const z = 330 / Math.max(b - a, d - c); mb = p => [195 - (p.x - (a + b) / 2) * z, 195 - (p.z - (c + d) / 2) * z]; }
  { const g = base.getContext('2d'); g.clearRect(0, 0, 390, 390); g.lineJoin = 'round'; const path = (a, b, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let s = a; s <= b; s += 2) g.lineTo(...mb(T.at(s))); g.stroke(); }; const shape = p => { g.beginPath(); p.forEach(q => g.lineTo(...mb({ x: q[0], z: q[1] }))); g.closePath(); };
    T.roofs.forEach(r => { shape(r.poly); g.fillStyle = 'rgba(255,241,208,.55)'; g.fill(); g.strokeStyle = 'rgba(51,40,59,.8)'; g.lineWidth = 5; g.stroke(); }); path(0, T.L, 15, 'rgba(51,40,59,.85)'); path(0, T.L, 7, '#fff1d0'); T.gaps.forEach(q => path(q.a, q.b, 9, '#ff5a3c')); g.strokeStyle = '#ffc93c'; g.lineWidth = 7; g.beginPath(); g.moveTo(...mb(T.crane.A)); g.lineTo(...mb(T.crane.B)); g.stroke(); const p = mb(T.at(0)); g.fillStyle = '#ff5a3c'; g.fillRect(p[0] - 16, p[1] - 5, 32, 10); for (const c of T.cross) { const q = mb({ x: c.def.road[0], z: c.def.road[1] }); g.fillStyle = '#7ff0ea'; g.strokeStyle = '#33283b'; g.lineWidth = 4; g.beginPath(); g.arc(q[0], q[1], 9, 0, 7); g.fill(); g.stroke(); } } }
  function hud(dt) {
    if (!me || !busy()) return; const o = order(), r = o.indexOf(me); set('pos', ORD[r]); set('lap', 'Lap ' + clamp(Math.floor(me.prog / T.L) + 1, 1, LAPS) + ' of ' + LAPS); set('clock', time(me.fin || race)); set('speed', String(Math.round(Math.hypot(me.vx, me.vz) * 3.1)));
    o.forEach((k, i) => { const li = $('stand').children[i]; if (!li) return; const n = k.name; if (li.lastChild.textContent !== n) li.lastChild.textContent = n; li.firstChild.style.background = hex(k.ci); li.className = k === me ? 'me' : ''; });
    const names = Object.keys(ITEMS), it = me.item ? (me.roll > 0 ? names[Math.floor(clock * 12) % 6] : me.item) : ''; if (it !== itemShown) { itemShown = it; $('icon').innerHTML = it ? `<use href="#i-${it}"/>` : ''; } set('iname', me.item && me.roll <= 0 ? ITEMS[me.item] : me.item ? '' : 'No item'); $('item').classList.toggle('full', !!(me.item && me.roll <= 0));
    const ch = $('charge'); ch.style.width = me.drift ? clamp(me.charge / 2.1, 0, 1) * 100 + '%' : '0'; ch.style.background = me.charge > 2.1 ? '#ff5a3c' : me.charge > 1.3 ? '#ffc93c' : '#7fe3ea';
    if (me.birds <= 0) $('birds').hidden = true; if (clock > toastT) $('toast').classList.remove('on');
    const c = T.at(me.s), back = me.mode === 'drive' && !me.fin && state === 'race' && (me.vx * c.tx + me.vz * c.tz) < -4; wrongT = back ? wrongT + dt : 0; $('wrong').hidden = wrongT < .8;
    if (frames % 3 === 0) { mx.clearRect(0, 0, 390, 390); mx.drawImage(base, 0, 0); for (const k of [...o].reverse()) { const p = mb({ x: k.rx, z: k.rz }); mx.beginPath(); mx.arc(p[0], p[1], k === me ? 14 : 10, 0, 7); mx.fillStyle = hex(k.ci); mx.fill(); mx.lineWidth = k === me ? 5 : 3; mx.strokeStyle = k === me ? '#fff' : '#33283b'; mx.stroke(); } }
    Sound.engine(Math.hypot(me.vx, me.vz), me.gas, !paused && state !== 'done' && me.mode === 'drive');
  }

  // ---------- screens ----------
  function show(id) { for (const s of ['menu', 'lobby', 'hud', 'results', 'pause', 'how', 'garage']) $(s).hidden = s !== id; document.body.dataset.s = id; if (id !== 'hud') { Sound.engine(0, 0, false); $('birds').hidden = true; } for (const q in keys) keys[q] = 0; touch.l = touch.r = touch.drift = touch.brake = 0; }
  function say(s) { $('msg').textContent = s || ''; }
  function onLobby() { if (busy() && state !== 'done') return; if (state === 'done' && !$('results').hidden && !Net.voting) return lobbyDraw(); state = 'lobby'; if (karts.length) clear(); show('lobby'); lobbyDraw(); }
  function lobbyDraw() { const host = Net.mode === 'host', n = Net.players.length, v = Net.voting; $('ltitle').textContent = v ? (v.win ? Maps.get(v.win).name + ' wins' : 'Vote for a city') : Net.pub ? 'Public race' : 'Room ' + Net.code; $('lhint').textContent = v ? (v.win ? 'Get ready to race' : 'The city with the most votes gets raced') : Net.pub ? (Net.left ? `Voting starts in ${Net.left} seconds` : 'Looking for racers. You can start with bots any time') : 'Friends pick "Join" on the menu and type this code'; $('copy').hidden = Net.pub;
    $('timer').hidden = !v || !!v.win; if (v) { $('timer').textContent = v.left; $('timer').style.setProperty('--k', v.left / 10); } $('voting').hidden = !v; if (v) posters('voting', v.opts, { on: v.mine, counts: v.counts, win: v.win, lock: !!v.win, pick: id => Net.vote(id) });
    $('roommap').hidden = Net.pub; if (!Net.pub) { posters('roommap', Maps.ids, { on: Net.map, lock: !host || Net.locked, pick: id => Net.setMap(id) }); }
    $('seats').replaceChildren(...Array.from({ length: 6 }, (_, i) => { const p = Net.players[i], li = document.createElement('li'), d = document.createElement('i'), s = document.createElement('span'); if (p) { d.style.background = hex(clamp(p.ci | 0, 0, 5)); s.textContent = Net.clean(p.name) + (i === Net.me ? ' (you)' : i === 0 ? ' (host)' : ''); } else { li.className = 'bot'; s.textContent = 'Bot'; } li.append(d, s); return li; }));
    $('go').hidden = !host || !!v || Net.locked; $('go').textContent = n < 2 ? 'Start with bots' : 'Start the race'; $('waiting').hidden = host || Net.pub; $('waiting').textContent = 'The host picks the city and starts the race.'; }
  let pv = null;
  function unpreview() { if (pv) { W.scene.remove(pv.g); pv = null; } }
  function preview() { unpreview(); pv = W.kart(profile.ci, '', profile.build); const p = W.stage.position; pv.g.position.set(p.x, p.y + .39, p.z); }
  function garage() { const b = profile.build, st = Parts.stats(b);
    $('parts').replaceChildren(...Parts.KINDS.map(k => { const d = document.createElement('div'), h = document.createElement('h3'), row = document.createElement('div'); h.textContent = Parts.NAMES[k]; row.className = 'opts'; d.className = 'kind';
      row.append(...Parts.LIST[k].map(([id, name]) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = name; x.setAttribute('aria-pressed', b[k] === id); x.onclick = () => { profile.build[k] = id; save(); preview(); garage(); }; return x; })); d.append(h, row); return d; }));
    $('perks').replaceChildren(...Parts.KINDS.map(k => { const p = Parts.find(k, b[k]), li = document.createElement('li'), n = document.createElement('b'); n.textContent = p[1] + ': '; li.append(n, p[2]); return li; }));
    $('bars').replaceChildren(...Parts.bars(st).map(([n, v]) => { const li = document.createElement('li'), a = document.createElement('span'), t = document.createElement('i'), f = document.createElement('i'); a.textContent = n; t.className = 'track'; f.style.width = v * 10 + '%'; t.append(f); li.append(a, t); return li; })); }
  function openGarage() { prof(); show('garage'); garage(); }
  function closeGarage() { $('kartline').textContent = Parts.label(profile.build); show('menu'); }
  function toMenu(v) { Net.leave(); clear(); state = 'menu'; paused = false; show('menu'); menuView(v === 'race' ? v : 'home'); }
  // ---------- map posters: menu, room and vote all use the same cards ----------
  function posters(box, ids, o) { const el = $(box); if (el.dataset.k !== ids.join()) { el.dataset.k = ids.join(); el.replaceChildren(...ids.map(id => { const m = Maps.get(id), b = document.createElement('button'), n = document.createElement('b'), t = document.createElement('small'), c = document.createElement('em'); b.type = 'button'; b.className = 'poster'; b.innerHTML = Posters[id]; n.textContent = m.name; t.textContent = m.tag; b.append(n, t, c); b.onclick = () => o.pick(id); return b; })); }
    [...el.children].forEach((b, i) => { const id = ids[i]; b.setAttribute('aria-pressed', id === o.on); b.classList.toggle('win', !!o.win && o.win === id); b.classList.toggle('lost', !!o.win && o.win !== id); b.disabled = !!o.lock; const e = b.querySelector('em'), n = o.counts ? o.counts[i] : 0; e.hidden = !o.counts; e.textContent = n === 1 ? '1 vote' : n + ' votes'; }); }
  function menuMaps() { posters('maps', Maps.ids, { on: mapId, pick: id => { mapId = profile.map = id; save(); menuMaps(); } }); const n = Maps.get(mapId).name; $('where').textContent = 'Three laps in ' + n; $('where2').textContent = 'Race friends in ' + n; }
  // The front screen has your kart and one big Race button; the ways to race are one step in.
  function menuView(v) { $('menu').dataset.view = v; $('menu').scrollTop = 0; say(''); if (v === 'race') menuMaps(); }
  function load(id, done) { state = 'lobby'; withMap(id, done); }
  async function net(fn) { if ($('menu').classList.contains('busy')) return; prof(); $('menu').classList.add('busy'); $('cancel').hidden = false; say('Connecting'); try { await fn(); say(''); } catch (e) { if (e.message !== 'cancelled') say(/^(network|server-error|socket)/.test(e.type || '') ? 'Could not reach the online service. Some school or work wifi blocks it.' : e.message || 'Could not connect. Try again.'); } $('menu').classList.remove('busy'); $('cancel').hidden = true; }
  function prof() { profile.name = Net.clean($('name').value || 'Racer'); save(); }
  function pause(v) { if (!busy() || state === 'done') return; paused = v && !online; $('restart').hidden = online; $('ptitle').textContent = online ? 'Race menu' : 'Paused'; $('pause').hidden = !v; if (v) Sound.engine(0, 0, false); }
  function boot() {
    Gfx.init($('view')); useMap(mapId); menuMaps();
    $('name').value = profile.name === 'Racer' ? '' : profile.name; $('colors').replaceChildren(...W.COLORS.map((_, i) => { const b = document.createElement('button'); b.type = 'button'; b.style.background = hex(i); b.setAttribute('aria-label', ['Red', 'Yellow', 'Teal', 'Blue', 'Pink', 'Green'][i] + ' kart'); b.setAttribute('aria-pressed', i === profile.ci); b.onclick = () => { profile.ci = i; save(); if (pv) preview(); [...$('colors').children].forEach((c, j) => c.setAttribute('aria-pressed', j === i)); }; return b; }));
    if (Net.blocked()) { $('online').hidden = true; $('offline').hidden = false; }
    const solo = () => { if (!$('building').hidden) return; prof(); online = false; const go = () => { start([{ name: profile.name, ci: profile.ci, build: profile.build }], 0, mapId); requestAnimationFrame(() => requestAnimationFrame(uncover)); }; if (window.RK_MANUAL) return go(); cover(mapId); setTimeout(() => { try { if (T.def.id !== mapId) useMap(mapId); } catch (e) { console.error(e); } later(1500, go); }, 90); };
    $('solo').onclick = solo; $('quick').onclick = () => net(() => Net.quick(profile)); $('create').onclick = () => net(() => Net.create(profile)); $('joinf').onsubmit = e => { e.preventDefault(); const c = $('code').value.trim(); if (c.length !== 4) return say('Room codes are 4 letters or numbers.'); net(() => Net.joinCode(profile, c)); }; $('cancel').onclick = () => { Net.leave(); say(''); };
    $('go').onclick = () => Net.start(); $('leave').onclick = () => toMenu('race'); $('copy').onclick = async () => { try { await navigator.clipboard.writeText(Net.code); $('copy').textContent = 'Copied'; } catch (e) { $('copy').textContent = Net.code; } setTimeout(() => $('copy').textContent = 'Copy code', 1500); };
    $('again').onclick = () => { if (online && Net.mode !== 'off') { state = 'lobby'; clear(); show('lobby'); lobbyDraw(); } else solo(); }; $('quit').onclick = $('pquit').onclick = toMenu; $('resume').onclick = () => pause(false); $('respawn').onclick = () => { pause(false); if (state === 'race' && me && me.mode === 'drive' && !me.fin) rescue(me); }; $('restart').onclick = solo; $('pbtn').onclick = () => pause(true);
    $('gfx').onclick = $('pgfx').onclick = () => { Gfx.set({ auto: 'high', high: 'low', low: 'auto' }[Gfx.mode]); gfxText(); }; gfxText();
    $('racebtn').onclick = () => { menuView('race'); $('solo').focus({ preventScroll: true }); }; $('back').onclick = () => { menuView('home'); $('racebtn').focus({ preventScroll: true }); };
    addEventListener('keydown', e => { if (e.code === 'Escape' && !$('menu').hidden && $('menu').dataset.view === 'race' && !$('menu').classList.contains('busy') && $('building').hidden) $('back').click(); });
    $('howb').onclick = () => { show('how'); }; $('garageb').onclick = openGarage; $('gdone').onclick = closeGarage; $('grand').onclick = () => { profile.build = Parts.random(); save(); preview(); garage(); }; $('kartline').textContent = Parts.label(profile.build); $('howx').onclick = () => show('menu'); const sb = () => { $('snd').textContent = Sound.on ? 'Sound on' : 'Sound off'; }; $('snd').onclick = () => { Sound.toggle(); sb(); }; sb();
    addEventListener('pointerdown', () => Sound.wake()); addEventListener('keydown', e => { Sound.wake(); if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; if (busy() && state !== 'done') { if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (!e.repeat && (e.code === 'KeyE' || e.code === 'Enter') && me && !me.fin && $('pause').hidden) { e.preventDefault(); useItem(me); } if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) pause($('pause').hidden); if (!e.repeat && e.code === 'KeyR' && state === 'race' && me && me.mode === 'drive' && !me.fin && $('pause').hidden) rescue(me); } keys[e.code] = 1; }); addEventListener('keyup', e => { keys[e.code] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
    if (matchMedia('(pointer:coarse)').matches) { touch.on = true; document.body.classList.add('touch'); } for (const [id, k] of [['tl', 'l'], ['tr', 'r'], ['td', 'drift'], ['tb', 'brake']]) { const b = $(id); b.onpointerdown = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { } touch[k] = 1; }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => touch[k] = 0; } $('item').onpointerdown = e => { e.preventDefault(); if (me && !me.fin) useItem(me); }; document.addEventListener('contextmenu', e => { if (busy()) e.preventDefault(); });
    addEventListener('visibilitychange', () => { if (document.hidden && !online && state === 'race') pause(true); });
    show('menu'); $('load').remove(); if (!window.RK_MANUAL) loop();
  }
  let last = 0, acc = 0, slow = 0, frames = 0;
  const TICK = 1 / 120, run = (dt) => { acc += Math.min(dt, .25); let n = 0; while (acc >= TICK && n++ < 32) { if (!paused) step(TICK); acc -= TICK; } if (acc >= TICK) acc = 0; };
  let crawl = 0; const gfxText = () => { const t = 'Graphics: ' + { auto: Gfx.low ? 'Auto (low)' : 'Auto', high: 'High', low: 'Low' }[Gfx.mode]; $('gfx').textContent = $('pgfx').textContent = t; };
  function loop() { const f = t => { requestAnimationFrame(f); const dt = Math.min(.25, (t - last) / 1000 || .016); last = t; run(dt); view(Math.min(dt, .05), acc / TICK); hud(dt); frames++; if (dt > .021 && dt < .25) slow++; if (dt > .038 && dt < .25) crawl++; if (frames >= 60) { if (slow > 30 && Gfx.slower(crawl > 30)) { gfxText(); toast('Switched to low graphics to keep it smooth'); } frames = slow = crawl = 0; } }; requestAnimationFrame(f);
    try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)']))); let h = 0; w.onmessage = () => { const n = performance.now(); if (document.hidden && online) run((n - h) / 1000); h = n; }; } catch (e) { } }   // keeps an online race running while the tab is hidden
  return { boot, load, useMap, start, step, view, hud, onLobby, onLeft, onState, onEvent, onEnd, onHostLeft, busy, now: () => clock, useItem, emit, input, get karts() { return karts; }, get me() { return me; }, get state() { return state; }, get race() { return race; } };
})();
