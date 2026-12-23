// Track maths. The course runs over separate buildings: whole roofs are drivable, joined by jumps and bridges.
// makeTrack(map) turns a map from maps.js into everything the game needs to know about its road.
let CLOUD = 22;                              // the water is one metre below this; each city sets its own level
function makeTrack(def) {
  CLOUD = def.water || 22;
  let nx0 = NaN, nz0 = NaN, n0 = null;
  const W = def.line, leg = i => { const a = W[i % W.length], b = W[(i + 1) % W.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: a[0], z: a[1], dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l, l }; };
  const pt = (i, t, lat = 0) => { const g = leg(i); return [g.x + g.dx * t - g.dz * lat, g.z + g.dz * t + g.dx * lat]; };   // metres along a leg, and metres to its right
  // Roof shapes: box, round, poly, a stretch of a leg {leg,a,b,l,r}, or a corner {turn,a,b,w,out} (a before the corner, b after it).
  // Also {path: [[leg, t], [leg, t]], l, r, prof: [[metres, height], ...]}: a street that follows the racing line round bends and up and down hills.
  const finish = r => { const xs = r.poly.map(p => p[0]), zs = r.poly.map(p => p[1]); r.bb = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; r.x = (r.bb[0] + r.bb[1]) / 2; r.z = (r.bb[2] + r.bb[3]) / 2; };
  const roofs = def.roofs.map(q => {
    const r = { ...q }; if (r.path) return r;
    if (r.round) { const [x, z, k] = r.round; r.poly = Array.from({ length: 36 }, (_, i) => [x + Math.cos(i / 36 * 6.28319) * k, z + Math.sin(i / 36 * 6.28319) * k]); }
    else if (r.box) { const [a, b, c, d] = r.box, k = r.cut || 0; r.poly = k ? [[a + k, c], [b - k, c], [b, c + k], [b, d - k], [b - k, d], [a + k, d], [a, d - k], [a, c + k]] : [[a, c], [b, c], [b, d], [a, d]]; }
    else if (r.turn != null) { const g = leg(r.turn), n = leg(r.turn + 1), cr = g.dx * n.dz - g.dz * n.dx, sg = Math.sign(cr), o = -sg * r.out, A = pt(r.turn, g.l, o), B = pt(r.turn + 1, 0, o), k = ((B[0] - A[0]) * n.dz - (B[1] - A[1]) * n.dx) / cr;
      r.poly = [pt(r.turn, g.l - r.a, sg * r.w), pt(r.turn, g.l - r.a, o), [A[0] + g.dx * k, A[1] + g.dz * k], pt(r.turn + 1, r.b, o), pt(r.turn + 1, r.b, sg * r.w)]; }
    else if (r.leg != null) r.poly = [pt(r.leg, r.a, -r.l), pt(r.leg, r.a, r.r), pt(r.leg, r.b, r.r), pt(r.leg, r.b, -r.l)];
    finish(r);
    const ar = r.poly.reduce((s, p, i) => { const q = r.poly[(i + 1) % r.poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), f = Math.sign(ar);
    r.pl = r.poly.map((p, i) => { const q = r.poly[(i + 1) % r.poly.length], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), nx = -dz / l * f, nz = dx / l * f; return [nx, nz, nx * p[0] + nz * p[1]]; }); return r;
  });
  function edge(r, x, z) { if (r.path) { const n = nearest(x, z); return Math.min(n.lat + r.l + wid(n.s, -1), r.r + wid(n.s, 1) - n.lat, delta(n.s, r.a), delta(r.b, n.s)); } if (r.round) return r.round[2] - Math.hypot(x - r.x, z - r.z); let e = 1e9; for (const [a, b, c] of r.pl) { const d = a * x + b * z - c; if (d < e) e = d; } return e; }   // metres inside the roof edge; negative is outside
  const roofAt = (x, z) => { for (let i = 0; i < roofs.length; i++) { const b = roofs[i].bb; if (x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3] && edge(roofs[i], x, z) >= 0) return i; } return -1; };

  // Racing line: straight runs with rounded corners [x, z, radius]
  const raw = [], corners = []; let last = [0, 0];
  const line = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d * 2)); for (let i = 0; i < n; i++) raw.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
  for (let i = 1; i < W.length; i++) {
    const p = W[i], a = W[i - 1], b = W[(i + 1) % W.length], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v); u[0] /= lu; u[1] /= lu; v[0] /= lv; v[1] /= lv;
    const cr = u[0] * v[1] - u[1] * v[0], th = Math.atan2(Math.abs(cr), u[0] * v[0] + u[1] * v[1]), t = p[2] * Math.tan(th / 2), sg = Math.sign(cr), s0 = [p[0] - u[0] * t, p[1] - u[1] * t]; line(last, s0);
    const cx = s0[0] - u[1] * sg * p[2], cz = s0[1] + u[0] * sg * p[2], a0 = Math.atan2(s0[1] - cz, s0[0] - cx), n = Math.max(2, Math.round(th * p[2] * 2)); for (let j = 0; j < n; j++) { const q = a0 + sg * th * j / n; raw.push([cx + Math.cos(q) * p[2], cz + Math.sin(q) * p[2]]); }
    last = [p[0] + v[0] * t, p[1] + v[1] * t]; if (th > .5) corners.push({ x: p[0], z: p[1], dx: u[0], dz: u[1], left: cr < 0, sharp: th > 1 });
  }
  line(last, [0, 0]);
  const cum = [0]; for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const L = cum[raw.length], N = Math.round(L), P = []; let ci = 0;
  for (let i = 0; i < N; i++) { const s = i / N * L; while (cum[ci + 1] <= s) ci++; const a = raw[ci], b = raw[(ci + 1) % raw.length], k = (s - cum[ci]) / (cum[ci + 1] - cum[ci]); P.push({ x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k }); }
  P.forEach((p, i) => { const a = P[(i + N - 1) % N], b = P[(i + 1) % N], h = Math.hypot(b.x - a.x, b.z - a.z); p.tx = (b.x - a.x) / h; p.tz = (b.z - a.z) / h; });
  const wrap = s => ((s % L) + L) % L, delta = (a, b) => { let d = wrap(a - b); return d > L / 2 ? d - L : d; };
  const mid = s => { s = wrap(s); const f = s / L * N, i = Math.floor(f) % N, k = f - Math.floor(f), a = P[i], b = P[(i + 1) % N]; return [a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k]; };

  const near0 = (x, z) => nearest(x, z).s;
  // Wide stretches: wide: [{ at: [[leg, t], [leg, t]], l: metres, r: metres }]. The road grows by that much and everything beside it moves out too.
  const WD = (def.wide || []).map(q => { const a = near0(...pt(...q.at[0])), b = near0(...pt(...q.at[1])); return { a, len: wrap(b - a), l: q.l || 0, r: q.r || 0, ease: q.ease || 14 }; });
  let ends = [];                                             // jumps and bridges keep their width, so the road narrows again before them
  const sm = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
  const wid = (s, side) => { let w = 0; for (const q of WD) { const d = wrap(s - q.a); if (d < q.len) w = Math.max(w, (side < 0 ? q.l : q.r) * sm(Math.min(d, q.len - d) / q.ease)); } if (w) for (const e of ends) { const d = wrap(s - e[0]); w *= d < e[1] ? 0 : sm(Math.min(d - e[1], L - d) / 14); } return w; };
  const warp = (s, lat) => WD.length && Math.abs(lat) > 6.4 ? lat + Math.sign(lat) * wid(s, lat) * Math.min(1, (Math.abs(lat) - 6.4) / .5) : lat;
  { const P2 = roofs.filter(r => r.path); for (const r of P2) { const a = near0(...pt(...r.path[0])), b = near0(...pt(...r.path[1])); ends.push([wrap(a - 16), 16], [b, 16]); } }
  for (const r of roofs) if (r.path) {
    r.a = near0(...pt(...r.path[0])); r.b = near0(...pt(...r.path[1])); r.len = wrap(r.b - r.a); const side = lat => { const o = [], n = Math.max(2, Math.round(r.len / 2)); for (let i = 0; i <= n; i++) { const s = r.a + r.len * i / n, [x, z] = mid(s), [u, v] = mid(s + .3), h = Math.hypot(u - x, v - z); const la = warp(s, lat); o.push([x - (v - z) / h * la, z + (u - x) / h * la]); } return o; };
    const A = side(-r.l), B = side(r.r); r.poly = [...B, ...[...A].reverse()]; finish(r); r.chunks = []; for (let i = 0; i < A.length - 1; i += 8) { const c = [...A.slice(i, i + 9), ...B.slice(i, i + 9)], x = c.map(p => p[0]), z = c.map(p => p[1]); r.chunks.push([Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)]); }
    const K = (r.prof || [[0, r.h]]).map(([d, h]) => [d < 0 ? r.len + d : Math.min(d, r.len), h]).sort((a, b) => a[0] - b[0]), w = r.soft ?? 5; if (K[0][0] > 0) K.unshift([0, K[0][1]]); if (K[K.length - 1][0] < r.len) K.push([r.len, K[K.length - 1][1]]);
    const lin = d => { d = Math.max(0, Math.min(r.len, d)); let i = 1; while (i < K.length - 1 && d > K[i][0]) i++; const a = K[i - 1], b = K[i]; return a[1] + (b[1] - a[1]) * (b[0] - a[0] ? (d - a[0]) / (b[0] - a[0]) : 1); };
    r.yAt = s => { const d = Math.max(0, Math.min(r.len, delta(s, r.a))), q = Math.min(w, d, r.len - d); let y = 0; if (q < .05) return lin(d); for (let i = 0; i < 8; i++) { const u = (i + .5) / 8 * 2 - 1; y += lin(d + u * q) * (1 - Math.abs(u)); } return y / 4; };   // the corners of the profile are rounded off
    r.lo = Math.min(...K.map(k => k[1])); r.hi = Math.max(...K.map(k => k[1])); r.h = r.lo;
  }
  const hAt = (i, x, z) => roofs[i].path ? roofs[i].yAt(nearest(x, z).s) : roofs[i].h;
  // Work out where the line enters and leaves each roof
  const S = []; { let cur = null, start = 0; while (roofAt(...mid(start)) === 0) start -= .05; start += .05; let s = start;
    for (; s < start + L; s += .05) { const r = roofAt(...mid(s)); if (!cur || r !== cur.r) { if (cur) cur.b = s; cur = { r, a: s }; S.push(cur); } } cur.b = start + L; }
  S.forEach((q, i) => { const pr = S[(i + S.length - 1) % S.length], nx = S[(i + 1) % S.length]; if (q.r >= 0) { q.type = 'roof'; const r = roofs[q.r]; q.path = r.path ? r : null; q.y0 = r.path ? r.yAt(r.a) : r.h; q.y1 = r.path ? r.yAt(r.b) : r.h; } else { const o = roofs[pr.r]; q.type = o.next; q.deck = o.deck; q.y0 = o.path ? o.yAt(o.b) : o.h; const e = roofs[nx.r]; q.y1 = e.path ? e.yAt(e.a) : e.h; } q.hw = q.type === 'bridge' ? roofs[pr.r].hw || 6.4 : q.type === 'roof' ? 9 : 0; });
  ends = S.filter(q => q.type !== 'roof').map(q => [wrap(q.a), q.b - q.a]);
  const gaps = S.filter(q => q.type === 'gap'), bridges = S.filter(q => q.type === 'bridge');
  const secAt = s => { s = wrap(s); for (const q of S) if ((s >= q.a && s < q.b) || (s - L >= q.a && s - L < q.b)) return q; return S[0]; };
  const local = (q, s) => { s = wrap(s); return s >= q.a && s <= q.b ? s : s - L; };
  const RAMP = 9, RISE = 1.8, RW = 9.5;                      // launch ramps: length, height, half width
  const ramp = s => { for (const g of gaps) { const d = delta(g.a, s); if (d >= -.01 && d < RAMP) { const q = 1 - d / RAMP; return RISE * q * q * (1.6 - .6 * q); } } return 0; };
  function at(s) {
    s = wrap(s); const f = s / L * N, i = Math.floor(f) % N, k = f - Math.floor(f), a = P[i], b = P[(i + 1) % N], q = secAt(s), y = (q.path ? q.path.yAt(s) : q.y0 + (q.y1 - q.y0) * (local(q, s) - q.a) / (q.b - q.a)) + ramp(s);
    const tx = a.tx + (b.tx - a.tx) * k, tz = a.tz + (b.tz - a.tz) * k, h = Math.hypot(tx, tz); return { x: a.x + (b.x - a.x) * k, y, z: a.z + (b.z - a.z) * k, tx: tx / h, tz: tz / h, rx: -tz / h, rz: tx / h };
  }
  const floor = s => { const q = secAt(s); return q.path ? q.path.yAt(s) : Math.min(q.y0, q.y1); };
  const slope = s => { const q = secAt(s); return q.path ? (q.path.yAt(s + .6) - q.path.yAt(s - .6)) / 1.2 : q.type === 'bridge' ? (q.y1 - q.y0) / (q.b - q.a) : 0; };   // rise per metre along the road
  function pos(s, lat) { const p = at(s); lat = warp(s, lat); return { x: p.x + p.rx * lat, y: p.y, z: p.z + p.rz * lat, yaw: Math.atan2(p.tx, p.tz) }; }
  function nearest(x, z) { if (x !== nx0 || z !== nz0) { n0 = near1(x, z); nx0 = x; nz0 = z; } return { s: n0.s, lat: n0.lat }; }
  function near1(x, z) {
    let bi = 0, bd = 1e9; for (let i = 0; i < N; i += 5) { const p = P[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = i; } }
    const c = bi; for (let j = -5; j <= 5; j++) { const i = (c + j + N) % N, p = P[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = i; } }
    const p = P[bi], dx = x - p.x, dz = z - p.z; return { s: wrap(bi * L / N + dx * p.tx + dz * p.tz), lat: dx * -p.tz + dz * p.tx };
  }
  const sOf = (x, z) => nearest(x, z).s, where = q => q.length === 2 && def.legs ? sOf(...pt(...q)) : sOf(...q);

  // Shortcut: one straight beam between two roofs, with a funnel at the start.
  const H = def.short, crane = { ...H, A: { x: H.A[0], z: H.A[1], y: hAt(roofAt(...H.A), ...H.A) }, B: { x: H.B[0], z: H.B[1], y: hAt(roofAt(...H.B), ...H.B) } }, A = crane.A, B = crane.B;
  crane.len = Math.hypot(B.x - A.x, B.z - A.z); crane.dx = (B.x - A.x) / crane.len; crane.dz = (B.z - A.z) / crane.len;
  crane.wide = al => crane.hw + crane.flare * Math.max(0, 1 - al / (crane.taper || 24));            // funnel mouth, narrowing to the beam
  crane.at = al => { const k = Math.max(0, Math.min(1, (al - 20) / (crane.len - 34))); return A.y + (B.y - A.y) * k * k * (3 - 2 * k); };   // level with both roofs at the ends
  crane.pad = { x: A.x + crane.dx * 34, z: A.z + crane.dz * 34 }; crane.s = sOf(...H.from);
  // Skylight: 2 x 3 glass panes
  const ga = where(def.glass), glass = { a: ga, len: 5, hw: 5, rows: 3, cols: 2, b: ga + 15, r: roofAt(...mid(ga + 7)), crack: new Array(6).fill(0), until: new Array(6).fill(0) };
  glass.hole = [[ga, -5], [ga, 5], [ga + 15, 5], [ga + 15, -5]].map(([s, l]) => { const p = pos(s, l); return [p.x, p.z]; });
  const pane = (s, lat) => s < glass.a || s >= glass.b || Math.abs(lat) >= glass.hw ? -1 : Math.floor((s - glass.a) / glass.len) * 2 + (lat > 0 ? 1 : 0);
  function ground(x, z) {
    const n = nearest(x, z), sec = secAt(n.s), o = { on: false, y: 0, s: n.s, lat: n.lat, sec, crane: false, pane: -1, edge: 0 }, r = roofAt(x, z);
    if (r >= 0) { o.pane = r === glass.r ? pane(n.s, n.lat) : -1; if (o.pane >= 0 && glass.crack[o.pane] >= 3) return o; o.on = true; o.edge = edge(roofs[r], x, z); o.y = (roofs[r].path ? roofs[r].yAt(n.s) : roofs[r].h) + ramp(n.s) * Math.max(0, Math.min(1, (RW - Math.abs(n.lat)) / 1.6)); return o; }
    if (sec.type === 'bridge' && Math.abs(n.lat) <= sec.hw) { o.on = true; o.edge = sec.hw - Math.abs(n.lat); o.y = at(n.s).y; return o; }
    const dx = x - A.x, dz = z - A.z, al = dx * crane.dx + dz * crane.dz, la = dx * -crane.dz + dz * crane.dx;
    if (al > 0 && al < crane.len && Math.abs(la) < crane.wide(al)) { o.on = o.crane = true; o.y = crane.at(al); }
    return o;
  }
  // Where a falling kart lands: [height, 1 for water or 0 for dirt]. Canals and pits under the jumps are higher than the sea.
  const splash = (x, z, s) => { const sec = secAt(s); if (sec.type === 'gap') return def.pits?.[gaps.indexOf(sec)] || [CLOUD - 1, 1]; if (H.pit) { const dx = x - A.x, dz = z - A.z, al = dx * crane.dx + dz * crane.dz; if (al > 0 && al < crane.len && Math.abs(dz * crane.dx - dx * crane.dz) < 18 && roofAt(x, z) < 0) return H.pit; } return [CLOUD - 1, 1]; };
  const safe = s => { for (const g of gaps) { const d = delta(g.a, s); if (d > g.a - g.b && d < 30) { const q = S[(S.indexOf(g) + S.length - 1) % S.length]; return wrap(g.a - Math.min(30, g.a - q.a - 4)); } } return wrap(s); };   // run-up before a jump
  const boxes = []; def.boxes.forEach(q => { const s = where(q); for (let j = 0; j < 4; j++) boxes.push({ s, lat: (j - 1.5) * 4.2, until: 0 }); });
  // Speed pads: before a jump, but only where the road stays straight afterwards. Any that would throw you into a bend move to a straight instead.
  const bend = (s, a, b) => { const o = at(s + a); let m = 0; for (let d = a; d <= b; d += 4) { const c = at(s + d); m = Math.max(m, Math.acos(Math.max(-1, Math.min(1, c.tx * o.tx + c.tz * o.tz)))); } return m; };
  const pads = gaps.map((g, i) => ({ s: g.a - 14, lat: def.padLat?.[i] || 0 })).filter(q => bend(q.s, -14, 58) < .3 && !(delta(ga, q.s) > 0 && delta(ga, q.s) < 66)), spare = gaps.length - pads.length;
  for (let k = 0; k < spare; k++) { let best = null, bs = .22; for (let s = 0; s < L; s += 3) { const q = secAt(s); if (q.type !== 'roof' || delta(q.b, s) < 16 || delta(s, q.a) < 8 || slope(s) < -.12 || pads.some(o => Math.abs(delta(o.s, s)) < 60) || boxes.some(o => Math.abs(delta(o.s, s)) < 9) || (delta(ga, s) > -36 && delta(ga, s) < 66) || Math.abs(s < L / 2 ? s : s - L) < 24) continue; const b = bend(s, -10, 72); if (b < bs) { bs = b; best = s; } } if (best == null) break; pads.push({ s: best, lat: 0 }); }

  // Moving hazards. Each is a solid whose place depends only on the race clock, so every player sees the same thing.
  const solids = [], movers = [], cross = [], T0 = { at, pos, sOf, pt, L, delta, wrap, slope };
  for (const m of def.movers || []) {
    const list = [], h = m.h ?? (m.road ? hAt(m.roof, ...m.road) : roofs[m.roof].h), add = (hx, hz, high, at) => { const q = { hx, hz, r: Math.hypot(hx, hz), y0: h - 1, top: h + high, high, h, mv: m.kind, def: m, at, x: 0, z: 0, yaw: 0 }; list.push(q); movers.push(q); solids.push(q); return q; };
    if (m.kind === 'dragon') for (let i = 0; i < 11; i++) add(1.5, 1.5, 3, t => { const f = u => [m.x + m.ax * Math.sin(2 * u), m.z + m.az * Math.sin(u)], u = t * m.w - i * .088, [x, z] = f(u), [x2, z2] = f(u + .02); return { x, z, yaw: Math.atan2(x2 - x, z2 - z), i }; });
    else if (m.kind === 'custom') for (let i = 0; i < (m.n || 1); i++) add(...m.size, t => ({ i, ...m.at(t, i, T0) }));      // {x, y, z, yaw, pitch, off}; the city file draws it
    else { const dx = m.to[0] - m.from[0], dz = m.to[1] - m.from[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, yaw = Math.atan2(ux, uz);
      if (m.kind === 'train') for (let i = 0; i < m.cars; i++) add(1.7, m.car / 2 - .3, 4.2, t => { const d = ((t + m.off) % m.every + m.every) % m.every * m.speed - i * m.car; return { x: m.from[0] + ux * d, z: m.from[1] + uz * d, yaw, off: d < 0 || d > l, i }; });
      else for (const e of [0, 1]) add(1.6, 4.2, 4, t => { const T2 = l / m.speed + 2.5, u = ((t + m.off + e * T2) % (2 * T2)) / T2, back = u > 1, k = Math.min(1, (back ? u - 1 : u) * T2 / (l / m.speed)), d = (back ? 1 - k : k) * l, sd = back ? -m.side : m.side; return { x: m.from[0] + ux * d - uz * sd, z: m.from[1] + uz * d + ux * sd, yaw: back ? yaw + Math.PI : yaw, i: e }; }); }
    if (m.road) cross.push({ s: sOf(...m.road), kind: m.kind, list, def: m });
  }
  const move = t => { for (const q of movers) { const p = q.at(t), n = q.at(t + .03); q.vx = p.off || n.off ? 0 : (n.x - p.x) / .03; q.vz = p.off || n.off ? 0 : (n.z - p.z) / .03; q.x = p.x; q.z = p.z; q.yaw = p.yaw; if (p.y != null) { q.h = p.y; q.top = p.y + q.high; } q.y0 = p.off ? 1e9 : q.h - 1; } };
  move(0);
  return { def, warp, wid, bend, splash, hAt, slope, ramp, roofs, edge, roofAt, corners, solids, movers, cross, move, leg, pt, L, N, P, S, gaps, bridges, RAMP, RW, wrap, delta, secAt, at, floor, pos, nearest, ground, safe, crane, glass, boxes, pads, sOf };
}
