// Flying together. Browsers talk straight to each other; a public meeting point only introduces them.
// One pilot at a time also answers at the party's "door" address, and tells newcomers who is there.
const Party = (() => {
  const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ', MAX = 8, PRE = 'slowjets-together-1-';
  const COLORS = [['#ff6a2b', '#22353f'], ['#0f8f8c', '#f4c430'], ['#f2b51d', '#1f4e79'], ['#d8344a', '#f1e6d2'], ['#3f6fd8', '#ffd9a0'], ['#7b4fc4', '#d7f06a'], ['#4c9a3a', '#f3f0e6'], ['#e673a8', '#2b2f55']];
  const pilots = new Map(), num = (v, a, b, d = 0) => typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
  let alone = false, code = '', peer = null, door = null, gen = 0, state = 'off', doorT = 0, onchange = () => { }, onhello = () => { }, mine = () => null;
  const clean = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5), fresh = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), n => ALPHA[n % ALPHA.length]).join('');
  const set = s => { if (state !== s) { state = s; onchange(); } };
  // everything heard from another browser is checked before use
  function hear(id, m) {
    const p = pilots.get(id); if (!p || !m || typeof m !== 'object') return; const was = p.live, first = !p.at; p.at = performance.now();
    const name = String(m.n || 'Pilot').replace(/[^\p{L}\p{N} _.'-]/gu, '').trim().slice(0, 14) || 'Pilot';
    const s = { name, color: num(m.c, 0, COLORS.length - 1) | 0, flying: m.f === 1, away: m.a === 1, door: m.d === 1, epoch: num(m.e, 0, 1e9) | 0, seed: num(m.sd, 1, 1e6, 1) | 0, rev: num(m.rv, 0, 1e9), scene: num(m.sc, 0, 20) | 0, time: num(m.tm, 0, 5) % 5, drift: m.dr === 1, z: num(m.z, -1e9, 1e4), s: num(m.s, -1e9, 1e9), vs: num(m.vs, -400, 400), rel: num(m.r, -2700, 2700), vr: num(m.vr, -400, 400), y: num(m.y, -20, 1300), vy: num(m.vy, -400, 400), psi: num(m.h, -3.2, 3.2), pitch: num(m.p, -1.6, 1.6), roll: num(m.o, -3.2, 3.2), spin: num(m.q, -1e4, 1e4), v: num(m.v, 0, 400), thrust: num(m.t, 0, 1), yaw: num(m.w, -3, 3) };
    const changed = first || p.s.name !== s.name || p.s.color !== s.color || p.s.flying !== s.flying || p.s.away !== s.away; p.s = s; p.live = true; if (first) onhello(p); if (changed || !was) onchange();
    if (Array.isArray(m.k)) for (const k of m.k.slice(0, MAX)) if (typeof k === 'string' && peer?.id && peer.id < k) dial(k); // someone we have not met yet: exactly one of the two calls
  }
  function add(c) { // c: a connection to another pilot
    const old = pilots.get(c.peer); if (old && old.c !== c) { if (old.c.open) { c.close(); return; } old.c.close(); } if (!old && pilots.size >= MAX - 1) { c.close(); return; }
    const p = { id: c.peer, c, at: 0, born: performance.now(), s: {}, live: false }; pilots.set(c.peer, p);
    const gone = () => { if (pilots.get(p.id)?.c === c) { pilots.delete(p.id); onchange(p.s.name && p); } };
    c.on('open', () => { const m = mine(); m && c.send(m); }); c.on('data', m => hear(p.id, m)); c.on('close', gone); c.on('error', gone); c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') { c.close(); gone(); } });
  }
  const dial = id => { if (peer && id !== peer.id && !pilots.has(id) && typeof id === 'string' && id.length < 80) add(peer.connect(id, { reliable: false, serialization: 'json' })); };
  function knock(g) { // ask at the door who is here; an unanswered door means the party is ours to open
    if (g !== gen) return; const c = peer.connect(PRE + code, { reliable: true, serialization: 'json' }); let done = false; const end = () => { if (!done) { done = true; clearTimeout(t); c.close(); } };
    const t = setTimeout(() => { if (done || g !== gen) return; end(); set('blocked'); setTimeout(() => knock(g), 4000); }, 12000);
    c.on('data', m => { if (done || g !== gen) return; end(); if (m?.full) { set('full'); return; } set('on'); (Array.isArray(m?.ids) ? m.ids : []).slice(0, MAX).forEach(dial); });
    peer.off('error'); peer.on('error', e => { if (g !== gen) return; if (e.type === 'peer-unavailable') { if (!done && String(e.message).includes(PRE + code)) { end(); open(g); } } else if (e.type !== 'webrtc') trouble(g, e); });
  }
  function open(g) {
    if (g !== gen || door) return; const d = door = new Peer(PRE + code, { ...window.slowjetsPeer });
    d.on('open', () => { if (g !== gen) return d.destroy(); if (!pilots.size) alone = true; set('on'); });
    d.on('connection', c => c.on('open', () => { const full = pilots.size >= MAX - 1; c.send(full ? { full: 1 } : { ids: [peer.id, ...pilots.keys()] }); setTimeout(() => c.close(), 3000); }));
    d.on('disconnected', () => { if (door === d && g === gen) { door = null; d.destroy(); } });
    d.on('error', e => { if (door === d) door = null; d.destroy(); if (g === gen && e.type === 'unavailable-id') setTimeout(() => state === 'on' ? 0 : knock(g), 700 + Math.random() * 1500); });
  }
  function trouble(g, e) { if (g !== gen) return; if (!pilots.size) set(e.type === 'browser-incompatible' ? 'unsupported' : 'offline'); }
  let lib; const load = () => lib ||= new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = 'peerjs.min.js'; s.onload = ok; s.onerror = () => { lib = null; no(); }; document.head.append(s); });
  async function join(c) {
    leave(); const own = !clean(c); code = clean(c) || fresh(); const g = ++gen; set('joining'); try { await load(); } catch (e) { if (g === gen) set('offline'); return; } if (g !== gen) return; start(g, own);
  }
  function start(g, own) {
    const p = peer = new Peer({ ...window.slowjetsPeer }); let up = false;
    p.on('open', () => { if (g !== gen) return; if (!up) { up = true; own ? open(g) : knock(g); } }); p.on('connection', add); p.on('error', e => trouble(g, e));
    p.on('disconnected', () => { if (g !== gen) return; setTimeout(() => { if (g !== gen || p !== peer) return; if (up && !p.destroyed) p.reconnect(); else { p.destroy(); start(g, own); } }, 4000); }); // the meeting point dropped us; friends already here stay connected
  }
  function leave() { gen++; for (const p of pilots.values()) p.c.close(); pilots.clear(); peer?.destroy(); door?.destroy(); peer = door = null; code = ''; alone = false; set('off'); onchange(); }
  function send() {
    const now = performance.now(), m = mine(); if (!m || state === 'off') return; m.d = door?.open ? 1 : 0; m.k = [...pilots.values()].filter(p => p.live).map(p => p.id);
    for (const p of pilots.values()) {
      if (p.c.open && (p.c.dataChannel?.bufferedAmount || 0) < 20000) p.c.send(m); const live = p.at > 0 && now - p.at < 3500; if (live !== p.live) { p.live = live; onchange(); }
      if (!p.at && now - p.born > 20000 || p.at && now - p.at > 90000) { p.c.close(); if (pilots.get(p.id) === p) { pilots.delete(p.id); onchange(p.s.name && p); } }
    }
    // if whoever kept the door has left, the pilot with the lowest id takes over
    if (state === 'on' && !door && now > doorT && peer?.open) { doorT = now + 5000; const live = [...pilots.values()].filter(p => p.live); if (!live.some(p => p.s.door) && live.every(p => peer.id < p.id)) open(gen); }
  }
  addEventListener('pagehide', () => { if (state !== 'off') { for (const p of pilots.values()) p.c.close(); peer?.destroy(); door?.destroy(); } });
  return { COLORS, pilots, join, leave, send, clean, get code() { return code; }, get state() { return state; }, get alone() { return alone; }, get id() { return peer?.id || ''; }, on(c, h, m) { onchange = c; onhello = h; mine = m; } };
})();
