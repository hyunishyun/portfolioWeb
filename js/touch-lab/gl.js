// The drawing half of the touch lab: WebGL 2 helpers, the rooms, one shadow, and bodies drawn many at a time. A frame may be drawn for one
// screen or for two eyes, so nothing here looks at the screen.
(function (root) {
  const HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2DShadow;\n';
  // ---------- small mathematics, matrices by column ----------
  const M = {
    mul(a, b, o = new Float32Array(16)) { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; return o; },
    persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); },
    ortho(w, h, n, f) { return new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (f + n) / (n - f), 1]); },
    look(e, t, up = [0, 1, 0]) { const z = V.unit(V.sub(e, t)), x = V.unit(V.cross(up, z)), y = V.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]); }
  };
  const V = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len: a => Math.hypot(a[0], a[1], a[2]), unit: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  };

  // ---------- what every shader may use ----------
  const NOISE = `
float h1(vec3 p){ p=fract(p*.3183099+vec3(.1,.17,.13)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
vec3 h3(vec3 p){ p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return vn(p)*.55+vn(p*2.1+3.)*.28+vn(p*4.3+7.)*.17; }
`;
  const LIGHT = `
uniform vec3 eye,sun; uniform mat4 sunVP; uniform sampler2DShadow dark; uniform float time,soft;
float shade(vec3 p,vec3 n){ vec4 q=sunVP*vec4(p+n*.012,1); vec3 c=q.xyz*.5+.5; if(any(lessThan(c,vec3(0)))||any(greaterThan(c,vec3(1)))) return 1.;
  float s=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=texture(dark,vec3(c.xy+vec2(x,y)*soft,c.z-.0016)); vec2 e=min(c.xy,1.-c.xy); return mix(1.,s/9.,smoothstep(0.,.12,min(e.x,e.y))); }
// The same, seen as wide and soft as the light of a big lamp.
float haze(vec3 p,vec3 n,float w){ vec4 q=sunVP*vec4(p+n*.012,1); vec3 c=q.xyz*.5+.5; vec2 e=min(c.xy,1.-c.xy); if(min(e.x,e.y)<0.||c.z>1.) return 1.; float a=fract(sin(dot(p.xz,vec2(127.1,311.7)))*43758.5)*6.28,s=0.; for(int i=0;i<24;i++){ float r=sqrt((float(i)+.5)/24.)*w,b=float(i)*2.4+a; s+=texture(dark,vec3(c.xy+r*vec2(cos(b),sin(b)),c.z-.002)); } return mix(1.,s/24.,smoothstep(0.,.14,min(e.x,e.y))); }
vec3 film(vec3 c){ c=max(c,0.); c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
`;
  // The rooms. 0 black, 1 a hall of concrete under a grid of light, 2 a photo studio with a white floor, 3 plain grey, 4 squared paper.
  const ROOM_V = HEAD + 'layout(location=0) in vec3 pos; uniform mat4 vp; uniform vec3 half_; out vec3 ws; void main(){ ws=pos*half_+vec3(0,half_.y,0); gl_Position=vp*vec4(ws,1); }';
  const ROOM_F = HEAD + NOISE + LIGHT + `in vec3 ws; out vec4 o; uniform int kind; uniform vec3 half_; uniform vec4 fire; uniform float tone,cell; uniform vec4 blot;
float grid(vec2 p,float w){ vec2 d=fwidth(p),g=abs(fract(p-.5)-.5); vec2 l=smoothstep(w+d*1.2,vec2(w),g); return max(l.x,l.y); }
void main(){
  vec3 q=ws/half_-vec3(0,1,0),n=abs(q.x)>.9995?vec3(-sign(q.x),0,0):abs(q.z)>.9995?vec3(0,0,-sign(q.z)):vec3(0,-sign(q.y),0),c; vec3 V=normalize(eye-ws);
  float edge=min(min(1.-abs(q.x)+step(.5,abs(n.x))*9.,1.-abs(q.z)+step(.5,abs(n.z))*9.),1.-abs(q.y)+step(.5,abs(n.y))*9.);
  float spot=blot.w*exp(-dot(ws.xz-blot.xz,ws.xz-blot.xz)/(blot.y*blot.y));
  if(kind==0) c=vec3(0);
  else if(kind==1){
    if(n.y<-.5){ float g=grid(ws.xz/cell,.010); c=mix(vec3(2.6),vec3(.05),g); }
    else if(n.y>.5){ float s=haze(ws,n,.03),k=fbm(vec3(ws.x*1.6,ws.z*14.,1.))*.5+vn(vec3(ws.xz*40.,2.))*.25; vec3 r=reflect(-V,n); c=vec3(.17,.17,.155)*(.7+.6*k)*mix(.40,1.,s)*tone; c+=vec3(.05)*pow(1.-max(V.y,0.),4.); c*=1.-.7*spot; }
    else { vec2 w=abs(n.x)>.5?ws.zy:ws.xy; float k=fbm(vec3(w*1.3,4.)),j=grid(w/vec2(1.6,1.2)+.5,.003),f=fbm(vec3(w*9.,9.)); c=vec3(.42,.435,.43)*(.72+.36*k+.12*f)*(.62+.38*q.y)*mix(1.,.72,j)*tone; }
    c*=mix(.55,1.,smoothstep(0.,.1,edge));
  }
  else if(kind==2){
    // A sheet of paper that runs on into the back wall without a corner: only the brightness tells floor from wall.
    float far=length(ws.xz-vec2(0,.6)),s=haze(ws,vec3(0,1,0),.012); vec3 wall=mix(vec3(.30,.30,.305),vec3(.185),smoothstep(0.,half_.y*1.7,ws.y));
    vec3 ground=vec3(.80,.80,.795)*mix(.13,1.,s)*(1.-.12*smoothstep(1.,4.5,far));
    if(n.y>.5){ c=mix(ground,wall*1.9,smoothstep(2.6,4.9,far)*.75); vec3 d=fire.xyz-ws; float l=dot(d,d); c+=vec3(1.,.30,.05)*fire.w*.55*max(d.y,0.)/sqrt(l+.05)/(1.+l*3.); c*=1.-spot; } else c=wall;
  }
  else if(kind==3){ c=vec3(.235)*(1.+.12*q.y); if(n.y>.5) c*=mix(.72,1.,haze(ws,n,.05)); }
  else { vec2 w=abs(n.x)>.5?ws.zy:abs(n.z)>.5?ws.xy:ws.xz; c=vec3(.66); c*=1.-.13*grid(w/.5,.006); c*=1.-.05*grid(w/.5+.5,.004); if(n.y>.5) c*=mix(.62,1.,haze(ws,n,.03)); c=mix(vec3(0),c,smoothstep(.016,.018,edge)); }
  o=vec4(film(c),1);
}`;

  class Stage {
    constructor(canvas) {
      const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, xrCompatible: true, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) throw new Error('WebGL 2 is missing');
      this.gl = gl; this.canvas = canvas; this.floats = !!gl.getExtension('EXT_color_buffer_float'); this.size = 2048;
      this.room = this.program(ROOM_V, ROOM_F); this.box = this.mesh(CUBE.pos, CUBE.nor, CUBE.idx);
      this.shadowTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.size, this.size);
      for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      this.shadowFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.time = 0; this.aim([-.4, .8, .45], [0, 1.2, 0], 2.4);
    }
    /// Where the light comes from, and the ball of the world that throws shadows.
    aim(dir, at, r) { this.sun = V.unit(dir); this.sunVP = M.mul(M.ortho(r, r, .1, r * 6), M.look(V.add(at, this.sun, r * 3), at, Math.abs(this.sun[1]) > .98 ? [0, 0, 1] : [0, 1, 0])); }
    program(vs, fs, feedback) {
      const gl = this.gl, p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h) + '\n' + s.split('\n').map((l, i) => i + 1 + ' ' + l.slice(0, 160)).join('\n')); gl.attachShader(p, h); }
      if (feedback) gl.transformFeedbackVaryings(p, feedback, gl.INTERLEAVED_ATTRIBS);
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
      const at = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); at[n] = gl.getUniformLocation(p, n); } p.at = at; return p;
    }
    /// Sets uniforms by what they are: 16 numbers a matrix, 3 a vec3, {i} a whole number, {v4} a list of vec4.
    set(p, o) {
      const gl = this.gl; for (const k in o) {
        const l = p.at[k], v = o[k]; if (l === undefined || v === undefined) continue;
        if (typeof v === 'number') gl.uniform1f(l, v); else if (v.i !== undefined) gl.uniform1i(l, v.i); else if (v.v4) gl.uniform4fv(l, v.v4); else if (v.v3) gl.uniform3fv(l, v.v3); else if (v.length === 16) gl.uniformMatrix4fv(l, false, v); else if (v.length === 4) gl.uniform4fv(l, v); else if (v.length === 3) gl.uniform3fv(l, v); else if (v.length === 2) gl.uniform2fv(l, v);
      }
    }
    mesh(pos, nor, idx) {
      const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      [pos, nor].forEach((d, i) => { if (!d) return; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, n: idx.length };
    }
    /// The same mesh many times, each with 'wide' vec4 of its own from place 2 on.
    many(m, wide, max) {
      const gl = this.gl, buf = gl.createBuffer(), data = new Float32Array(max * wide * 4); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      for (let i = 0; i < wide; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, wide * 16, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
      gl.bindVertexArray(null); return Object.assign(m, { buf, data, wide, count: 0 });
    }
    send(m, count) { const gl = this.gl; m.count = count; gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.data, 0, count * m.wide * 4); }
    draw(m, count) { const gl = this.gl; gl.bindVertexArray(m.vao); if (count === undefined) gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); else if (count) gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, count); gl.bindVertexArray(null); }
    use(p, view, more) {
      const gl = this.gl; gl.useProgram(p); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, view.shadow ? null : this.shadowTex);
      this.set(p, { vp: view.vp, eye: view.eye, sun: this.sun, sunVP: this.sunVP, dark: { i: 7 }, soft: 1.3 / this.size, time: this.time, ...more });
    }
    /// One frame: the shadow once, then every view. 'views' = [{ vp, eye, x, y, w, h }].
    frame(scene, views, target, clear) {
      const gl = this.gl, S = scene.sun; this.target = target || null; if (S) this.aim(S.dir, S.at, S.r);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFB); gl.viewport(0, 0, this.size, this.size); gl.clear(gl.DEPTH_BUFFER_BIT);
      if (S) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); scene.draw(this, { vp: this.sunVP, eye: V.add(S.at, this.sun, S.r * 3), shadow: true }); gl.disable(gl.POLYGON_OFFSET_FILL); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, target || null);
      if (clear !== false) { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }
      for (const v of views) {
        gl.viewport(v.x, v.y, v.w, v.h); const r = scene.room;
        if (r.kind) { this.use(this.room, v, { kind: { i: r.kind }, half_: r.half, fire: scene.fire || [0, 0, 0, 0], tone: r.tone || 1, cell: r.cell || 1.15, blot: scene.blot || [0, 1, 0, 0] }); this.draw(this.box); }
        scene.draw(this, v); this.extra?.(v);
      }
    }
  }

  // ---------- shapes ----------
  const CUBE = { pos: [], nor: [], idx: [] };
  for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) {
    const b = CUBE.pos.length / 3; for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { for (let i = 0; i < 3; i++) CUBE.pos.push(n[i] + u[i] * s + v[i] * t); CUBE.nor.push(...n); } CUBE.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  function ball(level) {
    const g = (1 + Math.sqrt(5)) / 2; let p = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map(V.unit);
    let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    while (level--) { const seen = {}, mid = (a, b) => seen[a < b ? a + '_' + b : b + '_' + a] ??= p.push(V.unit(V.add(p[a], p[b]))) - 1; f = f.flatMap(([a, b, c]) => { const x = mid(a, b), y = mid(b, c), z = mid(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; }); }
    return { pos: p.flat(), nor: p.flat(), idx: f.flat() };
  }
  /// A cube blown up to a ball, n squares to an edge.
  function quadBall(n) {
    const pos = [], idx = [];
    for (let s = 0; s < 6; s++) { const b = pos.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = Math.tan((i / n - .5) * Math.PI / 2), v = Math.tan((j / n - .5) * Math.PI / 2), q = [[1, v, -u], [-1, v, u], [u, 1, -v], [u, -1, v], [u, v, 1], [-u, v, -1]][s]; pos.push(...V.unit(q)); if (i < n && j < n) { const a = b + j * (n + 1) + i; idx.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); } } }
    return { pos, idx };
  }
  /// A strip of n pieces, 2 wide and n long: x is the side, y how far along.
  function strip(n) { const pos = [], idx = []; for (let i = 0; i <= n; i++) { pos.push(-1, i / n, 0, 1, i / n, 0); if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } } return { pos, idx }; }
  root.TouchGL = { HEAD, NOISE, LIGHT, M, V, Stage, CUBE, ball, quadBall, strip };
})(window);
