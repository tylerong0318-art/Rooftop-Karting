// Online play. One player hosts, everyone else connects straight to them (WebRTC through PeerJS). No accounts, no game server.
const Net = (() => {
  const PRE = 'citykartrush3-', PUB = 6, MAX = 6, ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let peer = null, mode = 'off', conns = [], up = null, players = [], me = 0, code = '', pub = false, timer = null, left = 0, token = 0, profile = {}, map = 'sunset', vote = null, locked = false, ready = null;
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
    const p = peer; peer = null; up = null; conns = []; players = []; mode = 'off'; me = 0; left = 0; vote = null; locked = false; ready = null; if (p) setTimeout(() => p.destroy(), 150);
  }
  // ---- host ----
  const roster = () => players.map(p => ({ name: p.name, ci: p.ci, build: p.build }));
  const tally = () => vote && { opts: vote.opts, left: vote.left, win: vote.win, counts: vote.opts.map(o => players.filter(p => p.vote === o).length) };
  function push() { const v = tally(); conns.forEach(c => { if (!c.ok) return; const i = players.findIndex(p => p.c === c); send(c, { t: 'lobby', players: roster(), you: i, code, pub, left, map, vote: v && { ...v, mine: players[i]?.vote } }); }); Game.onLobby(); }
  function freeColor(w) { const u = players.map(p => p.ci); w = (w | 0) % 6; if (w < 0) w = 0; for (let i = 0; i < 6; i++) if (!u.includes((w + i) % 6)) return (w + i) % 6; return w; }
  function drop(c) { const i = players.findIndex(p => p.c === c); conns = conns.filter(x => x !== c); if (i < 0) return; const p = players[i]; players.splice(i, 1); Game.onLeft(p.slot, p.name); push(); check(); }
  function beHost(p) {
    peer = p; mode = 'host'; me = 0; players = [{ name: profile.name, ci: profile.ci, build: profile.build, c: null, slot: 0 }];
    p.on('connection', c => {
      c.on('data', m => {
        if (!m || typeof m !== 'object' || peer !== p) return;
        if (m.t === 'hi' && !c.ok) { if (locked || Game.busy() || players.length >= MAX) { send(c, { t: 'no', why: locked || Game.busy() ? 'That room is mid-race. Try again in a minute.' : 'That room is full.' }); setTimeout(() => c.close(), 400); return; }
          c.ok = true; conns.push(c); players.push({ name: clean(m.name), ci: freeColor(m.ci), build: Parts.clean(m.build), c, slot: -1 }); push(); return; }
        if (!c.ok) return; const pl = players.find(q => q.c === c); if (!pl) return; pl.seen = performance.now();
        if (m.t === 'st' && Array.isArray(m.k) && m.k[0] === pl.slot) Game.onState(m.k);
        else if (m.t === 'ev' && m.v && m.v.i === pl.slot) { conns.forEach(o => o !== c && send(o, m)); Game.onEvent(m.v); }
        else if (m.t === 'vote') cast(pl, m.map);
        else if (m.t === 'ready' && ready) { ready.delete(c); check(); }
        else if (m.t === 'bye') drop(c);
      });
      c.on('close', () => drop(c)); c.on('error', () => drop(c));
    });
    ticker();
  }
  function ticker() {
    clearInterval(timer); timer = setInterval(() => {
      const now = performance.now(); if (Game.busy()) { players.filter(q => q.c && q.slot >= 0 && q.seen && now - q.seen > 9000).forEach(q => { try { q.c.close(); } catch (e) { } drop(q.c); }); return; }
      if (!pub || locked) return;
      if (vote) { if (--vote.left <= 0) return closeVote(); push(); return; }
      if (players.length < 2) { if (left) { left = 0; push(); } return; }
      left = left ? left - 1 : players.length >= MAX ? 3 : 8; if (left <= 0) openVote(); else push(); }, 1000);
  }
  // Quick match: three random maps, ten seconds to vote, most votes wins and ties are drawn at random.
  function openVote() { left = 0; players.forEach(p => p.vote = null); vote = { opts: [...Maps.ids].sort(() => Math.random() - .5).slice(0, 3), left: 10, win: null }; ticker(); push(); }
  function cast(p, id) { if (!vote || vote.win || !vote.opts.includes(id)) return; p.vote = id; push(); }
  function closeVote() { const my = token, c = tally().counts, top = Math.max(...c), tied = vote.opts.filter((_, i) => c[i] === top); vote.win = tied[Math.floor(Math.random() * tied.length)]; vote.left = 0; map = vote.win; locked = true; push(); setTimeout(() => my === token && launch(), 2000); }
  function start() { if (mode !== 'host' || locked) return; if (pub) { if (!vote) openVote(); return; } launch(); }
  // Everyone builds the city first, then the countdown starts for all at once.
  function launch() { const my = token; locked = true; ready = new Set([...conns.filter(c => c.ok), 'me']); conns.forEach(c => send(c, { t: 'load', map })); Game.load(map, () => { if (my === token && ready) { ready.delete('me'); check(); } }); setTimeout(() => { if (my === token && ready && !ready.has('me')) go(); }, 12000); }
  function check() { if (!ready) return; for (const c of ready) if (c !== 'me' && !conns.includes(c)) ready.delete(c); if (!ready.size) go(); }
  function go() { ready = null; locked = false; vote = null; left = 0; players.forEach((p, i) => { p.slot = i; p.vote = null; p.seen = performance.now(); }); const r = roster(); conns.forEach(c => send(c, { t: 'go', map, players: r, you: players.findIndex(p => p.c === c) })); Game.start(r, 0, map); }
  // ---- guest ----
  function join(id, ms) {
    return new Promise((ok, no) => { const my = token, c = peer.connect(id, { reliable: true, serialization: 'json' }); let done = false; const fail = why => { if (done) return; done = true; clearTimeout(t); peer && peer.off('error', onE); try { c.close(); } catch (e) { } no(Error(why)); };
      const t = setTimeout(() => fail('No answer from that room.'), ms), onE = e => { if (e.type === 'peer-unavailable') fail('No room with that code. Check it and try again.'); }; peer.on('error', onE);
      c.on('open', () => send(c, { t: 'hi', name: profile.name, ci: profile.ci, build: profile.build }));
      c.on('data', m => { if (!m || my !== token) return;
        if (m.t === 'no') return fail(String(m.why)); if (m.t === 'bye') return gone();
        if (m.t === 'lobby') { players = m.players; me = m.you; code = m.code; pub = m.pub; left = m.left; map = Maps.ok(m.map) ? m.map : 'sunset'; vote = m.vote || null; if (!done) { done = true; clearTimeout(t); peer.off('error', onE); up = c; mode = 'guest'; ok(); } Game.onLobby(); }
        else if (m.t === 'load') Game.load(m.map, () => my === token && send(up, { t: 'ready' }));
        else if (m.t === 'go') { players = m.players; me = m.you; vote = null; Game.start(m.players, m.you, m.map); }
        else if (m.t === 'all') m.k.forEach(Game.onState); else if (m.t === 'ev') Game.onEvent(m.v); else if (m.t === 'end') Game.onEnd(m.r); });
      const gone = () => { if (done && my === token && up === c) { leave(); Game.onHostLeft(); } else fail('That room just closed.'); }; c.on('close', gone); });
  }
  const guard = my => { if (my !== token) throw Error('cancelled'); };
  async function create(pr) { leave(); const my = token; profile = { name: clean(pr.name), ci: pr.ci, build: Parts.clean(pr.build) }; await lib(); guard(my);
    for (let k = 0; k < 4; k++) { code = Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join(''); try { const p = await open(PRE + code); if (my !== token) { p.destroy(); guard(my); } pub = false; map = Maps.ok(pr.map) ? pr.map : 'sunset'; beHost(p); Game.onLobby(); return; } catch (e) { if (e.type !== 'unavailable-id') throw e; } } throw Error('Could not make a room. Try again.'); }
  async function joinCode(pr, cd) { leave(); const my = token; profile = { name: clean(pr.name), ci: pr.ci, build: Parts.clean(pr.build) }; await lib(); guard(my); const p = await open(); if (my !== token) { p.destroy(); guard(my); } peer = p; try { await join(PRE + cd.toUpperCase(), 12000); } catch (e) { if (my === token) leave(); throw e; } }
  async function quick(pr) { leave(); const my = token; profile = { name: clean(pr.name), ci: pr.ci, build: Parts.clean(pr.build) }; await lib(); guard(my); const p = await open(); if (my !== token) { p.destroy(); guard(my); } peer = p;
    const free = []; for (let i = 1; i <= PUB; i++) { try { await join(PRE + 'public-' + i, 6000); return; } catch (e) { guard(my); if (/No room/.test(e.message)) { free.push(i); if (free.length > 1) break; } } }
    p.destroy(); peer = null; for (const i of free) { try { const h = await open(PRE + 'public-' + i); if (my !== token) { h.destroy(); guard(my); } pub = true; code = ''; beHost(h); Game.onLobby(); return; } catch (e) { if (e.message === 'cancelled') throw e; if (e.type !== 'unavailable-id') throw e; } }
    throw Error('Every public room is busy. Try again in a moment.'); }
  addEventListener('pagehide', () => { for (const c of conns) send(c, { t: 'bye' }); if (up) send(up, { t: 'bye' }); });
  return { setMap: id => { if (mode === 'host' && !pub && !locked && Maps.ok(id)) { map = id; push(); } }, vote: id => { if (mode === 'host') cast(players[0], id); else if (vote && !vote.win) { vote.mine = id; send(up, { t: 'vote', map: id }); Game.onLobby(); } }, create, joinCode, quick, leave, start, blocked, clean, state: k => mode === 'guest' && send(up, { t: 'st', k }), all: k => { if (mode === 'host') conns.forEach(c => send(c, { t: 'all', k })); },
    event: v => { if (mode === 'host') conns.forEach(c => send(c, { t: 'ev', v })); else if (mode === 'guest') send(up, { t: 'ev', v }); }, end: r => conns.forEach(c => send(c, { t: 'end', r })),
    get mode() { return mode; }, get me() { return me; }, get players() { return players; }, get code() { return code; }, get pub() { return pub; }, get left() { return left; }, get map() { return map; }, get locked() { return locked; }, get voting() { return mode === 'host' ? vote && { ...tally(), mine: players[0].vote } : vote; } };
})();
