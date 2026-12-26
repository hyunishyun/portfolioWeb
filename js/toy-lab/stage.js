// Draws a toy soldier and its points of light with WebGL 2: the port of ToySoldier.shader and ToyDots.shader of Breakable, and the
// bloom of the game's night maps.
(function (root) {
  const HEAD = `#version 300 es
precision highp float; precision highp int;
`, BODY_V = HEAD + `layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec2 at;
uniform mat4 vp; out vec3 rest; out vec3 n0; out vec2 uv;
void main(){ rest=pos; n0=nor; uv=at; gl_Position=vp*vec4(pos,1); }`, BODY_F = HEAD + `in vec3 rest,n0; in vec2 uv; out vec4 o;
uniform vec4 hole[12],form[12]; uniform vec4 whole; uniform int holes,day; uniform float crack,rim,heat; uniform vec3 eye,up0,paint,warm; uniform sampler2D folds;
void main(){
  // What a bullet has melted and all of it behind the crack is not drawn.
  float edge=1.;
  for(int i=0;i<holes;i++){
    float wave=form[i].w*(.025*sin(rest.x*31.+rest.y*11.)+.02*sin(rest.y*27.-rest.z*19.+2.))*min(1.,form[i].x/.2);
    vec3 to=rest-hole[i].xyz; to.y*=to.y<0.?1.-form[i].z:1.15;
    float d=length(to); edge=min(edge,max(d-form[i].x-wave,d-hole[i].w*form[i].y));
  }
  if(edge<0.) discard;
  float far=distance(rest,whole.xyz); if(whole.w>=0.&&far<whole.w*crack) discard;
  bool glass=whole.w>=0.&&whole.w*crack*1.5>far;
  float hot=clamp(1.-edge/max(rim,1e-4),0.,1.); hot*=hot;
  vec3 to=eye-rest,v=normalize(to),n=normalize(texture(folds,uv).xyz*2.-1.);
  vec3 r=reflect(-v,n),side=normalize(cross(up0,v)),up=cross(v,side);
  vec3 key=normalize(side*-.45+up*.75+v*.5),fill=normalize(side*.9+up*.25+v*.35);
  float lit=clamp(dot(n,key)*.6+.4,0.,1.),fresnel=pow(1.-clamp(dot(n,v),0.,1.),4.);
  float gloss=smoothstep(.80,.93,dot(r,key)),second=smoothstep(.75,.95,dot(r,fill));
  vec3 body=paint*(.18+1.15*lit*lit+.25*clamp(dot(n,up)*.5+.5,0.,1.)+(day>0?0.:.3)*(.6+.6*lit));
  vec3 shine=vec3(.41,.55,.47)*gloss+vec3(.04,.08,.055)*second;
  if(glass){ o=vec4(vec3(.006,.005,.014)+shine*.12+vec3(.05,.04,.16)*fresnel,1); return; }
  // Through the melted part one sees the shell's inside, darker and lit by the melting.
  if(!gl_FrontFacing){ body=body*.22+warm*.08; shine=vec3(0); fresnel=0.; }
  body+=warm*hot*heat;
  o=vec4(day>0?body*1.1+shine+vec3(.12,.24,.17)*fresnel:body+shine+vec3(.08,.15,.11)*fresnel,1);
}`, DOT_V = HEAD + `layout(location=0) in vec3 pos; layout(location=1) in vec3 vel; layout(location=2) in vec4 own;
uniform mat4 vp; uniform vec3 eye,deep,mid,high,warm,inside; uniform float streak,longest,light,split,vary; out vec2 disc; flat out vec3 col;
void main(){
  float tone=own.x,wide=own.y; vec3 to=eye-pos; float d=length(to);
  wide=wide>.0003?max(wide,d*.0008):0.; wide*=smoothstep(.25,.7,d);
  // Drawn out along its way as fast as it goes: points in a row become the lines of a sorted picture.
  vec3 face=to/max(d,.01),way=vel-face*dot(vel,face); float fast=length(way);
  vec3 along=fast>.05?way/fast:normalize(cross(face,vec3(.31,.9,.3))),across=cross(along,face);
  float s=min(max(fast-.6,0.)*streak,longest); int c=gl_VertexID%3;
  vec2 k=c==0?vec2(-1.7321,-1):c==1?vec2(1.7321,-1):vec2(0,2);
  disc=k; vec3 ws=pos+along*k.x*(wide+(wide>0.?s:0.))+across*k.y*wide*mix(1.,.6,clamp(s*8.,0.,1.))+face*.004;
  // By how light the picture is there; red, green and blue points side by side, as on a picture tube.
  vec3 p=mix(mix(deep,mid,smoothstep(.02,.42,tone)),high,smoothstep(.36,.9,tone)); int gun=int(own.z); float h=fract(own.z)*6.2832;
  p*=mix(vec3(1),gun==0?vec3(1.35,.72,.95):gun==1?vec3(.72,1.18,1.05):vec3(.92,.95,1.25),split);
  p*=mix(vec3(1),1.+.95*cos(h+vec3(0,2.1,4.2)),vary);
  p=mix(p,warm*2.2,(own.w<0.?-1.-own.w:own.w)*.8);
  // Inside, one colour from dark to light.
  if(own.w<0.) p=mix(mix(deep*.7,inside*(.1+1.3*tone),smoothstep(.04,.2,tone)),high,smoothstep(.6,1.2,tone)*.6);
  col=max(p,0.)*light*1.1; gl_Position=vp*vec4(ws,1);
}`, DOT_F = HEAD + `in vec2 disc; flat in vec3 col; out vec4 o;
void main(){ float r=length(disc),soft=max(fwidth(r),.001),cover=clamp((1.-r)/soft+.5,0.,1.); if(cover<.05) discard; o=vec4(col*(.72+.5*max(0.,1.-r*r)),cover); }`,
  QUAD = HEAD + `out vec2 uv; void main(){ uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(uv*2.-1.,0,1); }`, POST = HEAD + `in vec2 uv; uniform sampler2D a,b; uniform vec2 px; uniform int mode; uniform float glow; out vec4 o;
vec3 A(vec2 d){return texture(a,uv+d).rgb;}
void main(){ vec3 c=vec3(0);
  if(mode==0){ c=A(vec2(0)); float th=.3425,k=th*.5,m=max(c.r,max(c.g,c.b)),s=clamp(m-th+k,0.,2.*k); s=s*s/(4.*k+1e-4); c*=max(m-th,s)/max(m,1e-4); }
  else if(mode==1){ float w[5]=float[5](.22702703,.19459459,.12162162,.05405405,.01621622); c=A(vec2(0))*w[0]; for(int i=1;i<5;i++){vec2 d=vec2(px.x*2.*float(i),0);c+=(A(d)+A(-d))*w[i];} }
  else if(mode==2){ vec2 d=vec2(0,px.y); c=A(vec2(0))*.22702703+(A(d*1.38461538)+A(-d*1.38461538))*.31621622+(A(d*3.23076923)+A(-d*3.23076923))*.07027027; }
  else if(mode==3) c=mix(A(vec2(0)),texture(b,uv).rgb,.842);
  else { c=A(vec2(0)); if(mode==5) c+=texture(b,uv).rgb*glow; c=clamp(c,0.,1.); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
  o=vec4(c,1);
}`;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], NEAR = .05, FAR = 80;
  /// Left-handed as in Unity: x right, y up, z away from the eye.
  function camera(view, W, H) {
    const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
    const z = [sy * cp, -sp, cy * cp], x = [cy, 0, -sy], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    const eye = z.map((v, i) => view.at[i] - v * view.far), f = 1 / Math.tan(38 * Math.PI / 360) * Math.min(1, W / H * 1.25), aspect = W / H;
    return { x, y, z, eye, f, aspect, ray: (u, v) => ToyLab.norm(z.map((c, i) => c + x[i] * u * aspect / f + y[i] * v / f)) };
  }
  function Stage(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('This browser has no WebGL 2, which the soldier needs.');
    const float = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'), fmt = float ? gl.RGBA16F : gl.RGBA8;
    const program = (vs, fs) => {
      const p = gl.createProgram();
      for (const [k, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h);
        if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
        gl.attachShader(p, h);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const at = {};
      return { p, u: n => at[n] ??= gl.getUniformLocation(p, n) };
    };
    const body = program(BODY_V, BODY_F), dots = program(DOT_V, DOT_F), post = program(QUAD, POST);
    const none = gl.createVertexArray(), bodyVao = gl.createVertexArray(), dotVao = gl.createVertexArray(), bufs = [0, 1, 2, 3].map(() => gl.createBuffer()), dotBuf = gl.createBuffer();
    const cloud = new Float32Array(10 * 80000), folds = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, folds); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 255, 128, 255]));
    gl.bindVertexArray(dotVao); gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf); gl.bufferData(gl.ARRAY_BUFFER, cloud.byteLength, gl.DYNAMIC_DRAW);
    [[3, 0], [3, 3], [4, 6]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o * 4); gl.vertexAttribDivisor(i, 1); });
    gl.bindVertexArray(null);
    let count = 0, W = 0, H = 0, ms, scene, chain = [];
    const target = (w, h) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f, w, h };
    };
    const drop = x => { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); };
    function fit() {
      const r = Math.min(devicePixelRatio || 1, 2), w = Math.max(2, Math.round(canvas.clientWidth * r)), h = Math.max(2, Math.round(canvas.clientHeight * r));
      if (w === W && h === H) return;
      W = canvas.width = w; H = canvas.height = h;
      if (scene) { drop(scene); chain.forEach(c => { drop(c.a); drop(c.b); }); gl.deleteFramebuffer(ms.f); gl.deleteRenderbuffer(ms.c); gl.deleteRenderbuffer(ms.d); }
      const s = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
      ms = { f: gl.createFramebuffer(), c: gl.createRenderbuffer(), d: gl.createRenderbuffer() };
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f);
      gl.bindRenderbuffer(gl.RENDERBUFFER, ms.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, fmt, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ms.c);
      gl.bindRenderbuffer(gl.RENDERBUFFER, ms.d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, ms.d);
      scene = target(W, H); chain = [];
      const n = Math.max(1, Math.min(6, Math.floor(Math.log2(Math.max(W >> 1, H >> 1)) - 1)));
      for (let i = 0, a = W >> 1, b = H >> 1; i < n; i++, a = Math.max(1, a >> 1), b = Math.max(1, b >> 1)) chain.push({ a: target(a, b), b: target(a, b) });
    }
    const pass = (mode, to, a, b) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : W, to ? to.h : H);
      gl.uniform1i(post.u('mode'), mode); gl.uniform2f(post.u('px'), 1 / a.w, 1 / a.h);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b ? b.t : null);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a.t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const rgb = c => [c.r, c.g, c.b];
    return {
      /// The normals of the folds, one picture for all six soldiers.
      skin(image) {
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, folds); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      },
      load(shape) {
        gl.bindVertexArray(bodyVao);
        [[shape.at, 3, gl.FLOAT, false], [shape.n, 3, gl.FLOAT, false], [shape.uv, 2, gl.UNSIGNED_SHORT, true]].forEach(([data, n, type, unit], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, bufs[i]); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, unit, 0, 0); });
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufs[3]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, shape.tris, gl.STATIC_DRAW); count = shape.tris.length; gl.bindVertexArray(null);
      },
      camera: view => camera(view, canvas.clientWidth || 1, canvas.clientHeight || 1),
      /// day: 1 on a light ground. Returns how many points were drawn.
      draw(S, view, toy, ground, day) {
        fit();
        const { x, y, z, eye, f, aspect } = camera(view, W, H), q = FAR / (FAR - NEAR), A = 2 * q - 1, B = -2 * q * NEAR, vp = [];
        for (let c = 0; c < 3; c++) vp.push(x[c] * f / aspect, y[c] * f, z[c] * A, z[c]);
        const tz = -dot(z, eye); vp.push(-dot(x, eye) * f / aspect, -dot(y, eye) * f, tz * A + B, tz);
        gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f); gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.frontFace(gl.CW);
        gl.clearColor(...ground, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const whole = toy?.whole, n = toy ? toy.fill(S, cloud) : 0;
        if (toy && !toy.solid && !(whole && whole.age * whole.run > 4)) {
          const u = body.u; gl.useProgram(body.p); gl.bindVertexArray(bodyVao);
          gl.uniformMatrix4fv(u('vp'), false, vp); gl.uniform3fv(u('eye'), eye); gl.uniform3fv(u('up0'), y); gl.uniform3fv(u('paint'), rgb(S.paint)); gl.uniform3fv(u('warm'), rgb(S.warm));
          gl.uniform1i(u('day'), day); gl.uniform1i(u('holes'), toy.holes.length); gl.uniform1f(u('rim'), S.rim); gl.uniform1f(u('heat'), S.heat); gl.uniform1f(u('crack'), whole ? whole.run : 1);
          if (toy.holes.length) { gl.uniform4fv(u('hole[0]'), toy.holes.flatMap(h => [...h.at, h.age])); gl.uniform4fv(u('form[0]'), toy.holes.flatMap(h => [h.melt, h.run, h.drip, h.wave])); }
          gl.uniform4f(u('whole'), ...(whole ? [...whole.at, whole.age] : [0, 0, 0, -1]));
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, folds); gl.uniform1i(u('folds'), 0);
          gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
        }
        if (n) {
          const u = dots.u; gl.useProgram(dots.p); gl.bindVertexArray(dotVao); gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, cloud, 0, n * 10);
          gl.uniformMatrix4fv(u('vp'), false, vp); gl.uniform3fv(u('eye'), eye); gl.uniform3f(u('warm'), S.warm.r * S.heat, S.warm.g * S.heat, S.warm.b * S.heat); const drawn = ToyLab.colours(S); for (const k in drawn) gl.uniform3fv(u(k), drawn[k]); for (const k of ['streak', 'longest', 'light', 'split', 'vary']) gl.uniform1f(u(k), S[k]);
          gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, n); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        }
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.f);
        gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.disable(gl.DEPTH_TEST); gl.useProgram(post.p); gl.bindVertexArray(none);
        gl.uniform1i(post.u('a'), 0); gl.uniform1i(post.u('b'), 1); gl.uniform1f(post.u('glow'), S.glow);
        if (day || !float || S.glow <= 0) { pass(4, null, scene); return n; }
        pass(0, chain[0].a, scene);
        for (let i = 1; i < chain.length; i++) { pass(1, chain[i].b, chain[i - 1].a); pass(2, chain[i].a, chain[i].b); }
        for (let i = chain.length - 2; i >= 0; i--) pass(3, chain[i].b, chain[i].a, i === chain.length - 2 ? chain[i + 1].a : chain[i + 1].b);
        pass(5, null, scene, chain.length > 1 ? chain[0].b : chain[0].a);
        return n;
      }
    };
  }
  root.ToyStage = Stage;
})(globalThis);
