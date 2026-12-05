/* Temelli oyunları: ortak motor parçaları (yükleme, karakter, ses, ayarlar, anahtar) */
'use strict';
const $=id=>document.getElementById(id);
const R=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)],clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),TAU=Math.PI*2,lerp=(a,b,k)=>a+(b-a)*k;
if(!window.THREE){const l=$('ldMb');if(l)l.textContent='3D motor yüklenemedi, sayfayı yenile.';throw new Error('no three')}

/* ---------- renderer ---------- */
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);
renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
$('stage').appendChild(renderer.domElement);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,600);
let composer=null,bloom=null;
if(THREE.EffectComposer&&THREE.UnrealBloomPass){composer=new THREE.EffectComposer(renderer);composer.addPass(new THREE.RenderPass(scene,camera));
 bloom=new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth/2,innerHeight/2),.8,.55,.8);composer.addPass(bloom)}

/* sky dome whose colours follow the time of day: k=0 golden afternoon, .5 sunset, 1 night */
const SKY={hor:new THREE.Color(),mid:new THREE.Color(),top:new THREE.Color()};
const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{hor:{value:SKY.hor},mid:{value:SKY.mid},top:{value:SKY.top},sunDir:{value:new THREE.Vector3(0,.07,-1).normalize()},sunK:{value:1},starK:{value:0}},
 vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform vec3 hor,mid,top,sunDir;uniform float sunK,starK;varying vec3 vP;
 float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 void main(){float h=vP.y;vec3 c=mix(hor,mid,smoothstep(.0,.2,h));c=mix(c,top,smoothstep(.18,.6,h));
 float s=max(dot(vP,sunDir),0.);c+=vec3(1.,.8,.55)*smoothstep(.9965,.998,s)*1.1*sunK+vec3(1.,.55,.35)*pow(s,14.)*.3*sunK;
 vec2 g=floor(vec2(atan(vP.z,vP.x)*220.,vP.y*220.));float st=step(.9965,h21(g))*smoothstep(.05,.3,h)*starK;c+=vec3(st);
 gl_FragColor=vec4(c,1.);}`});
const skyDome=new THREE.Mesh(new THREE.SphereGeometry(500,40,20),skyMat);scene.add(skyDome);
const hemi=new THREE.HemisphereLight('#ffd3b8','#3a2040',.6);scene.add(hemi);
const sun=new THREE.DirectionalLight('#ffc39a',1.5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-14,right:14,top:18,bottom:-18,near:1,far:90});sun.shadow.bias=-.0008;scene.add(sun,sun.target);
const rim=new THREE.DirectionalLight('#9fe8ff',.22);rim.position.set(8,6,10);scene.add(rim);
scene.fog=new THREE.Fog(new THREE.Color('#d9735f'),30,150);
const TOD=[ /* hor, mid, top, fog, sun colour, sun power, hemi sky, hemi ground, hemi power, exposure, window glow */
 ['#f2b27a','#c56a5c','#3a2a5c','#e8a27a','#ffe0b0',1.7,'#ffe6cc','#4a3050',.7,.95,.35],
 ['#d9735f','#6b2954','#120c29','#d9735f','#ffc39a',1.5,'#ffd3b8','#3a2040',.6,.95,1.1],
 ['#3a2a5c','#1a1238','#05040f','#2a1d45','#9fb4ff',.55,'#8a8fd0','#1a1030',.45,1.05,1.6]];
const _c1=new THREE.Color(),_c2=new THREE.Color();
function mixC(a,b,k,out){return out.set(a).lerp(_c2.set(b),k)}
let todK=-1;const winMats=[];
function setTOD(k){k=clamp(k,0,1);if(Math.abs(k-todK)<.002)return;todK=k;const i=k<.5?0:1,f=k<.5?k*2:(k-.5)*2,A=TOD[i],B=TOD[i+1];
 mixC(A[0],B[0],f,SKY.hor);mixC(A[1],B[1],f,SKY.mid);mixC(A[2],B[2],f,SKY.top);mixC(A[3],B[3],f,scene.fog.color);mixC(A[4],B[4],f,sun.color);sun.intensity=lerp(A[5],B[5],f);
 mixC(A[6],B[6],f,hemi.color);mixC(A[7],B[7],f,hemi.groundColor);hemi.intensity=lerp(A[8],B[8],f);renderer.toneMappingExposure=lerp(A[9],B[9],f);
 const wg=lerp(A[10],B[10],f);winMats.forEach(m=>m.emissiveIntensity=wg);skyMat.uniforms.sunK.value=1-clamp((k-.6)/.3,0,1);skyMat.uniforms.starK.value=clamp((k-.6)/.3,0,1);
 skyMat.uniforms.sunDir.value.set(0,lerp(.22,-.05,k),-1).normalize();if(window.onTOD)onTOD(k)}

/* ---------- small helpers ---------- */
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t}
const std=(color,o={})=>new THREE.MeshStandardMaterial(Object.assign({color,roughness:.6},o));
const glow=(c,i=3)=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:i});
const G={box:new THREE.BoxGeometry(1,1,1),sph:new THREE.SphereGeometry(1,20,14),cyl:new THREE.CylinderGeometry(1,1,1,16),plane:new THREE.PlaneGeometry(1,1)};
function mesh(geo,mat,sx=1,sy=1,sz=1,x=0,y=0,z=0,shadow=true){const m=new THREE.Mesh(geo,mat);m.scale.set(sx,sy,sz);m.position.set(x,y,z);m.castShadow=shadow;return m}
const MAXANI=renderer.capabilities.getMaxAnisotropy();

/* ---------- model loading (the player's own Meshy files + small CC0 fallbacks) ---------- */
const MODELS={};
function loadModels(list,sizes,done){const L=new THREE.GLTFLoader(),got={},TOT=list.reduce((a,k)=>a+(sizes[k]||1e6),0);let n=0;
 function prog(){const g=Object.values(got).reduce((a,b)=>a+b,0),f=Math.min(1,g/TOT);$('ldBar').style.width=(f*100).toFixed(1)+'%';$('ldPct').textContent=Math.floor(f*100)+'%';$('ldMb').textContent=(g/1048576).toFixed(1)+' / '+(TOT/1048576).toFixed(1)+' MB'}
 async function stream(url,k){const r=await fetch(url);if(!r.ok)throw 0;if(!r.body||!r.body.getReader){const b=await r.arrayBuffer();got[k]=sizes[k]||b.byteLength;prog();return b}
  const rd=r.body.getReader(),parts=[];got[k]=0;for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);got[k]+=value.length;prog()}return await new Blob(parts).arrayBuffer()}
 const one=k=>(ASSET_URL(k)?stream(ASSET_URL(k),k):stream(JSON_URL(k),k).then(b=>{const j=JSON.parse(new TextDecoder().decode(b));return Uint8Array.from(atob(j.glb),c=>c.charCodeAt(0)).buffer}))
  .then(bin=>new Promise(res=>L.parse(bin,'',g=>{MODELS[k]=g;res()},()=>res()))).catch(()=>{}).then(()=>{n++;if(n===list.length)done()});
 list.forEach(one)}

/* ---------- characters ---------- */
function holder(){const bot=new THREE.Group(),rig=new THREE.Group();rig.position.y=1;bot.add(rig);return {bot,rig}}
function play(p,n,fade=.15,ts=1){if(!p.acts||!p.acts[n])return;const a=p.acts[n];a.timeScale=ts;if(p.cur===n)return;a.reset().setEffectiveWeight(1).fadeIn(fade).play();if(p.cur&&p.acts[p.cur])p.acts[p.cur].fadeOut(fade);p.cur=n}
function skinBox(m){const b=new THREE.Box3(),v=new THREE.Vector3(),n=m.geometry.attributes.position.count;
 for(let i=0;i<n;i+=3){v.fromBufferAttribute(m.geometry.attributes.position,i);if(m.isSkinnedMesh)m.boneTransform(i,v);v.applyMatrix4(m.matrixWorld);b.expandByPoint(v)}return b}
function lockYaw(g,name){const c=g&&g.animations.find(c=>c.name===name);if(!c)return;c.tracks.forEach(t=>{if(!/Hips\.quaternion$/.test(t.name))return;const v=t.values,q=new THREE.Quaternion(),q0=new THREE.Quaternion().fromArray(v,0),e=new THREE.Euler(0,0,0,'YXZ'),e0=new THREE.Euler().setFromQuaternion(q0,'YXZ');
 for(let i=0;i<v.length;i+=4){q.fromArray(v,i);e.setFromQuaternion(q,'YXZ');e.y=e0.y;q.setFromEuler(e);q.toArray(v,i)}})}
/* the player's Meshy character: only its container sets the size and facing (0 = back to the camera); root motion is pinned so it moves in place */
function rigHero(p,g,once=[],tall=2.35,face=Math.PI,cloneIt=false){const sc=cloneIt&&THREE.SkeletonUtils?THREE.SkeletonUtils.clone(g.scene):g.scene;sc.updateMatrixWorld(true);let sk=null;
 sc.traverse(m=>{if(m.isSkinnedMesh&&!sk)sk=m;if(m.isMesh){m.castShadow=true;m.frustumCulled=false;[m.material.map,m.material.normalMap].forEach(t=>{if(t)t.anisotropy=MAXANI})}});
 if(!g.pinned){g.pinned=1;g.animations.forEach(c=>c.tracks.forEach(t=>{if(/Hips\.position$/.test(t.name)){const v=t.values,x0=v[0],z0=v[2];for(let i=0;i<v.length;i+=3){v[i]=x0;v[i+2]=z0}}}))}
 if(!g.hbox){g.hbox=skinBox(sk)}const b=g.hbox,H=b.max.y-b.min.y;
 const wrap=new THREE.Group();wrap.add(sc);wrap.rotation.y=face;const k=tall/H;wrap.scale.setScalar(k);wrap.position.y=-1-b.min.y*k;p.rig.add(wrap);p.wrap=wrap;p.sc=sc;
 p.mixer=new THREE.AnimationMixer(sc);p.acts={};g.animations.forEach(a=>p.acts[a.name]=p.mixer.clipAction(a));
 once.forEach(n=>{const a=p.acts[n];if(a){a.setLoop(THREE.LoopOnce);a.clampWhenFinished=true}});p.cur=null;return p}
/* the player's Meshy props: scaled to a width, centred, standing on y=0 */
function propObj(key,width,shadow=true){const src=MODELS[key];if(!src.info){const bx=new THREE.Box3().setFromObject(src.scene),sz=bx.getSize(new THREE.Vector3()),c=bx.getCenter(new THREE.Vector3());src.info={sz,c,min:bx.min}}
 const I=src.info,k=width/I.sz.x,o=src.scene.clone(true);o.traverse(m=>{if(m.isMesh){m.castShadow=shadow;m.receiveShadow=shadow}});
 o.scale.setScalar(k);o.position.set(-I.c.x*k,-I.min.y*k,-I.c.z*k);const g=new THREE.Group();g.add(o);g.userData.h=I.sz.y*k;g.userData.dz=I.sz.z*k;g.userData.w=width;return g}
function propH(key,h,shadow=true){const src=MODELS[key];const g=propObj(key,1,shadow),k=h/g.userData.h;g.scale.setScalar(k);g.userData.w=k;g.userData.dz*=k;g.userData.h=h;return g}

/* far copies swap to the lighter mesh with the very same material; near ones keep full detail */
const EMPTY_G=new THREE.BufferGeometry();let LOD_FAR=160;
function setupLod(near){Object.keys(MODELS).forEach(k=>{if(!/_lo$/.test(k))return;const hk=k.slice(0,-3);if(!MODELS[hk])return;let hi=null,lo=null;
 MODELS[hk].scene.traverse(m=>{if(m.isMesh&&!hi)hi=m.geometry});MODELS[k].scene.traverse(m=>{if(m.isMesh&&!lo)lo=m.geometry});
 if(hi&&lo){hi.userData.lo=lo;lo.userData.hi=hi;hi.userData.near=(near&&near[hk])||30}})}
let lodTick=0;const _cp=new THREE.Vector3();
function updLod(){if((lodTick++)%3)return;_cp.copy(camera.position);const f2=LOD_FAR*LOD_FAR;
 scene.traverse(m=>{if(!m.isMesh)return;const g=m.geometry,hi=g.userData.hi||m.userData.hiG||g;if(!hi.userData.lo)return;
  const e=m.matrixWorld.elements,dx=e[12]-_cp.x,dy=e[13]-_cp.y,dz=e[14]-_cp.z,d2=dx*dx+dy*dy+dz*dz,nn=hi.userData.near;
  const want=d2>f2?EMPTY_G:d2>nn*nn?hi.userData.lo:hi;if(want===EMPTY_G)m.userData.hiG=hi;if(g!==want)m.geometry=want})}

/* ---------- particles (pooled) ---------- */
const PPOOL=[],parts=[];for(let i=0;i<160;i++){const p=mesh(G.sph,new THREE.MeshBasicMaterial({transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}),.07,.07,.07,0,0,0,false);p.visible=false;p.userData={v:new THREE.Vector3(),life:0,g:12};scene.add(p);PPOOL.push(p)}let ppI=0;
function burst(pos,color,n=14,spd=5,g=12){for(let i=0;i<n;i++){const p=PPOOL[ppI=(ppI+1)%PPOOL.length];if(!p.visible)parts.push(p);p.visible=true;p.position.copy(pos);p.material.color.set(color);p.userData.v.set(R(-spd,spd),R(1,spd*1.4),R(-spd,spd));p.userData.life=R(.4,.8);p.userData.g=g}}
function updParts(dt,mvz=0){for(let i=parts.length-1;i>=0;i--){const p=parts[i],u=p.userData;u.life-=dt;p.position.addScaledVector(u.v,dt);u.v.y-=u.g*dt;p.position.z+=mvz;p.material.opacity=Math.max(0,u.life*1.6);if(u.life<=0){p.visible=false;parts.splice(i,1)}}}
function clearParts(){parts.forEach(p=>p.visible=false);parts.length=0}

/* ---------- settings, audio ---------- */
const SET={mus:.55,sfx:.8,q:'high'};try{Object.assign(SET,JSON.parse(localStorage.getItem('kacakSet')||'{}'))}catch(e){}
function saveSet(){try{localStorage.setItem('kacakSet',JSON.stringify(SET))}catch(e){}}
let ac=null,sfxG=null,musG=null,musLP=null,noiseBuf=null;
function applyVol(){if(sfxG)sfxG.gain.value=SET.sfx;if(musG)musG.gain.value=SET.mus*.55}
function audioInit(){if(!ac){try{ac=new (window.AudioContext||window.webkitAudioContext)();sfxG=ac.createGain();musG=ac.createGain();sfxG.connect(ac.destination);musG.connect(ac.destination);
  musLP=ac.createBiquadFilter();musLP.type='lowpass';musLP.frequency.value=700;musLP.connect(musG);
  noiseBuf=ac.createBuffer(1,ac.sampleRate*.5,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;applyVol()}catch(e){ac=null}}
 ac&&ac.resume&&ac.resume()}
addEventListener('pointerdown',audioInit,{once:true});addEventListener('keydown',audioInit,{once:true});
function tone(t,f,d,type,v,dest,to){const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(dest);o.start(t);o.stop(t+d+.02)}
function hiss(t,d,v,hp,dest){const s=ac.createBufferSource();s.buffer=noiseBuf;const f=ac.createBiquadFilter();f.type='highpass';f.frequency.value=hp;const g=ac.createGain();g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(f).connect(g).connect(dest||musG);s.start(t);s.stop(t+d+.02)}
function beep(f,d,type='sine',v=.12,to,delay=0){if(!ac||!sfxG)return;tone(ac.currentTime+delay,f,d,type,v,sfxG,to)}
function noise(d,v,hp,delay=0){if(!ac||!sfxG)return;hiss(ac.currentTime+delay,d,v,hp,sfxG)}
/* music: a small synth loop; each game passes its own chords and tempo */
const MUS={prog:[[57,60,64],[53,57,60],[48,52,55],[55,59,62]],bpm:112,on:()=>false,quiet:()=>false};let mStep=0,mNext=0;const mtof=m=>440*Math.pow(2,(m-69)/12);
setInterval(()=>{if(!ac||ac.state!=='running'||SET.mus<=0||MUS.quiet())return;const spb=60/MUS.bpm/4,now=ac.currentTime;if(mNext<now)mNext=now+.05;
 while(mNext<now+.2){const st=mStep%16,ch=MUS.prog[Math.floor(mStep/16)%MUS.prog.length],t=mNext,on=MUS.on();
  if(st%4===0)tone(t,140,.25,'sine',on?.55:.35,musG,42);if(on&&(st===4||st===12))hiss(t,.14,.16,1400);if(st%2===1)hiss(t,.04,on?.05:.025,7000);
  if(st%2===0)tone(t,mtof(ch[0]-24),.2,'sawtooth',.12,musLP);if(on?st%2===0:st%4===0)tone(t,mtof(ch[(st>>1)%3]+12),.14,'triangle',.05,musG);mStep++;mNext+=spb}},40);
let combo=0,comboT=0;
const SFX={coin:()=>{const n=performance.now();combo=n-comboT<450?Math.min(combo+1,12):0;comboT=n;const k=Math.pow(2,combo/12);beep(988*k,.08,'square',.04);beep(1319*k,.12,'square',.04,0,.06)},
 jump:()=>beep(320,.18,'sine',.12,640),land:()=>beep(110,.09,'sine',.1,60),pow:()=>[523,659,784,1047].forEach((f,i)=>beep(f,.12,'triangle',.09,0,i*.07)),
 level:()=>[523,659,784,1047,1319].forEach((f,i)=>beep(f,.18,'triangle',.11,0,i*.08)),crash:()=>{beep(180,.5,'sawtooth',.18,40);beep(90,.6,'square',.1,30);noise(.4,.25,300)},
 bump:()=>beep(140,.18,'square',.12,70),whistle:()=>{for(let i=0;i<2;i++){beep(2900,.18,'sine',.09,3100,i*.24);beep(2950,.18,'square',.02,0,i*.24)}},
 ok:()=>{beep(660,.1,'triangle',.1);beep(990,.16,'triangle',.1,0,.09)},no:()=>{beep(220,.18,'square',.08);beep(180,.22,'square',.08,0,.16)},
 cash:()=>{beep(1568,.06,'square',.05);beep(2093,.18,'square',.05,0,.06);noise(.08,.05,6000,.02)},click:()=>beep(900,.04,'square',.04),whoosh:()=>noise(.35,.18,900)};
function toast(txt,color='#fff7f0'){const el=$('toast');el.textContent=txt;el.style.color=color;el.classList.remove('go');void el.offsetWidth;el.classList.add('go')}

/* ---------- settings panel ---------- */
function openSet(){audioInit();$('volMus').value=Math.round(SET.mus*100);$('volSfx').value=Math.round(SET.sfx*100);showVals();$('qHigh').classList.toggle('on',SET.q!=='low');$('qLow').classList.toggle('on',SET.q==='low');$('settings').classList.remove('hide')}
function showVals(){$('volMusV').textContent=$('volMus').value;$('volSfxV').textContent=$('volSfx').value}
function bindSettings(onQ){$('volMus').oninput=e=>{SET.mus=e.target.value/100;applyVol();showVals();saveSet()};$('volSfx').oninput=e=>{SET.sfx=e.target.value/100;applyVol();showVals();saveSet()};$('volSfx').onchange=()=>SFX.coin();
 $('qHigh').onclick=()=>{SET.q='high';saveSet();applyQ();openSet()};$('qLow').onclick=()=>{SET.q='low';saveSet();applyQ();openSet()};$('setClose').onclick=()=>$('settings').classList.add('hide');window._onQ=onQ}
function applyQ(){const low=SET.q==='low';curPR=0;renderer.setPixelRatio(low?1:Math.min(devicePixelRatio,1.5));sun.castShadow=!low;resize();window._onQ&&_onQ(low)}
let camBase={y:4.3,z:7.6,fov:62};
function resize(){const w=innerWidth,h=innerHeight,a=w/h;renderer.setSize(w,h);composer&&composer.setSize(w,h);window.onResize&&onResize(a);camera.aspect=a;camera.updateProjectionMatrix()}
addEventListener('resize',resize);
function render(){updLod();composer&&SET.q!=='low'?composer.render():renderer.render(scene,camera)}
/* frame-rate guard: resolution steps down a little when frames run slow, and back up when there is room */
let fpsAcc=0,fpsN=0,curPR=0;
function adaptRes(rawDt){if(SET.q==='low')return;fpsAcc+=rawDt;fpsN++;if(fpsN<90)return;const avg=fpsAcc/fpsN;fpsAcc=0;fpsN=0;const max=Math.min(devicePixelRatio,1.5);if(!curPR)curPR=max;
 const n=avg>.024?Math.max(1,curPR-.15):avg<.0145?Math.min(max,curPR+.1):curPR;if(Math.abs(n-curPR)>.01){curPR=n;renderer.setPixelRatio(n);resize()}}

/* ---------- keys (shared by every Temelli game) and gold wallets ---------- */
let keys=15;try{const v=localStorage.getItem('kacakKeys');if(v!==null)keys=+v||0}catch(e){}
function saveKeys(){try{localStorage.setItem('kacakKeys',keys)}catch(e){}document.querySelectorAll('.kyN').forEach(e=>e.textContent=keys)}
function store(k,d){try{const v=localStorage.getItem(k);return v===null?d:JSON.parse(v)}catch(e){return d}}
function keep(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
/* continue panel: 7 seconds to spend a key */
const CONT={on:false,end:0,yes:null,no:null};
function askContinue(yes,no){if(keys<1){no();return}CONT.on=true;CONT.end=performance.now()+7000;CONT.yes=yes;CONT.no=no;$('contK').textContent='Anahtarın: '+keys;$('cont').classList.remove('hide');$('contBtn').focus()}
function contTick(){if(!CONT.on)return;const t=Math.max(0,(CONT.end-performance.now())/1000);$('contN').textContent=Math.ceil(t);$('contRing').style.setProperty('--p',(t/7*100)+'%');if(t<=0)contNo()}
function contYes(){if(!CONT.on||keys<1)return;CONT.on=false;keys--;saveKeys();$('cont').classList.add('hide');SFX.pow();CONT.yes()}
function contNo(){if(!CONT.on)return;CONT.on=false;$('cont').classList.add('hide');CONT.no()}
function contReset(){CONT.on=false;$('cont').classList.add('hide')}
setInterval(contTick,100);
function bindCont(){$('contBtn').onclick=contYes;$('contNo').onclick=contNo}

/* swipe + key input helper */
function swipes(cb){let ts=null;addEventListener('touchstart',e=>{const p=e.touches[0];ts={x:p.clientX,y:p.clientY}},{passive:true});
 addEventListener('touchmove',e=>{if(!ts)return;const p=e.touches[0],dx=p.clientX-ts.x,dy=p.clientY-ts.y;if(Math.max(Math.abs(dx),Math.abs(dy))<26)return;ts={x:p.clientX,y:p.clientY};
  if(Math.abs(dx)>Math.abs(dy))cb(dx>0?'right':'left');else cb(dy<0?'up':'down')},{passive:true});addEventListener('touchend',()=>{ts=null})}
