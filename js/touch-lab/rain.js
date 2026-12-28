// Fire rain: a shell goes up from the hand, bursts, and hundreds of burning drops come down on threads of smoke.
// Where they land the ground flares white, and that light fills the smoke in the air.
// A drop's whole way is one formula (start, speed, air drag, fall), so its smoke thread is drawn without remembering anything.
(function (root) {
  const { HEAD, V, strip, CUBE } = TouchGL, { dice } = TouchSim, { Grip, Scene, side, settle } = TouchParts, { sin, cos, min, max, exp, floor, sqrt, hypot, abs } = Math;
  const DROPS = 1800, FLARES = 260, DRAG = 1.7, NX = 32, NY = 14, NZ = 32, CELLS = NX * NY * NZ, LOW = [-12, 0, -16], WIDE = [24, 9, 24], SEG = 44;
  const cut = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

  // ---------- the ground: flat where one stands, broken slabs and heaps further out ----------
  const lump = (x, z) => sin(x * 1.1 + 1.7 * sin(z * .63)) * sin(z * .97 + 1.3 * sin(x * .71 + 2)), high = (x, z) => {
    const far = cut(2.2, 6, hypot(x, z - 1.5)), a = max(0, lump(x * .55 + 3, z * .55)), slab = floor(max(0, lump(x * 1.3 + 9, z * 1.7)) * 4) / 4; return far * (.34 * a * a + .14 * slab) + .012 * lump(x * 4.1, z * 3.7);
  };

  // ---------- what the shaders share ----------
  /// All light here is one number, how much of it there is; the colour follows from that as on film: brown, orange, yellow, white. 1-exp() also means that two lights drawn over each other with 'screen' add up as they should.
  const EMBER = 'vec3 ember(float x){ x=min(x,9.); float y=x*x; y*=y; return 1.-exp(-vec3(x,.30*x+.0034*y,.058*x+.0022*y)); }\n';
  const AIR = `uniform highp sampler3D vol,grain; uniform float t,haze,steps;
const vec3 LOW=vec3(${LOW.map(x => x.toFixed(1))}),WIDE=vec3(${WIDE.map(x => x.toFixed(1))});
vec2 air(vec3 p){ return texture(vol,(p-LOW)/WIDE).rg; }
float puff(vec3 p){ vec3 q=p*vec3(.075,.095,.075)+vec3(.006*t,-.012*t,0.); float a=texture(grain,q).r; a=mix(a,texture(grain,q*2.7+vec3(.3,-.017*t,.1)+a*.12).r,.38); return smoothstep(.34,.72,a); }
// How much light the smoke between a and b sends to the eye, and how much gets through it.
vec2 through(vec3 a,vec3 b,float dither){ vec3 d=b-a; float l=min(length(d),22.); d=normalize(d); float ds=l/steps,T=1.,E=0.; for(float i=0.;i<steps;i++){ vec3 p=a+d*ds*(i+dither); vec2 q=air(p); float n=puff(p),k=(.050+.22*q.y)*haze*(.12+1.7*n)*exp(-max(p.y,0.)*.10)*ds; float s=T*(1.-exp(-k)); E+=s*(q.x*(.55+.8*n)+.62); T-=s; } return vec2(4.*(1.-exp(-E/4.)),T); }
`;
  const WAY = `uniform float t; uniform vec3 eye; uniform mat4 vp; layout(location=2) in vec4 a; layout(location=3) in vec4 b; layout(location=4) in vec4 c;
vec3 at(float s){ vec3 f=vec3(0,-c.w,0); return a.xyz+f*s+(b.xyz-f)*(1.-exp(-${DRAG}*s))/${DRAG}; }
vec3 speed(float s){ vec3 f=vec3(0,-c.w,0); return f+(b.xyz-f)*exp(-${DRAG}*s); }
`;

  class Rain extends Scene {
    constructor(st) {
      super(st, [['often', 'Shells', 'In a second, while you hold', .3, 3, .05, 1], ['drops', 'Drops', 'In one shell', 20, 260, 5, 125], ['height', 'Height', 'Where they burst, in metres', 2.5, 8, .1, 5.6], ['reach', 'Reach', 'How far the drops are thrown', .3, 2, .05, 1], ['fall', 'Fall speed', 'Metres a second', .3, 5, .05, 1.15], ['size', 'Drop size', '', .4, 2.5, .05, 1], ['thread', 'Smoke threads', 'How dark they are', 0, 2, .05, .8], ['curl', 'Curling', 'How much the threads wander', 0, 3, .05, 1], ['haze', 'Smoke in the air', '', 0, 3, .05, 1], ['flash', 'Ground flares', 'How bright where they land', 0, 3, .05, 1]]);
      const gl = this.gl; this.room = { kind: 0, half: [12, 8, 9] }; this.nozzle = true; this.view = [.10, -.03]; this.focus = [0, 2.75, -5]; this.away = 8.6; this.ball = 0; this.mid = null; this.pixels = 1.7e6; /* smoke fills the whole picture: no more dots than this on a screen */ this.grip = new Grip(st, [1.6, .5, .06]);
      const box = 'layout(location=0) in vec3 pos; uniform mat4 vp; out vec3 ws; ';
      this.sky = st.program(HEAD + box + 'void main(){ ws=pos*vec3(16,10,16)+vec3(0,9.,-4); gl_Position=vp*vec4(ws,1); }', HEAD + EMBER + AIR + 'in vec3 ws; out vec4 o; uniform vec3 eye; void main(){ float d=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+fract(t)*7.)*43758.5453); vec2 q=through(eye,ws,d); o=vec4(ember(q.x+q.y*.12)+(d-.5)*.022,1); }');
      this.land = st.program(HEAD + box + 'void main(){ ws=pos; gl_Position=vp*vec4(ws,1); }', HEAD + EMBER + AIR + `in vec3 ws; out vec4 o; uniform vec3 eye;
void main(){ vec3 n=normalize(cross(dFdx(ws),dFdy(ws))); if(n.y<0.) n=-n; float d=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+fract(t)*7.)*43758.5453),g=texture(grain,ws*vec3(.31,.31,.31)).r,f=texture(grain,ws*1.7).r; vec3 p=ws+vec3(0,.35,0); const float e=.7;
  float L=air(p).x; vec3 to=vec3(air(p+vec3(e,0,0)).x-air(p-vec3(e,0,0)).x,.25*L+.05,air(p+vec3(0,0,e)).x-air(p-vec3(0,0,e)).x); n=normalize(n+(vec3(g,.5,f)-.5)*.7); float k=max(dot(n,normalize(to)),0.); vec3 r=reflect(normalize(ws-eye),n);
  float x=L*(.012+.06*k)*(.35+1.1*g*f*2.)+L*.035*pow(max(dot(r,normalize(to)),0.),6.); vec2 q=through(eye,ws,d); o=vec4(ember(q.x+q.y*x)+(d-.5)*.022,1); }`);
      // Smoke threads: from where the drop is now back to where it was some seconds ago.
      this.thread = st.program(HEAD + `layout(location=0) in vec3 pos; uniform float curl,last; uniform highp sampler3D grain; out vec4 k; out vec3 ws; ` + WAY + `
vec3 wave(vec3 p){ return vec3(sin(p.y*5.1+p.z*2.+c.y*40.)+.6*sin(p.y*11.3+c.y*90.),.5*sin(p.x*4.+p.z*3.),cos(p.y*4.6+p.x*2.+c.y*70.)+.6*cos(p.y*12.1+c.y*20.)); }
vec3 smoke(float s,float now){ float old=now-s; vec3 p=at(s); float own=.35+1.3*fract(c.y*13.); return p+(wave(p*(.7+.9*c.y))*(.010+.040*(1.-exp(-old*.9))+.014*old)*own+(texture(grain,p*.11).rgb-.5).rrr*vec3(1,.4,-1)*.22*old)*curl+vec3(.05,.07,0)*old; }
void main(){ float now=t-a.w,end=min(now,b.w),from=max(0.,now-last),s=mix(end,from,pos.y); if(now<=0.||from>=end||c.z<=0.){ gl_Position=vec4(2,2,2,1); return; }
  vec3 p=smoke(s,now),d=smoke(s-.03,now)-smoke(s+.03,now),v=eye-p; float far=length(v),old=now-s; vec3 S=normalize(cross(d+1e-5,v)); float w=(.012+.026*sqrt(old)+.011*old)*(.45+1.*fract(c.y*7.)); ws=p+S*pos.x*w;
  k=vec4(pos.x,s*3.+c.y*50.,c.z*pow(1.-clamp(old/last,0.,1.),1.3)*smoothstep(0.,.10,old)*exp(-far*.045)*smoothstep(.6,2.6,far),old); gl_Position=vp*vec4(ws,1); }`, HEAD + EMBER + AIR + `in vec4 k; in vec3 ws; out vec4 o; uniform float dark;
void main(){ float e=1.-k.x*k.x,n=texture(grain,vec3(k.x*.10+k.y*.05,k.y*.33,k.y*.013)).r; float a=clamp(k.z*dark*e*(.25+1.5*n)*1.25,0.,.92); o=vec4(ember(air(ws).x*(.10+.06*k.x)+.20)*a,a); }`);
      // The drops: a white head and a flame that is blown back from it.
      this.drop = st.program(HEAD + 'layout(location=0) in vec3 pos; uniform float size; out vec2 q; out vec3 k; ' + WAY + `void main(){ float now=t-a.w; if(now<0.||now>b.w){ gl_Position=vec4(2,2,2,1); return; }
  vec3 p=at(now),d=speed(now),v=eye-p; float far=length(v),w=c.x*size*(.85+.3*sin(t*31.+c.y*99.)*sin(t*17.+c.y*50.)); vec3 S=normalize(cross(d+1e-5,v)),D=normalize(cross(v,S)); if(dot(D,d)<0.) D=-D; float see=length(cross(normalize(d),v/far)); w=max(w,far*.0011);
  q=vec2(pos.x,pos.y*2.-1.)*4.; q.y=q.y*1.5-1.5; k=vec3(exp(-far*.035)*smoothstep(.3,.9,far)*smoothstep(0.,.05,now),c.y,mix(.45,1.,see)); gl_Position=vp*vec4(p+(S*q.x+D*q.y*mix(.5,1.,see))*w,1); }`, HEAD + EMBER + `in vec2 q; in vec3 k; out vec4 o; uniform float t; uniform highp sampler3D grain;
void main(){ float back=-q.y,n=texture(grain,vec3(q.x*.05+k.y*7.,back*.055-t*.9,k.y*3.)).r-.5; float x=q.x+n*1.1*smoothstep(0.,5.,back); float w=back<0.?sqrt(max(0.,1.-back*back)):pow(max(0.,1.-back/6.6),1.25); float body=back<-1.?0.:smoothstep(w,w*.25-.02,abs(x))*step(.001,w); float r=length(vec2(q.x,back*.75)); vec2 edge=smoothstep(vec2(4.,7.4),vec2(2.4,5.4),vec2(abs(q.x),back)); 
  o=vec4(ember((body*(8.*exp(-max(back,0.)*.42)+.5)+.85*exp(-r*r*.42)+.10*exp(-r*.8))*k.x*edge.x*edge.y*smoothstep(-4.4,-2.6,back+0.)),0); }`);
      this.flare = st.program(HEAD + `layout(location=0) in vec3 pos; layout(location=2) in vec4 a; layout(location=3) in vec4 b; uniform vec3 eye; uniform mat4 vp; out vec2 q; out vec4 k; void main(){ vec3 v=eye-a.xyz; float far=length(v); vec3 f=v/far,S=normalize(cross(vec3(0,1,0),f)),U=mix(cross(f,S),vec3(0,1,0),.6*b.w); q=vec2(pos.x,pos.y*2.-1.)*3.; k=vec4(b.xyz,b.w); k.x*=exp(-far*.03)*smoothstep(.8,3.5,far); gl_Position=vp*vec4(a.xyz+f*min(.35,far*.2)+(S*q.x+U*q.y)*a.w,1); }`,
        HEAD + EMBER + `in vec2 q; in vec4 k; out vec4 o; uniform float t; uniform highp sampler3D grain; // k: strength, how far it has burnt down to a flame, seed, on the ground
void main(){ float n=texture(grain,vec3(q.x*.10+k.z,q.y*.10-t*.16,k.z*3.+t*.03)).r,m=texture(grain,vec3(q.x*.27+k.z*5.,q.y*.24-t*.42,k.z+t*.06)).r,w=(n-.5)*1.3+(m-.5)*.7; vec2 p=vec2(q.x,q.y*mix(1.,.85,k.w)); float r=length(p);
  float ball=smoothstep(1.15,-.10,r+w*.95); float up=q.y+.25,lick=smoothstep(.62*max(0.,1.-up*.52),0.,abs(q.x+w*.55*max(up,0.)))*smoothstep(-.25,.1,up)*smoothstep(2.0,.7,up+w); float rim=smoothstep(3.,1.7,length(q)); float x=mix(ball*ball*6.5,lick*4.,k.y)+mix(1.0,.40,k.y)*exp(-r*r*.75)+.42*exp(-r*1.05); o=vec4(ember(x*k.x*rim),0); }`);
      const N = 112, pos = [], idx = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = -14 + 28 * i / N, z = -18 + 28 * j / N; pos.push(x, high(x, z), z); if (i < N && j < N) { const a = j * (N + 1) + i; idx.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); } } this.ground = st.mesh(pos, null, idx);
      const s = strip(SEG), q = strip(1); this.lines = st.many(st.mesh(s.pos, null, s.idx), 3, DROPS); this.heads = st.many(st.mesh(q.pos, null, q.idx), 3, DROPS); this.fires = st.many(st.mesh(q.pos, null, q.idx), 2, FLARES);
      // The light and the smoke in the air on a coarse grid, and a block of noise that repeats.
      const tex = (n, form, w, h, d, wrap) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, x); gl.texStorage3D(gl.TEXTURE_3D, 1, form, w, h, d); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, p, gl.LINEAR); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, wrap); return x; };
      this.vol = tex(0, gl.RG16F, NX, NY, NZ, gl.CLAMP_TO_EDGE); this.grain = tex(1, gl.R8, 48, 48, 48, gl.REPEAT); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, 48, 48, 48, gl.RED, gl.UNSIGNED_BYTE, Rain.noise(48)); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      this.lit = new Float32Array(CELLS); this.fog = new Float32Array(CELLS); this.a = new Float32Array(CELLS); this.b = new Float32Array(CELLS); this.up = new Float32Array(CELLS * 2); this.reset();
    }
    /// Soft noise in a cube that fits onto itself on every side: three sizes of it, spread out over 0 to 255.
    static noise(n) {
      const out = new Float32Array(n ** 3), r = dice(12); for (const [c, k] of [[6, .56], [12, .29], [24, .15]]) {
        const g = Float32Array.from({ length: c ** 3 }, r), one = Array.from({ length: n }, (_, i) => { const x = i * c / n, f = x - floor(x); return [floor(x), (floor(x) + 1) % c, f * f * (3 - 2 * f)]; }); let i = 0;
        for (const [Z, z, w] of one) for (const [Y, y, v] of one) for (const [X, x, u] of one) { const at = (a, b, d) => g[a + b * c + d * c * c], m = (b, d) => at(X, b, d) * (1 - u) + at(x, b, d) * u; out[i++] += k * ((m(Y, Z) * (1 - v) + m(y, Z) * v) * (1 - w) + (m(Y, z) * (1 - v) + m(y, z) * v) * w); }
      } return Uint8Array.from(out, x => max(0, min(255, (x - .5) * 420 + 128)));
    }
    reset() {
      if (!this.vol) return; this.t = 0; this.rnd = dice(31); this.next = 0; this.shells = []; this.due = []; this.flares = []; this.lines.data.fill(0); this.lit.fill(0); this.fog.fill(.06); this.grip.reset(); this.dirty = true;
      // It opens on a rain that is already coming down.
      const H = this.set.height; for (const [p, w] of [[[1.6, H, -7], 6.5], [[-1.8, H, -6.4], 5], [[.6, H + .2, -7.4], 3.4], [[-.6, H, -6], 1.8]]) this.burst(p, 7 - w); for (let i = 0; i < 70; i++) this.step(.1, [], false);
    }
    way(p, v, fall, s) { const k = (1 - exp(-DRAG * s)) / DRAG; return [p[0] + v[0] * k, p[1] - fall * s + (v[1] + fall) * k, p[2] + v[2] * k]; }
    put(p, t, v, end, size, smoke, fall) { const i = this.next; this.next = (i + 1) % DROPS; this.lines.data.set([...p, t, ...v, end, size, this.rnd(), smoke, fall], i * 12); this.dirty = true; return i; }
    /// A shell from the hand that is at 'to' after 'far' seconds.
    shoot(from, to) { const T = .55 + .035 * V.len(V.sub(to, from)), f = .5, k = (1 - exp(-DRAG * T)) / DRAG, v = [0, 1, 2].map(c => { const g = c === 1 ? -f : 0; return g + (to[c] - from[c] - g * T) / k; }); this.put(from, this.t, v, T, .045, .8, f); this.shells.push({ to, at: this.t + T }); }
    /// Drops leave in sheaves: some fly side by side, some alone, and a few are only sparks.
    burst(p, t) {
      const { set: S, rnd: r } = this, n = floor(S.drops * sqrt(this.ease)); this.flares.push({ p, t, big: .34, k: .45, long: .6, seed: r(), low: 0 });
      for (let i = 0; i < n;) {
        const y = r() * 1.5 - .55, a = r() * 6.283, q = sqrt(max(0, 1 - y * y)), d = [q * cos(a), y, q * sin(a)], many = r() < .45 ? 1 : 3 + floor(r() * 9), v = (4.2 + 5.6 * sqrt(r())) * S.reach, fall = S.fall * (.75 + .5 * r());
        for (let m = 0; m < many && i < n; m++, i++) {
          const w = many > 1 ? .13 : 0, e = V.unit([d[0] + (r() - .5) * w * 2, d[1] + (r() - .5) * w * 2, d[2] + (r() - .5) * w * 2]), u = v * (.84 + .3 * r()), f = fall * (.94 + .12 * r()), vel = e.map(x => x * u), spark = r() < .2;
          const at = [p[0] + (r() - .5) * .25, p[1] + (r() - .5) * .25, p[2] + (r() - .5) * .25]; let end; if (spark) end = .5 + 1.6 * r(); else { let lo = 0, hi = 40; for (let c = 0; c < 26; c++) { const s = (lo + hi) / 2, w = this.way(at, vel, f, s); if (w[1] > high(w[0], w[2])) lo = s; else hi = s; } end = hi; }
          this.put(at, t, vel, end, spark ? .014 + .012 * r() : .030 + .026 * r() ** 2, spark ? 0 : .55 + .6 * r(), f); if (!spark) { const w = this.way(at, vel, f, end); this.due.push({ at: t + end, p: w }); }
        }
      }
    }
    step(dt, hands, auto) {
      const { set: S, rnd: r } = this, t = this.t += dt;
      for (const j of this.grip.step(this.stage, dt, hands, auto, 5.5, 2.2, .10)) {
        if (!j.on) continue; if (j.hit) j.due = 1; else j.due += dt * S.often * j.gout.rate; if (j.due < 1) continue; j.due = 0;
        // It bursts over the spot that is pointed at, or some way off if that is the sky.
        const d = j.dir, flat = hypot(d[0], d[2]), s = min(d[1] < -.02 ? j.from[1] / -d[1] : 99, 10.5 / max(.35, flat)), p = V.add(j.from, d, s), w = .7; p[0] = max(-9, min(9, p[0] + (r() - .5) * w)); p[2] = max(-13, min(6, p[2] + (r() - .5) * w)); p[1] = min(8.6, max(p[1], S.height) + (r() - .5) * .8); this.shoot(V.add(j.from, d, .05), p);
      }
      this.shells = this.shells.filter(s => { if (s.at > t) return true; this.burst(s.to, s.at); return false; });
      this.due = this.due.filter(d => { if (d.at > t) return true; const x = r(); this.flares.push({ p: d.p, t: d.at, big: .10 + .17 * x * x + (r() < .10 ? .20 : 0), k: .55 + .5 * r(), long: 1.1 + 1.6 * r(), seed: r(), low: 1 }); return false; });
      this.flares = this.flares.filter(f => t - f.t < f.long * (f.low ? 3.2 : 1)).slice(-FLARES);
      const { a, b, lit, fog, up } = this, add = (p, k, g) => { const x = (p[0] - LOW[0]) / WIDE[0] * NX | 0, y = max(0, p[1] - LOW[1]) / WIDE[1] * NY | 0, z = (p[2] - LOW[2]) / WIDE[2] * NZ | 0; if (x >= 0 && z >= 0 && x < NX && y < NY && z < NZ) g[x + NX * (y + NY * z)] += k; };
      a.fill(0); let n = 0; const F = this.fires.data;
      for (const f of this.flares) {
        const age = t - f.t; if (age < 0) continue; const old = age / f.long, e = cut(0, .16, age) * (f.low ? max(exp(-old * old * 2.2), .30 * (1 - cut(1.6, 3.2, old))) : (1 - cut(.1, 1, old))), burnt = f.low ? cut(.30, .95, old) : 0, k = e * f.k * S.flash, big = f.big * (.55 + .75 * (1 - exp(-age * 3))) * (1 - .55 * burnt);
        F.set([f.p[0], f.p[1] + big * (f.low ? .55 : 0), f.p[2], big, k * 1.5, burnt, f.seed, f.low], n++ * 8); add([f.p[0], f.p[1] + .4, f.p[2]], k * f.big * f.big * 130, a); if (f.low) add([f.p[0], f.p[1] + .5, f.p[2]], dt * k * f.big * .9, fog);
      }
      this.stage.send(this.fires, n);
      const D = this.lines.data; for (let i = 0; i < DROPS; i++) { const o = i * 12, s = t - D[o + 3]; if (D[o + 8] && s > 0 && s < D[o + 7]) { const p = this.way(D.subarray(o, o + 3), D.subarray(o + 4, o + 7), D[o + 11], s); add(p, D[o + 8] * 5, a); if (D[o + 10]) add(p, dt * .012, fog); } }
      // The light spreads out from cell to cell, near and far; smoke does so slowly, and rises.
      b.set(a); this.blur(b, .80); this.blur(b, .80); this.blur(a, .45); this.blur(a, .45); const go = settle(9, dt), keep = exp(-.16 * dt), rise = min(.5, dt * .30); for (let i = 0; i < CELLS; i++) { lit[i] += (a[i] * 3.2 + b[i] * 14 - lit[i]) * go; }
      for (let z = 0; z < NZ; z++) for (let y = NY - 1; y >= 0; y--) for (let x = 0; x < NX; x++) { const i = x + NX * (y + NY * z), under = y ? fog[i - NX] : fog[i]; fog[i] = min(1.6, .05 + (fog[i] + (under - fog[i]) * rise - .05) * keep); } this.blur(fog, min(.4, dt * .9));
      for (let i = 0; i < CELLS; i++) { up[i * 2] = lit[i]; up[i * 2 + 1] = fog[i]; }
      const gl = this.gl; gl.bindTexture(gl.TEXTURE_3D, this.vol); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, NX, NY, NZ, gl.RG, gl.FLOAT, up);
      if (this.dirty) { this.dirty = false; this.heads.data.set(D); this.stage.send(this.lines, DROPS); this.stage.send(this.heads, DROPS); }
    }
    /// Every line of cells there and back along each of the three ways.
    blur(g, k) { const q = 1 - k, run = (o, s, n) => { let v = g[o]; for (let i = 0; i < n; i++) { const j = o + i * s; v = g[j] = g[j] * q + v * k; } for (let i = n - 1; i >= 0; i--) { const j = o + i * s; v = g[j] = g[j] * q + v * k; } };
      for (let z = 0; z < NZ; z++) for (let y = 0; y < NY; y++) run(NX * (y + NY * z), 1, NX); for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) run(x + NX * NY * z, NX, NY); for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) run(x + NX * y, NX * NY, NZ); }
    /// Two eyes cost twice, so there the way through the smoke is taken in longer strides.
    draw(st, v) {
      if (v.shadow) return; const gl = this.gl, S = this.set, all = { t: this.t, haze: S.haze, steps: v.view ? max(11, min(26, 26e6 / (v.w * v.h))) * (this.ease > .6 ? 1 : .6) : this.ease > .6 ? 13 : 9, vol: { i: 1 }, grain: { i: 2 } }; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, this.vol); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, this.grain);
      st.use(this.land, v, all); st.draw(this.ground); st.use(this.sky, v, all); st.draw(this.box ||= st.mesh(CUBE.pos, CUBE.nor, CUBE.idx)); this.grip.draw(st, v);
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); st.use(this.thread, v, { ...all, curl: S.curl, last: 3.6, dark: S.thread }); st.draw(this.lines, this.lines.count);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); st.use(this.flare, v, all); st.draw(this.fires, this.fires.count); st.use(this.drop, v, { ...all, size: S.size }); st.draw(this.heads, this.heads.count); gl.disable(gl.BLEND); gl.depthMask(true); gl.activeTexture(gl.TEXTURE0);
    }
  }
  root.TouchScenes.splice(1, 0, { key: 'rain', name: 'Fire rain', by: 'a film clip whose maker we do not know', gun: true, make: s => new Rain(s), hint: 'Press to send up a shell, hold for more. It bursts over the place you point at.', tint: [1, .40, .04] });
})(window);
