// The scenes of the touch lab. Each is a thing in a room, about a metre across, that hands act on.
// A hand: { p, q: where it is and was, v: metres a second, down: pinched or pressed, hit: true in the frame it went down, on }.
(function (root) {
  const { HEAD, NOISE, LIGHT, V, CUBE, ball, quadBall, strip } = TouchGL, { Air, Hash, dice, whirl } = TouchSim, { sin, cos, PI, min, max, exp, hypot, floor, sqrt } = Math;
  const TURN = 'vec3 turn(vec3 p,vec3 a,float w){ return p*cos(w)+cross(a,p)*sin(w)+a*dot(a,p)*(1.-cos(w)); }\n', NONE = HEAD + 'void main(){}';
  const settle = (rate, dt) => 1 - exp(-rate * dt), step01 = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  class Scene {
    constructor(stage, list) { this.stage = stage; this.gl = stage.gl; this.list = list; this.set = {}; for (const s of list) this.set[s[0]] = s[6]; this.t = 0; this.ease = 1; }
    /// The same shader with and without its colours: the second only throws the shadow.
    pair(vs, fs) { this.vs = vs; this.fs = fs; this.look = this.stage.program(vs, fs); this.dark = this.stage.program(vs, NONE); }
    reset() {}
    calm() { return true; }
  }

  // ---------- 1. Field particles ----------
  const POINTS = 327680;
  class Field extends Scene {
    constructor(st, list) {
      super(st, list || [['flow', 'Wind strength', 'How hard the air carries the points', 0, 3, .05, 1.15], ['fine', 'Whirl size', 'High: many small folds', .4, 3, .05, 1.05], ['rise', 'Rising', 'Below zero they sink', -1, 2, .05, .62], ['pull', 'Grip', 'How hard a closed hand gathers them', 0, 3, .05, 1], ['life', 'How long they live', 'Seconds', 2, 14, .5, 8], ['light', 'Brightness', '', .1, 3, .05, 1], ['size', 'Point size', '', .4, 3, .05, 1]]);
      this.room = { kind: 0, half: [4, 2, 4] }; this.focus = [0, 1.25, 0]; this.away = 3.3; const gl = this.gl;
      this.none = NONE; this.move = st.program(this.moveVS = HEAD + NOISE + `layout(location=0) in vec4 a; layout(location=1) in vec4 b; out vec4 A; out vec4 B;
uniform float dt,time,flow,fine,rise,grip,life; uniform vec4 hand[2],from[3]; uniform vec3 way[2],to[3]; uniform vec2 born[3]; uniform float top;
uint mixer(uint x){ x^=x>>16; x*=0x7feb352dU; x^=x>>15; x*=0x846ca68bU; x^=x>>16; return x; }
vec3 dice(uint s){ uint a=mixer(s),b=mixer(a+17U),c=mixer(b+91U); return vec3(a,b,c)/4294967295.; }
vec3 pot(vec3 p){ return vec3(vn(p),vn(p.yzx+31.4),vn(p.zxy+57.1)); }
vec3 curl(vec3 p){ const float e=.12; vec3 x=pot(p+vec3(e,0,0))-pot(p-vec3(e,0,0)),y=pot(p+vec3(0,e,0))-pot(p-vec3(0,e,0)),z=pot(p+vec3(0,0,e))-pot(p-vec3(0,0,e)); return vec3(y.z-z.y,z.x-x.z,x.y-y.x)/(2.*e); }
void main(){
  vec3 p=a.xyz,v=b.xyz; float age=a.w+dt,full=b.w,id=float(gl_VertexID);
  for(int i=0;i<3;i++) if(id>=born[i].x&&id<born[i].x+born[i].y){
    // A newborn sheet: a short bow across the way the source goes, so that the wind can fold it.
    vec3 r=dice(uint(gl_VertexID)*7919U+floatBitsToUint(time)),u=dice(uint(gl_VertexID)*31U+floatBitsToUint(time*1.7)),d=to[i]-from[i].xyz; float w=(r.x-.5)*2.; p=mix(from[i].xyz,to[i],r.y)+vec3(w,(1.-w*w)*.7+(u.x-.5)*.10+.25*sin(w*5.+time*2.),(r.z-.5)*.30+.35*sin(w*3.-time*1.3))*from[i].w; v=d/max(dt,.004)*.25+vec3(w*.35,.95,.3*sin(w*4.+time)); age=r.y*dt; full=life*(.55+.9*u.z); }
  if(age>full){ A=vec4(0,-50,0,1e6); B=vec4(0,0,0,1); gl_Position=vec4(0); return; }
  const mat3 R=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6); vec3 a0=R*p,b0=R*a0; vec3 w=curl(a0*fine*1.25+vec3(0,-time*.16,time*.07))*.62+curl(b0*fine*2.9+vec3(time*.13,-time*.3,4.))*.46;
  w=w*R; w+=curl(p*fine*6.7+vec3(-time*.2,-time*.5,9.))*.20;
  w*=flow; w.y+=rise*(1.3*exp(-age*.55)-.10); w-=vec3(p.x,p.y-1.25,p.z)*.34*smoothstep(.55,1.5,length(p-vec3(0,1.25,0)));
  float k=1.-exp(-dt*3.2); v+=(w-v)*k;
  for(int i=0;i<2;i++) if(hand[i].w>0.){ vec3 h=hand[i].xyz-p; float d=length(h),near=exp(-d*d*14.); v+=(way[i]-v)*near*(1.-exp(-dt*(hand[i].w>1.?3.5:9.)));
    if(hand[i].w>1.){ v+=h/(d+.2)*grip*dt*3.2*smoothstep(.02,.45,d)/(1.+d*d*2.); v+=cross(h/(d+.1),vec3(.3,1,.2))*grip*dt*4.*exp(-d*1.8); } else v-=h/(d+.02)*dt*3.*exp(-d*d*60.); }
  p+=v*dt;
  // Under the ceiling and over the floor they gather to a skin.
  if(p.y>top){ p.y=top+(p.y-top)*.02; v.y=min(v.y,0.); } if(p.y<.12){ p.y=.12; v.y=max(v.y,0.); }
  A=vec4(p,age); B=vec4(v,full); gl_Position=vec4(0);
}`, NONE, ['A', 'B']);
      this.show = st.program(HEAD + `layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform mat4 vp; uniform float px,light,size; out float s;
void main(){ gl_Position=vp*vec4(a.xyz,1); float w=max(gl_Position.w,.05),q=size*px*.0021/w; gl_PointSize=max(q,1.); float n=fract(float(gl_VertexID)*.61803);
  s=light*1.05*clamp(q*q,.35,1.)*(.45+1.1*n*n)*smoothstep(0.,.12,a.w)*smoothstep(b.w,b.w*.6,a.w)*smoothstep(.12,.4,w); if(a.w>1e5) gl_Position=vec4(2,2,2,1); }`, HEAD + 'in float s; out vec4 o; void main(){ vec2 d=gl_PointCoord-.5; float r=1.-smoothstep(.3,.55,length(d)); o=vec4(vec3(s*r),1); }');
      this.bufs = [0, 1].map(() => { const b = gl.createBuffer(), vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, POINTS * 32, gl.DYNAMIC_COPY); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); } const tf = gl.createTransformFeedback(); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf); gl.bindBuffer(gl.ARRAY_BUFFER, null); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, b); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null); gl.bindVertexArray(null); return { b, vao, tf }; });
      this.reset();
    }
    reset() { const d = new Float32Array(POINTS * 8); for (let i = 0; i < POINTS; i++) { d[i * 8 + 1] = -50; d[i * 8 + 3] = 1e6; d[i * 8 + 7] = 1; } for (const b of this.bufs) { this.gl.bindBuffer(this.gl.ARRAY_BUFFER, b.b); this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, d); } this.next = 0; this.t = 0; this.was = null; }
    step(dt, hands, auto) {
      const gl = this.gl, S = this.set, st = this.stage; this.t += dt; const t = this.t, src = [], w = this.wander = [.30 * sin(t * .73), .60 + .12 * sin(t * 1.1), .22 * cos(t * .57)];
      if (auto) src.push([this.was || w, w, .24, .9]); this.was = auto ? w : null;
      hands.forEach(h => { if (h.on && (h.down || V.len(h.v) > .35)) src.push([h.q, h.p, h.down ? .13 : .07, h.down ? 1.2 : .5]); });
      const born = new Float32Array(6), from = new Float32Array(12), to = new Float32Array(9);
      src.slice(0, 3).forEach(([a, b, r, k], i) => { const n = min(POINTS / 8, floor(POINTS / S.life * dt * k)); if (this.next + n > POINTS) this.next = 0; born[i * 2] = this.next; born[i * 2 + 1] = n; this.next += n; from.set([...a, r], i * 4); to.set(b, i * 3); });
      const hd = new Float32Array(8), way = new Float32Array(6); hands.slice(0, 2).forEach((h, i) => { hd.set([...h.p, h.on ? h.down ? 2 : 1 : 0], i * 4); way.set(h.v.map(v => max(-4, min(4, v))), i * 3); });
      gl.useProgram(this.move); st.set(this.move, { dt, time: t, flow: S.flow, fine: S.fine, rise: S.rise, grip: S.pull, life: S.life, top: 2.35, hand: { v4: hd }, way: { v3: way }, from: { v4: from }, to: { v3: to } }); if (this.move.at.born) gl.uniform2fv(this.move.at.born, born); this.fly();
    }
    /// Lets the graphics card move every point once, with whatever 'move' is set to.
    fly() {
      const gl = this.gl, [a, b] = this.bufs; gl.bindBuffer(gl.ARRAY_BUFFER, null); gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null); gl.bindVertexArray(a.vao); gl.enable(gl.RASTERIZER_DISCARD); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, b.tf); gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, POINTS); gl.endTransformFeedback(); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null); gl.disable(gl.RASTERIZER_DISCARD); gl.bindVertexArray(null); this.bufs.reverse();
    }
    draw(st, v) { const gl = this.gl; gl.useProgram(this.show); st.set(this.show, { vp: v.vp, px: v.h, light: this.set.light, size: this.set.size }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.bindVertexArray(this.bufs[0].vao); gl.drawArrays(gl.POINTS, 0, POINTS); gl.bindVertexArray(null); gl.depthMask(true); gl.disable(gl.BLEND); }
  }

  // ---------- 2. Cloth sphere ----------
  const NODES = 10, STRIPS = 2300;
  class Cloth extends Scene {
    constructor(st, list) {
      super(st, list || [['stiff', 'Stiffness', 'High: a brush. Low: wet hair', .02, 1, .01, .3], ['drag', 'Air drag', 'How much the air holds the strips back', .2, 8, .1, 2.6], ['fall', 'Gravity', '', 0, 6, .1, .8], ['len', 'Length', 'Of a strip, in metres', .25, .75, .01, .5], ['wide', 'Width', 'In millimetres', 3, 30, 1, 11], ['spin', 'Turning by itself', '', -4, 4, .1, 1.1], ['shine', 'Shine', '', 0, 3, .05, 1]]);
      this.room = { kind: 1, half: [3.6, 1.55, 3.6], tone: 1.0, cell: .62 }; this.view = [.62, -.10]; this.focus = [0, .98, 0]; this.away = 2.9; this.ball = .5; this.sun = { dir: [.12, 1, .18], at: [0, .9, 0], r: 1.9 }; const gl = this.gl, N = NODES * STRIPS;
      this.pos = new Float32Array(N * 4); this.old = new Float32Array(N * 3); this.dir = new Float32Array(STRIPS * 3); this.held = new Int8Array(STRIPS).fill(-1); const r = dice(5);
      for (let i = 0; i < STRIPS; i++) { const y = 1 - 2 * (i + .5) / STRIPS, a = i * 2.399963, q = sqrt(1 - y * y); this.dir.set(V.unit([q * cos(a) + (r() - .5) * .09, y + (r() - .5) * .09, q * sin(a) + (r() - .5) * .09]), i * 3); }
      this.pair(HEAD + `layout(location=0) in vec3 pos; layout(location=2) in vec4 own; uniform mat4 vp; uniform highp sampler2D nodes; uniform float wide; out vec3 ws,nn; out vec3 uv;
vec3 at(int k){ return texelFetch(nodes,ivec2(clamp(k,0,${NODES - 1}),gl_InstanceID),0).xyz; }
void main(){ float f=pos.y*${NODES - 1}.; int k=int(f+.01); vec3 p=at(k),t=normalize(at(k+1)-at(k-1)+1e-5),s=normalize(cross(t,own.xyz));
  float tw=own.w*6.28+pos.y*1.4; s=s*cos(tw)+cross(t,s)*sin(tw); nn=cross(s,t); uv=vec3(pos.x,pos.y,own.w); ws=p+s*pos.x*wide*(.45+.75*pos.y)*(.7+.6*own.w); gl_Position=vp*vec4(ws,1); }`,
        HEAD + LIGHT + `in vec3 ws,nn,uv; out vec4 o; uniform vec3 mid; uniform float shine;
void main(){ vec3 V=normalize(eye-ws),n=normalize(nn); if(dot(n,V)<0.) n=-n; n=normalize(n+cross(n,V)*uv.x*.25); vec3 r=reflect(-V,n); float deep=smoothstep(.06,.46,length(ws-mid)),s=mix(.35,1.,shade(ws,n));
  float roof=smoothstep(.15,.75,r.y),wall=.5+.5*r.y; float fr=.04+.5*pow(1.-max(dot(n,V),0.),4.);
  vec3 c=vec3(.006,.008,.009)+vec3(.005,.009,.010)*max(n.y,0.); float own=fract(uv.z*37.7); c+=(vec3(1.7)*roof*roof*s+vec3(.20,.23,.23)*wall)*fr*shine*(.25+1.1*own*own); c+=vec3(.05,.085,.09)*pow(roof,3.)*(.15+1.5*own*own*own)*shine*s; c*=mix(.10,1.,deep*deep)*(.55+.45*smoothstep(1.,.2,abs(uv.x))); o=vec4(film(c),1); }`);
      const m = strip(NODES - 1); this.mesh = st.many(st.mesh(m.pos, null, m.idx), 1, STRIPS); for (let i = 0; i < STRIPS; i++) this.mesh.data.set([...V.unit([r() - .5, r() - .5, r() - .5]), r()], i * 4); st.send(this.mesh, STRIPS);
      this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, NODES, STRIPS); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); this.reset();
    }
    reset() {
      this.mid = [...this.focus]; this.go = [0, 0, 0]; this.turn = [0, 0, 0]; this.rot = [1, 0, 0, 0, 1, 0, 0, 0, 1]; this.held.fill(-1); this.t = 0; const L = this.set.len / (NODES - 1);
      for (let i = 0; i < STRIPS; i++) for (let k = 0; k < NODES; k++) for (let c = 0; c < 3; c++) { const x = this.mid[c] + this.dir[i * 3 + c] * (.04 + k * L * this.long(i)); this.pos[(i * NODES + k) * 4 + c] = x; this.old[(i * NODES + k) * 3 + c] = x; }
      this.upload();
    }
    /// No two strips are cut the same.
    long(i) { const h = i * .7548777 % 1; return 1 - .26 * h * h; }
    upload() { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NODES, STRIPS, gl.RGBA, gl.FLOAT, this.pos); }
    step(dt, hands) {
      this.t += dt; const { set: S, pos, old, dir, mid, held } = this, t = this.t, tw = this.turn, go = this.go;
      const want = [S.spin * .25 * sin(t * .31), S.spin, S.spin * .35 * cos(t * .23)], home = V.add(this.focus, [0, .035 * sin(t * .9), 0]); let pullN = [0, 0];
      const grab = hands.map(h => h.on && h.down && !h.idle);
      for (let c = 0; c < 3; c++) { tw[c] += (want[c] - tw[c]) * settle(.7, dt); go[c] += ((home[c] - mid[c]) * 9 - go[c] * 2.4) * dt; }
      hands.forEach((h, i) => { if (!h.on) return; const a = V.sub(h.p, mid), d = V.len(a); if (d < S.len + .08) { const w = V.cross(a, V.sub(h.v, go)), k = settle(h.down ? 5 : 2.2, dt) / max(.05, d * d); for (let c = 0; c < 3; c++) tw[c] += max(-1.5, min(1.5, w[c] * k * .6)); if (d < .3 && !h.down) for (let c = 0; c < 3; c++) go[c] -= a[c] / (d + .01) * dt * 9; } });
      for (let c = 0; c < 3; c++) mid[c] += go[c] * dt; const w = V.len(tw) * dt;
      if (w > 1e-6) { const a = V.unit(tw), s = sin(w), c = cos(w), k = 1 - c, R = [c + a[0] * a[0] * k, a[1] * a[0] * k + a[2] * s, a[2] * a[0] * k - a[1] * s, a[0] * a[1] * k - a[2] * s, c + a[1] * a[1] * k, a[2] * a[1] * k + a[0] * s, a[0] * a[2] * k + a[1] * s, a[1] * a[2] * k - a[0] * s, c + a[2] * a[2] * k], o = this.rot, q = []; for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) q[x * 3 + y] = R[y] * o[x * 3] + R[3 + y] * o[x * 3 + 1] + R[6 + y] * o[x * 3 + 2]; const cx = V.unit(q.slice(0, 3)), cz = V.unit(V.cross(cx, q.slice(3, 6))), cy = V.cross(cz, cx); this.rot = [...cx, ...cy, ...cz]; }
      const R = this.rot, keep = exp(-S.drag * dt), g = -S.fall * dt * dt, hs = hands.filter(h => h.on);
      for (let i = 0; i < STRIPS; i++) {
        const L = S.len / (NODES - 1) * this.long(i), x = dir[i * 3], y = dir[i * 3 + 1], z = dir[i * 3 + 2], X = R[0] * x + R[3] * y + R[6] * z, Y = R[1] * x + R[4] * y + R[7] * z, Z = R[2] * x + R[5] * y + R[8] * z; let px = mid[0] + X * .04, py = mid[1] + Y * .04, pz = mid[2] + Z * .04, dx = X, dy = Y, dz = Z;
        let b = i * NODES * 4; pos[b] = px; pos[b + 1] = py; pos[b + 2] = pz; const last = (i + 1) * NODES - 1;
        if (held[i] >= 0 && !grab[held[i]]) held[i] = -1;
        for (let k = 1; k < NODES; k++) {
          const n = i * NODES + k, a = n * 4, o = n * 3; let ax = pos[a], ay = pos[a + 1], az = pos[a + 2]; const vx = (ax - old[o]) * keep, vy = (ay - old[o + 1]) * keep, vz = (az - old[o + 2]) * keep; old[o] = ax; old[o + 1] = ay; old[o + 2] = az;
          ax += vx; ay += vy + g; az += vz;
          // It wants to go on the way the piece before it goes; a strip is stiff at the root and soft at the tip.
          const s = S.stiff * (k < 3 ? 1 : (1 - k / NODES)) * min(1, dt * 60); ax += (px + dx * L - ax) * s; ay += (py + dy * L - ay) * s; az += (pz + dz * L - az) * s;
          for (const h of hs) { const hx = ax - h.p[0], hy = ay - h.p[1], hz = az - h.p[2], q = hx * hx + hy * hy + hz * hz, r = .105; if (h.down && k === NODES - 2 && held[i] < 0 && q < .024) held[i] = hands.indexOf(h); if (q < r * r && q > 1e-8 && held[i] < 0) { const m = r / sqrt(q); ax = h.p[0] + hx * m; ay = h.p[1] + hy * m; az = h.p[2] + hz * m; } }
          if (held[i] >= 0 && k >= NODES - 2) { const h = hands[held[i]], f = settle(16, dt); ax += (h.p[0] + X * .03 - ax) * f; ay += (h.p[1] + Y * .03 - ay) * f; az += (h.p[2] + Z * .03 - az) * f; if (k === NODES - 1) { pullN[held[i]]++; } }
          let ex = ax - px, ey = ay - py, ez = az - pz; const m = 1 / (sqrt(ex * ex + ey * ey + ez * ez) + 1e-9); ex *= m; ey *= m; ez *= m; ax = px + ex * L; ay = py + ey * L; az = pz + ez * L; if (ay < .012) ay = .012;
          pos[a] = ax; pos[a + 1] = ay; pos[a + 2] = az; px = ax; py = ay; pz = az; dx = ex; dy = ey; dz = ez;
        }
      }
      // The strips that a hand holds draw the whole ball after it.
      hands.forEach((h, i) => { if (!pullN[i]) return; const a = V.sub(h.p, mid), d = V.len(a), over = d - S.len * .72; if (over > 0) for (let c = 0; c < 3; c++) go[c] += a[c] / d * over * dt * min(140, 30 + pullN[i]); });
      mid[1] = max(.3, mid[1]); this.blot = [mid[0], .55, mid[2], .55 * exp(-max(0, mid[1] - .5) * .9)]; this.upload();
    }
    draw(st, v) { const gl = this.gl, p = v.shadow ? this.dark : this.look; st.use(p, v, { wide: this.set.wide / 1000, mid: this.mid, shine: this.set.shine, nodes: { i: 0 } }); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); st.draw(this.mesh, STRIPS); }
  }

  // ---------- 3. Beads ----------
  const BEADS = 5200;
  class Beads extends Scene {
    constructor(st, list) {
      super(st, list || [['pull', 'Pull together', 'How strongly the beads flock', 0, 3, .05, 1], ['wild', 'Restless', 'Whirls that tear the flock into arms', 0, 3, .05, 1], ['grip', 'Hand strength', 'How hard a closed hand draws them', 0, 4, .05, 1.5], ['fall', 'Gravity', '', 0, 8, .1, 1.1], ['spread', 'How far the blue runs', 'From bead to bead', 0, 1, .01, .22], ['fade', 'Blue lasts', 'Seconds', .2, 6, .1, 1.0], ['size', 'Bead size', '', .5, 1.6, .05, 1]]);
      this.room = { kind: 1, half: [4, 1.7, 4], tone: 1.0, cell: .9 }; this.view = [.35, -.09]; this.focus = [0, 1.15, 0]; this.away = 3.45; this.sun = { dir: [.2, 1, .25], at: [0, 1.2, 0], r: 2.1 }; const r = dice(11);
      this.pos = new Float32Array(BEADS * 3); this.vel = new Float32Array(BEADS * 3); this.base = new Float32Array(BEADS); this.rad = new Float32Array(BEADS); this.glow = new Float32Array(BEADS); this.near = new Float32Array(BEADS); this.free = new Float32Array(BEADS); this.hash = new Hash(BEADS, .1);
      for (let i = 0; i < BEADS; i++) { const q = r(); this.base[i] = .010 + .026 * q ** 1.4 + (r() < .05 ? .012 : 0); this.free[i] = r() < .13 ? .12 + r() * .3 : .8 + r() * .4; }
      this.pair(HEAD + 'layout(location=0) in vec3 pos; layout(location=2) in vec4 own; layout(location=3) in vec4 lit; uniform mat4 vp; out vec3 ws,nn; out vec2 g; void main(){ nn=pos; g=lit.xy; ws=own.xyz+pos*own.w; gl_Position=vp*vec4(ws,1); }',
        HEAD + LIGHT + `in vec3 ws,nn; in vec2 g; out vec4 o;
void main(){ vec3 n=normalize(nn),V=normalize(eye-ws),r=reflect(-V,n); float s=shade(ws,n),up=.5+.5*n.y,fr=.03+.32*pow(1.-max(dot(n,V),0.),5.); float roof=smoothstep(.35,.95,r.y);
  vec3 c=vec3(.0045)*(.4+up)+vec3(.013,.014,.016)*max(n.y,0.)*mix(.25,1.,s)*g.y; c+=(vec3(.55)*roof*mix(.2,1.,s)+vec3(.07))*fr*g.y*.5;
  // Lit from inside: deep blue first, then so bright that it turns pale.
  float a=g.x; vec3 b=mix(vec3(.004,.006,.35),vec3(.045,.12,1.25),smoothstep(.12,.55,a)); b=mix(b,vec3(.17,.34,1.75),smoothstep(.55,1.,a)); b*=.55+.55*up; c=mix(c,b+c,smoothstep(.02,.2,a)); o=vec4(film(c),1); }`);
      this.fine = [1, 2].map(l => { const m = ball(l); return st.many(st.mesh(m.pos, null, m.idx), 2, BEADS); }); this.reset();
    }
    reset() { const r = dice(3); for (let i = 0; i < BEADS; i++) { const a = r() * 6.283, y = r() * 2 - 1, q = .62 * r() ** .4, s = sqrt(1 - y * y); this.pos.set([q * s * cos(a), 1.2 + q * y, q * s * sin(a)], i * 3); } this.vel.fill(0); this.glow.fill(0); this.t = 0; }
    step(dt, hands, auto) {
      this.t += dt; const N = floor(BEADS * this.ease), { set: S, pos, vel, base, rad, glow, near, free } = this, t = this.t, o = [0, 0, 0], q = [0, 0, 0], drag = exp(-1.5 * dt), fade = exp(-dt / S.fade * 1.6), hs = hands.filter(h => h.on);
      const A = [[.55 * sin(t * .62), 1.15 + .5 * sin(t * .81 + 1), .4 * cos(t * .47)], [.65 * sin(t * .43 + 2.4), 1.0 + .6 * sin(t * .57 + 3), .45 * sin(t * .71)], [.4 * cos(t * .9 + 1), 1.5 + .45 * cos(t * .66), .4 * sin(t * .52 + 2)]], held = hs.some(h => h.down);
      const spot = auto ? [A[0][0] + .25 * sin(t * 1.7), A[0][1] + .2 * cos(t * 1.3), A[0][2] + .3] : null;
      for (let i = 0; i < N; i++) {
        const I = i * 3, x = pos[I], y = pos[I + 1], z = pos[I + 2]; rad[i] = base[i] * S.size; let ax = 0, ay = -S.fall, az = 0; const m = free[i], a = A[i % 7 < 4 ? 0 : i % 7 < 6 ? 1 : 2];
        let dx = a[0] - x, dy = a[1] - y, dz = a[2] - z, d = sqrt(dx * dx + dy * dy + dz * dz) + .12, k = 7.5 * S.pull * m * (held ? .6 : 1) / d * min(1, d * 1.8); ax += dx * k; ay += dy * k + S.fall * m * .9; az += dz * k;
        whirl(x, y, z, t, 2.3, o); whirl(x + 9, y, z - 4, t * 1.6, 5.5, q); const w = S.wild * 2.1; ax += (o[0] + q[0] * .5) * w; ay += (o[1] + q[1] * .5) * w; az += (o[2] + q[2] * .5) * w;
        { const ux = x, uy = y - 1.2, uz = z, l = sqrt(ux * ux + uy * uy + uz * uz); if (l > 1.05) { k = (l - 1.05) * 26 / l; ax -= ux * k; ay -= uy * k; az -= uz * k; } }
        for (const h of hs) {
          dx = h.p[0] - x; dy = h.p[1] - y; dz = h.p[2] - z; const s = dx * dx + dy * dy + dz * dz; d = sqrt(s) + .001;
          if (h.down) { k = S.grip * 17 / (d + .25) * min(1, s * 5) / (1 + s * 2.2); ax += dx * k; ay += dy * k; az += dz * k; } else if (d < .2) { k = (.2 - d) * 300 / d; ax -= dx * k; ay -= dy * k; az -= dz * k; }
          if (d < .3) { const f = settle(h.down ? 3 : 6, dt) * (1 - d / .3); vel[I] += (h.v[0] - vel[I]) * f; vel[I + 1] += (h.v[1] - vel[I + 1]) * f; vel[I + 2] += (h.v[2] - vel[I + 2]) * f; if (d < .13) glow[i] = max(glow[i], min(1.2, 1.6 - d * 8)); }
        }
        if (spot) { const s = (spot[0] - x) ** 2 + (spot[1] - y) ** 2 + (spot[2] - z) ** 2; if (s < .035) glow[i] = max(glow[i], 1.15 - s * 20); }
        let vx = (vel[I] + ax * dt) * drag, vy = (vel[I + 1] + ay * dt) * drag, vz = (vel[I + 2] + az * dt) * drag; const sp = hypot(vx, vy, vz); if (sp > 7) { vx *= 7 / sp; vy *= 7 / sp; vz *= 7 / sp; }
        vel[I] = vx; vel[I + 1] = vy; vel[I + 2] = vz; pos[I] = x + vx * dt; pos[I + 1] = y + vy * dt; pos[I + 2] = z + vz * dt; glow[i] *= fade; near[i] = 0;
      }
      const was = this.was ||= new Float32Array(BEADS * 3); was.set(pos); this.hash.fill(pos, N, rad); const go = S.spread * min(1, dt * 60) * .5;
      this.hash.part(pos, rad, N, .5, (i, j) => { const run = go / (1 + near[i] + near[j]); near[i]++; near[j]++; const a = glow[i], b = glow[j]; if (a > b) glow[j] = b + (a * .72 - b) * run * (a * .72 > b); else glow[i] = a + (b * .72 - a) * run * (b * .72 > a); });
      const n = [0, 0], back = .35 / max(dt, .004);
      for (let i = 0; i < N; i++) {
        const I = i * 3; for (let c = 0; c < 3; c++) vel[I + c] += max(-2, min(2, (pos[I + c] - was[I + c]) * back)); const r = rad[i]; if (pos[I + 1] < r) { pos[I + 1] = r; vel[I + 1] = Math.abs(vel[I + 1]) * .3; vel[I] *= .9; vel[I + 2] *= .9; }
        const f = r > .030 ? 1 : 0, m = this.fine[f], d = m.data, k = n[f]++ * 8; d[k] = pos[I]; d[k + 1] = pos[I + 1]; d[k + 2] = pos[I + 2]; d[k + 3] = r; d[k + 4] = glow[i]; d[k + 5] = 1 / (1 + near[i] * .22);
      }
      this.fine.forEach((m, i) => this.stage.send(m, n[i]));
    }
    draw(st, v) { st.use(v.shadow ? this.dark : this.look, v, {}); for (const m of this.fine) st.draw(m, m.count); }
  }

  // ---------- 4. Explosion ----------
  const CUBES = 9000;
  const SKIN = `// What a cube is like at a heat: fresh fire is yellow, then orange, red, burnt brown, and in the end grey as coal.
vec3 skin(float t){ vec3 c=mix(vec3(.022,.024,.027),vec3(.050,.028,.020),smoothstep(.02,.16,t)); c=mix(c,vec3(.17,.050,.018),smoothstep(.14,.36,t)); c=mix(c,vec3(.60,.050,.008),smoothstep(.34,.54,t)); c=mix(c,vec3(.98,.17,.008),smoothstep(.54,.80,t)); return mix(c,vec3(1.,.50,.02),smoothstep(.84,1.02,t)); }`;
  class Blast extends Scene {
    constructor(st, list, box) {
      super(st, list || [['force', 'Force', 'How hard it goes off', .3, 2.5, .05, 1], ['amount', 'Cubes', 'In one explosion', 500, 7000, 100, 4300], ['size', 'Cube size', '', .5, 2, .05, 1], ['cool', 'Cooling', 'How soon fire turns to smoke', .2, 3, .05, 1], ['life', 'Smoke lasts', 'Seconds', 1.5, 9, .1, 4.4], ['rough', 'Rough air', 'Small whirls that tear the cloud', 0, 3, .05, 1], ['wind', 'Wind', 'To the side', -2, 2, .05, .35], ['glow', 'Fire brightness', '', 0, 3, .05, 1]]);
      this.room = { kind: 2, half: [5, 2.8, 5] }; this.focus = [0, .95, 0]; this.away = 3.5; this.floor = true; this.sun = { dir: [.95, .50, .30], at: [-.9, .8, 0], r: 3.1 };
      this.air = new Air(...(box || [32, 42, 32]), .1); this.grip = 11; this.bud = 0; this.swell = .16; this.tear = 0; this.hash = new Hash(CUBES, .062); this.left = 0; const f = n => new Float32Array(CUBES * n);
      this.pos = f(3); this.vel = f(3); this.axis = f(3); for (const k of ['big', 'half', 'temp', 'age', 'life', 'ang', 'rate', 'rad']) this[k] = f(1);
      this.pair(HEAD + TURN + 'layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec4 own; layout(location=3) in vec4 rot; layout(location=4) in vec4 heat; uniform mat4 vp; out vec3 ws,nn; flat out vec4 h; out vec3 lp; void main(){ lp=pos; h=heat; nn=turn(nor,rot.xyz,rot.w); ws=own.xyz+turn(pos,rot.xyz,rot.w)*own.w; gl_Position=vp*vec4(ws,1); }',
        HEAD + LIGHT + `in vec3 ws,nn,lp; flat in vec4 h; out vec4 o; uniform float glow; uniform vec4 fire;
${SKIN}
void main(){ vec3 n=normalize(nn),V=normalize(eye-ws),r=reflect(-V,n); float t=h.x,open=h.y,s=shade(ws,n); vec3 b=skin(t);
  float up=.5+.5*n.y,front=max(dot(n,normalize(vec3(.1,.35,1.))),0.); vec3 c=b*(vec3(1.05,1.02,.98)*max(dot(n,sun),0.)*s*2.3+(vec3(.40,.41,.43)*up+.15+.30*front)*mix(.25,1.,open));
  // A bevel and the studio lamps in the polished sides.
  vec3 a=abs(lp); float m=max(min(max(a.x,a.y),max(a.y,a.z)),min(a.x,max(a.y,a.z))),rim=smoothstep(.86,.97,min(max(a.x,a.y),min(max(a.y,a.z),max(a.x,a.z)))); c*=1.+rim*.35;
  float fr=.045+.45*pow(1.-max(dot(n,V),0.),5.); c+=vec3(1.)*(smoothstep(.55,.9,dot(r,sun))*1.6*s+.28*max(r.y,0.))*fr*open;
  // Glowing: fire lights itself, and the fire inside the cloud shines on the smoke round it.
  float g=smoothstep(.34,.95,t); c+=b*g*(1.25+.9*g)*glow*(.8+.35*up); vec3 d=fire.xyz-ws; float l=dot(d,d); c+=(b+.012)*vec3(1.,.28,.05)*fire.w*glow*1.1/(1.+l*9.)*(.45+.55*max(dot(n,normalize(d)),0.));
  o=vec4(film(c),1); }`);
      this.mesh = st.many(st.mesh(CUBE.pos, CUBE.nor, CUBE.idx), 3, CUBES + 32); this.rnd = dice(21); this.reset();
    }
    reset() { this.air.clear(); this.big.fill(0); this.half.fill(0); this.src = []; this.next = 0; this.t = 0; this.wait = .35; this.left = 0; this.fire = [0, 0, 0, 0]; this.mesh.count = 0; this.pairs = []; }
    /// Something goes off here.
    boom(x, y, z, k = 1) { const r = this.rnd, a = r() * 6.283, jets = [0, 1, 2, 3].map(i => { const b = a + i * 1.75 + r() * .8, d = i ? .11 + .10 * r() : .03; return { x: d * cos(b), z: d * sin(b), y: i ? .06 * r() : .05, k: i ? .45 + .75 * r() : 1, late: i ? r() * .32 : 0, lean: [cos(b) * (i ? .9 : .2), sin(b) * (i ? .9 : .2)] }; });
      const s = { x: max(-1.25, min(1.25, x)), y: max(.05, min(3, y)), z: max(-1.25, min(1.25, z)), t: 0, k, last: .95, due: 0, seed: r() * 9, jets }; this.src.push(s); if (this.src.length > 5) this.src.shift(); return s; }
    born(s, ground) {
      const r = this.rnd, i = this.next; this.next = (i + 1) % CUBES; const a = r() * 6.283, y = r() * 2 - 1, q = sqrt(1 - y * y), d = (.04 + .08 * min(1, s.t * 3)) * r() ** .4, I = i * 3, on = s.jets.filter(j => s.t >= j.late), j = on[floor(r() * on.length)];
      const X = q * cos(a), Y = ground ? Math.abs(y) : y, Z = q * sin(a); this.pos.set([s.x + j.x + X * d, max(.03, s.y + j.y + Y * d), s.z + j.z + Z * d], I); const v = (1.1 + 1.3 * r()) * s.k * this.set.force * (s.t < .2 ? 1.5 : .7); this.vel.set([X * v + j.lean[0] * j.k * .6, (ground ? .5 + Y : Y) * v * j.k, Z * v + j.lean[1] * j.k * .6], I);
      // Most cubes lie almost straight, as if cut from one block; they begin to tumble once they are loose.
      const ax = V.unit([r() - .5, r() - .5, r() - .5]); this.axis.set(ax, I); this.ang[i] = (r() - .5) * .9; this.rate[i] = (r() - .5) * 5; const b = r(); this.big[i] = (.0115 + .0150 * b * b + (r() < .10 ? .009 : 0)) * 1.08 / Math.cbrt(this.ease) * this.set.size; this.half[i] = 0; this.temp[i] = .93 + .12 * r(); this.age[i] = 0; this.life[i] = this.set.life * (.62 + .6 * r());
    }
    /// Who burns, and how many new cubes that gives.
    light(dt, hands, auto) {
      const S = this.set; if (auto) { this.wait -= dt; if (this.wait <= 0) { this.boom((this.rnd() - .5) * .3, .06, (this.rnd() - .5) * .2); this.wait = 3.3; } } else this.wait = min(this.wait, 1.2);
      hands.forEach((h, i) => { if (h.on && h.hit) { this.pairs[i] = this.boom(...(h.aim || h.p)); } if (!h.down) this.pairs[i] = null; const s = this.pairs[i]; // held: the fire keeps coming and follows the hand
        if (s && h.down && s.t > .5 && s.t < 4) { s.last = s.t + .12; const p = h.aim || h.p; for (const [c, k, l] of [['x', 0, 1.25], ['z', 2, 1.25]]) s[c] += (max(-l, min(l, p[k])) - s[c]) * settle(8, dt); s.y += (max(.05, p[1]) - s.y) * settle(8, dt); } });
      for (const s of this.src) { s.t += dt; const e = min(1, s.t * 6) * max(0, min(1, (s.last - s.t) * 4)); s.e = e; s.due += S.amount * this.ease * s.k * dt * (s.t < .25 ? .9 : 1.25) * (e > 0 ? 1 : 0); while (s.due > 1) { s.due--; this.born(s, s.y < .25); } } this.src = this.src.filter(s => s.t < s.last);
    }
    /// What the fire does to the air.
    blow(D) {
      const { set: S, air } = this;
      for (const s of this.src) for (const j of s.jets) { if (s.t < j.late) continue; const w = s.t * 6 + s.seed + j.x * 40, puff = .55 + .65 * max(0, sin(w * 1.4)), f = S.force * s.k * j.k * s.e;
        air.feed(s.x + j.x + .05 * sin(w), s.y + j.y + .07, s.z + j.z + .05 * cos(w * .8), .17 + .07 * min(1, s.t * 2), 1, 1.9 * f, (s.t - j.late < .2 ? 26 : 9) * f * puff, D); const l = 1.3 * f * puff; air.push(s.x + j.x * 1.5, s.y + .14, s.z + j.z * 1.5, .16, j.lean[0] * l, 1.5 * f, j.lean[1] * l, D); }
    }
    /// Does this hand stir the smoke?
    stirs(h) { return h.on; }
    /// More cubes to draw, behind the n that fly.
    more(d, n) { return n; }
    step(dt, hands, auto) {
      const { set: S, air, pos, vel, big, half, temp, age, life, ang, rate, rad, grip, bud, swell, tear } = this; this.t += dt; air.wind = S.wind; air.curl = .22 + .2 * S.rough; this.light(dt, hands, auto);
      // The air is worked out thirty times a second whatever the screen does.
      this.left = min(this.left + dt, .1); const D = 1 / 30;
      while (this.left >= D) {
        this.left -= D; this.blow(D);
        for (const h of hands) if (this.stirs(h) && V.len(h.v) > .1) air.push(...h.p, .45, ...h.v.map(v => max(-6, min(6, v))), D); air.step(D);
      }
      const o = [0, 0, 0, 0, 0], w = [0, 0, 0], q = [0, 0, 0], firm = settle(grip, dt), hs = hands.filter(h => this.stirs(h)); let hx = 0, hy = 0, hz = 0, hot = 0; air.crowd(pos, half, CUBES);
      for (let i = 0; i < CUBES; i++) {
        if (big[i] <= 0) { rad[i] = 0; continue; } const I = i * 3; age[i] += dt; if (age[i] > life[i]) { big[i] = half[i] = rad[i] = 0; continue; }
        let x = pos[I], y = pos[I + 1], z = pos[I + 2]; air.at(x, y, z, o); whirl(x, y - this.t * .25, z, this.t * .8, 4.2, w); const loose = min(1, age[i] / 1.6), k = S.rough * (.10 + .17 * loose), out = max(0, y - 3.6);
        const ease = bud && age[i] < .7 ? settle(3 + (grip - 3) * age[i] / .7, dt) : firm; // thrown cubes fly on for a while before the air has them
        vel[I] += (o[0] + w[0] * k - vel[I]) * ease; vel[I + 1] += (o[1] + w[1] * k + .12 + out - vel[I + 1]) * ease; vel[I + 2] += (o[2] + w[2] * k - vel[I + 2]) * ease;
        // It leaves the nozzle hard and straight, and is torn further out: big slow whirls bend it, small quick ones pull tongues out of its edge.
        if (tear && age[i] < 1.1) { const a = min(1, age[i] * age[i] * 12) * (1 - age[i] / 1.1) * S.rough * S.wild * dt, t = this.t; whirl(x + 3, y - t * .9, z + t * .6, t * 2.1, 3.1, w); whirl(x, y - t * 1.6, z, t * 3.7, 10.5, q); vel[I] += (w[0] * 4.2 + q[0] * 8) * a; vel[I + 1] += (w[1] * 3.6 + q[1] * 8 + 2.2) * a; vel[I + 2] += (w[2] * 4.2 + q[2] * 8) * a; }
        for (const h of hs) { const dx = x - h.p[0], dy = y - h.p[1], dz = z - h.p[2], d = dx * dx + dy * dy + dz * dz; if (d < .09 && !h.down) { const f = settle(14, dt) * (1 - d / .09); vel[I] += (h.v[0] - vel[I]) * f; vel[I + 1] += (h.v[1] - vel[I + 1]) * f; vel[I + 2] += (h.v[2] - vel[I + 2]) * f; } if (d < .0144 && !h.down) { const m = (.12 - sqrt(d)) / (sqrt(d) + .001) * settle(18, dt); x += dx * m; y += dy * m; z += dz * m; } }
        x += vel[I] * dt; y += vel[I + 1] * dt; z += vel[I + 2] * dt; const grow = bud ? min(1, .3 + age[i] * 40) * (bud + (1 - bud) * step01(0, swell, age[i])) : step01(0, swell, age[i]), gone = 1 - step01(life[i] * .62, life[i], age[i]), s = half[i] = big[i] * grow * gone; if (y < s) { y = s; if (vel[I + 1] < 0) vel[I + 1] = 0; }
        pos[I] = x; pos[I + 1] = y; pos[I + 2] = z; rad[i] = s * 1.22;
        // On the skin of the cloud a cube cools fast; deep inside it stays red for long.
        const open = 1 - min(1, o[4] * 3.2), patch = sin(x * 7.1 + this.t * .5 + sin(z * 6.3)) * cos(y * 5.7 - this.t * 1.1 + sin(x * 5.1)) + .4 * sin(z * 11 + y * 9 - this.t * 2); temp[i] = max(0, temp[i] - dt * S.cool * (.22 + .34 * open) * (.45 + 1.0 * temp[i] ** 2 + .25 * (temp[i] > .72)) * (.80 + .4 * (i * .618 % 1)) * max(.15, 1 + .75 * patch)); this.temp[i] = temp[i]; ang[i] += rate[i] * loose * loose * dt * min(1.4, .3 + hypot(vel[I], vel[I + 1], vel[I + 2]));
        const g = max(0, temp[i] - .45) * s * s; hx += x * g; hy += y * g; hz += z * g; hot += g; this.open ||= new Float32Array(CUBES); this.open[i] = open;
      }
      this.hash.fill(pos, CUBES, rad); this.hash.part(pos, rad, CUBES, .32);
      let n = 0; const d = this.mesh.data; for (let i = 0; i < CUBES; i++) { if (half[i] < .0008) continue; const I = i * 3, k = n++ * 12; d[k] = pos[I]; d[k + 1] = max(half[i], pos[I + 1]); d[k + 2] = pos[I + 2]; d[k + 3] = half[i]; d[k + 4] = this.axis[I]; d[k + 5] = this.axis[I + 1]; d[k + 6] = this.axis[I + 2]; d[k + 7] = ang[i]; d[k + 8] = temp[i]; d[k + 9] = this.open[i]; }
      { let bx = 0, bz = 0, bn = 0; for (let i = 0; i < CUBES; i += 3) if (half[i] > .004 && pos[i * 3 + 1] < .35) { bx += pos[i * 3]; bz += pos[i * 3 + 2]; bn++; } const b = this.blot ||= [0, .24, 0, 0], e = settle(8, dt); if (bn) { b[0] += (bx / bn - b[0]) * e; b[2] += (bz / bn - b[2]) * e; } b[3] += (min(.62, bn / 160) - b[3]) * e; }
      n = this.more(d, n); this.stage.send(this.mesh, n); if (hot > 1e-6) { const f = this.fire, e = settle(14, dt); f[0] += (hx / hot - f[0]) * e; f[1] += (hy / hot - f[1]) * e; f[2] += (hz / hot - f[2]) * e; f[3] += (min(1.6, hot * 2.4) - f[3]) * e; } else this.fire[3] *= exp(-dt * 6);
    }
    draw(st, v) { st.use(v.shadow ? this.dark : this.look, v, { glow: this.set.glow, fire: this.fire }); st.draw(this.mesh, this.mesh.count); }
  }

  // ---------- The same cubes out of a nozzle ----------
  /// A flamethrower. A hand brings where the nozzle is ('from') and where it points ('dir'); 'down' is the trigger.
  class Flame extends Blast {
    constructor(st) {
      super(st, [['power', 'Pressure', 'How far it reaches', .3, 2, .05, .8], ['amount', 'Cubes', 'In a second', 500, 5000, 100, 3600], ['size', 'Cube size', '', .5, 2, .05, 1.3], ['wild', 'Wildness', '0: an even jet. 1: it spits and tears', 0, 1, .05, .5], ['spread', 'Spread', 'Low: a thin jet', 0, 3, .05, 1.2], ['cool', 'Cooling', 'How soon fire turns to smoke', .2, 3, .05, 1.55], ['life', 'Smoke lasts', 'Seconds', 1, 6, .1, 3.9], ['rough', 'Rough air', 'Small whirls that tear the flame', 0, 3, .05, 1.2], ['wind', 'Wind', 'To the side', -2, 2, .05, 0], ['glow', 'Fire brightness', '', 0, 3, .05, 1.15]], [40, 28, 40]);
      this.nozzle = true; this.view = [.5, .1]; this.focus = [0, .95, -.2]; this.away = 2.75; this.sun = { dir: [.80, .62, .35], at: [0, .7, -.2], r: 2.9 }; this.grip = 9; this.bud = .42; this.swell = .75; this.tear = 1; this.air.lift = 4.2;
    }
    reset() { super.reset(); this.jets = [0, 1].map(() => ({ on: false, seen: false, e: 0, due: 0, from: [0, 1, 1], dir: [0, 0, -1], was: [], heat: 0, gout: null })); this.wait = 0; }
    stirs(h) { return h.on && h.real && !h.down; }
    light(dt, hands, auto) {
      const S = this.set, r = this.rnd; this.wait += dt; const fire = hands.filter((h, i) => h.down || (auto && !i)).length || 1, rate = min(S.amount * this.ease, CUBES / (S.life * 1.05)) / fire;
      hands.slice(0, 2).forEach((h, i) => {
        const j = this.jets[i], own = auto && !i && !h.real; j.seen = !!h.from && (h.on || !h.real); if (!j.seen) { j.on = false; j.e = 0; j.was.length = 0; return; }
        j.from = h.from; let d = h.dir; if (own) { const a = this.wait; d = V.unit(V.add(h.home, [.26 * sin(a * .9), .10 * sin(a * 1.37 + 1), .26 * cos(a * .8)])); } // left alone, it sweeps to and fro
        j.on = h.down || (own && this.wait % 5.2 < 3.6); j.e += ((j.on ? 1 : 0) - j.e) * settle(j.on ? 14 : 9, dt); const k = settle(own ? 6 : 22, dt); j.dir = V.unit(j.dir.map((x, c) => x + (d[c] - x) * k)); j.heat += ((j.on ? 1.02 : 0) - j.heat) * settle(j.on ? 9 : .8, dt);
        // Fuel comes in gouts: each has its own length, speed, thickness and lean, and a few tongues that the cubes keep to.
        if (j.on && (!j.gout || (j.gout.left -= dt) <= 0)) { const k = r(), weak = r() < .28; const W = S.wild, one = x => 1 + (x - 1) * W; j.gout = { left: weak ? .03 + .05 * r() : .05 + .15 * k, v: one(weak ? .55 + .25 * r() : .78 + .55 * r()), rate: one(weak ? .25 : .65 + .8 * r()), hot: (r() - .5) * .22 * W, lean: [(r() - .5) * .16 * S.spread * W, (r() - .5) * .16 * S.spread * W], tongues: [0, 1, 2, 3].map(() => { const a = r() * 6.283, w = (.02 + .13 * r()) * S.spread * W; return [cos(a) * w, sin(a) * w, one(.8 + .4 * r()), (r() - .5) * .30 * W]; }) }; }
        // The jet further out is where the nozzle pointed a moment ago, so a swing bends it like a whip.
        const g = j.gout; if (g) { const [a, b] = side(j.dir); j.was.unshift({ t: this.t, e: j.e * min(1.1, g.v), from: [...j.from], dir: V.unit(V.add(V.add(j.dir, a, g.lean[0]), b, g.lean[1])) }); } while (j.was.length > 80 || (j.was.length && this.t - j.was[j.was.length - 1].t > .8)) j.was.pop();
        if (!j.on) { j.due = 0; return; } j.due += rate * j.e * g.rate * dt; const v = this.speed(), [a, b] = side(j.dir);
        while (j.due > 1) {
          j.due--; const n = this.next, I = n * 3; this.next = (n + 1) % CUBES; const q = r() * 6.283, stray = r() < .10 * S.wild, edge = r() ** 1.5, T = g.tongues[floor(r() * 4)], w = S.spread * (.012 + (.085 - .040 * S.wild) * edge) * (stray ? 4 : 1), m = v * g.v * T[2] * (.80 + .36 * r()) * (stray ? 1.12 : 1), c = cos(q) * w + T[0] + g.lean[0], s = sin(q) * w + T[1] + g.lean[1], late = r() * dt, f = j.from, D = j.dir;
          for (let e = 0; e < 3; e++) { const u = (D[e] + a[e] * c + b[e] * s) * m; this.vel[I + e] = u; this.pos[I + e] = f[e] + (a[e] * cos(q) + b[e] * sin(q)) * .012 + u * late; this.axis[I + e] = r() - .5; } this.axis.set(V.unit([...this.axis.subarray(I, I + 3)]), I); if (this.pos[I + 1] < .02) this.pos[I + 1] = .02;
          const x = r(); this.ang[n] = r() * 3; this.rate[n] = (r() - .5) * 9; this.big[n] = (.0125 + .0140 * x * x + (r() < .10 ? .008 : 0)) * (stray ? .55 : 1) * S.size / Math.cbrt(this.ease); this.half[n] = 0; this.temp[n] = 1.08 - .08 * S.wild - .24 * edge - .16 * r() + g.hot + T[3] - (stray ? .12 : 0); this.age[n] = late; this.life[n] = S.life * (.55 + .6 * r());
        }
      });
    }
    speed() { return 9.6 * sqrt(this.set.power); }
    blow(D) {
      const v = this.speed();
      for (const j of this.jets) for (const [d, r] of [[.12, .14], [.40, .15], [.75, .18], [1.15, .22], [1.6, .26], [2.05, .30]]) {
        const w = j.was.find(w => this.t - w.t >= d / v); if (!w || w.e < .05) continue; const far = d > 2 ? 1 - this.set.wild : 1; if (!far) continue; const p = V.add(w.from, w.dir, d), s = v * w.e * (1 - d * .24), n = whirl(p[0], p[1], p[2], this.t * 4 + d * 3, 2.3, [0, 0, 0]), m = .11 * s * this.set.rough * this.set.wild * min(1, d * 1.5); for (let c = 0; c < 3; c++) p[c] += n[c] * .05 * d * this.set.wild; if (p[1] < .06) continue; // the further out, the more it is knocked about
        this.air.blast(...p, r, .55 + .45 * min(1, d), w.dir[0] * s + n[0] * m, w.dir[1] * s + n[1] * m, w.dir[2] * s + n[2] * m, 5 * w.e * far, D * far);
      }
    }
    /// The nozzle: a row of dark cubes, the last ones red from the heat.
    more(d, n) {
      for (const j of this.jets) { if (!j.seen) continue; const [a, b] = side(j.dir), t = Math.acos(max(-1, min(1, (a[0] + b[1] + j.dir[2] - 1) / 2))), s = 2 * sin(t) || 1, x = V.unit([(b[2] - j.dir[1]) / s, (j.dir[0] - a[2]) / s, (a[1] - b[0]) / s]);
        for (let i = 0; i < 8; i++) { const k = n++ * 12, h = i < 5 ? .0095 : .0135 + (i - 5) * .003, o = i < 5 ? .004 + i * .017 : .092 + (i - 5) * .028; for (let e = 0; e < 3; e++) { d[k + e] = j.from[e] - j.dir[e] * o; d[k + 4 + e] = x[e]; } d[k + 3] = h; d[k + 7] = t; d[k + 8] = max(0, j.heat * (.86 - i * .17)); d[k + 9] = 1; } }
      return n;
    }
  }
  /// Two directions square to d, so that (a, b, d) turns like (x, y, z).
  const side = d => { const a = V.unit(V.cross(Math.abs(d[1]) > .95 ? [0, 0, 1] : [0, 1, 0], d)); return [a, V.cross(d, a)]; };

  // ---------- 5. Fur ----------
  const TUFTS = 21000, R = .235;
  const spine = (s, t, m) => [m[0] + .27 * sin(s * 4.3 + .55 + .35 * sin(t * .5)) + .05 * sin(t * .7 + s * 3), m[1] + .40 - .80 * s + .03 * sin(t * .9 + s * 5), m[2] + .13 * cos(s * 3.4 + t * .45)];
  const SPINE = 'uniform vec3 mid; vec3 spine(float s,float t){ return mid+vec3(.27*sin(s*4.3+.55+.35*sin(t*.5))+.05*sin(t*.7+s*3.),.40-.80*s+.03*sin(t*.9+s*5.),.13*cos(s*3.4+t*.45)); }\n';
  class Fur extends Scene {
    constructor(st, list) {
      super(st, list || [['len', 'Hair length', 'In centimetres', 3, 22, .5, 13], ['lie', 'Lying down', 'How flat the fur lies by itself', 0, 1.5, .05, .55], ['back', 'Stands up again', 'High: at once', .1, 6, .1, .5], ['comb', 'Combing', 'How far a stroke lays it over', 0, 3, .05, 1], ['glow', 'Warm light', '', 0, 3, .05, 1.3], ['reach', 'Size of the light', 'In centimetres', 5, 50, 1, 17], ['wind', 'Breeze', '', 0, 3, .05, .7]]);
      this.room = { kind: 3, half: [4, 1.7, 4] }; this.R = R; this.focus = [0, 1.25, 0]; this.away = 2.6; this.ball = .42; this.sun = { dir: [.62, .80, .02], at: [0, 1.25, 0], r: 1.15 }; const r = dice(8);
      this.pair(HEAD + NOISE + SPINE + `layout(location=0) in vec3 pos; layout(location=2) in vec4 own; layout(location=3) in vec4 comb; uniform mat4 vp; uniform float t,len,lie,wind,core; out vec3 ws,nn,base; out vec4 uv;
void main(){
  // Where on the sausage it grows: along the spine, round it, and over the two ends.
  float s=clamp(own.x,0.,1.),over=own.x-s; vec3 c=spine(s,t),T=normalize(spine(s+.02,t)-spine(s-.02,t)),A=normalize(cross(T,vec3(.2,.1,1))),B=cross(T,A);
  float e=over*3.4*1.5708/.55; vec3 ring=A*cos(own.y)+B*sin(own.y),n=normalize(ring*cos(e)+T*sin(e)); vec3 root=c+n*${R}; base=n;
  if(core>.5){ ws=c+n*${R * .985}; nn=n; uv=vec4(0); gl_Position=vp*vec4(ws,1); return; }
  float y=pos.y,l=len*(.65+.7*own.z); vec3 q=root*5.; vec3 sway=vec3(vn(q+vec3(0,t*.9,0))-.5,vn(q+vec3(5,t*.8,2))-.5,vn(q+vec3(t*.7,9,4))-.5)*wind*.9;
  vec3 lay=T*lie*(.6+.8*vn(q*.7+3.))+sway+comb.xyz+(vec3(own.w,fract(own.w*7.3),fract(own.w*3.1))-.5)*.75; lay-=n*dot(lay,n)*.8; float press=comb.w;
  vec3 dir=normalize(n*(1.-.75*press)+lay*y*1.05); vec3 p=root+dir*l*y; p-=n*max(0.,-dot(p-root,n)+.006*y); vec3 tan_=normalize(n*(1.-.75*press)+lay*y*2.1),side=normalize(cross(tan_,normalize(vec3(own.w-.5,.4,own.z-.3)+n*.2)));
  float w=l*.088*(.35+1.55*y)*sqrt(max(1.-y*y*y,0.))*(.7+.7*own.w); ws=p+side*pos.x*w; nn=normalize(cross(side,tan_)); if(dot(nn,n)<0.) nn=-nn; uv=vec4(pos.x,y,own.z,own.w); gl_Position=vp*vec4(ws,1);
}`, HEAD + NOISE + LIGHT + `in vec3 ws,nn,base; in vec4 uv; out vec4 o; uniform vec4 lamp; uniform float glow,core;
void main(){
  vec3 V=normalize(eye-ws); if(core>.5){ float d=length(ws-lamp.xyz); o=vec4(film(vec3(.004)+vec3(.35,.045,.004)*glow*exp(-d*d/(lamp.w*lamp.w))),1); return; }
  // Each blade is a tuft: fine hairs side by side that part towards the tip.
  float h=vn(vec3(uv.x*9.+uv.w*50.,uv.y*1.5,uv.z*40.)),hair=.40+1.2*h; if(uv.y>.42&&h<(uv.y-.42)*1.10*(.45+.55*abs(uv.x))) discard;
  vec3 n=normalize(normalize(nn)*.55+base*.75+cross(nn,V)*uv.x*.3); float s=shade(ws,base),k=max(dot(n,sun)*.75+.25,0.),deep=smoothstep(.02,.85,uv.y); float back=pow(1.-max(dot(base,V),0.),2.5);
  float white=smoothstep(-.15,.75,dot(base,sun)+(uv.z-.5)*.5); vec3 fur=mix(vec3(.010,.010,.011),vec3(.58,.58,.59),white*white*(.25+.75*deep*deep)); vec3 c=fur*(k*k*mix(.10,1.,s)*1.5+.09)*hair*mix(.10,1.,deep); c+=vec3(.30)*back*deep*hair*max(sun.y*.4+dot(base,sun)*.6,0.);
  // The warm light comes through the hair rather than off it: brightest where it is thin.
  float d=length(ws-lamp.xyz),g=exp(-d*d/(lamp.w*lamp.w*1.6)); vec3 warm=mix(vec3(.55,.045,.004),vec3(1.5,.30,.025),smoothstep(.2,.95,g)); c=mix(c,c*.35,min(1.,g*glow)); c+=warm*g*glow*hair*mix(.28,1.05,deep); o=vec4(film(c),1); }`);
      const m = strip(6); this.mesh = st.many(st.mesh(m.pos, null, m.idx), 2, TUFTS); this.own = new Float32Array(TUFTS * 2); this.comb = new Float32Array(TUFTS * 4);
      const cap = .55 / 3.4, all = 1 + 2 * cap; for (let i = 0; i < TUFTS; i++) { let s, a; do { s = -cap + all * r(); const over = s < 0 ? -s : s > 1 ? s - 1 : 0; a = cos(over / cap * PI / 2); } while (r() > a); this.own.set([s, r() * 6.2832], i * 2); this.mesh.data.set([s, this.own[i * 2 + 1], r(), r()], i * 8); }
      // The skin below the hair.
      const p = [], ix = [], q = [], NU = 40, NV = 28; for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { p.push(0, 0, 0); q.push(-cap + all * i / NU, j / NV * 6.2832, 0, 0); if (i < NU && j < NV) { const a = i * (NV + 1) + j; ix.push(a, a + 1, a + NV + 2, a, a + NV + 2, a + NV + 1); } }
      this.core = st.mesh(p, null, ix); const gl = this.gl; gl.bindVertexArray(this.core.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(q), gl.STATIC_DRAW); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); this.reset();
    }
    reset() { this.comb.fill(0); this.mid = [...this.focus]; this.go = [0, 0, 0]; this.lamp = [-.3, 1.1, .1]; this.t = 0; }
    step(dt, hands, auto) {
      this.t += dt; const { set: S, own, comb, mid, go } = this, t = this.t, hs = hands.filter(h => h.on), stay = exp(-S.back * dt * .8), up = exp(-S.back * dt * 2), d = this.mesh.data;
      for (let c = 0; c < 3; c++) { go[c] += ((this.focus[c] - mid[c]) * 14 - go[c] * 3) * dt; }
      const P = [], T = [], A = [], B = [], K = 24; for (let i = 0; i <= K; i++) { const s = i / K, p = spine(s, t, mid), g = V.unit(V.sub(spine(s + .02, t, mid), spine(s - .02, t, mid))), a = V.unit(V.cross(g, [.2, .1, 1])); P.push(p); T.push(g); A.push(a); B.push(V.cross(g, a)); }
      let best = null; for (const h of hs) { let m = 9; for (const p of P) m = min(m, V.len(V.sub(p, h.p))); h.off = m; if (m < R + .22) { best = h; const k = settle(h.down ? 9 : 2.5, dt); for (let c = 0; c < 3; c++) go[c] += (h.v[c] * .35 - go[c]) * k * .5; } }
      const aim = best ? best.p : (() => { const s = .5 + .42 * sin(t * .33), p = spine(s, t, mid), a = t * .4 + 2; return [p[0] + R * cos(a), p[1] + .05 * sin(a), p[2] + R * .8 * Math.abs(sin(a))]; })(), e = settle(best ? 9 : 1.2, dt); for (let c = 0; c < 3; c++) { this.lamp[c] += (aim[c] - this.lamp[c]) * e; mid[c] += go[c] * dt; }
      const close = hs.filter(h => h.off < R + .3);
      for (let i = 0; i < TUFTS; i++) {
        const I = i * 4; let x = comb[I] * stay, y = comb[I + 1] * stay, z = comb[I + 2] * stay, w = comb[I + 3] * up;
        if (close.length) {
          const s = own[i * 2], a = own[i * 2 + 1], q = min(1, max(0, s)), k = Math.round(q * K), ov = (s - q) * 3.4 * PI / 2 / .55, ce = cos(ov), se = sin(ov), ca = cos(a) * ce, sa = sin(a) * ce; const p = P[k], nx = A[k][0] * ca + B[k][0] * sa + T[k][0] * se, ny = A[k][1] * ca + B[k][1] * sa + T[k][1] * se, nz = A[k][2] * ca + B[k][2] * sa + T[k][2] * se, f = (q - k / K); const g = f * .85;
          const rx = p[0] + nx * (R + .05) + T[k][0] * g, ry = p[1] + ny * (R + .05) + T[k][1] * g, rz = p[2] + nz * (R + .05) + T[k][2] * g;
          for (const h of close) { const dx = rx - h.p[0], dy = ry - h.p[1], dz = rz - h.p[2], m = dx * dx + dy * dy + dz * dz, r = .17; if (m < r * r) { const near = 1 - sqrt(m) / r, c = near * S.comb * dt * 24; x += h.v[0] * c; y += h.v[1] * c; z += h.v[2] * c; const l = 1 / (sqrt(m) + .02), o = near * settle(9, dt) * 1.1; x += dx * l * o; y += dy * l * o; z += dz * l * o; w += ((h.down ? 1 : .55) * near * 1.4 - w) * settle(12, dt) * (near > .1 ? 1 : 0); } }
          const l = hypot(x, y, z); if (l > 2.4) { x *= 2.4 / l; y *= 2.4 / l; z *= 2.4 / l; }
        }
        comb[I] = x; comb[I + 1] = y; comb[I + 2] = z; comb[I + 3] = w = min(1, max(0, w)); const k = i * 8 + 4; d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = w;
      }
      this.stage.send(this.mesh, TUFTS);
    }
    draw(st, v) {
      const S = this.set, p = v.shadow ? this.dark : this.look, u = { t: this.t, mid: this.mid, len: S.len / 100, lie: S.lie, wind: S.wind, glow: S.glow, lamp: [...this.lamp, S.reach / 100], core: 1 }; st.use(p, v, u); st.draw(this.core); st.set(p, { core: 0 }); st.draw(this.mesh, TUFTS);
    }
  }

  // ---------- 6. Spikes ----------
  const LOBES = 9;
  class Spikes extends Scene {
    constructor(st, list) {
      super(st, list || [['spike', 'Spike length', '', 0, 2.5, .05, 1], ['count', 'How many', 'High: many thin ones', 3, 12, .1, 7.2], ['pull', 'Magnet', 'How far they reach for a hand', 0, 2.5, .05, 1], ['pulse', 'Restless', 'How much it moves by itself', 0, 2.5, .05, 1], ['speed', 'Speed', '', 0, 3, .05, 1], ['shine', 'Shine', '', 0, 3, .05, 1]]);
      this.room = { kind: 4, half: [2.5, 1.5, 2.5] }; this.focus = [0, 1.25, 0]; this.away = 2.25; this.ball = .42; this.sun = { dir: [.35, .9, .5], at: [0, 1.25, 0], r: 1.3 }; this.lobe = new Float32Array(LOBES * 4);
      this.pair(HEAD + NOISE + `layout(location=0) in vec3 pos; uniform mat4 vp; uniform vec3 mid; uniform vec4 lobe[${LOBES}]; uniform float t,spike,count; out vec3 ws; out float high;
// How near a place is to the middle of its cell, 1 in the middle, and a number for the cell.
vec2 cell(vec3 p){ vec3 i=floor(p),f=fract(p); float b=9.,k=0.; for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z),h=h3(i+g),d=g+h-f; float q=dot(d,d); if(q<b){ b=q; k=h.x; } } return vec2(max(0.,1.-sqrt(b)*1.18),k); }
void main(){
  vec3 d=pos; vec3 warp=vec3(vn(d*3.+9.),vn(d*3.+19.),vn(d*3.+29.))-.5; vec2 a=cell(d*count+warp*.8),b=cell(d*count*2.3+warp*2.+5.); float sharp=pow(a.x,1.35)*(.35+1.1*a.y),small=b.x*b.x*(.4+b.y);
  float own=vn(d*2.2+vec3(0,t*.35,t*.2)); float lump=vn(d*1.5+vec3(t*.25,4.,t*.18)); lump=smoothstep(.35,.8,lump); vec3 p=d*(.20+.10*lump+.03*own+spike*(.13*sharp*(.25+1.1*lump)+.045*small*(.5+lump))); high=sharp*.5;
  // A lobe draws all the spikes near it the same way, so that they stand side by side like a wing.
  for(int i=0;i<${LOBES};i++){ if(lobe[i].w<.004) continue; float c=dot(d,lobe[i].xyz),w=exp((c-1.)*5.5); w*=w>.02?1.:0.; float l=lobe[i].w*w; p+=mix(lobe[i].xyz,d,.22)*l*(.42+spike*(.85*sharp+.36*small)); high+=l*2.*sharp; }
  ws=mid+p; gl_Position=vp*vec4(ws,1);
}`, HEAD + NOISE + LIGHT + `in vec3 ws; in float high; out vec4 o; uniform vec3 mid; uniform float shine;
void main(){ vec3 V=normalize(eye-ws),n=normalize(cross(dFdx(ws),dFdy(ws))); if(dot(n,V)<0.) n=-n; vec3 r=reflect(-V,n); float s=shade(ws,n),far=smoothstep(.2,.42,length(ws-mid));
  float box=smoothstep(.45,.95,dot(r,normalize(vec3(.15,.30,.95)))),strip_=smoothstep(.80,.97,dot(r,normalize(vec3(-.8,.2,.5)))),k=max(dot(n,sun),0.); float fr=.05+.6*pow(1.-max(dot(n,V),0.),4.);
  vec3 c=vec3(.010)+vec3(.075)*k*mix(.15,1.,s)*(.35+far); float low=smoothstep(.12,-.22,ws.y-mid.y)*smoothstep(-.25,.2,ws.z-mid.z); c+=vec3(1.)*box*(.05+.10*low+1.5*low*pow(max(dot(n,normalize(vec3(.1,.45,.9))),0.),2.))*shine*mix(.3,1.,s)*(.45+.55*far); c+=vec3(.20)*strip_*shine*.5+vec3(.5)*fr*shine*(.25+.35*max(r.y,0.)); c*=mix(.30,1.,far); o=vec4(film(c),1); }`);
      const m = quadBall(150); this.mesh = st.mesh(m.pos, null, m.idx); this.reset();
    }
    reset() { this.t = 0; this.mid = [...this.focus]; this.go = [0, 0, 0]; this.arm = [0, 0].map(() => ({ d: [0, 1, 0], a: 0, v: 0 })); this.shock = 0; this.kick = 0; }
    step(dt, hands) {
      const S = this.set; this.t += dt * S.speed; const t = this.t, L = this.lobe, mid = this.mid; for (let c = 0; c < 3; c++) { this.go[c] += ((this.focus[c] - mid[c]) * 16 - this.go[c] * 3.4) * dt; }
      this.kick += (-this.shock * 90 - this.kick * 6) * dt; this.shock += this.kick * dt; let busy = 0;
      hands.slice(0, 2).forEach((h, i) => {
        const a = this.arm[i]; let want = 0; if (h.on) { const d = V.sub(h.p, mid), l = V.len(d), n = V.unit(d), e = settle(12, dt); a.d = V.unit(V.add([a.d[0] * (1 - e), a.d[1] * (1 - e), a.d[2] * (1 - e)], n, e)); want = S.pull * exp(-max(0, l - .3) * 2.6) * (h.down ? .62 : .30); if (h.hit) { this.kick += 3.6; } if (l < .24 && !h.down) want *= .15; if (h.down) for (let c = 0; c < 3; c++) this.go[c] += d[c] * dt * 7; busy = max(busy, min(1, want * 3)); }
        a.v += ((want - a.a) * 130 - a.v * 13) * dt; a.a += a.v * dt; L.set([...a.d, max(0, a.a)], i * 4);
      });
      for (let c = 0; c < 3; c++) mid[c] += this.go[c] * dt;
      for (let i = 2; i < LOBES; i++) { const k = i * 2.4, n = V.unit([sin(t * .31 + k * 1.7), .9 * sin(t * .27 + k * 2.3), cos(t * .23 + k)]), b = max(0, sin(t * (.55 + i * .07) + k * 3)); L.set([...n, max(0, .40 * S.pulse * b * b * b * (1 - .6 * busy) + max(0, this.shock) * 1.5)], i * 4); }
    }
    draw(st, v) { const S = this.set; st.use(v.shadow ? this.dark : this.look, v, { mid: this.mid, lobe: { v4: this.lobe }, t: this.t, spike: S.spike, count: S.count, shine: S.shine }); st.draw(this.mesh); }
  }

  root.TouchParts = { SKIN, Scene, Field, Cloth, Beads, Fur, Spikes, SPINE, side, settle, step01, POINTS, NODES, STRIPS, BEADS };
  root.TouchScenes = [
    { key: 'flame', name: 'Flamethrower', by: 'Hajime Kutsuwada', make: s => new Flame(s), hint: 'Press and hold to fire. Move to aim.', tint: [1, .62, .03] },
    { key: 'blast', name: 'Explosion', by: 'Hajime Kutsuwada', make: s => new Blast(s), hint: 'Press anywhere to set it off. Hold to keep it burning. Sweep through the smoke to push it.', tint: [1, .35, .02] },
    { key: 'field', name: 'Field', by: 'Hajime Kutsuwada', make: s => new Field(s), hint: 'Move to stir the air. Press and hold to pour out points and gather them.', tint: [.9, .9, .9] },
    { key: 'cloth', name: 'Cloth ball', by: 'Hajime Kutsuwada', make: s => new Cloth(s), hint: 'Stroke it to turn it. Press on the strips to take hold, pull, and let go.', tint: [.02, .03, .03] },
    { key: 'beads', name: 'Beads', by: 'Hajime Kutsuwada', make: s => new Beads(s), hint: 'Press and hold to gather the beads. Let go with a swing to throw them. Your touch turns blue and spreads.', tint: [.05, .13, 1.2] },
    { key: 'fur', name: 'Fur', by: 'Vinicius Araújo', make: s => new Fur(s), hint: 'Stroke the fur to comb it. The warm light follows your hand.', tint: [.45, .45, .45] },
    { key: 'spikes', name: 'Spikes', by: 'xponentialdesign', make: s => new Spikes(s), hint: 'Come close and the spikes reach for you. Press to make it burst, hold to draw out a horn.', tint: [.12, .12, .12] }
  ];
})(window);
