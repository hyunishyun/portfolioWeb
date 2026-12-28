// Missile rain, at its real size: a missile leaves a tube in the hand, climbs out of sight, opens a hundred metres up, and its warheads
// come down on trails of smoke tens of metres away. Each explosion is a filmed fluid (tools/touch-lab/boom.py): fire, smoke, how open it is.
// Light is kept as real amounts and only at the end turned into a picture, the way a camera does: glare, exposure, film.
(function (root) {
  const { HEAD, LIGHT, V, strip, CUBE } = TouchGL, { dice } = TouchSim, { Grip, SKIN, Scene, side, settle } = TouchParts, { sin, cos, min, max, exp, floor, sqrt, hypot, abs, PI } = Math;
  const DROPS = 700, SPARKS = 2600, BOOMS = 320, DRAG = .9, PUSH = -2.6, OPEN = 1.5, NX = 32, NY = 14, NZ = 32, CELLS = NX * NY * NZ, LOW = [-120, 0, -150], WIDE = [240, 90, 190], SEG = 56, LONG = 4.4, STAY = 5.2, LAMPS = 8;
  const NONE = HEAD + 'void main(){}', cut = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // The ground: even where one stands, churned earth further out.
  const lump = (x, z) => sin(x * 1.1 + 1.7 * sin(z * .63)) * sin(z * .97 + 1.3 * sin(x * .71 + 2)), high = (x, z) => { const d = hypot(x, z - 1.5), far = cut(3, 26, d); return far * (1.5 * lump(x * .045 + 2, z * .05) + .7 * lump(x * .13, z * .12 + 4) + .28 * lump(x * .41 + 1, z * .37)) + .035 * cut(1, 4, d) * lump(x * 1.3, z * 1.1) - .3 * far; };

  const COLOUR = `const vec3 FIRE=vec3(1.,.34,.085),NIGHT=vec3(.0085,.0095,.0125);
vec3 heat(float f){ f=max(f,0.); return vec3(f,.36*pow(f,1.28),.10*pow(f,1.65)); }
`;
  const AIR = COLOUR + `uniform highp sampler3D vol,grain; uniform float t,haze,steps;
const vec3 LOW=vec3(${LOW.map(x => x.toFixed(1))}),WIDE=vec3(${WIDE.map(x => x.toFixed(1))});
vec2 air(vec3 p){ return texture(vol,(p-LOW)/WIDE).rg; }
float puff(vec3 p){ vec3 q=p*vec3(.0085,.0120,.0085)+vec3(.0012*t,-.0020*t,0.); float a=texture(grain,q).r,b=texture(grain,q*2.6+vec3(.3,-.004*t,.1)+a*.22).r,c=texture(grain,q*6.3+b*.20).r; return smoothstep(.36,.74,a*.54+b*.31+c*.15); }
// Light that the smoke between a and b sends to the eye, and how much gets through it.
vec2 through(vec3 a,vec3 b,float n,float dither){ vec3 d=b-a; float l=min(length(d),190.); d=normalize(d); float ds=l/n,T=1.,E=0.; for(float i=0.;i<n;i++){ vec3 p=a+d*ds*(i+dither); vec2 q=air(p); float k=(.0032+.022*q.y)*haze*(.10+1.9*puff(p))*exp(-max(p.y,0.)*.012)*ds,s=T*(1.-exp(-k)); E+=s*q.x; T-=s; } return vec2(E,T); }
vec3 veil(vec3 c,vec2 q){ return c*q.y+FIRE*q.x+NIGHT*1.6*(1.-q.y); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+fract(t)*7.)*43758.5453); }
`;
  // Earth, stone, steel: lit by the glow in the air and by the brightest explosions as lamps.
  const SOLID = AIR + `uniform vec3 eye; uniform vec4 lamp[${LAMPS}]; uniform float lampK[${LAMPS}];
vec3 lit(vec3 p,vec3 n,vec3 base,float rough){ vec3 V=normalize(eye-p); vec2 q=air(p+n*3.); const float e=9.; vec3 g=vec3(air(p+vec3(e,2,0)).x-air(p+vec3(-e,2,0)).x,.35*q.x+.001,air(p+vec3(0,2,e)).x-air(p+vec3(0,2,-e)).x); g=normalize(g);
  vec3 c=base*(FIRE*q.x*(.10+.55*max(dot(n,g),0.))+NIGHT*2.4*(.5+.5*n.y)); for(int i=0;i<${LAMPS};i++){ if(lampK[i]<=0.) continue; vec3 d=lamp[i].xyz-p; float l=dot(d,d); d/=sqrt(l); float k=lampK[i]/(l+lamp[i].w); vec3 h=normalize(d+V); c+=vec3(1.,.50,.19)*k*(base*max(dot(n,d),0.)+(1.-rough)*.35*pow(max(dot(n,h),0.),mix(90.,8.,rough))*step(0.,dot(n,d))); } return c; }
`;
  const WAY = `uniform float t; uniform vec3 eye; uniform mat4 vp; layout(location=2) in vec4 a; layout(location=3) in vec4 b; layout(location=4) in vec4 c; layout(location=5) in vec4 d;
// a: start, when. b: the part of the speed that the air takes away (or an engine adds, if d.w<0), until when. c: size, own number, smoke, gravity. d: the part that stays, drag.
vec3 at(float s){ return a.xyz+d.xyz*s+b.xyz*(1.-exp(-d.w*s))/d.w-vec3(0,.5*c.w*s*s,0); }
vec3 speed(float s){ return d.xyz+b.xyz*exp(-d.w*s)-vec3(0,c.w*s,0); }
`;

  /// The camera: draws into numbers without an upper end, spreads the glare, and exposes the film.
  class Film {
    constructor(st) {
      this.st = st; this.gl = st.gl; this.own = {}; const vs = HEAD + 'out vec2 q; void main(){ q=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(q*2.-1.,0,1); }', head = HEAD + 'in vec2 q; out vec4 o; uniform sampler2D a,b; uniform vec2 px; vec3 sane(vec3 c){ return any(isnan(c))?vec3(0):clamp(c,0.,40.); } ' /* one broken point would be spread over half the picture by the glare */;
      this.down = st.program(vs, head + 'uniform float first; vec3 g(float x,float y){ vec3 c=sane(texture(a,q+px*vec2(x,y)).rgb); return first>.5?c/(1.+.25*max(c.r,max(c.g,c.b))):c; } void main(){ vec3 c=g(0.,0.)*.125+(g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))*.125+(g(-2.,0.)+g(2.,0.)+g(0.,-2.)+g(0.,2.))*.0625+(g(-2.,-2.)+g(2.,-2.)+g(-2.,2.)+g(2.,2.))*.03125; o=vec4(c,1); }');
      this.up = st.program(vs, head + 'uniform float k; vec3 g(float x,float y){ return texture(a,q+px*vec2(x,y)).rgb; } void main(){ o=vec4((g(0.,0.)*4.+(g(-1.,0.)+g(1.,0.)+g(0.,-1.)+g(0.,1.))*2.+g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))/16.*k,1); }');
      this.last = st.program(vs, head + `uniform float expose,flat_,t; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+fract(t*1.37)*43.)*43758.5453); }
void main(){ vec3 c=sane(texture(a,q).rgb)+texture(b,q).rgb*vec3(.20,.165,.14); vec2 e=q-.5; if(flat_>.5) c*=1.-.75*dot(e,e); c*=expose;
  // Film: bright light runs into its neighbours, so white-hot is white and not orange.
  c=mat3(.86,.07,.02,.12,.86,.10,.02,.07,.88)*c; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); float l=dot(c,vec3(.3,.6,.1)); c+=(h(gl_FragCoord.xy)-.5)*mix(.030,.012,l); o=vec4(c,1); }`);
      this.none = st.gl.createVertexArray();
    }
    /// Pictures of one size; both eyes use the same ones.
    make(w, h, many) {
      const gl = this.gl, F = this.st.floats ? gl.RGBA16F : gl.RGBA8, tex = (w, h) => { const x = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, F, w, h); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); return { x, f, w, h }; };
      const o = this.own; if (o.w) { for (const p of [o.pic, ...o.glare]) { gl.deleteTexture(p.x); gl.deleteFramebuffer(p.f); } gl.deleteFramebuffer(o.f); gl.deleteRenderbuffer(o.c); gl.deleteRenderbuffer(o.d); }
      const f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); for (const [b, form, at] of [[c, F, gl.COLOR_ATTACHMENT0], [d, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, many, form, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, b); }
      const pic = tex(w, h), glare = []; for (let i = 1; i < 7; i++) glare.push(tex(max(2, w >> i), max(2, h >> i))); this.own = { w, h, many, f, c, d, pic, glare };
    }
    open(v, many) { const gl = this.gl, o = this.own; if (o.w !== v.w || o.h !== v.h || o.many !== many) this.make(v.w, v.h, many); gl.bindFramebuffer(gl.FRAMEBUFFER, this.own.f); gl.viewport(0, 0, v.w, v.h); gl.depthMask(true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }
    pass(p, to, a, more, b) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(to.vx || 0, to.vy || 0, to.w, to.h); gl.useProgram(p); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, a.x); if (b) { gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, b.x); } this.st.set(p, { a: { i: 4 }, b: { i: 5 }, px: [1 / a.w, 1 / a.h], ...more }); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    close(v, target, more) {
      const gl = this.gl, { f, pic, glare: g, w, h } = this.own; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, pic.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      g.forEach((to, i) => this.pass(this.down, to, i ? g[i - 1] : pic, { first: i ? 0 : 1 })); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = g.length - 1; i > 0; i--) this.pass(this.up, g[i - 1], g[i], { k: .85 }); gl.disable(gl.BLEND);
      this.pass(this.last, { f: target, vx: v.x, vy: v.y, w: v.w, h: v.h }, pic, more, g[0]); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0); gl.enable(gl.DEPTH_TEST);
    }
  }

  class Rain extends Scene {
    constructor(st) {
      super(st, [['often', 'Missiles', 'In a second, while you hold', .2, 2, .05, .6], ['drops', 'Warheads', 'In one missile', 3, 80, 1, 30], ['height', 'Height', 'Where it opens, in metres', 40, 160, 1, 95], ['reach', 'Spread', 'How wide they strike', .2, 2, .05, 1], ['fall', 'Dive speed', 'Metres a second', 5, 80, 1, 24], ['size', 'Explosion size', '', .4, 2, .05, 1], ['thread', 'Smoke trails', 'How thick they are', 0, 2, .05, 1], ['curl', 'Curling', 'How much the trails wander', 0, 3, .05, 1], ['haze', 'Smoke in the air', '', 0, 3, .05, 1], ['flash', 'Brightness', 'Of the fire', .1, 3, .05, 1]]);
      const gl = this.gl; this.room = { kind: 0, half: [12, 8, 9] }; this.nozzle = true; this.far = 600; this.view = [0, -.19]; this.focus = [0, 3.5, -5.6]; this.away = 8.8; this.ball = 0; this.mid = null; this.pixels = 1.5e6; this.grip = new Grip(st, [1, .4, .1]); this.film = new Film(st);
      const flat = 'layout(location=0) in vec3 pos; uniform mat4 vp; out vec3 ws; ';
      this.sky = st.program(HEAD + flat + 'uniform vec3 eye; void main(){ ws=eye+pos*300.; gl_Position=vp*vec4(ws,1); }', HEAD + AIR + 'in vec3 ws; out vec4 o; uniform vec3 eye; void main(){ vec3 d=normalize(ws-eye); vec2 q=through(eye,eye+d*200.,steps,mix(.5,hash(gl_FragCoord.xy),.7)); float c=texture(grain,vec3(d.xz/(max(d.y,0.)+.22)*.10,.3)).r; vec3 s=mix(vec3(.020,.0125,.0085),vec3(.0030,.0032,.0045),smoothstep(-.02,.55,d.y))*(.4+1.2*c); o=vec4(veil(s,q),1); }');
      this.land = st.program(HEAD + flat + 'void main(){ ws=pos; gl_Position=vp*vec4(ws,1); }', HEAD + SOLID + `in vec3 ws; out vec4 o;
float rise(vec2 p,float far){ float a=texture(grain,vec3(p*.021,.2)).r*1.1+texture(grain,vec3(p.yx*.093+p*.03,.5)).r*.55; if(far<40.) a+=(texture(grain,vec3(p*.27+p.yx*.2,.8)).r*.22+texture(grain,vec3(p*1.1-p.yx*.6,.1)).r*.06)*smoothstep(40.,12.,far); return a; }
void main(){ float far=length(ws-eye); vec3 n=normalize(cross(dFdx(ws),dFdy(ws))); if(n.y<0.) n=-n; float e=max(.02,far*.004),h=rise(ws.xz,far); vec3 b=vec3(h-rise(ws.xz+vec2(e,0),far),e,h-rise(ws.xz+vec2(0,e),far))/e; n=normalize(vec3(b.xz*.55+n.xz,1.).xzy); float m=texture(grain,vec3(ws.xz*.05,.7)).r,w=texture(grain,vec3(ws.xz*.6,.4)).r; vec3 base=mix(vec3(.060,.048,.038),vec3(.15,.125,.10),m)*(.55+.9*w);
  o=vec4(veil(lit(ws,n,base,.80-.25*m),through(eye,ws,max(6.,steps*.5),mix(.5,hash(gl_FragCoord.xy),.7))),1); }`);
      this.block = st.program(HEAD + 'layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec4 own; layout(location=3) in vec4 a; layout(location=4) in vec4 b; uniform mat4 vp; out vec3 ws,nn,lp; out float hot; void main(){ vec3 A=a.xyz,B=b.xyz,D=cross(A,B); lp=pos*vec3(own.w,a.w,b.w); ws=own.xyz+A*lp.x+B*lp.y+D*lp.z; nn=A*nor.x+B*nor.y+D*nor.z; hot=pos.z; gl_Position=vp*vec4(ws,1); }', HEAD + SOLID + `in vec3 ws,nn,lp; in float hot; out vec4 o; uniform vec4 stuff; uniform float burn;
void main(){ vec3 n=normalize(nn); float g=texture(grain,ws*.16).r,f=texture(grain,ws*.9).r; n=normalize(n+(vec3(texture(grain,ws*.5+.3).r,f,texture(grain,ws*.5+.7).r)-.5)*.55*stuff.w); vec3 base=stuff.rgb*(1.+(-.55+.9*g+.35*f)*stuff.w); vec3 c=lit(ws,n,base,mix(.45,.92,stuff.w)); c+=heat(burn*2.2*smoothstep(-.34,-.5,hot))*.12; float far=length(ws-eye); if(far>4.) c=veil(c,through(eye,ws,7.,.5)); o=vec4(c,1); }`);
      this.thread = st.program(HEAD + `layout(location=0) in vec3 pos; uniform float curl,last; uniform highp sampler3D grain; out vec4 k; out vec3 ws; out vec3 glow; ` + WAY + `
vec3 smoke(float s,float now){ float old=now-s,own=.5+fract(c.y*13.); vec3 p=at(s),q=p*.031+c.y*vec3(3.,0.,7.); vec3 w=vec3(texture(grain,q).r,texture(grain,q+.37).r,texture(grain,q+.71).r)-.5,x=vec3(texture(grain,p*.11+c.y).r,.5,texture(grain,p*.11+.5-c.y).r)-.5; return p+(w*(.35*old+.8*old*old/(1.+old))+x*(.45*min(old*2.,1.)+.35*old))*own*curl*2.6*(d.w<0.?.45:1.)+vec3(.8,.5,.1)*old; }
void main(){ float now=t-a.w,end=min(now,b.w),from=max(0.,now-last),s=mix(end,from,pow(pos.y,1.5)); if(now<=0.||from>=end||c.z<=0.){ gl_Position=vec4(2,2,2,1); return; }
  vec3 p=smoke(s,now),go=smoke(s-.02,now)-smoke(s+.02,now),v=eye-p; float far=length(v),old=now-s; vec3 S=normalize(cross(go+1e-5,v)); float w=(.10+.62*sqrt(old)+.22*old)*(.55+.9*fract(c.y*7.))*c.z*(d.w<0.?1.2:.85); w=min(w,far*.10); ws=p+S*pos.x*w;
  k=vec4(pos.x,s*(d.w<0.?1.6:2.6)+c.y*50.,pow(1.-clamp(old/last,0.,1.),1.2)*smoothstep(0.,.05,old)*smoothstep(1.5,9.,far),old); float T=exp(-far*.0042); glow=vec3(exp(-old*(d.w<0.?7.:10.)),T,air_(p)); gl_Position=vp*vec4(ws,1); }`.replace('air_(p)', '0.'), HEAD + AIR + `in vec4 k; in vec3 ws,glow; out vec4 o; uniform float dark;
void main(){ float n=texture(grain,vec3(k.x*.16+k.y*.03,k.y*.21,k.y*.017)).r,m=texture(grain,vec3(k.x*.42+3.,k.y*.62,k.y*.05+n*.2)).r,e=1.-k.x*k.x; float body=e*1.25-(1.-n)*.85-(1.-m)*.55*min(1.,k.w*1.5+.3)+.10; float a=clamp(smoothstep(0.,.55,body)*k.z*dark*mix(.92,.62,min(1.,k.w*.4)),0.,.96); vec2 q=air(ws); float side=.55+.45*(m-.5)*2.+.25*e;
  vec3 c=vec3(.115,.105,.10)*(FIRE*q.x*side*1.1+NIGHT*2.2)+heat(1.5*glow.x)*vec3(.5,.42,.4)*side; o=vec4(veil(c,vec2(q.x*(1.-glow.y)*.35,glow.y))*a,a); }`);
      // Things that burn while they fly: a point too bright for the film, drawn long by its own speed, with a torn wake.
      this.streak = st.program(HEAD + 'layout(location=0) in vec3 pos; uniform float px,kind; out vec2 q; out vec4 k; ' + WAY + `void main(){ float now=t-a.w; if(now<0.||now>b.w||c.x<=0.){ gl_Position=vec4(2,2,2,1); return; }
  vec3 p=at(now),go=speed(now),v=eye-p; float far=length(v),l=length(go); vec3 S=normalize(cross(go+1e-5,v)); float w=c.x,thin=far*(kind>.5?.75:1.0)/px,wide=max(w,thin); float back=kind>.5?l*.055+w*2.:max(l*.075,w*9.); vec3 D=go/l; q=vec2(pos.x*4.,pos.y); vec3 head=p+D*wide*2.; gl_Position=vp*vec4(mix(head,p-D*back,pos.y)+S*pos.x*wide*4.,1);
  float left=b.w-now; k=vec4(w/wide*exp(-far*.0045)*(kind>.5?smoothstep(0.,.5,left)*(1.6+2.*fract(c.y*9.)):1.)*smoothstep(.2,1.,far),c.y,back/wide,d.w<0.?1.:0.); }`, HEAD + COLOUR + `in vec2 q; in vec4 k; out vec4 o; uniform float t,kind,flash; uniform highp sampler3D grain;
void main(){ float y=clamp(q.y,0.,1.),x=abs(q.x); if(kind>.5){ o=vec4(heat(exp(-x*x*(1.6+5.*y))*k.x*4.*(1.-y)*smoothstep(0.,.25,y))*flash,0); return; }
  float n=texture(grain,vec3(q.x*.06+k.y*9.,y*.55-t*2.3,k.y*4.+t*.4)).r,m=texture(grain,vec3(q.x*.15+k.y*3.,y*1.7-t*5.1,k.y+t)).r; float beat=.75+.5*texture(grain,vec3(t*3.1,k.y*17.,.5)).r; float r=smoothstep(0.,.06,y);
  float core=exp(-x*x*3.2)*r*exp(-y*7.)*11.*beat; float w=.75+1.5*y; float wake=exp(-x*x/(w*w)*1.1)*smoothstep(.28+.35*y,.80,n*.6+m*.5)*pow(1.-y,1.6)*r*4.; if(k.w>.5){ core=exp(-x*x*2.2)*r*16.*exp(-y*3.4)*(1.+.35*sin(y*46.)*exp(-y*5.)); wake*=1.6; } float edge=smoothstep(4.,2.6,x); o=vec4(heat((core+wake)*k.x*edge)*flash,0); }`);
      this.boom = st.program(HEAD + `layout(location=0) in vec3 pos; layout(location=2) in vec4 a; layout(location=3) in vec4 b; layout(location=4) in vec4 c; uniform vec3 eye; uniform mat4 vp; out vec3 q; out vec3 ws; flat out vec4 k; out vec2 fog; ` + AIR + `void main(){ vec3 v=eye-a.xyz; v.y=0.; vec3 f=normalize(v),S=vec3(f.z,0,-f.x); float h=pos.y; ws=a.xyz+S*pos.x*.5*a.w+vec3(0,h*a.w-.02*a.w,0)+f*a.w*.12; q=vec3(pos.x*.5*c.x+.5,1.-h,0.); k=b; fog=through(eye,a.xyz+vec3(0,a.w*.3,0),7.,.5); gl_Position=vp*vec4(ws,1); }`, HEAD + AIR + `in vec3 q,ws; flat in vec4 k; in vec2 fog; out vec4 o; uniform highp sampler2DArray reel; uniform float flash; // k: picture, which film, how bright, how much smoke is left
vec3 look(float i){ vec2 p=clamp(q.xy,.006,.994),u=(vec2(mod(i,8.),floor(i/8.))+p)/8.; return vec3(texture(reel,vec3(u,k.y*3.)).r,texture(reel,vec3(u,k.y*3.+1.)).r,texture(reel,vec3(u,k.y*3.+2.)).r); }
void main(){ float i=floor(k.x); vec3 s; float h=k.x-i; vec2 mu=(vec2(mod(i,8.),floor(i/8.))+clamp(q.xy,.06,.94))/8.; float full=textureLod(reel,vec3(mu,k.y*3.+2.),3.5).r+.06,about=textureLod(reel,vec3(mu,k.y*3.),3.5).r/full+.02,open_=textureLod(reel,vec3(mu,k.y*3.+1.),3.5).r/full+.03; if(k.y>2.5){ float j=mod(i+32.,64.); s=mix(mix(look(j),look(mod(j+1.,64.)),h),mix(look(i),look(mod(i+1.,64.)),h),1.-abs(k.x/32.-1.)); } else s=mix(look(i),look(min(63.,i+1.)),h);
  vec2 e=vec2((q.x-.5)*2.,max(0.,.55-q.y)*1.75); float torn=texture(grain,vec3(q.xy*.12+k.y*.3,k.x*.002)).r-.5,rim=1.-smoothstep(.62,.97,length(e)+torn*.45); s.z*=rim; s.x*=sqrt(rim); if(k.y<2.5){ s.x=min(1.,s.x*pow(clamp(s.x/about,.3,1.25),3.2)); s.y=min(1.,s.y*pow(clamp(s.y/open_,.35,1.5),1.6)); } float f=s.x*s.x*6.*k.z,al=s.z*k.w; if(al<.004&&f<.004) discard; vec2 l=air(ws); float deep=s.y*s.y; if(k.y<2.5) f=.24*pow(f,1.5)*(.25+1.5*deep); l.x=l.x/(1.+4.*l.x); vec3 base=k.y>2.5?vec3(.09,.08,.075):k.y>1.5?vec3(.125,.092,.066):vec3(.115,.10,.092);
  vec3 c=base*(FIRE*l.x*(.04+3.2*deep)+NIGHT*7.*deep)*al+heat(f*(k.y>2.5?1.5:1.35))*flash*min(1.,k.w*1.3); o=vec4(c*fog.y+(FIRE*fog.x+NIGHT*1.6*(1.-fog.y))*al,al); }`);
      this.build(st);
      const s = strip(SEG), q = strip(1), quad = () => st.mesh(q.pos, null, q.idx); this.lines = st.many(st.mesh(s.pos, null, s.idx), 4, DROPS); this.heads = st.many(quad(), 4, DROPS); this.bits = st.many(quad(), 4, SPARKS); this.fires = st.many(quad(), 3, BOOMS);
      const tex = (form, w, h, d, wrap) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, x); gl.texStorage3D(gl.TEXTURE_3D, 1, form, w, h, d); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, p, gl.LINEAR); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, wrap); return x; };
      this.vol = tex(gl.RG16F, NX, NY, NZ, gl.CLAMP_TO_EDGE); this.grain = tex(gl.R8, 48, 48, 48, gl.REPEAT); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, 48, 48, 48, gl.RED, gl.UNSIGNED_BYTE, Rain.noise(48)); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      this.ready = this.load();
      this.lit = new Float32Array(CELLS); this.fog = new Float32Array(CELLS); this.a = new Float32Array(CELLS); this.b = new Float32Array(CELLS); this.up = new Float32Array(CELLS * 2); this.lampAt = new Float32Array(LAMPS * 4); this.lampK = new Float32Array(LAMPS); this.expose = 1; this.reset();
    }
    /// The filmed explosions: three of them and a fire that goes on, each as fire, openness and cover.
    async load() {
      if (typeof createImageBitmap === 'undefined' || typeof document === 'undefined') return; const gl = this.gl; let n = 0; this.reel = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.reel); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 6, gl.R8, 2048, 2048, 12); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      await Promise.all(['a', 'b', 'c', 'd'].flatMap((k, i) => ['fire', 'shape', 'cover'].map(async (part, j) => { const r = await fetch(`../media/breakable/touch-lab/boom-${k}-${part}.webp`); if (!r.ok) throw new Error('missing: ' + r.url); const pic = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.reel); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i * 3 + j, 2048, 2048, 1, gl.RED, gl.UNSIGNED_BYTE, pic); pic.close(); n++; })));
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.reel); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); this.shown = n === 12;
    }
    /// Ground, ruins, stones, the tube in the hand and the missile.
    build(st) {
      const r = dice(5), pos = [], idx = [], A = 200, B = 130; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const a = i / A * 2 * PI, d = .15 * (260 / .15) ** (j / B), x = sin(a) * d, z = 1.5 - cos(a) * d; pos.push(x, high(x, z), z); if (i < A && j < B) { const q = j * (A + 1) + i; idx.push(q, q + 1, q + A + 2, q, q + A + 2, q + A + 1); } } this.ground = st.mesh(pos, null, idx);
      const box = [], put = (p, s, yaw = 0, tip = 0, lean = 0) => { const c = cos(yaw), n = sin(yaw), a = V.unit([c, lean, -n]), up = V.unit(V.sub([tip * n, 1, tip * c], a.map(x => x * V.dot([tip * n, 1, tip * c], a)))); box.push([...p, s[0] / 2, ...a, s[1] / 2, ...up, s[2] / 2]); };
      // What is left of concrete houses: columns, floors with holes, bits of wall, and heaps at their feet.
      for (const [X, Z, yaw, bays, deep, tall] of [[-46, -62, .35, 5, 3, 5], [-74, -98, -.2, 6, 3, 7], [44, -74, -.45, 4, 3, 6], [78, -112, .2, 6, 3, 8], [-17, -150, .1, 7, 3, 5], [40, -165, -.1, 6, 3, 9], [-100, -48, .9, 5, 3, 4], [104, -58, -1, 5, 3, 5]]) {
        const base = high(X, Z) - .8, W = 4.6, H = 3.4, c = cos(yaw), n = sin(yaw), at = (x, y, z) => [X + c * x + n * z, base + y, Z - n * x + c * z], left = Array.from({ length: (bays + 1) * (deep + 1) }, (_, i) => { const x = i % (bays + 1); return max(1, floor(tall * (.35 + .65 * (.5 + .5 * sin(x * 1.3 + X))) * (.6 + .5 * r()))); }), h = (x, z) => left[x + z * (bays + 1)];
        for (let z = 0; z <= deep; z++) for (let x = 0; x <= bays; x++) { const k = h(x, z), stump = r(); put(at(x * W, (k - .5 + stump * .5) * H / 2 + H * .0, z * W), [.5, (k - .5 + stump * .5) * H, .5], yaw);
          if (x < bays && z < deep) { const m = min(k, h(x + 1, z), h(x, z + 1), h(x + 1, z + 1)); for (let f = 1; f <= m; f++) if (r() < .84) put(at((x + .5) * W, f * H - .15, (z + .5) * W), [W + .3, .28, W + .3], yaw); else put(at((x + .5) * W, f * H - 1.3, (z + .5) * W), [W, .28, W], yaw, (r() - .5) * .9, .45 * (r() - .5)); }
          if (x < bays) { const m = min(k, h(x + 1, z)); for (let f = 0; f < m; f++) if ((z === 0 || z === deep) && r() < .62) { put(at((x + .5) * W, f * H + .5, z * W), [W, 1, .24], yaw); if (r() < .6) put(at((x + .5) * W, f * H + H - .4, z * W), [W, .7, .24], yaw); if (r() < .7) put(at((x + r() * .8 + .1) * W, f * H + H / 2, z * W), [1.1, H, .24], yaw); } } }
        for (let i = 0; i < 46; i++) { const x = (r() * 1.5 - .25) * bays * W, z = (r() * 1.9 - .3) * deep * W, s = .4 + 2.2 * r() ** 2; const p = at(x, 0, z); p[1] = high(p[0], p[2]) + s * .12; put(p, [s, s * (.15 + .35 * r()), s * (.5 + .6 * r())], r() * 6, (r() - .5) * 1.1, (r() - .5) * .9); }
      }
      for (let i = 0; i < 1100; i++) { const a = r() * 6.283, d = 3 + 95 * r() ** 1.5, x = sin(a) * d, z = 1.5 - cos(a) * d, s = (.05 + .6 * r() ** 4) * (1 + d * .022); put([x, high(x, z) + s * .1, z], [s, s * (.3 + .5 * r()), s * (.5 + .7 * r())], r() * 6, (r() - .5) * 1.4, (r() - .5) * 1.2); }
      for (const [x, z, l] of [[-21, -34, .10], [-30, -64, -.05], [-37, -95, .16], [24, -46, -.22]]) { const y = high(x, z); put([x + l * 4, y + 4.2, z], [.24, 9, .24], 0, 0, 0); put([x + l * 4, y + 8, z], [2.4, .16, .16], .5); }
      this.blocks = st.many(st.mesh(CUBE.pos, CUBE.nor, CUBE.idx), 3, box.length); this.blocks.data.set(box.flat()); st.send(this.blocks, box.length);
      this.dart = st.many(Rain.turned(st, [[-.5, 0], [-.5, .036], [-.485, .046], [-.40, .046], [-.40, .042], [.18, .042], [.18, .0455], [.20, .0455], [.20, .042], [.30, .040], [.40, .029], [.47, .012], [.5, .001]], true, this.constructor.sides), 3, 24);
      this.tube = st.many(Rain.turned(st, [[.02, .050], [.0, .050], [.0, .064], [-.05, .066], [-.05, .058], [-.30, .058], [-.30, .063], [-.36, .063], [-.36, .058], [-.95, .058], [-.95, .066], [-1.05, .070], [-1.05, .05]], false, this.constructor.sides), 3, 2);
    }
    /// A round thing from its outline: how far along, how thick. Fins for the missile.
    static turned(st, line, fins, N = 20) {
      const pos = [], nor = [], idx = []; for (let k = 0; k + 1 < line.length; k++) { const [z0, a0] = line[k], [z1, a1] = line[k + 1], l = hypot(z1 - z0, a1 - a0) || 1, turn = z1 >= z0 ? 1 : -1, nz = -(a1 - a0) / l * turn, nr = abs(z1 - z0) / l; for (let i = 0; i < N; i++) { const b = pos.length / 3; for (const [q, z, w] of [[i, z0, a0], [i + 1, z0, a0], [i + 1, z1, a1], [i, z1, a1]]) { const a = (q + (N < 9 ? .5 : 0)) / N * 2 * PI; pos.push(cos(a) * w, sin(a) * w, z); nor.push(cos(a) * nr, sin(a) * nr, nr < .01 ? (a1 > a0 ? -1 : 1) : nz); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); } }
      if (fins) for (let i = 0; i < 8; i++) { const a = (i % 4) * PI / 2 + PI / 4, x = cos(a), y = sin(a), s = i < 4 ? [[-.49, .04], [-.50, .105], [-.45, .105], [-.36, .04]] : [[.02, .04], [.03, .075], [.055, .075], [.11, .04]], b = pos.length / 3; for (const [z, w] of s) { pos.push(x * w, y * w, z); nor.push(-y, x, 0); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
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
      if (!this.vol) return; this.t = 0; this.rnd = dice(31); this.next = this.bit = 0; this.shells = []; this.due = []; this.flares = []; this.fireAt = []; this.lines.data.fill(0); this.bits.data.fill(0); this.lit.fill(0); this.fog.fill(.12); this.grip.reset(); this.dirty = true;
      // It opens in the middle of a strike.
      for (const [x, z, w] of [[16, -62, 6.6], [-22, -78, 4.6], [4, -70, 3.0]]) this.open([x, this.set.height, z + 19], [0, 0, -1], 7 - w); for (let i = 0; i < 70; i++) this.step(.1, [], false);
    }
    /// Where the thing in row o of a list is, s seconds after it left.
    way(D, o, s) { const k = D[o + 15], q = (1 - exp(-k * s)) / k; return [D[o] + D[o + 12] * s + D[o + 4] * q, D[o + 1] + D[o + 13] * s + D[o + 5] * q - .5 * D[o + 11] * s * s, D[o + 2] + D[o + 14] * s + D[o + 6] * q]; }
    put(m, i, p, t, u, end, size, smoke, g, f, k) { m.data.set([...p, t, ...u, end, size, this.rnd(), smoke, g, ...f, k], i * 16); this.dirty = true; return i * 16; }
    row() { const i = this.next; this.next = (i + 1) % DROPS; return i; }
    /// A missile is pushed out of the tube, lights up and gets faster and faster; after T seconds it is at 'to', far overhead.
    shoot(from, dir, to) { const T = 1.9, f = V.unit(V.add(dir, [0, .55, 0])).map(x => x * 9), q = (1 - exp(-PUSH * T)) / PUSH, u = [0, 1, 2].map(c => (to[c] - from[c] - f[c] * T) / q), o = this.put(this.lines, this.row(), from, this.t, u, T, .045, 1.1, 0, f, PUSH), flat = hypot(dir[0], dir[2]) || 1; this.shells.push({ to, ahead: [dir[0] / flat, 0, dir[2] / flat], from: this.t, at: this.t + T, row: o }); }
    /// The warheads are let go one after another, already on their way down. They keep some of the missile's way ahead; some fly in groups.
    open(p, ahead, t) {
      const { set: S, rnd: r } = this, n = max(1, floor(S.drops * sqrt(this.ease))), D = this.lines.data;
      for (let i = 0; i < n;) {
        const a = r() * 6.283, w = sqrt(r()) * 27 * S.reach, many = r() < .6 ? 1 : 2 + floor(r() * 3), late = r() * OPEN, dive = S.fall * (.8 + .4 * r());
        for (let m = 0; m < many && i < n; m++, i++) {
          const b = many > 1 ? 7 : 0, u = [cos(a) * w + (r() - .5) * b + ahead[0] * 19, 0, sin(a) * w + (r() - .5) * b + ahead[2] * 19], at = V.add(p, [(r() - .5) * 4, (r() - .5) * 9, (r() - .5) * 4]), o = this.put(this.lines, this.row(), at, t + late + m * .09 * r(), u, 40, .085 + .06 * r() ** 2, .75 + .6 * r(), 7, [0, -dive * (.95 + .1 * r()), 0], DRAG);
          let lo = 0, hi = 40; for (let c = 0; c < 26; c++) { const s = (lo + hi) / 2, w = this.way(D, o, s); if (w[1] > high(w[0], w[2])) lo = s; else hi = s; } D[o + 7] = hi; this.due.push({ at: D[o + 3] + hi, p: this.way(D, o, hi) });
        }
      }
    }
    /// A warhead strikes: a fireball or a burst of earth, and sparks thrown far.
    strike(p, t) {
      const r = this.rnd, earth = r() < .55, wide = (earth ? 7 + 8 * r() : 12 + 13 * r() ** 2) * this.set.size; this.flares.push({ p, t, wide, seed: r() * 64, film: earth ? 2 : r() < .5 ? 0 : 1, flip: r() < .5 ? -1 : 1, k: .8 + .4 * r(), rate: (earth ? 1.15 : .95) * (.9 + .25 * r()) });
      if (r() < (earth ? .22 : .7)) this.fireAt.push({ p, t: t + .25, wide: (2.2 + 4.2 * r() ** 2) * this.set.size, on: 7 + 9 * r(), flip: r() < .5 ? -1 : 1, off: r() * 64, k: .8 + .4 * r() }); if (this.fireAt.length > 60) this.fireAt.shift();
      for (let i = 0, n = floor((earth ? 9 : 16) * (.6 + .8 * r()) * this.ease); i < n; i++) { const a = r() * 6.283, w = 3 + 17 * r() ** 1.5, y = 6 + 24 * r() ** 1.4; this.bit = (this.bit + 1) % SPARKS; this.put(this.bits, this.bit, V.add(p, [0, .5, 0]), t + .02, [cos(a) * w, 0, sin(a) * w], min(1 + 2.2 * r(), y / 5.2), .035 + .05 * r() ** 2, 0, 9.8, [0, y, 0], .55); }
    }
    step(dt, hands, auto) {
      const { set: S, rnd: r } = this, t = this.t += dt;
      const jets = this.grip.step(this.stage, dt, hands, auto, 6, 2.2, .10); let n = 0;
      for (const j of jets) {
        if (j.seen) { const [A, B] = side(j.dir); this.tube.data.set([...j.from, 1, ...A, 1, ...B, 1], n++ * 12); }
        if (!j.on) continue; if (j.hit) j.due = 1; else j.due += dt * S.often * j.gout.rate; if (j.due < 1) continue; j.due = 0;
        // They strike the ground that is pointed at, or some way off if that is the sky; the missile opens above and a little before it.
        const d = j.dir, flat = hypot(d[0], d[2]) || 1, s = max(30, min(115, d[1] < -.012 ? j.from[1] / -d[1] * flat : 72)), x = max(-100, min(100, j.from[0] + d[0] / flat * s + (r() - .5) * 7)), z = max(-135, min(30, j.from[2] + d[2] / flat * s + (r() - .5) * 7)); this.shoot(V.add(j.from, d, .3), d, [x - d[0] / flat * 19, S.height + (r() - .5) * 8, z - d[2] / flat * 19]);
      } this.stage.send(this.tube, n);
      this.shells = this.shells.filter(s => { if (s.at > t) return true; this.open(s.to, s.ahead, s.at); return false; });
      this.due = this.due.filter(d => { if (d.at > t) return true; this.strike(d.p, d.at); return false; });
      this.flares = this.flares.filter(f => (t - f.t) * f.rate < STAY).slice(-BOOMS);
      const { a, b, lit, fog, up } = this, add = (p, k, g) => { const x = (p[0] - LOW[0]) / WIDE[0] * NX | 0, y = max(0, p[1] - LOW[1]) / WIDE[1] * NY | 0, z = (p[2] - LOW[2]) / WIDE[2] * NZ | 0; if (x >= 0 && z >= 0 && x < NX && y < NY && z < NZ) g[x + NX * (y + NY * z)] += k; };
      a.fill(0); const F = this.fires.data, lamps = []; n = 0; this.fireAt = this.fireAt.filter(f => t - f.t < f.on); const all = [...this.flares, ...this.fireAt]; all.sort((p, q) => (q.p[0] ** 2 + (q.p[2] - 1.5) ** 2) - (p.p[0] ** 2 + (p.p[2] - 1.5) ** 2)); // far ones first, so that near smoke covers them
      for (const f of all.slice(-BOOMS)) {
        if (f.on) { const age = t - f.t, e = cut(0, 1.2, age) * (1 - cut(f.on * .45, f.on, age)); if (age < 0) continue; const w = f.wide * (.35 + .65 * e), beat = .85 + .15 * sin(t * 13 + f.off) * sin(t * 7.3 + f.off * 2); F.set([...f.p, w, (f.off + age * 19) % 64, 3, f.k * min(1, e * 2), .65 * min(1, e * 2), f.flip, age, f.off, 0], n++ * 12); const l = e * beat * w * w * S.flash; add([f.p[0], f.p[1] + 2, f.p[2]], l * .075, a); add([f.p[0], f.p[1] + 5, f.p[2]], dt * w * w * .004, fog); lamps.push([l * .55, f.p[0], f.p[1] + w * .35, f.p[2], w * w * .25]); continue; }
        const age = max(0, t - f.t) * f.rate, i = min(63, 63 * (age / LONG) ** (1 / 1.55)), hot = (f.film === 2 ? .16 : 1) * cut(0, .09, age) * (exp(-age * 1.9) + .9 * exp(-age * 9)), k = hot * f.k * S.flash; F.set([...f.p, f.wide, i, f.film, f.k * (1 + .8 * exp(-age * 9)), (f.film === 2 ? .85 : .9) * (1 - cut(1.4, STAY, age)) ** 1.3, f.flip, age, f.seed, 0], n++ * 12);
        const e = k * f.wide * f.wide; add([f.p[0], f.p[1] + f.wide * .28, f.p[2]], e * .034, a); add([f.p[0], f.p[1] + 2 + f.wide * .2 * min(3, age), f.p[2]], dt * f.wide * f.wide * .0011 * exp(-age * .5), fog); if (e > .5) lamps.push([e, f.p[0], f.p[1] + f.wide * (.12 + .2 * min(1, age)), f.p[2], f.wide * f.wide * .10]);
      }
      this.count = n; this.stage.send(this.fires, this.shown ? n : 0); lamps.sort((p, q) => q[0] - p[0]); this.lampK.fill(0); lamps.slice(0, LAMPS).forEach((l, i) => { this.lampAt.set(l.slice(1), i * 4); this.lampK[i] = l[0] * 1.5; });
      const D = this.lines.data; for (let o = 0; o < DROPS * 16; o += 16) { const s = t - D[o + 3]; if (D[o + 8] && s > 0 && s < D[o + 7]) { const p = this.way(D, o, s); add(p, D[o + 8] * 2.4, a); add(p, dt * .05, fog); } }
      n = 0; for (const s of this.shells.slice(0, 24)) { const p = this.way(D, s.row, t - s.from), d = V.unit(V.sub(this.way(D, s.row, t - s.from + .02), p)), [A, B] = side(d); this.dart.data.set([...V.add(p, d, .55), 1, ...A, 1, ...B, 1], n++ * 12); add(p, 1.6, a); } this.stage.send(this.dart, n);
      // The light spreads out from cell to cell, near and far; smoke does so slowly, and rises.
      b.set(a); this.blur(b, .80); this.blur(b, .80); this.blur(a, .45); this.blur(a, .45); const go = settle(16, dt), keep = exp(-.10 * dt), rise = min(.5, dt * .22); let sum = 0; for (let i = 0; i < CELLS; i++) { lit[i] += (a[i] * 1.5 + b[i] * 4.6 - lit[i]) * go; sum += lit[i]; }
      for (let z = 0; z < NZ; z++) for (let y = NY - 1; y >= 0; y--) for (let x = 0; x < NX; x++) { const i = x + NX * (y + NY * z), under = y ? fog[i - NX] : fog[i]; fog[i] = min(1.6, .10 + (fog[i] + (under - fog[i]) * rise - .10) * keep); } this.blur(fog, min(.4, dt * .5));
      for (let i = 0; i < CELLS; i++) { up[i * 2] = lit[i]; up[i * 2 + 1] = fog[i]; } this.expose += (1.35 / (1 + sum / CELLS * .9) - this.expose) * settle(2.2, dt); // the eye gets used to a brighter night
      const gl = this.gl; gl.bindTexture(gl.TEXTURE_3D, this.vol); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, NX, NY, NZ, gl.RG, gl.FLOAT, up);
      if (this.dirty) { this.dirty = false; this.heads.data.set(D); this.stage.send(this.lines, DROPS); this.stage.send(this.heads, DROPS); this.stage.send(this.bits, SPARKS); }
    }
    /// Every line of cells there and back along each of the three ways.
    blur(g, k) { const q = 1 - k, run = (o, s, n) => { let v = g[o]; for (let i = 0; i < n; i++) { const j = o + i * s; v = g[j] = g[j] * q + v * k; } for (let i = n - 1; i >= 0; i--) { const j = o + i * s; v = g[j] = g[j] * q + v * k; } };
      for (let z = 0; z < NZ; z++) for (let y = 0; y < NY; y++) run(NX * (y + NY * z), 1, NX); for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) run(x + NX * NY * z, NX, NY); for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) run(x + NX * y, NX * NY, NZ); }
    /// Two eyes cost twice, so there the way through the smoke is taken in longer strides.
    draw(st, v) {
      if (v.shadow) return; const gl = this.gl, S = this.set, screen = !!v.view, all = { t: this.t, haze: S.haze, flash: S.flash, steps: screen ? max(12, min(28, 28e6 / (v.w * v.h))) * (this.ease > .6 ? 1 : .6) : this.ease > .6 ? 14 : 9, vol: { i: 1 }, grain: { i: 2 }, reel: { i: 3 }, lamp: { v4: this.lampAt } }; this.film.open(v, screen ? 4 : 2);
      [[gl.TEXTURE_3D, this.vol], [gl.TEXTURE_3D, this.grain], [gl.TEXTURE_2D_ARRAY, this.reel]].forEach(([k, x], i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(k, x); });
      const lamps = p => { if (p.at.lampK) gl.uniform1fv(p.at.lampK, this.lampK); }, solid = (m, stuff, burn = 0) => { st.set(this.block, { stuff, burn }); st.draw(m, m.count); };
      st.use(this.block, v, all); lamps(this.block); solid(this.tube, [.020, .022, .020, 0]); solid(this.dart, [.055, .058, .052, 0], 1); solid(this.blocks, [.17, .155, .14, 1]); st.use(this.land, v, all); lamps(this.land); st.draw(this.ground); gl.depthFunc(gl.LEQUAL); st.use(this.sky, v, all); st.draw(this.box ||= st.mesh(CUBE.pos, CUBE.nor, CUBE.idx)); gl.depthFunc(gl.LESS);
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); st.use(this.thread, v, { ...all, curl: S.curl, last: 5.5, dark: S.thread }); st.draw(this.lines, this.lines.count); st.use(this.boom, v, all); st.draw(this.fires, this.fires.count);
      gl.blendFunc(gl.ONE, gl.ONE); st.use(this.streak, v, { ...all, px: v.h, kind: 0 }); st.draw(this.heads, this.heads.count); st.set(this.streak, { kind: 1 }); st.draw(this.bits, this.bits.count); gl.disable(gl.BLEND); gl.depthMask(true); this.film.close(v, st.target, { expose: this.expose, flat_: screen ? 1 : 0, t: this.t });
    }
  }
  // ---------- The same strike, built of cubes like the flamethrower: white studio, coal and fire ----------
  const MANY = 640, TAIL = 64, LAST = 3.6;
  /// n cubes in one mesh; a cube finds its own number from the number of its corner.
  const crowd = (st, n) => { const pos = [], nor = [], idx = [], c = CUBE.pos.length / 3; for (let i = 0; i < n; i++) { pos.push(...CUBE.pos); nor.push(...CUBE.nor); for (const k of CUBE.idx) idx.push(k + i * c); } return st.mesh(pos, nor, idx); };
  const ROLL = `float rnd(float n){ return fract(sin(n*12.9898)*43758.5453); } mat3 turn(vec3 a,float w){ a=normalize(a); float c=cos(w),s=sin(w),q=1.-c; return mat3(c+a.x*a.x*q,a.y*a.x*q+a.z*s,a.z*a.x*q-a.y*s,a.x*a.y*q-a.z*s,c+a.y*a.y*q,a.z*a.y*q+a.x*s,a.x*a.z*q+a.y*s,a.y*a.z*q-a.x*s,c+a.z*a.z*q); }
`;
  const PAPER = LIGHT + `vec3 far_(vec3 c,vec3 p){ vec3 d=p-eye; float l=length(d); return mix(c,mix(vec3(.60),vec3(.30),smoothstep(-.02,.75,d.y/l)),1.-exp(-l*l*.000026)); }
`;
  class Cubes extends Rain {
    static sides = 4; // missile and launcher are blocks too
    constructor(st) {
      super(st); const C = CUBE.pos.length / 3, out = 'out vec3 ws,nn; out vec2 k; ', gone = '{ gl_Position=vec4(2,2,2,1); return; }', flat = 'layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; ', both = (vs, fs) => [st.program(vs, fs), st.program(vs, NONE)];
      this.sun = { dir: [.62, .74, .34], at: [0, 14, -62], r: 74 }; for (const s of this.list) if (s[0] === 'size') s[1] = 'Explosion size'; this.list = this.list.filter(s => s[0] !== 'haze');
      const fs = HEAD + PAPER + SKIN + `in vec3 ws,nn; in vec2 k; out vec4 o; uniform float flash; void main(){ vec3 n=normalize(nn),V=normalize(eye-ws),r=reflect(-V,n); float s=shade(ws+n*.3,n),up=.5+.5*n.y,open=k.y; vec3 b=skin(k.x);
  vec3 c=b*(vec3(1.05,1.02,.98)*max(dot(n,sun),0.)*s*2.3+(vec3(.40,.41,.43)*up+.15+.30*max(dot(n,normalize(vec3(.1,.35,1.))),0.))*mix(.25,1.,open)); float fr=.045+.45*pow(1.-max(dot(n,V),0.),5.); c+=(smoothstep(.55,.9,dot(r,sun))*1.6*s+.28*max(r.y,0.))*fr*open; c+=b*smoothstep(.45,1.,k.x)*.75*flash; o=vec4(film(far_(c,ws)),1); }`;
      this.blast = both(HEAD + flat + 'layout(location=2) in vec4 a; layout(location=3) in vec4 b; layout(location=4) in vec4 c; uniform mat4 vp; uniform highp sampler3D grain; uniform float more; ' + out + ROLL + `void main(){
  float id=float(gl_VertexID/${C}),z=id+c.z*37.,r1=rnd(z),r2=rnd(z+.31),r3=rnd(z+.67),r4=rnd(z+.83),age=c.y,W=a.w,size,hot,open=1.; vec3 p;
  if(b.y>2.5){ // a fire that goes on: cubes rise, tear loose and shrink, again and again
    if(id>80.) ${gone} float go=age*(.55+.5*r4)+r1,s=fract(go),n=floor(go),x=rnd(z+n*3.1),y=rnd(z+n*5.7); p=vec3((x-.5)*W*.75*(1.-.55*s),s*W*(.35+.55*r2),(y-.5)*W*.5*(1.-.55*s)); p.xz+=(vec2(texture(grain,p*.09+vec3(0,-age*.25,c.z)).r,texture(grain,p*.09+vec3(.5,-age*.25,c.z)).r)-.5)*W*.5*s; hot=1.15-1.05*s-.25*r3; size=W*.050*(.6+.8*r3)*smoothstep(0.,.08,s)*(1.-.75*s)*min(1.,b.w*1.6);
  } else {
    bool earth=b.y>1.5; float up=r2*1.05-.05,q=r1*6.2832,s=sqrt(max(0.,1.-up*up)),deep=pow(r3,.42); vec3 d=vec3(cos(q)*s,up,sin(q)*s); // where it goes: a dome of several heads, not a ball
    float head=.62+1.35*texture(grain,d*.33+c.z*.17).r*texture(grain,d*.8+c.z*.31).r,grow=1.-exp(-age*(earth?4.2:3.1)); p=d*deep*head*W*.42*grow*(earth?vec3(.8,1.35,.8):vec3(1));
    p.y+=W*(earth?.05*age:.17*age/(1.+.22*age))*(1.1-.5*s*deep); float roll=min(age*.55,1.4)*(earth?0.:1.); p.xz*=1.+.22*roll*(d.y-.35); p.y-=.06*W*roll*deep*s; // the edge rolls outward and down
    if(earth) p.y=max(p.y-1.6*age*age*(.3+r4),.04*W*r4); vec3 w=vec3(texture(grain,p*.021+vec3(c.z,0,age*.03)).r,texture(grain,p*.021+vec3(.4,c.z,age*.03)).r,texture(grain,p*.021+vec3(.7,age*.03,c.z)).r)-.5; p+=w*W*.42*min(1.,age*.8);
    float lump=texture(grain,p*.035+vec3(0,-age*.05,c.z)).r; hot=(earth?.70:1.25)*exp(-age*(earth?2.6:.62)*(.65+.7*r4))-(1.3*(lump-.42)+.34*(deep-.6))*smoothstep(0.,.5,age)+.35*exp(-age*8.); open=mix(.25,1.1,smoothstep(.45,1.,deep));
    float end=(earth?2.2:3.0)+1.9*r4; if(age>=end) ${gone} size=W*(.013+.030*r2*r4+(r3>.95?.016:0.))*more*(.45+.75*grow)*(1.-smoothstep(end-1.5,end,age));
  }
  if(size<.004) ${gone} p.y=max(p.y,size*.4); mat3 R=turn(vec3(r1,r2,r3)-.5,r4*6.+age*(r1-.5)*2.2*exp(-age*.3)); ws=a.xyz+p+R*pos*size*.74; nn=R*nor; k=vec2(clamp(hot,0.,1.2),open); gl_Position=vp*vec4(ws,1); }`, fs);
      this.tail = both(HEAD + flat + 'uniform float curl,thick; uniform highp sampler3D grain; ' + out + ROLL + WAY + `void main(){
  float id=float(gl_VertexID/${C}),now=t-a.w,ds=${(LAST / TAIL).toFixed(4)}*(d.w<0.?.45:1.); if(now<=0.||c.x<=0.) ${gone} float n=floor(now/ds)-id+1.,s=id<.5?now:n*ds; if(id<.5?now>b.w:(n<0.||s>b.w)) ${gone} // a cube of smoke stays where the warhead let go of it
  float old=now-s,z=n+c.y*91.,r1=rnd(z),r2=rnd(z+.37),r3=rnd(z+.71),last=${LAST.toFixed(1)}*(d.w<0.?.45:1.); if(id<.5) z=c.y*91.; vec3 p=at(s),q=p*.031+c.y*vec3(3.,0.,7.); p+=(vec3(texture(grain,q).r,texture(grain,q+.37).r,texture(grain,q+.71).r)-.5)*(.5*old+.8*old*old/(1.+old))*curl*2.2+(vec3(r1,r2,r3)-.5)*min(1.,old*2.)*(.35+.25*old);
  float young=exp(-old*(d.w<0.?5.:3.2)),size=id<.5?.42:(.12+.26*r2*r2+.24*sqrt(old))*c.z*thick*smoothstep(0.,.05,old)*(1.-smoothstep(last*.35,last,old)); if(d.w<0.) size*=id<.5?.10:.50*smoothstep(0.,.15,old)+.10; size=min(size,length(eye-p)*.017); mat3 R=turn(vec3(rnd(z),r2,r3)-.5,z*2.+(id<.5?t*5.:old*(r1-.5)*3.)); ws=p+R*pos*size*.62; nn=R*nor; k=vec2(id<.5?1.1:max(0.,1.15*young-.30*r3),1.); gl_Position=vp*vec4(ws,1); }`, fs);
      this.chip = both(HEAD + flat + out + ROLL + WAY + `void main(){ float now=t-a.w; if(now<0.||now>b.w||c.x<=0.) ${gone} float left=1.-now/b.w; mat3 R=turn(vec3(c.y,fract(c.y*7.),fract(c.y*13.))-.5,now*9.*(c.y+.4)); ws=at(now)+R*pos*c.x*3.4*(.35+.65*left); nn=R*nor; k=vec2(.25+.85*left,1.); gl_Position=vp*vec4(ws,1); }`, fs);
      this.solid = both(HEAD + flat + 'layout(location=2) in vec4 own; layout(location=3) in vec4 a; layout(location=4) in vec4 b; uniform mat4 vp; out vec3 ws,nn; void main(){ vec3 A=a.xyz,B=b.xyz,D=cross(A,B),l=pos*vec3(own.w,a.w,b.w); ws=own.xyz+A*l.x+B*l.y+D*l.z; nn=A*nor.x+B*nor.y+D*nor.z; gl_Position=vp*vec4(ws,1); }', HEAD + PAPER + 'in vec3 ws,nn; out vec4 o; uniform vec3 tint; void main(){ vec3 n=normalize(nn); vec3 c=tint*(max(dot(n,sun),0.)*shade(ws+n*.3,n)*1.15+.30+.22*n.y); o=vec4(film(far_(c,ws)),1); }');
      this.paper = st.program(HEAD + 'layout(location=0) in vec3 pos; uniform mat4 vp; out vec3 ws; void main(){ ws=pos; gl_Position=vp*vec4(ws,1); }', HEAD + PAPER + `in vec3 ws; out vec4 o; uniform vec4 lamp[${LAMPS}]; uniform float lampK[${LAMPS}]; void main(){ vec3 n=normalize(cross(dFdx(ws),dFdy(ws))); if(n.y<0.) n=-n; vec3 c=vec3(.80,.80,.795)*mix(.16,1.,haze(ws,n,.006))*(.45+.55*max(dot(n,sun)/.74,0.)); for(int i=0;i<${LAMPS};i++){ vec3 d=lamp[i].xyz-ws; float l=dot(d,d)+lamp[i].w; c+=vec3(1.,.30,.05)*lampK[i]*.10*max(dot(n,normalize(d)),0.)/l; } o=vec4(film(far_(c,ws)),1); }`);
      this.air_ = st.program(HEAD + 'layout(location=0) in vec3 pos; uniform mat4 vp; uniform vec3 eye; out vec3 ws; void main(){ ws=eye+pos*300.; gl_Position=vp*vec4(ws,1); }', HEAD + PAPER + 'in vec3 ws; out vec4 o; void main(){ o=vec4(film(far_(vec3(0),eye+normalize(ws-eye)*900.)),1); }');
      this.puffs = st.many(crowd(st, MANY), 3, BOOMS); this.tails = st.many(crowd(st, TAIL), 4, DROPS); this.chips = st.many(st.mesh(CUBE.pos, CUBE.nor, CUBE.idx), 4, SPARKS);
    }
    load() { this.shown = false; }
    draw(st, v) {
      const gl = this.gl, S = this.set, t = this.t, D = this.lines.data, i = v.shadow ? 1 : 0, few = floor(MANY * (.35 + .65 * this.ease)), all = { t, flash: S.flash, grain: { i: 2 }, lamp: { v4: this.lampAt }, more: Math.cbrt(MANY / few), curl: S.curl, thick: S.thread };
      if (this.sent !== t) { // once a step, not once an eye
        this.sent = t; const n = this.count || 0; this.puffs.data.set(this.fires.data.subarray(0, n * 12)); st.send(this.puffs, n); let m = 0; for (let o = 0; o < DROPS * 16; o += 16) if (D[o + 8] && t > D[o + 3] && t < D[o + 3] + D[o + 7] + LAST) this.tails.data.set(D.subarray(o, o + 16), m++ * 16); st.send(this.tails, m); this.chips.data.set(this.bits.data); st.send(this.chips, SPARKS); this.puffs.n = few * CUBE.idx.length;
      }
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, this.grain); const solid = (m, tint) => { st.set(this.solid[i], { tint }); st.draw(m, m.count); };
      st.use(this.solid[i], v, all); solid(this.blocks, [.62, .62, .615]); if (!i) { solid(this.tube, [.035, .038, .042]); solid(this.dart, [.05, .054, .06]); }
      st.use(this.blast[i], v, all); st.draw(this.puffs, this.puffs.count); if (S.thread) { st.use(this.tail[i], v, all); st.draw(this.tails, this.tails.count); } st.use(this.chip[i], v, all); st.draw(this.chips, SPARKS);
      if (!i) { st.use(this.paper, v, all); if (this.paper.at.lampK) gl.uniform1fv(this.paper.at.lampK, this.lampK); st.draw(this.ground); gl.depthFunc(gl.LEQUAL); st.use(this.air_, v, all); st.draw(this.box ||= st.mesh(CUBE.pos, CUBE.nor, CUBE.idx)); gl.depthFunc(gl.LESS); }
    }
  }
  root.TouchScenes.splice(1, 0, { key: 'rain', name: 'Missile rain', by: 'a film clip whose maker we do not know', gun: true, make: s => new Rain(s), hint: 'Press to launch a missile, hold for more. Its warheads come down where you point.', tint: [1, .40, .04] }, { key: 'rain-cubes', name: 'Missile rain, cubes', by: 'the same clip, built of cubes', gun: true, make: s => new Cubes(s), hint: 'Press to launch a missile, hold for more. Everything that burns is a cube.', tint: [1, .55, .10] });
})(window);
