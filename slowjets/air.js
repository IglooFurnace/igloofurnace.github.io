// Everything between the scene and the screen: the sky, the air, the clouds and the film finish.
// The scene is drawn into a high-range image with depth. The passes here read that and add to it.
const Air = !World ? null : (() => {
  const { T, U, scene, org, Sea, AIR, COMMON, clamp } = World, { quad, draw } = Sea;
  const HDR = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false };
  let ren, W = 4, Hh = 4;
  const opt = { vol: .5, fogSteps: 20, blur: !matchMedia('(prefers-reduced-motion: reduce)').matches };

  // ---------- timing: every pass runs through here, so each can be measured on its own ----------
  let measuring = null;
  function pass(name, fn) { if (!measuring) return fn(); measuring(name, fn); }

  // ---------- the sky: Rayleigh and Mie scattering ----------
  // Light is followed from the sun through the air to each point of a ray and on to the eye.
  const skyRT = new T.WebGLRenderTarget(256, 128, HDR); U.uSkyT.value = skyRT.texture;
  const f = v => v.toFixed(6), skyM = quad({ uniforms: { uSun: U.uSun, uSkyI: U.uSkyI }, fragmentShader: `varying vec2 q; uniform vec3 uSun,uSkyI;
    const vec3 bR=vec3(${AIR.R.map(f)}), bO=vec3(${AIR.O.map(f)}); const float bM=${f(AIR.M)}, P=${AIR.planet}., A=${AIR.top}.;
    float exitAt(vec3 o,vec3 d){ float b=dot(o,d); return -b+sqrt(max(b*b-dot(o,o)+A*A,0.)); }
    vec3 dens(float h){ return vec3(exp(-h/${f(AIR.HR)}),exp(-h/${f(AIR.HM)}),max(0.,1.-abs(h-25.)/15.)); }
    vec3 thru(vec3 o){ return exp(-(bR*o.x+bM*1.11*o.y+bO*o.z)); }
    vec3 toSun(vec3 p,vec3 s){ float L=exitAt(p,s); vec3 o=vec3(0.); for(int i=0;i<10;i++){ float a=(float(i)+.5)/10., t=L*a*a; o+=dens(length(p+s*t)-P)*L*2.*a/10.; } return thru(o); }
    void main(){ float az=q.x*3.14159, el=max(q.y*q.y*1.5708,.0015); vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az)), s=vec3(sqrt(1.-uSun.y*uSun.y),uSun.y,0.), o=vec3(0.,P+.3,0.);
      float L=exitAt(o,d), mu=dot(d,s), g=.78, phR=.0597*(1.+mu*mu), phM=.1194*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5)); vec3 od=vec3(0.), sum=vec3(0.);
      for(int i=0;i<40;i++){ float a=(float(i)+.5)/40., t=L*a*a, dt=L*2.*a/40.; vec3 p=o+d*t, n=dens(length(p)-P)*dt; od+=n*.5; vec3 T=thru(od), S=toSun(p,s); od+=n*.5;
        sum+=T*(S*(bR*n.x*phR+bM*n.y*phM)+(S*.5+.5*sqrt(S))*(bR*n.x+bM*n.y)*.0265); } // the last part stands in for light scattered more than once
      gl_FragColor=vec4(sum*uSkyI,1.); }` }).m;
  let skyKey = '';

  // ---------- which air the mountains leave in shadow ----------
  // From above: for every spot, the height at which the sun clears the mountains. One lookup then answers
  // "does a mountain block the sun here?" for any point in the air.
  const SH = 512, SPAN = 10240, shRT = [0, 1].map(() => new T.WebGLRenderTarget(SH, SH, Object.assign({}, HDR, { depthBuffer: true })));
  const shU = { uShade: { value: null }, uShadeAt: { value: new T.Vector2() } }, SHADE = `uniform sampler2D uShade; uniform vec2 uShadeAt;
    float sunAir(vec3 p){ vec2 k=(p.xz-uShadeAt)/${SPAN}.+.5; if(k.x<0.||k.y<0.||k.x>1.||k.y>1.) return 1.; float h=textureLod(uShade,k,0.).r; return smoothstep(-14.,22.,p.y-h); }`;
  const top = new T.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 1, 9000); top.layers.set(2);
  const topM = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uShadeAt: shU.uShadeAt }, vertexShader: `uniform vec2 uShadeAt; varying float h; void main(){ vec4 w=modelMatrix*vec4(position,1.); h=w.y; gl_Position=vec4((w.xz-uShadeAt)/${SPAN / 2}.,-h/4000.,1.); }`, fragmentShader: 'varying float h; void main(){ gl_FragColor=vec4(h,0.,0.,1.); }' });
  const castM = quad({ uniforms: { P: { value: null }, o: { value: new T.Vector3() } }, fragmentShader: 'varying vec2 q; uniform sampler2D P; uniform vec3 o; void main(){ vec2 u=q+o.xy; float h=texture2D(P,q).r; if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.) h=max(h,texture2D(P,u).r-o.z); gl_FragColor=vec4(h,0.,0.,1.); }' }).m;
  let shKey = '', shX = 0, shZ = 0; const clear = new T.Color();
  function mountains(x, z) {
    const sn = SPAN / SH * 16, s = U.uSun.value, X = Math.round(x / sn) * sn, Z = Math.round((z - 3700) / sn) * sn, key = [X, Z, World.edits, s.x.toFixed(3), s.y.toFixed(3)].join();
    if (key !== shKey) { shKey = key; shX = X; shZ = Z; shU.uShadeAt.value.set(X - org.x, Z - org.z); top.position.set(X - org.x, 5000, Z - org.z); top.up.set(0, 0, -1); top.lookAt(top.position.x, 0, top.position.z);
      ren.getClearColor(clear); const a = ren.getClearAlpha(), su = ren.shadowMap.autoUpdate; ren.shadowMap.autoUpdate = false; ren.setClearColor(0, 1); scene.overrideMaterial = topM; ren.setRenderTarget(shRT[0]); ren.clear(); ren.render(scene, top); scene.overrideMaterial = null; ren.setClearColor(clear, a);
      const flat = Math.hypot(s.x, s.z), rise = s.y / flat; let c = 0; // look twice as far each time: 9 steps cover 10 km
      for (let i = 0; i < 9; i++) { const d = SPAN / SH * 2 ** i; castM.uniforms.o.value.set(s.x / flat * d / SPAN, s.z / flat * d / SPAN, d * rise); castM.uniforms.P.value = shRT[c].texture; c ^= 1; draw(ren, castM, shRT[c]); }
      shU.uShade.value = shRT[c].texture; ren.setRenderTarget(null); ren.shadowMap.autoUpdate = su;
    }
    shU.uShadeAt.value.set(shX - org.x, shZ - org.z);
  }

  // ---------- the picture and its depth ----------
  const main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) });
  const view = { uDepth: { value: main.depthTexture }, uF: { value: new T.Vector3() }, uR: { value: new T.Vector3() }, uUp: { value: new T.Vector3() }, uCam: { value: new T.Vector3() }, uNF: { value: new T.Vector2() } };
  const VIEW = `precision highp sampler2D; uniform sampler2D uDepth; uniform vec3 uF,uR,uUp,uCam; uniform vec2 uNF;
    float depthAt(vec2 k){ float d=textureLod(uDepth,k,0.).r; return d>=.99999?1e6:uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
    vec3 rayAt(vec2 k){ return uF+uR*(k.x*2.-1.)+uUp*(k.y*2.-1.); }
    float bayer(vec2 p){ ivec2 i=ivec2(p)&3; int a=i.x^i.y; return (float(((a&1)<<3)|((i.y&1)<<2)|((a&2))|((i.y&2)>>1))+.5)/16.; }`;
  const volU = Object.assign({}, U, view, shU);

  // ---------- the air between the camera and every pixel ----------
  const fogRT = new T.WebGLRenderTarget(4, 4, HDR), tmpRT = new T.WebGLRenderTarget(4, 4, HDR);
  const fogM = quad({ uniforms: volU, defines: { STEPS: opt.fogSteps }, fragmentShader: VIEW + COMMON.replace('cameraPosition', 'uCam') + SHADE + `varying vec2 q; uniform float uMist;
    void main(){ vec3 r=rayAt(q); float l=length(r), z=depthAt(q), far=z*l; r/=l; float end=min(far,8600.), j=bayer(gl_FragCoord.xy); vec3 sky=skyCol(r), sum=vec3(0.); float T=1., was=0., pd=0.;
      // sunlit air glows with the colour of the sky in that direction; shaded air keeps only what the open sky sends into it
      vec3 shade=sky*vec3(.30,.36,.46)+uAmb*.05;
      for(int i=0;i<STEPS;i++){ float a=(float(i)+j)/float(STEPS), t=end*pow(a,1.7), b=min(end,end*pow((float(i)+1.)/float(STEPS),1.7)); vec3 p=uCam+r*t;
        float haze=(pow(b*uFog,1.5)-pow(was*uFog,1.5))*exp(-max(p.y,0.)/1500.);
        float n=texture2D(uNoise,p.xz/1500.+uTime*.0009).r, mist=(b-was)*.00042*uMist*exp(-max(p.y,0.)/75.)*smoothstep(.2,.75,n)*2.; was=b;
        float od=haze+mist, k=1.-exp(-od), lit=mix(sunAir(p),1.,smoothstep(4500.,8000.,t)); sum+=T*k*mix(shade,sky,lit); T*=1.-k; }
      float gone=smoothstep(6200.,8000.,far)*step(z,9e5); sum+=T*gone*sky; T*=1.-gone; gl_FragColor=vec4(sum,T); }` }).m;
  // the march starts at 16 different offsets in every 4x4 block; averaging that block removes the pattern
  const blurM = quad({ uniforms: Object.assign({ P: { value: null }, px: { value: new T.Vector2() } }, view), fragmentShader: VIEW + `varying vec2 q; uniform sampler2D P; uniform vec2 px;
    void main(){ float z=depthAt(q), w=0.; vec4 s=vec4(0.); for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){ vec2 k=q+vec2(x,y)*px; float d=depthAt(k), g=1./(.002+abs(1./d-1./z)*min(d,z)); g=min(g,20.); s+=texture2D(P,k)*g; w+=g; } gl_FragColor=s/w; }` }).m;

  // ---------- clouds, marched through a baked 3D noise ----------
  const LO = 1250, HI = 1800, STEPZ = 1900, PN = 256, PZ = 8; // path table: one entry per 8 m of valley and jet
  const path = new Float32Array(PN * 3 * 4), born = new Float64Array(PN * 3).fill(-99), pathT = new T.DataTexture(path, PN, 3, T.RGBAFormat, T.FloatType), pathW = new Float64Array(PN * 6), was = [null, null, null];
  const clU = { uAt: { value: [0, 1, 2].map(() => new T.Vector4(0, 0, 0, 0)) }, uSize: { value: [0, 1, 2].map(() => new T.Vector3(1, 1, 1)) }, uOff: { value: new T.Vector3() }, uPath: { value: pathT }, uPathZ: { value: 0 } };
  const cloudRT = new T.WebGLRenderTarget(4, 4, HDR);
  const cloudM = quad({ uniforms: Object.assign({}, volU, clU), fragmentShader: `precision highp sampler3D;` + VIEW + COMMON.replace('cameraPosition', 'uCam') + SHADE + `varying vec2 q;
    uniform sampler3D uCloudT; uniform vec4 uAt[3]; uniform vec3 uSize[3],uOff; uniform sampler2D uPath; uniform float uPathZ;
    float hg(float m,float g){ return .0796*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5); }
    // --- broken layer above the peaks
    float layer(vec3 p,float lod){ float h=(p.y-${LO}.)/${HI - LO}.; if(h<=0.||h>=1.) return 0.; vec3 w=p+uOff; w.xz+=uTime*vec2(6.,3.);
      float n=textureLod(uCloudT,w/vec3(6144.,3072.,6144.),lod).r, big=textureLod(uCloudT,vec3(w.x/12288.,.3,w.z/12288.),0.).r; float top=mix(.45,1.,big), prof=smoothstep(0.,.1,h)*smoothstep(top,top*.4,h);
      float d=n*prof-(.60-.22*(big-.5)); if(d<=0.) return 0.; float e=textureLod(uCloudT,w/768.,lod).g; return clamp(d*3.2-(1.-e)*.42*(1.-clamp(d*2.6,0.,1.)),0.,1.); }
    // --- separate clouds in the valley, and the tunnels that jets have pushed through them
    float hole(vec3 p,out float rim){ float u=-(p.z+uPathZ)/${PZ}., i=floor(u), f=u-i; float keep=1.; rim=0.;
      for(int j=0;j<3;j++){ vec4 a=texelFetch(uPath,ivec2(int(i)&${PN - 1},j),0), b=texelFetch(uPath,ivec2((int(i)+1)&${PN - 1},j),0); if(a.w>12.||b.w>12.) continue;
        vec4 m=mix(a,b,f); vec2 s=(b.xy-a.xy)/${PZ}.; float d=length(p.xy-m.xy)/sqrt(1.+dot(s,s)), r=9.+15.*(1.-exp(-m.w*1.8)), on=1.-smoothstep(5.,12.,m.w);
        keep*=1.-on*(1.-smoothstep(r*.7,r*1.05,d)); rim+=on*exp(-pow((d-r*1.3)/(r*.25),2.))*1.1; } return keep; }
    float puff(vec3 p,int i,float lod){ vec3 l=(p-uAt[i].xyz)/uSize[i]; l.y*=l.y<0.?1.5:1.; float r=dot(l,l); if(r>1.) return 0.; vec3 w=p+uOff; float n=textureLod(uCloudT,w/vec3(256.,192.,256.),lod).r;
      float d=n-(.34+.8*r); if(d<=0.) return 0.; float e=textureLod(uCloudT,w/64.,lod).g; d=clamp(d*3.2-(1.-e)*.75*(1.-clamp(d*1.6,0.,1.)),0.,1.); if(d<=0.) return 0.; float rim, k=hole(p,rim); return d*k*(1.+rim); }
    // sunlight that gets to a point through the cloud, scattered on towards the eye. Three terms stand in for many bounces;
    // the strongly forward first one is what makes thin edges near the sun glow
    vec3 lightOf(float tau,float mu,float h,float d,float lit,vec3 sky,float roof){ float a=exp(-tau)*(hg(mu,.82)*.62+hg(mu,-.18)*.38)+.42*exp(-tau*.38)*hg(mu,.42)+.22*exp(-tau*.12)*.0796; a*=mix(1.,1.-exp(-d*7.),.45*(1.-max(mu,0.)));
      return uSunC*min(a,.75)*9.*lit+(uAmb*mix(.35,.9,h)+sky*.22+uHor*.05)*mix(.5,1.,exp(-roof*1.6)); }
    void main(){ vec3 r=rayAt(q); float len=length(r), far=depthAt(q)*len; r/=len; float mu=dot(r,uSun), j=bayer(gl_FragCoord.xy); vec3 sky=skyCol(r), c=vec3(0.); float T=1.;
      for(int i=0;i<3;i++){ if(uAt[i].w<.5) continue; vec3 o=(uCam-uAt[i].xyz)/uSize[i], d=r/uSize[i]; float A=dot(d,d), B=dot(o,d), D=B*B-A*(dot(o,o)-1.); if(D<=0.) continue; D=sqrt(D); float t0=max(0.,(-B-D)/A), t1=min(far,(-B+D)/A); if(t1<=t0) continue;
        float dt=(t1-t0)/float(NEAR), lod=clamp(log2(t0/500.),0.,2.); vec3 s=vec3(0.); float K=1., fade=exp(-pow(t0*uFog,1.5));
        for(int n=0;n<NEAR;n++){ vec3 p=uCam+r*(t0+dt*(float(n)+j)); float den=puff(p,i,lod); if(den<.004) continue; float tau=0., st=5.; vec3 l=p; for(int m=0;m<4;m++){ l+=uSun*st; tau+=puff(l,i,lod+.7)*st*.045; l+=uSun*st*.4; st*=1.9; }
          float k=1.-exp(-den*.026*dt); s+=K*k*lightOf(tau,mu,clamp((p.y-uAt[i].y)/uSize[i].y*.5+.5,0.,1.),den,sunAir(p),sky,puff(p+vec3(0.,16.,0.),i,lod+.7)); K*=1.-k; if(K<.02) break; }
        c+=T*mix(sky*(1.-K),s,fade); T*=K; }
      if(abs(r.y)>.012){ float a=(${LO}.-uCam.y)/r.y, b=(${HI}.-uCam.y)/r.y, t0=max(0.,min(a,b)), t1=min(min(far,max(a,b)),t0+5200.); if(t1>t0&&t0<16000.){ float dt=(t1-t0)/float(FAR), lod=clamp(log2(t0/5000.),0.,2.); vec3 s=vec3(0.); float K=1.;
        for(int n=0;n<FAR;n++){ vec3 p=uCam+r*(t0+dt*(float(n)+j)); float den=layer(p,lod); if(den<.004) continue; float tau=0., st=26.; vec3 l=p; for(int m=0;m<4;m++){ l+=uSun*st; tau+=layer(l,lod+1.)*st*.018; l+=uSun*st*.5; st*=2.; }
          float k=1.-exp(-den*.011*dt); s+=K*k*lightOf(tau,mu,(p.y-${LO}.)/${HI - LO}.,den,1.,sky,den); K*=1.-k; if(K<.02) break; }
        float fade=exp(-pow(t0/10500.,2.))*smoothstep(.012,.05,abs(r.y)); K=mix(1.,K,smoothstep(16000.,9000.,t0)); c+=T*mix(sky*(1.-K),s*smoothstep(16000.,9000.,t0),fade); T*=K; } }
      gl_FragColor=vec4(c,T); }`, defines: { NEAR: 20, FAR: 20 } }).m;
  function clouds(all, t) {
    const me = all[0], w = v => ((v % 6144) + 6144) % 6144; clU.uOff.value.set(w(org.x), 0, w(org.z)); clU.uPathZ.value = org.z % (PN * PZ);
    const k0 = Math.floor((-me.z - 260) / STEPZ); for (let i = 0; i < 3; i++) { const k = k0 + i, c = cloudAt(k), o = clU.uAt.value[i]; if (c) { o.set(c.x - org.x, c.y, c.z - org.z, 1); clU.uSize.value[i].set(c.a, c.b, c.c); } else o.w = 0; }
    // write down where each jet has been
    all.forEach((a, j) => { const u = -a.z / PZ, p = was[j], n = Math.floor(u); if (p && u > p.u && u - p.u < 40) for (let i = Math.floor(p.u) + 1; i <= n; i++) { const f = (i - p.u) / (u - p.u), e = j * PN + (i & PN - 1); pathW[e * 2] = p.x + (a.x - p.x) * f; pathW[e * 2 + 1] = p.y + (a.y - p.y) * f; born[e] = t; } else if (p && (u < p.u - 1 || u - p.u >= 40)) born.fill(-99, j * PN, j * PN + PN); was[j] = { u, x: a.x, y: a.y };
      const e = j * PN + (n + 1 & PN - 1); pathW[e * 2] = a.x; pathW[e * 2 + 1] = a.y; born[e] = t; for (let i = 2; i < 40; i++) born[j * PN + (n + i & PN - 1)] = -99; });
    for (let e = 0; e < PN * 3; e++) { path[e * 4] = pathW[e * 2] - org.x; path[e * 4 + 1] = pathW[e * 2 + 1]; path[e * 4 + 3] = Math.min(99, t - born[e]); } pathT.needsUpdate = true;
  }
  const h1 = n => { const s = Math.sin(n * 127.1 + World.seedNow * .37) * 43758.5453; return s - Math.floor(s); };
  const spots = new Map();
  function cloudAt(k) { // one on the flight path about every two kilometres, but never over a landmark
    if (k < 0) return null; const id = World.seedNow + '_' + k; if (spots.has(id)) return spots.get(id); if (spots.size > 40) spots.clear();
    let z = 0, best = -1; // of a few places, take the one the evening sun shines on best
    for (let i = 0; i < 7; i++) { const c = -(k + .15 + .1 * i + .08 * h1(k + i)) * STEPZ, m = World.markNear(c), x = World.cx(c); if (c > -900 || m && Math.abs(m.z - c) < (m.kind === 'balloons' ? 700 : 520)) continue;
      let lit = 1; for (let d = 100; d < 5000; d *= 1.35) lit = Math.min(lit, clamp(.5 + (125 + d * .176 - World.H(x - d * .24, c - d * .97)) / 90, 0, 1)); if (lit > best) { best = lit; z = c; } }
    const c = best < 0 ? null : { x: World.cx(z) + (h1(k + 50) - .5) * 80, y: 84 + 44 * h1(k + 90), z, a: 125 + 45 * h1(k + 130), b: 52 + 16 * h1(k + 170), c: 150 + 70 * h1(k + 210) }; spots.set(id, c); return c;
  }

  // ---------- film: movement ----------
  // How far every pixel moved since the last frame: from depth for the world, from their own motion for the jets
  const velRT = new T.WebGLRenderTarget(4, 4, Object.assign({}, HDR, { minFilter: T.NearestFilter, magFilter: T.NearestFilter })), blurRT = new T.WebGLRenderTarget(4, 4, HDR), sumRT = new T.WebGLRenderTarget(4, 4, HDR);
  const prevVP = new T.Matrix4(), nowVP = new T.Matrix4(), shift = new T.Matrix4(); let prevOrg = null, hasPrev = false; const uPrev = { value: new T.Matrix4() };
  const velM = quad({ uniforms: Object.assign({ uPrev }, view), fragmentShader: VIEW + 'varying vec2 q; uniform mat4 uPrev; void main(){ float z=min(depthAt(q),60000.); vec4 p=uPrev*vec4(uCam+rayAt(q)*z,1.); gl_FragColor=vec4(q-(p.xy/p.w*.5+.5),z,1.); }' }).m;
  const jetScene = new T.Scene(), ghosts = [];
  function ghost(mesh) { const m = new T.ShaderMaterial({ side: T.DoubleSide, depthTest: false, depthWrite: false, uniforms: Object.assign({ uPrev, uWas: { value: new T.Matrix4() }, uPx: { value: new T.Vector2() } }, view), vertexShader: 'uniform mat4 uPrev,uWas; varying vec4 a,b; void main(){ a=projectionMatrix*modelViewMatrix*vec4(position,1.); b=uPrev*uWas*vec4(position,1.); gl_Position=a; }', fragmentShader: VIEW + 'varying vec4 a,b; uniform vec2 uPx; void main(){ if(a.w>depthAt(gl_FragCoord.xy*uPx)*1.03+.3) discard; gl_FragColor=vec4((a.xy/a.w-b.xy/b.w)*.5,a.w,1.); }' });
    const g = new T.Mesh(mesh.children[0].geometry, m); g.matrixAutoUpdate = false; g.frustumCulled = false; jetScene.add(g); ghosts.push({ g, m, mesh, was: new T.Matrix4() }); }
  const moveM = quad({ uniforms: { C: { value: null }, V: { value: velRT.texture }, uAmt: { value: .5 }, uSizeP: { value: new T.Vector2() } }, fragmentShader: `varying vec2 q; uniform sampler2D C,V; uniform float uAmt; uniform vec2 uSizeP;
    void main(){ vec3 v=texture2D(V,q).xyz; vec2 m=v.xy*uAmt; float l=length(m*uSizeP), cap=uSizeP.y*.03; if(l>cap) m*=cap/l; vec3 here=texture2D(C,q).rgb; if(l<.6){ gl_FragColor=vec4(here,1.); return; }
      float j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))), w=1.; vec3 s=here;
      for(int i=0;i<8;i++){ vec2 k=q+m*((float(i)+j)/8.-.5); vec3 o=texture2D(V,k).xyz; float g=1.-step(o.z,v.z*.85)*step(length(o.xy),length(v.xy)*.4); // something nearer that keeps still must not smear
        s+=texture2D(C,k).rgb*g; w+=g; } gl_FragColor=vec4(s/w,1.); }` }).m;
  const addM = quad({ uniforms: { C: { value: null }, k: { value: 1 } }, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, fragmentShader: 'varying vec2 q; uniform sampler2D C; uniform float k; void main(){ gl_FragColor=vec4(texture2D(C,q).rgb*k,1.); }' }).m;

  // ---------- film: glow around really bright things ----------
  const glow = [0, 1, 2, 3, 4].map(() => new T.WebGLRenderTarget(4, 4, HDR));
  const downM = quad({ uniforms: { C: { value: null }, px: { value: new T.Vector2() }, first: { value: 1 }, uExp: U.uExp }, fragmentShader: `varying vec2 q; uniform sampler2D C; uniform vec2 px; uniform float first,uExp;
    vec3 g(vec2 o){ vec3 c=min(texture2D(C,q+o*px).rgb,vec3(24.)); if(first>.5){ float l=max(c.r,max(c.g,c.b))*uExp; c*=max(l-3.2,0.)/max(l,.001)/(1.+l*.08); } return c; }
    void main(){ gl_FragColor=vec4((g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.25,1.); }` }).m;
  const upM = quad({ uniforms: { C: { value: null }, px: { value: new T.Vector2() } }, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, fragmentShader: 'varying vec2 q; uniform sampler2D C; uniform vec2 px; void main(){ vec3 s=texture2D(C,q).rgb*.25; for(int y=-1;y<2;y+=2) for(int x=-1;x<2;x+=2) s+=texture2D(C,q+vec2(x,y)*px*1.2).rgb*.1875; gl_FragColor=vec4(s,1.); }' }).m;
  function bloom(src) {
    let a = src; glow.forEach((t, i) => { downM.uniforms.C.value = a.texture; downM.uniforms.px.value.set(.5 / t.width, .5 / t.height); downM.uniforms.first.value = i ? 0 : 1; draw(ren, downM, t); a = t; });
    const ac = ren.autoClear; ren.autoClear = false; for (let i = 4; i > 0; i--) { upM.uniforms.C.value = glow[i].texture; upM.uniforms.px.value.set(1 / glow[i].width, 1 / glow[i].height); draw(ren, upM, glow[i - 1]); } ren.autoClear = ac;
  }

  // ---------- putting it together ----------
  const hdr = new T.WebGLRenderTarget(4, 4, HDR);
  const mixM = quad({ uniforms: Object.assign({ C: { value: main.texture }, F: { value: fogRT.texture }, K: { value: cloudRT.texture }, px: { value: new T.Vector2() } }, view), fragmentShader: VIEW + `varying vec2 q; uniform sampler2D C,F,K; uniform vec2 px;
    // a single invalid pixel would be spread by the glow and blur, so none may get past here
    bool bad(vec3 c){ return any(isnan(c))||any(isinf(c)); } vec3 clean(vec3 c){ return bad(c)?vec3(0.):clamp(c,0.,1000.); }
    vec3 picture(vec2 k){ vec3 c=texture2D(C,k).rgb; if(bad(c)) for(int i=1;i<9;i++){ c=texture2D(C,k+vec2(0.,float(i)*px.y)).rgb; if(!bad(c)) break; } return c; }
    void main(){ float z=depthAt(q), w=0.; vec4 s=vec4(0.), c=s; vec2 g=q/px-.5, i=floor(g), f=g-i; // blend the half-size air back in without smearing it over edges
      for(int y=0;y<2;y++) for(int x=0;x<2;x++){ vec2 o=vec2(x,y), k=(i+o+.5)*px; float d=depthAt(k), b=mix(1.-f.x,f.x,o.x)*mix(1.-f.y,f.y,o.y)+.001, e=b/(.01+abs(1./d-1./z)*min(d,z)); s+=texture2D(F,k)*e; c+=texture2D(K,k)*e; w+=e; } s/=w; c/=w;
      gl_FragColor=vec4(clean((picture(q)*s.a+s.rgb)*c.a+c.rgb),1.); }` }).m;
  // Last of all: glow, filmic curve, warm lights and blue shadows, vignette, colour fringes at the edges, grain
  const filmM = quad({ uniforms: { C: { value: null }, G: { value: glow[0].texture }, uExp: U.uExp, uSeed: { value: 0 }, uAsp: { value: 1 } }, fragmentShader: `varying vec2 q; uniform sampler2D C,G; uniform float uExp,uSeed,uAsp;
    vec3 aces(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
    void main(){ vec2 o=q-.5; float r=length(o*vec2(uAsp,1.))/length(vec2(uAsp,1.)*.5); vec2 f=o*.0045*smoothstep(.45,1.,r);
      vec3 c=vec3(texture2D(C,q+f).r,texture2D(C,q).g,texture2D(C,q-f).b)+texture2D(G,q).rgb*.16; c*=uExp;
      float l=max(c.r,max(c.g,c.b)); if(l>.9) c*=(.9+1.9*(1.-exp(-(l-.9)/2.6)))/l; // bright skies bend over gently, keeping their colour, instead of clipping
      c=aces(c/.68); c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
      l=dot(c,vec3(.3,.59,.11)); c+=vec3(-.012,.001,.032)*(1.-smoothstep(0.,.5,l)); c*=mix(vec3(1.),vec3(1.025,1.,.945),smoothstep(.4,.95,l)); c*=1.-.2*smoothstep(.5,1.05,r);
      vec3 n=fract(vec3(gl_FragCoord.xyx)*.1031+uSeed); n+=dot(n,n.yzx+33.33); float g=fract((n.x+n.y)*n.z), g2=fract((n.y+n.z)*n.x); c+=(g+g2-1.)*.022*(1.-.6*l); gl_FragColor=vec4(c*.985,1.); }` }).m;

  function init(r) { ren = r; }
  function size(w, h) { W = w | 0; Hh = h | 0; main.setSize(W, Hh); hdr.setSize(W, Hh); const v = [Math.ceil(W * opt.vol), Math.ceil(Hh * opt.vol)]; for (const t of [fogRT, tmpRT, cloudRT, velRT]) t.setSize(...v); blurRT.setSize(W, Hh); sumRT.setSize(W, Hh); glow.forEach((t, i) => t.setSize(Math.max(2, W >> i + 1), Math.max(2, Hh >> i + 1))); moveM.uniforms.uSizeP.value.set(W, Hh); hasPrev = false; blurM.uniforms.px.value.set(1 / v[0], 1 / v[1]); mixM.uniforms.px.value.set(1 / v[0], 1 / v[1]); }
  function sky() { const s = U.uSun.value, k = s.y.toFixed(4) + U.uSkyI.value.x.toFixed(4) + U.uSkyI.value.z.toFixed(4); if (k !== skyKey) { skyKey = k; const a = ren.shadowMap.autoUpdate; ren.shadowMap.autoUpdate = false; draw(ren, skyM, skyRT); ren.setRenderTarget(null); ren.shadowMap.autoUpdate = a; } }
  function look(cam) { const e = cam.matrixWorld.elements, t = Math.tan(cam.fov * Math.PI / 360) / cam.zoom; view.uR.value.set(e[0], e[1], e[2]).multiplyScalar(t * cam.aspect); view.uUp.value.set(e[4], e[5], e[6]).multiplyScalar(t); view.uF.value.set(-e[8], -e[9], -e[10]); view.uCam.value.setFromMatrixPosition(cam.matrixWorld); view.uNF.value.set(cam.near, cam.far); }
  // shot = { i, n }: picture i of n that are averaged into one recorded frame
  function frame(cam, dt, all, t, shot) {
    look(cam); const su = ren.shadowMap.autoUpdate; ren.shadowMap.autoUpdate = false; for (const a of all) if (!a.mesh.ghosted) { a.mesh.ghosted = true; ghost(a.mesh); }
    pass('Mountain shadows in the air', () => mountains(all[0].x, all[0].z)); clouds(all.slice(0, 3), t);
    pass('Scene (land, trees, jets, water)', () => { ren.setRenderTarget(main); ren.render(scene, cam); });
    pass('Air and light shafts', () => { draw(ren, fogM, tmpRT); blurM.uniforms.P.value = tmpRT.texture; draw(ren, blurM, fogRT); });
    pass('Clouds', () => { draw(ren, cloudM, tmpRT); blurM.uniforms.P.value = tmpRT.texture; draw(ren, blurM, cloudRT); });
    pass('Combine', () => draw(ren, mixM, hdr)); let out = hdr;
    // where everything was a frame ago, allowing for the origin having moved
    nowVP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); shift.makeTranslation(prevOrg ? org.x - prevOrg.x : 0, 0, prevOrg ? org.z - prevOrg.z : 0); uPrev.value.copy(prevVP).multiply(shift);
    if (opt.blur && !shot && hasPrev && dt > 0) pass('Motion blur', () => {
      draw(ren, velM, velRT); const ac = ren.autoClear; ren.autoClear = false; ren.setRenderTarget(velRT); for (const o of ghosts) { o.g.visible = o.mesh.visible; o.g.matrix.copy(o.mesh.matrixWorld); o.g.matrixWorld.copy(o.mesh.matrixWorld); o.m.uniforms.uWas.value.makeTranslation(prevOrg.x - org.x, 0, prevOrg.z - org.z).multiply(o.was); o.m.uniforms.uPx.value.set(1 / velRT.width, 1 / velRT.height); } ren.render(jetScene, cam); ren.autoClear = ac;
      moveM.uniforms.C.value = hdr.texture; draw(ren, moveM, blurRT); out = blurRT; });
    prevVP.copy(nowVP); prevOrg = { x: org.x, z: org.z }; hasPrev = true; for (const o of ghosts) o.was.copy(o.mesh.matrixWorld);
    if (shot) { const ac = ren.autoClear; ren.autoClear = false; if (shot.i === 0) { ren.setRenderTarget(sumRT); ren.setClearColor(0, 1); ren.clear(); } addM.uniforms.C.value = hdr.texture; addM.uniforms.k.value = 1 / shot.n; draw(ren, addM, sumRT); ren.autoClear = ac; out = sumRT; }
    if (!shot || shot.i === shot.n - 1) {
      pass('Bloom', () => bloom(out));
      pass('Film finish', () => { const u = filmM.uniforms; u.C.value = out.texture; u.uSeed.value = t * 7.13 % 1; u.uAsp.value = cam.aspect; draw(ren, filmM, null); });
    }
    ren.setRenderTarget(null); ren.shadowMap.autoUpdate = su;
  }
  return { init, size, sky, frame, opt, pass, main, hdr, cloudAt, cut() { hasPrev = false; }, get measure() { return measuring; }, set measure(m) { measuring = m; } };
})();
