// Two tools beside the game: a list of what each effect costs, and a recorder for smooth clips.
const Extras = !World ? null : (() => {
  // ---------- frame times ----------
  // Graphics cards work behind the script's back, so each pass is timed on the card itself where the browser allows it.
  // Otherwise each pass is waited for, which slows the game while measuring but still shows what costs what.
  function meter(ren) {
    const gl = ren.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), ms = new Map(), open = [], px = new Uint8Array(4), one = new World.T.WebGLRenderTarget(1, 1); let inside = false;
    const note = (n, v) => { const o = ms.get(n); ms.set(n, o === undefined ? v : o + (v - o) * .06); }, wait = () => { ren.setRenderTarget(one); ren.readRenderTargetPixels(one, 0, 0, 1, 1, px); ren.setRenderTarget(null); };
    return { ms, exact: !!ext, run(name, fn) {
      if (inside) return fn(); inside = true;
      if (ext) { const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); fn(); gl.endQuery(ext.TIME_ELAPSED_EXT); open.push([name, q]); } else { wait(); const t = performance.now(); fn(); wait(); note(name, performance.now() - t); }
      inside = false;
    }, poll() { if (!ext) return; if (gl.getParameter(ext.GPU_DISJOINT_EXT)) { for (const [, q] of open) gl.deleteQuery(q); open.length = 0; return; } while (open.length && gl.getQueryParameter(open[0][1], gl.QUERY_RESULT_AVAILABLE)) { const [n, q] = open.shift(); note(n, gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); } } };
  }

  // ---------- recorder ----------
  // Packs encoded frames into a WebM file
  function webm(frames, w, h, fps, codec) {
    const num = v => { const a = []; do { a.unshift(v & 255); v = Math.floor(v / 256); } while (v); return new Uint8Array(a); }, txt = s => new TextEncoder().encode(s), f64 = v => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, v); return b; };
    const el = (id, body) => { const parts = [].concat(body), n = parts.reduce((a, p) => a + p.byteLength, 0), s = new Uint8Array(8); s[0] = 1; for (let i = 7, v = n; i > 0; i--) { s[i] = v & 255; v = Math.floor(v / 256); } const o = new Uint8Array(id.length / 2 + 8 + n); let p = 0; for (let i = 0; i < id.length; i += 2) o[p++] = parseInt(id.substr(i, 2), 16); o.set(s, p); p += 8; for (const q of parts) { o.set(q, p); p += q.byteLength; } return o; };
    const clusters = []; let cur = null; for (const f of frames) { const t = Math.round(f.n * 1000 / fps); if (f.key || !cur) clusters.push(cur = { t, b: [] }); const d = new Uint8Array(4 + f.data.length), r = t - cur.t; d[0] = 129; d[1] = r >> 8; d[2] = r & 255; d[3] = f.key ? 128 : 0; d.set(f.data, 4); cur.b.push(el('a3', d)); }
    return new Blob([el('1a45dfa3', [el('4286', num(1)), el('42f7', num(1)), el('42f2', num(4)), el('42f3', num(8)), el('4282', txt('webm')), el('4287', num(4)), el('4285', num(2))]),
      el('18538067', [el('1549a966', [el('2ad7b1', num(1e6)), el('4489', f64(frames.length * 1000 / fps)), el('4d80', txt('slowjets')), el('5741', txt('slowjets'))]),
        el('1654ae6b', el('ae', [el('d7', num(1)), el('73c5', num(1)), el('83', num(1)), el('86', txt(codec)), el('e0', [el('b0', num(w)), el('ba', num(h))])])), ...clusters.map(c => el('1f43b675', [el('e7', num(c.t)), ...c.b]))])], { type: 'video/webm' });
  }
  // step(i, n) must draw picture i of n for the next frame. Takes as long as it needs; the clip itself runs at full speed
  async function record(canvas, seconds, fps, n, step, progress) {
    const w = canvas.width & ~1, h = canvas.height & ~1, frames = []; let cfg, failed = null; for (const [codec, id] of [['vp09.00.41.08', 'V_VP9'], ['vp8', 'V_VP8']]) { const c = { codec, width: w, height: h, bitrate: Math.min(4e7, w * h * fps * .22), framerate: fps }; if ((await VideoEncoder.isConfigSupported(c).catch(() => ({}))).supported) { cfg = [c, id]; break; } }
    if (!cfg) throw new Error('no encoder'); const enc = new VideoEncoder({ output: c => { const data = new Uint8Array(c.byteLength); c.copyTo(data); frames.push({ n: Math.round(c.timestamp * fps / 1e6), key: c.type === 'key', data }); }, error: e => failed = e }); enc.configure(cfg[0]);
    for (let k = 0; k < seconds * fps; k++) { for (let i = 0; i < n; i++) step(i, n); const f = new VideoFrame(canvas, { timestamp: Math.round(k * 1e6 / fps), visibleRect: { x: 0, y: 0, width: w, height: h } }); enc.encode(f, { keyFrame: k % fps === 0 }); f.close(); progress(k / (seconds * fps)); while (enc.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 4)); await new Promise(r => setTimeout(r)); if (failed) throw failed; }
    await enc.flush(); enc.close(); return webm(frames, w, h, fps, cfg[1]);
  }
  async function save(blob, name) {
    if (window.claude?.use) { const d = await window.claude.use('downloads'); if (!d) throw new Error('downloads off'); return d.save({ filename: name, data: blob }); }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  }
  const ready = async () => 'VideoEncoder' in window && 'VideoFrame' in window && (!window.claude?.use || !!await window.claude.use('downloads').catch(() => null));
  return { meter, record, save, ready };
})();
