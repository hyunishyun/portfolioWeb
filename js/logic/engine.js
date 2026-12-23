// The engines I built with the Web Audio API for Breakable, before the layered one. Each part follows speed and throttle in its own way.
// Pairs are [standing, top speed].
export const ENGINES={
  rotary: {f:[44,185],curve:1.2,saws:[-14,14],saw:.35,sq:.3,sub:.6,fm:{ratio:1,mr:.5,idx:[1.2,7],gain:.5},drive:[2,7],
 pulse:{hz:[7,36],depth:[.7,.18]},formants:[[620,5,9],[1150,6,8],[2700,6,11]],air:6,
 whine:{f:[500,3200],gain:[0,.09],type:'sawtooth',det:6,fifth:.25,steps:0},noise:{f:[2500,6000],q:1.2,gain:[.01,.14]},hiss:.07,regen:.06,sample:0},
  hybrid: {f:[52,215],curve:1.1,saws:[-11,0,11],saw:.35,sq:.15,sub:.5,fm:{ratio:2,mr:1,idx:[.4,3],gain:.16},drive:[1.4,4.5],
 pulse:{hz:[10,46],depth:[.45,.08]},formants:[[480,3,7],[1350,4,9],[3100,5,10]],air:7,
 whine:{f:[650,4300],gain:[0,.15],type:'triangle',det:9,fifth:.35,steps:0},noise:{f:[1800,7200],q:.8,gain:[.01,.17]},hiss:.05,regen:.10,sample:.9},
  razor: {f:[44,185],curve:1.2,saws:[-14,14],saw:.35,sq:.3,sub:.7,fm:{ratio:1,mr:.5,idx:[1.5,9],gain:.55},drive:[2.5,8],
 pulse:{hz:[7,36],depth:[.7,.2]},formants:[[620,5,9],[1150,6,8],[2700,6,12]],air:9,
 whine:{f:[500,3200],gain:[0,.1],type:'sawtooth',det:8,fifth:.3,steps:0},noise:{f:[2500,6000],q:1.2,gain:[.01,.14]},hiss:.1,regen:.06,sample:0,
 grit:{fold:3.2,crush:14,rasp:.8,raspF:4200,scream:{f:[1200,5200],q:12,gain:.6},sub808:3}}
};

// One recording, pitched and faded by speed.
export function makeRecording(ctx,buf,dest){const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=buf;s.loop=true;g.gain.value=0;s.connect(g);g.connect(dest);s.start();
 return{update(k,load,decel,t){s.playbackRate.setTargetAtTime(.6+k,t,.035);g.gain.setTargetAtTime(.35+.45*k,t,.035)}}}

const L=(a,k)=>a[0]+(a[1]-a[0])*k, X=(a,k)=>a[0]*Math.pow(a[1]/a[0],k);
function noiseBuf(ctx,sec){const b=ctx.createBuffer(2,ctx.sampleRate*sec,ctx.sampleRate);
 for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}return b}
function roomIR(ctx){const n=ctx.sampleRate*.28,b=ctx.createBuffer(2,n,ctx.sampleRate);
 for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3)}return b}
function foldCurve(a){const n=4096,c=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;c[i]=Math.sin(x*Math.PI/2*a)}return c}
function crushCurve(st){const n=4096,c=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;c[i]=Math.round(x*st)/st}return c}
function shape(){const n=2048,c=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;c[i]=Math.tanh(2.5*x)+.12*x*x}return c}

// The graph of one engine. Returns update(speed 0..1, load 0..1, decel 0..1, time), bright(dB), level(0..1).
export function makeEngine(ctx,P,dest,sampleBuf,offline){
 const set=(p,v,t)=>offline?p.linearRampToValueAtTime(v,t):p.setTargetAtTime(v,t,.035);
 const G=(v=1)=>{const g=ctx.createGain();g.gain.value=v;return g};
 const osc=(type,f=100,det=0)=>{const o=ctx.createOscillator();o.type=type;o.frequency.value=f;o.detune.value=det;o.start();return o};
 const pan=v=>{const p=ctx.createStereoPanner();p.pan.value=v;return p};
 const bq=(type,f,q=1,g=0)=>{const b=ctx.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;b.gain.value=g;return b};
 const out=G(.4),comp=ctx.createDynamicsCompressor(),tilt=bq('highshelf',2500,1,0),mix=G(1),pres=bq('peaking',3400,.7,6),lows=bq('lowshelf',220,1,-6);
 comp.threshold.value=-20;comp.ratio.value=6;comp.attack.value=.004;comp.release.value=.12;
 const rev=ctx.createConvolver();rev.buffer=roomIR(ctx);const wet=G(.14);
 mix.connect(lows);lows.connect(pres);pres.connect(tilt);tilt.connect(comp);tilt.connect(rev);rev.connect(wet);wet.connect(comp);comp.connect(out);out.connect(dest);

 // core: detuned saws spread across stereo + square an octave down + FM pair -> drive -> pulse -> fixed body
 const pre=G(1),drive=G(1),ws=ctx.createWaveShaper(),pulse=G(1),lfo=osc('sine',10),lfoD=G(0),core=G(.5),fOsc=[];
 ws.curve=shape();ws.oversample='4x';
 P.saws.forEach((d,i)=>{const o=osc('sawtooth',P.f[0],d),g=G(P.saw/P.saws.length),p=pan(P.saws.length>1?(i/(P.saws.length-1)*2-1)*.7:0);
  o.connect(g);g.connect(p);p.connect(pre);fOsc.push([o,1])});
 if(P.sq){const o=osc('square',P.f[0]/2),g=G(P.sq*.5);o.connect(g);g.connect(pre);fOsc.push([o,.5])}
 const car=osc('sine',P.f[0]*P.fm.ratio),mod=osc('sine',P.f[0]*P.fm.mr),idx=G(0),carG=G(P.fm.gain);
 mod.connect(idx);idx.connect(car.frequency);car.connect(carG);carG.connect(pre);fOsc.push([car,P.fm.ratio],[mod,P.fm.mr]);
 pre.connect(drive);drive.connect(ws);ws.connect(pulse);lfo.connect(lfoD);lfoD.connect(pulse.gain);
 let n=pulse;P.formants.forEach(([f,q,g])=>{const b=bq('peaking',f,q,g);n.connect(b);n=b});
 const air=bq('highshelf',3500,1,P.air+4);n.connect(air);
 // grit: wavefolder and bit-crush after the body, so the resonances themselves get torn
 const gr=P.grit||{};let post=air,gDrive=null;
 if(gr.fold){gDrive=G(.6);const f=ctx.createWaveShaper();f.curve=foldCurve(gr.fold);f.oversample='4x';post.connect(gDrive);gDrive.connect(f);post=f}
 if(gr.crush){const c=ctx.createWaveShaper();c.curve=crushCurve(gr.crush);post.connect(c);post=c}
 post.connect(core);core.connect(mix);
 const sub=osc('sine',P.f[0]/2),subG=G(P.sub*.3);if(gr.sub808){const d=G(gr.sub808),w=ctx.createWaveShaper();w.curve=shape();w.oversample='4x';sub.connect(d);d.connect(w);w.connect(subG)}else sub.connect(subG);subG.connect(mix);fOsc.push([sub,.5]);

 // whine: two detuned voices left and right, plus a fifth above
 const wG=G(0),wOsc=[];[[-P.whine.det,-.6,1],[P.whine.det,.6,1],[0,0,1.5]].forEach(([d,pv,r])=>{
  const o=osc(P.whine.type,P.whine.f[0]*r,d),g=G(r===1?.5:P.whine.fifth*.5),p=pan(pv);o.connect(g);g.connect(p);p.connect(wG);wOsc.push([o,r])});
 const wHP=bq('highpass',400,.7);wG.connect(wHP);wHP.connect(mix);

 // air: stereo noise through a band that climbs with speed, plus hiss that follows throttle
 const ns=ctx.createBufferSource();ns.buffer=noiseBuf(ctx,3);ns.loop=true;ns.start();
 const nBP=bq('bandpass',P.noise.f[0],P.noise.q),nG=G(0),hHP=bq('highpass',6500,.7),hG=G(0);
 ns.connect(nBP);nBP.connect(nG);nG.connect(mix);ns.connect(hHP);hHP.connect(hG);hG.connect(mix);

 // rasp: noise ring-modulated by the engine signal; scream: a narrow resonance that opens with throttle
 let raspAm=null,scr=null,scrG=null;
 if(gr.rasp){const bp=bq('bandpass',gr.raspF,.8),rg=G(0);raspAm=G(0);ns.connect(bp);bp.connect(rg);rg.connect(mix);pulse.connect(raspAm);raspAm.connect(rg.gain)}
 if(gr.scream){scr=bq('bandpass',gr.scream.f[0],gr.scream.q);scrG=G(0);const w=ctx.createWaveShaper();w.curve=shape();w.oversample='4x';
  pulse.connect(scr);scr.connect(scrG);scrG.connect(w);w.connect(mix)}
 // regen: falling whistle when off the throttle
 const rO=osc('sine',1200),rG=G(0);rO.connect(rG);rG.connect(mix);

 // optional recorded texture, high-passed and pushed through the same drive and body
 let smp=null;if(P.sample&&sampleBuf){smp=ctx.createBufferSource();smp.buffer=sampleBuf;smp.loop=true;
  const hp=bq('highpass',140,.7),g=G(P.sample);smp.connect(hp);hp.connect(g);g.connect(pre);smp.start()}

 return{out,
  bright(db,t){set(tilt.gain,db,t)},level(v,t){set(out.gain,v,t)},
  update(s,load,decel,t){
   const k=Math.pow(s,P.curve),f=X(P.f,k)*(1+.03*load);
   fOsc.forEach(([o,r])=>set(o.frequency,f*r,t));
   set(idx.gain,f*P.fm.mr*L(P.fm.idx,Math.min(1,.35*s+.75*load)),t);
   set(drive.gain,L(P.drive,Math.min(1,.3*s+.8*load)),t);
   const dep=L(P.pulse.depth,s);set(lfo.frequency,X(P.pulse.hz,k),t);set(lfoD.gain,dep*.5,t);set(pulse.gain,1-dep*.5,t);
   set(core.gain,.34+.22*s+.16*load,t);set(subG.gain,P.sub*(.3-.14*s),t);
   let wk=s;if(P.whine.steps){const x=Math.min(.9999,s)*P.whine.steps,g=Math.floor(x);wk=(.3+.7*(x-g))*(.5+.5*(g+1)/P.whine.steps)}
   const wf=X(P.whine.f,wk)*(1+.02*load);wOsc.forEach(([o,r])=>set(o.frequency,wf*r,t));
   set(wG.gain,1.7*L(P.whine.gain,s)*(.7+.3*load),t);
   set(nBP.frequency,X(P.noise.f,s),t);set(nG.gain,1.6*L(P.noise.gain,s*s)*(.8+.3*load),t);set(hG.gain,2*P.hiss*load*(.4+.6*s),t);
   set(rO.frequency,700+2600*s,t);set(rG.gain,P.regen*decel*s,t);
   if(gDrive)set(gDrive.gain,.55+.25*s+.45*load,t);
   if(raspAm)set(raspAm.gain,gr.rasp*(.35+.65*load)*(.5+.5*s),t);
   if(scr){set(scr.frequency,X(gr.scream.f,s)*(1+.08*load),t);set(scrG.gain,gr.scream.gain*load*(.3+.7*s)*3,t)}
   if(smp)set(smp.playbackRate,.45+1.25*k,t)}}}

// A small vehicle, so throttle and coasting sound different.
export function step(st,thr,brk,dt){const acc=thr*.62*(1-st.s)-.09*st.s-brk*.9*(st.s>0?1:0);
 st.s=Math.max(0,Math.min(1,st.s+acc*dt));st.load+=(thr-st.load)*Math.min(1,dt*9);
 const d=thr?0:Math.min(1,Math.max(0,-acc*4));st.decel+=(d-st.decel)*Math.min(1,dt*6)}
