import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';

const $=id=>document.getElementById(id);
const ui={start:$('start'),hud:$('hud'),reticle:$('reticle'),prompt:$('prompt'),toolbar:$('toolbar'),toast:$('toast')};
const state={started:false,paused:true,dead:false,flash:true,battery:100,items:new Set(),notes:new Set(),objective:0,doorOpen:false,generatorOn:false,keys:new Set(),move:{x:0,z:0},running:false,velocityY:0,yaw:0,pitch:0,lookPointer:null,lastX:0,lastY:0,toastTimer:0,elapsed:0};
const scene=new THREE.Scene();scene.background=new THREE.Color(0x111a22);scene.fog=new THREE.FogExp2(0x111a22,.026);
const camera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.08,100);
camera.position.set(0,1.72,8);scene.add(camera);
const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;$('game').appendChild(renderer.domElement);
const hemi=new THREE.HemisphereLight(0x8ca6c0,0x15120f,.45);scene.add(hemi);
const moon=new THREE.DirectionalLight(0x9ab8d5,.55);moon.position.set(-12,18,8);moon.castShadow=true;moon.shadow.mapSize.set(1024,1024);scene.add(moon);
const flashlight=new THREE.SpotLight(0xe4f0ff,36,23,Math.PI/7,.38,1.5);flashlight.position.set(0,0,0);flashlight.target.position.set(0,0,-1);camera.add(flashlight,flashlight.target);
const ambientLamp=new THREE.PointLight(0xffa45d,1.4,8);ambientLamp.position.set(-4,2.7,-8);scene.add(ambientLamp);
const mats={concrete:new THREE.MeshStandardMaterial({color:0x62686a,roughness:.95}),dark:new THREE.MeshStandardMaterial({color:0x252b2e,roughness:.92}),floor:new THREE.MeshStandardMaterial({color:0x4a4841,roughness:.96}),wood:new THREE.MeshStandardMaterial({color:0x49352a,roughness:.88}),metal:new THREE.MeshStandardMaterial({color:0x4a555b,metalness:.65,roughness:.42}),glass:new THREE.MeshStandardMaterial({color:0x243b48,metalness:.2,roughness:.3}),yellow:new THREE.MeshStandardMaterial({color:0xd19a48,emissive:0x3c1d05,roughness:.7}),paper:new THREE.MeshStandardMaterial({color:0xd9d0b6,roughness:1}),red:new THREE.MeshStandardMaterial({color:0x792e2a,roughness:.9})};
const colliders=[],interactables=[],flickers=[],decor=[];
function box(w,h,d,x,y,z,mat,collide=true){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);if(collide)colliders.push({x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2,y1:y-h/2,y2:y+h/2});return m;}
function addLight(x,y,z,color,intensity,dist){const l=new THREE.PointLight(color,intensity,dist,2);l.position.set(x,y,z);scene.add(l);return l;}
function labelCanvas(text,color='#d9e7ef'){const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');x.fillStyle='#111a22';x.fillRect(0,0,512,128);x.font='bold 34px sans-serif';x.fillStyle=color;x.textAlign='center';x.textBaseline='middle';x.fillText(text,256,64);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({map:t});}
function sign(text,x,y,z){const m=new THREE.Mesh(new THREE.PlaneGeometry(2.4,.6),labelCanvas(text));m.position.set(x,y,z);scene.add(m);return m;}
function makeRoom(){
 // Main concrete floor and outer shell
 box(26,.35,30,0,-.2,-4,mats.floor,false);
 box(26,.35,.5,0,3.2,-19,mats.concrete);box(.5,3.2,30,-13,1.4,-4,mats.concrete);box(.5,3.2,30,13,1.4,-4,mats.concrete);
 box(26,.35,.5,0,3.2,11,mats.concrete);
 // Main hall corridor and room dividers; doors have gaps for passage.
 box(.5,3.2,8.4,-5,1.4,-14.3,mats.concrete);box(.5,3.2,4.4,-5,1.4,-5.7,mats.concrete);box(.5,3.2,4.4,5,1.4,-16.3,mats.concrete);box(.5,3.2,8.4,5,1.4,-7.7,mats.concrete);
 box(10,3.2,.45,-8,1.4,-5,mats.concrete);box(10,3.2,.45,8,1.4,-5,mats.concrete);
 // Reception desk
 box(4.4,1.15,1.2,0,.58,4,mats.wood);box(4.5,.1,1.3,0,1.2,4,mats.metal);
 box(.12,1.2,.12,-1.7,1.9,-8,mats.metal,false);box(.12,1.2,.12,1.7,1.9,-8,mats.metal,false);
 // Ceiling beams, exposed pipes
 for(let x=-11;x<=11;x+=4)box(.18,.22,29,x,2.95,-4,mats.dark,false);
 for(let z=-17;z<9;z+=5){const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,25,8),mats.metal);pipe.rotation.z=Math.PI/2;pipe.position.set(0,2.72,z);scene.add(pipe);}
 // Doors
 const doorA=box(2.1,2.65,.18,0,1.25,-18.68,mats.wood,false);doorA.userData.kind='exitDoor';
 const doorB=box(.18,2.5,2.2,-5,1.25,-9,mats.wood,false);doorB.userData.kind='officeDoor';
 const doorC=box(.18,2.5,2.2,5,1.25,-13,mats.metal,false);doorC.userData.kind='generatorDoor';
 // Windows and grime panels
 for(let x=-10;x<=10;x+=5){const win=box(2,1.3,.12,x,2,-18.7,mats.glass,false);win.material=new THREE.MeshStandardMaterial({color:0x1b2b35,roughness:.3,metalness:.2,emissive:0x101a22});}
 sign('РЕСЕПШЕН',0,2.45,3.35);sign('СЛУЖЕБНОЕ ПОМЕЩЕНИЕ',-9,2.4,-7);sign('ЭЛЕКТРОЩИТОВАЯ',10,2.4,-13);
 // reception clutter
 for(let i=0;i<5;i++){const book=box(.3,.08,.5,-1.5+i*.62,1.29,4,mats.paper,false);book.rotation.y=(i%2)*.08;}
 const monitor=box(1.1,.7,.14,0,1.7,3.55,mats.dark,false);box(1,.55,.04,0,1.72,3.46,new THREE.MeshBasicMaterial({color:0x07121b}),false);
 // Hall ceiling lights
 for(const [x,z] of [[-8,-10],[0,-10],[8,-10],[-8,2],[8,2],[0,-3]]){box(1.5,.12,.4,x,2.88,z,mats.metal,false);const l=addLight(x,2.7,z,0xffd5a0,.42,8);flickers.push({light:l,base:.42,phase:Math.random()*8});}
 // Office shelves, papers, desk
 box(3.2,1.2,.45,-10,1.6,-14,mats.wood);box(2.4,.8,1.1,-9, .4,-8,mats.wood);
 for(let i=0;i<7;i++)box(.15,.55,.22,-11.2+i*.38,1.45,-13.68,i%2?mats.red:mats.paper,false);
 // Generator room and machine
 const gen=box(3.3,2.3,2.3,10,1.15,-16,mats.metal);gen.userData.kind='generator';
 box(3.6,.15,2.6,10,.12,-16,mats.dark);for(let i=0;i<4;i++){const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,1.4,8),mats.metal);pipe.rotation.z=Math.PI/2;pipe.position.set(8.2+i*.55,2.45,-15.1);scene.add(pipe);}
 const genLamp=addLight(10,2.5,-16,0x9c2020,.3,5);flickers.push({light:genLamp,base:.3,phase:2});
 // Exterior approach
 box(36,.4,20,0,-.3,18,new THREE.MeshStandardMaterial({color:0x252d31,roughness:1}),false);
 for(let x=-14;x<=14;x+=4){const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.16,.24,3,7),mats.wood);trunk.position.set(x,1,25+(x%3));scene.add(trunk);const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1.5,1),new THREE.MeshStandardMaterial({color:0x172b24,roughness:1}));crown.position.set(x,3.3,25+(x%3));scene.add(crown);}
 const lamp=addLight(-7,4,14,0xffa65e,1.2,12);box(.12,4,.12,-7,2,14,mats.metal,false);
 // Rain particles (low count)
 const rainGeo=new THREE.BufferGeometry(),rainN=240,arr=new Float32Array(rainN*3);for(let i=0;i<rainN;i++){arr[i*3]=(Math.random()-.5)*36;arr[i*3+1]=Math.random()*13;arr[i*3+2]=(Math.random()-.5)*40;}rainGeo.setAttribute('position',new THREE.BufferAttribute(arr,3));const rain=new THREE.Points(rainGeo,new THREE.PointsMaterial({color:0x9dbbd1,size:.035,transparent:true,opacity:.38}));scene.add(rain);decor.push({rain,rainGeo,arr});
 return {doorA,doorB,doorC,gen,genLamp};
}
const world=makeRoom();
function interact(obj,kind,title,desc,action){interactables.push({obj,kind,title,desc,action});obj.userData.interactable=true;}
const keyObj=new THREE.Mesh(new THREE.TorusGeometry(.18,.055,7,14),mats.yellow);keyObj.position.set(-1.6,1.38,3.55);keyObj.rotation.x=Math.PI/2;scene.add(keyObj);interact(keyObj,'item','Маленький латунный ключ','Ключ от служебного помещения.',()=>{state.items.add('Ключ от служебной');state.keys.add('office');keyObj.visible=false;toast('Подобран ключ от служебного помещения');updateInventory();});
const fuse=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.6,10),new THREE.MeshStandardMaterial({color:0x9fb8c8,metalness:.7,roughness:.25}));fuse.rotation.z=Math.PI/2;fuse.position.set(2.05,1.52,3.45);scene.add(fuse);interact(fuse,'item','Запасной предохранитель','Подходит к старому генератору.',()=>{state.items.add('Предохранитель');fuse.visible=false;updateInventory();toast('Найден предохранитель');});
const battery=new THREE.Mesh(new THREE.BoxGeometry(.4,.55,.22),new THREE.MeshStandardMaterial({color:0x4e8d55,roughness:.7}));battery.position.set(1.6,1.42,3.4);scene.add(battery);interact(battery,'item','Батарейка','Зарядит фонарь на 35%.',()=>{state.battery=Math.min(100,state.battery+35);state.items.add('Батарейка');battery.visible=false;updateBattery();updateInventory();toast('Заряд фонаря восстановлен');});
const note=box(.55,.05,.75,-.7,1.28,3.7,mats.paper,false);note.rotation.y=-.2;interact(note,'note','Записка дежурного','Смена 14. Не включайте генератор после полуночи. Если свет в коридоре мигает три раза — не отвечайте на стук. Ключ от щитовой оставил в кабинете. Код на панели: 271.',()=>openNote('Записка дежурного','Смена 14. Не включайте генератор после полуночи. Если свет в коридоре мигает три раза — не отвечайте на стук. Ключ от щитовой оставил в кабинете. Код на панели: 271.'));
const photo=box(.45,.04,.55,-9,.85,-8.1,mats.paper,false);interact(photo,'note','Старая фотография','На обратной стороне написано: «Седьмая ночь — это не дата. Это время, когда он возвращается».',()=>openNote('Старая фотография','На обратной стороне написано: «Седьмая ночь — это не дата. Это время, когда он возвращается».'));
interact(world.doorB,'door','Дверь в служебное помещение','Нужен маленький латунный ключ.',()=>{if(state.keys.has('office')){world.doorB.rotation.y=Math.PI/2;world.doorB.position.z=-9.2;world.doorB.position.x=-4.85;state.objective=Math.max(state.objective,1);updateObjective();toast('Дверь открыта');}else toast('Заперто. Найди ключ на ресепшене.');});
interact(world.doorC,'door','Дверь электрощитовой','Дверь закрыта. Сначала найди предохранитель и записку с кодом.',()=>{if(state.items.has('Предохранитель')&&state.notes.has('Записка дежурного')){world.doorC.position.x=4.85;world.doorC.rotation.y=Math.PI/2;state.objective=2;updateObjective();toast('Электрощитовая открыта');}else toast('Не хватает предметов или информации.');});
interact(world.gen,'generator','Старый генератор','Панель запуска не отвечает.',()=>{if(state.items.has('Предохранитель')&&state.notes.has('Записка дежурного')){state.generatorOn=true;world.gen.material=new THREE.MeshStandardMaterial({color:0x36554a,metalness:.55,roughness:.4,emissive:0x102a1b});world.genLamp.color.set(0x59d98a);world.genLamp.intensity=2.2;hemi.intensity=.85;scene.fog.density=.018;state.objective=3;updateObjective();toast('Генератор запущен');setTimeout(()=>$('endModal').style.display='flex',1800);}else toast('Нужны предохранитель и записка с инструкцией.');});
function updateObjective(){const steps=['Найди ключ на ресепшене','Открой служебное помещение','Найди предохранитель и записку','Запусти генератор'];$('objective').textContent=steps[Math.min(state.objective,3)];$('subObjective').textContent=state.generatorOn?'Питание восстановлено':state.objective===0?'Исследуй ресепшен':state.objective===1?'Проверь служебное помещение':'Найди электрощитовую';}
function updateBattery(){$('batteryText').textContent=Math.round(state.battery)+'%';$('batteryBar').style.width=state.battery+'%';$('batteryBar').style.background=state.battery<20?'#df6e60':'#a9d8ff';}
function updateInventory(){$('inventoryCount').textContent='Предметы: '+state.items.size+'/4';$('inventory').innerHTML='';for(const item of state.items){const el=document.createElement('span');el.className='item';el.textContent=item;$('inventory').appendChild(el);}if(!state.items.size)$('inventory').textContent='Пока пусто';}
function toast(text){ui.toast.textContent=text;ui.toast.classList.add('show');clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>ui.toast.classList.remove('show'),2100);}
function openNote(title,body){state.notes.add(title);if(title==='Записка дежурного')spawnWatcher();$('noteTitle').textContent=title;$('noteBody').textContent=body;$('noteModal').style.display='flex';updateObjective();updateInventory();setPaused(true);}
function setPaused(v){state.paused=v;document.exitPointerLock?.();if(v){ui.prompt.style.display='none';}else if(!('ontouchstart'in window))renderer.domElement.requestPointerLock?.();}
function closeModal(id){$(id).style.display='none';if(state.started)setPaused(false);}
$('startBtn').addEventListener('click',()=>{state.started=true;state.paused=false;ui.start.style.display='none';ui.hud.style.display='flex';ui.reticle.style.display='block';ui.toolbar.style.display='flex';if(screen.orientation?.lock)screen.orientation.lock('landscape').catch(()=>{});if(!('ontouchstart'in window))renderer.domElement.requestPointerLock?.();toast('Исследуй здание. Наведи прицел на предмет и нажми действие.');});
$('closeNote').onclick=()=>closeModal('noteModal');$('closeBag').onclick=()=>closeModal('bagModal');$('resumeBtn').onclick=()=>closeModal('pauseModal');$('endClose').onclick=()=>closeModal('endModal');$('bagBtn').onclick=()=>{$('bagModal').style.display='flex';setPaused(true);};$('pauseBtn').onclick=()=>{$('pauseModal').style.display='flex';setPaused(true);};$('restartBtn').onclick=()=>location.reload();
$('flashBtn').onclick=()=>{state.flash=!state.flash;flashlight.visible=state.flash&&state.battery>0;toast(state.flash?'Фонарик включён':'Фонарик выключен');};$('runBtn').onclick=()=>state.running=!state.running;$('jumpBtn').onclick=()=>{if(Math.abs(state.velocityY)<.01)state.velocityY=5.1;};$('useBtn').onclick=()=>useTarget();
const ray=new THREE.Raycaster();let current=null;
let watcher=null,watcherTimer=0;
function spawnWatcher(){
 if(!watcher){
  watcher=new THREE.Group();
  const cloak=new THREE.Mesh(new THREE.ConeGeometry(.52,1.75,7),new THREE.MeshStandardMaterial({color:0x05080b,roughness:1,transparent:true,opacity:.94}));
  cloak.position.y=.95;watcher.add(cloak);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.27,10,8),new THREE.MeshStandardMaterial({color:0x030507,roughness:1}));
  head.position.y=2.05;watcher.add(head);
  const eyeMat=new THREE.MeshBasicMaterial({color:0x9bb7c8});
  for(const x of [-.105,.105]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.035,6,6),eyeMat);eye.position.set(x,2.08,-.235);watcher.add(eye);}
  watcher.position.set(0,0,-15.7);scene.add(watcher);
 }
 watcher.visible=true;watcherTimer=performance.now()+2400;toast('За дверью кто-то стоит…');
}

function findTarget(){ray.setFromCamera(new THREE.Vector2(0,0),camera);const hits=ray.intersectObjects(interactables.map(x=>x.obj),true);current=null;if(hits.length&&hits[0].distance<3.2){current=interactables.find(x=>x.obj===hits[0].object||x.obj===hits[0].object.parent);if(current){ui.prompt.textContent='E · '+current.title;ui.prompt.style.display='block';return;}}ui.prompt.style.display='none';}
function useTarget(){if(current&&!state.paused)current.action();}
window.addEventListener('keydown',e=>{if(e.code==='KeyW'||e.code==='ArrowUp')state.move.z=-1;if(e.code==='KeyS'||e.code==='ArrowDown')state.move.z=1;if(e.code==='KeyA'||e.code==='ArrowLeft')state.move.x=-1;if(e.code==='KeyD'||e.code==='ArrowRight')state.move.x=1;if(e.code==='ShiftLeft')state.running=true;if(e.code==='KeyE')useTarget();if(e.code==='KeyF')$('flashBtn').click();if(e.code==='Space'&&Math.abs(state.velocityY)<.01)state.velocityY=5.1;if(e.code==='Escape'&&state.started&&!state.paused){$('pauseModal').style.display='flex';setPaused(true);}});
window.addEventListener('keyup',e=>{if(['KeyW','ArrowUp','KeyS','ArrowDown'].includes(e.code))state.move.z=0;if(['KeyA','ArrowLeft','KeyD','ArrowRight'].includes(e.code))state.move.x=0;if(e.code==='ShiftLeft')state.running=false;});
renderer.domElement.addEventListener('mousemove',e=>{if(document.pointerLockElement===renderer.domElement&&!state.paused){state.yaw-=e.movementX*.0022;state.pitch=Math.max(-1.15,Math.min(1.15,state.pitch-e.movementY*.0018));}});
let joyActive=false,joyId=null;const joy=$('joy'),knob=$('knob');function joyMove(e){const r=joy.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.hypot(dx,dy),max=38,k=Math.min(1,max/Math.max(1,len)),x=dx*k,y=dy*k;knob.style.transform='translate('+x+'px,'+y+'px)';state.move.x=x/max;state.move.z=y/max;}
joy.addEventListener('pointerdown',e=>{joyActive=true;joyId=e.pointerId;joy.setPointerCapture(joyId);joyMove(e);});joy.addEventListener('pointermove',e=>{if(joyActive&&e.pointerId===joyId)joyMove(e);});function joyEnd(){joyActive=false;state.move.x=0;state.move.z=0;knob.style.transform='';}joy.addEventListener('pointerup',joyEnd);joy.addEventListener('pointercancel',joyEnd);
const look=$('lookZone');look.addEventListener('pointerdown',e=>{state.lookPointer=e.pointerId;state.lastX=e.clientX;state.lastY=e.clientY;look.setPointerCapture(e.pointerId);});look.addEventListener('pointermove',e=>{if(state.lookPointer!==e.pointerId||state.paused)return;state.yaw-=(e.clientX-state.lastX)*.006;state.pitch=Math.max(-1.15,Math.min(1.15,state.pitch-(e.clientY-state.lastY)*.005));state.lastX=e.clientX;state.lastY=e.clientY;});const lookEnd=()=>state.lookPointer=null;look.addEventListener('pointerup',lookEnd);look.addEventListener('pointercancel',lookEnd);
function blocked(x,z){const radius=.32;return colliders.some(c=>c.y2>0&&x+radius>c.x1&&x-radius<c.x2&&z+radius>c.z1&&z-radius<c.z2);}
function move(dt){const f=state.move.z,s=state.move.x,mag=Math.min(1,Math.hypot(f,s));if(mag<.05)return;const speed=state.running?4.7:2.75,dx=(Math.sin(state.yaw)*(-f)+Math.cos(state.yaw)*s)*speed*dt,dz=(-Math.cos(state.yaw)*(-f)+Math.sin(state.yaw)*s)*speed*dt;const nx=camera.position.x+dx,nz=camera.position.z+dz;if(!blocked(nx,camera.position.z))camera.position.x=nx;if(!blocked(camera.position.x,nz))camera.position.z=nz;}
let last=performance.now(),frame=0;function animate(now){requestAnimationFrame(animate);if(watcher&&watcher.visible&&now>watcherTimer)watcher.visible=false;const dt=Math.min(.04,(now-last)/1000);last=now;if(state.started&&!state.paused){state.elapsed+=dt;move(dt);camera.rotation.order='YXZ';camera.rotation.y=state.yaw;camera.rotation.x=state.pitch;state.battery=Math.max(0,state.battery-(state.flash?.055:0)*dt);if(state.battery===0&&state.flash){state.flash=false;flashlight.visible=false;toast('Батарея фонаря разряжена');}flashlight.visible=state.flash&&state.battery>0;updateBattery();for(const f of flickers){f.phase+=dt;f.light.intensity=f.base*(.82+Math.sin(f.phase*7)*.09+(Math.random()>.996?.6:0));}for(const d of decor){const p=d.arr;for(let i=0;i<p.length;i+=3){p[i+1]-=dt*8;if(p[i+1]<0){p[i+1]=12;p[i]=(Math.random()-.5)*36;p[i+2]=(Math.random()-.5)*40;}}d.rainGeo.attributes.position.needsUpdate=true;}findTarget();if(frame++%45===0)$('subObjective').textContent=(state.objective===0?'Исследуй ресепшен':state.objective===1?'Проверь служебное помещение':state.objective===2?'Найди электрощитовую':'Питание восстановлено')+' · '+String(1+Math.floor(state.elapsed/60)).padStart(2,'0')+':'+String(Math.floor(state.elapsed%60)).padStart(2,'0');}
 renderer.render(scene,camera);}
requestAnimationFrame(animate);
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);});
updateBattery();updateInventory();updateObjective();
