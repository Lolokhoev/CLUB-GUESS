import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';

const root = document.querySelector('#game');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ca89c);
scene.fog = new THREE.FogExp2(0x9ca89c, 0.0085);

const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.1, 260);
camera.position.set(0, 2.2, 7);

const renderer = new THREE.WebGLRenderer({antialias:false, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.35));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
root.appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight(0xdce5df, 0x665342, 2.1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe2b4, 2.2);
sun.position.set(-32, 48, 25);
scene.add(sun);

const mat = (color, roughness=1) => new THREE.MeshStandardMaterial({color, roughness});
const mats = {
  ground:mat(0x8b8067), stone:mat(0x8d887a), stone2:mat(0xaaa18d), roof:mat(0x62584a),
  wood:mat(0x594634), darkWood:mat(0x30271f), plaster:mat(0xb5a98f), cloth:mat(0x3f4540),
  grass:mat(0x59684c), path:mat(0x9c8b6d), water:mat(0x547b80), skin:mat(0x9a7359),
  white:mat(0xd8d0bb), black:mat(0x292925), gold:mat(0xb08a52)
};
const boxGeo = new THREE.BoxGeometry(1,1,1);
const sphereGeo = new THREE.SphereGeometry(1,10,8);
const cylGeo = new THREE.CylinderGeometry(.5,.55,1,8);
const world = new THREE.Group(); scene.add(world);
const colliders = [];
const interactables = [];
const temp = new THREE.Vector3();

function box(parent, x,y,z, sx,sy,sz, material, cast=false) {
  const mesh = new THREE.Mesh(boxGeo, material);
  mesh.position.set(x,y,z); mesh.scale.set(sx,sy,sz);
  mesh.castShadow = cast; mesh.receiveShadow = false; parent.add(mesh);
  return mesh;
}
function addCollider(x,z,w,d) { colliders.push({x,z,w,d}); }
function building(x,z,w,d,h=3.1, tone=false) {
  const g = new THREE.Group(); g.position.set(x,0,z); world.add(g);
  const wallMat = tone ? mats.stone2 : mats.stone;
  box(g,0,h/2,0,w,h,d,wallMat);
  box(g,0,h+0.12,0,w+0.22,.25,d+0.22,mats.wood);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w,d)*.78,1.35,4),mats.roof);
  roof.position.y=h+.82; roof.rotation.y=Math.PI/4; roof.scale.set(1,.7,1); g.add(roof);
  // recessed dark doorway and lintel
  box(g,0,.85,d/2+.012,.92,1.7,.06,mats.darkWood);
  box(g,0,1.73,d/2+.05,1.15,.16,.12,mats.wood);
  // small windows
  for(const wx of [-w*.28,w*.28]) {
    box(g,wx,1.95,d/2+.025,.48,.52,.07,mats.darkWood);
    box(g,wx,1.95,d/2+.07,.08,.56,.05,mats.wood);
  }
  addCollider(x,z,w,d);
  return g;
}
function tree(x,z,scale=1) {
  const g=new THREE.Group(); g.position.set(x,0,z); world.add(g);
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.12*scale,.18*scale,1.5*scale,7),mats.wood);trunk.position.y=.75*scale;g.add(trunk);
  for(let i=0;i<3;i++){const crown=new THREE.Mesh(new THREE.SphereGeometry((.7-i*.08)*scale,8,7),mats.grass);crown.position.set((i-1)*.28*scale,1.55*scale+i*.22*scale,0);g.add(crown);}
}
function fence(x,z,len,rot=0) {
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot;world.add(g);
  for(let i=0;i<=len;i+=1.25) box(g,i-len/2,.58,0,.12,1.15,.12,mats.wood);
  box(g,0,.9,0,len,.12,.12,mats.wood);box(g,0,.35,0,len,.12,.12,mats.wood);
}
function makePerson(x,z,shirt=mats.cloth,hat=true) {
  const g=new THREE.Group();g.position.set(x,0,z);world.add(g);
  const torso=new THREE.Mesh(new THREE.CylinderGeometry(.28,.34,1.05,8),shirt);torso.position.y=1.05;g.add(torso);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.24,10,8),mats.skin);head.position.y=1.72;g.add(head);
  const legs= new THREE.Mesh(new THREE.BoxGeometry(.48,.72,.28),mats.darkWood);legs.position.y=.36;g.add(legs);
  if(hat){const cap=new THREE.Mesh(new THREE.CylinderGeometry(.26,.28,.22,8),mats.black);cap.position.y=1.96;g.add(cap);}
  return g;
}

// Terrain and distant mountain silhouettes
box(world,0,-.45,0,180,.7,180,mats.ground);
const mountainMat=mat(0x6c7b76);
for(let i=0;i<13;i++){
  const m=new THREE.Mesh(new THREE.ConeGeometry(9+Math.random()*9,12+Math.random()*16,5),mountainMat);
  m.position.set(-82+i*14,4,-72-(i%3)*7);m.rotation.y=Math.random()*1.5;scene.add(m);
}
const pathMat=mats.path;
box(world,0,.01,9,7,.04,74,pathMat);
box(world,-22,.015,-4,52,.05,5,pathMat);
box(world,18,.015,-13,36,.05,4,pathMat);

// Village houses, yards, fences and details
building(-10,-5,7,6,3.2,true);
building(10,-8,8,6,3.0,false);
building(-24,10,7,6,2.9,false);
building(24,7,8,6,3.2,true);
building(-8,25,7,6,3.0,false);
building(15,27,8,6,3.1,true);
building(-30,-18,8,7,3.1,true);
building(31,-22,8,7,3.0,false);
fence(-10,-11,11,.05);fence(9,-14,12,.02);fence(-24,16,12,0);fence(25,13,12,0);
for(let i=0;i<18;i++) tree(-43+Math.random()*86,-38+Math.random()*75,.7+Math.random()*.55);

// Stable and trough
const stable=building(30,25,8,7,2.7,false);
box(world,30,.55,18,3,.9,1.1,mats.wood);
const horse=new THREE.Group();horse.position.set(29,0,25);world.add(horse);
const horseBody=new THREE.Mesh(new THREE.BoxGeometry(1.7,.9,.65),mat(0x554237));horseBody.position.y=1.15;horse.add(horseBody);
const horseHead=new THREE.Mesh(new THREE.BoxGeometry(.48,.8,.48),mat(0x554237));horseHead.position.set(.9,1.45,0);horse.add(horseHead);
for(const [x,z] of [[-.55,-.22],[-.55,.22],[.55,-.22],[.55,.22]]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.16,.85,.16),mats.darkWood);leg.position.set(x,.43,z);horse.add(leg);}

// Water point (fictional gameplay landmark; not a verified historical location)
const well=new THREE.Group();well.position.set(-1,0,-8);world.add(well);
const ring=new THREE.Mesh(new THREE.CylinderGeometry(1.05,1.12,.7,12),mats.stone2);ring.position.y=.35;well.add(ring);
const water=new THREE.Mesh(new THREE.CircleGeometry(.82,16),mats.water);water.rotation.x=-Math.PI/2;water.position.y=.72;well.add(water);
box(well,0,1.6,0,.12,1.8,.12,mats.wood);box(well,0,2.45,0,1.9,.12,.12,mats.wood);

// Main character
const player = new THREE.Group(); scene.add(player);
const avatar = new THREE.Group(); player.add(avatar);
const body=new THREE.Mesh(new THREE.CylinderGeometry(.3,.36,1.1,8),mats.cloth);body.position.y=1.12;avatar.add(body);
const head=new THREE.Mesh(new THREE.SphereGeometry(.24,10,8),mats.skin);head.position.y=1.84;avatar.add(head);
const hat=new THREE.Mesh(new THREE.CylinderGeometry(.28,.3,.22,8),mats.black);hat.position.y=2.06;avatar.add(hat);
const legs=new THREE.Mesh(new THREE.BoxGeometry(.5,.78,.3),mats.darkWood);legs.position.y=.39;avatar.add(legs);
player.position.set(0,0,18);

// NPCs: names and dialogue explicitly mark composite fictional characters.
const elder=makePerson(-4,1,mat(0x77705e),true);
const neighbour=makePerson(14,-2,mat(0x454b45),true);
const npcList=[
 {mesh:elder,name:'Старший в селении',kind:'composite',lines:[
  {inh:'Салам алейкум',ru:'Мир вам. Ты уже обошёл двор?'},
  {inh:'[ингушский перевод проверяется]',ru:'У соседнего двора потерялась записка. Помоги найти её — это художественное задание, не реальный исторический эпизод.'}
 ]},
 {mesh:neighbour,name:'Сосед',kind:'composite',lines:[
  {inh:'Салам алейкум',ru:'Записка могла выпасть у каменной ограды. Осмотри дорогу.'},
  {inh:'[ингушский перевод проверяется]',ru:'Ты нашёл её. Отнеси старшему в селении.'}
 ]}
];
const note = new THREE.Group();note.position.set(21,.15,4);world.add(note);
const paper=new THREE.Mesh(new THREE.BoxGeometry(.42,.03,.3),mats.white);paper.rotation.y=.3;note.add(paper);
const markerMat=new THREE.MeshBasicMaterial({color:0xe6c47f,transparent:true,opacity:.85});
const marker=new THREE.Mesh(new THREE.RingGeometry(.34,.48,24),markerMat);marker.rotation.x=-Math.PI/2;marker.position.y=.08;note.add(marker);
interactables.push({object:elder, type:'npc',data:npcList[0]},{object:neighbour,type:'npc',data:npcList[1]},{object:note,type:'note'});

let yaw=Math.PI, pitch=-.08, firstPerson=false, running=false, moveX=0, moveY=0;
let quest=0, noteFound=false, dialogueQueue=[], currentDialogue=null, dialogueAfter=null;
const keys={};
const raycaster=new THREE.Raycaster();
const objective=document.querySelector('#objective');
const dialogue=document.querySelector('#dialogue');
const toast=document.querySelector('#toast');
const mapCanvas=document.querySelector('#mapCanvas');
const mapCtx=mapCanvas.getContext('2d');

function showToast(message){toast.textContent=message;toast.classList.add('show');clearTimeout(showToast.t);showToast.t=setTimeout(()=>toast.classList.remove('show'),2100);}
function setObjective(){objective.textContent=quest===0?'Поговорить со старшим':quest===1?'Найти записку у каменной ограды':quest===2?'Вернуться к старшему':'Глава завершена · исследуйте селение';}
function openDialogue(speaker, lines, after=null){
  dialogueQueue=[...lines];currentDialogue={speaker,after};showDialogueLine();
}
function showDialogueLine(){
  const line=dialogueQueue.shift();
  if(!line){dialogue.style.display='none';if(currentDialogue?.after)currentDialogue.after();currentDialogue=null;return;}
  document.querySelector('#speaker').textContent=currentDialogue.speaker;
  document.querySelector('#ingushLine').textContent=line.inh;
  document.querySelector('#russianLine').textContent=line.ru;
  dialogue.style.display='block';
}
document.querySelector('#nextDialogue').addEventListener('click',showDialogueLine);

function closestTarget(){
  let best=null,dist=4.2;
  for(const item of interactables){
    const p=item.object.getWorldPosition(new THREE.Vector3());
    const d=p.distanceTo(player.position);
    if(d<dist){dist=d;best=item;}
  }
  return best;
}
function interact(){
  if(dialogue.style.display==='block'){showDialogueLine();return;}
  const target=closestTarget();
  if(!target){showToast('Рядом нет предметов для взаимодействия');return;}
  if(target.type==='npc'&&target.data===npcList[0]){
    if(quest===0){
      openDialogue(target.data.name,target.data.lines,()=>{quest=1;setObjective();showToast('Новое задание: найти записку');});
    }else if(quest===2){
      openDialogue(target.data.name,[{inh:'Салам алейкум',ru:'Спасибо за помощь. Ты узнал, как устроена жизнь нашего селения.'},{inh:'[ингушский перевод проверяется]',ru:'В историческом журнале появились сведения о Сагопши.'}],()=>{quest=3;setObjective();showToast('Первая часть главы завершена');});
    }else{
      openDialogue(target.data.name,[{inh:'Салам алейкум',ru:'Осмотрись вокруг. В селении ещё много дел.'}]);
    }
  }else if(target.type==='npc'&&target.data===npcList[1]){
    openDialogue(target.data.name,target.data.lines);
  }else if(target.type==='note'){
    if(quest===1&&!noteFound){
      noteFound=true;note.visible=false;quest=2;setObjective();showToast('Записка найдена');
      openDialogue('Записка',[{inh:'[ингушский текст будет добавлен после проверки]',ru:'На бумаге несколько строк. Это вымышленный игровой предмет, созданный для знакомства с механикой поиска.'}]);
    }else showToast('Здесь больше ничего нет');
  }
}
document.querySelector('#actionBtn').addEventListener('click',interact);
document.querySelector('#cameraBtn').addEventListener('click',()=>{firstPerson=!firstPerson;avatar.visible=!firstPerson;showToast(firstPerson?'Камера от первого лица':'Камера от третьего лица');});
document.querySelector('#runBtn').addEventListener('pointerdown',()=>running=true);
['pointerup','pointercancel','pointerleave'].forEach(e=>document.querySelector('#runBtn').addEventListener(e,()=>running=false));
document.querySelector('#journalBtn').addEventListener('click',()=>{const j=document.querySelector('#journal');j.style.display=j.style.display==='block'?'none':'block';});

// Touch joystick
const stick=document.querySelector('#stick'),knob=document.querySelector('#knob');
let stickPointer=null;
function setStick(e){
 const r=stick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
 let dx=e.clientX-cx,dy=e.clientY-cy;const max=42,len=Math.hypot(dx,dy);
 if(len>max){dx=dx/len*max;dy=dy/len*max;}
 moveX=dx/max;moveY=dy/max;knob.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;
}
stick.addEventListener('pointerdown',e=>{stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);setStick(e);});
stick.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer)setStick(e);});
function releaseStick(){stickPointer=null;moveX=moveY=0;knob.style.transform='translate(-50%,-50%)';}
stick.addEventListener('pointerup',releaseStick);stick.addEventListener('pointercancel',releaseStick);

// Camera drag on the open right side; action buttons are excluded.
let lookPointer=null,lastX=0,lastY=0;
renderer.domElement.addEventListener('pointerdown',e=>{if(e.clientX<innerWidth*.35)return;lookPointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);});
renderer.domElement.addEventListener('pointermove',e=>{if(e.pointerId!==lookPointer)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;yaw-=dx*.0045;pitch=THREE.MathUtils.clamp(pitch-dy*.003,-.62,.45);});
renderer.domElement.addEventListener('pointerup',()=>lookPointer=null);
renderer.domElement.addEventListener('pointercancel',()=>lookPointer=null);

addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyE')interact();if(e.code==='KeyV'){firstPerson=!firstPerson;avatar.visible=!firstPerson;}if(e.code==='ShiftLeft')running=true;});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='ShiftLeft')running=false;});

function blocked(x,z){
 for(const c of colliders){if(Math.abs(x-c.x)<c.w/2+.45&&Math.abs(z-c.z)<c.d/2+.45)return true;}
 return false;
}
function updateMap(){
 mapCtx.clearRect(0,0,236,236);mapCtx.fillStyle='#182326';mapCtx.fillRect(0,0,236,236);
 mapCtx.strokeStyle='#a18d6a';mapCtx.lineWidth=7;mapCtx.beginPath();mapCtx.moveTo(118,220);mapCtx.lineTo(118,20);mapCtx.moveTo(18,118);mapCtx.lineTo(218,118);mapCtx.stroke();
 mapCtx.fillStyle='#8c8778';for(const [x,y] of [[70,62],[166,68],[54,158],[176,162],[100,194],[150,202]])mapCtx.fillRect(x-13,y-10,26,20);
 mapCtx.fillStyle='#e3c18a';mapCtx.beginPath();mapCtx.arc(118+(player.position.x/70)*100,118+(player.position.z/70)*100,6,0,Math.PI*2);mapCtx.fill();
 mapCtx.strokeStyle='#e3c18a';mapCtx.lineWidth=2;mapCtx.beginPath();mapCtx.arc(118+(player.position.x/70)*100,118+(player.position.z/70)*100,10,0,Math.PI*2);mapCtx.stroke();
}
function update(dt){
 let x=moveX+(keys.KeyD?1:0)-(keys.KeyA?1:0);
 let z=moveY+(keys.KeyS?1:0)-(keys.KeyW?1:0);
 const len=Math.hypot(x,z);if(len>1){x/=len;z/=len;}
 const speed=(running||keys.ShiftLeft?7.2:4.2)*dt;
 const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
 const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
 const dx=(right.x*x+forward.x*(-z))*speed;
 const dz=(right.z*x+forward.z*(-z))*speed;
 const nx=player.position.x+dx,nz=player.position.z+dz;
 if(!blocked(nx,player.position.z))player.position.x=nx;
 if(!blocked(player.position.x,nz))player.position.z=nz;
 if(len>.1)player.rotation.y=Math.atan2(dx,dz);
 const target=firstPerson?new THREE.Vector3(player.position.x,1.65,player.position.z):new THREE.Vector3(player.position.x,1.6,player.position.z);
 const distance=firstPerson?0:5.2;
 const desired=new THREE.Vector3(target.x+Math.sin(yaw)*distance,target.y+1.15+pitch*4,target.z+Math.cos(yaw)*distance);
 camera.position.lerp(desired,1-Math.pow(.0008,dt));
 const lookAt=new THREE.Vector3(player.position.x,firstPerson?1.65:1.4,player.position.z);
 lookAt.add(new THREE.Vector3(-Math.sin(yaw)*8, pitch*7, -Math.cos(yaw)*8));
 camera.lookAt(lookAt);
 if(note.visible){const pulse=1+Math.sin(performance.now()*.004)*.12;marker.scale.setScalar(pulse);marker.material.opacity=.65+Math.sin(performance.now()*.004)*.2;}
 updateMap();
}
let last=performance.now(),mapTick=0;
function animate(now){
 const dt=Math.min((now-last)/1000,.04);last=now;
 update(dt);renderer.render(scene,camera);
}
renderer.setAnimationLoop(animate);
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.35));}
addEventListener('resize',resize);
async function enterGameFullscreen(){
  const target=document.documentElement;
  try{
    if(!document.fullscreenElement&&target.requestFullscreen) await target.requestFullscreen({navigationUI:'hide'});
  }catch(error){ /* Fullscreen can be denied by browser policy; keep the game playable. */ }
  try{
    if(screen.orientation?.lock) await screen.orientation.lock('landscape');
  }catch(error){ /* Some browsers require an installed PWA or do not support orientation locking. */ }
}
document.querySelector('#startBtn').addEventListener('click',async()=>{
  await enterGameFullscreen();
  document.querySelector('#start').style.display='none';
  showToast('Сагопши · 1901');
});
function syncOrientationHint(){
  const hint=document.querySelector('#rotateHint');
  hint.style.display=innerHeight>innerWidth?'grid':'none';
}
addEventListener('resize',syncOrientationHint);
screen.orientation?.addEventListener?.('change',syncOrientationHint);
syncOrientationHint();
setObjective();updateMap();
