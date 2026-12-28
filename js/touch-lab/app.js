// The touch lab page: mouse, fingers and VR hands become the same 'hands', and one scene at a time gets them.
(function () {
  const { Stage, M, V, HEAD, LIGHT, ball } = TouchGL, $ = i => document.getElementById(i), cv = $('view'), KEY = 'touch-lab-1', { min, max } = Math;
  let st; try { st = new Stage(cv); } catch (e) { $('say').textContent = 'This page needs WebGL 2, which this browser does not have.'; throw e; }
  const DEFS = TouchScenes, made = {}, saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
  let load = 0, pace = .016, since = 0, now = null, def = null, speed = 1, last = 0, idle = 99, session = null, space = null, floorSpace = null, auto = true, halted = false;
  const cam = { yaw: 0, tilt: .06, far: 1 }, hand = () => ({ p: [0, -9, 0], q: [0, -9, 0], v: [0, 0, 0], from: null, dir: [0, 0, -1], home: [0, 0, -1], down: false, hit: false, on: false }), hands = [hand(), hand()];
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };

  function go(key) {
    def = DEFS.find(d => d.key === key) || DEFS[0]; if (!made[def.key]) { made[def.key] = def.make(st); const mine = saved[def.key]; if (mine) for (const [k, , , lo, hi] of made[def.key].list) if (Number.isFinite(mine[k])) made[def.key].set[k] = min(hi, max(lo, mine[k])); }
    now = made[def.key]; load = since = 0; pace = .016; now.reset(); Object.assign(cam, { yaw: now.view?.[0] ?? 0, tilt: now.view?.[1] ?? .06, far: 1 }); idle = 99; for (const h of hands) { h.down = h.hit = false; } for (const b of $('scenes').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.k === def.key);
    $('say').textContent = def.hint; $('stage').classList.toggle('day', now.room.kind > 0); $('by').textContent = `A study after ${def.by}`; panel(); if (location.hash.slice(1) !== def.key) history.replaceState(null, '', '#' + def.key); if (session) stand();
  }

  // ---------- the panel ----------
  function panel() {
    $('set').innerHTML = now.list.map(([k, n, why, lo, hi, step, d]) => `<div class="s"><label for="n-${k}">${n}</label><input type="number" id="n-${k}" data-k="${k}" min="${lo}" max="${hi}" step="${step}"><input type="range" data-k="${k}" min="${lo}" max="${hi}" step="${step}" aria-label="${n}" style="--d:${(d - lo) / (hi - lo)}">${why ? `<small>${why}</small>` : ''}</div>`).join(''); values();
  }
  function values() { for (const i of $('set').querySelectorAll('input')) { if (!(i.dataset.k in now.set)) continue; const v = +now.set[i.dataset.k].toFixed(3); if (i !== document.activeElement || i.type === 'range') i.value = v; if (i.type === 'range') i.style.setProperty('--p', (v - i.min) / (i.max - i.min) * 100 + '%'); } }
  $('set').oninput = e => { const s = now.list.find(s => s[0] === e.target.dataset.k), v = +e.target.value; if (!s || e.target.value === '' || !Number.isFinite(v)) return; now.set[s[0]] = min(s[4], max(s[3], v)); saved[def.key] = { ...now.set }; keep(); values(); if (halted) draw(); };
  $('set').addEventListener('change', values);
  $('scenes').innerHTML = [['Hold and fire', d => d.gun], ['Touch', d => !d.gun]].map(([n, f]) => `<h2>${n}</h2>` + DEFS.filter(f).map(d => `<button class="t" data-k="${d.key}" aria-pressed="false">${d.name}</button>`).join('')).join(''); $('scenes').onclick = e => { const k = e.target.dataset.k; if (k) go(k); };
  $('reset').onclick = () => { for (const s of now.list) now.set[s[0]] = s[6]; delete saved[def.key]; keep(); now.reset(); values(); };
  $('fresh').onclick = () => { now.reset(); idle = 99; };
  $('auto').onclick = () => { auto = !auto; $('auto').setAttribute('aria-pressed', auto); };
  $('speed').onclick = e => { const v = e.target.dataset.v; if (!v) return; speed = +v; for (const b of $('speed').children) b.setAttribute('aria-pressed', b === e.target); };
  $('copy').onclick = async () => { const text = JSON.stringify({ scene: def.key, ...now.set }); try { await navigator.clipboard.writeText(text); $('note').textContent = 'Copied.'; } catch { $('note').textContent = text; } };
  $('load').onclick = () => { try { const o = JSON.parse($('paste').value); if (o.scene && o.scene !== def.key && DEFS.some(d => d.key === o.scene)) go(o.scene); let n = 0; for (const [k, , , lo, hi] of now.list) if (Number.isFinite(o[k])) { now.set[k] = min(hi, max(lo, o[k])); n++; } if (!n) throw 0; saved[def.key] = { ...now.set }; keep(); values(); $('note').textContent = 'Loaded.'; } catch { $('note').textContent = 'That is not a copied setting.'; } };
  addEventListener('hashchange', () => { const k = location.hash.slice(1); if (k !== def.key && DEFS.some(d => d.key === k)) go(k); });

  // ---------- one eye: the screen ----------
  function camera() {
    const w = cv.width, h = cv.height, asp = w / h, fov = .72, far = now.away * cam.far * max(1, .82 / asp), f = now.focus, c = Math.cos(cam.tilt), eye = [f[0] + Math.sin(cam.yaw) * c * far, max(.08, f[1] + Math.sin(cam.tilt) * far), f[2] + Math.cos(cam.yaw) * c * far];
    const lim = now.room.half.map(x => x * .97); if (now.room.kind) { eye[0] = max(-lim[0], min(lim[0], eye[0])); eye[2] = max(-lim[2], min(lim[2], eye[2])); eye[1] = min(eye[1], lim[1] * 2); }
    const view = M.look(eye, f); return { eye, view, fov, asp, vp: M.mul(M.persp(fov, asp, .04, now.far || 40), view), x: 0, y: 0, w, h };
  }
  /// Where a finger on the screen is in the room: on the thing if it is over it, else on the floor or level with the thing.
  function reach(x, y) {
    const c = camera(), b = cv.getBoundingClientRect(), t = Math.tan(c.fov / 2), a = ((x - b.left) / b.width * 2 - 1) * t * c.asp, q = (1 - (y - b.top) / b.height * 2) * t, m = c.view, d = V.unit([m[0] * a + m[1] * q - m[2], m[4] * a + m[5] * q - m[6], m[8] * a + m[9] * q - m[10]]), mid = now.mid || now.focus, to = V.sub(mid, c.eye);
    let s = 0; const back = V.unit([m[2], m[6], m[10]]); if (now.ball) { const k = V.dot(to, d), off = V.dot(to, to) - k * k, r = now.ball; if (off < r * r && k > 0) s = k - Math.sqrt(r * r - off) * .9; }
    if (!s) s = V.dot(V.sub(now.focus, c.eye), back) / min(-1e-3, V.dot(d, back)); if (d[1] < 0) { const g = (.04 - c.eye[1]) / d[1]; if (g < s) s = g; } return V.add(c.eye, d, s);
  }
  const fingers = new Map(); let pinch = 0;
  function place(h, p, fresh) { if (fresh) { h.q = [...p]; h.v = [0, 0, 0]; } h.p = p; h.on = true; }
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, turn: e.button === 2 || e.button === 1 || e.shiftKey }); const f = fingers.get(e.pointerId); if (fingers.size > 1) { for (const o of fingers.values()) o.turn = true; hands[0].down = false; hands[0].on = false; pinch = 0; return; } if (f.turn) return; idle = 0; place(hands[0], reach(e.clientX, e.clientY), e.pointerType !== 'mouse' || !hands[0].on); hands[0].down = hands[0].hit = true; });
  cv.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId); if (f?.turn) {
      const n = fingers.size; cam.yaw -= (e.clientX - f.x) * .006 / n; cam.tilt = max(-.35, min(1.3, cam.tilt + (e.clientY - f.y) * .005 / n)); f.x = e.clientX; f.y = e.clientY;
      if (n === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.far = max(.35, min(1.8, cam.far * pinch / d)); pinch = d; } return;
    }
    if (fingers.size > 1) return; idle = 0; place(hands[0], reach(e.clientX, e.clientY), !hands[0].on);
  });
  const lift = e => { fingers.delete(e.pointerId); hands[0].down = false; if (e.pointerType !== 'mouse') hands[0].on = false; }; cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('pointerleave', e => { if (!fingers.size) hands[0].on = false; });
  cv.addEventListener('wheel', e => { e.preventDefault(); cam.far = max(.35, min(1.8, cam.far * Math.exp(e.deltaY * .001))); }, { passive: false });
  addEventListener('keydown', e => { if (/INPUT|BUTTON/.test(document.activeElement.tagName)) return; const i = '1234567890'.indexOf(e.key); if (i >= 0 && e.key) go(DEFS[i].key); if (e.key === 'ArrowLeft') cam.yaw -= .12; if (e.key === 'ArrowRight') cam.yaw += .12; });

  // ---------- hands and the way to other scenes, as they are seen in VR ----------
  const dots = st.program(HEAD + 'layout(location=0) in vec3 pos; layout(location=2) in vec4 own; layout(location=3) in vec4 col; uniform mat4 vp; out vec3 n,ws; out vec3 c; void main(){ n=pos; c=col.xyz; ws=own.xyz+pos*own.w; gl_Position=vp*vec4(ws,1); }', HEAD + LIGHT + 'in vec3 n,ws; in vec3 c; out vec4 o; void main(){ vec3 N=normalize(n),V=normalize(eye-ws); float r=pow(1.-max(dot(N,V),0.),3.); o=vec4(film(c*(.55+.6*max(N.y,0.))+vec3(.35)*r),1); }');
  const marks = st.many((() => { const b = ball(2); return st.mesh(b.pos, null, b.idx); })(), 2, 96); let joints = [], doors = [], wait = 0;
  st.extra = v => { if (!session || !marks.count) return; st.use(dots, v, {}); st.draw(marks, marks.count); };
  function mark() { const all = [...joints, ...doors].slice(0, 96); all.forEach(([p, r, c], i) => marks.data.set([...p, r, ...c, 0], i * 8)); st.send(marks, all.length); }

  // ---------- time ----------
  /// On a screen the nozzle is held low on the right, as if in the hand of whoever looks, and points at the finger.
  function hold(h) {
    const c = camera(), m = c.view, k = Math.min(1, c.asp / 1.5), at = (x, y, z) => V.add(V.add(V.add(c.eye, [m[0], m[4], m[8]], x), [m[1], m[5], m[9]], y), [m[2], m[6], m[10]], -z);
    h.from = at(.42 * k, -.23, .95); h.from[1] = max(.08, h.from[1]); h.home = V.unit(V.sub([now.focus[0], now.focus[1] - .1, now.focus[2]], h.from)); h.dir = h.p[1] > -5 ? V.unit(V.sub(h.p, h.from)) : h.home;
  }
  function step(dt) {
    for (const h of hands) { const v = h.on ? V.sub(h.p, h.q).map(x => x / max(dt, .004)) : [0, 0, 0], k = 1 - Math.exp(-dt * 30); h.v = h.v.map((x, i) => x + (max(-8, min(8, v[i])) - x) * k); }
    idle += dt; const d = dt * speed; st.time += d; if (now.nozzle && !session) hold(hands[0]); const slow = hands.map(h => ({ ...h, v: h.v, real: !!session }));
    const t0 = performance.now(); if (d > 0) now.step(d, slow, auto && idle > (now.air ? 4 : 2.5));
    // A slower machine, or a headset, gets fewer bodies rather than fewer pictures.
    if (d > 0 && !halted) { load += (performance.now() - t0 - load) * .04; if (++since > 70 && (load > (session ? 6.5 : 11) || (pace > .0205 && (now.pixels ? now.ease > .5 : load > 2 && now.ease > .8))) && now.ease > .36) { now.ease = max(.35, now.ease * .85); since = 0; } } for (const h of hands) { h.q = [...h.p]; h.hit = false; }
  }
  function size() { const r = min(devicePixelRatio || 1, 2, now?.pixels ? Math.sqrt(now.pixels / max(1, cv.clientWidth * cv.clientHeight)) : 9), w = max(2, Math.round(cv.clientWidth * r)), h = max(2, Math.round(cv.clientHeight * r)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
  function draw() { size(); st.frame(now, [camera()], null); }
  function tick(ms) { if (session || halted) return; requestAnimationFrame(tick); if (st.gl.isContextLost()) return; const dt = min(.034, max(.001, (ms - last) / 1000)); last = ms; pace += (dt - pace) * .04; step(dt); draw(); }

  // ---------- two eyes ----------
  /// The person stands an arm's length from the thing, or further back from a fire. The floor is their own floor.
  function stand() { const z = now.nozzle ? 1.5 : { blast: 1.45, field: 1.0, cloth: .92, beads: 1.15, fur: .72, spikes: .85 }[def.key]; space = floorSpace.getOffsetReferenceSpace(new XRRigidTransform({ x: 0, y: 0, z: -z })); doors = []; }
  async function enter() {
    if (session) return session.end(); const gl = st.gl; $('note').textContent = '';
    try {
      const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] }); await gl.makeXRCompatible(); s.updateRenderState({ baseLayer: new XRWebGLLayer(s, gl, { antialias: true }) });
      try { floorSpace = await s.requestReferenceSpace('local-floor'); } catch { floorSpace = (await s.requestReferenceSpace('local')).getOffsetReferenceSpace(new XRRigidTransform({ x: 0, y: -1.5, z: 0 })); }
      session = s; last = 0; for (const h of hands) Object.assign(h, hand()); stand(); $('vr').textContent = 'Leave VR';
      s.addEventListener('end', () => { session = null; joints = []; marks.count = 0; for (const h of hands) Object.assign(h, hand()); $('vr').textContent = 'Enter VR'; last = performance.now(); requestAnimationFrame(tick); }); s.requestAnimationFrame(eyes);
    } catch (e) { $('note').textContent = 'VR did not start: ' + e.message; }
  }
  const PINCH = [.022, .038];
  function eyes(ms, frame) {
    const s = frame.session; s.requestAnimationFrame(eyes); const pose = frame.getViewerPose(space); if (!pose) return; const dt = min(.034, max(.001, (ms - (last || ms - 14)) / 1000)); last = ms; joints = []; const seen = [false, false];
    for (const src of s.inputSources) {
      const i = src.handedness === 'left' ? 0 : 1, h = hands[i]; if (seen[i]) continue; let p, down; const skin = [.30, .32, .35];
      if (src.hand && frame.getJointPose) {
        const j = n => frame.getJointPose(src.hand.get(n), space), a = j('index-finger-tip'), b = j('thumb-tip'), m = j('middle-finger-metacarpal') || a; if (!a || !b) continue; const A = a.transform.position, B = b.transform.position, C = m.transform.position, d = Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z); down = d < PINCH[h.down ? 1 : 0];
        p = [(A.x * 2 + B.x + C.x * .6) / 3.6, (A.y * 2 + B.y + C.y * .6) / 3.6, (A.z * 2 + B.z + C.z * .6) / 3.6]; for (const joint of src.hand.values()) { const q = frame.getJointPose(joint, space); if (q) { const t = q.transform.position; joints.push([[t.x, t.y, t.z], max(.004, (q.radius || .008) * .85), down ? [.75, .75, .78] : skin]); } }
      } else {
        const g = src.gripSpace && frame.getPose(src.gripSpace, space); if (!g) continue; const t = g.transform.position, o = g.transform.matrix; p = [t.x - o[8] * .06, t.y - o[9] * .06, t.z - o[10] * .06]; const B = src.gamepad?.buttons || []; down = !!(B[0]?.pressed || B[1]?.pressed); joints.push([p, .022, down ? [.75, .75, .78] : skin]);
        const x = src.gamepad?.axes?.[2] || 0; if (Math.abs(x) > .75 && wait <= 0) { const k = DEFS.indexOf(def); wait = .6; go(DEFS[(k + (x > 0 ? 1 : DEFS.length - 1)) % DEFS.length].key); return; }
      }
      seen[i] = true; place(h, p, !h.on);
      // A fire is lit where the hand points, a step away from the face; everything else is touched.
      const ray = frame.getPose(src.targetRaySpace, space); h.aim = null; if (ray) { const m = ray.transform.matrix, d = [-m[8], -m[9], -m[10]]; let l = .95; if (d[1] < -.05) l = min(1.9, max(l, (m[13] - .05) / -d[1])); h.aim = V.add([m[12], m[13], m[14]], d, l); h.aim[1] = max(.05, h.aim[1]); h.dir = V.unit(d); h.from = V.add(p, h.dir, .10); } h.hit = down && !h.down; h.down = down; if (now.nozzle && down) src.gamepad?.hapticActuators?.[0]?.pulse?.(.35, 40); if (down || V.len(h.v) > .25) idle = 0;
    }
    hands.forEach((h, i) => { if (!seen[i]) { h.on = h.down = false; } }); wait -= dt;
    // Small balls at the waist lead to the other scenes; they stay where they were first seen.
    if (!doors.length) { const t = pose.transform.position, y = max(.55, t.y - .62); doors = DEFS.map((d, i) => { const row = DEFS.filter(o => !o.gun === !d.gun), a = (row.indexOf(d) - (row.length - 1) / 2) * .19; return [[t.x + Math.sin(a) * .47, y - (d.gun ? 0 : .11), t.z - Math.cos(a) * .47], .026, d.tint]; }); wait = max(wait, .8); }
    doors.forEach((d, i) => { d[1] = DEFS[i] === def ? .034 : .024; });
    if (wait <= 0) for (const h of hands) if (h.on) { const far = doors.map(d => V.len(V.sub(d[0], h.p))), i = far.indexOf(min(...far)); if (far[i] < .06 && DEFS[i] !== def) { wait = 1; go(DEFS[i].key); return; } }
    step(dt); mark(); const layer = s.renderState.baseLayer, views = pose.views.map(v => { const b = layer.getViewport(v), e = v.transform.position; return { vp: M.mul(v.projectionMatrix, v.transform.inverse.matrix), eye: [e.x, e.y, e.z], x: b.x, y: b.y, w: b.width, h: b.height }; }); st.frame(now, views, layer.framebuffer);
  }
  $('vr').onclick = enter; navigator.xr?.isSessionSupported('immersive-vr').then(ok => { $('vr').hidden = !ok; $('novr').hidden = ok; }).catch(() => {});

  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); $('say').textContent = 'The graphics stopped. Reload the page to go on.'; });
  go(location.hash.slice(1).replace(/^rain$/, 'rain-cubes')); requestAnimationFrame(tick); // its address before the cubes
  /// For checks: stops the clock, and draws only what is asked for.
  window.TouchLab = { halt() { halted = true; }, run(n, dt, f) { for (let i = 0; i < n; i++) { f?.(i, hands[0], hands[1]); step(dt); } }, draw, go, cam, hands, camera, get now() { return now; }, set idle(v) { idle = v; }, get session() { return session; }, get joints() { return joints.length; }, get doors() { return doors; } };
})();
