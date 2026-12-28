// Missile rain, built of cubes like the flamethrower: a missile leaves a tube in the hand, climbs out of sight, opens high up, and its
// warheads come down tens of metres away. Fire is bright cubes in the heart that burn away to nothing; smoke is black dust, finer and all of one size, round and above the fire. Where it
// strikes, smoke piles up into columns of billows, black and white, that lean with the wind: lit on top, dark below.
(function (root) {
  const { HEAD, LIGHT, V, CUBE } = TouchGL, { dice } = TouchSim, { Grip, SKIN, Scene, side } = TouchParts, { sin, cos, min, max, exp, floor, sqrt, hypot, abs, PI } = Math;
  const DROPS = 700, SPARKS = 2600, BOOMS = 320, DRAG = .9, PUSH = -2.6, OPEN = 1.5, STAY = 5.2, LAMPS = 8, MANY = 480, TAIL = 160, LAST = 2.4, PLUMES = 20, BILLOWS = 26, SMOKE = 15600, TURN = 12;
  const NONE = HEAD + 'void main(){}', cut = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // The ground: even where one stands, churned earth further out.
  const lump = (x, z) => sin(x * 1.1 + 1.7 * sin(z * .63)) * sin(z * .97 + 1.3 * sin(x * .71 + 2)), high = (x, z) => { const d = hypot(x, z - 1.5), far = cut(3, 26, d); return far * (1.5 * lump(x * .045 + 2, z * .05) + .7 * lump(x * .13, z * .12 + 4) + .28 * lump(x * .41 + 1, z * .37)) + .035 * cut(1, 4, d) * lump(x * 1.3, z * 1.1) - .3 * far; };

  const WAY = `uniform float t; uniform vec3 eye; uniform mat4 vp; layout(location=2) in vec4 a; layout(location=3) in vec4 b; layout(location=4) in vec4 c; layout(location=5) in vec4 d;
// a: start, when. b: the part of the speed that the air takes away (or an engine adds, if d.w<0), until when. c: size, own number, smoke, gravity. d: the part that stays, drag.
vec3 at(float s){ return a.xyz+d.xyz*s+b.xyz*(1.-exp(-d.w*s))/d.w-vec3(0,.5*c.w*s*s,0); }
`;

  /// The three sides of a cube that can be seen at once; the shaders turn them to the eye.
  const HALF = { pos: [], nor: [], idx: [] }; for (let f = 0; f < 6; f++) if (CUBE.nor[f * 12] + CUBE.nor[f * 12 + 1] + CUBE.nor[f * 12 + 2] > 0) { const b = HALF.pos.length / 3; HALF.pos.push(...CUBE.pos.slice(f * 12, f * 12 + 12)); HALF.nor.push(...CUBE.nor.slice(f * 12, f * 12 + 12)); HALF.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  /// n cubes in one mesh; a cube finds its own number from the number of its corner.
  const crowd = (st, n) => { const pos = [], nor = [], idx = [], c = HALF.pos.length / 3; for (let i = 0; i < n; i++) { pos.push(...HALF.pos); nor.push(...HALF.nor); for (const k of HALF.idx) idx.push(k + i * c); } return st.mesh(pos, nor, idx); };
  const ROLL = `mat3 facing(mat3 R,vec3 v){ vec3 s=vec3(dot(R[0],v),dot(R[1],v),dot(R[2],v)); return mat3(R[0]*(s.x<0.?-1.:1.),R[1]*(s.y<0.?-1.:1.),R[2]*(s.z<0.?-1.:1.)); }
float rnd(float n){ return fract(sin(n*12.9898)*43758.5453); } mat3 turn(vec3 a,float w){ a=normalize(a); float c=cos(w),s=sin(w),q=1.-c; return mat3(c+a.x*a.x*q,a.y*a.x*q+a.z*s,a.z*a.x*q-a.y*s,a.x*a.y*q-a.z*s,c+a.y*a.y*q,a.z*a.y*q+a.x*s,a.x*a.z*q+a.y*s,a.y*a.z*q-a.x*s,c+a.z*a.z*q); }
`;
  const PAPER = LIGHT + `vec3 far_(vec3 c,vec3 p){ vec3 d=p-eye; float l=length(d); return mix(c,mix(vec3(.60),vec3(.30),smoothstep(-.02,.75,d.y/l)),1.-exp(-l*l*.000026)); }
`;
  class Rain extends Scene {
    constructor(st) {
      super(st, [['often', 'Missiles', 'In a second, while you hold', .2, 2, .05, .6], ['drops', 'Warheads', 'In one missile', 3, 80, 1, 52], ['height', 'Height', 'Where it opens, in metres', 40, 160, 1, 129], ['reach', 'Spread', 'How wide they strike', .2, 2, .05, 1], ['fall', 'Dive speed', 'Metres a second', 5, 80, 1, 63], ['size', 'Explosion size', '', .4, 2, .05, .75], ['fire', 'Fire cubes', 'How big they are', .4, 2.5, .05, 1], ['smoke', 'Smoke cubes', 'How big they are', .4, 2.5, .05, 1], ['thread', 'Smoke trails', 'How thick they are', 0, 2, .05, .75], ['curl', 'Curling', 'How much the trails wander', 0, 3, .05, .75], ['tall', 'Smoke columns', 'How high they rise', 0, 2, .05, 1], ['pale', 'White smoke', 'How many columns are white', 0, 1, .05, .45], ['wind', 'Wind', 'To the side', -2, 2, .05, .8], ['flash', 'Brightness', 'Of the fire', .1, 3, .05, 1.3]]);
      const gl = this.gl; this.room = { kind: 0, half: [12, 8, 9] }; this.nozzle = true; this.far = 600; this.view = [0, -.19]; this.focus = [0, 3.5, -5.6]; this.away = 8.8; this.ball = 0; this.mid = null; this.pixels = 1.5e6; this.grip = new Grip(st, [1, .4, .1]); this.sun = { dir: [.62, .74, .34], at: [0, 14, -62], r: 74 };
      const C = HALF.pos.length / 3, out = 'out vec3 ws,nn; out vec4 k; ', gone = '{ gl_Position=vec4(2,2,2,1); return; }', flat = 'layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; ', both = (vs, fs) => [st.program(vs, fs), st.program(vs, NONE)];
      // k: how hot, how open to the light, how pale if it is smoke (below 0: fire and coal), light of the fire on it.
      const fs = HEAD + PAPER + SKIN + `in vec3 ws,nn; in vec4 k; out vec4 o; uniform float flash; void main(){ vec3 n=normalize(nn),V=normalize(eye-ws),r=reflect(-V,n); float s=shade(ws+n*.3,n); if(k.z>=0.) s=mix(.45,1.,s); float up=.5+.5*n.y,open=k.y; vec3 b=k.z<0.?skin(k.x):k.z*mix(vec3(1.06,1.,.95),vec3(1.),smoothstep(.1,.4,k.z));
  vec3 c=b*(vec3(1.05,1.02,.98)*max(dot(n,sun),0.)*s*(k.z<0.?2.3:mix(3.4,1.6,smoothstep(.1,.45,k.z))*min(1.,open))+(vec3(.40,.41,.43)*(k.z<0.?1.:.62)*up+(k.z<0.?.15:.04)+(k.z<0.?.30:.12)*max(dot(n,normalize(vec3(.1,.35,1.))),0.))*mix(.25,1.,open)); float fr=.045+.45*pow(1.-max(dot(n,V),0.),5.); if(k.z<0.) c+=(smoothstep(.55,.9,dot(r,sun))*1.6*s+.28*max(r.y,0.))*fr*open; c+=b*smoothstep(.45,1.,k.x)*.75*flash; c+=vec3(1.,.30,.05)*k.w; o=vec4(film(far_(c,ws)),1); }`;
      this.blast = both(HEAD + flat + 'layout(location=2) in vec4 a; layout(location=3) in vec4 b; layout(location=4) in vec4 c; uniform mat4 vp; uniform highp sampler3D grain; uniform float more,fire,smoke; uniform vec3 eye; ' + out + ROLL + `void main(){
  // a: where, how wide. b: how much is left, what: 0 a fireball, 1 a burst of earth, 2 a fire that goes on. c: its age, its own number. Every other cube is fire, the rest is smoke.
  float id=float(gl_VertexID/${C}),z=id+c.y*37.,r1=rnd(z),r2=rnd(z+.31),r3=rnd(z+.67),r4=rnd(z+.83),age=c.x,W=a.w,G=9.*pow(W/9.,.65),size,hot,open=1.; bool black=mod(id,2.)>.5; vec3 p;
  if(b.y>1.5){ // cubes rise, tear loose and shrink, again and again
    if(id>110.) ${gone} float go=age*(black?.28+.12*r4:.6+.6*r4)+r1,s=fract(go),n=floor(go),x=rnd(z+n*3.1),y=rnd(z+n*5.7); p=vec3((x-.5)*W*.8*(1.-.6*s),s*W*(.35+.60*r2),(y-.5)*W*.5*(1.-.6*s)); if(black) p=vec3((x-.5)*W*(.30+.5*s),W*(.40+1.9*s),(y-.5)*W*(.30+.5*s));
    p.xz+=(vec2(texture(grain,p*.09+vec3(0,-age*.25,c.y)).r,texture(grain,p*.09+vec3(.5,-age*.25,c.y)).r)-.5)*W*.6*s; hot=black?.03:1.15-.95*s-.25*r3; size=black?.105*(.85+.3*r3)*smoke*smoothstep(.05,.3,s)*(1.-smoothstep(.6,1.,s)):.19*(.7+.6*r3)*fire*smoothstep(0.,.08,s)*(1.-.75*s); size*=min(1.,b.x*1.6);
  } else {
    bool earth=b.y>.5; float up=r2*1.05-.05,q=r1*6.2832,s=sqrt(max(0.,1.-up*up)),deep=black?mix(.62,1.,sqrt(r3)):.80*pow(r3,.42); vec3 d=vec3(cos(q)*s,up,sin(q)*s); // where it goes: a dome of several heads, not a ball
    float head=.62+1.35*texture(grain,d*.33+c.y*.17).r*texture(grain,d*.8+c.y*.31).r,grow=1.-exp(-age*(earth?4.2:3.1)); p=d*deep*head*W*.42*grow*(earth?vec3(.8,1.35,.8):vec3(1));
    p.y+=W*(earth?.05*age:.17*age/(1.+.22*age))*(1.1-.5*s*deep); float roll=min(age*.55,1.4)*(earth?0.:1.); p.xz*=1.+.22*roll*(d.y-.35); p.y-=.06*W*roll*deep*s; // the edge rolls outward and down
    if(earth) p.y=max(p.y-1.6*age*age*(.3+r4),.04*W*r4); vec3 w=vec3(texture(grain,p*.021+vec3(c.y,0,age*.03)).r,texture(grain,p*.021+vec3(.4,c.y,age*.03)).r,texture(grain,p*.021+vec3(.7,age*.03,c.y)).r)-.5; p+=w*W*.42*min(1.,age*.8);
    float lump=texture(grain,p*.035+vec3(0,-age*.05,c.y)).r; open=mix(.25,1.1,smoothstep(.45,1.,deep));
    if(black){ // smoke comes out of the top of the fire and outlives it
      float end=(earth?2.2:3.2)+1.9*r4; if(age>=end) ${gone} p.y+=W*.12*smoothstep(.1,1.4,age); hot=0.; size=G*.0165*(.85+.3*r3)*smoke*more*smoothstep(earth?0.:.10,earth?.3:.9,age+.35*r1)*(1.-smoothstep(end-1.3,end,age));
    } else { // fire is never grey: it shrinks to nothing as it cools
      hot=(earth?.85:1.25)*exp(-age*(earth?2.6:.62)*(.65+.7*r4))-(1.1*(lump-.42)+.30*(deep-.6))*smoothstep(0.,.5,age)+.35*exp(-age*8.); size=G*(.026+.012*r2)*fire*more*(.6+.5*grow)*smoothstep(.20,.52,hot); }
  }
  if(size<.004) ${gone} p.y=max(p.y,size*.4); mat3 R=turn(vec3(r1,r2,r3)-.5,r4*6.+age*(r1-.5)*(black?1.6:4.)*exp(-age*.3)); R=facing(R,eye-a.xyz-p); ws=a.xyz+p+R*pos*size*.74; nn=R*nor; k=vec4(clamp(hot,0.,1.2),open,-1,0); gl_Position=vp*vec4(ws,1); }`, fs);
      this.tail = both(HEAD + flat + 'uniform float curl,thick,fire,smoke; uniform highp sampler3D grain; ' + out + ROLL + WAY + `void main(){
  float id=float(gl_VertexID/${C}),now=t-a.w,eng=d.w<0.?.45:1.; bool white=c.z<0.,head=id<.5,black=id>=${(TAIL * .2).toFixed(1)}; if(now<=0.||c.x<=0.) ${gone}
  // Two trains of cubes, each left where the warhead let go of it: fire close behind, then the dust of its smoke.
  float last=(black?${LAST.toFixed(1)}:.32)*eng,ds=last/(black?${(TAIL * .8).toFixed(1)}:${(TAIL * .2 - 1).toFixed(1)}),n=floor(now/ds)-(black?id-${(TAIL * .2).toFixed(1)}:id-1.),s=head?now:n*ds; if(head?now>b.w:(n<0.||s>b.w)) ${gone}
  float old=now-s,z=n+c.y*91.+(black?300.:0.),r1=rnd(z),r2=rnd(z+.37),r3=rnd(z+.71),go=clamp(old/last,0.,1.); if(head) z=c.y*91.; vec3 p=at(s),q=p*.031+c.y*vec3(3.,0.,7.); if(white) q=p*.16+c.y*vec3(3.,0.,7.); p+=(vec3(texture(grain,q).r,texture(grain,q+.37).r,texture(grain,q+.71).r)-.5)*(white?1.6*min(old*2.,1.)+.5*old:.5*old+.8*old*old/(1.+old))*curl*2.2+(vec3(r1,r2,r3)-.5)*(black?.35+1.5*sqrt(old):.25+.5*go);
  float size=head?.46:black?.20*(.85+.3*r2)*thick*smoke*smoothstep(.06,.30,old/eng)*(1.-smoothstep(.45,1.,go)):.30*(.8+.4*r2)*fire*(1.-go*go); if(d.w<0.) size*=head?.10:black?.45:.42; size=min(size,length(eye-p)*(black?(d.w<0.?.0030:.0060):.010));
  mat3 R=turn(vec3(rnd(z),r2,r3)-.5,z*2.+(head?t*5.:old*(r1-.5)*(black?2.:9.))); if(white){ if(!black&&!head) size*=.45; if(black) size*=1.3; } R=facing(R,eye-p); ws=p+R*pos*size*.62; nn=R*nor; k=vec4(head?1.1:black?0.:max(.30,1.15-.75*go-.25*r3),1.,white&&black?.62:-1.,0); gl_Position=vp*vec4(ws,1); }`, fs);
      this.chip = both(HEAD + flat + 'uniform float fire; ' + out + ROLL + WAY + `void main(){ float now=t-a.w; if(now<0.||now>b.w||c.x<=0.) ${gone} float left=1.-now/b.w; mat3 R=turn(vec3(c.y,fract(c.y*7.),fract(c.y*13.))-.5,now*9.*(c.y+.4)); ws=at(now)+R*pos*c.x*2.4*fire*left; nn=R*nor; k=vec4(.45+.65*left,1.,-1,0); gl_Position=vp*vec4(ws,1); }`, fs);
      // A column of smoke: billows are born at the foot one after another, swell while they rise and lean with the wind. A cube sits on the skin of its billow.
      this.column = both(HEAD + flat + 'layout(location=2) in vec4 a; layout(location=3) in vec4 b; uniform mat4 vp; uniform vec3 eye,sun; uniform highp sampler3D grain; uniform float many,smoke,tall,wind,flash; uniform vec4 lamp[8]; uniform float lampK[8]; ' + out + ROLL + `void main(){
  // a: foot, size. b: age, until when it is fed, own number, how pale.
  float id=float(gl_VertexID/${C}),j=mod(id,${BILLOWS.toFixed(1)}),r1=rnd(id+.13),r2=rnd(id+.57),r3=rnd(id+.91),late=j/${BILLOWS.toFixed(1)}*${TURN.toFixed(1)},n=floor((b.x-late)/${TURN.toFixed(1)}),born=late+n*${TURN.toFixed(1)},T=b.x-born; if(n<0.||born>b.y) ${gone}
  float z=j+n*31.+b.z*17.,h1=rnd(z),h2=rnd(z+.23),h3=rnd(z+.51),h4=rnd(z+.77),W=a.w,go=T/${TURN.toFixed(1)}; bool low=mod(j,5.)<.5; // one billow in five creeps along the ground
  float R0=W*(low?.20+.17*sqrt(T):.20+.215*sqrt(T)+.018*T)*(.62+.75*h4); vec3 m;
  if(low){ float q=h1*6.2832; m=vec3(cos(q),0,sin(q))*W*(.25+1.25*(1.-exp(-T*.30)))*(.6+.6*h2); m.y=R0*.30; } else { float q=h1*6.2832,w=W*(.16+.075*T)*sqrt(h2); m=vec3(cos(q)*w,W*(.10+4.8*tall*(1.-exp(-T*.17))*(.80+.3*h3)),sin(q)*w); }
  float up=max(m.y,0.)/W; m.x+=wind*W*(.05*T+.034*T*T)*(low?.45:1.); m.z-=.25*wind*W*.05*T;
  // The skin: a ball with smaller balls on it, turning over outward as it rises.
  float cy=r1*2.-1.,q=r2*6.2832,s=sqrt(1.-cy*cy); vec3 d=vec3(cos(q)*s,cy,sin(q)*s),e=d*1.05+h2*9.; float turnBy=.28*T; e.y-=turnBy*.35; float big=texture(grain,e*.115+h1).r,fine=texture(grain,e*.31+h3).r,bump=smoothstep(.22,.78,big)*.62+smoothstep(.2,.8,fine)*.38;
  vec3 p=m+d*R0*(.66+.62*bump)*(r3>.72?.70:1.-.05*r3)*vec3(1.,low?.55:.92,1.); p+=a.xyz; p.y=max(p.y,a.y+.1);
  float fade=smoothstep(0.,.5,T)*(1.-smoothstep(.62,1.,go+.22*(r3-.5))); float size=.150*smoke*many*pow(W/5.,.4)*clamp(length(eye-p)/65.,.72,1.)*(.85+.3*r3)*fade; if(size<.01) ${gone}
  mat3 R=facing(turn(vec3(r1,r2,r3)-.5,r3*6.+T*(r1-.5)*.5),eye-p); ws=p+R*pos*size; vec3 cube=R*nor; nn=normalize(mix(d,cube,.24));
  float under=smoothstep(-.75,.75,d.y*.8+d.x*.35+.1),crease=smoothstep(.10,.72,bump); float open=mix(.05,1.30,under*.62+crease*.38)*(low?.95:1.); float glow=0.; for(int i=0;i<4;i++){ if(lampK[i]<=0.) continue; vec3 l=lamp[i].xyz-p; float x=dot(l,l)+lamp[i].w; glow+=lampK[i]*max(0.,.25+.75*dot(d,normalize(l)))/x; }
  float pale=low?mix(.34,.60,b.w):b.w>.5?mix(.50,.62,go):mix(.034,.15,go*go+.35*h3*go); k=vec4(0,open*mix(.62,1.,crease),pale*(.90+.2*r2),min(.5,glow*flash*(.010+.045*pale))); gl_Position=vp*vec4(ws,1); }`, fs);
      this.solid = both(HEAD + flat + 'layout(location=2) in vec4 own; layout(location=3) in vec4 a; layout(location=4) in vec4 b; uniform mat4 vp; out vec3 ws,nn; void main(){ vec3 A=a.xyz,B=b.xyz,D=cross(A,B),l=pos*vec3(own.w,a.w,b.w); ws=own.xyz+A*l.x+B*l.y+D*l.z; nn=A*nor.x+B*nor.y+D*nor.z; gl_Position=vp*vec4(ws,1); }', HEAD + PAPER + 'in vec3 ws,nn; out vec4 o; uniform vec3 tint; void main(){ vec3 n=normalize(nn); vec3 c=tint*(max(dot(n,sun),0.)*shade(ws+n*.3,n)*1.15+.30+.22*n.y); o=vec4(film(far_(c,ws)),1); }');
      this.paper = st.program(HEAD + 'layout(location=0) in vec3 pos; uniform mat4 vp; out vec3 ws; void main(){ ws=pos; gl_Position=vp*vec4(ws,1); }', HEAD + PAPER + `in vec3 ws; out vec4 o; uniform vec4 lamp[${LAMPS}]; uniform float lampK[${LAMPS}]; void main(){ vec3 n=normalize(cross(dFdx(ws),dFdy(ws))); if(n.y<0.) n=-n; vec3 c=vec3(.80,.80,.795)*mix(.16,1.,haze(ws,n,.006))*(.45+.55*max(dot(n,sun)/.74,0.)); for(int i=0;i<${LAMPS};i++){ vec3 d=lamp[i].xyz-ws; float l=dot(d,d)+lamp[i].w; c+=vec3(1.,.30,.05)*lampK[i]*.10*max(dot(n,normalize(d)),0.)/l; } o=vec4(film(far_(c,ws)),1); }`);
      this.air_ = st.program(HEAD + 'layout(location=0) in vec3 pos; uniform mat4 vp; uniform vec3 eye; out vec3 ws; void main(){ ws=eye+pos*300.; gl_Position=vp*vec4(ws,1); }', HEAD + PAPER + 'in vec3 ws; out vec4 o; void main(){ o=vec4(film(far_(vec3(0),eye+normalize(ws-eye)*900.)),1); }');
      this.build(st); this.lines = { data: new Float32Array(DROPS * 16) }; this.fires = st.many(crowd(st, MANY), 3, BOOMS); this.tails = st.many(crowd(st, TAIL), 4, DROPS); this.smoke = st.many(crowd(st, SMOKE), 2, PLUMES); this.bits = st.many(st.mesh(CUBE.pos, CUBE.nor, CUBE.idx), 4, SPARKS);
      const N = 48, x = this.grain = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, x); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.R8, N, N, N); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, p, gl.LINEAR); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, gl.REPEAT);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, N, N, N, gl.RED, gl.UNSIGNED_BYTE, Rain.noise(N)); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); this.lampAt = new Float32Array(LAMPS * 4); this.lampK = new Float32Array(LAMPS); this.reset();
    }
    /// Ground, ruins, stones, the tube in the hand and the missile.
    build(st) {
      const r = dice(5), pos = [], idx = [], A = 200, B = 130; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const a = i / A * 2 * PI, d = .15 * (260 / .15) ** (j / B), x = sin(a) * d, z = 1.5 - cos(a) * d; pos.push(x, high(x, z), z); if (i < A && j < B) { const q = j * (A + 1) + i; idx.push(q, q + 1, q + A + 2, q, q + A + 2, q + A + 1); } } this.ground = st.mesh(pos, null, idx);
      const box = [], put = (p, s, yaw = 0, tip = 0, lean = 0) => { const c = cos(yaw), n = sin(yaw), a = V.unit([c, lean, -n]), up = V.unit(V.sub([tip * n, 1, tip * c], a.map(x => x * V.dot([tip * n, 1, tip * c], a)))); box.push([...p, s[0] / 2, ...a, s[1] / 2, ...up, s[2] / 2]); };
      // What is left of concrete houses: columns, floors with holes, bits of wall, and heaps at their feet.
      for (const [X, Z, yaw, bays, deep, tall] of [[-46, -62, .35, 5, 3, 5], [-74, -98, -.2, 6, 3, 7], [44, -74, -.45, 4, 3, 6], [78, -112, .2, 6, 3, 8], [-17, -150, .1, 7, 3, 5], [40, -165, -.1, 6, 3, 9], [-100, -48, .9, 5, 3, 4], [104, -58, -1, 5, 3, 5]]) {
        const base = high(X, Z) - .8, W = 4.6, H = 3.4, c = cos(yaw), n = sin(yaw), at = (x, y, z) => [X + c * x + n * z, base + y, Z - n * x + c * z], left = Array.from({ length: (bays + 1) * (deep + 1) }, (_, i) => { const x = i % (bays + 1); return max(1, floor(tall * (.35 + .65 * (.5 + .5 * sin(x * 1.3 + X))) * (.6 + .5 * r()))); }), h = (x, z) => left[x + z * (bays + 1)];
        for (let z = 0; z <= deep; z++) for (let x = 0; x <= bays; x++) { const k = h(x, z), stump = r(); put(at(x * W, (k - .5 + stump * .5) * H / 2, z * W), [.5, (k - .5 + stump * .5) * H, .5], yaw);
          if (x < bays && z < deep) { const m = min(k, h(x + 1, z), h(x, z + 1), h(x + 1, z + 1)); for (let f = 1; f <= m; f++) if (r() < .84) put(at((x + .5) * W, f * H - .15, (z + .5) * W), [W + .3, .28, W + .3], yaw); else put(at((x + .5) * W, f * H - 1.3, (z + .5) * W), [W, .28, W], yaw, (r() - .5) * .9, .45 * (r() - .5)); }
          if (x < bays) { const m = min(k, h(x + 1, z)); for (let f = 0; f < m; f++) if ((z === 0 || z === deep) && r() < .62) { put(at((x + .5) * W, f * H + .5, z * W), [W, 1, .24], yaw); if (r() < .6) put(at((x + .5) * W, f * H + H - .4, z * W), [W, .7, .24], yaw); if (r() < .7) put(at((x + r() * .8 + .1) * W, f * H + H / 2, z * W), [1.1, H, .24], yaw); } } }
        for (let i = 0; i < 46; i++) { const x = (r() * 1.5 - .25) * bays * W, z = (r() * 1.9 - .3) * deep * W, s = .4 + 2.2 * r() ** 2; const p = at(x, 0, z); p[1] = high(p[0], p[2]) + s * .12; put(p, [s, s * (.15 + .35 * r()), s * (.5 + .6 * r())], r() * 6, (r() - .5) * 1.1, (r() - .5) * .9); }
      }
      for (let i = 0; i < 1100; i++) { const a = r() * 6.283, d = 3 + 95 * r() ** 1.5, x = sin(a) * d, z = 1.5 - cos(a) * d, s = (.05 + .6 * r() ** 4) * (1 + d * .022); put([x, high(x, z) + s * .1, z], [s, s * (.3 + .5 * r()), s * (.5 + .7 * r())], r() * 6, (r() - .5) * 1.4, (r() - .5) * 1.2); }
      for (const [x, z, l] of [[-21, -34, .10], [-30, -64, -.05], [-37, -95, .16], [24, -46, -.22]]) { const y = high(x, z); put([x + l * 4, y + 4.2, z], [.24, 9, .24], 0, 0, 0); put([x + l * 4, y + 8, z], [2.4, .16, .16], .5); }
      this.blocks = st.many(st.mesh(CUBE.pos, CUBE.nor, CUBE.idx), 3, box.length); this.blocks.data.set(box.flat()); st.send(this.blocks, box.length);
      this.dart = st.many(Rain.turned(st, [[-.5, 0], [-.5, .036], [-.485, .046], [-.40, .046], [-.40, .042], [.18, .042], [.18, .0455], [.20, .0455], [.20, .042], [.30, .040], [.40, .029], [.47, .012], [.5, .001]], true), 3, 24);
      this.tube = st.many(Rain.turned(st, [[.02, .050], [.0, .050], [.0, .064], [-.05, .066], [-.05, .058], [-.30, .058], [-.30, .063], [-.36, .063], [-.36, .058], [-.95, .058], [-.95, .066], [-1.05, .070], [-1.05, .05]], false), 3, 2);
    }
    /// A square rod from its outline: how far along, how thick. Fins for the missile.
    static turned(st, line, fins, N = 4) {
      const pos = [], nor = [], idx = []; for (let k = 0; k + 1 < line.length; k++) { const [z0, a0] = line[k], [z1, a1] = line[k + 1], l = hypot(z1 - z0, a1 - a0) || 1, turn = z1 >= z0 ? 1 : -1, nz = -(a1 - a0) / l * turn, nr = abs(z1 - z0) / l; for (let i = 0; i < N; i++) { const b = pos.length / 3; for (const [q, z, w] of [[i, z0, a0], [i + 1, z0, a0], [i + 1, z1, a1], [i, z1, a1]]) { const a = (q + .5) / N * 2 * PI; pos.push(cos(a) * w, sin(a) * w, z); nor.push(cos(a) * nr, sin(a) * nr, nr < .01 ? (a1 > a0 ? -1 : 1) : nz); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); } }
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
      if (!this.lampK) return; this.t = 0; this.rnd = dice(31); this.next = this.bit = 0; this.shells = []; this.due = []; this.flares = []; this.fireAt = []; this.plumes = []; this.lines.data.fill(0); this.bits.data.fill(0); this.grip.reset(); this.dirty = true;
      // It opens in the middle of a strike.
      for (const [x, z, w] of [[16, -62, 5.2], [-22, -78, 3.6], [4, -70, 2.4]]) this.open([x, this.set.height, z + 19], [0, 0, -1], 7 - w); for (let i = 0; i < 70; i++) this.step(.1, [], false); for (const f of this.plumes) f.t -= 4;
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
    /// Smoke gathers: a strike feeds the column that already stands there, or starts one.
    feed(p, t, wide) {
      const near = f => hypot(f.p[0] - p[0], f.p[2] - p[2]); let best = null; for (const f of this.plumes) if (t < f.stop + 1.5 && !f.off && (!best || near(f) < near(best))) best = f;
      if (best && near(best) < 16) { best.stop = max(best.stop, t + 2.2); best.full = min(7.5, best.full + wide * .012); return; }
      // Always room for a new one: the one that was fed longest ago draws in, and if there is no time for that, it goes.
      const old = this.plumes.filter(f => !f.off).sort((a, b) => a.stop - b.stop); if (old.length > PLUMES - 5) old[0].off = true; if (this.plumes.length >= PLUMES) this.plumes.splice(this.plumes.indexOf(this.plumes.find(f => f.off) || old[0]), 1);
      const r = this.rnd; this.plumes.push({ p: [p[0], high(p[0], p[2]), p[2]], t, stop: t + 2.2, full: 3.6 + wide * .10 + r() * 1.6, wide: 2.5, seed: r() * 50, pale: r() < this.set.pale ? 1 : 0 });
    }
    /// A warhead strikes: a fireball or a burst of earth, and sparks thrown far.
    strike(p, t) {
      const r = this.rnd, earth = r() < .55, wide = (earth ? 7 + 8 * r() : 12 + 13 * r() ** 2) * this.set.size; this.flares.push({ p, t, wide, seed: r() * 64, earth, rate: (earth ? 1.15 : .95) * (.9 + .25 * r()) }); this.feed(p, t, wide);
      if (r() < .30) for (let i = 0, n = 1 + floor(r() * 3); i < n; i++) { const a = r() * 6.283, w = 5 + 13 * r(), y = 15 + 17 * r(), o = this.put(this.lines, this.row(), V.add(p, [0, 1, 0]), t, [cos(a) * w, 0, sin(a) * w], 1.1 + 1.3 * r(), .05, -1, 9.8, [0, y, 0], .5); this.lines.data[o + 7] = min(this.lines.data[o + 7], y / 5.2); } // burning bits thrown out, on curls of white smoke
      if (r() < (earth ? .22 : .7)) this.fireAt.push({ p, t: t + .25, wide: (2.2 + 4.2 * r() ** 2) * this.set.size, on: 7 + 9 * r(), seed: r() * 64 }); if (this.fireAt.length > 60) this.fireAt.shift();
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
      const F = this.fires.data, D = this.lines.data, lamps = [], lamp = (e, p, h, w) => { if (e > .5) lamps.push([e, p[0], p[1] + h, p[2], w]); }; n = 0; this.fireAt = this.fireAt.filter(f => t - f.t < f.on);
      for (const f of this.flares) {
        const age = max(0, t - f.t) * f.rate; F.set([...f.p, f.wide, 1, f.earth ? 1 : 0, 0, 0, age, f.seed, 0, 0], n++ * 12); lamp((f.earth ? .16 : 1) * cut(0, .09, age) * (exp(-age * 1.9) + .9 * exp(-age * 9)) * f.wide * f.wide * S.flash, f.p, f.wide * (.12 + .2 * min(1, age)), f.wide * f.wide * .10);
      }
      for (const f of this.fireAt) { const age = t - f.t, e = cut(0, 1.2, age) * (1 - cut(f.on * .45, f.on, age)), w = f.wide * (.35 + .65 * e); if (age < 0 || n >= BOOMS) continue; F.set([...f.p, w, min(1, e * 2), 2, 0, 0, age, f.seed, 0, 0], n++ * 12); lamp(e * (.85 + .15 * sin(t * 13 + f.seed) * sin(t * 7.3 + f.seed * 2)) * w * w * S.flash * .55, f.p, w * .35, w * w * .25); }
      this.stage.send(this.fires, n); lamps.sort((p, q) => q[0] - p[0]); this.lampK.fill(0); lamps.slice(0, LAMPS).forEach((l, i) => { this.lampAt.set(l.slice(1), i * 4); this.lampK[i] = l[0] * 1.5; });
      n = 0; for (const s of this.shells.slice(0, 24)) { const p = this.way(D, s.row, t - s.from), d = V.unit(V.sub(this.way(D, s.row, t - s.from + .02), p)), [A, B] = side(d); this.dart.data.set([...V.add(p, d, .55), 1, ...A, 1, ...B, 1], n++ * 12); } this.stage.send(this.dart, n);
      for (const f of this.plumes) f.wide += ((f.off ? 0 : f.full * S.size / .75) - f.wide) * (1 - exp(-dt * (f.off ? 2 : .8))); this.plumes = this.plumes.filter(f => t < f.stop + TURN && !(f.off && f.wide < .15)); this.plumes.forEach((f, i) => this.smoke.data.set([...f.p, f.wide, t - f.t, f.stop - f.t, f.seed, f.pale], i * 8)); this.stage.send(this.smoke, this.plumes.length);
      n = 0; for (let o = 0; o < DROPS * 16; o += 16) if (D[o + 8] && t > D[o + 3] && t < D[o + 3] + D[o + 7] + LAST) this.tails.data.set(D.subarray(o, o + 16), n++ * 16); this.stage.send(this.tails, n);
      if (this.dirty) { this.dirty = false; this.stage.send(this.bits, SPARKS); }
    }
    draw(st, v) {
      const gl = this.gl, S = this.set, i = v.shadow ? 1 : 0, few = floor(MANY * (.35 + .65 * this.ease)), all = { t: this.t, flash: S.flash, grain: { i: 2 }, lamp: { v4: this.lampAt }, more: Math.cbrt(MANY / few), curl: S.curl, thick: S.thread, fire: S.fire, smoke: S.smoke, tall: S.tall, wind: S.wind }; this.fires.n = few * HALF.idx.length; const share = (i ? .22 : v.view ? 1 : .45) * (.3 + .7 * this.ease), puffs = floor(SMOKE * share); this.smoke.n = puffs * HALF.idx.length;
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, this.grain); const solid = (m, tint) => { st.set(this.solid[i], { tint }); st.draw(m, m.count); };
      st.use(this.solid[i], v, all); solid(this.blocks, [.62, .62, .615]); if (!i) { solid(this.tube, [.035, .038, .042]); solid(this.dart, [.05, .054, .06]); }
      st.use(this.blast[i], v, all); st.draw(this.fires, this.fires.count); st.use(this.tail[i], v, all); st.draw(this.tails, this.tails.count); if (S.tall) { const p = this.column[i]; st.use(p, v, { ...all, many: 1 / sqrt(share) }); if (p.at.lampK) gl.uniform1fv(p.at.lampK, this.lampK); st.draw(this.smoke, this.smoke.count); } st.use(this.chip[i], v, all); st.draw(this.bits, SPARKS);
      if (!i) { st.use(this.paper, v, all); if (this.paper.at.lampK) gl.uniform1fv(this.paper.at.lampK, this.lampK); st.draw(this.ground); gl.depthFunc(gl.LEQUAL); st.use(this.air_, v, all); st.draw(this.box ||= st.mesh(CUBE.pos, CUBE.nor, CUBE.idx)); gl.depthFunc(gl.LESS); }
    }
  }
  root.TouchScenes.splice(1, 0, { key: 'rain-cubes', name: 'Missile rain', by: 'a film clip whose maker we do not know', gun: true, make: s => new Rain(s), hint: 'Press to launch a missile, hold for more. Its warheads come down where you point.', tint: [1, .55, .10] });
})(window);
