// The valley: height function, streamed terrain strips, trees, water, sky, landmarks.
// Flight is towards -z. The valley centre line is a function of z, so the world never ends.
const World = (() => {
  const T = window.THREE;
  if (!T) return null;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

  // ---------- seeded noise ----------
  let seed = 1; const perm = new Uint8Array(512); let ph = [];
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  function setSeed(s) {
    seed = s; const r = rng(s), p = [...Array(256).keys()];
    for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
    ph = Array.from({ length: 8 }, () => r() * 6.283); mapOff = r() * ML | 0; flip = r() < .5 ? -1 : 1;
  }
  const GX = [], GY = []; for (let i = 0; i < 256; i++) { GX[i] = Math.cos(i * 2.399) * 1.5; GY[i] = Math.sin(i * 2.399) * 1.5; }
  function noise(x, y) { // gradient noise, about -1..1
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const a = perm[perm[X] + Y], b = perm[perm[X + 1] + Y], c = perm[perm[X] + Y + 1], d = perm[perm[X + 1] + Y + 1];
    const n0 = GX[a] * fx + GY[a] * fy, n1 = GX[b] * (fx - 1) + GY[b] * fy, n2 = GX[c] * fx + GY[c] * (fy - 1), n3 = GX[d] * (fx - 1) + GY[d] * (fy - 1);
    return lerp(lerp(n0, n1, u), lerp(n2, n3, u), v);
  }

  // ---------- baked mountains (terrain.png, made by tools/bake-terrain.js) ----------
  const MW = 1024, ML = 2048, MC = 8; let map = new Float32Array(MW * ML), mapOff = 0, flip = 1;
  // decoded here rather than through a canvas, which would cut 16-bit values down to 8
  async function png16(name, w, h, onProgress) {
    const r = await fetch(name); if (!r.ok) throw new Error(name + ' ' + r.status);
    const rd = r.body.getReader(), parts = []; let got = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress(got); }
    const b = new Uint8Array(await new Blob(parts).arrayBuffer()), dv = new DataView(b.buffer), idat = [];
    for (let o = 8; o < b.length;) { const n = dv.getUint32(o); if (String.fromCharCode(...b.subarray(o + 4, o + 8)) === 'IDAT') idat.push(b.subarray(o + 8, o + 8 + n)); o += n + 12; }
    const raw = new Uint8Array(await new Response(new Blob(idat).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), out = new Uint8Array(w * h * 2);
    for (let j = 0, o = 0, k = 0; j < h; j++) { o++; let p = 0, q = 0; for (let i = 0; i < w; i++) { p = p + raw[o++] & 255; q = q + raw[o++] & 255; out[k++] = p; out[k++] = q; } }
    return out;
  }
  async function load(onProgress) {
    const [hgt, cld] = await Promise.all([png16('terrain.png', MW, ML, onProgress), png16('clouds.png', 96, 96 * 96, () => { })]);
    for (let i = 0; i < map.length; i++) map[i] = (hgt[i * 2] << 8 | hgt[i * 2 + 1]) / 20;
    const c3 = new T.Data3DTexture(cld, 96, 96, 96); c3.format = T.RGFormat; c3.wrapS = c3.wrapT = c3.wrapR = T.RepeatWrapping; c3.magFilter = T.LinearFilter; c3.minFilter = T.LinearMipmapLinearFilter; c3.generateMipmaps = true; c3.unpackAlignment = 1; c3.needsUpdate = true; U.uCloudT.value = c3;
    // slope and hollows at full detail, so gullies stay crisp where the mesh is coarse
    const g = new Uint8Array(MW * ML * 4), at = (i, j) => map[((j + ML) % ML) * MW + clamp(i, 0, MW - 1)], by = v => clamp(Math.round((v / 1.6 * .5 + .5) * 255), 0, 255);
    for (let j = 0; j < ML; j++) for (let i = 0; i < MW; i++) { const o = (j * MW + i) * 4, h = at(i, j), l = at(i - 1, j), r = at(i + 1, j), d = at(i, j - 1), u = at(i, j + 1); g[o] = by((r - l) / (2 * MC)); g[o + 1] = by((u - d) / (2 * MC)); g[o + 2] = clamp(128 + (h * 4 - at(i - 3, j) - at(i + 3, j) - at(i, j - 3) - at(i, j + 3)) * 2.2, 0, 255); g[o + 3] = 255; }
    const t = new T.DataTexture(g, MW, ML); t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; U.uMap.value = t;
    const tex = (n, u) => new T.TextureLoader().loadAsync(n).then(x => { x.wrapS = x.wrapT = T.RepeatWrapping; x.flipY = false; x.anisotropy = 1; u.value = x; }); await Promise.all([tex('rock.jpg', U.uRockT), tex('ground.jpg', U.uGroundT)]);
  }
  function rock(v, z) { // height at signed distance v beyond the wall foot
    const x = clamp(v * flip / MC + MW / 2, 0, MW - 1.001), y = -z / MC + mapOff, i = x | 0, j = Math.floor(y), u = x - i, w = y - j, a = ((j % ML + ML) % ML) * MW + i, b = (((j + 1) % ML + ML) % ML) * MW + i;
    return lerp(lerp(map[a], map[a + 1], u), lerp(map[b], map[b + 1], u), w);
  }

  // ---------- valley shape ----------
  const STEP = 3800; // one landmark per STEP metres
  function mark(i) {
    if (i < 0) return null;
    const r = rng(seed * 31 + i * 977), kind = ['arch', 'bridge', 'balloons'][(i + (seed % 3)) % 3];
    return { i, kind, z: -(i + .62) * STEP, r };
  }
  const markNear = z => mark(Math.round(-z / STEP - .62));
  function gate(z) { const m = markNear(z); if (!m || m.kind === 'balloons') return 0; const d = (z - m.z) / 330; return Math.exp(-d * d); }
  const F = [[520, 6100], [130, 1720], [18, 790]];
  function cx(z) { let s = 0; for (let i = 0; i < 3; i++) s += F[i][0] * Math.sin(z * 6.283 / F[i][1] + ph[i]); return s; }
  function dcx(z) { let s = 0; for (let i = 0; i < 3; i++) { const k = 6.283 / F[i][1]; s += F[i][0] * k * Math.cos(z * k + ph[i]); } return s; }
  function row(z) { // everything that only depends on z
    const g = gate(z), s = dcx(z), n = noise(z / 1500, 7.3), l = noise(z / 1100, 31.7);
    const w = lerp(clamp(150 + 130 * n, 70, 290), 95, g);
    return { z, c: cx(z), q: 1 / Math.sqrt(1 + s * s), w, s, rw: lerp(30 + 85 * ss(.05, .55, l), 34, g), L: lerp(clamp(440 + 230 * noise(z / 2300, 55), 300, 640), 340, g) };
  }
  function Hr(x, R) {
    const z = R.z, d = Math.abs(across(x, R) + (x < R.c ? -40 : 40) * noise(x / 420, z / 420));
    const bank = ss(R.rw - 12, R.rw + 16, d), far = Math.max(0, d - foot(R)), t = far / R.L;
    let h = -8 + 12 * bank;
    if (far > 0) h += rock(x < R.c ? -far : far, z);
    h += bank * (3 + 2.4 * noise(x / 60, z / 60) + 9 * ss(0, .3, t) * (1 + noise(x / 170, z / 170)));
    return h;
  }
  // distance from the centre line: exact across the valley floor, easing to plain sideways distance further out
  function across(x, R) { const u = Math.abs(x - R.c), m = u - 350; return m <= 0 ? u * R.q : 350 * R.q + m - (1 - R.q) * 250 * (1 - Math.exp(-m / 250)); }
  const foot = R => Math.max(R.w * .75, R.rw + 18);
  const mapV = (x, R) => (x < R.c ? -1 : 1) * Math.max(0, across(x, R) + (x < R.c ? -40 : 40) * noise(x / 420, R.z / 420) - foot(R));
  const H = (x, z) => Hr(x, row(z));

  // ---------- shared look ----------
  const U = {
    uSun: { value: new T.Vector3(0, 1, 0) }, uSunC: { value: new T.Color() }, uTop: { value: new T.Color() }, uHor: { value: new T.Color() }, uAmb: { value: new T.Color() },
    uFog: { value: 1 / 3400 }, uSkyT: { value: null }, uExp: { value: 1 }, uMist: { value: 1 }, uSkyI: { value: new T.Vector3(15, 15, 15) }, uHaze: { value: 0 }, uCloudT: { value: null }, uBeds: { value: null }, uNight: { value: 0 }, uTime: { value: 0 }, uNoise: { value: null }, uMap: { value: null }, uRockT: { value: null }, uGroundT: { value: null }, uEnv: { value: 0 }, uDetail: { value: 1 }, uJets: { value: [new T.Vector3(), new T.Vector3(), new T.Vector3()] },
    uGrass: { value: new T.Color() }, uGrass2: { value: new T.Color() }, uRock: { value: new T.Color() }, uRock2: { value: new T.Color() }, uSand: { value: new T.Color() }, uTree: { value: new T.Color() }, uTree2: { value: new T.Color() }, uWater: { value: new T.Color() },
    uSnow: { value: 700 }, uStrata: { value: 0 }, uTrees: { value: 1 }, uFrost: { value: 0 }
  };
  { // tileable noise texture: r = soft fbm, g = fine fbm
    const N = 256, a = new Uint8Array(N * N * 4), r = rng(99), lat = {};
    const vn = (x, y, p, k) => { const L = lat[p + '_' + k] ||= Float32Array.from({ length: p * p }, r); const X = x * p / N, Y = y * p / N, i = X | 0, j = Y | 0, u = ss(0, 1, X - i), v = ss(0, 1, Y - j), g = (m, n) => L[(n % p) * p + m % p]; return lerp(lerp(g(i, j), g(i + 1, j), u), lerp(g(i, j + 1), g(i + 1, j + 1), u), v); };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const o = (y * N + x) * 4;
      a[o] = 255 * (vn(x, y, 4, 0) * .5 + vn(x, y, 8, 0) * .26 + vn(x, y, 16, 0) * .14 + vn(x, y, 32, 0) * .1);
      a[o + 1] = 255 * (vn(x, y, 16, 1) * .4 + vn(x, y, 32, 1) * .3 + vn(x, y, 64, 1) * .3); a[o + 2] = 255 * r(); a[o + 3] = 255;
    }
    const t = new T.DataTexture(a, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 1; t.needsUpdate = true; U.uNoise.value = t;
    // strata, baked: red = how light the rock layer at each height is, green = the ledge it makes. Repeats every 3360 m
    const M = 4096, b = new Uint8Array(M * 2), f = (u, v) => { const X = u * N - .5, Y = v * N - .5, i = Math.floor(X), j = Math.floor(Y), p = X - i, q = Y - j, g = (m, n) => a[(((n % N) + N) % N * N + ((m % N) + N) % N) * 4 + 1] / 255; return lerp(lerp(g(i, j), g(i + 1, j), p), lerp(g(i, j + 1), g(i + 1, j + 1), p), q); };
    const bed = y => ss(.42, .58, f(.37, y / 420)) * .6 + ss(.42, .58, f(.71, y / 96)) * .4; for (let i = 0; i < M; i++) { const y = (i + .5) * 3360 / M, v = bed(y); b[i * 2] = Math.round(v * 255); b[i * 2 + 1] = clamp(Math.round((v - bed(y + 1.4)) * 127 + 128), 0, 255); }
    const s = new T.DataTexture(b, 1, M, T.RGFormat); s.unpackAlignment = 1; s.wrapT = T.RepeatWrapping; s.magFilter = T.LinearFilter; s.minFilter = T.LinearMipmapLinearFilter; s.generateMipmaps = true; s.needsUpdate = true; U.uBeds.value = s;
  }
  const COMMON = `
  uniform vec3 uSun,uSunC,uTop,uHor,uAmb,uJets[3]; uniform float uFog,uNight,uTime; uniform sampler2D uNoise;
  uniform sampler2D uSkyT; uniform float uHaze;
  // the sky, scattered once per sun position into a table: across = turn away from the sun, up = height above the horizon
  vec3 skyCol(vec3 d){ float u=acos(clamp(dot(normalize(d.xz+1e-5),normalize(uSun.xz+1e-5)),-1.,1.))/3.14159, v=sqrt(asin(clamp(d.y,0.,1.))/1.5708); return texture2D(uSkyT,vec2(u,v)).rgb; }
  // only for the mirrored view: the main view marches through the air instead (air.js)
  vec3 haze(vec3 c,vec3 p){ if(uHaze<.5) return c; vec3 v=p-cameraPosition; float d=length(v); v/=d; return mix(c,skyCol(v),1.-exp(-pow(d*uFog,1.5))); }
  float jetShade(vec3 p){ float s=1.; for(int i=0;i<3;i++){ vec3 v=uJets[i]-p; float t=max(dot(v,uSun),0.); float r=length(v-uSun*t); s=min(s,mix(1.,smoothstep(3.,9.+t*.02,r),1./(1.+t*.004))); } return s; }
  float sunVis(vec2 hz){ float tn=uSun.y/max(abs(uSun.x),.05); float h=uSun.x>0.?hz.x:hz.y; return smoothstep(-.1,.14,tn-h); }`;
  const END = `\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n`;
  const mat = (v, f, o) => new T.ShaderMaterial(Object.assign({ uniforms: U, vertexShader: v, fragmentShader: COMMON + f }, o));

  // ---------- physically based surfaces ----------
  // One sun drives everything. It is shadowed by two maps (a sharp one around the jets, a wide one for the valley)
  // that hand over to each other, so each pixel is only ever lit once. Ambient light comes from the environment map.
  const LIGHTS = (() => {
    let c = T.ShaderChunk.lights_fragment_begin; const at = c.indexOf('directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap'), end = c.indexOf(';', at) + 1;
    c = c.slice(0, at) + `if( receiveShadow && sunW[ i ] > .001 && sMask > .001 ) directLight.color *= mix( getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ), 1., sunF[ i ] );\n directLight.color *= sunW[ i ] * sMask;` + c.slice(end);
    return `float sunW[2], sunF[2]; sunW[0]=0.; sunW[1]=1.; sunF[0]=0.; sunF[1]=0.;
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
      vec2 e0=abs(vDirectionalShadowCoord[0].xy-.5)*2., e1=abs(vDirectionalShadowCoord[1].xy-.5)*2.;
      sunW[0]=1.-smoothstep(.8,.96,max(e0.x,e0.y)); sunW[1]=1.-sunW[0]; sunF[1]=smoothstep(.8,.97,max(e1.x,e1.y));
    #endif\n` + c;
  })();
  function pbr({ vert = '', vmain = '', frag = '', surface, uniforms = {}, key, opts = {} }) {
    const m = new T.MeshStandardMaterial(opts);
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vN;\n' + vert).replace('#include <begin_vertex>', `#include <begin_vertex>\n vec3 nrm=normal; ${vmain}\n{ vec4 w=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n w=instanceMatrix*w; nrm=mat3(instanceMatrix)*nrm;\n#endif\n vP=(modelMatrix*w).xyz; vN=mat3(modelMatrix)*nrm; }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}\nvarying vec3 vP,vN;\n${frag}`)
        // a surface sets: col, rough, metal, ao, sMask (sun reaching it past the mountains) and N (world normal)
        .replace('#include <map_fragment>', `vec3 col=vec3(.5), N=normalize(vN)*(gl_FrontFacing?1.:-1.); float rough=.8, metal=0., ao=1., sMask=1., bumpH=0.; vec3 glowC=vec3(0.);\n{ ${surface} }\n diffuseColor.rgb=col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metal; { vec3 u=dFdx(N), v=dFdy(N); roughnessFactor=sqrt(rough*rough+min(.8*(dot(u,u)+dot(v,v)),.35)); } // rougher where bumps are too small to see, so they cannot sparkle')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(N,0.)).xyz);\n#ifdef BUMPY\n normal=bumped(normal,bumpH);\n#endif')
        .replace('#include <lights_fragment_begin>', LIGHTS).replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao;')
        .replace('#include <lights_fragment_maps>', T.ShaderChunk.lights_fragment_maps.replace(/radiance \+= getIBLRadiance\( geometryViewDir, geometryNormal, material.roughness \);/, 'if(material.roughness<.55) $& else radiance+=iblIrradiance*RECIPROCAL_PI; // dry, rough ground has no mirror image to look up'))
        .replace('#include <opaque_fragment>', 'outgoingLight=haze(outgoingLight+glowC,vP);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => key; return m;
  }
  // Rock seen from three sides (triplanar) at three sizes, plus strata that follow the height
  const ROCK = `uniform sampler2D uRockT,uBeds; uniform float uDetail; uniform vec3 uRock,uRock2; uniform float uStrata;
  vec4 tri(vec3 p,vec3 w,vec3 dx,vec3 dy,float s){ vec4 r=vec4(0.);
    if(w.x>0.){ vec3 t=textureGrad(uRockT,p.zy*s,dx.zy*s,dy.zy*s).rgb; r+=w.x*vec4(0.,t.y*2.-1.,t.x*2.-1.,t.z); }
    if(w.y>0.){ vec3 t=textureGrad(uRockT,p.xz*s,dx.xz*s,dy.xz*s).rgb; r+=w.y*vec4(t.x*2.-1.,0.,t.y*2.-1.,t.z); }
    if(w.z>0.){ vec3 t=textureGrad(uRockT,p.xy*s,dx.xy*s,dy.xy*s).rgb; r+=w.z*vec4(t.x*2.-1.,t.y*2.-1.,0.,t.z); } return r; }
  // out: colour, bump direction, height 0..1
  void rock(vec3 p,vec3 n,vec3 dx,vec3 dy,float warp,out vec3 c,out vec3 bump,out float hgt){
    vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; w=max(w-.1,0.); dx*=.75; dy*=.75; // a touch sharper, in place of costly filtering
     w/=w.x+w.y+w.z;
    // each size is only read while it is big enough on screen to be seen
    float far=distance(p,cameraPosition)/uDetail, f1=1.-smoothstep(350.,700.,far), f2=1.-smoothstep(1800.,3200.,far); vec4 s=vec4(0.,0.,0.,.5), m=s;
    if(f1>0.) s=mix(s,tri(p,w,dx,dy,455./4096.),f1); if(f2>0.) m=mix(m,tri(p.yzx,w.yzx,dx.yzx,dy.yzx,87./4096.).zxyw,f2); vec4 l=tri(p,w,dx,dy,19./4096.);
    hgt=s.w*.3+m.w*.38+l.w*.32; bump=s.xyz*.75+m.xyz*.85+l.xyz*.7;
    float y=p.y+warp; vec2 bd=textureGrad(uBeds,vec2(.5,y/3360.),vec2(0.,dx.y/3360.),vec2(0.,dy.y/3360.)).rg; float b=bd.x; bump.y+=(bd.y*2.-1.004)*(1.2+uStrata)*(1.-abs(n.y));
    c=mix(uRock,uRock2,clamp(mix(hgt*1.3-.15,b,.58+.34*uStrata),0.,1.)); c*=.42+1.12*hgt; c*=1.-.14*smoothstep(.3,.1,b); }`;

  const terrainMat = pbr({ key: 'terrain', uniforms: {},
    vert: 'attribute vec2 hz; attribute vec4 mp; varying vec2 vH; varying vec4 vM;', vmain: 'vH=hz; vM=mp;',
    frag: ROCK + `uniform sampler2D uMap,uGroundT; uniform vec3 uGrass,uGrass2,uSand,uTree; uniform float uSnow,uTrees; varying vec2 vH; varying vec4 vM;`,
    surface: `
    vec4 md=texture2D(uMap,vM.xy); vec2 mg=(md.xy-.5)*3.2; float wall=smoothstep(15.,70.,abs(vM.x-.5)*8192.); N=normalize(vN);
    N=normalize(mix(N,normalize(vec3(-mg.x*vM.z,1.,mg.y-mg.x*vM.w)),wall)); float hollow=mix(1.,smoothstep(.12,.62,md.z),wall);
    vec3 dx=dFdx(vP), dy=dFdy(vP); vec4 a=texture2D(uNoise,vP.xz/1024.), b=texture2D(uNoise,vP.xz/128.);
    vec3 g1=vec3(.5), g2=g1; float near=1.-smoothstep(400.,900.,distance(vP,cameraPosition)/uDetail);
    if(near>0.){ g1=mix(g1,textureGrad(uGroundT,vP.xz*(683./4096.),dx.xz*(683./4096.),dy.xz*(683./4096.)).rgb,near); g2=mix(g2,textureGrad(uGroundT,vP.zx*(97./4096.),dx.zx*(97./4096.),dy.zx*(97./4096.)).rgb,near); }
    float slope=1.-N.y, broken=(a.r-.5)*.12+(b.r-.5)*.16;
    // grass holds on gentle ground only: patchy from about 33 degrees, gone by 45
    float bare=max(smoothstep(.15,.25,slope+broken),smoothstep(.24,.3,slope));
    vec3 rc=vec3(.2),rb=vec3(0.); float rh=.5; if(bare>.004||vP.y<9.) rock(vP,N,dx,dy,(a.r-.5)*80.+(b.r-.5)*10.,rc,rb,rh);
    bare=clamp(bare+(rh-.5)*2.*bare*(1.-bare)*2.,0.,1.);
    float gl=g1.b*.55+g2.b*.45; vec3 grass=mix(uGrass,uGrass2,smoothstep(.36,.64,a.r*.6+b.r*.4)); grass*=.5+.95*gl;
    float wood=uTrees*smoothstep(.46,.54,a.g*.5+b.r*.5)*smoothstep(12.,40.,vP.y)*(1.-smoothstep(330.,470.,vP.y)); grass=mix(grass,uTree*.8,wood*.6);
    vec3 gb=vec3(g1.r*2.-1.,0.,g1.g*2.-1.)*.55+vec3(g2.g*2.-1.,0.,g2.r*2.-1.)*.4;
    col=mix(grass,rc,bare); rough=mix(.93,.86-.2*rh,bare); vec3 bump=mix(gb,rb,bare);
    // dry gravel above the river, then dark wet stone at the waterline
    float edge=vP.y+(b.r-.5)*3.+(rh-.5)*1.6, gravel=1.-smoothstep(3.8,6.,edge), wet=1.-smoothstep(1.3,2.5,edge);
    col=mix(col,uSand*(.4+1.*rh),gravel); bump=mix(bump,rb,gravel); rough=mix(rough,.85,gravel);
    col=mix(col,mix(uRock,vec3(.1,.12,.13),.6)*(.12+.45*rh),wet); rough=mix(rough,.16+.22*rh,wet); col*=mix(.45,1.,smoothstep(-6.,.3,vP.y));
    // snow lies high up, and slides off anything steep
    float sn=smoothstep(uSnow-50.,uSnow+80.,vP.y+(b.r-.5)*150.+(a.r-.5)*150.)*(1.-smoothstep(.17,.27,slope+(rh-.5)*.12))*(1.-smoothstep(.27,.3,slope))*(1.-gravel);
    col=mix(col,vec3(.8,.85,.9)*(.86+.2*gl),sn); rough=mix(rough,.55,sn); bump=mix(bump,gb*.5,sn);
    vec2 sk=vH*vH/(1.+vH*vH)*step(0.,vH); ao=(1.-.42*(sk.x+sk.y))*(.45+.55*hollow)*mix(1.,.55+.6*rh,bare*(1.-sn));
    N=normalize(N+bump*.8); sMask=sunVis(vH);` });

  const treeMat = pbr({ key: 'tree', opts: { side: T.DoubleSide },
    vert: 'uniform float uTrees; attribute vec2 hz; varying vec2 vH; varying float vR,vY;',
    vmain: 'transformed.xz*=1.; transformed.y*=step(.01,uTrees); vH=hz; vY=position.y; vR=fract(instanceMatrix[3].x*.37+instanceMatrix[3].z*.73); vR=mix(vR,1.-vR,step(.5,fract(vR*7.)));',
    frag: 'uniform vec3 uTree,uTree2; uniform float uFrost; varying vec2 vH; varying float vR,vY;',
    surface: 'N=normalize(vN); col=mix(uTree,uTree2,vR*vR)*(.6+.75*vY); col=mix(col,vec3(.8,.86,.92),uFrost*smoothstep(.25,.75,vY+vR*.3-.15)); rough=.9; ao=.45+.5*vY; sMask=sunVis(vH);' });
  const solidMat = pbr({ key: 'solid', opts: { side: T.DoubleSide }, vert: 'attribute vec3 color; varying vec3 vC;', vmain: 'vC=color;', frag: 'varying vec3 vC;',
    surface: 'float g=texture2D(uNoise,vec2(vP.x+vP.z,vP.y*1.7)/64.).r; col=vC*(.75+.5*g); rough=.5+.3*g;' });
  const archMat = pbr({ key: 'arch', opts: { side: T.DoubleSide }, frag: ROCK, surface: 'vec3 rb; float rh; vec4 a=texture2D(uNoise,vP.xz/1024.); rock(vP,N,dFdx(vP),dFdy(vP),(a.r-.5)*80.,col,rb,rh); N=normalize(N+rb*.8); rough=.86-.2*rh; ao=.55+.6*rh;' });

  // ---------- the river: 72 waves ----------
  // Each wave has its own length and direction and travels at the speed gravity gives that length:
  // w = sqrt(g k tanh(k depth)). Lengths are chosen to fit two square tiles, so the sum can be worked out
  // once per frame into a texture (height, slope x, slope z, crest sharpness) and then read anywhere.
  const Sea = (() => {
    const SIZES = [4096 / 33, 4096 / 221], PER = 36, r = rng(4242), waves = [];
    SIZES.forEach((L, t) => { const lo = t ? .55 : 5.5, hi = t ? 5 : 62; for (let i = 0; i < PER; i++) {
      const len = hi * Math.pow(lo / hi, (i + r() * .8) / PER), ang = 1.57 + (r() + r() + r() - 1.5) * 1.5; let nx = Math.round(Math.cos(ang) * L / len), nz = Math.round(Math.sin(ang) * L / len); if (!nx && !nz) nz = 1;
      const k = 6.28318 / L * Math.hypot(nx, nz), l = 6.28318 / k; waves.push({ t, nx, nz, k, w: Math.sqrt(9.81 * k * Math.tanh(k * 7)), a: (t ? .0085 : .0068) * Math.pow(l, .86) * (.7 + .6 * r()), p: r() * 6.283 }); } });
    const N = 256, rt = SIZES.map(() => new T.WebGLRenderTarget(N, N, { type: T.HalfFloatType, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: 4 }));
    const quad = f => ({ m: new T.ShaderMaterial(Object.assign({ vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }', depthTest: false, depthWrite: false }, f)) });
    const mats = SIZES.map((L, t) => quad({ uniforms: { W: { value: waves.filter(w => w.t === t).map(w => new T.Vector4(w.nx * 6.28318, w.nz * 6.28318, 0, w.a)) }, L: { value: L } }, fragmentShader: `varying vec2 q; uniform vec4 W[${PER}]; uniform float L; void main(){ vec4 o=vec4(0.); for(int i=0;i<${PER};i++){ vec4 w=W[i]; float p=dot(w.xy,q)-w.z, s=sin(p), c=cos(p); o+=w.a*vec4(c,-s*w.xy/L,c*dot(w.xy,w.xy)/(L*L)); } gl_FragColor=o; }` }).m);
    // Wake: a patch of real rippling water that travels with you. x height, y last height, z foam
    const WN = 512, WS = 384, wk = [0, 1].map(() => new T.WebGLRenderTarget(WN, WN, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }));
    const wake = quad({ uniforms: { P: { value: null }, off: { value: new T.Vector2() }, J: { value: [0, 1, 2].map(() => new T.Vector4()) }, K: { value: [0, 1, 2].map(() => new T.Vector4()) }, c2: { value: .1 }, dt: { value: .016 } }, fragmentShader: `varying vec2 q; uniform sampler2D P; uniform vec2 off; uniform vec4 J[3],K[3]; uniform float c2,dt;
      void main(){ vec2 u=q+off, e=vec2(1./${WN}.,0.); vec4 o=vec4(0.); if(u.x>.004&&u.y>.004&&u.x<.996&&u.y<.996){ o=texture2D(P,u); float l=texture2D(P,u+e).x+texture2D(P,u-e).x+texture2D(P,u+e.yx).x+texture2D(P,u-e.yx).x-4.*o.x; float h=o.x+(o.x-o.y)*(1.-.9*dt)+l*c2; o=vec4(h*(1.-.35*dt),o.x,o.z*(1.-.75*dt)+min(max(l-.12,0.)*.9,.5)*dt,0.); }
        for(int i=0;i<3;i++) if(K[i].x>0.){ vec2 p=(q-.5)*${WS}., a=J[i].xy, b=J[i].zw-a; float t=clamp(dot(p-a,b)/max(dot(b,b),.001),0.,1.), d=length(p-a-b*t); float g=exp(-d*d/20.), r=exp(-(d-5.)*(d-5.)/5.); o.x+=K[i].x*(r*.7-g)*min(dt*22.,1.); o.z=min(1.3,o.z+K[i].x*(g*.3+r*.8)*dt*5.); }
        float m=max(abs(q.x-.5),abs(q.y-.5)); o*=1.-smoothstep(.46,.5,m); gl_FragColor=clamp(o,-4.,4.); }` }).m;
    const cam = new T.Camera(), sc = new T.Scene(), tri = new T.Mesh(new T.PlaneGeometry(2, 2)); tri.frustumCulled = false; sc.add(tri);
    const draw = (ren, m, target) => { tri.material = m; ren.setRenderTarget(target); ren.render(sc, cam); };
    const u = { uW0: { value: rt[0].texture }, uW1: { value: rt[1].texture }, uWake: { value: wk[0].texture }, uWakeAt: { value: new T.Vector2() }, uMirror: { value: null }, uMirrorM: { value: new T.Matrix4() } };
    let flip = 0, ax = 0, az = 0; const last = [];
    function step(ren, t, dt, jets, x, z) { // jets: [{x, z, low}], low 0..1 is how hard each one blows on the water
      const auto = ren.shadowMap.autoUpdate; ren.shadowMap.autoUpdate = false;
      mats.forEach((m, i) => { waves.filter(w => w.t === i).forEach((w, n) => { m.uniforms.W.value[n].z = (w.w * t + w.p) % 6.28318; }); draw(ren, m, rt[i]); });
      if (dt > 0) { const c = WS / WN, nx = Math.round(x / c) * c, nz = Math.round((z - 50) / c) * c, w = wake.uniforms; w.off.value.set((nx - ax) / WS, (nz - az) / WS); ax = nx; az = nz; w.dt.value = Math.min(dt, .04); w.c2.value = Math.min(.24, (7 * dt / c) ** 2 + .02);
        jets.forEach((j, i) => { const p = last[i], far = !p || Math.hypot(p.x - j.x, p.z - j.z) > 40; w.J.value[i].set((far ? j.x : p.x) - ax, (far ? j.z : p.z) - az, j.x - ax, j.z - az); w.K.value[i].x = j.low; last[i] = { x: j.x, z: j.z }; });
        w.P.value = wk[flip].texture; flip ^= 1; draw(ren, wake, wk[flip]); u.uWake.value = wk[flip].texture; }
      u.uWakeAt.value.set(ax - org.x, az - org.z); ren.setRenderTarget(null); ren.shadowMap.autoUpdate = auto;
    }
    return { u, step, waves, draw, quad };
  })();
  const WATER = Object.assign({}, U, Sea.u);
  const waterMat = new T.ShaderMaterial({ uniforms: WATER, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, depthWrite: true,
    vertexShader: `attribute vec2 hz; uniform sampler2D uW0; uniform mat4 uMirrorM; varying vec3 vP; varying vec4 vS; varying vec2 vH; varying float vBed;
  void main(){ vec4 w=modelMatrix*vec4(position,1.); vBed=w.y; float deep=smoothstep(-.3,-4.,vBed); w.y=textureLod(uW0,w.xz*(33./4096.),3.).x*deep; vP=w.xyz; vH=hz; vS=uMirrorM*vec4(w.x,0.,w.z,1.); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: COMMON + `
  uniform sampler2D uW0,uW1,uWake,uMirror,uGroundT; uniform vec3 uWater,uSand; uniform vec2 uWakeAt; varying vec3 vP; varying vec4 vS; varying vec2 vH; varying float vBed;
  void main(){ vec3 v=vP-cameraPosition; float dist=length(v); v/=dist; vec2 p=vP.xz;
    float gust=.65+.7*texture2D(uNoise,p/1024.+uTime*.0015).r, depth=max(-vBed,0.), calm=smoothstep(0.,2.6,depth);
    vec4 a=texture2D(uW0,p*(33./4096.)), b=texture2D(uW1,p*(221./4096.)); b*=1.-smoothstep(250.,1100.,dist)*.75;
    vec2 s=(a.yz+b.yz)*gust*mix(.35,1.,calm); float crest=(a.w+b.w*.05)*gust;
    // ripples and foam left by low jets
    vec2 k=(p-uWakeAt)/384.+.5; vec3 wk=vec3(0.); if(k.x>0.&&k.y>0.&&k.x<1.&&k.y<1.){ vec2 e=vec2(1./512.,0.); vec4 w=texture2D(uWake,k); wk=vec3(texture2D(uWake,k+e).x-texture2D(uWake,k-e).x,texture2D(uWake,k+e.yx).x-texture2D(uWake,k-e.yx).x,w.z); s+=clamp(wk.xy*.65,-.8,.8); }
    vec3 N=normalize(vec3(-s.x,1.,-s.y)); float nv=max(dot(-v,N),.02);
    float sun=sunVis(vH)*jetShade(vP), F=.02+.98*pow(1.-nv,5.);
    // the mirrored scene, pushed about by the wave slopes
    vec2 m=vS.xy/vS.w+s*vec2(.055,.11)*clamp(60./dist+.35,0.,1.3); vec3 ref=texture2D(uMirror,clamp(m,.002,.998)).rgb;
    vec3 h=normalize(uSun-v); float rough=.045+.09*smoothstep(80.,1500.,dist), a2=rough*rough, nh=max(dot(N,h),0.), dd=nh*nh*(a2-1.)+1.; vec3 glint=uSunC*min(a2/(3.14*dd*dd),30.)*.25*(.02+.98*pow(1.-max(dot(-v,h),0.),5.))*max(dot(N,uSun),0.)*3.14*sun;
    // light dies off with depth, red first: sand, then turquoise, then deep green-blue
    float path=depth*(1.+.6/max(nv,.25)); vec3 T=exp(-path*vec3(.62,.16,.13)); vec3 light=uAmb*.9+uSunC*.42*max(uSun.y,.12)*sun*3.;
    vec3 turq=mix(uWater,vec3(.03,.42,.40),.62); vec3 body=mix(turq*.62,uWater*.42,smoothstep(1.5,8.,depth))*(1.-T)*light; body+=turq*max(a.x,0.)*.35*light*calm*pow(max(dot(v,uSun),0.),3.);
    float caust=texture2D(uW1,p*(221./4096.)*.8).w; body+=T*uSand*light*max(caust,0.)*.10*sun*smoothstep(.1,1.2,depth);
    // foam: laps up the shore in time with the swell, breaks on sharp crests, churns in the wake
    float f1=texture2D(uGroundT,p/7.3+uTime*vec2(.012,.02)).b, f2=texture2D(uGroundT,p/2.9-uTime*vec2(.02,.013)).b, lace=smoothstep(.34,.72,f1*.6+f2*.4);
    float lap=max(.12,.6+a.x*.8+.3*sin(uTime*.7+p.x*.05+p.y*.031)), shore=(1.-smoothstep(lap*.45,lap*1.5+.25,depth))*step(-.6,depth); shore=max(shore*lace*1.15,.55*shore*smoothstep(.35,.0,abs(depth-lap*.5)));
    float cap=smoothstep(.27,.5,crest)*calm*smoothstep(.3,.6,f1*.6+f2*.4)*(1.-smoothstep(500.,1400.,dist)*.6), churn=smoothstep(.72,1.15,wk.z*.8+f1*.6+f2*.45)*.9;
    float foam=clamp(shore+cap*.8+churn,0.,1.); vec3 fc=vec3(.8,.85,.87)*(uSunC*.55*max(uSun.y+.12,.1)*sun*2.+uAmb*.95);
    vec3 col=ref*F+glint*(1.-foam)+body*(1.-F); float alpha=1.-dot(T,vec3(.3,.4,.3))*(1.-F); col=mix(col,fc,foam); alpha=mix(alpha,1.,foam); alpha*=smoothstep(0.,.12,depth+foam*.1); col*=smoothstep(0.,.12,depth+foam*.1);
    gl_FragColor=vec4(mix(col,haze(col/max(alpha,.001),vP)*alpha,1.),alpha);${END}}` });

  const skyMat = mat(`varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`, `
  precision highp sampler3D; varying vec3 vD; uniform vec2 uDrift; uniform sampler3D uCloudT; uniform float uEnv; uniform vec3 uGrass;
  void main(){ vec3 d=normalize(vD); vec3 c=skyCol(d); float s=dot(d,uSun);
    c+=uSunC*smoothstep(.99985,.99992,s)*mix(7.,2.,uNight)*(1.-uEnv)*step(0.,d.y);
    float k=0.; if(uHaze>.5&&d.y>.03){ vec3 q=(cameraPosition+d*(1750.-cameraPosition.y)/d.y+vec3(uDrift.x,0.,uDrift.y)*4200.)/4200.; k=smoothstep(.55,.85,textureLod(uCloudT,q,1.).r)*smoothstep(.03,.2,d.y)*.8; c=mix(c,uAmb*.8+uSunC*(.25+.35*pow(max(s,0.),6.)),k); }
    if(d.y>0.){ vec2 g=d.xz/(1.+d.y)*170., f=fract(g)-.5; vec4 h=texture2D(uNoise,(floor(g)+.5)/256.); c+=uNight*(1.-k)*step(.982,h.b)*smoothstep(.3,.0,length(f))*vec3(.8,.9,1.)*(h.g+.3)*smoothstep(.0,.3,d.y); }
    // as an environment map: no sun disc (the sun is its own light) and sunlit ground below the horizon
    if(uEnv>.5) c=mix(c*.75+uAmb*.25,mix(vec3(dot(uGrass,vec3(.33))),uGrass,.45)*.8*(uSunC*max(uSun.y,0.)*.4+uAmb*.6),smoothstep(.04,-.12,d.y))*(1.+1.3*(1.-smoothstep(.1,.5,uSun.y))); // a low sun leaves the valleys to the light of the sky
    gl_FragColor=vec4(c,1.);${END}}`, { side: T.BackSide, depthWrite: false });
  skyMat.uniforms = Object.assign({ uDrift: { value: new T.Vector2() } }, U);

  // ---------- terrain strips ----------
  const LEN = 400, NR = 36, NX = 217, AHEAD = 19, uX = new Float64Array(NX);
  for (let i = 0; i < NX; i++) { const t = i / (NX - 1) * 2 - 1; uX[i] = 4300 * (.18 * t + .82 * t * t * t); }
  const index = (() => { const a = new Uint32Array((NX - 1) * NR * 6); let o = 0; for (let j = 0; j < NR; j++) for (let i = 0; i < NX - 1; i++) { const p = j * NX + i, q = p + NX; a.set([p, p + 1, q, p + 1, q + 1, q], o); o += 6; } return new T.BufferAttribute(a, 1); })();
  // the river reuses the middle columns of each terrain strip, whose heights tell it how deep it is
  const riverIndex = (() => { const a = [], lo = uX.findIndex(u => u > -270), hi = NX - 1 - lo; for (let j = 0; j < NR; j++) for (let i = lo; i < hi; i++) { const p = j * NX + i, q = p + NX; a.push(p, p + 1, q, p + 1, q + 1, q); } return new T.BufferAttribute(new Uint32Array(a), 1); })();
  const treeGeo = (() => { const p = [], n = [], S = 6; [[0, .62, .3], [.32, 1, .21]].forEach(([y0, y1, r]) => { for (let i = 0; i < S; i++) { const a = i / S * 6.283, b = (i + 1) / S * 6.283; p.push(Math.cos(a) * r, y0, Math.sin(a) * r, 0, y1, 0, Math.cos(b) * r, y0, Math.sin(b) * r); for (const q of [a, (a + b) / 2, b]) n.push(Math.cos(q) * .85, .5, Math.sin(q) * .85); } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); return g; })();
  let edits = 0; const scene = new T.Scene(), org = { x: 0, z: 0 }, chunks = new Map(), pool = [], TREES = 1000;
  const sky = new T.Mesh(new T.SphereGeometry(10, 32, 20), skyMat); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
  const hb = new Float64Array(NX * (NR + 3)), vb = new Float64Array(NX * (NR + 3)), cb = new Float64Array(NR + 3);
  function make() {
    const g = new T.BufferGeometry(), n = NX * (NR + 1); g.setIndex(index);
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('hz', new T.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('mp', new T.BufferAttribute(new Float32Array(n * 4), 4));
    const m = new T.Mesh(g, terrainMat); m.receiveShadow = true; m.layers.enable(2); const tg = treeGeo.clone(); tg.setAttribute('hz', new T.InstancedBufferAttribute(new Float32Array(TREES * 2), 2));
    const t = new T.InstancedMesh(tg, treeMat, TREES); t.frustumCulled = false; t.receiveShadow = true; m.add(t);
    const wg = new T.BufferGeometry(); wg.setIndex(riverIndex); wg.setAttribute('position', g.attributes.position); wg.setAttribute('hz', g.attributes.hz); wg.boundingSphere = new T.Sphere(new T.Vector3(0, 0, -LEN / 2), 700); const w = new T.Mesh(wg, waterMat); w.layers.set(1); w.renderOrder = 1; m.add(w); return { m, t };
  }
  function build(k) {
    const c = pool.pop() || make(), z0 = -k * LEN, dz = LEN / NR, P = c.m.geometry.attributes.position.array, N = c.m.geometry.attributes.normal.array, Z = c.m.geometry.attributes.hz.array, Mp = c.m.geometry.attributes.mp.array, y0 = ((k * LEN / MC + mapOff) % ML + ML) % ML;
    c.ox = Math.round(cx(z0)); c.oz = z0; c.k = k;
    for (let j = 0; j < NR + 3; j++) { const R = row(z0 - (j - 1) * dz); cb[j] = R.c; for (let i = 0; i < NX; i++) { hb[j * NX + i] = Hr(R.c + uX[i], R); vb[j * NX + i] = mapV(R.c + uX[i], R); } }
    let lo = 1e9, hi = -1e9;
    for (let j = 0; j <= NR; j++) {
      const J = (j + 1) * NX, sx = cb[j + 2] - cb[j];
      for (let i = 0; i < NX; i++) {
        const o = (j * NX + i) * 3, h = hb[J + i], a = Math.max(i - 1, 0), b = Math.min(i + 1, NX - 1);
        P[o] = cb[j + 1] + uX[i] - c.ox; P[o + 1] = h; P[o + 2] = -j * dz; if (h < lo) lo = h; if (h > hi) hi = h;
        const gx = (hb[J + b] - hb[J + a]) / (uX[b] - uX[a]), gz = (hb[J + NX + i] - hb[J - NX + i] - gx * sx) / (-2 * dz), q = 1 / Math.sqrt(gx * gx + gz * gz + 1);
        N[o] = -gx * q; N[o + 1] = q; N[o + 2] = -gz * q;
        // where this vertex sits on the baked map, and how the map is bent there
        const vx = (vb[J + b] - vb[J + a]) / (uX[b] - uX[a]), m4 = (j * NX + i) * 4; Mp[m4] = (vb[J + i] * flip / MC + MW / 2 + .5) / MW; Mp[m4 + 1] = (y0 + j * dz / MC + .5) / ML; Mp[m4 + 2] = vx * flip; Mp[m4 + 3] = (vb[J + NX + i] - vb[J - NX + i] - vx * sx) / (-2 * dz) * flip;
        // horizon slope to each side lets the shader cast mountain shadows for any sun height
        let r = -1, l = -1; for (let m = i + 2; m < NX; m += m - i > 32 ? 4 : m - i > 10 ? 2 : 1) { const s = (hb[J + m] - h) / (uX[m] - uX[i]); if (s > r) r = s; } for (let m = i - 2; m >= 0; m -= i - m > 32 ? 4 : i - m > 10 ? 2 : 1) { const s = (hb[J + m] - h) / (uX[i] - uX[m]); if (s > l) l = s; }
        Z[(j * NX + i) * 2] = r; Z[(j * NX + i) * 2 + 1] = l;
      }
    }
    const A = c.m.geometry.attributes; A.position.needsUpdate = A.normal.needsUpdate = A.hz.needsUpdate = A.mp.needsUpdate = true;
    c.m.geometry.boundingSphere = new T.Sphere(new T.Vector3(0, (lo + hi) / 2, -LEN / 2), 4700);
    const r = rng(seed + k * 131), M = c.t.instanceMatrix.array, Q = c.t.geometry.attributes.hz.array; let n = 0;
    for (let tr = 0; tr < 6500 && n < TREES; tr++) {
      const f = r(), t = (f * 2 - 1) * .62, fi = (t + 1) / 2 * (NX - 1), i = fi | 0, fu = fi - i, fj = r() * NR, j = Math.min(fj | 0, NR - 1), v = fj - j, p = j * NX + i, dens = r(), s0 = r(), rot = r() * 6.28;
      if (N[p * 3 + 1] < .74) continue;
      const mixv = (a, st, of) => lerp(lerp(a[p * st + of], a[(p + 1) * st + of], fu), lerp(a[(p + NX) * st + of], a[(p + NX + 1) * st + of], fu), v);
      const y = mixv(P, 3, 1); if (y < 6.5 || y > 470) continue;
      const x = mixv(P, 3, 0), z = mixv(P, 3, 2);
      if (noise((x + c.ox) / 130, (z + z0) / 130) + .25 * ss(10, 60, y) < dens * .9 - .22) continue;
      const S = (11 + 15 * s0 * s0 + 4 * dens) * (1 - .45 * ss(300, 470, y)), W = S * (.85 + .3 * dens), co = Math.cos(rot) * W, si = Math.sin(rot) * W, o = n * 16;
      M[o] = co; M[o + 1] = 0; M[o + 2] = -si; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = S; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = si; M[o + 9] = 0; M[o + 10] = co; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y - 1; M[o + 14] = z; M[o + 15] = 1;
      Q[n * 2] = Z[p * 2]; Q[n * 2 + 1] = Z[p * 2 + 1]; n++;
    }
    c.t.count = n; c.t.instanceMatrix.needsUpdate = c.t.geometry.attributes.hz.needsUpdate = true;
    chunks.set(k, c); scene.add(c.m); place(c); edits++;
  }
  const place = c => c.m.position.set(c.ox - org.x, 0, c.oz - org.z);

  // ---------- landmarks ----------
  const marks = new Map();
  function paint(g, col) { const c = new T.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; }
  function box(list, x, y, z, w, h, d, col, rz = 0) { const m = new T.Mesh(paint(new T.BoxGeometry(w, h, d), col), solidMat); m.castShadow = m.receiveShadow = true; m.position.set(x, y, z); m.rotation.z = rz; list.add(m); }
  function buildMark(m) {
    const g = new T.Group(); m.x = cx(m.z); m.g = g; g.rotation.y = Math.atan(dcx(m.z));
    if (m.kind === 'arch') {
      const R = m.R = 165, tube = m.tube = 34, t = new T.TorusGeometry(R, tube, 18, 72, Math.PI * 1.16), p = t.attributes.position; t.rotateZ(-Math.PI * .08);
      const col = new Float32Array(p.count * 3), A = U.uRock.value, B = U.uRock2.value;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(y, x), ox = Math.cos(a) * R, oy = Math.sin(a) * R; const f = 1 + .32 * noise(x / 38 + m.i * 5, y / 38 + z / 47) + .12 * noise(x / 13, y / 13 + z / 11) + .35 * Math.abs(Math.cos(a)) ; p.setXYZ(i, ox + (x - ox) * f, (oy + (y - oy) * f) * .98, z * f * 1.15); const k = clamp(.5 + noise(y / 24, x / 170) * .7, 0, 1); col[i * 3] = lerp(A.r, B.r, k); col[i * 3 + 1] = lerp(A.g, B.g, k); col[i * 3 + 2] = lerp(A.b, B.b, k); }
      t.setAttribute('color', new T.BufferAttribute(col, 3)); t.computeVertexNormals(); const q = new T.Mesh(t, archMat); q.castShadow = q.receiveShadow = true; g.add(q); g.position.y = m.y = 12;
    } else if (m.kind === 'bridge') {
      const D = m.D = 178, c = '#b5432c', half = 270, arc = x => 30 + 138 * (1 - (x / half) ** 2); box(g, 0, D, 0, 1560, 5, 20, '#7d7a72'); 
      for (const s of [-8.5, 8.5]) { box(g, 0, D + 6, s, 1560, 1.2, 1, c); box(g, 0, D - 5, s, 1560, 6, 1.6, c);
        for (let i = 0; i < 18; i++) { const a = -half + i * 30, b = a + 30, ya = arc(a), yb = arc(b), l = Math.hypot(30, yb - ya); box(g, a + 15, (ya + yb) / 2, s, l + 1, 7, 3, c, Math.atan2(yb - ya, 30)); if (i && ya < D - 14) box(g, a, (ya + D) / 2, s, 2.2, D - ya, 2.2, c); } }
    } else {
      m.b = []; const cols = [['#d8432f', '#f4ead6'], ['#f0a92e', '#fff3da'], ['#2f7fae', '#f2f2ea'], ['#7a3f78', '#f3c46b'], ['#2b8f7b', '#f6eccf'], ['#e8694a', '#ffe1a8']];
      for (let i = 0; i < 8; i++) {
        const e = new T.Group(), pts = []; for (let a = 0; a <= 16; a++) { const t = a / 16, th = t * Math.PI * .9; pts.push(new T.Vector2(Math.max(.5, Math.sin(th) * 13), 13 * Math.cos(th) * (th > 1.57 ? 1.35 : 1))); }
        const b = new T.LatheGeometry(pts, 24), n = b.attributes.position.count, c = new Float32Array(n * 3), [A, B] = cols[i % 6].map(q => new T.Color(q)); for (let q = 0; q < n; q++) ((q / 17 | 0) % 4 < 2 ? A : B).toArray(c, q * 3);
        b.setAttribute('color', new T.BufferAttribute(c, 3)); { const q = new T.Mesh(b, solidMat); q.castShadow = q.receiveShadow = true; e.add(q); } box(e, 0, -23.5, 0, 4, 3.4, 4, '#6b4526');
        const side = i % 2 ? 1 : -1, z = (i - 3.5) * 110, wz = m.z + z, x = side * (75 + m.r() * 90), wx = cx(wz) + x; e.position.set(wx - m.x, Math.max(H(wx, wz) + 55, 60 + m.r() * 120), z); e.userData = { y: e.position.y, p: m.r() * 6, s: side, k: 0, x: e.position.x }; g.add(e); m.b.push(e);
      }
      g.rotation.y = 0;
    }
    g.position.set(m.x - org.x, g.position.y, m.z - org.z); scene.add(g); marks.set(m.i, m);
  }
  const freeMark = m => { scene.remove(m.g); m.g.traverse(o => o.geometry && o.geometry.dispose()); marks.delete(m.i); };
  function hitMark(x, y, z) { // true if a point touches solid parts
    const m = markNear(z), M = m && marks.get(m.i); if (!M || M.kind === 'balloons') return false;
    const a = Math.atan(dcx(M.z)), dx = x - M.x, dz = z - M.z, lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a);
    if (M.kind === 'arch') return Math.hypot(Math.hypot(lx, y - 12) - M.R, lz * .85) < M.tube * 1.05;
    return Math.abs(lz) < 13 && (Math.abs(y - M.D) < 9 || Math.abs(lx) < 270 && Math.abs(y - (30 + 138 * (1 - (lx / 270) ** 2))) < 7);
  }

  // how much sun reaches a point in the air past the mountains, 0..1
  function sunAt(x, y, z) { const s = U.uSun.value; let m = 1; for (const d of [40, 90, 160, 260, 400, 600, 900, 1300, 1800, 2500]) m = Math.min(m, .5 + (y + s.y * d - H(x + s.x * d, z + s.z * d)) / (16 + d * .1)); return clamp(m, 0, 1); }

  // ---------- streaming ----------
  function rebase() { for (const c of chunks.values()) place(c); for (const m of marks.values()) m.g.position.set(m.x - org.x, m.g.position.y, m.z - org.z); }
  function update(x, z, max, t, dt) {
    const ox = Math.round(x / 4096) * 4096, oz = Math.round(z / 4096) * 4096; if (ox !== org.x || oz !== org.z) { org.x = ox; org.z = oz; rebase(); }
    const k0 = Math.floor(-z / LEN) - 2; let left = 0;
    for (const [k, c] of chunks) if (k < k0 || k > k0 + AHEAD + 4) { scene.remove(c.m); chunks.delete(k); pool.push(c); }
    for (let k = k0; k <= k0 + AHEAD + 2; k++) if (!chunks.has(k)) { if (max-- > 0) build(k); else left++; }
    for (const c of chunks.values()) c.t.visible = U.uTrees.value > .01 && c.k < k0 + 14, c.t.castShadow = c.k < k0 + 6;
    const i0 = Math.floor(-z / STEP - .62 - .2); for (const m of [...marks.values()]) if (m.i < i0 || m.i > i0 + 3) freeMark(m);
    for (let i = Math.max(0, i0); i <= i0 + 3; i++) if (!marks.has(i) && -mark(i).z + z < 8200) buildMark(mark(i));
    for (const m of marks.values()) if (m.b) for (const b of m.b) { const u = b.userData, near = Math.exp(-(((m.x + b.position.x - x) / 60) ** 2 + ((m.z + b.position.z - z) / 60) ** 2)); u.k = Math.max(u.k * Math.exp(-dt * .5), near); b.position.y = u.y + Math.sin(t * .4 + u.p) * 3; b.position.x = u.x + u.s * u.k * 26; b.rotation.z = -u.s * u.k * .35 + Math.sin(t * .5 + u.p) * .02; }
    U.uTime.value = t % 3600; skyMat.uniforms.uDrift.value.set(t * .0006 % 1, t * .0011 % 1);
    return left;
  }
  function reset(s) { for (const [k, c] of chunks) { scene.remove(c.m); pool.push(c); } chunks.clear(); for (const m of [...marks.values()]) freeMark(m); setSeed(s); }

  // ---------- time of day and scenery ----------
  const C = h => new T.Color(h), V = (x, y, z) => new T.Vector3(x, y, z).normalize();
  // Sun directions through the day; y is the sine of its height. Sunset, where the game starts, is ten degrees.
  const at = (x, z, deg) => { const l = Math.hypot(x, z), e = deg * Math.PI / 180; return V(x / l * Math.cos(e), Math.sin(e), z / l * Math.cos(e)); };
  // One round of the clock: 0 dawn, 1 noon, 2 sunset, 3 dusk, 4 night, 5 dawn again. Between the marked moments everything
  // follows smooth curves without corners. The sun sinks and fades out, and only then does the moon come up from the same place.
  //            time  direction  height  night
  const CLOCK = [[0, 45, 12, 0], [1, 65.6, 57, 0], [2, -13.9, 10, 0], [3, -17.5, 3.2, .22], [3.5, -21, 1.5, .5], [4, -34.7, 38, 1], [4.5, 8, 1.5, .5], [4.8, 30, 4.5, .12]], DAY = 5, CN = CLOCK.length;
  const knot = i => { const k = CLOCK[(i % CN + CN) % CN]; return [k[0] + DAY * Math.floor(i / CN), k[1], k[2], k[3]]; };
  const rise = (i, c) => { const a = knot(i - 1), b = knot(i), d = knot(i + 1), h0 = b[0] - a[0], h1 = d[0] - b[0], s0 = (b[c] - a[c]) / h0, s1 = (d[c] - b[c]) / h1; return s0 * s1 <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / s0 + (h1 + 2 * h0) / s1); };
  function clockAt(t, c) { t = (t % DAY + DAY) % DAY; let i = 0; while (knot(i + 1)[0] <= t) i++; const a = knot(i), b = knot(i + 1), h = b[0] - a[0], f = (t - a[0]) / h, g = f * f, q = g * f; return (2 * q - 3 * g + 1) * a[c] + (q - 2 * g + f) * h * rise(i, c) + (3 * g - 2 * q) * b[c] + (q - g) * h * rise(i + 1, c); }
  // Air: how strongly it scatters red, green and blue. Rayleigh (air molecules) and Mie (haze) thin out with height; ozone only absorbs.
  const AIR = { R: [.0058, .0135, .0331], M: .0060, O: [.00065, .00188, .000085], HR: 8, HM: 1.2, planet: 6360, top: 6440 };
  function sunThrough(y) { // colour of sunlight after crossing the air at this height of the sun
    const c = [0, 0, 0], r = AIR.planet + .3, L = -r * y + Math.sqrt(r * r * y * y - r * r + AIR.top ** 2); let a = 0, m = 0, o = 0;
    for (let i = 0; i < 40; i++) { const f = (i + .5) / 40, t = L * f * f, dt = L * 2 * f / 40, h = Math.sqrt(r * r + t * t + 2 * r * t * y) - AIR.planet; a += Math.exp(-h / AIR.HR) * dt; m += Math.exp(-h / AIR.HM) * dt; o += Math.max(0, 1 - Math.abs(h - 25) / 15) * dt; }
    return c.map((_, i) => Math.exp(-(AIR.R[i] * a + AIR.M * 1.11 * m + AIR.O[i] * o)));
  }
  let lastT = -1;
  function setTime(t) {
    if (t === lastT) return; lastT = t; const az = clockAt(t, 1) * Math.PI / 180, el = clockAt(t, 2) * Math.PI / 180, n = U.uNight.value = clockAt(t, 3);
    U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); const s = sunThrough(U.uSun.value.y), day = 1 - ss(.24, .66, n), moon = ss(.45, .95, n), blue = ss(.24, .55, n) * (1 - ss(.55, 1, n)), // the blue hour, between sun and moon
       g = [.32, .5, .85];
    U.uSkyI.value.set(...g.map((c, k) => 15 * day + (.12 + .5 * c) * 1.5 * n * n + [3.2, 5.4, 9][k] * blue)); U.uSunC.value.setRGB(...s.map((c, k) => c * 4.3 * day + [.26, .39, .72][k] * moon));
    // light from the sky itself: blue from overhead, warmer as the sun sinks
    const low = 1 - ss(.05, .5, U.uSun.value.y); U.uMist.value = lerp(.22, 1, low); U.uExp.value = lerp(lerp(.95, 1.3, low), 1.5, n); U.uAmb.value.setRGB(...[.30, .46, .74].map((c, k) => (c * lerp(1, .5, low) + s[k] * .16 * low) * day + [.045, .085, .19][k] * n + [.1, .15, .25][k] * blue)); U.uHor.value.setRGB(...[.62, .74, .9].map((c, k) => lerp(c, s[k] * .9 + .1, low) * day + [.02, .04, .09][k] * n + [.08, .12, .2][k] * blue));
  }
  const SCENES = {
    Summer: { uGrass: '#5f8a34', uGrass2: '#8ba046', uRock: '#6f706c', uRock2: '#a09a8e', uSand: '#b3a583', uTree: '#264f2c', uTree2: '#4c7a33', uWater: '#0f6a70', uSnow: 660, uStrata: .15, uTrees: 1, uFrost: 0 },
    Autumn: { uGrass: '#94823a', uGrass2: '#b98f3c', uRock: '#6a645e', uRock2: '#9c8f80', uSand: '#a8977a', uTree: '#a5481c', uTree2: '#e0a02c', uWater: '#17505c', uSnow: 740, uStrata: .15, uTrees: 1, uFrost: 0 },
    Winter: { uGrass: '#a9b6bd', uGrass2: '#d6dfe5', uRock: '#4f5963', uRock2: '#87919a', uSand: '#b7c1c8', uTree: '#24443c', uTree2: '#3d5f50', uWater: '#1c5570', uSnow: 45, uStrata: .1, uTrees: 1, uFrost: .85 },
    Desert: { uGrass: '#c98d57', uGrass2: '#d9a76c', uRock: '#a34a2a', uRock2: '#e39a62', uSand: '#e2bd8a', uTree: '#5c6b3a', uTree2: '#7d8748', uWater: '#1f8a83', uSnow: 5000, uStrata: .9, uTrees: 0, uFrost: 0 }
  };
  function setScene(name) { const s = SCENES[name] || SCENES.Summer; for (const k in s) { const v = U[k]; if (typeof s[k] === 'string') v.value.set(s[k]); else v.value = s[k]; } for (const m of [...marks.values()]) if (m.kind === 'arch') freeMark(m); }

  return { Sea, AIR, COMMON, chunks, get seedNow() { return seed; }, get edits() { return edits; }, SUN: 2.6, pbr, sunAt, load, foot, across, T, U, scene, sky, org, H, cx, dcx, row, gate, markNear, hitMark, update, reset, setTime, setScene, SCENES, clamp, lerp, ss, noise, total: AHEAD + 3 };
})();
