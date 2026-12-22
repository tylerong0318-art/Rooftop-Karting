// Online play. One player hosts, everyone else connects straight to them (WebRTC through PeerJS). No accounts, no game server.
const Net = (() => {
  const PRE = 'rooftopkart3-', PUB = 6, MAX = 6, ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let peer = null, mode = 'off', conns = [], up = null, players = [], me = 0, code = '', pub = false, timer = null, left = 0, token = 0, profile = {};
  const blocked = () => /(^|\.)(claude\.ai|claudeusercontent\.com|claude\.com|anthropic\.com)$/.test(location.hostname) || typeof RTCPeerConnection === 'undefined';
  const lib = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = window.RK_PEERJS || 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'; s.onload = ok; s.onerror = () => no(Error('Could not reach the online service. Check your connection.')); document.head.append(s); });
  const clean = s => String(s ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 12) || 'Racer';
  const send = (c, m) => { try { if (c.open) c.send(m); } catch (e) { } };
  function open(id) {
    return new Promise((ok, no) => { const p = id ? new Peer(id, window.RK_PEER || {}) : new Peer(window.RK_PEER || {}); const t = setTimeout(() => { p.destroy(); no(Error('The online service took too long. Try again.')); }, 12000);
      p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', e => { clearTimeout(t); if (!p.open) { p.destroy(); no(e); } }); p.on('disconnected', () => { if (!p.destroyed && p === peer) setTimeout(() => { try { if (peer === p && p.disconnected && !p.destroyed) p.reconnect(); } catch (e) { } }, 1500); }); });
  }
  function leave() {
    token++; clearInterval(timer); timer = null; for (const c of conns) send(c, { t: 'bye' }); if (up) send(up, { t: 'bye' });
    const p = peer; peer = null; up = null; conns = []; players = []; mode = 'off'; me = 0; left = 0; if (p) setTimeout(() => p.destroy(), 150);
  }
  // ---- host ----
  const roster = () => players.map(p => ({ name: p.name, ci: p.ci, build: p.build }));
  function push() { conns.forEach(c => c.ok && send(c, { t: 'lobby', players: roster(), you: players.findIndex(p => p.c === c), code, pub, left })); Game.onLobby(); }
  function freeColor(w) { const u = players.map(p => p.ci); w = (w | 0) % 6; if (w < 0) w = 0; for (let i = 0; i < 6; i++) if (!u.includes((w + i) % 6)) return (w + i) % 6; return w; }
  function drop(c) { const i = players.findIndex(p => p.c === c); conns = conns.filter(x => x !== c); if (i < 0) return; const p = players[i]; players.splice(i, 1); Game.onLeft(p.slot, p.name); push(); }
  function beHost(p) {
    peer = p; mode = 'host'; me = 0; players = [{ name: profile.name, ci: profile.ci, build: profile.build, c: null, slot: 0 }];
    p.on('connection', c => {
      c.on('data', m => {
        if (!m || typeof m !== 'object' || peer !== p) return;
        if (m.t === 'hi' && !c.ok) { if (Game.busy() || players.length >= MAX) { send(c, { t: 'no', why: Game.busy() ? 'That room is mid-race. Try again in a minute.' : 'That room is full.' }); setTimeout(() => c.close(), 400); return; }
          c.ok = true; conns.push(c); players.push({ name: clean(m.name), ci: freeColor(m.ci), build: Parts.clean(m.build), c, slot: -1 }); push(); return; }
        if (!c.ok) return; const pl = players.find(q => q.c === c); if (!pl) return; pl.seen = performance.now();
        if (m.t === 'st' && Array.isArray(m.k) && m.k[0] === pl.slot) Game.onState(m.k);
        else if (m.t === 'ev' && m.v && m.v.i === pl.slot) { conns.forEach(o => o !== c && send(o, m)); Game.onEvent(m.v); }
        else if (m.t === 'bye') drop(c);
      });
      c.on('close', () => drop(c)); c.on('error', () => drop(c));
    });
    clearInterval(timer); timer = setInterval(() => {
      const now = performance.now(); if (Game.busy()) { players.filter(q => q.c && q.slot >= 0 && q.seen && now - q.seen > 9000).forEach(q => { try { q.c.close(); } catch (e) { } drop(q.c); }); return; }
      if (!pub) return; if (players.length < 2) { if (left) { left = 0; push(); } return; }
      left = left ? left - 1 : (players.length >= MAX ? 4 : 16); if (left <= 0 || left === 1) { left = 0; start(); } else push(); }, 1000);
  }
  function start() { if (mode !== 'host') return; left = 0; players.forEach((p, i) => { p.slot = i; p.seen = performance.now(); }); const r = roster(); conns.forEach(c => send(c, { t: 'go', players: r, you: players.findIndex(p => p.c === c) })); Game.start(r, 0); }
  // ---- guest ----
  function join(id, ms) {
    return new Promise((ok, no) => { const my = token, c = peer.connect(id, { reliable: true, serialization: 'json' }); let done = false; const fail = why => { if (done) return; done = true; clearTimeout(t); peer && peer.off('error', onE); try { c.close(); } catch (e) { } no(Error(why)); };
      const t = setTimeout(() => fail('No answer from that room.'), ms), onE = e => { if (e.type === 'peer-unavailable') fail('No room with that code. Check it and try again.'); }; peer.on('error', onE);
      c.on('open', () => send(c, { t: 'hi', name: profile.name, ci: profile.ci, build: profile.build }));
      c.on('data', m => { if (!m || my !== token) return;
        if (m.t === 'no') return fail(String(m.why)); if (m.t === 'bye') return gone();
        if (m.t === 'lobby') { players = m.players; me = m.you; code = m.code; pub = m.pub; left = m.left; if (!done) { done = true; clearTimeout(t); peer.off('error', onE); up = c; mode = 'guest'; ok(); } Game.onLobby(); }
        else if (m.t === 'go') { players = m.players; me = m.you; Game.start(m.players, m.you); }
        else if (m.t === 'all') m.k.forEach(Game.onState); else if (m.t === 'ev') Game.onEvent(m.v); else if (m.t === 'end') Game.onEnd(m.r); });
      const gone = () => { if (done && my === token && up === c) { leave(); Game.onHostLeft(); } else fail('That room just closed.'); }; c.on('close', gone); });
  }
  const guard = my => { if (my !== token) throw Error('cancelled'); };
  async function create(pr) { leave(); const my = token; profile = { name: clean(pr.name), ci: pr.ci, build: Parts.clean(pr.build) }; await lib(); guard(my);
    for (let k = 0; k < 4; k++) { code = Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join(''); try { const p = await open(PRE + code); if (my !== token) { p.destroy(); guard(my); } pub = false; beHost(p); Game.onLobby(); return; } catch (e) { if (e.type !== 'unavailable-id') throw e; } } throw Error('Could not make a room. Try again.'); }
  async function joinCode(pr, cd) { leave(); const my = token; profile = { name: clean(pr.name), ci: pr.ci, build: Parts.clean(pr.build) }; await lib(); guard(my); const p = await open(); if (my !== token) { p.destroy(); guard(my); } peer = p; try { await join(PRE + cd.toUpperCase(), 12000); } catch (e) { if (my === token) leave(); throw e; } }
  async function quick(pr) { leave(); const my = token; profile = { name: clean(pr.name), ci: pr.ci, build: Parts.clean(pr.build) }; await lib(); guard(my); const p = await open(); if (my !== token) { p.destroy(); guard(my); } peer = p;
    const free = []; for (let i = 1; i <= PUB; i++) { try { await join(PRE + 'public-' + i, 6000); return; } catch (e) { guard(my); if (/No room/.test(e.message)) { free.push(i); if (free.length > 1) break; } } }
    p.destroy(); peer = null; for (const i of free) { try { const h = await open(PRE + 'public-' + i); if (my !== token) { h.destroy(); guard(my); } pub = true; code = ''; beHost(h); Game.onLobby(); return; } catch (e) { if (e.message === 'cancelled') throw e; if (e.type !== 'unavailable-id') throw e; } }
    throw Error('Every public room is busy. Try again in a moment.'); }
  addEventListener('pagehide', () => { for (const c of conns) send(c, { t: 'bye' }); if (up) send(up, { t: 'bye' }); });
  return { create, joinCode, quick, leave, start, blocked, clean, state: k => mode === 'guest' && send(up, { t: 'st', k }), all: k => { if (mode === 'host') conns.forEach(c => send(c, { t: 'all', k })); },
    event: v => { if (mode === 'host') conns.forEach(c => send(c, { t: 'ev', v })); else if (mode === 'guest') send(up, { t: 'ev', v }); }, end: r => conns.forEach(c => send(c, { t: 'end', r })),
    get mode() { return mode; }, get me() { return me; }, get players() { return players; }, get code() { return code; }, get pub() { return pub; }, get left() { return left; } };
})();
