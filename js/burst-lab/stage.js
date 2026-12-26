// Draws the burst with WebGL 2: the port of Fx Box, and the bloom of the game's night maps (URP: threshold .62, intensity .64, scatter .88).
(function (root) {
  const VERT = `#version 300 es
precision highp float;
layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec4 face; layout(location=3) in vec4 home; layout(location=4) in vec4 move; layout(location=5) in vec2 own;
uniform mat4 vp; uniform vec3 eye, entry, fall, tint; uniform vec4 whenAt, flight; uniform vec3 lits[6], mids[6], inks[6];
uniform float pop, pose, seed, scale, lean; uniform int day, only;
out vec4 vFace; out vec3 vLit, vMid, vInk, vNor;
vec3 turn(vec3 p, vec3 a, float r){ float s=sin(r),c=cos(r); return p*c+cross(a,p)*s+a*dot(a,p)*(1.-c); }
void main(){
  float rnd=own.x, loose=own.y, t=pose; int part=int(home.w+.5);
  vec3 odd=fract(rnd*vec3(57.,131.,23.7))-.5, at=home.xyz, p=pos, n=nor; float size; bool white=pop<whenAt.y;
  if(part==6){ size=pop<whenAt.x?1.:0.; at=entry+at*(loose>.5?1.+3.*pop:1.)-vec3(0,0,.3); }
  else {
    size=pop<whenAt.x?0.:white?(part==5?0.:.8):1.;
    at*=white?.8:part==1||part==5?1.+.2*(fract(seed*91.+rnd*7.)-.5):1.;
    at+=move.xyz*((1.-exp(-flight.x*t))/flight.x)+fall*(flight.y*t*t);
    float late=max(t-.17,0.)*loose; at+=odd*(flight.z*late);
    float a=flight.w*(part==5?1.636:loose)*(odd.x<0.?-1.:1.)*(.4+abs(odd.z))*(part==5?t:max(t-.08,0.));
    vec3 ax=normalize(odd+vec3(1e-3,.02,0)); p=turn(p,ax,a); n=turn(n,ax,a);
    size*=clamp((move.w-t)/max(whenAt.z,1e-3),0.,1.);
  }
  if(only>=0&&part!=only) size=0.;
  float c=cos(lean),s=sin(lean); mat3 roll=mat3(c,s,0,-s,c,0,0,0,1);
  vec3 world=roll*at*scale; size*=smoothstep(.7,1.6,distance(world,eye));
  gl_Position=vp*vec4(world+roll*p*scale*size,1);
  vFace=vec4(face.xy,face.zw*max(size,1e-3)); vNor=n;
  vec3 lit,mid,ink;
  if(part<5){lit=lits[part];mid=mids[part];ink=inks[part];}
  else if(part==5){float k=fract(rnd*41.3);lit=k<.55?lits[5]:k<.8?mids[5]:inks[5];mid=lit*.5;ink=lit*.12;}
  else {lit=mid=ink=loose>.5?vec3(.92,.78,.50):vec3(.004,.004,.005);}
  if(day==1){ if(part!=0&&part!=6){float g=dot(lit,vec3(.3,.5,.2));lit=mix(vec3(.020,.022,.026),vec3(.20,.22,.24),g);mid=lit*.4;ink=vec3(.006,.007,.008);} }
  if(white&&part!=6) lit=mid=ink=day>0?vec3(.006,.007,.008):tint;
  vLit=lit;vMid=mid;vInk=ink;
}`, FRAG = `#version 300 es
precision highp float; in vec4 vFace; in vec3 vLit,vMid,vInk,vNor; uniform float line; out vec4 o;
void main(){
  float l=dot(normalize(vNor),normalize(vec3(-.42,.75,-.52)));
  vec3 c=l>.52?vLit:l>-.05?vMid:mix(vMid,vInk,.6);
  vec2 i=(.5-abs(vFace.xy-.5))*vFace.zw,px=fwidth(vFace.xy)*vFace.zw,w=min(max(vec2(line),px),vFace.zw*.16),e=1.-smoothstep(w-px*.5,w+px*.5,i);
  o=vec4(mix(c,vInk,max(e.x,e.y)),1);
}`, QUAD = `#version 300 es
out vec2 uv; void main(){ uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(uv*2.-1.,0,1); }`, POST = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D a,b; uniform vec2 px; uniform int mode; out vec4 o;
vec3 A(vec2 d){return texture(a,uv+d).rgb;}
void main(){ vec3 c=vec3(0);
  if(mode==0){ c=A(vec2(0)); float th=.3425,k=th*.5,m=max(c.r,max(c.g,c.b)),s=clamp(m-th+k,0.,2.*k); s=s*s/(4.*k+1e-4); c*=max(m-th,s)/max(m,1e-4); }
  else if(mode==1){ float w[5]=float[5](.22702703,.19459459,.12162162,.05405405,.01621622); c=A(vec2(0))*w[0]; for(int i=1;i<5;i++){vec2 d=vec2(px.x*2.*float(i),0);c+=(A(d)+A(-d))*w[i];} }
  else if(mode==2){ vec2 d=vec2(0,px.y); c=A(vec2(0))*.22702703+(A(d*1.38461538)+A(-d*1.38461538))*.31621622+(A(d*3.23076923)+A(-d*3.23076923))*.07027027; }
  else if(mode==3) c=mix(A(vec2(0)),texture(b,uv).rgb,.842);
  else { c=A(vec2(0)); if(mode==5) c+=texture(b,uv).rgb*.64; c=clamp(c,0.,1.); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
  o=vec4(c,1);
}`;
  function Stage(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('This browser has no WebGL 2, which the burst needs.');
    const float = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    const fmt = float ? gl.RGBA16F : gl.RGBA8;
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
    const main = program(VERT, FRAG), post = program(QUAD, POST);
    const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(), none = gl.createVertexArray();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    [[3, 0], [3, 3], [4, 6], [4, 10], [4, 14], [2, 18]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 80, o * 4); });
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
    return {
      load({ v, tris }) {
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tris, gl.DYNAMIC_DRAW);
        count = tris.length;
      },
      /// view: {yaw, pitch, far}; at: {pop, pose, seed}; day: 0 dark, 1 the game's white maps (grey, only red stays), 2 white with every colour
      draw(set, view, at, ground, day, only) {
        fit();
        const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
        // Left-handed as in Unity: x right, y up, z away from the eye.
        const z = [sy * cp, -sp, cy * cp], x = [cy, 0, -sy], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], eye = z.map(v => -v * view.far);
        const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], f = 1 / Math.tan(41 * Math.PI / 360) * Math.min(1, W / H), n = .05, r = 80, q = r / (r - n), aspect = W / H;
        const tx = -dot(x, eye), ty = -dot(y, eye), tz = -dot(z, eye), A = 2 * q - 1, B = -2 * q * n;
        const vp = []; for (let c = 0; c < 3; c++) vp.push(x[c] * f / aspect, y[c] * f, z[c] * A, z[c]); vp.push(tx * f / aspect, ty * f, tz * A + B, tz);
        gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f); gl.viewport(0, 0, W, H);
        gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.frontFace(gl.CW);
        gl.clearColor(...ground, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if (at.pop >= 0) {
          const u = main.u, w = (set.hole + set.flash) / 24, rgb = c => [c.r, c.g, c.b], all = k => Burst.PARTS.flatMap(p => rgb(set[p][k])), lean = (at.seed * 2 - 1) * set.lean * Math.PI / 180;
          gl.useProgram(main.p); gl.bindVertexArray(vao);
          gl.uniformMatrix4fv(u('vp'), false, vp); gl.uniform3fv(u('eye'), eye); gl.uniform3f(u('entry'), 0, 0, -.2);
          gl.uniform3f(u('fall'), -Math.sin(lean), -Math.cos(lean), 0);
          gl.uniform3fv(u('tint'), rgb(set.white)); gl.uniform4f(u('whenAt'), set.hole / 24, w, set.shrink, set.line); gl.uniform4f(u('flight'), Math.max(set.drag, .01), set.fall, set.scatter, set.spin);
          gl.uniform3fv(u('lits'), all('lit')); gl.uniform3fv(u('mids'), all('mid')); gl.uniform3fv(u('inks'), all('ink'));
          gl.uniform1f(u('pop'), at.pop); gl.uniform1f(u('pose'), at.pose); gl.uniform1f(u('seed'), at.seed); gl.uniform1f(u('scale'), set.size); gl.uniform1f(u('lean'), lean); gl.uniform1f(u('line'), set.line);
          gl.uniform1i(u('day'), day); gl.uniform1i(u('only'), only);
          gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
        }
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.f);
        gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(post.p); gl.bindVertexArray(none);
        gl.uniform1i(post.u('a'), 0); gl.uniform1i(post.u('b'), 1);
        if (day || !float) return pass(4, null, scene);
        pass(0, chain[0].a, scene);
        for (let i = 1; i < chain.length; i++) { pass(1, chain[i].b, chain[i - 1].a); pass(2, chain[i].a, chain[i].b); }
        for (let i = chain.length - 2; i >= 0; i--) pass(3, chain[i].b, chain[i].a, i === chain.length - 2 ? chain[i + 1].a : chain[i + 1].b);
        pass(5, null, scene, chain.length > 1 ? chain[0].b : chain[0].a);
      }
    };
  }
  root.Stage = Stage;
})(globalThis);
