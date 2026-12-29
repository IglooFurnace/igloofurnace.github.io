{
const $ = i => document.getElementById(i), go = $('go');
if (!World) { go.textContent = 'Could not load the 3D library. Reload to try again'; }
else {
const { T, U, scene, org, H, cx, dcx, row, clamp, lerp, ss } = World;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, canvas = $('view');
let ren; try { ren = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { go.textContent = 'This browser has 3D graphics turned off'; }
if (ren) {
ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; Air.init(ren);
const cam = new T.PerspectiveCamera(62, 1, 1.5, 14000); cam.layers.enable(1); let pr = Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.5 : 2); const fullPr = pr;
const roof = matchMedia('(pointer: coarse)').matches ? 1.6e6 : 2.7e6; // more pixels than this cannot be told apart under the film grain
function size() { const p = Math.min(pr, Math.sqrt(roof * (pr / fullPr) ** 2 / (innerWidth * innerHeight))); ren.setPixelRatio(p); ren.setSize(innerWidth, innerHeight, false); Air.size(canvas.width, canvas.height); mirRT.setSize(canvas.width / 2 | 0, canvas.height / 2 | 0); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); Jets.sprayMat.uniforms.h.value = canvas.height * .8; const m = $('map'); m.width = m.clientWidth * 2; m.height = m.clientHeight * 2; }
addEventListener('resize', size);

// ---------- settings ----------
const opt = { scene: 'Summer', time: 2, sky: 0, drift: false, inv: false, snd: true, mus: true, names: true, cam: 0, nick: '', color: -1 };
try { const s = JSON.parse(localStorage.getItem('slipstream') || '{}'); for (const k in opt) if (typeof s[k] === typeof opt[k]) opt[k] = s[k]; } catch (e) { }
if (!opt.sky) { opt.sky = 1; opt.time = 2; } // everyone sees the new sky once, with the sun ten degrees up
if (!World.SCENES[opt.scene]) opt.scene = 'Summer'; opt.time = clamp(opt.time, 0, 4); opt.cam = opt.cam & 3;
const save = () => { try { localStorage.setItem('slipstream', JSON.stringify(opt)); } catch (e) { } };
opt.time = clamp(opt.time, 0, 5) % 5; let timeNow = opt.time, timeV = 0, envT = -9, envAt = 0; const round = d => d - 5 * Math.round(d / 5); // the short way round the clock

// ---------- aircraft ----------
const me = { x: 0, y: 60, z: 0, psi: 0, pitch: 0, roll: 0, spin: 0, spinTo: 0, v: 150, thrust: .3, yaw: 0 };
if (!Party.COLORS[opt.color]) opt.color = Math.random() * Party.COLORS.length | 0;
if (!opt.nick) opt.nick = ['Falcon', 'Swift', 'Osprey', 'Condor', 'Petrel', 'Merlin', 'Lark', 'Harrier'][Math.random() * 8 | 0];
let mesh = Jets.jet(...Party.COLORS[opt.color]);
const wing = [
  { name: 'Kestrel', mesh: Jets.jet('#0f8f8c', '#f4c430'), side: -36, ahead: 46, up: 3, slot: 0 },
  { name: 'Heron', mesh: Jets.jet('#f2b51d', '#1f4e79'), side: 38, ahead: 62, up: 8, slot: 0 }];
let all = [me, ...wing]; me.mesh = mesh;
for (const a of all) a.trails = [Jets.ribbon(), Jets.ribbon()];
for (const w of wing) { const e = w.tag = document.createElement('div'); e.className = 'tag'; e.textContent = w.name; $('tags').append(e); }
let seed = 7, flown = 0, playing = false, auto = true, paused = false, resetting = false, passed = -1, clock = 0, steerTouch = null, menuOpen = false;

function place(z) {
  me.z = z; me.x = cx(z); me.psi = Math.atan(-dcx(z)); me.pitch = me.roll = me.spin = me.spinTo = me.yaw = 0; me.y = Math.max(H(me.x, z) + 45, 55); me.v = 150; me.s = 0;
  wing.forEach(w => { w.a = w.ahead; w.rel = w.side; w.vr = 0; w.y = me.y + w.up; w.vy = 0; w.z = z - w.a; w.x = cx(w.z) + w.rel; w.psi = me.psi; w.pitch = w.roll = 0; w.spin = w.spinTo = 0; });
  all.forEach(a => a.trails.forEach(t => t.clear())); camS.on = false; Air.cut(); passed = Math.floor(-z / 3800 - .62);
}
const camS = { on: false, psi: 0, pitch: 0, x: 0, y: 0, z: 0 };

// ---------- input ----------
const keys = new Set(), hold = { fast: false, slow: false };
const flying = 'KeyW KeyA KeyS KeyD ArrowUp ArrowDown ArrowLeft ArrowRight ShiftLeft ShiftRight Space'.split(' ');
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.type === 'text') return; const inUI = e.target.closest?.('button,input');
  if (!playing) { if (e.code === 'Enter' && !inUI && !go.disabled) begin(); return; }
  if (e.target.type === 'range' && e.code.startsWith('Arrow') || inUI && (e.code === 'Space' || e.code === 'Enter')) return;
  if (flying.includes(e.code)) { keys.add(e.code); e.preventDefault(); if (auto && /Key|Arrow/.test(e.code)) setAuto(false); return; }
  if (e.repeat) return;
  ({ KeyF: () => setAuto(!auto), KeyC: nextCam, KeyG: regroup, KeyQ: () => roll(-1), KeyE: () => roll(1), KeyH: clean, KeyP: () => { paused = !paused; toast(paused ? 'Paused' : 'Flying'); hush(); }, KeyT: () => { timeTo((Math.round(opt.time) + 1) % 5); toast(['Dawn', 'Noon', 'Sunset', 'Dusk', 'Night'][opt.time]); }, KeyM: () => { opt.snd = opt.mus = !(opt.snd || opt.mus); sync(); }, Escape: () => menu(!menuOpen) })[e.code]?.();
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); hold.fast = hold.slow = false; steerTouch = null; $('stick').hidden = true; });
canvas.addEventListener('pointerdown', e => { if (!playing) return; canvas.focus(); menu(false); if (steerTouch) return; steerTouch = { id: e.pointerId, x: e.clientX, y: e.clientY, ix: 0, iy: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch (_) { } const s = $('stick'); s.hidden = false; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.firstChild.style.transform = ''; });
canvas.addEventListener('pointermove', e => { const s = steerTouch; if (!s || s.id !== e.pointerId) return; let x = e.clientX - s.x, y = e.clientY - s.y; const l = Math.hypot(x, y), k = l > 55 ? 55 / l : 1; x *= k; y *= k; s.ix = x / 55; s.iy = -y / 55; if (l > 8) setAuto(false); $('stick').firstChild.style.transform = `translate(${x}px,${y}px)`; });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { if (steerTouch?.id === e.pointerId) { steerTouch = null; $('stick').hidden = true; if ($('hud').classList.contains('clean') && matchMedia('(pointer:coarse)').matches) clean(); } });
for (const [b, k] of [['tFast', 'fast'], ['tSlow', 'slow']]) { const e = $(b); e.addEventListener('pointerdown', () => hold[k] = true); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(n, () => hold[k] = false); e.addEventListener('contextmenu', x => x.preventDefault()); }
function pad() { try { const g = [...navigator.getGamepads()].find(p => p && p.connected); if (!g) return null; const d = v => Math.abs(v) < .14 ? 0 : v; return { x: d(g.axes[0]), y: -d(g.axes[1]), f: g.buttons[7]?.pressed, s: g.buttons[6]?.pressed }; } catch (e) { return null; } }

// ---------- interface ----------
let toastT; function toast(s) { const t = $('toast'); t.textContent = s; t.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => t.style.opacity = 0, 2200); }
function setAuto(v) { if (auto === v) return; auto = v; $('bAuto').setAttribute('aria-pressed', v); if (playing) toast(v ? 'Autopilot on' : 'You have control'); }
const camNames = ['Chase', 'Far back', 'Nose', 'Alongside'];
function nextCam() { opt.cam = (opt.cam + 1) % 4; camS.on = false; toast(camNames[opt.cam]); save(); }
function roll(s) { if (Math.abs(me.spinTo - me.spin) > .3) return; me.spinTo += s * 6.2832; wing.forEach((w, i) => setTimeout(() => w.spinTo += s * 6.2832, 450 + i * 350)); }
function clean() { const c = $('hud').classList.toggle('clean'); if (c) menu(false); }
function menu(v) { menuOpen = v; $('menu').hidden = !v; $('bMenu').setAttribute('aria-expanded', v); }
function timeTo(t) { opt.time = t; $('time').value = t; save(); share(); }
$('scn').innerHTML = Object.keys(World.SCENES).map(n => `<button data-n="${n}">${n}</button>`).join('');
$('scn').onclick = e => { const n = e.target.dataset.n; if (n && n !== opt.scene) { opt.scene = n; fade(() => { World.setScene(n); envT = -9; }); sync(); share(); } };
function sync() { for (const b of $('scn').children) b.setAttribute('aria-pressed', b.dataset.n === opt.scene); for (const k of ['drift', 'inv', 'snd', 'mus', 'names']) $(k).checked = opt[k]; $('time').value = opt.time; save(); hush(); }
for (const k of ['drift', 'inv', 'snd', 'mus', 'names']) $(k).onchange = e => { opt[k] = e.target.checked; sync(); if (k === 'drift') share(); };
$('time').oninput = e => { opt.time = +e.target.value % 5; save(); share(); };
$('bAuto').onclick = () => { setAuto(!auto); canvas.focus(); }; $('bCam').onclick = () => { nextCam(); canvas.focus(); }; $('bMenu').onclick = () => menu(!menuOpen);
$('bClean').onclick = () => { clean(); canvas.focus(); };
$('bNew').onclick = () => { menu(false); canvas.focus(); fade(() => { epoch++; newValley(1 + Math.random() * 1e6 | 0, 0); toast('A new valley'); tell(); }); };
function fade(fn) { if (resetting) return; resetting = true; $('fade').style.opacity = 1; setTimeout(() => { fn(); resetting = false; $('fade').style.opacity = 0; }, 380); }
function newValley(s, z) { seed = s; World.reset(s); place(z); World.update(me.x, me.z, 99, clock, 0); }
function begin() { if (playing) return; playing = true; $('partyHome').append($('party')); if (friends().length) meet(false); $('start').hidden = true; $('hud').hidden = false; size(); setAuto(false); canvas.focus(); flown = 0; audio(); }
go.onclick = begin;

// ---------- sound ----------
let ac, eng, wnd, low, master, padG, nextChord = 0, ci = 0;
function audio() {
  if (ac) return; try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = .8; master.connect(ac.destination);
    const n = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = (type, f, q) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = n; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(master); s.start(); return { b, g: g.gain }; };
    eng = src('lowpass', 220, .8); wnd = src('bandpass', 900, .5); low = src('lowpass', 70, 3); padG = ac.createGain(); padG.gain.value = 0; padG.connect(master); hush();
  } catch (e) { ac = null; }
}
function hush() { if (!ac) return; ac.resume?.(); master.gain.setTargetAtTime(paused || document.hidden ? 0 : .8, ac.currentTime, .15); padG.gain.setTargetAtTime(opt.mus ? 1 : 0, ac.currentTime, .6); }
document.addEventListener('visibilitychange', hush);
const chords = [[50, 57, 61, 66], [47, 54, 57, 62], [43, 50, 59, 66], [45, 52, 57, 64], [40, 55, 59, 62], [43, 50, 57, 62]];
function sound() {
  if (!ac) return; const t = ac.currentTime, on = opt.snd ? 1 : 0, s = (me.v - 90) / 220, turn = Math.abs(me.yaw);
  eng.g.setTargetAtTime(on * (.1 + me.thrust * .16), t, .15); eng.b.frequency.setTargetAtTime(170 + me.thrust * 520, t, .2); low.g.setTargetAtTime(on * (.3 + me.thrust * .5), t, .15);
  wnd.g.setTargetAtTime(on * (.012 + s * .04 + turn * .05), t, .2); wnd.b.frequency.setTargetAtTime(600 + s * 1100, t, .2);
  if (opt.mus && t > nextChord) { nextChord = t + 7.5; const c = chords[ci++ % chords.length]; c.forEach((m, i) => { for (const de of [-4, 4]) { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), at = t + .05 + i * .35; o.type = 'triangle'; o.frequency.value = 440 * 2 ** ((m - 69) / 12); o.detune.value = de; f.type = 'lowpass'; f.frequency.value = 900; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.026, at + 2.4); g.gain.linearRampToValueAtTime(0, at + 9); o.connect(f).connect(g).connect(padG); o.start(at); o.stop(at + 9.1); } }); }
}

// ---------- flight ----------
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function floorAhead(x, z, dist, vx) { let m = -9; for (let i = 0; i <= 5; i++) { const d = dist * i / 5; m = Math.max(m, H(x + vx * d, z - d)); } return m; }
function fly(dt) {
  let ix = 0, iy = 0, fast = false, slow = false; const k = c => keys.has(c) ? 1 : 0;
  if (playing) {
    ix = Math.max(k('KeyD'), k('ArrowRight')) - Math.max(k('KeyA'), k('ArrowLeft')); iy = Math.max(k('KeyW'), k('ArrowUp')) - Math.max(k('KeyS'), k('ArrowDown'));
    fast = k('ShiftLeft') || k('ShiftRight') || hold.fast; slow = k('Space') || hold.slow; if (steerTouch) { ix += steerTouch.ix; iy += steerTouch.iy; }
    const g = pad(); if (g) { if (auto && (g.x || g.y)) setAuto(false); ix += g.x; iy += g.y; fast ||= g.f; slow ||= g.s; } if (opt.inv) iy = -iy; ix = clamp(ix, -1, 1); iy = clamp(iy, -1, 1);
  }
  const vdir = Math.atan(-dcx(me.z)), R = row(me.z), rel = me.x - R.c;
  if (auto) {
    const la = me.v * 1.25, tz = me.z - la, g = World.gate(tz), RT = row(tz), tx = RT.c + RT.w * .4 * Math.sin(tz / 640) * (1 - g) + lane * (1 - g * .6);
    ix = clamp(wrap(Math.atan2(tx - me.x, la) - me.psi) * 3.4, -1, 1);
    let ty = floorAhead(me.x, me.z, me.v * 2.2, Math.tan(vdir)) + 34 + 26 * (1 + Math.sin(me.z / 1150)); ty = lerp(ty, clamp(ty, 40, 90), Math.max(g, World.gate(me.z)));
    iy = clamp((Math.atan2(ty - me.y, me.v * 1.1) - me.pitch) * 3 + me.pitch / .62, -1, 1);
  }
  const vt = fast ? 310 : slow ? 88 : 155; me.v += (vt - me.v) * (1 - Math.exp(-dt * (fast ? .9 : 1.1))); me.thrust += ((fast ? 1 : slow ? 0 : .32) - me.thrust) * (1 - Math.exp(-dt * 4));
  // keep pointing along the valley, more firmly the further out you stray
  const lim = lerp(.95, .2, ss(500, 1300, Math.abs(rel))), off = wrap(me.psi - vdir), out = rel * off > 0 ? lim : 1; let help = 0; if (Math.abs(off) > out) help = -Math.sign(off) * Math.min(1.4, (Math.abs(off) - out) * 3);
  if (Math.abs(rel) > 1000) help -= Math.sign(rel) * ss(1000, 1500, Math.abs(rel)) * .5;
  me.roll += (clamp(ix + help * .7, -1, 1) * 1.18 - me.roll) * (1 - Math.exp(-dt * 3.4)); me.yaw = Math.sin(me.roll) * lerp(.78, .58, ss(150, 310, me.v)); me.psi += (me.yaw + help * .6) * dt; me.psi = clamp(me.psi, -1.3, 1.3); // always some progress down the valley
 
  let tp = iy * .62; if (me.y > 800) tp = Math.min(tp, -ss(800, 1050, me.y) * .3 + (1 - ss(800, 950, me.y)) * .4);
  const cp = Math.cos(me.pitch), dx = Math.sin(me.psi), dz = -Math.cos(me.psi), g0 = H(me.x, me.z), g1 = H(me.x + dx * me.v * .45, me.z + dz * me.v * .45);
  // ground cushion: skim the surface instead of hitting it, unless the slope is a real wall
  const need = (Math.max(g1, 0) + 9 - me.y) / (me.v * .45); if (need > -.05) tp = Math.max(tp, Math.min(.75, need * 1.25 + .04));
  me.pitch += (tp - me.pitch) * (1 - Math.exp(-dt * (need > 0 ? 6 : 2.6)));
  const step = me.v * dt, z0 = me.z; me.x += dx * cp * step; me.z += dz * cp * step; me.y += Math.sin(me.pitch) * step; me.spin += (me.spinTo - me.spin) * (1 - Math.exp(-dt * 3.6)); if (playing) flown += step; if (dt) me.vs = (z0 - me.z) / dt;
  me.agl = me.y - Math.max(g0, 0); if (me.agl < 5) { me.y += (5 - me.agl) * Math.min(1, dt * 14); }
  if (playing && !resetting && (me.agl < -5 || Math.abs(rel) > 2600 || World.hitMark(me.x, me.y, me.z))) { toast('Back to the river'); fade(() => place(me.z - 60 - (World.gate(me.z) > .5 ? 260 : 0))); }
  const p = Math.floor(-me.z / 3800 - .62); if (p > passed) { passed = p; if (playing) { const m = World.markNear(me.z); if (m && Math.abs(rel) < 260) toast(m.kind === 'balloons' ? 'Balloon morning' : m.kind === 'arch' ? me.y < 175 ? 'Through the arch' : 'Over the arch' : me.y < 175 ? 'Under the bridge' : 'Over the bridge'); } }
}
// Wingmates hold a loose slot measured along the valley, and change places now and then
const slots = [[[-36, 46, 3], [38, 62, 8]], [[-46, 20, 10], [44, 24, 4]], [[-20, 95, -3], [24, 120, 6]], [[42, 60, 14], [-40, 48, 1]], [[-75, 70, 22], [70, 40, 16]]]; let slotI = 0, slotT = 16;
function follow(dt) {
  if (squad.length) { together(dt); return; }
  if ((slotT -= dt) < 0) { slotT = 13 + Math.random() * 12; slotI = (slotI + 1 + (Math.random() * (slots.length - 1) | 0)) % slots.length; }
  const base = me.x - cx(me.z);
  wing.forEach((w, i) => {
    const [sd, ah, up] = slots[slotI][i], o = wing[1 - i]; w.a += clamp((ah + Math.sin(clock * .31 + i * 2) * 8 - w.a) * .5, -26, 26) * dt; w.a = clamp(w.a, -40, 170);
    const oz = w.z, ox = w.x, z = me.z - w.a, g = Math.max(World.gate(z), World.gate(z - 260)), R = row(z);
    let tr = base + sd + Math.sin(clock * .43 + i * 3) * 7; if (me.y < 260) tr = clamp(tr, -(R.w + 70), R.w + 70); tr = lerp(tr, clamp(tr, -70, 70), g);
    let push = 0; const dx = w.x - me.x, dy = w.y - me.y, dz = w.z - me.z, d = Math.hypot(dx, dy, dz); if (d < 27) { tr += (dx >= 0 ? 1 : -1) * (27 - d) * 2; push = (27 - d) * (dy >= -2 ? 1 : -1); }
    w.vr += ((tr - w.rel) * 1.5 - w.vr * 2.3) * dt; w.rel += w.vr * dt; w.z = z; w.x = R.c + w.rel;
    const slope = (w.x - ox) / Math.max(.01, oz - w.z), low = Math.max(0, floorAhead(w.x, w.z, me.v * 1.5, clamp(slope, -1.2, 1.2))) + 17; let ty = me.y + up + push + Math.sin(clock * .6 + i * 2.2) * 2.5; ty = Math.max(ty, low); ty = lerp(ty, clamp(ty, 32, 88), g);
    if (i) ty = Math.max(ty, lerp(ty, o.y + 18, 1 - ss(30, 85, Math.hypot(w.x - o.x, w.z - o.z)))); // Heron passes above Kestrel
    w.vy += ((ty - w.y) * 3 - w.vy * 3) * dt; w.y += w.vy * dt; const gr = Math.max(H(w.x, w.z), 0) + 8; if (w.y < gr) { w.y += (gr - w.y) * Math.min(1, dt * 9); w.vy = Math.max(w.vy, 0); }
    if (i) w.y = Math.max(w.y, o.y - 30 + 42 * (1 - ss(17, 48, Math.hypot(w.x - o.x, w.z - o.z)))); // never let their wings overlap
    if (dt > 0) { const psi = Math.atan2(w.x - ox, Math.max(.001, oz - w.z)), dp = wrap(psi - w.psi); w.psi += dp * (1 - Math.exp(-dt * 9)); w.yaw = lerp(w.yaw || 0, dp * 9, 1 - Math.exp(-dt * 3)); w.roll += (clamp(w.yaw * 2.4, -1.25, 1.25) - w.roll) * (1 - Math.exp(-dt * 4)); w.pitch += (clamp(Math.atan2(w.vy, me.v), -.6, .6) - w.pitch) * (1 - Math.exp(-dt * 6)); }
    w.spin += (w.spinTo - w.spin) * (1 - Math.exp(-dt * 3.6)); w.agl = w.y - Math.max(H(w.x, w.z), 0);
  });
}
// ---------- flying with friends ----------
// Everybody flies at their own real speed. Each pilot keeps one number, `s`: how far along the group they are. It grows with
// their own speed, so faster pilots pull ahead and slower ones drop back, but past ROOM metres from the middle of the group a
// spring holds it, so nobody gets out of sight. While the group stays within that room, what you see is exactly where they are.
const ROOM = 90, SPRING = 1.2; let lane = 0, squad = [], epoch = 0, joinedAt = 0, sentAt = 0, shownParty = '';
// Season, time of day and passing time are the same for the whole party: the latest change counts, and while time passes
// everybody follows the clock of one pilot who is in the air.
let rev = 0, slept = false; const SCN = Object.keys(World.SCENES);
function share() { if (Party.state === 'off') return; rev = Math.floor(Math.max(rev, ...[...Party.pilots.values()].map(p => p.s.rev || 0))) + 1; tell(); }
function sameSky() {
  let L = [...Party.pilots.values()].filter(p => p.live && !p.s.away && p.s.rev > 0); const woke = slept; slept = false; if (!L.length) return; // after a pause our clock is behind, so then take the others' time
  if (L.some(p => p.s.flying) || playing) L = L.filter(p => p.s.flying || p.s.rev > rev); const top = Math.max(rev, ...L.map(p => p.s.rev)), f = L.filter(p => p.s.rev === top).sort((a, b) => a.id < b.id ? -1 : 1)[0];
  if (!f || rev === top && playing && Party.id < f.id && !woke) return; const q = f.s, n = SCN[q.scene];
  if (n && n !== opt.scene) { if (resetting) return; opt.scene = n; const go = () => { World.setScene(n); envT = -9; }; playing ? fade(go) : go(); if (playing && rev) toast(q.name + ' chose ' + n.toLowerCase()); sync(); }
  rev = top; if (opt.drift !== q.drift) { opt.drift = q.drift; sync(); } const d = round(q.time + (q.drift && q.flying ? Math.min(.6, (performance.now() - f.at) / 1000) / 75 : 0) - opt.time); if (Math.abs(d) > 1e-4) { opt.time = (opt.time + d + 5) % 5; if (!menuOpen) $('time').value = opt.time; }
}
const tint = c => Party.COLORS[c][0], friends = () => [...Party.pilots.values()].filter(p => p.live && p.s.flying && !p.s.away), hangar = [];
const report = () => ({ n: opt.nick, c: opt.color, f: playing ? 1 : 0, a: paused || slept || document.hidden || recording ? 1 : 0, e: epoch, sd: seed, rv: rev, sc: SCN.indexOf(opt.scene), tm: opt.time, dr: opt.drift ? 1 : 0, z: me.z, s: me.s || 0, vs: me.gs || 0, r: me.x - cx(me.z), vr: me.gr || 0, y: me.y, vy: Math.sin(me.pitch) * me.v, h: wrap(me.psi - Math.atan(-dcx(me.z))), p: me.pitch, o: me.roll, q: me.spin, v: me.v, t: me.thrust, w: me.yaw });
function tell() { Party.send(); }
let postAt = 0; function post(t) { if (paused || postAt && t - postAt > 1500) slept = true; postAt = t; if (t - sentAt > 62) { sentAt = t; tell(); } } setInterval(() => { if (document.hidden || recording) tell(); }, 1000);
function body(p) { // a jet for a friend, reused once its pilot has left
  let i = hangar.findIndex(b => b.color === p.s.color), b = i < 0 ? { color: p.s.color, mesh: Jets.jet(...Party.COLORS[p.s.color]), trails: [Jets.ribbon(), Jets.ribbon()], tag: document.createElement('div') } : hangar.splice(i, 1)[0];
  b.tag.className = 'tag'; $('tags').append(b.tag); b.mesh.visible = true; b.id = p.id; b.p = p; b.fresh = true; b.lit = undefined; b.trails.forEach(t => t.clear()); return b;
}
function stow(b) { b.mesh.visible = false; b.trails.forEach(t => { t.clear(); t.hide(); }); b.tag.remove(); hangar.push(b); }
function muster() { // who is in the air with us right now?
  const now = playing ? friends() : [], key = now.map(p => p.id + p.s.color).join(); if (key !== muster.key) {
    muster.key = key; const had = squad.length; squad = squad.filter(b => { const p = now.find(p => p.id === b.id); if (p && p.s.color === b.color) return true; stow(b); return false; });
    for (const p of now) if (!squad.some(b => b.id === p.id)) squad.push(body(p));
    const solo = !squad.length; wing.forEach(w => { w.mesh.visible = solo; w.tag.hidden = !solo; if (!solo) w.trails.forEach(t => { t.clear(); t.hide(); }); });
    if (solo && had) wing.forEach(w => { w.a = w.ahead - 160; w.rel = me.x - cx(me.z) + w.side; w.vr = w.vy = 0; w.y = me.y + w.up + 20; w.z = me.z - w.a; w.x = cx(w.z) + w.rel; w.psi = me.psi; w.trails.forEach(t => t.clear()); });
    { const n = [Party.id, ...squad.map(b => b.id)].sort().indexOf(Party.id); lane = solo ? 0 : (n - squad.length / 2) * 34; } // on autopilot, friends fly side by side
    all = [me, ...(solo ? wing : squad)]; $('squad').hidden = solo; $('bRec').hidden = !canRec || !solo; Air.cut();
  }
  for (const b of squad) { b.p = Party.pilots.get(b.id) || b.p; if (b.tag.textContent !== b.p.s.name) b.tag.textContent = b.p.s.name; }
}
function together(dt) {
  if (!(dt > 0)) return; const T1 = performance.now(), n = squad.length + 1, age = b => Math.min(.6, (T1 - b.p.at) / 1000);
  let ms = me.s, mv = me.vs || 0; for (const b of squad) { ms += b.p.s.s + b.p.s.vs * age(b); mv += b.p.s.v * Math.cos(b.p.s.psi); } ms /= n; mv /= n;
  const d = me.s - ms, pull = Math.abs(d) > 1500 ? d / dt : Math.sign(d) * Math.max(0, Math.abs(d) - ROOM) * SPRING; me.gs = me.vs - mv - (Math.abs(d) > 1500 ? 0 : pull); me.s += (me.vs - mv - pull) * dt;
  const rel = me.x - cx(me.z); me.gr = lerp(me.gr || 0, clamp((rel - (me.r0 ?? rel)) / dt, -400, 400), .3); me.r0 = rel;
  squad.forEach((b, i) => {
    const q = b.p.s, a = age(b), k = b.fresh ? 1 : 1 - Math.exp(-dt * 6), to = (o, v, target) => { const w = o + v * dt; return w + (target - w) * k; };
    if (b.fresh) { b.s = q.s; b.rel = q.rel; b.h = q.y; b.spin = q.spin; b.dir = q.psi; b.pitch = q.pitch; b.roll = q.roll; b.lift = b.side = 0; }
    b.s = to(b.s, q.vs, q.s + q.vs * a); b.rel = to(b.rel, q.vr, q.rel + q.vr * a); b.h = to(b.h, q.vy, q.y + q.vy * a); const ks = b.fresh ? 1 : 1 - Math.exp(-dt * 10); b.dir += (q.psi - b.dir) * ks; b.pitch += (q.pitch - b.pitch) * ks; b.roll += (q.roll - b.roll) * ks; b.spin = Math.abs(q.spin - b.spin) > 7 ? q.spin : b.spin + (q.spin - b.spin) * ks; b.v = q.v; b.thrust = q.thrust; b.yaw = q.yaw;
    b.gap = b.s - me.s; b.z = me.z - b.gap; const g = Math.max(World.gate(b.z), World.gate(b.z - 160)), near = Math.abs(me.z - b.gap - q.z) < 60 ? 0 : g; // seen through an arch somewhere else along the valley: steer through it
    b.x = cx(b.z) + lerp(b.rel, clamp(b.rel, -70, 70), near); let y = lerp(b.h, clamp(b.h, 32, 88), near), f = Math.max(H(b.x, b.z), 0) + 5; if (near || Math.abs(me.z - b.gap - q.z) > 60) f = Math.max(f, floorAhead(b.x, b.z, 120, 0) + 8);
    b.lift += (Math.max(0, f - y) - b.lift) * (b.fresh ? 1 : 1 - Math.exp(-dt * (f - y > b.lift ? 7 : 1.5))); y += b.lift;
    // jets never collide: when two would overlap, you see the other one slide aside
    const ox = b.x - me.x, oy = y - me.y, oz = b.z - me.z, l = Math.hypot(oy * 1.6, oz * .5), room = l < 25 ? Math.sqrt(625 - l * l) : 0, side = Math.abs(ox) < room ? (room - Math.abs(ox)) * (Math.abs(ox) > .5 ? Math.sign(ox) : Party.id < b.id ? 1 : -1) : 0; b.side += (side - b.side) * (1 - Math.exp(-dt * 6)); b.x += b.side; b.y = Math.max(y, Math.max(H(b.x, b.z), 0) + 4);
    b.psi = Math.atan(-dcx(b.z)) + b.dir; b.agl = b.y - Math.max(H(b.x, b.z), 0); b.fresh = false;
  });
}
const front = () => friends().filter(p => p.s.seed === seed).sort((a, b) => a.s.z - b.s.z)[0];
// fly to where the others are; `quiet` when we only just arrived
function meet(jump) { const f = front(); if (!f) return; const i = [...friends().map(p => p.id), Party.id].sort().indexOf(Party.id), z = f.s.z + 40; const go = () => { place(z > 0 ? 0 : z); World.update(me.x, me.z, 99, clock, 0); me.x += (i % 2 ? 1 : -1) * (24 + 14 * (i >> 1)); me.y = Math.max(me.y, H(me.x, me.z) + 30); me.s = f.s.s + f.s.z - me.z; squad.forEach(b => b.fresh = true); }; jump ? fade(go) : go(); }
function regroup() { const f = front(); if (!f) { toast('Nobody else is flying here yet'); return; } if (me.z - f.s.z < 700) { toast(me.z < f.s.z - 700 ? 'You are the furthest ahead. The others can join you' : 'You are already together'); return; } meet(true); toast('Joined ' + f.s.name); }
const far = m => Math.abs(m) < 15 ? 'beside you' : `${Math.round(Math.abs(m) / 10) * 10} m ${m > 0 ? 'ahead' : 'behind'}`;
function roster() {
  const box = $('squadList'); while (box.children.length < squad.length) { const d = document.createElement('div'); d.append(document.createElement('i'), document.createElement('b'), document.createElement('span')); box.append(d); } while (box.children.length > squad.length) box.lastChild.remove();
  squad.forEach((f, i) => { const [c, n, t] = box.children[i].children; c.style.background = tint(f.color); n.textContent = f.p.s.name; t.textContent = `${far(f.gap)}, ${Math.round(f.v * 3.6)} km/h`; });
  const f = front(); $('bMeet').hidden = !(f && me.z - f.s.z > 1500);
}
function partyUI(left) {
  const st = Party.state, on = st !== 'off', names = [...Party.pilots.values()].filter(p => p.s.name); $('pOff').hidden = on; $('pOn').hidden = !on; $('pCode').textContent = Party.code;
  $('pInfo').textContent = st === 'joining' ? 'Connecting…' : st === 'offline' ? 'Could not reach the meeting point. Check your internet connection, then leave and try again.' : st === 'unsupported' ? 'This browser cannot connect to other players. Try Chrome, Edge, Firefox or Safari.' : st === 'full' ? 'This party already has 8 pilots.' : st === 'blocked' ? 'The party is not answering. This network may block player connections. Still trying…' : names.length ? 'With you: ' + names.map(p => p.s.name + (!p.live || p.s.away ? ' (away)' : p.s.flying ? '' : ' (getting ready)')).join(', ') : 'Nobody else is here yet. Send your friends the link or the code.';
  if (on && Party.code) { const h = '#party=' + Party.code; if (location.hash !== h) try { history.replaceState(null, '', h); } catch (e) { } } else if (location.hash.startsWith('#party')) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
  if (left && playing) toast(left.s.name + ' has left'); if (st === 'on' && !joinedAt) { joinedAt = performance.now(); } if (st === 'on' && !epoch && (Party.alone || performance.now() - joinedAt > 25000 && !names.length)) { epoch = 1; rev ||= 1; } if (!on) { joinedAt = 0; epoch = 0; rev = 0; }
  // the newest valley in the party is everybody's valley
  const top = names.filter(p => p.live && p.s.epoch).sort((a, b) => b.s.epoch - a.s.epoch || b.s.seed - a.s.seed)[0]; if (top) adopt(top);
}
function adopt(p) { const e = p.s.epoch; if (resetting || !ready || e < epoch || e === epoch && p.s.seed <= seed) return; const fly = () => { epoch = e; const same = p.s.seed === seed; if (!same) newValley(p.s.seed, 0); if (playing && friends().length) meet(false); }; playing ? fade(fly) : fly(); }
Party.on(partyUI, p => { if (playing) toast(p.s.name + ' has joined'); }, report); setInterval(() => { if (Party.state === 'on') partyUI(); }, 700);
function paint() { const old = mesh; mesh = me.mesh = Jets.jet(...Party.COLORS[opt.color]); old.visible = false; scene.remove(old); for (const b of $('pColors').children) b.setAttribute('aria-pressed', +b.dataset.c === opt.color); }
$('pColors').innerHTML = Party.COLORS.map((c, i) => `<button data-c="${i}" aria-label="Jet colour ${i + 1}" aria-pressed="${i === opt.color}" style="background:${c[0]}"></button>`).join('');
$('pColors').onclick = e => { const c = e.target.dataset.c; if (c !== undefined && +c !== opt.color) { opt.color = +c; paint(); save(); } };
$('pName').value = opt.nick; $('pName').oninput = e => { opt.nick = e.target.value.trim().slice(0, 14) || 'Pilot'; save(); };
$('pStart').onclick = () => Party.join(''); const enter = () => { const c = Party.clean($('pIn').value); if (c.length === 5) Party.join(c); else { $('pIn').focus(); $('pHint').textContent = 'A party code has 5 letters.'; } }; $('pJoin').onclick = enter; $('pIn').onkeydown = e => { if (e.key === 'Enter') enter(); }; $('pIn').oninput = () => $('pHint').textContent = '';
$('pLeave').onclick = () => Party.leave(); $('bMeet').onclick = () => { regroup(); canvas.focus(); };
$('pCopy').onclick = async () => { const u = location.href.split('#')[0] + '#party=' + Party.code; try { await navigator.clipboard.writeText(u); $('pCopy').textContent = 'Link copied'; setTimeout(() => $('pCopy').textContent = 'Copy link', 2000); } catch (e) { prompt('Copy this link', u); } };
{ const m = /party=([A-Za-z]{5})/.exec(location.hash); if (m) Party.join(m[1]); } addEventListener('hashchange', () => { const m = /party=([A-Za-z]{5})/.exec(location.hash); if (m && m[1].toUpperCase() !== Party.code) Party.join(m[1]); });
const v3 = new T.Vector3(), look = new T.Vector3(), tip = new T.Vector3(), upv = new T.Vector3();
function camera(dt) {
  const mode = playing ? opt.cam : 3, S = camS; if (!S.on) { S.on = true; S.psi = me.psi; S.pitch = me.pitch; S.roll = 0; S.d = 0; }
  S.psi += wrap(me.psi - S.psi) * (1 - Math.exp(-dt * 3.6)); S.pitch += (me.pitch - S.pitch) * (1 - Math.exp(-dt * 3.2)); S.roll += (me.roll * (mode === 2 ? .85 : .3) - S.roll) * (1 - Math.exp(-dt * 4)); const s = ss(120, 310, me.v); S.d += (s - S.d) * (1 - Math.exp(-dt * 2));
  const X = me.x - org.x, Z = me.z - org.z, fx = Math.sin(S.psi), fz = -Math.cos(S.psi); mesh.visible = mode !== 2;
  if (mode === 2) { cam.position.set(X + Math.sin(me.psi) * 12, me.y + .6 + Math.sin(me.pitch) * 12, Z - Math.cos(me.psi) * 12); look.set(cam.position.x + Math.sin(me.psi) * Math.cos(me.pitch), cam.position.y + Math.sin(me.pitch), cam.position.z - Math.cos(me.psi) * Math.cos(me.pitch)); }
  else if (mode === 3) { const a = S.psi + (playing ? .95 : .5 + .22 * Math.sin(clock * .13)), D = playing ? 38 : 46; cam.position.set(X - Math.sin(a) * D, me.y + 8, Z + Math.cos(a) * D); look.set(X + fx * 26, me.y + (playing ? 1 : -6), Z + fz * 26); }
  else { const D = (mode ? 58 : 31) + S.d * 8, hgt = mode ? 15 : 8; cam.position.set(X - fx * Math.cos(S.pitch) * D, me.y - Math.sin(S.pitch) * D * .8 + hgt, Z - fz * Math.cos(S.pitch) * D); look.set(X + fx * 60, me.y + Math.sin(S.pitch) * 55 + 3, Z + fz * 60); }
  cam.position.y = Math.max(cam.position.y, Math.max(H(cam.position.x + org.x, cam.position.z + org.z), 0) + 3.5);
  if (!calm && mode !== 2 && me.thrust > .6) { const q = (me.thrust - .6) * .22; cam.position.x += Math.sin(clock * 47) * q; cam.position.y += Math.sin(clock * 61) * q; }
  cam.up.set(0, 1, 0); cam.lookAt(look); cam.rotateZ(-S.roll); const f = (cam.aspect < 1 ? 74 : 60) + (calm ? 0 : S.d * 16); if (Math.abs(f - cam.fov) > .05) { cam.fov = f; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
}

// ---------- light on the jets ----------
const envScene = new T.Scene(), envSky = new T.Mesh(World.sky.geometry, World.sky.material), pm = new T.PMREMGenerator(ren); envSky.frustumCulled = false; envScene.add(envSky); let envRT;
function light() {
  World.setTime(timeNow); Air.sky(); Jets.sun(U.uSun.value, U.uSunC.value, me.x - org.x, me.y, me.z - org.z, Math.sin(me.psi), -Math.cos(me.psi));
  for (const a of all) { const s = World.sunAt(a.x, a.y, a.z); a.lit = a.lit === undefined || !camS.on ? s : a.lit + (s - a.lit) * .12; a.mesh.lit.value = a.lit; }
  Jets.vapour.value.copy(U.uHor.value).multiplyScalar(.7).add(v3c.copy(U.uSunC.value).multiplyScalar(.22));
  const gap = Math.abs(round(timeNow - envT)); if (envT < 0 || gap > .12 || gap > .003 && performance.now() - envAt > 300) { envT = timeNow; envAt = performance.now(); const o = envRT; U.uEnv.value = 1; envRT = pm.fromScene(envScene, 0, .1, 100); U.uEnv.value = 0; scene.environment = envRT.texture; o?.dispose(); }
}
const v3c = new T.Color();

// ---------- mirrored view for the river ----------
const mir = new T.PerspectiveCamera(), mirRT = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }), mClip = new T.Plane(), m4 = new T.Vector4(), mq = new T.Vector4(), half = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); World.Sea.u.uMirror.value = mirRT.texture;
function mirror() {
  cam.getWorldDirection(look); mir.position.set(cam.position.x, -cam.position.y, cam.position.z); mir.up.set(0, 1, 0).applyQuaternion(cam.quaternion); mir.up.y *= -1; mir.lookAt(mir.position.x + look.x, mir.position.y - look.y, mir.position.z + look.z);
  mir.projectionMatrix.copy(cam.projectionMatrix); mir.updateMatrixWorld(); World.Sea.u.uMirrorM.value.copy(half).multiply(mir.projectionMatrix).multiply(mir.matrixWorldInverse);
  // tilt the near plane onto the water, so nothing below the surface gets into the reflection
  mClip.normal.set(0, 1, 0); mClip.constant = .15; mClip.applyMatrix4(mir.matrixWorldInverse); m4.set(mClip.normal.x, mClip.normal.y, mClip.normal.z, mClip.constant); const e = mir.projectionMatrix.elements; mq.set((Math.sign(m4.x) + e[8]) / e[0], (Math.sign(m4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); m4.multiplyScalar(2 / m4.dot(mq)); e[2] = m4.x; e[6] = m4.y; e[10] = m4.z + 1 - .003; e[14] = m4.w; mir.projectionMatrixInverse.copy(mir.projectionMatrix).invert();
  const d = U.uDetail.value, vis = mesh.visible; U.uDetail.value = .15; U.uHaze.value = 1; mesh.visible = true; ren.setRenderTarget(mirRT); ren.render(scene, mir); ren.setRenderTarget(null); U.uDetail.value = d; U.uHaze.value = 0; mesh.visible = vis;
}

// ---------- frame times and recording ----------
const dot = new T.WebGLRenderTarget(1, 1); let meter = null, timesT = 0, recording = false, clip = null;
function times(v) { if (v) { meter ||= Extras.meter(ren); meter.ms.clear(); } Air.measure = v ? meter.run : null; $('times').hidden = !v; $('bTimes').setAttribute('aria-pressed', v); }
function showTimes(raw) {
  if (!Air.measure) return; meter.poll(); times.raw = times.raw ? times.raw + (raw * 1000 - times.raw) * .05 : raw * 1000; const now = performance.now(); if (now < timesT) return; timesT = now + 400;
  const rows = [...meter.ms].sort((a, b) => b[1] - a[1]), sum = rows.reduce((a, r) => a + r[1], 0), line = (a, b) => { const d = document.createElement('div'); d.append(a); const s = document.createElement('span'); s.textContent = b; d.append(s); return d; }, p = document.createElement('p');
  p.textContent = `${Math.round(1000 / times.raw)} frames a second at ${canvas.width} × ${canvas.height}, quality step ${rung + 1} of ${LADDER.length}` + (meter.exact ? '' : '. This browser cannot time the graphics card directly, so measuring slows the game'); $('times').replaceChildren(...rows.map(([n, v]) => line(n, v.toFixed(2) + ' ms')), line('All effects', sum.toFixed(2) + ' ms'), p);
}
$('bTimes').onclick = () => { times(!Air.measure); canvas.focus(); };
$('bRec').hidden = true; Extras.ready().then(ok => { canRec = ok; $('bRec').hidden = !ok || squad.length > 0; }); let canRec = false; // only offered where a clip can also be saved
$('bRec').onclick = async () => {
  if (recording || resetting) return; menu(false); times(false); const was = auto; recording = true; setAuto(true); keys.clear(); $('bar').style.visibility = 'hidden';
  // 30 pictures a second, each the average of 10 taken while a film camera's shutter would be open (half the time)
  try { clip = await Extras.record(canvas, 8, 30, 10, (i, n) => { advance(1 / 60 / n); draw(1 / 60 / n, { i, n }); if (i === n - 1) { advance(1 / 60); } }, f => { $('toast').textContent = `Recording ${Math.round(f * 100)}%`; $('toast').style.opacity = 1; }); $('clip').hidden = false; toast('Done'); } catch (e) { toast('This browser could not record a clip'); }
  recording = false; last = performance.now(); $('bar').style.visibility = ''; setAuto(was);
};
$('bSave').onclick = async () => { try { await Extras.save(clip, 'slowjets.webm'); $('clip').hidden = true; clip = null; } catch (e) { toast('The clip was not saved'); } };
$('bDrop').onclick = () => { clip = null; $('clip').hidden = true; canvas.focus(); };

// ---------- instruments ----------
const mc = $('map').getContext('2d'); let hudT = 0;
function hud(dt) {
  for (const w of all) { if (w === me) continue; v3.copy(w.mesh.position); v3.y += 5; v3.project(cam); const vis = opt.names && v3.z < 1 && Math.abs(v3.x) < .96 && Math.abs(v3.y) < .95; w.tag.style.display = vis ? '' : 'none'; if (vis) w.tag.style.transform = `translate(${(v3.x + 1) / 2 * innerWidth}px,${(1 - v3.y) / 2 * innerHeight}px) translate(-50%,-100%)`; }
  if ((hudT -= dt) > 0) return; hudT = .08;
  $('gSpd').textContent = Math.round(me.v * 3.6); $('gAlt').textContent = Math.max(0, Math.round(me.agl)); $('gDst').textContent = (flown / 1000).toFixed(1);
  const m = $('map'), W = m.width, h = m.height, sc = h / 3300, y0 = h * .88, bx = (cx(me.z) + cx(me.z - 900) + cx(me.z - 1800) + cx(me.z - 2700)) / 4, X = x => W / 2 + (x - bx) * sc, Y = z => y0 + (z - me.z) * sc; mc.clearRect(0, 0, W, h);
  mc.lineCap = mc.lineJoin = 'round'; for (const [lw, st] of [[1, 'rgba(255,255,255,.34)'], [0, '#fff']]) { mc.strokeStyle = st; mc.lineWidth = lw ? 26 : 5; mc.beginPath(); for (let d = -300; d < 2750; d += 60) mc.lineTo(X(cx(me.z - d)), Y(me.z - d)); mc.stroke(); }
  for (let d = 0; d < 2750; d += 1300) { const k = World.markNear(me.z - d), a = k && me.z - k.z; if (k && a > -250 && a < 2700) { mc.fillStyle = '#ffe08a'; mc.strokeStyle = '#14242d'; mc.lineWidth = 3; mc.beginPath(); mc.arc(X(cx(k.z)), Y(k.z), 9, 0, 7); mc.fill(); mc.stroke(); } }
  if (squad.length) roster();
  (squad.length ? [...squad.map(f => [f, tint(f.color)]), [me, tint(opt.color)]] : [[wing[0], '#23c4bf'], [wing[1], '#f2b51d'], [me, tint(opt.color)]]).forEach(([a, c]) => { mc.save(); mc.translate(X(me.x) + (a.x - me.x) * sc * 3.2, Y(me.z) + (a.z - me.z) * sc * 3.2); mc.rotate(a.psi); mc.fillStyle = c; mc.strokeStyle = '#14242d'; mc.lineWidth = 2; mc.beginPath(); mc.moveTo(0, -13); mc.lineTo(9, 9); mc.lineTo(0, 4); mc.lineTo(-9, 9); mc.closePath(); mc.fill(); mc.stroke(); mc.restore(); });
}

// ---------- main loop ----------
let resize = false, last = 0, ready = false;
// The game starts at full quality. If frames keep taking too long for 60 a second, it steps down one rung at a time
const LADDER = [[1, .5, 1], [.85, .5, 1], [.85, .4, 1], [.72, .4, .6], [.6, .4, .45], [.5, .33, .45]]; let rung = 0, sumT = 0, sumN = 0, before = 0, settled = false, grace = 90;
function setRung(r) { rung = r; pr = Math.max(.5, fullPr * LADDER[r][0]); Air.opt.vol = LADDER[r][1]; U.uDetail.value = LADDER[r][2]; resize = true; grace = 40; }
function pace(raw) {
  if (settled || recording || Air.measure && !meter.exact || raw > 1.5) return; if (grace-- > 0 && raw < .2) { sumT = sumN = 0; return; } sumT += raw; if (++sumN < 60 && sumT < 4) return; const ms = sumT / sumN * 1000; sumT = sumN = 0;
  if (before && ms > before * .97) { settled = true; setRung(rung - 1); return; } // it did not help: the screen or the processor is the limit, so keep the better picture
  before = 0; if (ms > 17.6 && rung < LADDER.length - 1) { before = ms; setRung(rung + 1); }
}
function advance(dt) { clock += dt; muster(); sameSky(); const n = Math.max(1, Math.ceil(dt / .02)); for (let i = 0; i < n; i++) { fly(dt / n); follow(dt / n); } }
function draw(dt, shot) {
  if (opt.drift && playing && dt) { opt.time = (opt.time + dt / 75) % 5; if (!menuOpen) $('time').value = opt.time; }
  for (let i = 0; i < 4; i++) { const h = dt / 4; timeV += (round(opt.time - timeNow) * 2.2 - timeV * 2.97) * h; timeNow += timeV * h; } timeNow = (timeNow + 5) % 5; // speeds up and slows down gently World.update(me.x, me.z, 1, clock, dt);
  all.forEach((a, i) => { Jets.pose(a.mesh, a, squad.length ? a.thrust : me.thrust, clock + i); a.mesh.updateMatrixWorld(); }); for (let i = 0; i < 3; i++) if (all[i]) U.uJets.value[i].copy(all[i].mesh.position); else U.uJets.value[i].set(0, -9e4, 0); camera(dt); light();
  for (const a of all) { const str = clamp(Math.abs(a.yaw || 0) * 1.5 - .22 + ((squad.length ? a.v : me.v) > 240 ? .35 : 0), 0, 1); a.trails.forEach((r, j) => { tip.set(j ? 7.6 : -7.6, 0, 5.2).applyMatrix4(a.mesh.matrixWorld); r.step(tip.x + org.x, tip.y, tip.z + org.z, str, dt, cam.position); }); if (dt && a.y < 24 && H(a.x, a.z + 12) < 0) Jets.emit(a.x, a.z + 14, clamp((24 - a.y) / 14, .15, 1)); }
  Jets.stepSpray(dt); if (playing && !shot) hud(dt);
  Air.pass('Waves and wake', () => World.Sea.step(ren, clock, dt, [0, 1, 2].map(i => all[i] || { x: me.x, y: 999, z: me.z }).map(a => ({ x: a.x, z: a.z + 6, low: H(a.x, a.z) < -.5 ? clamp((26 - a.y) / 15, 0, 1) : 0 })), me.x, me.z));
  if (Air.measure) Air.pass('Sun shadows', () => { ren.setRenderTarget(dot); ren.render(scene, cam); ren.setRenderTarget(null); }); // drawn on their own only while measuring
  const su = ren.shadowMap.autoUpdate; if (Air.measure) ren.shadowMap.autoUpdate = false; Air.pass('River mirror', mirror); ren.shadowMap.autoUpdate = su;
  Air.frame(cam, dt, all, clock, shot);
}
function frame(t) {
  requestAnimationFrame(frame); if (recording) return; if (document.hidden) { last = t; return; } const raw = (t - last) / 1000, dt = Math.min(.06, raw); last = t;
  if (!ready) { const left = World.update(me.x, me.z, 2, 0, 0); go.textContent = left ? `Shaping the valley ${Math.round((1 - left / World.total) * 100)}%` : 'Fly'; if (left) return; ready = true; go.disabled = false; canvas.dataset.ready = 1; }
  if (resize) { resize = false; size(); } // before drawing, so the canvas never shows blank
  post(t); if (paused) { draw(0); return; } advance(dt); draw(dt); sound();
  pace(raw); showTimes(raw);
}
async function boot(d) {
  try { await World.load(n => { go.textContent = `Loading the mountains ${(n / 1e6).toFixed(1)} MB`; }); } catch (e) { go.textContent = 'Could not load the mountains. Reload to try again'; return; }
  seed = d?.seed | 0 || 1 + Math.random() * 1e6 | 0; World.reset(seed); World.setScene(opt.scene); size(); place(d?.z < 0 ? +d.z : 0); sync(); requestAnimationFrame(frame);
  if (d?.playing) { const w = setInterval(() => { if (ready) { clearInterval(w); begin(); flown = +d.flown || 0; setAuto(true); } }, 100); }
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ seed, z: me.z, flown, playing })); if (hot?.ready) hot.ready(boot); else boot(hot?.data);
window.slip = { setTimeNow(t) { timeNow = opt.time = t; timeV = 0; }, me, wing, regroup, get squad() { return squad; }, get seed() { return seed; }, get now() { return [opt.scene, +opt.time.toFixed(3), +timeNow.toFixed(3), opt.drift, rev]; }, get epoch() { return epoch; }, opt, begin, advance, draw, newValley, setAuto, get auto() { return auto; } }; // handy in the console
}
}
}
