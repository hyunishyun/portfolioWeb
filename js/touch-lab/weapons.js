// The studies of the touch lab as things to hold: a trigger lets them out, and they go where the hand points.
// Each keeps the look of its study (its shaders and bodies) and gets a motion of its own.
(function (root) {
  const { HEAD, NOISE, LIGHT, V, CUBE } = TouchGL, { dice, whirl } = TouchSim, { Field, Cloth, Beads, Fur, Spikes, SPINE, side, settle, step01, POINTS, NODES, STRIPS, BEADS } = TouchParts, { sin, cos, PI, min, max, exp, floor, sqrt, hypot } = Math;

  /// What every one of them has: up to two barrels that follow the hands, and a trigger that is never quite even.
  class Grip {
    constructor(st, tint) {
      this.tint = tint; this.rnd = dice(77);
      this.look = st.program(HEAD + 'layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec4 own; layout(location=3) in vec4 a; layout(location=4) in vec4 b; uniform mat4 vp; out vec3 ws,nn; out float hot; void main(){ vec3 A=a.xyz,B=b.xyz,D=cross(A,B); ws=own.xyz+(A*pos.x+B*pos.y+D*pos.z)*own.w; nn=A*nor.x+B*nor.y+D*nor.z; hot=a.w; gl_Position=vp*vec4(ws,1); }',
        HEAD + LIGHT + 'in vec3 ws,nn; in float hot; out vec4 o; uniform vec3 tint; void main(){ vec3 n=normalize(nn),V=normalize(eye-ws); float f=pow(1.-max(dot(n,V),0.),4.); o=vec4(film(vec3(.035,.037,.041)*(.5+.5*n.y+max(dot(n,sun),0.))+vec3(.10)*f+tint*hot),1); }');
      this.mesh = st.many(st.mesh(CUBE.pos, CUBE.nor, CUBE.idx), 3, 32); this.reset();
    }
    reset() { this.t = 0; this.jets = [0, 1].map(() => ({ on: false, hit: false, seen: false, e: 0, due: 0, from: [0, 1, 1], dir: [0, 0, -1], heat: 0, gout: null })); this.mesh.count = 0; }
    /// 'fire' and 'rest' are how long it shoots and waits when nobody holds it.
    step(st, dt, hands, auto, fire = 3.4, rest = 1.7, swing = .26) {
      const r = this.rnd; this.t += dt; let n = 0;
      hands.slice(0, 2).forEach((h, i) => {
        const j = this.jets[i], own = auto && !i && !h.real, was = j.on; j.seen = !!h.from && (h.on || (!i && !h.real)); if (!j.seen) { j.on = j.hit = false; return; }
        j.from = h.from; const a = this.t, d = own ? V.unit(V.add(h.home, [swing * sin(a * .9), swing * .4 * sin(a * 1.37 + 1), swing * cos(a * .8)])) : h.dir, k = settle(own ? 6 : 24, dt);
        j.dir = V.unit(j.dir.map((x, c) => x + (d[c] - x) * k)); j.on = h.down || (own && a % (fire + rest) < fire); j.hit = j.on && !was; j.e += ((j.on ? 1 : 0) - j.e) * settle(j.on ? 14 : 9, dt); j.heat += ((j.on ? 1 : 0) - j.heat) * settle(j.on ? 12 : 1.6, dt);
        if (!j.on) j.due = 0; else if (!j.gout || (j.gout.left -= dt) <= 0) { const weak = r() < .25; j.gout = { left: weak ? .03 + .04 * r() : .05 + .13 * r(), v: weak ? .75 + .1 * r() : .9 + .28 * r(), rate: weak ? .4 : .8 + .6 * r(), lean: [r() - .5, r() - .5], turn: r() * 6.283 }; }
        const [A, B] = side(j.dir); for (let q = 0; q < 8; q++) { const s = q < 5 ? .0095 : .0135 + (q - 5) * .003, o = q < 5 ? .004 + q * .017 : .092 + (q - 5) * .028; this.mesh.data.set([...V.add(j.from, j.dir, -o), s, ...A, max(0, j.heat * (1 - q * .24)), ...B, 0], n++ * 12); }
      });
      st.send(this.mesh, n); return this.jets;
    }
    draw(st, v) { if (v.shadow) return; st.use(this.look, v, { tint: this.tint }); st.draw(this.mesh, this.mesh.count); }
  }
  /// Turns a study into something held: the same place for all of them, seen a little from the side.
  const held = (s, tint) => { s.nozzle = true; s.view = [.5, .1]; s.focus = [0, .95, -.2]; s.away = 2.75; s.ball = 0; s.mid = null; s.grip = new Grip(s.stage, tint); };
  /// Changes a part of a study's shader, and says so loudly if that part is not there any more.
  const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('not in the shader: ' + a); return s.replaceAll(a, b); };
  /// A direction near d, off by up to 'w' to the side.
  const near = (d, a, b, x, y) => V.unit([d[0] + a[0] * x + b[0] * y, d[1] + a[1] * x + b[1] * y, d[2] + a[2] * x + b[2] * y]);

  // ---------- Beads: they pour, bounce and lie ----------
  class BeadGun extends Beads {
    constructor(st) {
      super(st, [['power', 'Pressure', 'How fast they leave', .3, 2, .05, 1], ['amount', 'Beads', 'In a second', 100, 2000, 50, 1100], ['spread', 'Spread', 'Low: a thin jet', 0, 3, .05, 1], ['size', 'Bead size', '', .5, 1.6, .05, 1], ['fall', 'Gravity', '', 0, 15, .1, 7], ['bounce', 'Bounce', 'From floor and walls', 0, .95, .01, .58], ['run', 'How far the blue runs', 'From bead to bead', 0, 1, .01, .22], ['fade', 'Blue lasts', 'Seconds', .2, 6, .1, .8]]);
      held(this, [.08, .2, 2.2]); this.room = { kind: 1, half: [3.2, 1.5, 3.2], tone: 1, cell: .9 }; this.sun = { dir: [.2, 1, .25], at: [0, .9, -.3], r: 2.6 }; this.reset();
    }
    reset() { this.t = 0; this.next = 0; this.rnd = dice(4); this.age ||= new Float32Array(BEADS); this.age.fill(-1); this.vel.fill(0); this.glow.fill(0); this.rad.fill(0); this.grip?.reset(); for (const m of this.fine) m.count = 0; }
    step(dt, hands, auto) {
      const { set: S, pos, vel, base, rad, glow, near: met, age, rnd: r } = this, N = floor(BEADS * this.ease), o = [0, 0, 0], v0 = 7.4 * sqrt(S.power), [W, H, D] = this.room.half; this.t += dt;
      for (const j of this.grip.step(this.stage, dt, hands, auto)) {
        if (!j.on) continue; const [a, b] = side(j.dir), g = j.gout; j.due += S.amount * this.ease * g.rate * dt;
        while (j.due > 1) { j.due--; const i = this.next = (this.next + 1) % N, q = r() * 6.283, w = S.spread * (.012 + .10 * r() ** 2), d = near(j.dir, a, b, cos(q) * w + g.lean[0] * .07 * S.spread, sin(q) * w + g.lean[1] * .07 * S.spread), v = v0 * g.v * (.86 + .28 * r()), late = r() * dt; pos.set(V.add(V.add(j.from, a, cos(q) * .012), d, v * late), i * 3); vel.set(d.map(x => x * v), i * 3); age[i] = 0; glow[i] = sin(this.t * 9 + r() * 1.6) > -.1 ? .25 + .95 * r() : 0; } // black and blue leave in turns
      }
      const hs = hands.filter(h => h.on && h.real && !h.down), fade = exp(-dt / S.fade * 1.6), drag = exp(-.25 * dt), B = S.bounce;
      for (let i = 0; i < N; i++) {
        if (age[i] < 0) { rad[i] = 0; continue; } const I = i * 3, left = (i - this.next + N) % N; age[i] += dt; const R = rad[i] = base[i] * S.size * min(1, .4 + age[i] * 12) * min(1, left / 260); // the oldest shrink away before they are used again
        let vx = vel[I] * drag, vy = vel[I + 1] * drag - S.fall * dt, vz = vel[I + 2] * drag; if (age[i] < .8) { whirl(pos[I], pos[I + 1], pos[I + 2], this.t * 2, 4.5, o); const k = 5 * dt * min(1, age[i] * 4); vx += o[0] * k; vy += o[1] * k; vz += o[2] * k; }
        for (const h of hs) { const dx = pos[I] - h.p[0], dy = pos[I + 1] - h.p[1], dz = pos[I + 2] - h.p[2], d = hypot(dx, dy, dz) + 1e-4; if (d < .17) { const k = (.17 - d) * 260 * dt / d; vx += dx * k + h.v[0] * dt * 9; vy += dy * k + h.v[1] * dt * 9; vz += dz * k + h.v[2] * dt * 9; glow[i] = max(glow[i], .8); } }
        let x = pos[I] + vx * dt, y = pos[I + 1] + vy * dt, z = pos[I + 2] + vz * dt, hit = 0;
        if (y < R) { y = R; hit = -vy; vy = hit > .35 ? hit * B * (.8 + .4 * base[i] * 25 % .4) : 0; const f = hit > .35 ? .86 : exp(-3.2 * dt); vx *= f; vz *= f; }
        if (Math.abs(x) > W - R) { x = Math.sign(x) * (W - R); hit = max(hit, Math.abs(vx)); vx *= -B; } if (Math.abs(z) > D - R) { z = Math.sign(z) * (D - R); hit = max(hit, Math.abs(vz)); vz *= -B; } if (y > H * 2 - R) { y = H * 2 - R; vy *= -B; }
        if (hit > 1) glow[i] = max(glow[i], min(1.1, hit * .17 * (base[i] * 977 % 1))); // a hard knock lights it again
        vel[I] = vx; vel[I + 1] = vy; vel[I + 2] = vz; pos[I] = x; pos[I + 1] = y; pos[I + 2] = z; glow[i] *= fade; met[i] = 0;
      }
      const was = this.was ||= new Float32Array(BEADS * 3); was.set(pos); this.hash.fill(pos, N, rad); const go = S.run * min(1, dt * 60) * .5;
      this.hash.part(pos, rad, N, .5, (i, j) => { const run = go / (1 + met[i] + met[j]); met[i]++; met[j]++; const a = glow[i], b = glow[j]; if (a > b) glow[j] = b + (a * .72 - b) * run * (a * .72 > b); else glow[i] = a + (b * .72 - a) * run * (b * .72 > a); });
      const n = [0, 0], back = .3 / max(dt, .004);
      for (let i = 0; i < N; i++) { const R = rad[i]; if (R < .001) continue; const I = i * 3; for (let c = 0; c < 3; c++) vel[I + c] += max(-1.2, min(1.2, (pos[I + c] - was[I + c]) * back)); if (pos[I + 1] < R) pos[I + 1] = R; const f = R > .030 ? 1 : 0, m = this.fine[f], k = n[f]++ * 8; m.data.set([pos[I], pos[I + 1], pos[I + 2], R, glow[i], 1 / (1 + met[i] * .22)], k); }
      this.fine.forEach((m, i) => this.stage.send(m, n[i]));
    }
    draw(st, v) { super.draw(st, v); this.grip.draw(st, v); }
  }

  // ---------- Field: strands of light that twist round each other and come apart ----------
  class Beam extends Field {
    constructor(st) {
      super(st, [['power', 'Pressure', 'How far it reaches', .3, 2, .05, 1], ['strands', 'Strands', '', 1, 9, 1, 4], ['twist', 'Twist', 'Turns in a second', -4, 4, .1, 1.6], ['spread', 'Spread', '', 0, 3, .05, 1], ['flow', 'Rough air', 'How hard the air tears it', 0, 4, .05, 1.5], ['fine', 'Whirl size', 'High: many small folds', .4, 3, .05, 1.1], ['life', 'How long they live', 'Seconds', 1, 8, .1, 3.2], ['light', 'Brightness', '', .1, 4, .05, 1.8], ['size', 'Point size', '', .4, 3, .05, 1]]);
      held(this, [1.1, 1.15, 1.25]);
      this.move = st.program(this.moveVS.slice(0, this.moveVS.indexOf('uniform float dt')) + `uniform float dt,time,flow,fine,life,speed,spread,strands,twist; uniform vec4 hand[2],from[2]; uniform vec3 way[2],dir[2],was[2],from0[2],lean[2]; uniform vec2 born[2];
` + this.moveVS.slice(this.moveVS.indexOf('uint mixer'), this.moveVS.indexOf('void main')) + `void main(){
  vec3 p=a.xyz,v=b.xyz; float age=a.w+dt,full=b.w,id=float(gl_VertexID);
  for(int i=0;i<2;i++) if(id>=born[i].x&&id<born[i].x+born[i].y){
    vec3 r=dice(uint(gl_VertexID)*7919U+floatBitsToUint(time)),u=dice(uint(gl_VertexID)*31U+floatBitsToUint(time*1.7)); float late=r.y*dt,when=time-late;
    vec3 D=normalize(mix(dir[i],was[i],r.y)),A=normalize(cross(abs(D.y)>.95?vec3(0,0,1):vec3(0,1,0),D)),B=cross(D,A);
    // Most points keep to a strand, which is a thin ribbon; the rest are a mist round them.
    bool mist=u.x<.16; float k=floor(r.x*strands),w=(.035+.05*fract(k*.618+.2))*spread,q=k/strands*6.2832+when*twist*6.2832+(u.y-.5)*.55; if(mist){ q=u.y*6.2832; w=.13*sqrt(u.z)*spread; }
    vec3 s=A*cos(q)+B*sin(q); float f=speed*lean[i].z*(mist?.7+.5*r.z:.94+.10*r.z+.10*fract(k*.37));
    v=normalize(D+s*w+(A*lean[i].x+B*lean[i].y)*.05*spread)*f; p=mix(from[i].xyz,from0[i],r.y)+s*.008+v*late; age=late+.045; full=life*(.35+.9*u.z*u.z); }
  if(age>full){ A=vec4(0,-50,0,1e6); B=vec4(0,0,0,1); gl_Position=vec4(0); return; }
  float loose=smoothstep(.10,1.1,age); vec3 w=curl(p*fine*1.7+vec3(0,-time*.35,time*.2))*.75+curl(p*fine*4.3+vec3(time*.3,-time*.6,4.))*.55+curl(p*fine*9.+vec3(-time*.5,2.,time))*.2; w*=flow; w.y+=.28;
  v+=(w-v)*(1.-exp(-dt*(.35+3.4*loose))); v+=w*dt*3.*smoothstep(0.,.3,age);
  for(int i=0;i<2;i++) if(hand[i].w>0.){ vec3 h=hand[i].xyz-p; float d=length(h); v+=(way[i]-v)*exp(-d*d*14.)*(1.-exp(-dt*9.)); v-=h/(d+.02)*dt*3.*exp(-d*d*60.); }
  p+=v*dt; if(p.y<.015){ p.y=.015; float hit=max(0.,-v.y); vec3 r=dice(uint(gl_VertexID)+floatBitsToUint(time)); v.y=hit*.10*r.x; v.xz+=(r.yz-.5)*hit*.9; }
  A=vec4(p,age); B=vec4(v,full); gl_Position=vec4(0);
}`, this.none, ['A', 'B']); this.reset();
    }
    reset() { super.reset(); this.grip?.reset(); }
    step(dt, hands, auto) {
      const S = this.set, st = this.stage, gl = this.gl; this.t += dt; const born = new Float32Array(4), from = new Float32Array(8), dir = new Float32Array(6), lean = new Float32Array(6), hd = new Float32Array(8), way = new Float32Array(6), was = this.was2 || {}, js = this.grip.step(st, dt, hands, auto), many = js.filter(j => j.on).length;
      const d0 = new Float32Array(6), f0 = new Float32Array(6); js.forEach((j, i) => { dir.set(j.dir, i * 3); from.set(j.from, i * 4); const w = !j.hit && was[i] || j; d0.set(w.dir, i * 3); f0.set(w.from, i * 3); if (!j.on) return; const n = min(POINTS / 8, floor(POINTS / S.life * dt * 1.05 * j.gout.rate / many)); if (this.next + n > POINTS) this.next = 0; born[i * 2] = this.next; born[i * 2 + 1] = n; this.next += n; lean.set([...j.gout.lean, j.gout.v * .5 + .5], i * 3); });
      this.was2 = js.map(j => ({ dir: [...j.dir], from: [...j.from] })); // a swing is filled in between two pictures
      hands.slice(0, 2).forEach((h, i) => { hd.set([...h.p, h.on && h.real && !h.down ? 1 : 0], i * 4); way.set(h.v.map(v => max(-4, min(4, v))), i * 3); });
      gl.useProgram(this.move); st.set(this.move, { dt, time: this.t, flow: S.flow, fine: S.fine, life: S.life, speed: 6.2 * sqrt(S.power), spread: S.spread, strands: S.strands, twist: S.twist, hand: { v4: hd }, way: { v3: way }, from: { v4: from }, dir: { v3: dir }, was: { v3: d0 }, from0: { v3: f0 }, lean: { v3: lean } }); if (this.move.at.born) gl.uniform2fv(this.move.at.born, born); this.fly();
    }
    /// The points are as many on a small screen as on a big one, so there each must be dimmer.
    draw(st, v) { this.grip.draw(st, v); const S = this.set, was = S.light; S.light = was * max(.12, min(1.6, (v.h / 560) ** 1.5)); super.draw(st, v); S.light = was; }
  }

  // ---------- Cloth: strips that are pulled out of the barrel, flutter and come down ----------
  class Ribbons extends Cloth {
    constructor(st) {
      super(st, [['power', 'Pressure', 'How far they fly', .3, 2, .05, 1], ['amount', 'Strips', 'In a second', 20, 700, 10, 320], ['spread', 'Spread', '', 0, 3, .05, 1], ['len', 'Length', 'Of a strip, in metres', .15, 1.2, .01, .55], ['wide', 'Width', 'In millimetres', 3, 40, 1, 14], ['drag', 'Air drag', 'How soon the air stops them', .2, 6, .1, 1.7], ['flutter', 'Flutter', '', 0, 3, .05, 1], ['fall', 'Gravity', '', 0, 8, .1, 2.2], ['shine', 'Shine', '', 0, 3, .05, 1.2]]);
      held(this, [.5, .7, .75]); this.room = { kind: 1, half: [3.2, 1.5, 3.2], tone: 1, cell: .62 }; this.sun = { dir: [.12, 1, .18], at: [0, .9, -.3], r: 2.6 }; this.blot = null; this.reset();
    }
    reset() { if (!this.grip) return super.reset(); this.t = 0; this.next = 0; this.rnd = dice(6); this.age ||= new Float32Array(STRIPS); this.out ||= new Uint8Array(STRIPS); this.still ||= new Float32Array(STRIPS); this.age.fill(-1); this.old.fill(0); for (let i = 0; i < NODES * STRIPS; i++) this.pos.set([0, -20, 0, 0], i * 4); this.grip.reset(); this.upload(); }
    step(dt, hands, auto) {
      const { set: S, pos, old: vel, age, out, still, rnd: r } = this, v0 = 9.5 * sqrt(S.power), o = [0, 0, 0], [W, , D] = this.room.half, t = this.t += dt;
      for (const j of this.grip.step(this.stage, dt, hands, auto)) {
        if (!j.on) continue; const [a, b] = side(j.dir), g = j.gout; j.due += S.amount * g.rate * dt;
        while (j.due > 1) { j.due--; const i = this.next = (this.next + 1) % STRIPS, q = r() * 6.283, w = S.spread * (.01 + .15 * r()), d = near(j.dir, a, b, cos(q) * w + g.lean[0] * .10 * S.spread, sin(q) * w + g.lean[1] * .10 * S.spread), v = v0 * g.v * (.75 + .4 * r()), n = i * NODES; for (let k = 0; k < NODES; k++) { pos.set(V.add(j.from, a, cos(q) * .01), (n + k) * 4); vel.set([0, 0, 0], (n + k) * 3); } vel.set(d.map(x => x * v), n * 3); age[i] = 0; out[i] = 1; still[i] = 0; }
      }
      const hs = hands.filter(h => h.on && h.real && !h.down), inv = 1 / max(dt, .001);
      for (let i = 0; i < STRIPS; i++) {
        if (age[i] < 0) continue; age[i] += dt; const n = i * NODES, left = (i - this.next + STRIPS) % STRIPS, L = S.len / (NODES - 1) * this.long(i); if (left < 60) { for (let k = 0; k < NODES; k++) pos[(n + k) * 4 + 1] -= dt * .25; if (left < 2) { age[i] = -1; for (let k = 0; k < NODES; k++) pos[(n + k) * 4 + 1] = -20; } continue; } // the oldest sink into the floor
        if (still[i] > .7 && !hs.length) continue; let quick = 0, px = 0, py = 0, pz = 0, dx = 0, dy = 0, dz = 0; const loose = min(1, age[i] * 2.2), keep = exp(-S.drag * (.35 + loose) * dt), f = S.flutter * loose * 9 * dt, g = S.fall * loose * dt;
        for (let k = 0; k < NODES; k++) {
          const a = (n + k) * 4, c = (n + k) * 3; let x = pos[a], y = pos[a + 1], z = pos[a + 2];
          if (k >= out[i]) { const far = hypot(x - px, y - py, z - pz); if (far < L) break; out[i] = k + 1; } // still in the barrel until the piece before it pulls
          const ox = x, oy = y, oz = z; let vx = vel[c] * keep, vy = vel[c + 1] * keep - g, vz = vel[c + 2] * keep; if (f) { whirl(x + i * .013, y, z, t * 1.3, 3.4 + k * .25, o); vx += o[0] * f; vy += o[1] * f * .8; vz += o[2] * f; }
          for (const h of hs) { const hx = x - h.p[0], hy = y - h.p[1], hz = z - h.p[2], q = hypot(hx, hy, hz) + 1e-4; if (q < .2) { const m = (1 - q / .2) * settle(20, dt); vx += (h.v[0] - vx) * m; vy += (h.v[1] - vy) * m; vz += (h.v[2] - vz) * m; still[i] = 0; } }
          x += vx * dt; y += vy * dt; z += vz * dt;
          if (k) { if (k > 1) { const s = .10 * min(1, dt * 60); x += (px + dx * L - x) * s; y += (py + dy * L - y) * s; z += (pz + dz * L - z) * s; } let ex = x - px, ey = y - py, ez = z - pz; const l = hypot(ex, ey, ez) + 1e-6, m = l > L || k < out[i] - 1 ? L / l : 1; ex *= m; ey *= m; ez *= m; x = px + ex; y = py + ey; z = pz + ez; dx = ex / L; dy = ey / L; dz = ez / L; }
          const low = .004 + (i % 16) * .0012; let rub = 1; if (y < low) { y = low; rub = exp(-9 * dt); } if (Math.abs(x) > W - .02) { x = Math.sign(x) * (W - .02); rub = .8; } if (Math.abs(z) > D - .02) { z = Math.sign(z) * (D - .02); rub = .8; }
          vel[c] = max(-14, min(14, (x - ox) * inv)) * rub; vel[c + 1] = max(-14, min(14, (y - oy) * inv)); vel[c + 2] = max(-14, min(14, (z - oz) * inv)) * rub; quick = max(quick, y > .06 ? 1 : hypot(vel[c], vel[c + 2])); pos[a] = x; pos[a + 1] = y; pos[a + 2] = z; px = x; py = y; pz = z;
        }
        still[i] = quick < .12 ? still[i] + dt : 0;
      }
      this.upload();
    }
    draw(st, v) { const was = this.mid; this.mid = [0, -30, 0]; super.draw(st, v); this.mid = was; this.grip.draw(st, v); }
  }

  // ---------- Fur: a tail that shoots out of the hand, with a light that runs along it ----------
  const LINKS = 17;
  class Whip extends Fur {
    constructor(st) {
      super(st, [['reach', 'Reach', 'In metres', .8, 3.5, .05, 2.8], ['thick', 'Thickness', 'In centimetres', 2, 14, .5, 4], ['len', 'Hair length', 'In centimetres', 1, 16, .5, 6.5], ['lie', 'Lying back', 'How flat the fur lies', 0, 2, .05, .8], ['stiff', 'Stiffness', 'Low: a rope. High: a rod', 0, 1, .01, .4], ['wave', 'Restless', 'How much it winds by itself', 0, 3, .05, 1], ['beat', 'Light runs', 'Times in a second', .2, 4, .1, 1.5], ['glow', 'Warm light', '', 0, 3, .05, 1.6], ['wind', 'Breeze', '', 0, 3, .05, .9]]);
      held(this, [1.6, .42, .04]); this.room = { kind: 3, half: [3.4, 1.6, 3.4] }; this.sun = { dir: [.62, .80, .22], at: [0, .9, -.3], r: 2.4 };
      const spine = `uniform vec3 node[${LINKS}]; uniform float thick,run,bulge; vec3 spine(float s,float t){ float x=clamp(s,0.,1.)*${LINKS - 1}.; int i=int(min(x,${LINKS - 2}.)); float f=x-float(i); vec3 a=node[max(i-1,0)],b=node[i],c=node[i+1],d=node[min(i+2,${LINKS - 1})]; return .5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-d)*f*f+(3.*b-a-3.*c+d)*f*f*f); }
float rad(float s){ return thick*(.22+.95*smoothstep(0.,.30,s)-.72*smoothstep(.35,1.,s))+bulge*exp(-(s-run)*(s-run)*110.); }\n`;
      let vs = swap(this.vs, SPINE, spine); vs = swap(vs, 'n*' + this.R, 'n*rad(s)'); vs = swap(vs, 'n*' + this.R * .985, 'n*rad(s)*.97'); vs = swap(vs, 'vec3(.2,.1,1)', 'vec3(.13,1,.07)'); vs = swap(vs, 'l=len*(.65+.7*own.z)', 'l=len*(.65+.7*own.z)*(.35+.65*smoothstep(0.,.22,s))'); this.pair(vs, this.fs); st.send(this.mesh, this.mesh.data.length / 8); this.reset();
    }
    reset() { super.reset(); this.mid = null; if (!this.grip) return; this.grip.reset(); this.tails = [0, 1].map(() => ({ L: .12, at: Array.from({ length: LINKS }, (_, k) => [0, 1, 1 - k * .01]), v: Array.from({ length: LINKS }, () => [0, 0, 0]), run: 0, fire: 0, seen: false })); }
    step(dt, hands, auto) {
      const S = this.set, t = this.t += dt, [W, H, D] = this.room.half, o = [0, 0, 0], inv = 1 / max(dt, .001);
      this.grip.step(this.stage, dt, hands, auto, 4.2, 1.1, .3).forEach((j, i) => {
        const T = this.tails[i]; if (!j.seen) { T.seen = false; return; } if (!T.seen) { T.seen = true; T.at.forEach((p, k) => { for (let c = 0; c < 3; c++) { p[c] = j.from[c] + j.dir[c] * k * .008; T.v[k][c] = 0; } }); }
        const want = j.on ? S.reach : .12, was = T.L; T.L += (want - T.L) * settle(j.on ? 8 : 6, dt); const seg = T.L / (LINKS - 1), shoot = max(0, (T.L - was) * inv) / S.reach, [a, b] = side(j.dir); let d = j.dir; const keep = exp(-1.6 * dt);
        T.at[0] = [...j.from]; for (let k = 1; k < LINKS; k++) {
          const p = T.at[k], v = T.v[k], q = T.at[k - 1], f = k / LINKS, was = [...p]; whirl(p[0], p[1], p[2], t * .9, 1.7, o); const s = min(1, (S.stiff * (1.1 - f) + min(.7, shoot * .35) + (k < 3 ? .6 : 0) + (j.on ? .02 : .4)) * min(1, dt * 60)), wind = S.wave * f * dt, n = sin(t * 7 - k * .75) * 7 * wind, m = cos(t * 5.3 - k * .6) * 5 * wind;
          for (let c = 0; c < 3; c++) { v[c] = v[c] * keep + o[c] * 2.4 * wind + a[c] * n + b[c] * m; p[c] += v[c] * dt; } p[1] -= 2.2 * f * dt * dt * 9;
          for (let c = 0; c < 3; c++) p[c] += (q[c] + d[c] * seg - p[c]) * s + (j.on ? (j.from[c] + j.dir[c] * seg * k - p[c]) * settle(2.2 * (1 - f * .6), dt) : 0); const e = V.unit(V.sub(p, q)); for (let c = 0; c < 3; c++) p[c] = q[c] + e[c] * seg; const low = S.thick / 100 * 1.2; p[1] = max(low, min(H * 2 - low, p[1])); p[0] = max(-W + low, min(W - low, p[0])); p[2] = max(-D + low, min(D - low, p[2]));
          for (let c = 0; c < 3; c++) v[c] = max(-16, min(16, (p[c] - was[c]) * inv)); d = e;
        }
        // A light runs from the hand to the tip, and the tail swells where it passes.
        if (j.hit) T.run = -.1; T.run += dt * S.beat * 1.3; if (T.run > 1.3) T.run = j.on ? -.15 : 1.3; T.fire += ((j.on ? 1 : 0) - T.fire) * settle(j.on ? 14 : 5, dt); const x = max(0, min(1, T.run)) * (LINKS - 1), k = min(LINKS - 2, floor(x)); T.lamp = V.add(T.at[k], V.sub(T.at[k + 1], T.at[k]), x - k);
      });
    }
    draw(st, v) {
      const S = this.set, p = v.shadow ? this.dark : this.look; for (const T of this.tails) { if (!T.seen || !T.lamp) continue; const size = min(1, T.L / .9), edge = T.run < 0 ? 1 + T.run * 8 : T.run > 1 ? 1 - (T.run - 1) * 3.3 : 1;
        st.use(p, v, { t: this.t, node: { v3: new Float32Array(T.at.flat()) }, thick: S.thick / 100 * (.35 + .65 * size), run: T.run, bulge: S.thick / 100 * .55 * T.fire, len: S.len / 100 * (.3 + .7 * size), lie: S.lie, wind: S.wind, glow: S.glow * T.fire * max(0, edge), lamp: [...T.lamp, .2], core: 1 }); st.draw(this.core); st.set(p, { core: 0 }); st.draw(this.mesh, this.mesh.count); }
      this.grip.draw(st, v);
    }
  }

  // ---------- Spikes: they break out of the air along the line, and run on along the floor ----------
  const THORNS = 4200;
  class Lance extends Spikes {
    constructor(st) {
      super(st, [['power', 'Speed', 'How fast the line grows', .3, 2, .05, 1], ['spike', 'Spike length', '', .2, 2.5, .05, 1], ['count', 'How many', '', .2, 2, .05, 1], ['thin', 'Thickness', '', .3, 2.5, .05, 1], ['stay', 'They stay', 'Seconds', .2, 3, .05, .75], ['wild', 'Wildness', '0: all lean ahead. 1: every way', 0, 1, .05, .5], ['shine', 'Shine', '', 0, 3, .05, 1]]);
      held(this, [.5, .5, .55]); this.room = { kind: 4, half: [3, 1.5, 3] }; this.sun = { dir: [.35, .9, .5], at: [0, .8, -.4], r: 2.5 };
      const pos = [], idx = [], N = 5, rings = [[0, .72], [.16, 1], [.5, .55]]; rings.forEach(([y, r], q) => { for (let i = 0; i < N; i++) { const a = (i + q * .5) / N * 6.283; pos.push(cos(a) * r, y, sin(a) * r); if (q < 2) { const A = q * N + i, B = q * N + (i + 1) % N; idx.push(A, B, A + N, B, B + N, A + N); } else idx.push(q * N + i, q * N + (i + 1) % N, 3 * N); } }); pos.push(0, 1, 0);
      this.pair(HEAD + 'layout(location=0) in vec3 pos; layout(location=2) in vec4 own; layout(location=3) in vec4 way; uniform mat4 vp; out vec3 ws; out float high; void main(){ vec3 D=way.xyz,A=normalize(cross(D,abs(D.y)>.9?vec3(1,0,0):vec3(0,1,0))),B=cross(A,D); ws=own.xyz+(A*pos.x+B*pos.z)*way.w+D*pos.y*own.w; high=pos.y; gl_Position=vp*vec4(ws,1); }', swap(swap(swap(this.fs, 'smoothstep(.2,.42,length(ws-mid))', '(.12+.88*high)'), 'vec3(.075)', 'vec3(.038)'), 'smoothstep(.12,-.22,ws.y-mid.y)*smoothstep(-.25,.2,ws.z-mid.z)', '.55'));
      this.thorn = st.many(st.mesh(pos, null, idx), 2, THORNS); this.reset();
    }
    reset() { if (!this.grip) return super.reset(); this.t = 0; this.rnd = dice(9); this.next = 0; this.seeds = []; this.th = new Float32Array(THORNS * 11); this.grip.reset(); this.thorn.count = 0; }
    grow(p, d, len, wid, late = 0) { const r = this.rnd, i = this.next * 11; this.next = (this.next + 1) % THORNS; this.th.set([...p, ...d, len * this.set.spike, wid * this.set.thin, -late, this.set.stay * (.55 + .8 * r()), r()], i); }
    step(dt, hands, auto) {
      const { set: S, th, rnd: r } = this, [W, H, D] = this.room.half, v = 8.5 * S.power; this.t += dt;
      for (const j of this.grip.step(this.stage, dt, hands, auto, 2.6, 1.6, .4)) { if (!j.on) continue; j.due += dt * 13 * j.gout.rate; if (j.hit) j.due = 1; while (j.due >= 1) { j.due--; const [a, b] = side(j.dir), g = j.gout; this.seeds.push({ p: [...j.from], d: near(j.dir, a, b, (g.lean[0] + r() - .5) * .10 * S.wild, (g.lean[1] + r() - .5) * .10 * S.wild), gone: 0, end: 3.4 + r(), due: 0, big: .6 + .7 * r(), run: false }); } }
      const gap = .055 / S.count;
      for (const s of this.seeds) {
        s.due += v * dt; while (s.due > gap && s.gone < s.end) {
          s.due -= gap; s.gone += gap; for (let c = 0; c < 3; c++) s.p[c] += s.d[c] * gap; const [a, b] = side(s.d), swell = (.45 + .75 * sin(s.gone * 5.1 + s.big * 9) ** 2) * min(1, .25 + s.gone * 1.4) * s.big;
          if (s.run) { const far = 1 - s.gone / s.end; if (far <= 0) break; for (let q = 0; q < 2; q++) { const x = (r() - .5) * .22, h = (.12 + .34 * r() * r()) * (.4 + far) * s.big * 1.5; this.grow([s.p[0] + a[0] * x, 0, s.p[2] + a[2] * x], V.unit([s.d[0] * .5 + a[0] * x * 3 + (r() - .5) * .5, 1, s.d[2] * .5 + a[2] * x * 3 + (r() - .5) * .5]), h, .012 + h * .075); } continue; }
          const q = r() * 6.283, out = [0, 1, 2].map(c => a[c] * cos(q) + b[c] * sin(q)), lean = .35 + S.wild * (.3 + 1.1 * r()), len = (.07 + .24 * r() ** 2) * swell * 1.35; this.grow(V.add(s.p, out, .004), V.unit(V.add(s.d, out, lean)), len, .007 + len * .075);
          let wall = null; if (s.p[1] < .02) wall = [0, 1, 0]; else if (s.p[1] > H * 2 - .03) wall = [0, -1, 0]; else if (Math.abs(s.p[0]) > W - .03) wall = [-Math.sign(s.p[0]), 0, 0]; else if (Math.abs(s.p[2]) > D - .03) wall = [0, 0, -Math.sign(s.p[2])];
          if (wall) { const [u, w] = side(wall); for (let k = 0; k < 9; k++) { const q = r() * 6.283, l = r(), h = (.10 + .30 * r()) * s.big; this.grow(V.add(V.add(s.p, u, cos(q) * l * .10), w, sin(q) * l * .10), V.unit(V.add(V.add(wall, u, cos(q) * l * 1.2), w, sin(q) * l * 1.2)), h, .012 + h * .07, l * .06); }
            if (wall[1] === 1) { const f = hypot(s.d[0], s.d[2]); if (f < .25) { s.gone = s.end; break; } s.run = true; s.d = [s.d[0] / f, 0, s.d[2] / f]; s.p[1] = 0; s.gone = 0; s.end = 1.5 * f; } else { s.gone = s.end; break; } }
        }
      }
      this.seeds = this.seeds.filter(s => s.gone < s.end);
      let n = 0; const d = this.thorn.data; for (let i = 0; i < THORNS; i++) {
        const I = i * 11, life = th[I + 9]; if (!life) continue; const a = th[I + 8] += dt; if (a > life + .3) { th[I + 9] = 0; continue; } if (a < 0) continue;
        // Out in a blink and a little too far, back slowly.
        const x = min(1, a / .09), g = (1 + 2.1 * (x - 1) ** 3 + 1.1 * (x - 1) ** 2) * (1 + .10 * exp(-a * 9) * sin(a * 60)) * (1 - step01(life, life + .3, a)); if (g < .01) continue; const k = n++ * 8; for (let c = 0; c < 3; c++) { d[k + c] = th[I + c]; d[k + 4 + c] = th[I + 3 + c]; } d[k + 3] = th[I + 6] * g; d[k + 7] = th[I + 7] * min(1, .35 + .65 * g);
      } this.stage.send(this.thorn, n);
    }
    draw(st, v) { st.use(v.shadow ? this.dark : this.look, v, { mid: [0, -30, 0], shine: this.set.shine }); st.draw(this.thorn, this.thorn.count); this.grip.draw(st, v); }
  }

  const gun = (key, name, by, C, tint) => ({ key, name, by, gun: true, make: s => new C(s), hint: 'Press and hold to fire. Move to aim.', tint });
  root.TouchParts.Grip = Grip;
  const all = root.TouchScenes; all[0].gun = true;
  all.splice(1, 0, gun('beadgun', 'Bead hose', 'Hajime Kutsuwada', BeadGun, [.05, .13, 1.2]), gun('beam', 'Particle beam', 'Hajime Kutsuwada', Beam, [.9, .9, .9]), gun('ribbons', 'Ribbon gun', 'Hajime Kutsuwada', Ribbons, [.02, .03, .03]), gun('whip', 'Fur whip', 'Vinicius Araújo', Whip, [1, .3, .03]), gun('lance', 'Spike lance', 'xponentialdesign', Lance, [.12, .12, .12]));
})(window);
