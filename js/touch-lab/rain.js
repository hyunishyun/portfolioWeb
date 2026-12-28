// Missile rain: a missile climbs from the hand until it is out of sight, opens high above the target, and its warheads come down on
// threads of smoke. Each one strikes: a flash, sparks, a fire that stays, and light that fills the smoke in the air.
// The whole way of everything that flies is one formula, so its smoke thread is drawn without remembering anything.
(function (root) {
  const { HEAD, V, strip, CUBE } = TouchGL, { dice } = TouchSim, { Grip, Scene, side, settle } = TouchParts, { sin, cos, min, max, exp, floor, sqrt, hypot, abs } = Math;
  const DROPS = 1300, SPARKS = 900, FLARES = 420, DRAG = .9, PUSH = -2.2, OPEN = .75, NX = 32, NY = 14, NZ = 32, CELLS = NX * NY * NZ, LOW = [-12, 0, -16], WIDE = [24, 9, 24], SEG = 44;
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
vec2 through(vec3 a,vec3 b,float dither){ vec3 d=b-a; float l=min(length(d),22.); d=normalize(d); dither=mix(.5,dither,.6); float ds=l/steps,T=1.,E=0.; for(float i=0.;i<steps;i++){ vec3 p=a+d*ds*(i+dither); vec2 q=air(p); float n=puff(p),k=(.050+.22*q.y)*haze*(.12+1.7*n)*exp(-max(p.y,0.)*.10)*ds; float s=T*(1.-exp(-k)); E+=s*(q.x*(.55+.8*n)+.62); T-=s; } return vec2(4.*(1.-exp(-E/4.)),T); }
`;
  const WAY = `uniform float t; uniform vec3 eye; uniform mat4 vp; layout(location=2) in vec4 a; layout(location=3) in vec4 b; layout(location=4) in vec4 c; layout(location=5) in vec4 d;
// a: start, when. b: the part of the speed that the air takes away (or an engine adds, if d.w<0), until when. c: size, own number, smoke, gravity. d: the part that stays, drag.
vec3 at(float s){ return a.xyz+d.xyz*s+b.xyz*(1.-exp(-d.w*s))/d.w-vec3(0,.5*c.w*s*s,0); }
vec3 speed(float s){ return d.xyz+b.xyz*exp(-d.w*s)-vec3(0,c.w*s,0); }
`;

  class Rain extends Scene {
    constructor(st) {
      super(st, [['often', 'Missiles', 'In a second, while you hold', .3, 3, .05, .9], ['drops', 'Warheads', 'In one missile', 5, 160, 1, 60], ['height', 'Height', 'Where it opens, in metres', 5, 14, .1, 10.5], ['reach', 'Spread', 'How wide they strike', .2, 2, .05, 1], ['fall', 'Dive speed', 'Metres a second', .3, 10, .1, 3], ['size', 'Warhead size', '', .4, 2.5, .05, 1], ['thread', 'Smoke threads', 'How dark they are', 0, 2, .05, .9], ['curl', 'Curling', 'How much the threads wander', 0, 3, .05, .6], ['haze', 'Smoke in the air', '', 0, 3, .05, 1], ['flash', 'Explosions', 'How bright where they strike', 0, 3, .05, 1]]);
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
  vec3 p=smoke(s,now),go=smoke(s-.03,now)-smoke(s+.03,now),v=eye-p; float far=length(v),old=now-s; vec3 S=normalize(cross(go+1e-5,v)); float w=(1.+c.x*7.)*(.012+.026*sqrt(old)+.011*old)*(.45+1.*fract(c.y*7.)); ws=p+S*pos.x*w;
  k=vec4(pos.x,s*3.+c.y*50.,c.z*pow(1.-clamp(old/last,0.,1.),1.3)*smoothstep(0.,.10,old)*exp(-far*.045)*smoothstep(.6,2.6,far),old); gl_Position=vp*vec4(ws,1); }`, HEAD + EMBER + AIR + `in vec4 k; in vec3 ws; out vec4 o; uniform float dark;
void main(){ float e=1.-k.x*k.x,n=texture(grain,vec3(k.x*.10+k.y*.05,k.y*.33,k.y*.013)).r; float a=clamp(k.z*dark*e*(.25+1.5*n)*1.25,0.,.92); o=vec4(ember(air(ws).x*(.10+.06*k.x)+.20)*a,a); }`);
      // The drops: a white head and a flame that is blown back from it.
      this.drop = st.program(HEAD + 'layout(location=0) in vec3 pos; uniform float size; out vec2 q; out vec3 k; ' + WAY + `void main(){ float now=t-a.w; if(now<0.||now>b.w){ gl_Position=vec4(2,2,2,1); return; }
  vec3 p=at(now),go=speed(now),v=eye-p; float far=length(v),w=c.x*size*(.85+.3*sin(t*31.+c.y*99.)*sin(t*17.+c.y*50.)); vec3 S=normalize(cross(go+1e-5,v)),D=normalize(cross(v,S)); if(dot(D,go)<0.) D=-D; float see=length(cross(normalize(go),v/far)),pull=clamp(length(go)*.24,.7,2.1); w=max(w,far*.0011);
  q=vec2(pos.x,pos.y*2.-1.)*4.; q.y=q.y*1.5-1.5; k=vec3(exp(-far*.035)*smoothstep(.3,.9,far)*smoothstep(0.,.05,now),c.y,mix(.45,1.,see)); gl_Position=vp*vec4(p+(S*q.x+D*q.y*mix(.5,1.,see)*pull)*w,1); }`, HEAD + EMBER + `in vec2 q; in vec3 k; out vec4 o; uniform float t; uniform highp sampler3D grain;
void main(){ float back=-q.y,n=texture(grain,vec3(q.x*.05+k.y*7.,back*.055-t*.9,k.y*3.)).r-.5; float x=q.x+n*1.1*smoothstep(0.,5.,back); float w=back<0.?sqrt(max(0.,1.-back*back)):pow(max(0.,1.-back/6.6),1.25); float body=back<-1.?0.:smoothstep(w,w*.25-.02,abs(x))*step(.001,w); float r=length(vec2(q.x,back*.75)); vec2 edge=smoothstep(vec2(4.,7.4),vec2(2.4,5.4),vec2(abs(q.x),back)); 
  o=vec4(ember((body*(8.*exp(-max(back,0.)*.42)+.5)+.85*exp(-r*r*.42)+.10*exp(-r*.8))*k.x*edge.x*edge.y*smoothstep(-4.4,-2.6,back+0.)),0); }`);
      this.flare = st.program(HEAD + `layout(location=0) in vec3 pos; layout(location=2) in vec4 a; layout(location=3) in vec4 b; uniform vec3 eye; uniform mat4 vp; out vec2 q; out vec4 k; void main(){ vec3 v=eye-a.xyz; float far=length(v); vec3 f=v/far,S=normalize(cross(vec3(0,1,0),f)),U=mix(cross(f,S),vec3(0,1,0),.6*b.w); q=vec2(pos.x,pos.y*2.-1.)*3.; k=vec4(b.xyz,b.w); k.x*=exp(-far*.03)*smoothstep(.8,3.5,far); gl_Position=vp*vec4(a.xyz+f*min(.35,far*.2)+(S*q.x+U*q.y)*a.w,1); }`,
        HEAD + EMBER + `in vec2 q; in vec4 k; out vec4 o; uniform float t; uniform highp sampler3D grain; // k: strength, how far it has burnt down to a flame, seed, on the ground
void main(){ float n=texture(grain,vec3(q.x*.10+k.z,q.y*.10-t*.16,k.z*3.+t*.03)).r,m=texture(grain,vec3(q.x*.27+k.z*5.,q.y*.24-t*.42,k.z+t*.06)).r,w=(n-.5)*1.3+(m-.5)*.7; vec2 p=vec2(q.x,q.y*mix(1.,.85,k.w)); float r=length(p);
  float ball=smoothstep(1.15,-.10,r+w*.95); float up=q.y+.25,lick=smoothstep(.62*max(0.,1.-up*.52),0.,abs(q.x+w*.55*max(up,0.)))*smoothstep(-.25,.1,up)*smoothstep(2.0,.7,up+w); float rim=smoothstep(3.,1.7,length(q)); float x=mix(ball*ball*6.5,lick*4.,k.y)+mix(1.0,.40,k.y)*exp(-r*r*.75)+.42*exp(-r*1.05); o=vec4(ember(x*k.x*rim),0); }`);
      const N = 112, pos = [], idx = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = -14 + 28 * i / N, z = -18 + 28 * j / N; pos.push(x, high(x, z), z); if (i < N && j < N) { const a = j * (N + 1) + i; idx.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); } } this.ground = st.mesh(pos, null, idx);
      const s = strip(SEG), q = strip(1); this.lines = st.many(st.mesh(s.pos, null, s.idx), 4, DROPS); this.heads = st.many(st.mesh(q.pos, null, q.idx), 4, DROPS); this.bits = st.many(st.mesh(q.pos, null, q.idx), 4, SPARKS); this.dart = st.many(Rain.dart(st), 3, 24); this.fires = st.many(st.mesh(q.pos, null, q.idx), 2, FLARES);
      // The light and the smoke in the air on a coarse grid, and a block of noise that repeats.
      const tex = (n, form, w, h, d, wrap) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, x); gl.texStorage3D(gl.TEXTURE_3D, 1, form, w, h, d); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, p, gl.LINEAR); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, wrap); return x; };
      this.vol = tex(0, gl.RG16F, NX, NY, NZ, gl.CLAMP_TO_EDGE); this.grain = tex(1, gl.R8, 48, 48, 48, gl.REPEAT); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, 48, 48, 48, gl.RED, gl.UNSIGNED_BYTE, Rain.noise(48)); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      this.lit = new Float32Array(CELLS); this.fog = new Float32Array(CELLS); this.a = new Float32Array(CELLS); this.b = new Float32Array(CELLS); this.up = new Float32Array(CELLS * 2); this.reset();
    }
    /// The missile itself: a round body with a pointed nose and four fins, z ahead, one long.
    static dart(st) {
      const pos = [], nor = [], idx = [], N = 10, rings = [[-.5, .055], [-.46, .07], [.22, .07], [.36, .048], [.5, 0]]; rings.forEach(([z, w], k) => { for (let i = 0; i <= N; i++) { const a = i / N * 6.2832; pos.push(cos(a) * w, sin(a) * w, z); nor.push(cos(a), sin(a), k > 2 ? .6 : 0); if (k && i < N) { const q = k * (N + 1) + i; idx.push(q, q + 1, q - N, q, q - N, q - N - 1); } } });
      for (let i = 0; i < 4; i++) { const a = i * 1.5708 + .785, b = pos.length / 3, x = cos(a), y = sin(a); for (const [w, z] of [[.05, -.5], [.19, -.52], [.19, -.42], [.05, -.24]]) { pos.push(x * w, y * w, z); nor.push(-y, x, 0); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      return st.mesh(pos, nor, idx);
    }
    /// Soft noise in a cube that fits onto itself on every side: three sizes of it, spread out over 0 to 255.
    static noise(n) {
      const out = new Float32Array(n ** 3), r = dice(12); for (const [c, k] of [[6, .56], [12, .29], [24, .15]]) {
        const g = Float32Array.from({ length: c ** 3 }, r), one = Array.from({ length: n }, (_, i) => { const x = i * c / n, f = x - floor(x); return [floor(x), (floor(x) + 1) % c, f * f * (3 - 2 * f)]; }); let i = 0;
        for (const [Z, z, w] of one) for (const [Y, y, v] of one) for (const [X, x, u] of one) { const at = (a, b, d) => g[a + b * c + d * c * c], m = (b, d) => at(X, b, d) * (1 - u) + at(x, b, d) * u; out[i++] += k * ((m(Y, Z) * (1 - v) + m(y, Z) * v) * (1 - w) + (m(Y, z) * (1 - v) + m(y, z) * v) * w); }
      } return Uint8Array.from(out, x => max(0, min(255, (x - .5) * 420 + 128)));
    }
    reset() {
      if (!this.vol) return; this.t = 0; this.rnd = dice(31); this.next = this.bit = 0; this.shells = []; this.due = []; this.flares = []; this.lines.data.fill(0); this.bits.data.fill(0); this.lit.fill(0); this.fog.fill(.06); this.grip.reset(); this.dirty = true;
      // It opens in the middle of a strike.
      for (const [x, z, w] of [[1.8, -7, 5.4], [-2, -6.4, 3.6], [.4, -7.6, 1.7]]) this.open([x, this.set.height, z + 2], [0, 0, -1], 6 - w); for (let i = 0; i < 60; i++) this.step(.1, [], false);
    }
    /// Where the thing in row o of a list is, s seconds after it left.
    way(D, o, s) { const k = D[o + 15], q = (1 - exp(-k * s)) / k; return [D[o] + D[o + 12] * s + D[o + 4] * q, D[o + 1] + D[o + 13] * s + D[o + 5] * q - .5 * D[o + 11] * s * s, D[o + 2] + D[o + 14] * s + D[o + 6] * q]; }
    put(m, i, p, t, u, end, size, smoke, g, f, k) { m.data.set([...p, t, ...u, end, size, this.rnd(), smoke, g, ...f, k], i * 16); this.dirty = true; return i * 16; }
    row() { const i = this.next; this.next = (i + 1) % DROPS; return i; }
    /// A missile leaves the hand slowly and gets faster and faster; after T seconds it is at 'to', far overhead.
    shoot(from, dir, to) { const T = 1.05, f = V.unit(V.add(dir, [0, .8, 0])).map(x => x * 2.6), q = (1 - exp(-PUSH * T)) / PUSH, u = [0, 1, 2].map(c => (to[c] - from[c] - f[c] * T) / q), o = this.put(this.lines, this.row(), from, this.t, u, T, .075, 1.3, 0, f, PUSH), flat = hypot(dir[0], dir[2]) || 1; this.shells.push({ to, ahead: [dir[0] / flat, 0, dir[2] / flat], from: this.t, at: this.t + T, row: o }); }
    /// The warheads are let go one after another, already on their way down. They keep some of the missile's way ahead, and many fly in sheaves.
    open(p, ahead, t) {
      const { set: S, rnd: r } = this, n = max(1, floor(S.drops * sqrt(this.ease))), D = this.lines.data;
      for (let i = 0; i < n;) {
        const a = r() * 6.283, w = sqrt(r()) * 4.1 * S.reach, many = r() < .4 ? 1 : 2 + floor(r() * 5), late = r() * OPEN, dive = S.fall * (.8 + .4 * r());
        for (let m = 0; m < many && i < n; m++, i++) {
          const b = many > 1 ? .75 : 0, u = [cos(a) * w + (r() - .5) * b + ahead[0] * 1.9, 0, sin(a) * w + (r() - .5) * b + ahead[2] * 1.9], at = V.add(p, [(r() - .5) * .5, (r() - .5) * 1.2, (r() - .5) * .5]), o = this.put(this.lines, this.row(), at, t + late + m * .05 * r(), u, 40, .036 + .030 * r() ** 2, .65 + .6 * r(), S.fall * .75, [0, -dive * (.95 + .1 * r()), 0], DRAG);
          let lo = 0, hi = 40; for (let c = 0; c < 26; c++) { const s = (lo + hi) / 2, w = this.way(D, o, s); if (w[1] > high(w[0], w[2])) lo = s; else hi = s; } D[o + 7] = hi; this.due.push({ at: D[o + 3] + hi, p: this.way(D, o, hi) });
        }
      }
    }
    /// A warhead strikes: a flash that lifts, a fire that stays, and sparks thrown up out of the ground.
    strike(p, t) {
      const r = this.rnd, x = r(), big = .15 + .20 * x * x + (r() < .12 ? .20 : 0); this.flares.push({ p, t, big, k: .7 + .5 * r(), long: .8 + 1.1 * r(), seed: r(), low: 1 });
      for (let i = 0, n = 3 + floor(big * 14); i < n; i++) { const a = r() * 6.283, w = .5 + 2.2 * r(), y = 1.6 + 3.8 * r() * (.6 + big); this.bit = (this.bit + 1) % SPARKS; this.put(this.bits, this.bit, V.add(p, [0, .05, 0]), t, [cos(a) * w, 0, sin(a) * w], min(1.5, y / 3.6), .010 + .014 * r(), 0, 7.2, [0, y, 0], 1.2); }
    }
    step(dt, hands, auto) {
      const { set: S, rnd: r } = this, t = this.t += dt;
      for (const j of this.grip.step(this.stage, dt, hands, auto, 5.5, 1.8, .10)) {
        if (!j.on) continue; if (j.hit) j.due = 1; else j.due += dt * S.often * j.gout.rate; if (j.due < 1) continue; j.due = 0;
        // They strike the spot that is pointed at, or some way off if that is the sky; the missile opens above and a little before it.
        const d = j.dir, flat = hypot(d[0], d[2]) || 1, s = min(d[1] < -.02 ? j.from[1] / -d[1] : 99, 9.5 / max(.35, flat)), x = max(-9, min(9, j.from[0] + d[0] * s + (r() - .5) * .8)), z = max(-13, min(6, j.from[2] + d[2] * s + (r() - .5) * .8)); this.shoot(V.add(j.from, d, .12), d, [x - d[0] / flat * 1.9, S.height + (r() - .5), z - d[2] / flat * 1.9]);
      }
      this.shells = this.shells.filter(s => { if (s.at > t) return true; this.open(s.to, s.ahead, s.at); return false; });
      this.due = this.due.filter(d => { if (d.at > t) return true; this.strike(d.p, d.at); return false; });
      this.flares = this.flares.filter(f => t - f.t < f.long * 2.8).slice(-FLARES);
      const { a, b, lit, fog, up } = this, add = (p, k, g) => { const x = (p[0] - LOW[0]) / WIDE[0] * NX | 0, y = max(0, p[1] - LOW[1]) / WIDE[1] * NY | 0, z = (p[2] - LOW[2]) / WIDE[2] * NZ | 0; if (x >= 0 && z >= 0 && x < NX && y < NY && z < NZ) g[x + NX * (y + NY * z)] += k; };
      a.fill(0); let n = 0; const F = this.fires.data;
      for (const f of this.flares) {
        const age = t - f.t; if (age < 0) continue; const old = age / f.long, e = cut(0, .10, age) * max((1 + .7 * exp(-age * 7)) * exp(-old * old * 2.6), .30 * (1 - cut(1.4, 2.8, old))), burnt = cut(.30, .95, old), k = e * f.k * S.flash, big = f.big * (.50 + .85 * (1 - exp(-age * 7))) * (1 - .55 * burnt);
        F.set([f.p[0], f.p[1] + big * (.55 + .5 * (1 - burnt) * (1 - exp(-age * 2))), f.p[2], big, k * 1.5, burnt, f.seed, f.low], n++ * 8); add([f.p[0], f.p[1] + .4, f.p[2]], k * f.big * f.big * 130, a); add([f.p[0], f.p[1] + .5, f.p[2]], dt * k * f.big * 1.1, fog);
      }
      this.stage.send(this.fires, n);
      const D = this.lines.data; for (let o = 0; o < DROPS * 16; o += 16) { const s = t - D[o + 3]; if (D[o + 8] && s > 0 && s < D[o + 7]) { const p = this.way(D, o, s); add(p, D[o + 8] * 5, a); add(p, dt * .012, fog); } }
      n = 0; for (const s of this.shells.slice(0, 24)) { const p = this.way(D, s.row, t - s.from), d = V.unit(V.sub(this.way(D, s.row, t - s.from + .02), p)), [A, B] = side(d), k = .42; this.dart.data.set([...V.add(p, d, k * .5), k, ...A, .02, ...B, 0], n++ * 12); add(p, 1.6, a); } this.stage.send(this.dart, n);
      // The light spreads out from cell to cell, near and far; smoke does so slowly, and rises.
      b.set(a); this.blur(b, .80); this.blur(b, .80); this.blur(a, .45); this.blur(a, .45); const go = settle(9, dt), keep = exp(-.16 * dt), rise = min(.5, dt * .30); for (let i = 0; i < CELLS; i++) { lit[i] += (a[i] * 3.2 + b[i] * 14 - lit[i]) * go; }
      for (let z = 0; z < NZ; z++) for (let y = NY - 1; y >= 0; y--) for (let x = 0; x < NX; x++) { const i = x + NX * (y + NY * z), under = y ? fog[i - NX] : fog[i]; fog[i] = min(1.6, .05 + (fog[i] + (under - fog[i]) * rise - .05) * keep); } this.blur(fog, min(.4, dt * .9));
      for (let i = 0; i < CELLS; i++) { up[i * 2] = lit[i]; up[i * 2 + 1] = fog[i]; }
      const gl = this.gl; gl.bindTexture(gl.TEXTURE_3D, this.vol); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, NX, NY, NZ, gl.RG, gl.FLOAT, up);
      if (this.dirty) { this.dirty = false; this.heads.data.set(D); this.stage.send(this.lines, DROPS); this.stage.send(this.heads, DROPS); this.stage.send(this.bits, SPARKS); }
    }
    /// Every line of cells there and back along each of the three ways.
    blur(g, k) { const q = 1 - k, run = (o, s, n) => { let v = g[o]; for (let i = 0; i < n; i++) { const j = o + i * s; v = g[j] = g[j] * q + v * k; } for (let i = n - 1; i >= 0; i--) { const j = o + i * s; v = g[j] = g[j] * q + v * k; } };
      for (let z = 0; z < NZ; z++) for (let y = 0; y < NY; y++) run(NX * (y + NY * z), 1, NX); for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) run(x + NX * NY * z, NX, NY); for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) run(x + NX * y, NX * NY, NZ); }
    /// Two eyes cost twice, so there the way through the smoke is taken in longer strides.
    draw(st, v) {
      if (v.shadow) return; const gl = this.gl, S = this.set, all = { t: this.t, haze: S.haze, steps: v.view ? max(11, min(26, 26e6 / (v.w * v.h))) * (this.ease > .6 ? 1 : .6) : this.ease > .6 ? 13 : 9, vol: { i: 1 }, grain: { i: 2 } }; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, this.vol); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, this.grain);
      st.use(this.land, v, all); st.draw(this.ground); st.use(this.sky, v, all); st.draw(this.box ||= st.mesh(CUBE.pos, CUBE.nor, CUBE.idx)); this.grip.draw(st, v); st.use(this.grip.look, v, { tint: this.grip.tint }); st.draw(this.dart, this.dart.count);
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); st.use(this.thread, v, { ...all, curl: S.curl, last: 3.6, dark: S.thread }); st.draw(this.lines, this.lines.count);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); st.use(this.flare, v, all); st.draw(this.fires, this.fires.count); st.use(this.drop, v, { ...all, size: S.size }); st.draw(this.heads, this.heads.count); st.draw(this.bits, this.bits.count); gl.disable(gl.BLEND); gl.depthMask(true); gl.activeTexture(gl.TEXTURE0);
    }
  }
  root.TouchScenes.splice(1, 0, { key: 'rain', name: 'Missile rain', by: 'a film clip whose maker we do not know', gun: true, make: s => new Rain(s), hint: 'Press to launch a missile, hold for more. Its warheads come down where you point.', tint: [1, .40, .04] });
})(window);
