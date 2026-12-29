// Jet model, vapour trails and spray. The nose points towards -z.
const Jets = World && (() => {
  const { T, scene, org, clamp, lerp } = World;
  // Skin a body through cross-sections [z, halfWidth, halfHeight, y, squareness, bare-metal edge]
  function loft(S, n = 20, side = 0) {
    const p = [], id = [], ed = [];
    S.forEach(([z, w, h, y, e = 1, m = 0]) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, c = Math.cos(a), s = Math.sin(a); p.push(side + Math.sign(c) * Math.abs(c) ** e * w, y + Math.sign(s) * Math.abs(s) ** e * h, z); ed.push(m); } });
    for (let j = 0; j < S.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; id.push(a, b, a + n, b, b + n, a + n); }
    const k = p.length / 3, base = k - n, e = S[S.length - 1]; for (let i = 0; i < n; i++) p.push(...p.slice((base + i) * 3, (base + i) * 3 + 3)); p.push(side, e[3], e[0]); // flat cap closes the rear end
    for (let i = 0; i < n; i++) id.push(k + i, k + (i + 1) % n, k + n); for (let i = 0; i <= n; i++) ed.push(e[5] || 0);
    let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('edge', new T.Float32BufferAttribute(ed, 1)); g.setIndex(id); g.computeVertexNormals(); const q = g.toNonIndexed(); return q;
  }
  // Thin tapered surface from outline points [x, z, thickness], laid flat at height y. `bare` marks which sides
  // (one digit per outline side) are worn to metal; a narrow border strip carries that wear inwards.
  function fin(P, bare, y = 0, mirror = 1) {
    const p = [], ed = [], n = P.length, B = .26, v = (q, s) => [q[0] * mirror, y + s * q[2], q[1]], cx = P.reduce((a, q) => a + q[0], 0) / n, cz = P.reduce((a, q) => a + q[1], 0) / n;
    const tri = (a, b, c, ea, eb, ec) => { if (mirror > 0) { p.push(...a, ...b, ...c); ed.push(ea, eb, ec); } else { p.push(...a, ...c, ...b); ed.push(ea, ec, eb); } };
    const line = P.map((q, i) => { const r = P[(i + 1) % n]; let nx = r[1] - q[1], nz = q[0] - r[0]; const l = Math.hypot(nx, nz); nx /= l; nz /= l; if ((cx - q[0]) * nx + (cz - q[1]) * nz < 0) { nx = -nx; nz = -nz; } return [nx, nz, nx * q[0] + nz * q[1] + Math.min(B, .3 * Math.abs((cx - q[0]) * nx + (cz - q[1]) * nz))]; });
    const I = P.map((q, i) => { const a = line[(i + n - 1) % n], b = line[i], d = a[0] * b[1] - a[1] * b[0]; return [(a[2] * b[1] - a[1] * b[2]) / d, (a[0] * b[2] - a[2] * b[0]) / d, q[2]]; }); // outline moved inwards
    for (const s of [1, -1]) {
      for (let i = 1; i < n - 1; i++) s > 0 ? tri(v(I[0], s), v(I[i + 1], s), v(I[i], s), 0, 0, 0) : tri(v(I[0], s), v(I[i], s), v(I[i + 1], s), 0, 0, 0);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, e = +bare[i], a = v(P[i], s), b = v(P[j], s), c = v(I[j], s), d = v(I[i], s); if (s > 0) { tri(a, c, b, e, 0, e); tri(a, d, c, e, 0, 0); } else { tri(a, b, c, e, e, 0); tri(a, c, d, e, 0, 0); } }
    }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, e = +bare[i]; tri(v(P[i], 1), v(P[j], 1), v(P[i], -1), e, e, e); tri(v(P[j], 1), v(P[j], -1), v(P[i], -1), e, e, e); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('edge', new T.Float32BufferAttribute(ed, 1)); g.computeVertexNormals(); return g;
  }
  // Jet skin, worked out in the aircraft's own coordinates in metres, so panels run on from part to part
  const skin = lit => World.pbr({ key: 'jet', uniforms: { uLit: lit }, opts: { side: T.DoubleSide, defines: { STANDARD: '', BUMPY: '' } },
    vert: 'attribute vec3 color; attribute vec4 mt; varying vec3 vC,vO,vJ; varying vec4 vT;', vmain: 'vC=color; vT=mt; vO=position; vJ=normal;',
    frag: `uniform float uLit; varying vec3 vC,vO,vJ; varying vec4 vT;
    float h1(float n){ return fract(sin(n*12.9898)*43758.5453); }
    vec3 bumped(vec3 n,float h){ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,n), r2=cross(n,sx); float d=dot(sx,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*n-g); }`,
    surface: `
    vec3 an=abs(normalize(vJ)); vec2 q=an.y>.6?vec2(abs(vO.x),vO.z):an.x>an.z?vec2(vO.y+7.,vO.z):vec2(abs(vO.x),vO.y+7.);
    float px=max(length(dFdx(vO)),length(dFdy(vO))), z=vO.z;
    float n1=texture2D(uNoise,q*vec2(.09,.05)).g, n2=texture2D(uNoise,q*vec2(.37,.31)).g, streak=texture2D(uNoise,vec2(q.x*.42,q.y*.022)).g;
    float paint=vT.w, edge=vT.x; col=vC; rough=vT.y; metal=vT.z;
    // panels: staggered plates, some with an access hatch
    float R=1.5, row=floor(q.y/R), fy=q.y-row*R, W=.75+.6*h1(row+3.), sx=q.x+h1(row)*W, cl=floor(sx/W), fx=sx-cl*W, id=h1(row*7.+cl*31.+1.);
    float dz=min(fy,R-fy), dxl=min(fx,W-fx), d=min(dz,dxl), run=dz<dxl?q.x:q.y;
    if(id>.8){ vec2 c=abs(vec2(fx-W*.5,fy-R*.5))-vec2(W*.24,R*.2); float hd=abs(length(max(c,0.))+min(max(c.x,c.y),0.)-.05); if(hd<d){ d=hd; run=c.x>c.y?q.y:q.x; } }
    float line=(1.-smoothstep(.006,.009+px*.8,d))*min(1.,.02/px);
    float rv=length(vec2((fract(run/.12)-.5)*.12,d-.06)), riv=(1.-smoothstep(.013,.016+px*.6,rv))*clamp(.022/px-.25,0.,1.);
    float face=1.-step(.98,edge); line*=paint*face; riv*=paint*face; float fine=clamp(.012/px,0.,1.); // relief fades before it would shimmer
    // paint: slightly different from plate to plate, chalky and streaked by the airflow
    col*=1.+paint*((id-.5)*.12+(n1-.5)*.25-smoothstep(.52,.75,streak)*.16); rough+=paint*((id-.5)*.12+(n2-.5)*.3);
    col=mix(col,col*.22,line*.8); rough=mix(rough,.8,line); col*=1.+riv*.18; rough=mix(rough,.34,riv*.7); metal=mix(metal,.7,riv*.6);
    // bare metal where edges are worn, breaking up into chips further in
    float worn=max(paint,step(.5,edge))*smoothstep(.5-px*.6,.62+px*.6,edge*.95+(n2-.5)*1.1+(n1-.5)*.3); col=mix(col,vec3(.62,.61,.59)*(.8+.4*n2),worn); metal=mix(metal,1.,worn); rough=mix(rough,.24+.24*n1,worn);
    // engines: nozzles painted like the jet, glowing hot inside, with only a light trace of soot on the body in front
    float ex=abs(vO.x)-1.25, er=length(vec2(ex,vO.y)), noz=step(.95,vT.z)*step(7.85,z)*step(er,.8);
    if(noz>.5){ float pa=fract(atan(vO.y,ex)*20./6.2832), pl=1.-smoothstep(.03,.1,min(pa,1.-pa)), in1=1.-smoothstep(.475,.5,er); col=vC*(1.-.25*pl)*(1.-in1*.5); rough=.4; metal=0.; bumpH-=pl*.008; glowC=vec3(1.5,.55,.16)*in1*(1.-.45*smoothstep(8.3,9.25,z)); }
    float soot=(1.-noz)*.3*smoothstep(4.6,9.3,z)*(1.-smoothstep(.7,1.75,er))*smoothstep(.22,.62,streak*.6+n1*.35+smoothstep(6.4,9.2,z)*.3);
    col=mix(col,vec3(.018,.016,.015),soot); rough=mix(rough,.95,soot); metal*=1.-soot*.9;
    bumpH*=fine; bumpH+=(riv*.004-line*.006-worn*.001)*fine; ao=.92-.3*line; sMask=uLit;` });
  // t is clamped: smoothed edges can land just outside 0..1, where pow() has no answer and the pixel turns black
  const flameMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: {},
    vertexShader: 'varying float v; varying vec3 n,e; void main(){ v=uv.y; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
    fragmentShader: 'varying float v; varying vec3 n,e; void main(){ float t=clamp(v,0.,1.), f=pow(clamp(abs(dot(normalize(n),e)),0.,1.),1.5); vec3 c=mix(vec3(.35,.45,1.),vec3(1.,.55,.2),t); gl_FragColor=vec4(c*f*pow(t,1.6)*1.5,1.); }' });
  function jet(col, trim) {
    const g = new T.Group(), parts = [], M = (c, r = .36, m = 0, p = 1) => ({ c: new T.Color(c), r, m, p });
    const white = M('#b9bdbd'), body = M(col), dark = M('#23292d', .6, 0, .6), glass = M('#0b1318', .05, .35, 0), accent = M(trim), nozzle = M(col, .4, 1, 0);
    const add = (geo, mat, at) => { if (at) geo.applyMatrix4(at); parts.push([geo, mat]); };
    add(loft([[-11.6, .02, .02, -.12, 1, 1], [-11.2, .11, .105, -.11], [-10.8, .2, .19, -.1], [-9.4, .47, .46, -.02]]), dark);
    add(loft([[-9.4, .47, .46, -.02], [-7.6, .74, .74, .08], [-5, .95, .92, .12, .95], [-2.2, 1.15, .95, .1, .8], [1.5, 1.45, .92, .06, .7], [5, 1.55, .85, .04, .65], [7.4, 1.35, .7, .04, .7], [8.1, .72, .6, .04, .75], [8.8, .6, .4, .04, .85], [9.7, .3, .12, .05], [10, .04, .03, .05]]), white);
    add(loft([[-7.5, .03, .03, .72], [-6.7, .4, .42, .8], [-5.4, .56, .72, .86], [-3.9, .52, .66, .88], [-2, .3, .34, .92], [-.4, .03, .05, .92]]), glass);
    add(loft([[-1.6, .2, .1, .88], [1, .42, .3, .86], [5, .3, .22, .8], [7.3, .06, .05, .7]]), body);
    for (const s of [-1, 1]) {
      add(loft([[-4.3, .56, .62, -.3, .5, 1], [-4.1, .6, .68, -.32, .5, .55], [-3.8, .62, .69, -.31, .5], [0, .72, .74, -.26, .55], [5, .78, .74, -.05, .85], [8, .74, .72, 0]], 20, s * 1.25), body);
      add(loft([[-4.32, .56, .63, -.3, .5], [-3.4, .3, .34, -.3, .5]], 16, s * 1.25), dark);
      add(loft([[7.9, .72, .7, 0], [9.3, .54, .53, 0], [9.2, .47, .46, 0], [8.25, .43, .43, 0]], 40, s * 1.25), nozzle);
      add(fin([[.9, -7, .04], [1.9, -3.2, .09], [1.9, 6, .09], [.9, 6, .09]], '1100', .02, s), white);           // leading-edge extension
      add(fin([[1.7, -3.4, .15], [7.5, 2.6, .05], [7.5, 4.4, .05], [1.7, 5.6, .13]], '1110', -.02, s), white);    // wing
      add(fin([[5.6, .62, .1], [7.55, 2.63, .07], [7.55, 4.42, .07], [5.6, 4.82, .1]], '1110', -.02, s), body);   // painted tip
      add(fin([[1.9, 4.9, .1], [7.2, 4, .07], [7.2, 4.42, .05], [1.9, 5.56, .1]], '0010', .02, s), accent);
      add(fin([[1.84, 6.77, .1], [4.9, 9, .04], [4.9, 10.2, .04], [1.84, 9.74, .08]], '1110', 0, s), body);           // tailplane
      const up = new T.Matrix4().makeRotationZ(s > 0 ? 1.27 : Math.PI - 1.27).setPosition(s * 1.6, .5, 0);
      add(fin([[0, 3.6, .1], [3.6, 6.9, .04], [3.6, 8.5, .04], [0, 8, .1]], '1110'), body, up);
      add(fin([[2.75, 6.05, .11], [3.63, 6.88, .06], [3.63, 8.52, .06], [2.75, 8.38, .11]], '1110'), accent, up);
      add(loft([[1.2, .05, .05, 0], [1.7, .13, .13, 0], [4.8, .13, .13, 0], [5.4, .02, .02, 0]], 8, s * 7.6), dark);
    }
    { // all parts become one mesh, with their paint stored on the vertices
      const n = parts.reduce((a, [q]) => a + q.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), M4 = new Float32Array(n * 4); let o = 0;
      for (const [q, m] of parts) { P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); for (let i = 0; i < q.attributes.position.count; i++, o++) { m.c.toArray(C, o * 3); M4.set([q.attributes.edge.array[i], m.r, m.m, m.p], o * 4); } }
      const b = new T.BufferGeometry(); b.setAttribute('position', new T.BufferAttribute(P, 3)); b.setAttribute('normal', new T.BufferAttribute(N, 3)); b.setAttribute('color', new T.BufferAttribute(C, 3)); b.setAttribute('mt', new T.BufferAttribute(M4, 4));
      g.lit = { value: 1 }; const m = new T.Mesh(b, skin(g.lit)); m.castShadow = m.receiveShadow = true; g.add(m);
    }
    g.flames = [-1, 1].map(s => { const c = new T.CylinderGeometry(.4, .08, 1, 16, 6, true); c.translate(0, -.5, 0); c.rotateX(-Math.PI / 2); const m = new T.Mesh(c, flameMat); g.add(m); m.position.set(s * 1.25, 0, 8.5); return m; });
    g.rotation.order = 'YXZ'; scene.add(g); return g;
  }
  // The sun, twice: same direction and colour, one shadow map close around the jets and one for the valley.
  const small = matchMedia('(pointer: coarse)').matches, suns = [[75, .035, 2.2], [650, .5, 1.6]].map(([half, nb, soft]) => { const l = new T.DirectionalLight('#fff', 1), c = l.shadow.camera; l.castShadow = true; l.shadow.mapSize.setScalar(small ? 1024 : 2048); c.left = c.bottom = -half; c.right = c.top = half; c.near = 10; c.far = 5200; l.shadow.normalBias = nb; l.shadow.bias = -.00008; l.shadow.radius = soft; l.half = half; scene.add(l, l.target); return l; });
  const right = new T.Vector3(), up2 = new T.Vector3(), mid = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
  let tick = 0, sunKey = ''; // the wide shadow map, where only distant trees change, is refreshed every third frame
  function sun(dir, color, x, y, z, fx, fz) { tick++; suns.forEach((l, i) => {
    if (i) { const k = [org.x, org.z, dir.x.toFixed(4), dir.y.toFixed(4), World.seedNow].join(), jump = Math.hypot(x - l.target.position.x, z - l.target.position.z) > 700; l.shadow.autoUpdate = false; if (tick % 3 && k === sunKey && !jump) { l.color.copy(color); return; } sunKey = k; l.shadow.needsUpdate = true; }
    l.color.copy(color); l.intensity = World.SUN; const ah = i ? 430 : 28, tx = l.half * 2 / l.shadow.mapSize.x; mid.set(x + fx * ah, i ? 40 : y, z + fz * ah); right.crossVectors(Y, dir).normalize(); up2.crossVectors(dir, right);
    const a = mid.dot(right), b = mid.dot(up2); mid.addScaledVector(right, Math.round(a / tx) * tx - a).addScaledVector(up2, Math.round(b / tx) * tx - b); // whole texels, so shadow edges do not crawl
    l.target.position.copy(mid); l.position.copy(mid).addScaledVector(dir, 2600); }); }

  // Vapour ribbons: true world positions kept in doubles, drawn relative to the moving origin
  const RN = 70, ribbonMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { c: { value: new T.Color('#fff') } }, vertexShader: 'attribute float a; attribute float s; varying float v,w; void main(){ v=a; w=s; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; varying float v,w; void main(){ gl_FragColor=vec4(c,max(v*(1.-w*w),0.));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  function ribbon() {
    const g = new T.BufferGeometry(), P = new Float32Array(RN * 9), A = new Float32Array(RN * 3), S = new Float32Array(RN * 3), id = [];
    for (let i = 0; i < RN; i++) { S[i * 3] = -1; S[i * 3 + 2] = 1; if (i < RN - 1) { const a = i * 3; id.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); } }
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('a', new T.BufferAttribute(A, 1)); g.setAttribute('s', new T.BufferAttribute(S, 1)); g.setIndex(id);
    const m = new T.Mesh(g, ribbonMat); m.frustumCulled = false; m.renderOrder = 3; scene.add(m); const pts = []; let acc = 0;
    const d = new T.Vector3(), e = new T.Vector3();
    return { clear() { pts.length = 0; }, hide() { A.fill(0); g.attributes.a.needsUpdate = true; }, step(x, y, z, str, dt, cam) {
      acc += dt; if (acc > .022 || !pts.length) { acc = 0; pts.unshift({ x, y, z, s: str, t: 0 }); if (pts.length > RN) pts.pop(); } else Object.assign(pts[0], { x, y, z, s: str });
      for (let i = 0; i < RN; i++) {
        const q = pts[Math.min(i, pts.length - 1)], n = pts[Math.min(i + 1, pts.length - 1)], b = pts[Math.max(0, Math.min(i, pts.length - 1) - 1)]; if (i < pts.length) q.t += dt;
        d.set(n.x - b.x, n.y - b.y, n.z - b.z); e.set(q.x - org.x - cam.x, q.y - cam.y, q.z - org.z - cam.z); d.cross(e).normalize().multiplyScalar(.12 + q.t * .55);
        const X = q.x - org.x, Z = q.z - org.z, o = i * 9; P[o] = X - d.x; P[o + 1] = q.y - d.y; P[o + 2] = Z - d.z; P[o + 3] = X; P[o + 4] = q.y; P[o + 5] = Z; P[o + 6] = X + d.x; P[o + 7] = q.y + d.y; P[o + 8] = Z + d.z;
        A[i * 3] = A[i * 3 + 1] = A[i * 3 + 2] = i >= pts.length - 1 ? 0 : q.s * Math.max(0, 1 - q.t / 1.5) * .6 * clamp(i / 2, 0, 1);
      }
      g.attributes.position.needsUpdate = g.attributes.a.needsUpdate = true; } };
  }

  // Spray kicked up when flying low over the river
  const SN = 1100, sp = Array.from({ length: SN }, () => ({ l: 0 })), sg = new T.BufferGeometry(), sP = new Float32Array(SN * 3), sA = new Float32Array(SN * 2); let si = 0;
  sg.setAttribute('position', new T.BufferAttribute(sP, 3)); sg.setAttribute('a', new T.BufferAttribute(sA, 2));
  const sprayMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: ribbonMat.uniforms.c, h: { value: 800 } }, vertexShader: 'attribute vec2 a; uniform float h; varying float v; void main(){ v=a.x; vec4 m=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(a.y*h/-m.z,140.); }', fragmentShader: 'uniform vec3 c; varying float v; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c,v*pow(max(0.,1.-r),1.5));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const spray = new T.Points(sg, sprayMat); spray.frustumCulled = false; spray.renderOrder = 2; spray.layers.set(1); scene.add(spray);
  const rnd = a => (Math.random() - .5) * a;
  function emit(x, z, k) { for (let i = 0, n = 3 + Math.round(6 * k); i < n; i++) { const p = sp[si = (si + 1) % SN]; p.x = x + rnd(5); p.y = .5; p.z = z + rnd(10); p.vx = rnd(16); p.vy = 4 + Math.random() * 17 * k; p.vz = rnd(8); p.l = 1; p.k = k; } }
  function stepSpray(dt) { sp.forEach((p, i) => { if (p.l > 0) { p.l -= dt * .8; p.vy -= 13 * dt; p.x += p.vx * dt; p.y = Math.max(.4, p.y + p.vy * dt); p.z += p.vz * dt; sP[i * 3] = p.x - org.x; sP[i * 3 + 1] = p.y; sP[i * 3 + 2] = p.z - org.z; sA[i * 2] = Math.max(0, p.l) * .7 * p.k; sA[i * 2 + 1] = 3 + (1 - p.l) * 9; } else sA[i * 2] = 0; }); sg.attributes.position.needsUpdate = sg.attributes.a.needsUpdate = true; }

  function pose(g, a, thrust, t) { g.position.set(a.x - org.x, a.y, a.z - org.z); g.rotation.set(a.pitch, -a.psi, -(a.roll + (a.spin || 0))); const f = lerp(1.6, 7.5, thrust) * (1 + .09 * Math.sin(t * 71) + .06 * Math.sin(t * 113)); g.flames.forEach(m => m.scale.set(1, 1, f)); }
  return { jet, ribbon, emit, stepSpray, pose, sun, vapour: ribbonMat.uniforms.c, sprayMat };
})();
