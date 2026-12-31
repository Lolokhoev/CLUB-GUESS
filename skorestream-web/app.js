'use strict';
const $=id=>document.getElementById(id);
let canvas=$('outputCanvas'),ctx=canvas.getContext('2d',{alpha:false});
const cameraVideo=$('cameraVideo'),replayVideo=$('replayVideo');
let W=1280,H=720,stream=null,facing='environment',recorder=null,recordChunks=[],recordStartedAt=0,lastRecording=null,outputStream=null;
let scene='live',stinger=null,scoreHome=0,scoreAway=0,clockSeconds=0,clockRunning=false,clockAnchor=0,clockFrame=0,activePeriod='1';
let eventBanner=null,scorePulse={home:0,away:0},moments=[],queueIndex=0,queuePlaying=false,replayObjectUrl=null,replayStopAt=0;
let penaltyHome=0,penaltyAway=0,penaltyRound=1,replayPipActive=false,replayFrozen=false,clockTimeline=[],lastTimelineWrite=0,broadcastMode=false;
let graphicsEnabled=true,cleanOutput=false,installPrompt=null,activeAdId=null,adImageTemp=null,adTimer=null,adVisible=false,lastDraw=0,previewScene='live',matchEvents=[];
let audioContext=null,micSource=null,micGain=null,audioDestination=null,audioAnalyser=null,micMuted=false;
const STORAGE_KEY='skorestream-league-broadcast-v4';
const PREPARATION_KEY='skorestream-match-preparation-v1';
function getPreparationMeta(){try{const data=JSON.parse(localStorage.getItem(PREPARATION_KEY)||'{}');return data&&typeof data==='object'?data:{}}catch(e){return {}}}
function savePreparationMeta(){try{const old=getPreparationMeta();localStorage.setItem(PREPARATION_KEY,JSON.stringify({...old,matchDate:value('matchDate'),matchTime:value('matchTime'),matchVenue:value('matchVenue'),updatedAt:new Date().toISOString()}))}catch(e){console.warn('SKORESTREAM match details:',e)}}
let savedState={homeLogo:'',awayLogo:'',playerPortrait:'',homeCode:'',awayCode:'',homeSquad:'',awaySquad:'',homeSubs:'',awaySubs:'',homeCoach:'',awayCoach:'',homeFormation:'4-3-3',awayFormation:'4-3-3',homeFormationPositions:null,awayFormationPositions:null,refMain:'',refAssistant1:'',refAssistant2:'',refFourth:'',refInspector:'',seasonName:'',seasonStatsByName:{},penaltyHome:0,penaltyAway:0,penaltyRound:1,ads:[],bugEnabled:true,sceneQueue:[],sceneQueueIndex:-1};
let graphicsPreviewScene='pregame',formationDrag=null;
const imageCache={};
function safeLoad(){try{const raw=localStorage.getItem(STORAGE_KEY);if(raw)savedState={...savedState,...JSON.parse(raw)};delete savedState.orgLogo;delete savedState.orgName;delete savedState.orgBug;delete savedState.leagueBug;delete savedState.bugStyle;delete savedState.skin;if(!Array.isArray(savedState.ads))savedState.ads=[];matchEvents=Array.isArray(savedState.matchEvents)?savedState.matchEvents:[];if(savedState.bugEnabled===undefined)savedState.bugEnabled=true}catch(e){const status=$('sysStorage');if(status)status.textContent='ОШИБКА ДОСТУПА'}}
function persist(){
 try{
  const autoSave=$('persistToggle')?.checked!==false;
  const stored=autoSave?savedState:{
   teams:Array.isArray(savedState.teams)?savedState.teams:[],
   matchHomeTeamId:savedState.matchHomeTeamId??null,
   matchAwayTeamId:savedState.matchAwayTeamId??null
  };
  localStorage.setItem(STORAGE_KEY,JSON.stringify(stored));
  const status=$('sysStorage');if(status)status.textContent='СОХРАНЕНО';
 }catch(e){const status=$('sysStorage');if(status)status.textContent='ЛИМИТ ПАМЯТИ';console.warn('SKORESTREAM storage:',e)}
}
function value(id){return $(id)?.value?.trim()||''}
function clockText(){return String(Math.floor(clockSeconds/60)).padStart(2,'0')+':'+String(clockSeconds%60).padStart(2,'0')}
function matchMinuteLabel(){
 const elapsed=Math.floor(clockSeconds/60),base=activePeriod==='2'?45:activePeriod==='ET'?90:0,total=base+elapsed;
 const threshold=activePeriod==='2'?90:activePeriod==='ET'?105:45;
 if(total>threshold)return threshold+'+'+(total-threshold)+"'";
 return total+"'"
}
function addedTimeLabel(){const n=Math.max(0,Math.min(30,Number(value('addedMinutes'))||0));return n?'+'+n:''}
function wallClock(){return new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}
function log(message){const row=document.createElement('div'),time=document.createElement('span'),p=document.createElement('p');row.className='log-row';time.textContent=clockText();p.textContent=message;row.append(time,p);$('eventLog').prepend(row);while($('eventLog').children.length>30)$('eventLog').lastElementChild.remove()}
function getAccent(){return '#5268E8'}
function setStatus(label,live){$('statusText').textContent=label;$('statusLed').classList.toggle('live',!!live);$('programName').textContent=scene==='replay'?'ПОВТОР':scene==='stinger'?'ПЕРЕХОД':({pregame:'ПРЕДМАТЧЕВАЯ ЗАСТАВКА',homeLineup:'СОСТАВ ХОЗЯЕВ',awayLineup:'СОСТАВ ГОСТЕЙ',halftime:'ПЕРЕРЫВ',fulltime:'ФИНАЛЬНЫЙ СВИСТОК',officials:'СУДЕЙСКАЯ БРИГАДА',playerProfile:'КАРТОЧКА ИГРОКА',seasonStats:'СТАТИСТИКА СЕЗОНА',stats:'СТАТИСТИКА МАТЧА',standings:'ТАБЛИЦА ЧЕМПИОНАТА',live:'ПРЯМОЙ ЭФИР'}[scene]||scene.toUpperCase());$('liveChip').textContent=live?'В ЭФИРЕ':'ОЖИДАНИЕ';$('liveChip').classList.toggle('on',!!live);$('onAirBadge').textContent=live?'В ЭФИРЕ':'ОЖИДАНИЕ';$('onAirBadge').classList.toggle('live',!!live);$('footerState').textContent=stream?'КАМЕРА ПОДКЛЮЧЕНА':'НЕТ ИСТОЧНИКА КАМЕРЫ';$('sysCamera').textContent=stream?'ПОДКЛЮЧЕНО':'ОЖИДАНИЕ';$('sysRecord').textContent=recorder&&recorder.state==='recording'?'ЗАПИСЬ':'ВЫКЛ.';$('sysGraphics').textContent=graphicsEnabled?'ВКЛ.':'ВЫКЛ.'}
function rounded(x,y,w,h,r,fill){if(fill)ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
function drawText(t,x,y,size,color,weight=700,align='left'){ctx.font=weight+' '+size+'px system-ui,sans-serif';ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(String(t??''),x,y)}
function getImage(key){const src=savedState[key];if(!src)return null;if(!imageCache[key]||imageCache[key].src!==src){const image=new Image();image.src=src;imageCache[key]=image}return imageCache[key].complete&&imageCache[key].naturalWidth?imageCache[key]:null}
function fitImage(image,x,y,w,h,contain=true){if(!image)return;const sw=image.naturalWidth,sh=image.naturalHeight;if(!sw||!sh)return;const scale=contain?Math.min(w/sw,h/sh):Math.max(w/sw,h/sh),dw=sw*scale,dh=sh*scale;ctx.drawImage(image,x+(w-dw)/2,y+(h-dh)/2,dw,dh)}
function drawLogo(key,x,y,size,letter,color){const img=getImage(key),r=Math.max(5,size*.12);ctx.save();ctx.beginPath();ctx.roundRect(x,y,size,size,r);ctx.clip();ctx.fillStyle='#FFFFFF';ctx.fillRect(x,y,size,size);if(img)fitImage(img,x+size*.075,y+size*.055,size*.85,size*.89,true);else{ctx.fillStyle=color||getAccent();ctx.font='950 '+Math.round(size*.44)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText((letter||'?').slice(0,1).toUpperCase(),x+size/2,y+size/2)}ctx.restore();ctx.strokeStyle='rgba(255,255,255,.82)';ctx.lineWidth=Math.max(1,size*.02);ctx.beginPath();ctx.roundRect(x,y,size,size,r);ctx.stroke()}
function toBroadcastLatin(input){
 const map={А:'A',Б:'B',В:'V',Г:'G',Д:'D',Е:'E',Ё:'E',Ж:'ZH',З:'Z',И:'I',Й:'Y',К:'K',Л:'L',М:'M',Н:'N',О:'O',П:'P',Р:'R',С:'S',Т:'T',У:'U',Ф:'F',Х:'KH',Ц:'TS',Ч:'CH',Ш:'SH',Щ:'SHCH',Ъ:'',Ы:'Y',Ь:'',Э:'E',Ю:'YU',Я:'YA'};
 return Array.from(String(input||'').toUpperCase()).map(ch=>map[ch]??ch).join('');
}
function getTeamCode(side){
 const typed=String(value(side+'Code')||'').trim();
 const source=typed||String(value(side+'Name')||'');
 const code=toBroadcastLatin(source).replace(/[^A-Z0-9]/g,'').slice(0,3);
 return code||(side==='home'?'HOM':'AWY');
}
function broadcastClockText(){
 const base=activePeriod==='2'?45:activePeriod==='ET'?90:0;
 const total=Math.max(0,base*60+clockSeconds);
 return String(Math.floor(total/60)).padStart(2,'0')+':'+String(total%60).padStart(2,'0');
}
function drawCover(video){if(video.readyState<2)return;const sw=video.videoWidth,sh=video.videoHeight;if(!sw||!sh)return;const scale=Math.max(W/sw,H/sh),dw=sw*scale,dh=sh*scale;ctx.drawImage(video,(W-dw)/2,(H-dh)/2,dw,dh)}
function setCanvasProfile(){W=Number(value('resolution').split('x')[0])||1280;H=Number(value('resolution').split('x')[1])||720;canvas.width=W;canvas.height=H;$('sourceResolution').textContent=W+'×'+H;$('fpsMetric').textContent=value('fps')||'30'}
function drawScorebug(now){
 if(!graphicsEnabled||cleanOutput||!$('bugToggle').checked)return;
 const s=W/1280,x=30*s,y=24*s,w=500*s,barH=64*s;
 const homeCode=getTeamCode('home'),awayCode=getTeamCode('away'),penalties=value('penaltyMode')==='on';
 const timeW=188*s,timeH=48*s,timeX=x+(w-timeW)/2,timeY=y+barH-2*s;
 ctx.save();
 // Main indigo strip: club code, score, colon, score, club code. No crests or extra labels.
 rounded(x,y,w,barH,10*s,'#3446A8');
 ctx.strokeStyle='rgba(255,255,255,.16)';ctx.lineWidth=1*s;
 ctx.beginPath();ctx.roundRect(x,y,w,barH,10*s);ctx.stroke();
 drawText(homeCode,x+22*s,y+barH/2,24*s,'#FFFFFF',1000,'left');
 drawScorePulse(String(scoreHome),x+w*.395,y+barH/2,28*s,'#FFFFFF',scorePulse.home);
 drawText(':',x+w*.5,y+barH/2,25*s,'#FFFFFF',900,'center');
 drawScorePulse(String(scoreAway),x+w*.605,y+barH/2,28*s,'#FFFFFF',scorePulse.away);
 drawText(awayCode,x+w-22*s,y+barH/2,24*s,'#FFFFFF',1000,'right');
 // Match clock is a white card under the score strip, as in the supplied reference.
 rounded(timeX,timeY,timeW,timeH,10*s,'#FFFFFF');
 ctx.strokeStyle='#3446A8';ctx.lineWidth=1.5*s;
 ctx.beginPath();ctx.roundRect(timeX,timeY,timeW,timeH,10*s);ctx.stroke();
 drawText(broadcastClockText(),x+w/2,timeY+timeH/2,30*s,'#3446A8',1000,'center');
 // Added time appears in its own indigo tab below the clock.
 const added=addedTimeLabel();
 if(added){
   const tagW=penalties?84*s:74*s,tagH=25*s,tagX=x+(w-tagW)/2,tagY=timeY+timeH-1*s;
   rounded(tagX,tagY,tagW,tagH,6*s,'#3446A8');
   drawText(added,tagX+tagW/2,tagY+tagH/2,16*s,'#FFFFFF',950,'center');
 }
 if(penalties){
   const tagW=90*s,tagH=22*s,tagX=x+w+8*s,tagY=y+barH-2*s;
   rounded(tagX,tagY,tagW,tagH,6*s,'#FFFFFF');
   drawText('ПЕН '+penaltyHome+':'+penaltyAway,tagX+tagW/2,tagY+tagH/2,9*s,'#3446A8',950,'center');
 }
 ctx.restore();
}
function drawEventBanner(now){if(!eventBanner)return;const age=now-eventBanner.at,duration=4800;if(age>=duration){eventBanner=null;return}const enter=Math.min(1,age/350),exit=Math.min(1,(duration-age)/700),alpha=Math.min(enter,exit),s=W/1280,h=80*s,y=H-h-34*s+(1-enter)*25*s;ctx.save();ctx.globalAlpha=alpha;rounded(36*s,y,W*.68,h,10*s,'rgba(16,24,39,.96)');ctx.fillStyle=eventBanner.color||getAccent();rounded(36*s,y,5*s,h,3*s,eventBanner.color||getAccent());drawText(eventBanner.title,62*s,y+29*s,23*s,'#fff',950);drawText(eventBanner.subtitle,62*s,y+57*s,12*s,'#D6DDF0',750);ctx.restore()}
function drawAdBanner(now){if(!adVisible||!activeAd||activeAd.format!=='banner')return;const s=W/1280,age=now-activeAd.started,dur=activeAd.duration*1000;if(age>dur){stopAd(false);return}const w=480*s,h=82*s,x=W-w-35*s,y=H-h-35*s;ctx.save();rounded(x,y,w,h,8*s,'rgba(16,24,39,.96)');const image=activeAd.image?imageFromData(activeAd.image):null;if(image)fitImage(image,x+9*s,y+9*s,87*s,64*s,true);else{rounded(x+10*s,y+11*s,60*s,60*s,8*s,'#FFFFFF');drawText('AD',x+40*s,y+41*s,18*s,'#3446A8',950,'center')}drawText(activeAd.headline||activeAd.name,x+110*s,y+30*s,15*s,'#fff',950);drawText(activeAd.copy||'ПАРТНЁР ТРАНСЛЯЦИИ',x+110*s,y+56*s,10*s,'#C6D9CB',750);drawText('ПАРТНЁР',x+w-13*s,y+13*s,7*s,getAccent(),950,'right');ctx.restore()}
function imageFromData(src){if(!src)return null;const key='asset:'+src.slice(0,48);if(!imageCache[key]){const img=new Image();img.src=src;imageCache[key]=img}const img=imageCache[key];return img.complete&&img.naturalWidth?img:null}
function drawScorePulse(score,x,y,size,color,stamp){const age=stamp?performance.now()-stamp:9999;const pulse=stamp&&age<500?1+Math.sin((1-age/500)*Math.PI)*.17:1;ctx.save();ctx.translate(x,y);ctx.scale(pulse,pulse);drawText(score,0,0,size,color,950,'center');ctx.restore()}
function drawLiveOverlay(now){drawScorebug(now);drawEventBanner(now);drawAdBanner(now)}
function drawBackdrop(now){
 const grad=ctx.createLinearGradient(0,0,W,H);
 grad.addColorStop(0,'#111827');grad.addColorStop(.48,'#202B40');grad.addColorStop(1,'#172033');
 ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
 const glow=ctx.createRadialGradient(W*.5,H*.4,18,W*.5,H*.4,W*.72);
 glow.addColorStop(0,'rgba(82,104,232,.16)');glow.addColorStop(.58,'rgba(123,97,209,.08)');glow.addColorStop(1,'rgba(16,24,39,0)');
 ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
 ctx.strokeStyle='rgba(234,238,250,.075)';ctx.lineWidth=1;
 for(let i=0;i<6;i++){const y=H*(.18+i*.12);ctx.beginPath();ctx.moveTo(W*.06,y);ctx.lineTo(W*.94,y);ctx.stroke()}
 ctx.strokeStyle='rgba(123,97,209,.10)';ctx.beginPath();ctx.moveTo(W*.08,H*.08);ctx.lineTo(W*.92,H*.92);ctx.stroke();
 ctx.fillStyle='rgba(255,255,255,.018)';ctx.fillRect(0,H*.82,W,H*.18);
}
function drawBrandStinger(now){
 const p=Math.min(1,(now-stinger.at)/1250),ease=p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;drawBackdrop(now);
 const s=W/1280;
 ctx.save();
 for(let i=0;i<4;i++){const x=W*(.1+i*.24)+(ease-.5)*W*.38;ctx.globalAlpha=.12+.08*Math.sin(now/260+i);ctx.fillStyle=i%2?'#FFFFFF':'#7B61D1';ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+W*.13,0);ctx.lineTo(x-W*.12,H);ctx.lineTo(x-W*.25,H);ctx.closePath();ctx.fill()}
 ctx.globalAlpha=Math.min(1,p*1.7);
 rounded(W*.27,H*.35,W*.46,H*.28,18*s,'rgba(4,18,12,.64)');
 ctx.strokeStyle='rgba(220,244,229,.24)';ctx.lineWidth=1.5*s;ctx.beginPath();ctx.roundRect(W*.27,H*.35,W*.46,H*.28,18*s);ctx.stroke();
 drawText('SKORE',W*.5-100*s,H*.47,72*s,'#FFFFFF',1000,'center');
 drawText('STREAM',W*.5+145*s,H*.47,72*s,'#9A8BF0',1000,'center');
 ctx.fillStyle='#FFFFFF';ctx.fillRect(W*.36,H*.58,W*.28*ease,3*s);
 drawText(stinger.label||'ПРЯМОЙ ЭФИР',W/2,H*.70,14*s,'#D6DDF0',850,'center');
 ctx.restore();
 if(p>=1){const next=stinger.next;stinger=null;scene=next;setStatus(stream?'КАМЕРА АКТИВНА':'СТУДИЯ ГОТОВА',!!stream)}
}
function drawHeader(title,subtitle,now){const s=W/1280;drawText('СТУДИЯ ТРАНСЛЯЦИИ',W*.07,H*.12,12*s,'#b9b6d7',900);drawText(title,W*.07,H*.28,52*s,'#fff',1000);drawText(subtitle,W*.07,H*.37,16*s,getAccent(),850);drawText(wallClock(),W*.94,H*.94,10*s,'#7c96ad',750,'right')}
function parseSquad(id){return value(id).split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(line=>{const parts=line.split(';').map(s=>s.trim());return{number:parts[0]||'',name:parts[1]||parts[0]||'',position:parts[2]||''}}).slice(0,18)}
const FORMATION_POINTS={
 '4-3-3':[{x:.50,y:.88},{x:.15,y:.72},{x:.38,y:.74},{x:.62,y:.74},{x:.85,y:.72},{x:.25,y:.51},{x:.50,y:.54},{x:.75,y:.51},{x:.21,y:.27},{x:.50,y:.20},{x:.79,y:.27}],
 '4-4-2':[{x:.50,y:.88},{x:.15,y:.72},{x:.38,y:.74},{x:.62,y:.74},{x:.85,y:.72},{x:.13,y:.50},{x:.38,y:.52},{x:.62,y:.52},{x:.87,y:.50},{x:.36,y:.25},{x:.64,y:.25}],
 '4-2-3-1':[{x:.50,y:.89},{x:.15,y:.72},{x:.38,y:.74},{x:.62,y:.74},{x:.85,y:.72},{x:.36,y:.60},{x:.64,y:.60},{x:.20,y:.38},{x:.50,y:.35},{x:.80,y:.38},{x:.50,y:.18}],
 '3-5-2':[{x:.50,y:.89},{x:.25,y:.73},{x:.50,y:.75},{x:.75,y:.73},{x:.12,y:.50},{x:.31,y:.53},{x:.50,y:.49},{x:.69,y:.53},{x:.88,y:.50},{x:.36,y:.25},{x:.64,y:.25}],
 '3-4-3':[{x:.50,y:.89},{x:.25,y:.73},{x:.50,y:.75},{x:.75,y:.73},{x:.14,y:.50},{x:.38,y:.52},{x:.62,y:.52},{x:.86,y:.50},{x:.21,y:.26},{x:.50,y:.19},{x:.79,y:.26}],
 '4-1-4-1':[{x:.50,y:.89},{x:.15,y:.72},{x:.38,y:.74},{x:.62,y:.74},{x:.85,y:.72},{x:.50,y:.60},{x:.14,y:.43},{x:.38,y:.45},{x:.62,y:.45},{x:.86,y:.43},{x:.50,y:.19}]
};
function getFormationPoints(side){
 const custom=savedState[side+'FormationPositions'];
 if(Array.isArray(custom)&&custom.length===11&&custom.every(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)))return custom.map(p=>({x:Math.min(.94,Math.max(.06,p.x)),y:Math.min(.94,Math.max(.08,p.y))}));
 const key=value(side+'Formation')||savedState[side+'Formation']||'4-3-3';
 return (FORMATION_POINTS[key]||FORMATION_POINTS['4-3-3']).map(p=>({...p}));
}
function renderFormationMini(side){
 const field=$(side+'FormationPreview');if(!field)return;
 const scheme=value(side+'Formation')||'4-3-3',players=parseSquad(side+'Squad').slice(0,11),points=getFormationPoints(side);
 field.replaceChildren();
 const label=$(side+'FormationLabel');if(label)label.textContent=(side==='home'?'HOME':'AWAY')+' · '+scheme;
 points.forEach((point,index)=>{
   const p=players[index]||{number:String(index+1),name:'Игрок '+(index+1)};
   const marker=document.createElement('button');marker.type='button';marker.className='formation-mini-player';marker.dataset.index=String(index);
   marker.style.left=(point.x*100)+'%';marker.style.top=(point.y*100)+'%';marker.setAttribute('aria-label',(p.number||index+1)+' · '+p.name);
   const number=document.createElement('b');number.textContent=p.number||String(index+1);
   const name=document.createElement('small');name.textContent=(p.name||'').split(' ').slice(-1)[0].slice(0,12);
   marker.append(number,name);
   marker.addEventListener('pointerdown',event=>{
     event.preventDefault();
     formationDrag={side,index,element:marker,field,pointerId:event.pointerId};
     try{marker.setPointerCapture(event.pointerId)}catch(e){}
     marker.classList.add('dragging');
   });
   marker.addEventListener('pointermove',event=>{
     if(!formationDrag||formationDrag.element!==marker||formationDrag.pointerId!==event.pointerId)return;
     const rect=field.getBoundingClientRect(),x=Math.min(.94,Math.max(.06,(event.clientX-rect.left)/rect.width)),y=Math.min(.94,Math.max(.08,(event.clientY-rect.top)/rect.height));
     marker.style.left=(x*100)+'%';marker.style.top=(y*100)+'%';
     const points=getFormationPoints(side);points[index]={x,y};formationDrag.points=points;
   });
   const finish=()=>{
     if(!formationDrag||formationDrag.element!==marker)return;
     marker.classList.remove('dragging');
     if(formationDrag.points){savedState[side+'FormationPositions']=formationDrag.points;persist();log('Расстановка '+(side==='home'?'хозяев':'гостей')+' обновлена')}
     formationDrag=null;
   };
   marker.addEventListener('pointerup',finish);marker.addEventListener('pointercancel',finish);
   field.append(marker);
 });
}
function renderFormationEditor(){renderFormationMini('home');renderFormationMini('away')}
function resetFormation(side){
 savedState[side+'FormationPositions']=null;
 savedState[side+'Formation']=value(side+'Formation')||'4-3-3';
 persist();renderFormationMini(side);
}
function drawTextFit(text,x,y,maxWidth,size,color,weight=700,align='left'){let fontSize=size;const content=String(text??'');ctx.font=weight+' '+fontSize+'px system-ui,sans-serif';while(fontSize>7&&ctx.measureText(content).width>maxWidth){fontSize-=.5;ctx.font=weight+' '+fontSize+'px system-ui,sans-serif'}drawText(content,x,y,fontSize,color,weight,align)}
function drawRosterPanel(side,x,y,w,h,now){
 const home=side==='home',accent=home?getAccent():'#A9A0F5',name=value(home?'homeName':'awayName'),logo=home?'homeLogo':'awayLogo',code=getTeamCode(side);
 const starters=parseSquad(home?'homeSquad':'awaySquad').slice(0,11),subs=parseSquad(home?'homeSubs':'awaySubs').slice(0,10),coach=value(home?'homeCoach':'awayCoach'),s=W/1280;
 ctx.save();
 const panel=ctx.createLinearGradient(x,y,x+w,y+h);panel.addColorStop(0,'rgba(16,30,45,.98)');panel.addColorStop(1,'rgba(8,18,30,.98)');
 rounded(x,y,w,h,10*s,panel);ctx.strokeStyle='rgba(172,195,214,.19)';ctx.lineWidth=1*s;ctx.beginPath();ctx.roundRect(x,y,w,h,10*s);ctx.stroke();
 ctx.fillStyle=accent;ctx.fillRect(x+1*s,y+1*s,w-2*s,3*s);
 drawText(home?'ХОЗЯЕВА · СТАРТОВЫЙ СОСТАВ':'ГОСТИ · СТАРТОВЫЙ СОСТАВ',x+18*s,y+28*s,11*s,accent,950);
 drawText(starters.length+'/11',x+w-18*s,y+28*s,10*s,'#A4B5C4',850,'right');
 ctx.strokeStyle='rgba(255,255,255,.13)';ctx.beginPath();ctx.moveTo(x+16*s,y+49*s);ctx.lineTo(x+w-16*s,y+49*s);ctx.stroke();
 drawText('ОСНОВНОЙ СОСТАВ',x+18*s,y+68*s,10*s,'#D6E0E9',950);
 drawText('№',x+30*s,y+85*s,8*s,'#8297AA',900);
 drawText('ИГРОК',x+63*s,y+85*s,8*s,'#8297AA',900);
 drawText('ПОЗИЦИЯ',x+w-18*s,y+85*s,8*s,'#8297AA',900,'right');
 for(let i=0;i<11;i++){
   const cy=y+(105+i*21)*s,p=starters[i];
   if(i%2===0)rounded(x+14*s,cy-8.5*s,w-28*s,17*s,3*s,'rgba(255,255,255,.035)');
   if(p){
     rounded(x+18*s,cy-8*s,29*s,16*s,3*s,home?'rgba(82,104,232,.13)':'rgba(85,152,255,.14)');
     drawText(p.number||String(i+1),x+32.5*s,cy,9*s,accent,950,'center');
     drawTextFit(p.name.toUpperCase(),x+60*s,cy,w-170*s,11*s,'#F2F6FA',850);
     drawTextFit(p.position.toUpperCase(),x+w-18*s,cy,82*s,9*s,'#9BAFC0',800,'right');
   }
 }
 const subsY=y+350*s;
 drawText('ЗАПАСНЫЕ',x+18*s,subsY,10*s,'#D6E0E9',950);
 drawText(subs.length+' ИГРОКОВ',x+w-18*s,subsY,8*s,'#8DA2B4',800,'right');
 const colW=(w-42*s)/2;
 for(let i=0;i<10;i++){
   const p=subs[i],col=i<5?0:1,row=i%5,cx=x+17*s+col*colW,cy=y+(373+row*20)*s;
   if(p){
     rounded(cx,cy-7.5*s,25*s,15*s,3*s,'rgba(255,255,255,.045)');
     drawText(p.number||'—',cx+12.5*s,cy,8*s,accent,900,'center');
     drawTextFit(p.name.toUpperCase(),cx+31*s,cy,colW-90*s,9.5*s,'#DCE6EF',800);
     if(p.position)drawTextFit(p.position.toUpperCase(),cx+colW-5*s,cy,57*s,7.5*s,'#91A6B8',750,'right');
   }
 }
 if(!subs.length)drawText('ЗАПАСНЫЕ НЕ УКАЗАНЫ',x+18*s,y+376*s,8*s,'#8297AA',750);
 rounded(x+14*s,y+466*s,w-28*s,24*s,5*s,'rgba(255,255,255,.045)');
 drawText('ТРЕНЕР',x+25*s,y+478*s,8*s,accent,950);
 drawTextFit(coach||'НЕ УКАЗАН',x+85*s,y+478*s,w-112*s,10*s,coach?'#E8F0F6':'#8297AA',850);
 rounded(x+14*s,y+496*s,w-28*s,35*s,6*s,'rgba(255,255,255,.055)');
 drawLogo(logo,x+21*s,y+498*s,30*s,code,accent);
 drawText(code,x+64*s,y+513.5*s,15*s,'#FFFFFF',950);
 drawTextFit(name.toUpperCase(),x+108*s,y+513.5*s,w-131*s,10*s,'#B7C7D5',850);
 ctx.restore();
}
function drawTeamLineups(now){const s=W/1280;drawBackdrop(now);drawText('SKORESTREAM · ПРЕЗЕНТАЦИЯ МАТЧА',W/2,H*.035,8*s,'#839db5',900,'center');drawText('СОСТАВЫ КОМАНД',W/2,H*.085,29*s,'#f6f9fd',1000,'center');drawText(value('leagueName').toUpperCase(),W/2,H*.132,9*s,getAccent(),850,'center');ctx.strokeStyle='#ffffff28';ctx.lineWidth=1*s;ctx.beginPath();ctx.moveTo(W*.24,H*.158);ctx.lineTo(W*.76,H*.158);ctx.stroke();const margin=42*s,gap=20*s,panelW=(W-2*margin-gap)/2,panelY=H*.18,panelH=H*.745;drawRosterPanel('home',margin,panelY,panelW,panelH,now);drawRosterPanel('away',margin+panelW+gap,panelY,panelW,panelH,now);drawText('ОФИЦИАЛЬНЫЕ СОСТАВЫ КОМАНД',W/2,H*.965,7*s,'#668098',800,'center')}
function drawFormationPitch(x,y,w,h,side,scale){
 const s=scale||W/1280,players=parseSquad(side+'Squad').slice(0,11),points=getFormationPoints(side);
 rounded(x,y,w,h,8*s,'#FFFFFF');
 ctx.save();ctx.beginPath();ctx.roundRect(x,y,w,h,8*s);ctx.clip();
 ctx.strokeStyle='#5268E8';ctx.lineWidth=Math.max(1,1.5*s);
 const inset=Math.min(w,h)*.035;
 ctx.strokeRect(x+inset,y+inset,w-2*inset,h-2*inset);
 ctx.beginPath();ctx.moveTo(x+inset,y+h*.5);ctx.lineTo(x+w-inset,y+h*.5);ctx.stroke();
 ctx.beginPath();ctx.arc(x+w*.5,y+h*.5,Math.min(w,h)*.115,0,Math.PI*2);ctx.stroke();
 ctx.beginPath();ctx.arc(x+w*.5,y+inset,Math.min(w,h)*.12,0,Math.PI);ctx.stroke();
 ctx.beginPath();ctx.arc(x+w*.5,y+h-inset,Math.min(w,h)*.12,Math.PI,Math.PI*2);ctx.stroke();
 ctx.strokeRect(x+w*.28,y+inset,w*.44,h*.13);ctx.strokeRect(x+w*.28,y+h-inset-h*.13,w*.44,h*.13);
 ctx.fillStyle='#5268E8';ctx.beginPath();ctx.arc(x+w*.5,y+inset+h*.075,3*s,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(x+w*.5,y+h-inset-h*.075,3*s,0,Math.PI*2);ctx.fill();
 ctx.restore();
 points.forEach((point,index)=>{
   const p=players[index],px=x+point.x*w,py=y+point.y*h,r=Math.max(10*s,Math.min(w,h)*.025);
   ctx.save();ctx.shadowColor='rgba(0,0,0,.18)';ctx.shadowBlur=4*s;ctx.beginPath();ctx.arc(px,py,r,0,Math.PI*2);ctx.fillStyle='#3446A8';ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#FFFFFF';ctx.lineWidth=1.4*s;ctx.stroke();ctx.restore();
   drawText(p?.number||String(index+1),px,py,Math.max(8*s,r*.83),'#FFFFFF',950,'center');
   if(p?.name)drawTextFit(p.name.split(' ').slice(-1)[0].toUpperCase(),px,py+r+11*s,Math.min(w*.2,118*s),Math.max(7.5*s,9*s),'#3446A8',900,'center');
 });
}
function drawLineup(which,now){
 const home=which==='home',side=home?'home':'away',name=value(side+'Name')||(home?'ХОЗЯЕВА':'ГОСТИ'),formation=value(side+'Formation')||'4-3-3',s=W/1280;
 const subs=parseSquad(side==='home'?'homeSubs':'awaySubs').slice(0,10),coach=value(side+'Coach');
 drawBackdrop(now);
 drawText('СТАРТОВЫЙ СОСТАВ · '+(home?'ХОЗЯЕВА':'ГОСТИ'),W*.05,H*.07,10*s,'#b9b6d7',950);
 drawTextFit('СТАРТОВЫЙ СОСТАВ «'+name.toUpperCase()+'»',W*.05,H*.145,W*.9,34*s,'#FFFFFF',1000);
 drawText(formation,W*.95,H*.145,17*s,'#7d72de',950,'right');
 const pitchX=W*.055,pitchY=H*.21,pitchW=W*.65,pitchH=H*.70;
 drawFormationPitch(pitchX,pitchY,pitchW,pitchH,side,s);
 const bx=W*.735,by=pitchY,bw=W*.21,bh=pitchH;
 rounded(bx,by,bw,bh,10*s,'#3446A8');
 ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=2*s;ctx.beginPath();ctx.roundRect(bx,by,bw,bh,10*s);ctx.stroke();
 rounded(bx+bw*.08,by+bh*.04,bw*.84,34*s,6*s,'#FFFFFF');
 drawText('ГЛ. ТРЕНЕР',bx+bw*.5,by+bh*.04+17*s,13*s,'#3446A8',950,'center');
 drawTextFit(coach||'НЕ УКАЗАН',bx+bw*.5,by+bh*.17,bw*.82,Math.max(13*s,18*s),'#FFFFFF',950,'center');
 rounded(bx+bw*.08,by+bh*.25,bw*.84,bh*.70,7*s,'#FFFFFF');
 rounded(bx+bw*.14,by+bh*.28,bw*.72,31*s,5*s,'#3446A8');
 drawText('ЗАПАСНЫЕ',bx+bw*.5,by+bh*.28+15*s,12*s,'#FFFFFF',950,'center');
 const colW=bw*.34;
 subs.forEach((p,i)=>{
   const col=i<5?0:1,row=i%5,tx=bx+bw*.14+col*(bw*.38),ty=by+bh*.36+row*(bh*.105);
   drawText((p.number?p.number+' · ':'')+p.name,tx,ty,Math.max(7.5*s,9*s),'#3446A8',900);
 });
 if(!subs.length)drawText('СПИСОК ПУСТ',bx+bw*.5,by+bh*.48,9*s,'#7A8498',800,'center');
 drawText(value('leagueName').toUpperCase(),W*.055,H*.955,9*s,'#b9b6d7',850);
 drawText('SKORESTREAM · ПРЕЗЕНТАЦИЯ МАТЧА',W*.95,H*.955,8*s,'#8c88b3',800,'right');
}
function drawOfficials(now){const s=W/1280;drawBackdrop(now);drawHeader('СУДЕЙСКАЯ БРИГАДА','СУДЕЙСКАЯ БРИГАДА',now);
 const officials=[['ГЛАВНЫЙ СУДЬЯ',value('refMain')],['ПОМОЩНИК СУДЬИ №1',value('refAssistant1')],['ПОМОЩНИК СУДЬИ №2',value('refAssistant2')],['ЧЕТВЁРТЫЙ СУДЬЯ',value('refFourth')],['ИНСПЕКТОР МАТЧА',value('refInspector')]].filter(o=>o[1]);
 rounded(W*.27,H*.42,W*.46,H*.4,13*s,'rgba(4,16,29,.78)');
 if(!officials.length)drawText('СУДЕЙСКАЯ БРИГАДА НЕ ЗАПОЛНЕНА',W*.5,H*.61,15*s,'#94abc0',850,'center');
 officials.forEach((o,i)=>{const y=H*.48+i*42*s;if(y>H*.8)return;drawText(o[0],W*.31,y,9*s,getAccent(),850);drawText(o[1],W*.69,y,13*s,'#fff',850,'right')})}
function drawMatchday(now){
 const s=W/1280,accent=getAccent(),meta=getPreparationMeta();drawBackdrop(now);
 // Balanced two-card layout: each club has its own fixed area, crest and name never overlap.
 drawText('SKORESTREAM',W*.07,H*.075,9*s,'#BFC8DA',850);
 drawText('ДО МАТЧА',W*.07,H*.155,27*s,'#FFFFFF',950);
 drawTextFit((value('leagueName')||'ЧЕМПИОНАТ').toUpperCase(),W*.93,H*.12,W*.48,9*s,'#A9B4CB',850,'right');
 const cardY=H*.255,cardH=H*.49,cardW=W*.365,leftX=W*.075,rightX=W*.56;
 rounded(leftX,cardY,cardW,cardH,13*s,'rgba(248,250,255,.97)');
 rounded(rightX,cardY,cardW,cardH,13*s,'rgba(248,250,255,.97)');
 const logoSize=Math.min(W*.115,H*.235);
 drawLogo('homeLogo',leftX+(cardW-logoSize)/2,cardY+H*.045,logoSize,value('homeName'),accent);
 drawLogo('awayLogo',rightX+(cardW-logoSize)/2,cardY+H*.045,logoSize,value('awayName'),'#7767D8');
 drawTextFit((value('homeName')||'ХОЗЯЕВА').toUpperCase(),leftX+cardW/2,cardY+H*.345,cardW*.86,18*s,'#202B40',950,'center');
 drawTextFit((value('awayName')||'ГОСТИ').toUpperCase(),rightX+cardW/2,cardY+H*.345,cardW*.86,18*s,'#202B40',950,'center');
 drawText(getTeamCode('home'),leftX+cardW/2,cardY+H*.415,9*s,'#65718A',900,'center');
 drawText(getTeamCode('away'),rightX+cardW/2,cardY+H*.415,9*s,'#65718A',900,'center');
 rounded(W*.455,H*.445,W*.09,H*.105,10*s,'#5868E8');
 drawText('VS',W*.5,H*.512,17*s,'#FFFFFF',950,'center');
 const details=[meta.matchDate?new Date(meta.matchDate+'T12:00:00').toLocaleDateString('ru-RU'):'',meta.matchTime||'',meta.matchVenue||''].filter(Boolean);
 rounded(W*.075,H*.805,W*.85,H*.105,9*s,'rgba(248,250,255,.97)');
 drawTextFit((value('leagueName')||'ЧЕМПИОНАТ').toUpperCase(),W*.5,H*.842,W*.78,9*s,'#5868E8',900,'center');
 if(details.length)drawTextFit(details.join('   ·   '),W*.5,H*.885,W*.78,8*s,'#48546B',750,'center');
 drawText(wallClock(),W*.93,H*.075,8*s,'#A9B4CB',750,'right');
}
function drawHalftime(now){
 const s=W/1280;drawBackdrop(now);drawText('ПЕРЕРЫВ',W*.07,H*.13,38*s,'#FFFFFF',1000);drawText('ИТОГ ПЕРВОГО ТАЙМА',W*.07,H*.19,11*s,getAccent(),900);
 const x=W*.12,y=H*.31,w=W*.76,h=H*.43;
 rounded(x,y,w,h,16*s,'rgba(244,250,246,.97)');
 drawLogo('homeLogo',x+w*.12,y+h*.18,104*s,value('homeName'),getAccent());
 drawLogo('awayLogo',x+w*.73,y+h*.18,104*s,value('awayName'),'#5268E8');
 drawTextFit(value('homeName').toUpperCase(),x+w*.25,y+h*.78,w*.25,11*s,'#34415A',900,'center');
 drawTextFit(value('awayName').toUpperCase(),x+w*.75,y+h*.78,w*.25,11*s,'#34415A',900,'center');
 drawText(String(scoreHome)+' : '+String(scoreAway),W*.5,y+h*.52,48*s,'#5268E8',1000,'center');
 rounded(W*.25,H*.82,W*.5,H*.075,8*s,'#5268E8');
 drawText('ВОЗВРАЩАЕМСЯ ПОСЛЕ ПЕРЕРЫВА',W*.5,H*.87,10*s,'#FFFFFF',900,'center');
}
function drawStats(now){const s=W/1280;drawBackdrop(now);drawHeader('СТАТИСТИКА МАТЧА','СТАТИСТИКА МАТЧА',now);const poss=Math.max(0,Math.min(100,Number(value('homePossession'))||50)),rows=[['ВЛАДЕНИЕ',poss,100-poss],['УДАРЫ',Number(value('homeShots'))||0,Number(value('awayShots'))||0],['В СТВОР',Number(value('homeShotsTarget'))||0,Number(value('awayShotsTarget'))||0],['УГЛОВЫЕ',Number(value('homeCorners'))||0,Number(value('awayCorners'))||0],['ФОЛЫ',Number(value('homeFouls'))||0,Number(value('awayFouls'))||0],['ЖЁЛТЫЕ',Number(value('homeYellow'))||0,Number(value('awayYellow'))||0],['КРАСНЫЕ',Number(value('homeRed'))||0,Number(value('awayRed'))||0]];drawTextFit(value('homeName').toUpperCase(),W*.18,H*.25,W*.28,16*s,'#FFFFFF',950,'center');drawTextFit(value('awayName').toUpperCase(),W*.82,H*.25,W*.28,16*s,'#FFFFFF',950,'center');const baseY=H*.405;rows.forEach((r,i)=>{const y=baseY+i*42*s,max=Math.max(1,r[1],r[2]),barW=W*.27;drawText(String(r[1]),W*.18,y,13*s,'#f1f7fc',950,'center');drawText(r[0],W*.5,y,9*s,'#9bb2c8',900,'center');drawText(String(r[2]),W*.82,y,13*s,'#f1f7fc',950,'center');rounded(W*.28,y-7*s,barW,5*s,'#193149');rounded(W*.28,y-7*s,barW*(r[1]/max),5*s,getAccent());rounded(W*.5+W*.22,y-7*s,barW,5*s,'#E9EDFF');rounded(W*.5+W*.22,y-7*s,barW*(r[2]/max),5*s,'#A9A0F5')});drawText(scoreHome+' : '+scoreAway,W/2,H*.91,20*s,'#fff',1000,'center')}
function drawStandings(now){const s=W/1280;drawBackdrop(now);drawHeader('ТУРНИРНАЯ ТАБЛИЦА','ТАБЛИЦА ЧЕМПИОНАТА',now);const rows=value('standingsData').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(x=>x.split(';').map(y=>y.trim()));const x=W*.17,y=H*.26,w=W*.66,rowH=40*s;rounded(x,y,w,rows.length*rowH+58*s,12*s,'rgba(4,16,29,.84)');const heads=['#','КОМАНДА','И','В','Н','П','О'];const cols=[.045,.39,.56,.64,.72,.80,.92];heads.forEach((h,i)=>drawText(h,x+w*cols[i],y+25*s,9*s,getAccent(),950,i===1?'left':'center'));rows.slice(0,11).forEach((r,i)=>{const yy=y+61*s+i*rowH;if(i%2===0)rounded(x+10*s,yy-14*s,w-20*s,28*s,4*s,'rgba(255,255,255,.035)');const vals=[String(i+1),r[0]||'',r[1]||'',r[2]||'',r[3]||'',r[4]||'',r[5]||''];vals.forEach((v,j)=>drawTextFit(v,x+w*cols[j],yy,j===1?w*.31:35*s,j===1?10*s:9*s,j===0&&i===0?getAccent():'#e5eef7',j===0?950:800,j===1?'left':'center'))});if(!rows.length)drawText('ДОБАВЬТЕ ДАННЫЕ В РАЗДЕЛЕ «СТАТИСТИКА»',W/2,H*.55,13*s,'#a9bfd2',850,'center')}
function drawFulltime(now){
 const s=W/1280;drawBackdrop(now);
 drawText('ФИНАЛЬНЫЙ СВИСТОК',W*.07,H*.13,35*s,'#FFFFFF',1000);
 drawText('ИТОГОВЫЙ СЧЁТ',W*.07,H*.19,11*s,getAccent(),900);
 const x=W*.12,y=H*.31,w=W*.76,h=H*.43;
 rounded(x,y,w,h,16*s,'rgba(244,250,246,.97)');
 drawLogo('homeLogo',x+w*.12,y+h*.17,104*s,value('homeName'),getAccent());
 drawLogo('awayLogo',x+w*.73,y+h*.17,104*s,value('awayName'),'#5268E8');
 drawTextFit(value('homeName').toUpperCase(),x+w*.25,y+h*.78,w*.25,11*s,'#34415A',900,'center');
 drawTextFit(value('awayName').toUpperCase(),x+w*.75,y+h*.78,w*.25,11*s,'#34415A',900,'center');
 rounded(W*.385,y+h*.34,W*.23,h*.31,10*s,'#5268E8');
 drawText(String(scoreHome)+' : '+String(scoreAway),W*.5,y+h*.50,38*s,'#FFFFFF',1000,'center');
 drawText(value('leagueName').toUpperCase(),W*.5,H*.82,10*s,'#D6DDF0',900,'center');
 drawText('БЛАГОДАРИМ ЗА ПРОСМОТР',W*.5,H*.89,12*s,getAccent(),950,'center');
 drawText(wallClock(),W*.94,H*.95,8*s,'#aaa7c7',750,'right');
}
function updatePlayerPortraitPreview(){const box=$('playerPortraitPreview');if(!box)return;box.replaceChildren();if(savedState.playerPortrait){const img=document.createElement('img');img.src=savedState.playerPortrait;img.alt='Фото игрока';box.append(img)}else box.textContent=value('playerNumber')||'№'}
function drawPlayerProfile(now){const s=W/1280,home=value('playerTeam')!=='away',name=value('playerName')||'ИМЯ ИГРОКА',number=value('playerNumber')||'—',position=value('playerPosition')||'ИГРОВАЯ ПОЗИЦИЯ',teamName=value(home?'homeName':'awayName'),accent=home?getAccent():'#A9A0F5';drawBackdrop(now);drawText('SKORESTREAM · ИГРОК МАТЧА',W/2,H*.07,9*s,'#89a4bc',900,'center');drawText('ИГРОК МАТЧА',W/2,H*.16,27*s,'#f6f9fd',1000,'center');rounded(W*.13,H*.25,W*.74,H*.62,14*s,'rgba(4,16,29,.86)');ctx.strokeStyle=accent;ctx.lineWidth=2*s;ctx.beginPath();ctx.roundRect(W*.13,H*.25,W*.74,H*.62,14*s);ctx.stroke();const img=imageFromData(savedState.playerPortrait);if(img){ctx.save();ctx.beginPath();ctx.roundRect(W*.17,H*.3,W*.29,H*.52,9*s);ctx.clip();fitImage(img,W*.17,H*.3,W*.29,H*.52,false);ctx.restore()}else{rounded(W*.17,H*.3,W*.29,H*.52,9*s,'#34415A');drawText(number,W*.315,H*.54,82*s,accent,1000,'center');drawText('ИГРОК',W*.315,H*.72,9*s,'#7f98af',900,'center')}drawTextFit(teamName.toUpperCase(),W*.54,H*.36,W*.36,13*s,'#d7e5f2',900);drawTextFit(name.toUpperCase(),W*.54,H*.57,W*.36,27*s,'#fff',1000);drawText('№ '+number,W*.54,H*.68,19*s,accent,950);drawTextFit(position.toUpperCase(),W*.54,H*.76,W*.36,12*s,'#a9bfd2',850);drawText(value('leagueName').toUpperCase(),W/2,H*.93,8*s,'#7892a9',850,'center')}
function drawAdScene(now){const s=W/1280;drawBackdrop(now);if(!activeAd){drawHeader('ПАРТНЁР ТРАНСЛЯЦИИ','РЕКЛАМНАЯ СЦЕНА',now);return}const img=imageFromData(activeAd.image);if(img){const maxW=W*.62,maxH=H*.54;fitImage(img,W*.19,H*.17,maxW,maxH,true)}else{rounded(W*.4,H*.25,160*s,110*s,12*s,'#FFFFFF');drawText('ПАРТНЁР',W*.5,H*.305,19*s,'#3446A8',950,'center')}drawText(activeAd.name.toUpperCase(),W*.5,H*.77,29*s,'#fff',950,'center');drawText(activeAd.headline||'ПАРТНЁР МАТЧА',W*.5,H*.84,17*s,getAccent(),850,'center');if(activeAd.copy)drawText(activeAd.copy,W*.5,H*.9,11*s,'#a8bfd2',750,'center')}
function drawScenePreview(target,selected,now){
 if(!target)return;
 const previous={canvas,ctx,W,H,scene,stinger};
 try{
   canvas=target;ctx=target.getContext('2d',{alpha:false});W=target.width;H=target.height;scene=selected;stinger=null;
   ctx.fillStyle='#02060b';ctx.fillRect(0,0,W,H);
   if(scene==='live'){if(stream&&cameraVideo.readyState>=2)drawCover(cameraVideo);else drawStudioStandby(now);drawLiveOverlay(now)}
   else if(scene==='lineups')drawTeamLineups(now);
   else if(scene==='homeLineup')drawLineup('home',now);
   else if(scene==='awayLineup')drawLineup('away',now);
   else if(scene==='officials')drawOfficials(now);
   else if(scene==='halftime')drawHalftime(now);
   else if(scene==='stats')drawStats(now);
   else if(scene==='standings')drawStandings(now);
   else if(scene==='shootoutGraphic')drawPenaltyShootout(now);
   else if(scene==='goalGraphic'||scene==='substitutionGraphic'||scene==='yellowCardGraphic'||scene==='redCardGraphic')drawGraphicsEvent(scene,now);
   else if(scene==='seasonStats')drawSeasonStats(now);
   else if(scene==='playerProfile')drawPlayerProfile(now);
   else if(scene==='fulltime')drawFulltime(now);
   else if(scene==='pregame')drawMatchday(now);
   else if(scene==='ad')drawAdScene(now);
   else{drawBackdrop(now);drawText('ПРЕДПРОСМОТР ГРАФИКИ',W/2,H/2,22,'#fff',900,'center')}
 }catch(error){console.warn('Scene preview:',error)}
 finally{canvas=previous.canvas;ctx=previous.ctx;W=previous.W;H=previous.H;scene=previous.scene;stinger=previous.stinger}
}
function renderDirectorPreview(now){drawScenePreview($('previewCanvas'),previewScene,now)}
 function renderGraphicsPreview(now){
  const target=$('graphicsPreviewCanvas'),panel=$('tab-graphics');
  if(!target||!panel?.classList.contains('active'))return;
  drawScenePreview(target,graphicsPreviewScene,now);
  const label=$('graphicsPreviewLabel');
  if(label)label.textContent=(graphicSceneLabels[graphicsPreviewScene]||graphicsPreviewScene||'ГРАФИКА').split(' · ')[0].toUpperCase();
 }
function render(now){ctx.fillStyle='#02060b';ctx.fillRect(0,0,W,H);
 if(scene==='stinger'&&stinger)drawBrandStinger(now);
 else if(scene==='live'){if(stream&&cameraVideo.readyState>=2)drawCover(cameraVideo);else drawStudioStandby(now);drawLiveOverlay(now)}
 else if(scene==='homeLineup')drawLineup('home',now);
 else if(scene==='awayLineup')drawLineup('away',now);
 else if(scene==='officials')drawOfficials(now);
 else if(scene==='halftime')drawHalftime(now);
 else if(scene==='stats')drawStats(now);
 else if(scene==='standings')drawStandings(now);
 else if(scene==='shootoutGraphic')drawPenaltyShootout(now);
 else if(scene==='goalGraphic'||scene==='substitutionGraphic'||scene==='yellowCardGraphic'||scene==='redCardGraphic')drawGraphicsEvent(scene,now);
 else if(scene==='seasonStats')drawSeasonStats(now);
 else if(scene==='playerProfile')drawPlayerProfile(now);
 else if(scene==='fulltime')drawFulltime(now);
 else if(scene==='lineups')drawTeamLineups(now);
 else if(scene==='pregame')drawMatchday(now);
 else if(scene==='ad')drawAdScene(now);
 if(scene==='replay'&&replayVideo.readyState>=2){ctx.drawImage(replayVideo,0,0,W,H);drawText('ПОВТОР',W*.08,H*.09,18,'#fff',950)}
 if(replayPipActive)drawReplayPip(now);
 renderDirectorPreview(now);renderGraphicsPreview(now);updateStudioMonitors();updateAudioMeter();$('statsHomeLabel').textContent=value('homeName')||'ХОЗЯЕВА';$('statsAwayLabel').textContent=value('awayName')||'ГОСТИ';const ps=$('programSceneState');if(ps)ps.textContent=(graphicSceneLabels[scene]||scene).toUpperCase();const vs=$('previewSceneState');if(vs)vs.textContent=(graphicSceneLabels[previewScene]||previewScene).toUpperCase();const cs=$('directorCameraState');if(cs)cs.textContent=stream?'ПОДКЛЮЧЕНО':'ОЖИДАНИЕ';const rs=$('directorRecordState');if(rs)rs.textContent=recorder&&recorder.state==='recording'?'ЗАПИСЬ':'ВЫКЛ.';
 requestAnimationFrame(render)}
function transitionTo(next,label){scene='stinger';stinger={at:performance.now(),next,label:label||next.toUpperCase()};setStatus('ПЕРЕХОД',false);log('Переход: '+(label||next))}
function showScene(next,label){if(next==='ad'&&!activeAd)activeAd=getActiveAd();if(next==='ad'&&!activeAd){alert('Сначала добавьте и выберите рекламный материал.');return}transitionTo(next,label);setTab(next==='ad'?'graphics':next==='stats'||next==='standings'||next==='seasonStats'?'stats':next==='playerProfile'||next==='lineups'||next.includes('Lineup')||next==='officials'?'teams':next==='live'?'match':'graphics')}
function setTab(tab){const navTab=tab==='replay'?'director':tab==='settings'?'stats':tab;document.querySelectorAll('.tabs .tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===navTab));document.querySelectorAll('.tab-panel').forEach(p=>p.classList.toggle('active',p.id==='tab-'+tab));document.querySelectorAll('[data-open-tab]').forEach(b=>b.classList.toggle('active',b.dataset.openTab===tab))}
function setEvent(title,subtitle,color){eventBanner={title,subtitle,at:performance.now(),color:color||getAccent()}}
function updatePenaltyUI(){
 $('penaltyHomeScore').textContent=String(penaltyHome);
 $('penaltyAwayScore').textContent=String(penaltyAway);
 $('penaltyHomeCode').textContent=getTeamCode('home');
 $('penaltyAwayCode').textContent=getTeamCode('away');
 $('penaltyStatus').textContent=value('penaltyMode')==='on'?'В ЭФИРЕ':'ВЫКЛ.';
 $('penaltyStatus').classList.toggle('active',value('penaltyMode')==='on');
 if($('penaltyHomePlus'))$('penaltyHomePlus').disabled=value('penaltyMode')!=='on';
 if($('penaltyAwayPlus'))$('penaltyAwayPlus').disabled=value('penaltyMode')!=='on';
 if($('penaltyHomeMinus'))$('penaltyHomeMinus').disabled=value('penaltyMode')!=='on';
 if($('penaltyAwayMinus'))$('penaltyAwayMinus').disabled=value('penaltyMode')!=='on';
 savedState.penaltyHome=penaltyHome;savedState.penaltyAway=penaltyAway;savedState.penaltyRound=penaltyRound;
}
function updateScore(){
 $('homeScore').textContent=String(scoreHome);$('awayScore').textContent=String(scoreAway);
 $('homeScoreCode').textContent=getTeamCode('home');$('awayScoreCode').textContent=getTeamCode('away');
 updatePenaltyUI();
}
function updateClock(){
 if(clockRunning)clockSeconds=clockFrame+Math.floor((performance.now()-clockAnchor)/1000);
 const clock=$('matchClock');if(clock)clock.textContent=broadcastClockText();
 const added=$('addedTimeDisplay');if(added)added.textContent=addedTimeLabel();
 if(recorder&&recorder.state==='recording'&&performance.now()-lastTimelineWrite>=500){
   clockTimeline.push({period:activePeriod,clockSeconds,recordSeconds:(performance.now()-recordStartedAt)/1000});
   if(clockTimeline.length>18000)clockTimeline.shift();
   lastTimelineWrite=performance.now();
 }
}
setInterval(updateClock,200);
function adjustScore(side,delta,options={}){if(side==='home'){scoreHome=Math.max(0,Math.min(99,scoreHome+delta));scorePulse.home=performance.now()}else{scoreAway=Math.max(0,Math.min(99,scoreAway+delta));scorePulse.away=performance.now()}updateScore();const name=value(side==='home'?'homeName':'awayName');if(options.log!==false)log((delta>0?'Гол: ':'Изменение счёта: ')+name);if(delta>0){setEvent('ГОЛ',name,getAccent());if(options.recordMoment!==false)saveMoment('ГОЛ · '+name)}}
function parseImageFile(file,maxW,maxH){return new Promise((resolve,reject)=>{if(!file||!file.type.startsWith('image/'))return reject(new Error('Выбери изображение'));if(file.size>12*1024*1024)return reject(new Error('Файл больше 12 МБ'));const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{try{const scale=Math.min(1,maxW/img.naturalWidth,maxH/img.naturalHeight),w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale)),c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);const data=c.toDataURL('image/webp',.84);URL.revokeObjectURL(url);resolve(data)}catch(e){URL.revokeObjectURL(url);reject(e)}};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Не удалось прочитать изображение'))};img.src=url})}
function parsePngLogo(file,maxW,maxH){return new Promise((resolve,reject)=>{if(!file||file.type!=='image/png')return reject(new Error('Эмблему нужно загрузить в формате PNG.'));if(file.size>12*1024*1024)return reject(new Error('PNG-файл больше 12 МБ.'));const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{try{const scale=Math.min(1,maxW/img.naturalWidth,maxH/img.naturalHeight),w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale)),c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);const data=c.toDataURL('image/png');URL.revokeObjectURL(url);resolve(data)}catch(e){URL.revokeObjectURL(url);reject(e)}};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Не удалось прочитать PNG-файл'))};img.src=url})}
function showLogoPreview(id,data,letter){const el=$(id);if(!el)return;el.replaceChildren();if(data){const img=document.createElement('img');img.src=data;img.alt='Эмблема';el.append(img)}else el.textContent=letter}
function refreshBrandPreviews(){showLogoPreview('homeLogoPreview',savedState.homeLogo,value('homeName').slice(0,1)||'H');showLogoPreview('awayLogoPreview',savedState.awayLogo,value('awayName').slice(0,1)||'A');$('homeLogoStatus').textContent=savedState.homeLogo?'PNG ГОТОВ':'PNG НЕ ДОБАВЛЕН';$('awayLogoStatus').textContent=savedState.awayLogo?'PNG ГОТОВ':'PNG НЕ ДОБАВЛЕН'}
function renderAdList(){const list=$('adList');list.replaceChildren();$('adCount').textContent=savedState.ads.length+' РЕКЛАМЫ';if(!savedState.ads.length){const empty=document.createElement('div');empty.className='empty-note';empty.textContent='Добавьте баннер или логотип партнёра.';list.append(empty);$('playAd').disabled=true;return}
 savedState.ads.forEach(ad=>{const row=document.createElement('div');row.className='ad-item';if(ad.image){const img=document.createElement('img');img.src=ad.image;row.append(img)}const name=document.createElement('span');name.textContent=ad.name;const select=document.createElement('button');select.textContent=activeAdId===ad.id?'✓':'ВЫБРАТЬ';select.onclick=()=>{activeAdId=ad.id;renderAdList();log('Выбран партнёр: '+ad.name)};const del=document.createElement('button');del.textContent='×';del.title='Удалить';del.onclick=()=>{savedState.ads=savedState.ads.filter(x=>x.id!==ad.id);if(activeAdId===ad.id)activeAdId=savedState.ads[0]?.id||null;persist();renderAdList()};row.append(name,select,del);list.append(row)});$('playAd').disabled=!activeAdId}
function getActiveAd(){return savedState.ads.find(a=>a.id===activeAdId)||null}
let activeAd=null;
function playAd(){activeAd=getActiveAd();if(!activeAd){alert('Выбери рекламный материал.');return}activeAd.duration=Number(value('adDuration'))||12;activeAd.started=performance.now();activeAd.format=value('adFormat')||'full';adVisible=true;
 if(adTimer)clearTimeout(adTimer);if(activeAd.format==='banner'){scene='live';setStatus('РЕКЛАМА В ЭФИРЕ',true)}else transitionTo('ad','ПРЕЗЕНТАЦИЯ ПАРТНЁРА');
 adTimer=setTimeout(()=>stopAd(true),activeAd.duration*1000);log('Реклама в эфире: '+activeAd.name)}
function stopAd(logIt=true){if(adTimer)clearTimeout(adTimer);adTimer=null;adVisible=false;activeAd=null;if(scene==='ad'||scene==='stinger')scene='live';setStatus(stream?'КАМЕРА АКТИВНА':'СТУДИЯ ГОТОВА',!!stream);if(logIt)log('Рекламная вставка завершена')}
async function refreshMediaDevices(){if(!navigator.mediaDevices?.enumerateDevices)return;try{const devices=await navigator.mediaDevices.enumerateDevices();const fill=(id,kind,label)=>{const select=$(id),current=select.value;select.replaceChildren(new Option('Автоматически',''));devices.filter(d=>d.kind===kind).forEach((d,i)=>select.add(new Option(d.label||label+' '+(i+1),d.deviceId)));if([...select.options].some(o=>o.value===current))select.value=current};fill('cameraDevice','videoinput','Камера');fill('audioDevice','audioinput','Микрофон')}catch(e){log('Не удалось получить список медиаустройств')}}
async function setupAudioPipeline(sourceStream){closeAudioPipeline();const tracks=sourceStream.getAudioTracks();if(!tracks.length)return;try{const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)return;audioContext=new AudioCtx();await audioContext.resume();micSource=audioContext.createMediaStreamSource(new MediaStream(tracks));micGain=audioContext.createGain();audioAnalyser=audioContext.createAnalyser();audioAnalyser.fftSize=256;audioDestination=audioContext.createMediaStreamDestination();micSource.connect(micGain);micGain.connect(audioAnalyser);micGain.connect(audioDestination);applyMicGain()}catch(e){console.warn('Audio routing unavailable:',e);closeAudioPipeline()}}
function closeAudioPipeline(){try{micSource?.disconnect();micGain?.disconnect();audioAnalyser?.disconnect();audioContext?.close()}catch(e){}audioContext=null;micSource=null;micGain=null;audioAnalyser=null;audioDestination=null}
function applyMicGain(){if(micGain)micGain.gain.value=micMuted?0:Number($('micVolume')?.value??100)/100}
function updateAudioMeter(){if(!audioAnalyser)return;const data=new Uint8Array(audioAnalyser.fftSize);audioAnalyser.getByteTimeDomainData(data);let sum=0;for(const n of data){const v=(n-128)/128;sum+=v*v}const rms=Math.sqrt(sum/data.length),level=Math.min(100,Math.max(0,rms*230)),meter=$('audioLevel'),label=$('audioLevelLabel');if(meter)meter.style.width=level+'%';if(label)label.textContent=level>1?(20*Math.log10(rms)).toFixed(0)+' dB':'— dB'}
async function startCamera(){setCanvasProfile();const [width,height]=value('resolution').split('x').map(Number),device=value('cameraDevice'),audioDeviceId=value('audioDevice');const video={width:{ideal:width},height:{ideal:height},frameRate:{ideal:Number(value('fps'))}};if(device)video.deviceId={exact:device};else video.facingMode={ideal:facing};const audio={echoCancellation:true,noiseSuppression:true};if(audioDeviceId)audio.deviceId={exact:audioDeviceId};stream=await navigator.mediaDevices.getUserMedia({video,audio});cameraVideo.srcObject=stream;await cameraVideo.play();await setupAudioPipeline(stream);await refreshMediaDevices();$('frameEmpty').style.display='none';setControlLabel('cameraBtn','КАМЕРА ВЫКЛ.');$('flipBtn').disabled=false;$('recordBtn').disabled=false;$('cameraInfo').textContent='Источник: '+cameraVideo.videoWidth+'×'+cameraVideo.videoHeight;setStatus('КАМЕРА АКТИВНА',true);log('Камера подключена · '+cameraVideo.videoWidth+'×'+cameraVideo.videoHeight)}
function stopCamera(){if(recorder&&recorder.state==='recording'){alert('Сначала останови запись.');return}if(stream)stream.getTracks().forEach(t=>t.stop());closeAudioPipeline();stream=null;cameraVideo.srcObject=null;$('frameEmpty').style.display='flex';setControlLabel('cameraBtn','КАМЕРА');$('flipBtn').disabled=true;$('recordBtn').disabled=true;$('cameraInfo').textContent='Источник: не подключён';setStatus('СТУДИЯ ГОТОВА',false)}
$('cameraBtn').onclick=async()=>{try{if(stream)stopCamera();else await startCamera()}catch(e){alert('Камера недоступна: '+e.message+' Проверь защищённое соединение и разрешение браузера.')}};
$('flipBtn').onclick=async()=>{if(!stream)return;if(recorder&&recorder.state==='recording'){alert('Останови запись перед переключением камеры.');return}facing=facing==='environment'?'user':'environment';$('cameraDevice').value='';stream.getTracks().forEach(t=>t.stop());closeAudioPipeline();stream=null;cameraVideo.srcObject=null;try{await startCamera()}catch(e){alert('Не удалось переключить камеру: '+e.message)}};
$('homePlus').onclick=()=>adjustScore('home',1);$('homeMinus').onclick=()=>adjustScore('home',-1);$('awayPlus').onclick=()=>adjustScore('away',1);$('awayMinus').onclick=()=>adjustScore('away',-1);
$('clockStart').onclick=()=>{if(clockRunning){clockFrame=clockSeconds;clockRunning=false;setControlLabel('clockStart','ПРОДОЛЖИТЬ')}else{clockAnchor=performance.now();clockRunning=true;setControlLabel('clockStart','ПАУЗА')}};
$('clockReset').onclick=()=>{clockRunning=false;clockSeconds=0;clockFrame=0;setControlLabel('clockStart','СТАРТ');updateClock();log('Таймер сброшен')};
$('addedMinutes').addEventListener('change',()=>{const n=Math.max(0,Math.min(30,Number(value('addedMinutes'))||0));$('addedMinutes').value=String(n);savedState.addedMinutes=String(n);persist();updateClock()});
document.querySelectorAll('.period-button').forEach(b=>b.addEventListener('click',()=>{if(activePeriod!==b.dataset.period){activePeriod=b.dataset.period;clockRunning=false;clockSeconds=0;clockFrame=0;setControlLabel('clockStart','СТАРТ');updateClock();document.querySelectorAll('.period-button').forEach(x=>x.classList.toggle('active',x===b));log('Период: '+b.textContent+' · таймер нового периода сброшен')}}));
function recordMatchEvent(type,color,options={}){
 const side=options.side||value('eventTeam')||'home',team=value(side==='home'?'homeName':'awayName'),player=value('eventPlayer'),assist=value('eventAssist'),out=value('eventPlayerOut');
 const event={id:String(Date.now()+Math.random()),period:activePeriod,clock:clockText(),minute:matchMinuteLabel(),type,side,team,player,assist:type==='ГОЛ'?assist:'',out,seasonName:currentSeasonName()};
 if(options.penaltyBefore)event.penaltyBefore={...options.penaltyBefore};
 matchEvents.push(event);if(matchEvents.length>200)matchEvents.shift();
 if(type==='ГОЛ')addSeasonPlayerStat(side,player,'goals');
 if(type==='ГОЛ'&&assist)addSeasonPlayerStat(side,assist,'assists');
 if(type==='ЖЁЛТАЯ КАРТОЧКА')addSeasonPlayerStat(side,player,'yellow');
 if(type==='КРАСНАЯ КАРТОЧКА')addSeasonPlayerStat(side,player,'red');
 const subtitle=[team,player,assist?'ПАС: '+assist:'',out?'← '+out:'',matchMinuteLabel()].filter(Boolean).join(' · ');
 setEvent(type,subtitle,color);
 event.momentId=saveMoment(type+(player?' · '+player:''));
 savedState.matchEvents=matchEvents;persist();renderMatchEvents();updatePlayerStatsUI();
 log(type+' · '+team+(player?' · '+player:'')+(assist?' · пас: '+assist:''));
}
$('goalEvent').onclick=()=>{const side=value('eventTeam')||'home';adjustScore(side,1,{log:false,recordMoment:false});recordMatchEvent('ГОЛ',getAccent(),{side})};
$('yellowEvent').onclick=()=>{const id=(value('eventTeam')||'home')==='home'?'homeYellow':'awayYellow';$(id).value=String((Number(value(id))||0)+1);savedState[id]=$(id).value;persist();recordMatchEvent('ЖЁЛТАЯ КАРТОЧКА','#ffcf61')};
$('redEvent').onclick=()=>{const id=(value('eventTeam')||'home')==='home'?'homeRed':'awayRed';$(id).value=String((Number(value(id))||0)+1);savedState[id]=$(id).value;persist();recordMatchEvent('КРАСНАЯ КАРТОЧКА','#ff536c')};
$('subEvent').onclick=()=>recordMatchEvent('ЗАМЕНА','#76A5DC');
function addPenalty(side,delta){
 if(value('penaltyMode')!=='on'){alert('Сначала включи режим серии пенальти.');return}
 if(side==='home')penaltyHome=Math.max(0,Math.min(30,penaltyHome+delta));
 else penaltyAway=Math.max(0,Math.min(30,penaltyAway+delta));
 updatePenaltyUI();persist();
}
$('penaltyHomePlus').onclick=()=>addPenalty('home',1);
$('penaltyHomeMinus').onclick=()=>addPenalty('home',-1);
$('penaltyAwayPlus').onclick=()=>addPenalty('away',1);
$('penaltyAwayMinus').onclick=()=>addPenalty('away',-1);
$('penaltyMode').addEventListener('change',()=>{persist();updatePenaltyUI();log(value('penaltyMode')==='on'?'Серия пенальти включена':'Серия пенальти выключена')});
$('penaltyRound').addEventListener('change',()=>{penaltyRound=Math.max(1,Math.min(20,Number(value('penaltyRound'))||1));$('penaltyRound').value=String(penaltyRound);persist();updatePenaltyUI()});
function finishPenalty(scored){
 if(value('penaltyMode')!=='on'){alert('Включи режим серии пенальти.');return}
 const side=value('penaltyTurn')||'home',teamName=value(side==='home'?'homeName':'awayName');
 const penaltyBefore={home:penaltyHome,away:penaltyAway,round:penaltyRound,turn:side};
 if(scored)addPenalty(side,1);
 recordMatchEvent(scored?'ПЕНАЛЬТИ · ГОЛ':'ПЕНАЛЬТИ · ПРОМАХ',scored?getAccent():'#E5B85F',{side,penaltyBefore});
 $('penaltyTurn').value=side==='home'?'away':'home';
 if(side==='away')penaltyRound=Math.min(20,penaltyRound+1);
 $('penaltyRound').value=String(penaltyRound);updatePenaltyUI();persist();
 $('eventPlayer').value='';
 log('ПЕНАЛЬТИ · '+teamName+' · '+(scored?'ГОЛ':'ПРОМАХ'));
}
$('penaltyScored').onclick=()=>finishPenalty(true);
$('penaltyMissed').onclick=()=>finishPenalty(false);
$('penaltyReset').onclick=()=>{if(!confirm('Сбросить счёт серии пенальти?'))return;penaltyHome=0;penaltyAway=0;penaltyRound=1;$('penaltyRound').value='1';$('penaltyTurn').value='home';updatePenaltyUI();persist()};
$('customBannerBtn').onclick=()=>{const title=value('customBannerTitle'),sub=value('customBannerSub');if(title){setEvent(title,sub,getAccent());log('Эфирная плашка: '+title)}};
$('bugToggle').onchange=e=>{savedState.bugEnabled=e.target.checked;persist()};

const graphicSceneLabels={pregame:'ПРЕДМАТЧЕВАЯ ЗАСТАВКА',homeLineup:'СОСТАВ ХОЗЯЕВ',awayLineup:'СОСТАВ ГОСТЕЙ',halftime:'ПЕРЕРЫВ',fulltime:'ИТОГ МАТЧА',officials:'СУДЕЙСКАЯ БРИГАДА',playerProfile:'КАРТОЧКА ИГРОКА',seasonStats:'СТАТИСТИКА СЕЗОНА',stats:'СТАТИСТИКА МАТЧА',standings:'ТУРНИРНАЯ ТАБЛИЦА',goalGraphic:'ГОЛ',substitutionGraphic:'ЗАМЕНА',yellowCardGraphic:'ЖЁЛТАЯ КАРТОЧКА',redCardGraphic:'КРАСНАЯ КАРТОЧКА',shootoutGraphic:'СЕРИЯ ПЕНАЛЬТИ',ad:'РЕКЛАМНАЯ СЦЕНА',live:'КАМЕРА / ЖИВОЙ ЭФИР'};
function chooseGraphicPreset(next){
 graphicsPreviewScene=next;setPreview(next);
 const queue=savedState.sceneQueue||[];
 if(sceneQueueIndex<0||queue[sceneQueueIndex]!==next)sceneQueueIndex=queue.lastIndexOf(next);
 document.querySelectorAll('[data-graphic-scene]').forEach(button=>button.classList.toggle('active',button.dataset.graphicScene===next));
 const label=$('graphicsPreviewLabel');if(label)label.textContent=(graphicSceneLabels[next]||next||'ГРАФИКА').split(' · ')[0].toUpperCase();
 updateStudioMonitors();renderSceneQueue();
}
document.querySelectorAll('[data-graphic-scene]').forEach(button=>button.addEventListener('click',()=>chooseGraphicPreset(button.dataset.graphicScene)));

const SCENE_QUEUE_LIMIT=30;
let sceneQueueIndex=-1;
function sceneQueueLabel(id){return graphicSceneLabels[id]||String(id||'СЦЕНА').toUpperCase()}
function sceneQueueAllowedIds(){return new Set([...document.querySelectorAll('[data-graphic-scene]')].map(b=>b.dataset.graphicScene).filter(Boolean))}
function sceneQueueNormalize(){
 const allowed=sceneQueueAllowedIds();
 const raw=Array.isArray(savedState.sceneQueue)?savedState.sceneQueue:[];
 savedState.sceneQueue=raw.filter(id=>typeof id==='string'&&allowed.has(id)).slice(0,SCENE_QUEUE_LIMIT);
 const stored=Number(savedState.sceneQueueIndex);
 sceneQueueIndex=Number.isInteger(stored)&&stored>=0&&stored<savedState.sceneQueue.length?stored:-1;
}
function renderSceneQueue(){
 const list=$('sceneQueueList'),count=$('sceneQueueCount'),current=$('sceneQueueCurrent');
 if(!list)return;
 const items=Array.isArray(savedState.sceneQueue)?savedState.sceneQueue:[];
 if(count)count.textContent=items.length+' / '+SCENE_QUEUE_LIMIT+' СЦЕН';
 if(current)current.textContent='PREVIEW · '+sceneQueueLabel(previewScene);
 list.replaceChildren();
 if(!items.length){
  const empty=document.createElement('div');empty.className='scene-queue-empty';empty.textContent='Очередь пуста. Выбери сцену и добавь её в список.';list.append(empty);
  $('sceneQueuePrev').disabled=true;$('sceneQueueNext').disabled=true;$('sceneQueueClear').disabled=true;return;
 }
 items.forEach((id,index)=>{
  const row=document.createElement('div');row.className='scene-queue-item'+(index===sceneQueueIndex?' selected':'');
  const select=document.createElement('button');select.type='button';select.className='scene-queue-select';select.setAttribute('aria-label','Выбрать сцену '+sceneQueueLabel(id));
  const order=document.createElement('b');order.className='scene-queue-order';order.textContent=String(index+1).padStart(2,'0');
  const label=document.createElement('span');label.className='scene-queue-label';label.textContent=sceneQueueLabel(id);
  const state=document.createElement('small');state.className='scene-queue-state';state.textContent=index===sceneQueueIndex?'PREVIEW':'CUE';
  select.append(order,label,state);select.onclick=()=>selectSceneQueue(index);
  const tools=document.createElement('div');tools.className='scene-queue-tools';
  [['↑','Поднять сцену',-1],['↓','Опустить сцену',1],['×','Удалить сцену',0]].forEach(([glyph,title,delta])=>{
   const btn=document.createElement('button');btn.type='button';btn.className='scene-queue-tool';btn.textContent=glyph;btn.title=title;btn.setAttribute('aria-label',title);
   btn.disabled=(delta===-1&&index===0)||(delta===1&&index===items.length-1);
   btn.onclick=()=>delta===0?removeSceneQueueItem(index):moveSceneQueueItem(index,delta);
   tools.append(btn);
  });
  row.append(select,tools);list.append(row);
 });
 $('sceneQueuePrev').disabled=sceneQueueIndex<=0;
 $('sceneQueueNext').disabled=sceneQueueIndex<0||sceneQueueIndex>=items.length-1;
 $('sceneQueueClear').disabled=false;
}
function saveSceneQueue(){
 savedState.sceneQueueIndex=sceneQueueIndex;
 persist();renderSceneQueue();
}
function selectSceneQueue(index){
 const items=savedState.sceneQueue||[];
 if(!Number.isInteger(index)||index<0||index>=items.length)return;
 sceneQueueIndex=index;
 chooseGraphicPreset(items[index]);
 saveSceneQueue();
 log('CUE '+String(index+1).padStart(2,'0')+' · '+sceneQueueLabel(items[index]));
}
function addSceneQueueItem(){
 const id=graphicsPreviewScene||previewScene,allowed=sceneQueueAllowedIds();
 if(!allowed.has(id)){alert('Сначала выбери графическую сцену в разделе «Графика».');return}
 if((savedState.sceneQueue||[]).length>=SCENE_QUEUE_LIMIT){alert('Очередь ограничена '+SCENE_QUEUE_LIMIT+' сценами.');return}
 savedState.sceneQueue=[...(savedState.sceneQueue||[]),id];sceneQueueIndex=savedState.sceneQueue.length-1;
 saveSceneQueue();log('В очередь добавлена сцена: '+sceneQueueLabel(id));
}
function moveSceneQueueItem(index,delta){
 const items=[...(savedState.sceneQueue||[])],target=index+delta;
 if(target<0||target>=items.length)return;
 [items[index],items[target]]=[items[target],items[index]];
 if(sceneQueueIndex===index)sceneQueueIndex=target;
 else if(sceneQueueIndex===target)sceneQueueIndex=index;
 savedState.sceneQueue=items;saveSceneQueue();
}
function removeSceneQueueItem(index){
 const items=[...(savedState.sceneQueue||[])];if(index<0||index>=items.length)return;
 const removedSelected=index===sceneQueueIndex;
 items.splice(index,1);savedState.sceneQueue=items;
 if(!items.length)sceneQueueIndex=-1;
 else if(removedSelected)sceneQueueIndex=Math.min(index,items.length-1);
 else if(sceneQueueIndex>index)sceneQueueIndex--;
 if(removedSelected&&items.length)chooseGraphicPreset(items[sceneQueueIndex]);
 saveSceneQueue();
}
function stepSceneQueue(delta){
 const items=savedState.sceneQueue||[],next=sceneQueueIndex<0?(delta>0?0:items.length-1):sceneQueueIndex+delta;
 if(!items.length||next<0||next>=items.length)return;
 selectSceneQueue(next);
}
$('sceneQueueAdd').onclick=addSceneQueueItem;
$('sceneQueuePrev').onclick=()=>stepSceneQueue(-1);
$('sceneQueueNext').onclick=()=>stepSceneQueue(1);
$('sceneQueueClear').onclick=()=>{savedState.sceneQueue=[];sceneQueueIndex=-1;saveSceneQueue();log('Очередь сцен очищена')};

$('graphicsDirectorBtn').onclick=()=>{setPreview(graphicsPreviewScene);setTab('director')};
chooseGraphicPreset('pregame');
if($('exportInstagramPost'))$('exportInstagramPost').addEventListener('click',()=>exportSocialGraphic('16_instagram_matchday_4x5.svg'));
if($('exportInstagramStory'))$('exportInstagramStory').addEventListener('click',()=>exportSocialGraphic('17_instagram_story_9x16.svg'));
$('exportSeasonStats').onclick=exportSeasonStats;
$('seasonName').addEventListener('change',()=>{savedState.seasonName=value('seasonName');persist();updatePlayerStatsUI()});
$('playerPortraitFile').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{savedState.playerPortrait=await parseImageFile(file,900,1200);persist();updatePlayerPortraitPreview();log('Фото игрока обновлено')}catch(err){alert(err.message)}});
['playerName','playerNumber','playerPosition','playerTeam'].forEach(id=>$(id).addEventListener('change',()=>{savedState[id]=value(id);persist();updatePlayerPortraitPreview()}));

function setPreview(next){
 if(next==='ad'&&!getActiveAd()){alert('Сначала добавьте и выберите рекламный материал.');return}
 previewScene=next;updateStudioMonitors();log('PREVIEW: '+(graphicSceneLabels[next]||next));
}
$('takeProgram').onclick=()=>{
 const next=previewScene;
 if(next==='ad'&&!getActiveAd()){alert('Сначала выберите рекламный материал.');return}
 if(value('transitionStyle')==='cut'){scene=next;stinger=null;setStatus(stream?'КАМЕРА АКТИВНА':'СЦЕНА В ПРОГРАММЕ',!!stream);log('TAKE · '+next)}
 else transitionTo(next,'В ПРОГРАММЕ · '+next.toUpperCase());
 updateStudioMonitors();
};
$('clearProgramBtn').onclick=()=>{
 scene='live';stinger=null;eventBanner=null;replayPipActive=false;
 setStatus(stream?'КАМЕРА АКТИВНА':'СТУДИЯ ГОТОВА',!!stream);updateStudioMonitors();log('Графика снята с PROGRAM');
};
$('micVolume').oninput=applyMicGain;$('micMute').onclick=()=>{micMuted=!micMuted;applyMicGain();setControlLabel('micMute',micMuted?'МИКРОФОН ВЫКЛ.':'МИКРОФОН ВКЛ.');$('micMute').classList.toggle('danger-action',micMuted);log(micMuted?'Микрофон выключен':'Микрофон включён')};
async function restartSelectedSource(){if(!stream)return;if(recorder&&recorder.state==='recording'){alert('Останови запись перед сменой источника.');return}stream.getTracks().forEach(t=>t.stop());closeAudioPipeline();stream=null;cameraVideo.srcObject=null;try{await startCamera()}catch(e){alert('Не удалось переключить источник: '+e.message)}}
$('cameraDevice').onchange=restartSelectedSource;$('audioDevice').onchange=restartSelectedSource;
function syncAwayPossession(){const n=Math.max(0,Math.min(100,Number($('homePossession').value)||0));$('awayPossession').textContent=String(100-n)}
document.querySelectorAll('#tab-stats input[type=number]').forEach(input=>input.addEventListener('change',()=>{syncAwayPossession();savedState[input.id]=input.value;persist()}));
$('standingsData').addEventListener('change',()=>{savedState.standingsData=value('standingsData');persist()});
function currentSeasonName(){return value('seasonName')||value('leagueName')||'Текущий сезон'}
function currentSeasonStats(){
 if(!savedState.seasonStatsByName||typeof savedState.seasonStatsByName!=='object')savedState.seasonStatsByName={};
 const season=currentSeasonName();
 if(!savedState.seasonStatsByName[season])savedState.seasonStatsByName[season]={};
 return savedState.seasonStatsByName[season];
}
function seasonPlayerKey(side,name){return (side||'home')+'|'+String(name||'').trim().toLocaleLowerCase('ru-RU')}
function addSeasonPlayerStat(side,name,field,delta=1,seasonName=currentSeasonName()){
 const clean=String(name||'').trim();if(!clean)return;
 if(!savedState.seasonStatsByName||typeof savedState.seasonStatsByName!=='object')savedState.seasonStatsByName={};
 const season=String(seasonName||currentSeasonName());if(!savedState.seasonStatsByName[season])savedState.seasonStatsByName[season]={};
 const key=seasonPlayerKey(side,clean),stats=savedState.seasonStatsByName[season];
 if(!stats[key])stats[key]={name:clean,team:value(side==='away'?'awayName':'homeName')||(side==='away'?'Гости':'Хозяева'),goals:0,assists:0,yellow:0,red:0};
 stats[key][field]=Math.max(0,(Number(stats[key][field])||0)+delta);
 if(!stats[key].goals&&!stats[key].assists&&!stats[key].yellow&&!stats[key].red)delete stats[key];
}
function renderSeasonStats(){
 const stats=Object.values(currentSeasonStats());
 const goals=stats.slice().sort((a,b)=>(b.goals||0)-(a.goals||0)||(b.assists||0)-(a.assists||0)).filter(p=>(p.goals||0)>0).slice(0,8);
 const assists=stats.slice().sort((a,b)=>(b.assists||0)-(a.assists||0)||(b.goals||0)-(a.goals||0)).filter(p=>(p.assists||0)>0).slice(0,8);
 const draw=(id,rows,field)=>{const box=$(id);if(!box)return;box.replaceChildren();if(!rows.length){const empty=document.createElement('div');empty.className='empty-note';empty.textContent='Показатели появятся после регистрации событий.';box.append(empty);return}rows.forEach((p,i)=>{const row=document.createElement('div');row.className='season-stat-row';const rank=document.createElement('b');rank.textContent=String(i+1).padStart(2,'0');const name=document.createElement('span');name.textContent=p.name;const team=document.createElement('small');team.textContent=p.team;const value=document.createElement('strong');value.textContent=String(p[field]||0);row.append(rank,name,team,value);box.append(row)})};
 draw('seasonGoalsTable',goals,'goals');draw('seasonAssistsTable',assists,'assists');
 const count=$('seasonPlayerCount');if(count)count.textContent=String(stats.length)+' ИГРОКОВ';
}
function renderMatchPlayerStats(){
 const box=$('matchPlayerStats');if(!box)return;
 const players={};
 const add=(side,name,team)=>{const clean=String(name||'').trim();if(!clean)return;const key=seasonPlayerKey(side,clean);if(!players[key])players[key]={name:clean,team:team||value(side==='away'?'awayName':'homeName'),goals:0,assists:0,yellow:0,red:0,penalties:0};};
 parseSquad('homeSquad').concat(parseSquad('homeSubs')).forEach(p=>add('home',p.name,value('homeName')));
 parseSquad('awaySquad').concat(parseSquad('awaySubs')).forEach(p=>add('away',p.name,value('awayName')));
 matchEvents.forEach(e=>{
   const side=e.side|| (e.team===(value('awayName'))?'away':'home');
   if(e.player)add(side,e.player,e.team);
   if(e.assist)add(side,e.assist,e.team);
   const p=e.player?players[seasonPlayerKey(side,e.player)]:null;
   if(p&&e.type==='ГОЛ')p.goals++;
   if(p&&e.type==='ПЕНАЛЬТИ · ГОЛ')p.penalties=(p.penalties||0)+1;
   const a=e.assist?players[seasonPlayerKey(side,e.assist)]:null;
   if(a)a.assists++;
   if(p&&e.type==='ЖЁЛТАЯ КАРТОЧКА')p.yellow++;
   if(p&&e.type==='КРАСНАЯ КАРТОЧКА')p.red++;
 });
 const rows=Object.values(players).filter(p=>p.goals||p.assists||p.penalties||p.yellow||p.red);
 box.replaceChildren();
 const count=$('matchPlayerCount');if(count)count.textContent=String(rows.length)+' ИГРОКОВ';
 if(!rows.length){const empty=document.createElement('div');empty.className='empty-note';empty.textContent='Игроки и показатели появятся после регистрации событий.';box.append(empty);return}
 rows.sort((a,b)=>(b.goals+b.assists)-(a.goals+a.assists)||a.name.localeCompare(b.name,'ru'));
 rows.slice(0,18).forEach(p=>{const row=document.createElement('div');row.className='match-player-row';const name=document.createElement('span');name.textContent=p.name;const team=document.createElement('small');team.textContent=p.team||'';const nums=document.createElement('b');nums.textContent='Г '+p.goals+' · А '+p.assists+' · ПЕН '+(p.penalties||0)+' · Ж '+p.yellow+' · К '+p.red;row.append(name,team,nums);box.append(row)});
}
function updatePlayerStatsUI(){renderSeasonStats();renderMatchPlayerStats()}
function exportSeasonStats(){
 const rows=Object.values(currentSeasonStats()).sort((a,b)=>(b.goals||0)-(a.goals||0));
 const quote=s=>'"'+String(s??'').replace(/"/g,'""')+'"';
 const csv=['Команда,Игрок,Голы,Голевые передачи,Жёлтые,Красные',...rows.map(p=>[p.team,p.name,p.goals,p.assists,p.yellow,p.red].map(quote).join(','))].join('\r\n');
 const blob=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='skorestream-season-stats.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);
}
function drawSeasonStats(now){
 const s=W/1280;drawBackdrop(now);drawHeader('СТАТИСТИКА СЕЗОНА',currentSeasonName().toUpperCase(),now);
 const all=Object.values(currentSeasonStats()),goals=all.slice().sort((a,b)=>(b.goals||0)-(a.goals||0)).slice(0,8),assists=all.slice().sort((a,b)=>(b.assists||0)-(a.assists||0)).slice(0,8);
 const x1=W*.08,x2=W*.53,y=H*.25,cw=W*.39,rh=43*s;
 [[goals,x1,'БОМБАРДИРЫ','Г'],[assists,x2,'ГОЛЕВЫЕ ПЕРЕДАЧИ','П']].forEach(([rows,x,title,mark])=>{
   rounded(x,y,cw,H*.61,10*s,'rgba(4,22,14,.86)');
   ctx.strokeStyle='rgba(232,246,236,.17)';ctx.lineWidth=1*s;ctx.beginPath();ctx.roundRect(x,y,cw,H*.61,10*s);ctx.stroke();
   ctx.fillStyle=getAccent();ctx.fillRect(x+1*s,y+1*s,cw-2*s,3*s);
   drawText(title,x+18*s,y+27*s,12*s,'#FFFFFF',950);
   drawText('ИГРОК',x+18*s,y+55*s,7.5*s,'#aba8c7',900);
   drawText(mark,x+cw-20*s,y+55*s,8*s,'#aba8c7',900,'right');
   rows.forEach((p,i)=>{const yy=y+(82+i*rh)*s;if(i%2===0)rounded(x+12*s,yy-14*s,cw-24*s,29*s,4*s,'rgba(255,255,255,.04)');drawText(String(i+1).padStart(2,'0'),x+23*s,yy,8*s,'#7c72d6',950);drawTextFit(p.name,x+54*s,yy,cw-130*s,10*s,'#F1F7F3',850);drawTextFit(p.team||'',x+55*s,yy+11*s,cw-132*s,6.5*s,'#9EB4A6',750);drawText(String(p[mark==='Г'?'goals':'assists']||0),x+cw-22*s,yy,16*s,'#FFFFFF',950,'right')});
   if(!rows.length)drawText('ПОКАЗАТЕЛИ ПОКА НЕ ЗАПИСАНЫ',x+cw/2,y+H*.3,9*s,'#9DB1A4',800,'center');
 });
 drawText('ГОЛЫ · ПЕРЕДАЧИ · ДИСЦИПЛИНА',W/2,H*.92,9*s,'#b9b6d1',850,'center');
}

function isUndoableMatchEvent(event){
 return ['ГОЛ','ЖЁЛТАЯ КАРТОЧКА','КРАСНАЯ КАРТОЧКА','ЗАМЕНА','ПЕНАЛЬТИ · ГОЛ','ПЕНАЛЬТИ · ПРОМАХ'].includes(event?.type);
}
function updateUndoButton(){
 const button=$('undoMatchEvent'),last=matchEvents[matchEvents.length-1];
 if(!button)return;
 button.disabled=!isUndoableMatchEvent(last);
 button.title=button.disabled?'Нет события для отмены':'Отменить последнее событие: '+(last?.type||'');
}
function undoLastMatchEvent(){
 const event=matchEvents[matchEvents.length-1];
 if(!isUndoableMatchEvent(event))return;
 matchEvents.pop();
 const side=event.side||'home';
 if(event.type==='ГОЛ'){
  adjustScore(side,-1,{log:false,recordMoment:false});
  addSeasonPlayerStat(side,event.player,'goals',-1,event.seasonName);
  if(event.assist)addSeasonPlayerStat(side,event.assist,'assists',-1,event.seasonName);
 }else if(event.type==='ЖЁЛТАЯ КАРТОЧКА'||event.type==='КРАСНАЯ КАРТОЧКА'){
  const stat=event.type==='ЖЁЛТАЯ КАРТОЧКА'?'yellow':'red';
  const cardId=stat==='yellow'?(side==='home'?'homeYellow':'awayYellow'):(side==='home'?'homeRed':'awayRed');
  const next=Math.max(0,(Number(value(cardId))||0)-1);
  $(cardId).value=String(next);savedState[cardId]=String(next);
  addSeasonPlayerStat(side,event.player,stat,-1,event.seasonName);
 }else if(event.type==='ПЕНАЛЬТИ · ГОЛ'||event.type==='ПЕНАЛЬТИ · ПРОМАХ'){
  const before=event.penaltyBefore;
  if(before){
   penaltyHome=Number(before.home)||0;penaltyAway=Number(before.away)||0;penaltyRound=Math.max(1,Number(before.round)||1);
   $('penaltyTurn').value=before.turn==='away'?'away':'home';$('penaltyRound').value=String(penaltyRound);
   updatePenaltyUI();
  }
 }
 if(event.momentId)moments=moments.filter(moment=>moment.id!==event.momentId);
 eventBanner=null;savedState.matchEvents=matchEvents;persist();
 renderMatchEvents();updatePlayerStatsUI();updateMomentList();updateStudioMonitors();
 log('ОТМЕНЕНО: '+event.type+' · '+(event.team||'МАТЧ'));
}
$('undoMatchEvent').onclick=undoLastMatchEvent;

function renderMatchEvents(){const list=$('matchEventList');if(!list)return;list.replaceChildren();$('eventCount').textContent=String(matchEvents.length);updateUndoButton();if(!matchEvents.length){const empty=document.createElement('div');empty.className='empty-note';empty.textContent='События матча появятся после фиксации.';list.append(empty);return}matchEvents.slice().reverse().forEach(e=>{const row=document.createElement('div');row.className='log-row';const time=document.createElement('span');time.textContent=(e.minute||e.clock)+' · '+(e.period==='ET'?'ДВ':e.period+'Т');const p=document.createElement('p');p.textContent=e.type+' · '+e.team+(e.player?' · '+e.player:'')+(e.assist?' · пас: '+e.assist:'')+(e.out?' ← '+e.out:'');row.append(time,p);list.append(row)})}
function exportMatchReport(){const report={createdAt:new Date().toISOString(),competition:value('leagueName'),home:{name:value('homeName'),score:scoreHome,starters:value('homeSquad'),substitutes:value('homeSubs'),coach:value('homeCoach')},away:{name:value('awayName'),score:scoreAway,starters:value('awaySquad'),substitutes:value('awaySubs'),coach:value('awayCoach')},clock:clockText(),period:activePeriod,statistics:Object.fromEntries([...document.querySelectorAll('#tab-stats input[type=number]')].map(e=>[e.id,Number(e.value)||0])),officials:{main:value('refMain'),assistant1:value('refAssistant1'),assistant2:value('refAssistant2'),fourth:value('refFourth'),inspector:value('refInspector')},events:matchEvents};const blob=new Blob([JSON.stringify(report,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='skorestream-match-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),4000)}
$('exportMatchReport').onclick=exportMatchReport;$('clearMatchEvents').onclick=()=>{if(confirm('Очистить протокол событий матча?')){matchEvents=[];savedState.matchEvents=[];persist();renderMatchEvents();updatePlayerStatsUI()}};
$('addAd').onclick=()=>{const name=value('adName');if(!name){alert('Укажи название партнёра.');return}const ad={id:String(Date.now()),name,headline:value('adHeadline'),copy:value('adCopy'),image:adImageTemp||'',format:'full'};savedState.ads.push(ad);activeAdId=ad.id;adImageTemp=null;$('adPreview').textContent='AD';$('adFile').value='';$('adName').value='';$('adHeadline').value='';$('adCopy').value='';persist();renderAdList();log('Добавлен партнёр: '+name)};
$('playAd').onclick=playAd;$('stopAd').onclick=()=>stopAd(true);
function saveMoment(label){
 if(!recorder||recorder.state!=='recording'){log('Для сохранения повтора сначала начни запись');return null}
 const moment={id:String(Date.now()+Math.random()),label:label||'ВАЖНЫЙ МОМЕНТ',seconds:(performance.now()-recordStartedAt)/1000,clock:matchMinuteLabel(),period:activePeriod};
 moments.push(moment);updateMomentList();log('Эпизод отмечен: '+(label||'ВАЖНЫЙ МОМЕНТ'));return moment.id;
}
function updateReplayActionButtons(){
 const hasVideo=!!replayVideo.src&&replayVideo.readyState>=1;
 $('freezeReplayBtn').disabled=!hasVideo;
 $('freezeReplayBtn').textContent=replayFrozen?'▶ ПРОДОЛЖИТЬ':'Ⅱ СТОП-КАДР';
 $('closeReplayPipBtn').disabled=!replayPipActive;
 $('playLastReplayPip').disabled=!moments.length;
}
function updateMomentList(){
 const list=$('replayList');if(!list)return;
 list.replaceChildren();$('replayCount').textContent=moments.length+' ЭПИЗОДОВ';
 $('saveMomentBtn').disabled=!(recorder&&recorder.state==='recording');
 $('replayBtn').disabled=!moments.length;$('replayBtnAlt').disabled=!moments.length;$('playQueueBtn').disabled=!moments.length;
 $('playLastReplayPip').disabled=!moments.length;
 if(!moments.length){const el=document.createElement('div');el.className='empty-note';el.textContent='Отмечай голы, карточки и важные моменты во время записи.';list.append(el);return}
 moments.slice().reverse().forEach(m=>{
   const row=document.createElement('div');row.className='moment-row';
   const play=document.createElement('button');play.className='moment-play';play.textContent='▶';play.title='Полный повтор';play.onclick=()=>playMoment(m,false,'full');
   const pip=document.createElement('button');pip.className='moment-pip';pip.textContent='▣';pip.title='Показать поверх LIVE';pip.onclick=()=>playMoment(m,false,'pip');
   const label=document.createElement('span');label.textContent=m.label;
   const time=document.createElement('small');time.textContent=(m.clock||'')+' · '+(m.period==='ET'?'ДВ':(m.period||'1')+'Т');
   row.append(play,pip,label,time);list.append(row);
 });
}
function recorderMime(){return ['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||''}
function getRecordingBlob(){return lastRecording||new Blob(recordChunks,{type:recorder?.mimeType||'video/webm'})}
async function flushCurrentRecording(){
 if(recorder&&recorder.state==='recording'){
   try{recorder.requestData()}catch(e){}
   await new Promise(resolve=>setTimeout(resolve,280));
 }
}
$('recordBtn').onclick=()=>{
 if(!stream)return;
 if(recorder&&recorder.state==='recording'){recorder.stop();$('recordBtn').classList.remove('recording');setControlLabel('recordBtn','ЗАПИСЬ');return}
 if(!window.MediaRecorder||!canvas.captureStream){alert('Запись видео не поддерживается этим браузером.');return}
 recordChunks=[];moments=[];lastRecording=null;clockTimeline=[];recordStartedAt=performance.now();lastTimelineWrite=recordStartedAt;
 clockTimeline.push({period:activePeriod,clockSeconds,recordSeconds:0});
 updateMomentList();
 const out=canvas.captureStream(Number(value('fps'))||30);
 const audioTracks=audioDestination?.stream.getAudioTracks()?.length?audioDestination.stream.getAudioTracks():stream.getAudioTracks();
 audioTracks.forEach(t=>out.addTrack(t.clone()));
 const mime=recorderMime(),bitrate=Number(value('recordQualitySettings'))||6500000;
 try{recorder=new MediaRecorder(out,mime?{mimeType:mime,videoBitsPerSecond:bitrate}:{videoBitsPerSecond:bitrate})}
 catch(e){alert('Запись не поддерживается: '+e.message);return}
 recorder.ondataavailable=e=>{
   if(e.data&&e.data.size){
     recordChunks.push(e.data);$('downloadBtn').disabled=false;
     $('recordInfo').textContent='ЗАПИСЬ · '+Math.floor((performance.now()-recordStartedAt)/1000)+' СЕК.';$('sysRecord').textContent='ЗАПИСЬ';
   }
 };
 recorder.onstop=()=>{
   lastRecording=new Blob(recordChunks,{type:recorder.mimeType||'video/webm'});
   $('recordInfo').textContent='Файл готов · '+(lastRecording.size/1048576).toFixed(1)+' МБ';
   $('downloadBtn').disabled=false;$('saveMomentBtn').disabled=!stream;
   out.getTracks().forEach(t=>t.stop());$('sysRecord').textContent='ГОТОВО';log('Запись программы завершена');updateMomentList();
 };
 recorder.start(1000);$('recordBtn').classList.add('recording');setControlLabel('recordBtn','ОСТАНОВИТЬ');$('recordInfo').textContent='ЗАПИСЬ · 00 СЕК.';log('Запись программы начата');
};
$('saveMomentBtn').onclick=()=>saveMoment('ВАЖНЫЙ МОМЕНТ');
function drawReplayPip(now){
 if(!replayPipActive||replayVideo.readyState<2)return;
 const s=W/1280,w=320*s,h=180*s,x=W-w-30*s,y=H-h-28*s;
 ctx.save();
 ctx.shadowColor='rgba(0,0,0,.55)';ctx.shadowBlur=22*s;rounded(x-3*s,y-3*s,w+6*s,h+29*s,10*s,'#FFFFFF');
 ctx.shadowBlur=0;ctx.save();ctx.beginPath();ctx.roundRect(x,y,w,h,7*s);ctx.clip();ctx.fillStyle='#111827';ctx.fillRect(x,y,w,h);
 const sw=replayVideo.videoWidth||16,sh=replayVideo.videoHeight||9,scale=Math.max(w/sw,h/sh),dw=sw*scale,dh=sh*scale;
 ctx.drawImage(replayVideo,x+(w-dw)/2,y+(h-dh)/2,dw,dh);ctx.restore();
 ctx.fillStyle='#202B40';ctx.fillRect(x,y+h,w,26*s);
 drawText('ПОВТОР',x+11*s,y+h+13*s,8*s,'#8379dd',950);
 drawText((Number(value('replaySpeed'))||1)+'×',x+w-11*s,y+h+13*s,8*s,'#FFFFFF',900,'right');
 ctx.fillStyle='rgba(20,54,34,.55)';ctx.fillRect(x,y+h+24*s,w,3*s);
 const span=Math.max(.1,replayStopAt-(replayVideo.currentTime||0));
 const progress=Math.max(0,Math.min(1,1-span/Math.max(1,Number(value('replayBefore'))+Number(value('replayAfter')))));
 ctx.fillStyle='#7B61D1';ctx.fillRect(x,y+h+24*s,w*progress,3*s);
 ctx.strokeStyle='#FFFFFF';ctx.lineWidth=1.6*s;ctx.beginPath();ctx.roundRect(x-1*s,y-1*s,w+2*s,h+28*s,9*s);ctx.stroke();
 ctx.restore();
}
function closeReplayPicture(){
 replayPipActive=false;replayFrozen=false;replayStopAt=0;replayVideo.pause();
 if(scene==='replay'||scene==='stinger'){scene='live';stinger=null;setStatus(stream?'КАМЕРА АКТИВНА':'СТУДИЯ ГОТОВА',!!stream)}
 updateReplayActionButtons();
}
async function playMoment(moment,fromQueue=false,presentation='full'){
 if(!moment)return;
 await flushCurrentRecording();
 const blob=getRecordingBlob();
 if(!blob||blob.size<12000){alert('Недостаточно данных записи для повтора.');return}
 if(replayObjectUrl)URL.revokeObjectURL(replayObjectUrl);
 replayObjectUrl=URL.createObjectURL(blob);replayVideo.src=replayObjectUrl;replayVideo.load();
 if(!fromQueue)queuePlaying=false;
 replayVideo.onloadedmetadata=async()=>{
   const before=Number(value('replayBefore'))||12,after=Number(value('replayAfter'))||8;
   const start=Math.max(0,moment.startSeconds!==undefined?moment.startSeconds:moment.seconds-before);
   const maxKnown=(recorder&&recorder.state==='recording')?(performance.now()-recordStartedAt)/1000:replayVideo.duration;
   const requestedEnd=moment.endSeconds!==undefined?moment.endSeconds:moment.seconds+after;
   const available=Number.isFinite(replayVideo.duration)?replayVideo.duration:maxKnown;
   const end=Math.min(available,requestedEnd);
   if(!Number.isFinite(end)||end-start<1){alert('Для этого эпизода ещё нет достаточного фрагмента записи.');return}
   replayStopAt=end;replayPipActive=presentation==='pip';replayFrozen=false;
   try{
     replayVideo.currentTime=start;replayVideo.playbackRate=Number(value('replaySpeed'))||1;
     await replayVideo.play();
     if(replayPipActive){scene='live';stinger=null;setStatus('ЭФИР · ПОВТОР В ОКНЕ',true);log('Повтор показан в окне поверх эфира')}
     else{transitionTo('replay','ПОВТОР ЭПИЗОДА');setTimeout(()=>{if(scene==='stinger'&&stinger?.next==='replay')scene='replay'},1300);log('Полный повтор: '+moment.label)}
     updateReplayActionButtons();
   }catch(e){replayPipActive=false;alert('Не удалось воспроизвести повтор: '+e.message)}
 };
 replayVideo.ontimeupdate=()=>{
   if(replayStopAt&&replayVideo.currentTime>=replayStopAt){
     const wasPip=replayPipActive;replayVideo.pause();replayPipActive=false;replayFrozen=false;replayStopAt=0;
     if(scene==='replay'||scene==='stinger'){scene='live';stinger=null;setStatus(stream?'КАМЕРА АКТИВНА':'СТУДИЯ ГОТОВА',!!stream)}
     updateReplayActionButtons();
     if(queuePlaying)setTimeout(playNextMoment,wasPip?500:1200);
   }
 };
}
$('replayBtn').onclick=$('replayBtnAlt').onclick=()=>{if(!moments.length)return;playMoment(moments[moments.length-1],false,'full')};
function playNextMoment(){if(queueIndex>=moments.length){queuePlaying=false;return}const m=moments[queueIndex++];playMoment(m,true,'full')}
$('playQueueBtn').onclick=()=>{if(!moments.length)return;queueIndex=0;queuePlaying=true;playNextMoment();log('Начата подборка: '+moments.length+' моментов')};
$('playLastReplayPip').onclick=()=>{if(moments.length)playMoment(moments[moments.length-1],false,'pip')};
$('closeReplayPipBtn').onclick=closeReplayPicture;
$('freezeReplayBtn').onclick=()=>{
 if(!replayVideo.src||replayVideo.readyState<1)return;
 if(replayVideo.paused){replayFrozen=false;replayVideo.play().catch(e=>alert('Не удалось продолжить повтор: '+e.message))}
 else{replayVideo.pause();replayFrozen=true}
 updateReplayActionButtons();
};
$('playReplayFromMinute').onclick=()=>{
 const period=value('replayPeriod'),minute=Math.max(0,Math.min(150,Number(value('replayMinute'))||0)),second=Math.max(0,Math.min(59,Number(value('replaySecond'))||0)),base=period==='2'?45:period==='ET'?90:0,target=Math.max(0,minute-base)*60+second;
 const candidates=clockTimeline.filter(p=>p.period===period);
 if(!candidates.length){alert('Для этого тайма нет временной шкалы записи. Запусти запись и игровой таймер перед эпизодом.');return}
 const found=candidates.reduce((best,p)=>Math.abs(p.clockSeconds-target)<Math.abs(best.clockSeconds-target)?p:best,candidates[0]);
 if(Math.abs(found.clockSeconds-target)>75){alert('Эта минута не попала в запись. Отметь эпизод кнопкой «Отметить эпизод» во время матча.');return}
 const before=Number(value('replayBefore'))||12;
 const moment={seconds:found.recordSeconds,label:matchMinuteLabelFrom(period,minute),clock:String(minute).padStart(2,'0')+':'+String(second).padStart(2,'0'),period,startSeconds:Math.max(0,found.recordSeconds-before)};
 playMoment(moment,false,'full');
};
function matchMinuteLabelFrom(period,minute){return String(minute)+'’'}
function downloadRecording(){const blob=getRecordingBlob();if(!blob||!blob.size){alert('Сначала начни запись.');return}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='skorestream-match.webm';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)}
$('downloadBtn').onclick=downloadRecording;
async function handleImageUpload(inputId,key,previewId,statusId){$(inputId).addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{const data=await parsePngLogo(file,900,900);savedState[key]=data;imageCache[key]=null;persist();refreshBrandPreviews();log('PNG-эмблема обновлена: '+key)}catch(err){alert(err.message)}finally{e.target.value=''}})}
handleImageUpload('homeLogoFile','homeLogo','homeLogoPreview','homeLogoStatus');handleImageUpload('awayLogoFile','awayLogo','awayLogoPreview','awayLogoStatus');
$('adFile').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{adImageTemp=await parseImageFile(file,1400,900);$('adPreview').replaceChildren();const img=document.createElement('img');img.src=adImageTemp;$('adPreview').append(img)}catch(err){alert(err.message)}});
const persistedFields=['leagueName','homeName','awayName','homeCode','awayCode','homeSquad','awaySquad','homeSubs','awaySubs','homeCoach','awayCoach','homeFormation','awayFormation','playerName','playerNumber','playerPosition','playerTeam','standingsData','seasonName','addedMinutes','penaltyMode','penaltyRound','homePossession','homeShots','awayShots','homeShotsTarget','awayShotsTarget','homeCorners','awayCorners','homeFouls','awayFouls','homeYellow','awayYellow','homeRed','awayRed','refMain','refAssistant1','refAssistant2','refFourth','refInspector'];
function restoreFields(){persistedFields.forEach(id=>{const key=id;if($(id)&&savedState[key]!==undefined&&savedState[key]!=='')$(id).value=savedState[key]});const meta=getPreparationMeta();['matchDate','matchTime','matchVenue'].forEach(id=>{if($(id))$(id).value=meta[id]||''});penaltyHome=Number(savedState.penaltyHome)||0;penaltyAway=Number(savedState.penaltyAway)||0;penaltyRound=Number(savedState.penaltyRound)||1;if($('homeCode')&&!value('homeCode'))$('homeCode').placeholder=getTeamCode('home');if($('awayCode')&&!value('awayCode'))$('awayCode').placeholder=getTeamCode('away');$('bugToggle').checked=savedState.bugEnabled!==false;renderFormationEditor();refreshBrandPreviews();updatePlayerPortraitPreview();renderAdList();updatePlayerStatsUI()}
persistedFields.forEach(id=>$(id)?.addEventListener('change',()=>{savedState[id]=value(id);persist();refreshBrandPreviews();updatePlayerStatsUI()}));
['homeName','awayName','homeCode','awayCode'].forEach(id=>$(id)?.addEventListener('input',()=>{const side=id.startsWith('home')?'home':'away',code=$(side+'Code');if(code&&!value(side+'Code'))code.placeholder=getTeamCode(side);updateScore()}));
['matchDate','matchTime','matchVenue'].forEach(id=>$(id)?.addEventListener('change',savePreparationMeta));
['homeFormation','awayFormation'].forEach(id=>$(id)?.addEventListener('change',()=>{const side=id.startsWith('home')?'home':'away';resetFormation(side)}));
['homeSquad','awaySquad'].forEach(id=>$(id)?.addEventListener('input',()=>renderFormationMini(id.startsWith('home')?'home':'away')));

document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>setTab(b.dataset.tab)));
document.querySelectorAll('[data-open-tab]').forEach(b=>b.addEventListener('click',()=>setTab(b.dataset.openTab)));
async function enterStudio(){ $('introScreen').classList.add('dismissed');try{if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()}catch(e){log('Полноэкранный режим недоступен')}}
function syncLiveModeButtons(){
 const label=broadcastMode?'ВЕРНУТЬСЯ К МАТЧУ':'ЭФИРНЫЙ РЕЖИМ';
 setControlLabel('liveModeBtn',label);
 setControlIcon('liveModeHeaderBtn',broadcastMode?'close':'broadcast');
 $('liveModeHeaderBtn').title=broadcastMode?'Вернуться к подготовке':'Открыть горизонтальную эфирную студию';
 $('liveModeHeaderBtn').classList.toggle('active',broadcastMode);
}
async function enterBroadcastMode(){
 if(broadcastMode){await exitBroadcastMode();return}
 broadcastMode=true;document.body.classList.add('broadcast-live');syncLiveModeButtons();
 try{
   if(!document.fullscreenElement&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
   if(screen.orientation&&typeof screen.orientation.lock==='function')await screen.orientation.lock('landscape');
 }catch(e){log('Автоповорот недоступен. Пульт остаётся активным — поверните телефон вручную.')}
 updateBroadcastOrientation();
 scene='live';stinger=null;setTab('director');
 if(!stream){try{await startCamera()}catch(e){log('Камера не запустилась: '+e.message)}}
 setStatus('РЕЖИМ ПРОИЗВОДСТВА · ЛОКАЛЬНЫЙ PROGRAM',!!stream);
 updateStudioMonitors();log('Открыт режим производства');
}
async function exitBroadcastMode(){
 broadcastMode=false;document.body.classList.remove('broadcast-live','portrait-live-fallback');
 try{if(screen.orientation&&screen.orientation.unlock)screen.orientation.unlock()}catch(e){}
 try{if(document.fullscreenElement)await document.exitFullscreen()}catch(e){}
 syncLiveModeButtons();updateBroadcastOrientation();
 setTab('match');scene='live';stinger=null;setStatus(stream?'КАМЕРА АКТИВНА':'СТУДИЯ ГОТОВА',!!stream);
 updateStudioMonitors();log('Возврат к подготовке матча');
}
$('liveModeBtn').onclick=enterBroadcastMode;$('liveModeHeaderBtn').onclick=enterBroadcastMode;
document.addEventListener('fullscreenchange',()=>{if(broadcastMode&&!document.fullscreenElement){broadcastMode=false;document.body.classList.remove('broadcast-live');try{if(screen.orientation&&screen.orientation.unlock)screen.orientation.unlock()}catch(e){}syncLiveModeButtons();setTab('match')}});
$('enterStudio').onclick=enterStudio;$('fullscreenBtn').onclick=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch(e){log('Полноэкранный режим недоступен')}};
$('introAgain').onclick=()=>$('introScreen').classList.remove('dismissed');$('showIntroBtn').onclick=()=>transitionTo('pregame','ДЕНЬ МАТЧА · '+value('leagueName'));
$('clearLog').onclick=()=>$('eventLog').replaceChildren();
$('resetSession').onclick=()=>{if(!confirm('Сбросить счёт, таймер, серию пенальти и события этого матча? Сезонная статистика останется.'))return;scoreHome=0;scoreAway=0;clockSeconds=0;clockFrame=0;clockRunning=false;penaltyHome=0;penaltyAway=0;penaltyRound=1;moments=[];matchEvents=[];savedState.matchEvents=[];clockTimeline=[];closeReplayPicture();updateScore();updateClock();updateMomentList();renderMatchEvents();updatePlayerStatsUI();setControlLabel('clockStart','СТАРТ');$('penaltyRound').value='1';$('penaltyTurn').value='home';persist();log('Матчевая сессия сброшена · сезонные показатели сохранены')};
$('resolution').addEventListener('change',async()=>{if(recorder&&recorder.state==='recording'){alert('Останови запись перед сменой разрешения.');return}const was=!!stream;if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;cameraVideo.srcObject=null}setCanvasProfile();if(was)try{await startCamera()}catch(e){alert(e.message)}});
$('fps').addEventListener('change',()=>{$('fpsMetric').textContent=value('fps')});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('installBtn').hidden=false});
$('installBtn').onclick=async()=>{if(installPrompt){installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$('installBtn').hidden=true}else alert('Открой меню Chrome и выбери «Добавить на главный экран».')};
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js?v=0.18.0').catch(()=>{}));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&recorder&&recorder.state==='recording')log('Внимание: Android может приостановить запись в фоне')});
function setPanelExpanded(card,expanded){
 if(!card)return;
 card.classList.toggle('is-collapsed',!expanded);
 const button=card.querySelector(':scope > .card-heading .card-collapse-toggle');
 if(button){
   button.setAttribute('aria-expanded',String(expanded));
   button.querySelector('.collapse-label').textContent=expanded?'СВЕРНУТЬ':'РАЗВЕРНУТЬ';
   button.querySelector('.collapse-chevron').innerHTML='<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';button.querySelector('.collapse-chevron').style.transform=expanded?'rotate(180deg)':'rotate(0deg)';
 }
}
function setupCollapsiblePanels(){
 const defaults={
  'tab-director':[0],
  'tab-match':[1,2,3],
  'tab-teams':[0],
  'tab-graphics':[0],
  'tab-stats':[0],
  'tab-replay':[0],
  'tab-settings':[0]
 };
 document.querySelectorAll('.tab-panel').forEach(panel=>{
  Array.from(panel.children).filter(node=>node.classList?.contains('panel-card')).forEach((card,index)=>{
   if(card.dataset.collapsibleReady==='true')return;
   const heading=card.querySelector(':scope > .card-heading');
   if(!heading)return;
   const body=document.createElement('div');
   body.className='panel-card-body';
   body.id='panel-body-'+panel.id+'-'+index;
   Array.from(card.children).filter(node=>node!==heading).forEach(node=>body.append(node));
   card.append(body);
   const button=document.createElement('button');
   button.type='button';
   button.className='card-collapse-toggle';
   button.setAttribute('aria-controls',body.id);
   button.innerHTML='<span class="collapse-label"></span><span class="collapse-chevron" aria-hidden="true"></span>';
   button.addEventListener('click',()=>setPanelExpanded(card,card.classList.contains('is-collapsed')));
   heading.append(button);
   card.dataset.collapsibleReady='true';
   setPanelExpanded(card,(defaults[panel.id]||[]).includes(index));
  });
 });
}

/* Integrated SKORESTREAM graphics kit 0.12 */
let graphicsKitReady=false;
function drawTemplateScene(file,replacements){return !!(window.SKORE_GFX&&window.SKORE_GFX.draw(ctx,file,replacements||{},0,0,W,H))}
function drawTemplateCrest(key,x,y,w,h){const image=getImage(key);if(image)fitImage(image,x,y,w,h,true)}
function templateDate(){const m=getPreparationMeta();if(!m.matchDate)return '';const d=new Date(m.matchDate+'T12:00:00');return Number.isNaN(d.getTime())?'':d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}).toUpperCase()}
function latestMatchEvent(type){for(let i=matchEvents.length-1;i>=0;i--)if(matchEvents[i].type===type)return matchEvents[i];return null}
function eventMinute(e){return String(e?.minute||matchMinuteLabel()).replace(/'/g,'′')}
function squadNumber(side,name){const n=String(name||'').trim().toLocaleLowerCase('ru-RU');const all=[...parseSquad(side+'Squad'),...parseSquad(side+'Subs')];return all.find(p=>String(p.name||'').trim().toLocaleLowerCase('ru-RU')===n)?.number||''}
function graphicsGoal(){const e=latestMatchEvent('ГОЛ');return drawTemplateScene('05_goal_event.svg',{0:'СОБЫТИЕ МАТЧА · ГРАФИКА ЭФИРА',1:'ГОЛ',2:'ГОЛ!',3:e?.player||'—',4:e?.assist?'ПЕРЕДАЧА · '+e.assist:'ПЕРЕДАЧА · —',5:'МИНУТА · '+eventMinute(e),6:'SKORESTREAM • LIVE'})}
function graphicsSub(){const e=latestMatchEvent('ЗАМЕНА'),side=e?.side||value('eventTeam')||'home',out=e?.out||'—',inside=e?.player||'—';return drawTemplateScene('06_substitution.svg',{0:'СОБЫТИЕ МАТЧА · ЗАМЕНА ИГРОКА',1:'ЗАМЕНА',2:'УХОДИТ',3:(squadNumber(side,out)?'#'+squadNumber(side,out)+'  ':'')+out,4:'ВЫХОДИТ',5:(squadNumber(side,inside)?'#'+squadNumber(side,inside)+'  ':'')+inside,6:'МИН. '+eventMinute(e)})}
function graphicsCard(type){const e=latestMatchEvent(type),side=e?.side||value('eventTeam')||'home',yellow=type==='ЖЁЛТАЯ КАРТОЧКА',label=yellow?'ЖЁЛТАЯ КАРТОЧКА':'КРАСНАЯ КАРТОЧКА',file=yellow?'07_yellow_card.svg':'08_red_card.svg',num=squadNumber(side,e?.player);return drawTemplateScene(file,{0:'СОБЫТИЕ МАТЧА · НАРУШЕНИЕ',1:label,2:e?.player||'—',3:getTeamCode(side)+(num?' • #'+num:''),4:'МИНУТА · '+eventMinute(e)})}
function graphicsShootout(){return drawTemplateScene('12_penalty_shootout.svg',{0:'РЕШАЮЩИЙ МОМЕНТ · СЕРИЯ ПЕНАЛЬТИ',1:'СЕРИЯ ПЕНАЛЬТИ',2:getTeamCode('home'),3:getTeamCode('away'),4:penaltyHome+'  :  '+penaltyAway,5:'ТУР '+penaltyRound})}
function graphicsPlayer(){const name=value('playerName')||'ИМЯ ИГРОКА',side=value('playerTeam')==='away'?'away':'home',events=matchEvents.filter(e=>String(e.player||'').trim().toLocaleLowerCase('ru-RU')===name.trim().toLocaleLowerCase('ru-RU')),goals=events.filter(e=>e.type==='ГОЛ').length,assists=matchEvents.filter(e=>String(e.assist||'').trim().toLocaleLowerCase('ru-RU')===name.trim().toLocaleLowerCase('ru-RU')).length,num=value('playerNumber')||squadNumber(side,name);return drawTemplateScene('09_player_of_match.svg',{0:'ЛУЧШИЙ ИГРОК МАТЧА',1:'ИГРОК МАТЧА',2:name,3:getTeamCode(side)+(num?' • #'+num:''),4:goals,5:'ГОЛЫ',6:assists,7:'ПЕРЕДАЧИ',8:'—',9:'ОЦЕНКА'})}
function drawGraphicsEvent(kind,now){let ok=false;if(kind==='goalGraphic')ok=graphicsGoal();else if(kind==='substitutionGraphic')ok=graphicsSub();else if(kind==='yellowCardGraphic')ok=graphicsCard('ЖЁЛТАЯ КАРТОЧКА');else if(kind==='redCardGraphic')ok=graphicsCard('КРАСНАЯ КАРТОЧКА');if(!ok){drawBackdrop(now);drawHeader('СОБЫТИЕ МАТЧА','СОБЫТИЙ ПОКА НЕТ',now)}}
async function exportSocialGraphic(file){
 if(!window.SKORE_GFX){alert('Графический комплект не загружен.');return}
 const meta=getPreparationMeta(),story=file.includes('story'),repl={0:(value('seasonName')||value('leagueName')||'ЧЕМПИОНАТ').toUpperCase(),1:'ДЕНЬ МАТЧА',2:(value('homeName')||getTeamCode('home')).toUpperCase(),3:(value('awayName')||getTeamCode('away')).toUpperCase(),4:'ПРОТИВ',5:[templateDate(),meta.matchTime||''].filter(Boolean).join(' • '),6:meta.matchVenue||'',7:'SKORESTREAM',8:'ОФИЦИАЛЬНАЯ ГРАФИКА МАТЧА'};
 try{
  const image=await window.SKORE_GFX.getImage(file,repl);if(!image)throw new Error('Не удалось подготовить графический шаблон.');
  const out=document.createElement('canvas');out.width=story?1080:1440;out.height=story?1920:1800;const c=out.getContext('2d');c.drawImage(image,0,0,out.width,out.height);
  const logo=async(key,x,y,w,h)=>{
   const src=savedState[key];if(!src)return;
   const im=new Image();await new Promise(resolve=>{im.onload=resolve;im.onerror=resolve;im.src=src;if(im.complete)resolve()});
   if(!im.naturalWidth)return;const scale=Math.min(w/im.naturalWidth,h/im.naturalHeight),dw=im.naturalWidth*scale,dh=im.naturalHeight*scale;c.drawImage(im,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
  };
  if(story)await Promise.all([logo('homeLogo',175,530,150,155),logo('awayLogo',755,530,150,155)]);
  else await Promise.all([logo('homeLogo',225,555,170,170),logo('awayLogo',1045,555,170,170)]);
  const blob=await new Promise(resolve=>out.toBlob(resolve,'image/png'));if(!blob)throw new Error('Не удалось создать изображение PNG.');
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=story?'SKORESTREAM_matchday_story.png':'SKORESTREAM_matchday_instagram.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);log('Экспортирован '+(story?'Instagram Story':'Instagram Post'));
 }catch(e){alert(e.message||'Ошибка экспорта')}
}
const graphicsLegacy={scorebug:drawScorebug,event:drawEventBanner,replay:drawReplayPip,matchday:drawMatchday,lineup:drawLineup,halftime:drawHalftime,fulltime:drawFulltime,stats:drawStats,standings:drawStandings,player:drawPlayerProfile};
drawScorebug=function(now){
 if(!graphicsEnabled||cleanOutput||!$('bugToggle').checked)return;
 const s=W/1280,x=22*s,y=18*s,w=540*s,h=148.5*s,added=addedTimeLabel();
 const vals={0:getTeamCode('home'),1:getTeamCode('away'),2:String(scoreHome),3:String(scoreAway),4:matchMinuteLabel().replace(/'/g,'′'),5:added?'ДОБАВЛЕННОЕ ВРЕМЯ '+added:'ИГРОВОЕ ВРЕМЯ'};
 if(drawTemplateOverlay('13_live_score_bug.svg',vals,x,y,w,h)){if(value('penaltyMode')==='on')drawText('ПЕН '+penaltyHome+':'+penaltyAway,x+w*.89,y+h+14*s,11*s,'#FFFFFF',950,'right');return}
 graphicsLegacy.scorebug(now);
};
drawEventBanner=function(now){
 if(!eventBanner)return;const age=now-eventBanner.at,duration=4800;if(age>=duration){eventBanner=null;return}
 const enter=Math.min(1,age/350),exit=Math.min(1,(duration-age)/700),e=matchEvents[matchEvents.length-1]||null,side=e?.side||'home';
 ctx.save();ctx.globalAlpha=Math.min(enter,exit);const s=W/1280,w=850*s,h=147.3*s,x=24*s,y=H-h-24*s;
 const repl={0:e?.player||eventBanner.title||'СОБЫТИЕ МАТЧА',1:getTeamCode(side)+' • '+String(e?.type||eventBanner.title||'СОБЫТИЕ МАТЧА').toUpperCase(),2:eventMinute(e)};
 if(!drawTemplateOverlay('14_lower_third.svg',repl,x,y,w,h))graphicsLegacy.event(now);
 ctx.restore();
};
drawReplayPip=function(now){
 if(!replayPipActive||replayVideo.readyState<2)return;
 const s=W/1280,w=360*s,h=224*s,x=W-w-22*s,y=H-h-24*s,vx=x+w*26/900,vy=y+h*26/560,vw=w*848/900,vh=h*476/560;
 ctx.save();ctx.shadowColor='rgba(0,0,0,.5)';ctx.shadowBlur=18*s;rounded(x,y,w,h,12*s,'#fff');ctx.shadowBlur=0;ctx.save();ctx.beginPath();ctx.roundRect(vx,vy,vw,vh,6*s);ctx.clip();
 const sw=replayVideo.videoWidth||16,sh=replayVideo.videoHeight||9,scale=Math.max(vw/sw,vh/sh),dw=sw*scale,dh=sh*scale;ctx.drawImage(replayVideo,vx+(vw-dw)/2,vy+(vh-dh)/2,dw,dh);ctx.restore();
 const sec=Math.max(0,replayVideo.currentTime||0),time=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(Math.floor(sec%60)).padStart(2,'0');
 if(!drawTemplateOverlay('15_replay_pip_frame.svg',{0:'ПОВТОР',1:''},x,y,w,h)){graphicsLegacy.replay(now)}
 else drawText(time,x+w*.86,y+h*.89,9*s,'#FFFFFF',900,'right');
 ctx.restore();
};
drawMatchday=function(now){
 const m=getPreparationMeta(),header=[value('leagueName'),value('seasonName')].filter(Boolean).join(' • ')||'ТРАНСЛЯЦИЯ ЧЕМПИОНАТА · ПЕРЕД МАТЧЕМ';
 if(drawTemplateScene('01_matchday.svg',{0:header.toUpperCase(),1:'ДЕНЬ МАТЧА',2:(value('homeName')||getTeamCode('home')).toUpperCase(),3:(value('awayName')||getTeamCode('away')).toUpperCase(),4:'ПРОТИВ',5:(value('leagueName')||'ТУРНИР').toUpperCase(),6:templateDate(),7:m.matchTime||'',8:m.matchVenue||''})){
  drawTemplateCrest('homeLogo',400,412,170,170);drawTemplateCrest('awayLogo',1350,412,170,170);return;
 }graphicsLegacy.matchday(now);
};
drawLineup=function(which,now){
 const home=which==='home',side=home?'home':'away',name=value(side+'Name')||(home?'КОМАНДА ХОЗЯЕВ':'КОМАНДА ГОСТЕЙ'),formation=value(side+'Formation')||'4-3-3',coach=value(side+'Coach');
 if(formation==='4-3-3'){
  const players=parseSquad(side+'Squad').slice(0,11),r={0:'СОСТАВ КОМАНДЫ · '+getTeamCode(side),1:'СТАРТОВЫЙ СОСТАВ · '+name.toUpperCase(),24:'ЗАПАСНЫЕ'};
  players.forEach((p,i)=>{r[2+i*2]=p.number||String(i+1);r[3+i*2]=(p.name||'').toUpperCase().split(' ').slice(-1)[0].slice(0,16)});
  const subs=parseSquad(side+'Subs').slice(0,7);for(let i=0;i<7;i++){const p=subs[i];r[25+i*2]=p?.number||'';r[26+i*2]=(p?.name||'').toUpperCase().split(' ').slice(-1)[0].slice(0,16)}
  r[39]='ГЛАВНЫЙ ТРЕНЕР · '+(coach||'—');r[40]=formation;if(drawTemplateScene('02_starting_xi.svg',r))return;
 }graphicsLegacy.lineup(which,now);
};
drawHalftime=function(now){
 const r={0:(value('leagueName')||'ЧЕМПИОНАТ').toUpperCase()+' · ПРЕДСТАВЛЕНИЕ СЧЁТА',1:'ПЕРЕРЫВ',2:getTeamCode('home'),3:getTeamCode('away'),4:scoreHome+'  :  '+scoreAway,5:'ПЕРЕРЫВ',6:broadcastClockText(),7:'ПЕРВЫЙ ТАЙМ ЗАВЕРШЁН'};
 if(drawTemplateScene('03_half_time.svg',r)){drawTemplateCrest('homeLogo',292,476,140,130);drawTemplateCrest('awayLogo',1488,476,140,130);return}
 graphicsLegacy.halftime(now);
};
drawFulltime=function(now){
 const r={0:(value('leagueName')||'ЧЕМПИОНАТ').toUpperCase()+' · ПРЕДСТАВЛЕНИЕ СЧЁТА',1:'ФИНАЛЬНЫЙ СВИСТОК',2:getTeamCode('home'),3:getTeamCode('away'),4:scoreHome+'  :  '+scoreAway,5:'ФИНАЛЬНЫЙ СВИСТОК',6:broadcastClockText(),7:'МАТЧ ЗАВЕРШЁН'};
 if(drawTemplateScene('04_full_time.svg',r)){drawTemplateCrest('homeLogo',292,476,140,130);drawTemplateCrest('awayLogo',1488,476,140,130);return}
 graphicsLegacy.fulltime(now);
};
drawStats=function(now){
 const pos=Math.max(0,Math.min(100,Number(value('homePossession'))||50)),rows=[['ВЛАДЕНИЕ МЯЧОМ',pos+'%',(100-pos)+'%'],['УДАРЫ',Number(value('homeShots'))||0,Number(value('awayShots'))||0],['УДАРЫ В СТВОР',Number(value('homeShotsTarget'))||0,Number(value('awayShotsTarget'))||0],['УГЛОВЫЕ',Number(value('homeCorners'))||0,Number(value('awayCorners'))||0],['ФОЛЫ',Number(value('homeFouls'))||0,Number(value('awayFouls'))||0],['ЖЁЛТЫЕ КАРТОЧКИ',Number(value('homeYellow'))||0,Number(value('awayYellow'))||0],['КРАСНЫЕ КАРТОЧКИ',Number(value('homeRed'))||0,Number(value('awayRed'))||0]],r={0:(value('leagueName')||'МАТЧ').toUpperCase()+' · ДАННЫЕ МАТЧА',1:'СТАТИСТИКА МАТЧА',2:getTeamCode('home'),3:'СТАТИСТИКА',4:getTeamCode('away')};
 rows.forEach((a,i)=>{const b=5+i*3;r[b]=String(a[1]);r[b+1]=a[0];r[b+2]=String(a[2])});if(drawTemplateScene('10_match_statistics.svg',r))return;graphicsLegacy.stats(now);
};
drawStandings=function(now){
 const rows=value('standingsData').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(x=>x.split(';').map(y=>y.trim())),r={0:(value('leagueName')||'ЧЕМПИОНАТ').toUpperCase(),1:'ТАБЛИЦА ЧЕМПИОНАТА',2:'МЕСТО',3:'КОМАНДА',4:'И',5:'В',6:'Н',7:'П',8:'РМ',9:'ОЧКИ'};
 for(let i=0;i<10;i++){const a=rows[i]||[],b=10+i*8;[String(i+1),a[0]||'—',a[1]||'—',a[2]||'—',a[3]||'—',a[4]||'—',a[5]||'—',a[6]||'—'].forEach((v,j)=>r[b+j]=v)}
 if(drawTemplateScene('11_league_table.svg',r))return;graphicsLegacy.standings(now);
};
drawPlayerProfile=function(now){if(graphicsPlayer())return;graphicsLegacy.player(now)};
function drawPenaltyShootout(now){if(graphicsShootout()){drawTemplateCrest('homeLogo',292,460,120,115);drawTemplateCrest('awayLogo',1510,460,120,115);return}drawBackdrop(now);drawHeader('СЕРИЯ ПЕНАЛЬТИ','РЕШАЮЩИЙ МОМЕНТ',now)}
window.SKORE_GFX?.load().then(pack=>{graphicsKitReady=!!pack;const status=$('graphicsKitStatus');if(status)status.innerHTML=pack?'<span class="kit-status-dot ready"></span><b>17 ШАБЛОНОВ ПОДКЛЮЧЕНО</b><span>ЗАСТАВКИ · СОСТАВЫ · СОБЫТИЯ · ЭФИР · СОЦСЕТИ</span>':'<span class="kit-status-dot"></span><b>ШАБЛОНЫ НЕ ЗАГРУЖЕНЫ</b><span>Проверьте подключение и перезагрузите страницу.</span>'});


function drawTemplateOverlay(file,replacements,x,y,w,h){return !!(window.SKORE_GFX&&window.SKORE_GFX.draw(ctx,file,replacements,x,y,w,h))}
drawScorebug=function(now){
 if(!graphicsEnabled||cleanOutput||!$('bugToggle').checked)return;
 const s=W/1280,x=22*s,y=18*s,w=520*s,h=143*s,added=addedTimeLabel();
 const values={0:getTeamCode('home'),1:getTeamCode('away'),2:String(scoreHome),3:String(scoreAway),4:matchMinuteLabel().replace(/'/g,'′'),5:added?'ДОБАВЛЕННОЕ ВРЕМЯ '+added:'ИГРОВОЕ ВРЕМЯ'};
 if(drawTemplateOverlay('13_live_score_bug.svg',values,x,y,w,h)){
  if(value('penaltyMode')==='on')drawText('ПЕН '+penaltyHome+':'+penaltyAway,x+w*.89,y+h+14*s,11*s,'#FFFFFF',950,'right');
  return;
 }
 graphicsLegacy.scorebug(now);
};
drawEventBanner=function(now){
 if(!eventBanner)return;
 const age=now-eventBanner.at,duration=4800;if(age>=duration){eventBanner=null;return}
 const enter=Math.min(1,age/350),exit=Math.min(1,(duration-age)/700),e=matchEvents[matchEvents.length-1]||null,side=e?.side||'home';
 ctx.save();ctx.globalAlpha=Math.min(enter,exit);
 const s=W/1280,w=760*s,h=131.7*s,x=24*s,y=H-h-24*s;
 const repl={0:e?.player||eventBanner.title||'СОБЫТИЕ МАТЧА',1:getTeamCode(side)+' • '+String(e?.type||eventBanner.title||'СОБЫТИЕ МАТЧА').toUpperCase(),2:eventMinute(e)};
 if(!drawTemplateOverlay('14_lower_third.svg',repl,x,y,w,h))graphicsLegacy.event(now);
 ctx.restore();
};
drawReplayPip=function(now){
 if(!replayPipActive||replayVideo.readyState<2)return;
 const s=W/1280,w=360*s,h=224*s,x=W-w-22*s,y=H-h-24*s,vx=x+w*26/900,vy=y+h*26/560,vw=w*848/900,vh=h*476/560;
 ctx.save();ctx.shadowColor='rgba(0,0,0,.5)';ctx.shadowBlur=18*s;rounded(x,y,w,h,12*s,'#fff');ctx.shadowBlur=0;ctx.save();ctx.beginPath();ctx.roundRect(vx,vy,vw,vh,6*s);ctx.clip();
 const sw=replayVideo.videoWidth||16,sh=replayVideo.videoHeight||9,scale=Math.max(vw/sw,vh/sh),dw=sw*scale,dh=sh*scale;ctx.drawImage(replayVideo,vx+(vw-dw)/2,vy+(vh-dh)/2,dw,dh);ctx.restore();
 const sec=Math.max(0,replayVideo.currentTime||0),time=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(Math.floor(sec%60)).padStart(2,'0');
 if(!drawTemplateOverlay('15_replay_pip_frame.svg',{0:'ПОВТОР',1:time},x,y,w,h)){graphicsLegacy.replay(now)}
 ctx.restore();
};


/* Refined broadcast package: compact two-row scorebug and clean lower third. */
drawScorebug=function(now){
 if(!graphicsEnabled||cleanOutput||!$('bugToggle')?.checked)return;
 const s=W/1280,x=24*s,y=22*s,w=306*s,leftW=198*s,rowH=34*s,clockW=w-leftW,added=addedTimeLabel();
 const period=activePeriod==='ET'?'ДОП. ВРЕМЯ':activePeriod==='2'?'ВТОРОЙ ТАЙМ':'ПЕРВЫЙ ТАЙМ';
 ctx.save();ctx.shadowColor='rgba(0,0,0,.38)';ctx.shadowBlur=18*s;ctx.shadowOffsetY=5*s;
 rounded(x,y,w,76*s,8*s,'#172033');ctx.shadowBlur=0;ctx.shadowOffsetY=0;
 rounded(x,y,leftW,76*s,8*s,'#5268E8');
 ctx.fillStyle='rgba(255,255,255,.16)';ctx.fillRect(x+8*s,y+rowH,leftW-16*s,1*s);
 drawText(getTeamCode('home'),x+16*s,y+rowH*.5,16*s,'#FFFFFF',950,'left');
 drawText(String(scoreHome),x+leftW-16*s,y+rowH*.5,19*s,'#FFFFFF',1000,'right');
 drawText(getTeamCode('away'),x+16*s,y+rowH*1.5,16*s,'#FFFFFF',950,'left');
 drawText(String(scoreAway),x+leftW-16*s,y+rowH*1.5,19*s,'#FFFFFF',1000,'right');
 rounded(x+leftW+3*s,y+3*s,clockW-6*s,70*s,6*s,'#F8F9FC');
 drawText(broadcastClockText(),x+leftW+clockW/2,y+34*s,22*s,'#5268E8',1000,'center');
 drawText(period,x+leftW+clockW/2,y+52*s,7*s,'#7A8498',900,'center');
 if(added)drawText(added,x+leftW+clockW/2,y+65*s,8*s,'#5268E8',950,'center');
 if(value('penaltyMode')==='on'){rounded(x+w+8*s,y+5*s,74*s,27*s,5*s,'#F8F9FC');drawText('ПЕН '+penaltyHome+':'+penaltyAway,x+w+45*s,y+18*s,8*s,'#5268E8',950,'center')}
 ctx.restore();
};
drawEventBanner=function(now){
 if(!eventBanner)return;
 const age=now-eventBanner.at,duration=4800;if(age>=duration){eventBanner=null;return}
 const enter=Math.min(1,age/300),exit=Math.min(1,(duration-age)/650),alpha=Math.min(enter,exit),s=W/1280,e=matchEvents[matchEvents.length-1]||null,side=e?.side||'home';
 const x=28*s,y=H-136*s+(1-enter)*18*s,w=720*s,h=104*s;
 ctx.save();ctx.globalAlpha=alpha;ctx.shadowColor='rgba(0,0,0,.36)';ctx.shadowBlur=20*s;ctx.shadowOffsetY=5*s;
 rounded(x,y,w,h,9*s,'rgba(5,17,10,.96)');ctx.shadowBlur=0;ctx.shadowOffsetY=0;
 rounded(x+18*s,y+18*s,78*s,68*s,7*s,'#F8F9FC');
 drawText(getTeamCode(side),x+57*s,y+52*s,15*s,'#5268E8',1000,'center');
 drawText(String(e?.type||eventBanner.title||'СОБЫТИЕ МАТЧА').toUpperCase(),x+118*s,y+32*s,9*s,'#A9A0F5',950);
 drawTextFit(e?.player||eventBanner.title||'СОБЫТИЕ МАТЧА',x+118*s,y+66*s,w-220*s,23*s,'#FFFFFF',1000);
 drawText(eventMinute(e),x+w-20*s,y+68*s,18*s,'#FFFFFF',950,'right');
 if(e?.assist)drawTextFit('ПЕРЕДАЧА · '+e.assist,x+118*s,y+88*s,w-230*s,8*s,'#B8C0D4',800);
 ctx.restore();
};

let teamEditorId=null;
function teamId(){return 'club-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7)}
let editingPlayerId=null;
function ensureTeamLibrary(){
 if(!Array.isArray(savedState.teams))savedState.teams=[];
 if(!savedState.teams.length){
  savedState.teams=[
   {id:teamId(),name:value('homeName')||'Хозяева',code:getTeamCode('home'),logo:savedState.homeLogo||'',coach:value('homeCoach'),players:[...parseSquad('homeSquad').map(p=>({...p,starter:true,id:teamId()})),...parseSquad('homeSubs').map(p=>({...p,starter:false,id:teamId()}))]},
   {id:teamId(),name:value('awayName')||'Гости',code:getTeamCode('away'),logo:savedState.awayLogo||'',coach:value('awayCoach'),players:[...parseSquad('awaySquad').map(p=>({...p,starter:true,id:teamId()})),...parseSquad('awaySubs').map(p=>({...p,starter:false,id:teamId()}))]}
  ];
  if(savedState.matchHomeTeamId===undefined)savedState.matchHomeTeamId=savedState.teams[0].id;
  if(savedState.matchAwayTeamId===undefined)savedState.matchAwayTeamId=savedState.teams[1].id;
  persist();
 }
 savedState.teams=savedState.teams.map(t=>({...t,id:t.id||teamId(),name:String(t.name||'Без названия'),code:String(t.code||'').toUpperCase().slice(0,3),logo:t.logo||'',coach:t.coach||'',players:(Array.isArray(t.players)?t.players:[]).map(p=>({...p,id:p.id||teamId(),name:String(p.name||''),number:String(p.number||''),position:p.position||'Игрок',starter:p.starter!==false,captain:!!p.captain}))}));
 if(savedState.matchHomeTeamId===undefined)savedState.matchHomeTeamId=savedState.teams[0]?.id||null;
 if(savedState.matchAwayTeamId===undefined)savedState.matchAwayTeamId=savedState.teams[1]?.id||null;
 if(!savedState.teams.some(t=>t.id===teamEditorId))teamEditorId=savedState.teams[0]?.id||null;
}
function editorTeam(){return savedState.teams.find(t=>t.id===teamEditorId)||null}
function teamRosterText(t,starter){return(t?.players||[]).filter(p=>!!p.starter===starter).map(p=>[p.number||'',p.name||'',p.position||''].join('; ')).join('\n')}
function writeTeamToMatch(t,side){
 if(!t)return;
 [['Name',t.name],['Code',t.code],['Squad',teamRosterText(t,true)],['Subs',teamRosterText(t,false)],['Coach',t.coach||'']].forEach(([key,value])=>{const el=$(side+key);if(el)el.value=value;savedState[side+key]=value});
 savedState[side+'Logo']=t.logo||'';
}
function syncLinkedTeam(t){
 if(!t)return;
 ['home','away'].forEach(side=>{if(savedState['match'+(side==='home'?'Home':'Away')+'TeamId']===t.id){writeTeamToMatch(t,side);renderFormationMini(side)}});
 persist();refreshBrandPreviews();updateScore();renderMatchTeamOptions();
}
function resetPlayerEditor(){
 editingPlayerId=null;
 $('teamPlayerName').value='';$('teamPlayerNumber').value='';
 $('teamPlayerPosition').value='Вратарь';
 $('teamPlayerStarter').checked=true;$('teamPlayerCaptain').checked=false;
 $('teamAddPlayerBtn').textContent='＋ ДОБАВИТЬ ИГРОКА';
 $('teamCancelEditBtn').hidden=true;
}
function renderTeamEditor(){
 ensureTeamLibrary();
 const sel=$('teamLibrarySelect');sel.replaceChildren();
 if(!savedState.teams.length){const empty=document.createElement('option');empty.value='';empty.textContent='Нет команд';sel.append(empty)}
 savedState.teams.forEach(t=>{const o=document.createElement('option');o.value=t.id;o.textContent=t.name;sel.append(o)});
 sel.value=teamEditorId||'';
 const t=editorTeam();
 $('teamLibraryCount').textContent=savedState.teams.length+' КОМАНД';
 $('teamEditName').value=t?.name||'';$('teamEditCode').value=t?.code||'';$('teamEditCoach').value=t?.coach||'';
 ['teamDeleteBtn','teamSaveBtn','teamApplyBtn','teamAddPlayerBtn'].forEach(id=>$(id).disabled=!t);
 const preview=$('teamEditLogoPreview');preview.replaceChildren();
 if(t?.logo){const im=document.createElement('img');im.src=t.logo;im.alt='Эмблема '+t.name;preview.append(im)}else preview.textContent='БЕЗ ЭМБЛЕМЫ';
 if(!editingPlayerId)resetPlayerEditor();
 renderTeamPlayers();renderMatchTeamOptions();
}
function renderTeamPlayers(){
 const t=editorTeam(),list=$('teamPlayerList');list.replaceChildren();
 const players=t?.players||[];$('teamPlayerCount').textContent=players.length+' ИГРОКОВ';
 if(!players.length){const e=document.createElement('div');e.className='empty-note';e.textContent='В этой команде пока нет игроков.';list.append(e);return}
 players.forEach(p=>{
  const row=document.createElement('div');row.className='team-player-row';
  const n=document.createElement('b');n.className='team-player-number';n.textContent=p.number||'—';
  const info=document.createElement('div');info.className='team-player-meta';
  const name=document.createElement('b');name.textContent=p.name;
  const meta=document.createElement('small');meta.textContent=(p.position||'Игрок')+' · '+(p.starter?'Основной':'Запасной')+(p.captain?' · КАПИТАН':'');
  info.append(name,meta);
  const actions=document.createElement('div');actions.className='team-player-actions';
  const button=(label,title,handler)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.title=title;b.setAttribute('aria-label',title);b.onclick=handler;return b};
  const edit=button('✎','Редактировать игрока',()=>{editingPlayerId=p.id;$('teamPlayerName').value=p.name;$('teamPlayerNumber').value=p.number;$('teamPlayerPosition').value=p.position||'Вратарь';$('teamPlayerStarter').checked=!!p.starter;$('teamPlayerCaptain').checked=!!p.captain;$('teamAddPlayerBtn').textContent='СОХРАНИТЬ ИЗМЕНЕНИЯ';$('teamCancelEditBtn').hidden=false;$('teamPlayerName').focus()});
  const toggle=button(p.starter?'ОСН':'ЗАП',p.starter?'Перевести в запас':'Перевести в основной состав',()=>{
   const next=!p.starter,limit=next?11:10,count=t.players.filter(x=>x.id!==p.id&&!!x.starter===next).length;
   if(count>=limit){alert(next?'В основном составе максимум 11 игроков.':'В запасе максимум 10 игроков.');return}
   p.starter=next;saveTeamEditor();renderTeamPlayers();
  });
  const cap=button(p.captain?'★':'☆',p.captain?'Снять капитанскую повязку':'Назначить капитаном',()=>{const next=!p.captain;t.players.forEach(x=>x.captain=false);p.captain=next;saveTeamEditor();renderTeamPlayers()});
  const del=button('×','Удалить игрока',()=>{if(!confirm('Удалить игрока «'+p.name+'»?'))return;t.players=t.players.filter(x=>x.id!==p.id);if(editingPlayerId===p.id)resetPlayerEditor();saveTeamEditor();renderTeamPlayers()});
  actions.append(edit,toggle,cap,del);row.append(n,info,actions);list.append(row);
 });
}
function saveTeamEditor(){
 const t=editorTeam();if(!t)return;
 t.name=$('teamEditName').value.trim().slice(0,36)||'Без названия';
 t.code=$('teamEditCode').value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,3);
 t.coach=$('teamEditCoach').value.trim().slice(0,48);
 syncLinkedTeam(t);
}
function renderMatchTeamOptions(){
 ['home','away'].forEach(side=>{
  const s=$(side+'TeamLibrarySelect');if(!s)return;
  const id=savedState['match'+(side==='home'?'Home':'Away')+'TeamId'];s.replaceChildren();
  const none=document.createElement('option');none.value='';none.textContent='Не выбрана';s.append(none);
  savedState.teams.forEach(t=>{const o=document.createElement('option');o.value=t.id;o.textContent=t.name;s.append(o)});
  s.value=savedState.teams.some(t=>t.id===id)?id:'';
 });
 const dl=$('livePlayerOptions');
 if(dl){
  dl.replaceChildren();
  ['home','away'].forEach(side=>{
   const t=savedState.teams.find(x=>x.id===savedState['match'+(side==='home'?'Home':'Away')+'TeamId']);
   (t?.players||[]).forEach(p=>{const o=document.createElement('option');o.value=(p.number?'№'+p.number+' · ':'')+p.name;dl.append(o)});
  });
  ['eventPlayer','eventAssist','eventPlayerOut'].forEach(id=>$(id)?.setAttribute('list','livePlayerOptions'));
 }
}
function clearTeamFromMatch(side){
 const idKey='match'+(side==='home'?'Home':'Away')+'TeamId';
 savedState[idKey]=null;
 [['Name',''],['Code',''],['Squad',''],['Subs',''],['Coach','']].forEach(([key,val])=>{const el=$(side+key);if(el)el.value=val;savedState[side+key]=val});
 savedState[side+'Logo']='';
 persist();refreshBrandPreviews();renderFormationMini(side);updateScore();updatePenaltyUI();renderMatchTeamOptions();
}
function applyTeamToMatch(id,side){
 const t=savedState.teams.find(x=>x.id===id);if(!t){clearTeamFromMatch(side);return}
 savedState['match'+(side==='home'?'Home':'Away')+'TeamId']=id;
 writeTeamToMatch(t,side);persist();refreshBrandPreviews();renderFormationMini(side);updateScore();updatePenaltyUI();renderMatchTeamOptions();
 log('Команда «'+t.name+'» выбрана для матча');
}
function setupTeamEditor(){
 ensureTeamLibrary();renderTeamEditor();
 $('teamLibrarySelect').onchange=()=>{saveTeamEditor();teamEditorId=$('teamLibrarySelect').value||null;editingPlayerId=null;renderTeamEditor()};
 $('teamNewBtn').onclick=()=>{const t={id:teamId(),name:'Новая команда',code:'',logo:'',coach:'',players:[]};savedState.teams.push(t);teamEditorId=t.id;editingPlayerId=null;persist();renderTeamEditor();$('teamEditName').focus()};
 $('teamSaveBtn').onclick=()=>{saveTeamEditor();renderTeamEditor();log('Карточка команды сохранена')};
 ['teamEditName','teamEditCode','teamEditCoach'].forEach(id=>{$(id).oninput=saveTeamEditor;$(id).onchange=()=>{saveTeamEditor();renderTeamEditor()}});
 $('teamDeleteBtn').onclick=()=>{
  const t=editorTeam();if(!t||!confirm('Удалить команду «'+t.name+'»?'))return;
  ['home','away'].forEach(side=>{if(savedState['match'+(side==='home'?'Home':'Away')+'TeamId']===t.id)clearTeamFromMatch(side)});
  savedState.teams=savedState.teams.filter(x=>x.id!==t.id);teamEditorId=savedState.teams[0]?.id||null;editingPlayerId=null;persist();renderTeamEditor();
 };
 $('teamRemoveLogoBtn').onclick=()=>{const t=editorTeam();if(!t)return;t.logo='';saveTeamEditor();renderTeamEditor()};
 $('teamEditLogoFile').onchange=async e=>{const f=e.target.files?.[0];if(!f)return;try{const t=editorTeam();if(!t)return;t.logo=await parsePngLogo(f,700,700);saveTeamEditor();renderTeamEditor();log('Эмблема обновлена')}catch(err){alert(err.message)}finally{e.target.value=''}};
 $('teamAddPlayerBtn').onclick=()=>{
  const t=editorTeam(),name=$('teamPlayerName').value.trim(),number=$('teamPlayerNumber').value.trim();
  if(!t)return;if(!name)return alert('Укажи имя игрока.');
  const current=t.players.find(p=>p.id===editingPlayerId);
  if(number&&t.players.some(p=>String(p.number)===number&&p.id!==editingPlayerId))return alert('Этот номер уже занят в команде.');
  const starter=$('teamPlayerStarter').checked,limit=starter?11:10;
  const count=t.players.filter(p=>p.id!==editingPlayerId&&!!p.starter===starter).length;
  if(count>=limit)return alert(starter?'В основном составе максимум 11 игроков.':'В запасе максимум 10 игроков.');
  const player={id:editingPlayerId||teamId(),name,number,position:value('teamPlayerPosition')||'Игрок',starter,captain:$('teamPlayerCaptain').checked};
  if(player.captain)t.players.forEach(p=>{p.captain=false});
  if(current)Object.assign(current,player);else t.players.push(player);
  resetPlayerEditor();saveTeamEditor();renderTeamPlayers();renderMatchTeamOptions();
  log(current?'Карточка игрока обновлена':'Игрок добавлен в команду');
 };
 $('teamCancelEditBtn').onclick=()=>resetPlayerEditor();
 $('teamApplyBtn').onclick=()=>applyTeamToMatch(teamEditorId,value('teamApplySide'));
 ['home','away'].forEach(side=>$(side+'TeamLibrarySelect').onchange=e=>applyTeamToMatch(e.target.value,side));
}
/* SKORESTREAM 0.17 — stable icon labels and motion rules */
function setControlLabel(id,label){
 const el=$(id);if(!el)return;
 const target=el.querySelector('.button-label');
 if(target)target.textContent=label;else el.textContent=label;
}
function setControlIcon(id,name){
 const el=$(id);if(!el)return;
 const host=el.querySelector('[data-control-icon]')||el;
 const icons={
  broadcast:'<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9a10 10 0 0 0 0 6M19 9a10 10 0 0 1 0 6M8 11a6 6 0 0 0 0 2M16 11a6 6 0 0 1 0 2"/><circle cx="12" cy="12" r="2"/><path d="M12 14v7"/></svg>',
  close:'<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>'
 };
 host.innerHTML=icons[name]||icons.broadcast;
}


/* One visual voice across every on-air scene and state. */
drawBackdrop=function(now){
 ctx.fillStyle='#111827';ctx.fillRect(0,0,W,H);
 ctx.fillStyle='#172033';ctx.fillRect(0,0,W,H*.115);
 ctx.fillStyle='#5868E8';ctx.fillRect(0,0,Math.max(3,W*.004),H);
 ctx.save();ctx.strokeStyle='rgba(233,238,249,.055)';ctx.lineWidth=1;
 ctx.beginPath();ctx.moveTo(W*.05,H*.145);ctx.lineTo(W*.95,H*.145);ctx.stroke();ctx.restore();
};
skHeader=function(kicker,title,subtitle,now){
 const s=W/1280;
 drawTextFit(String(kicker||'SKORESTREAM').toUpperCase(),W*.06,H*.072,W*.65,8*s,'#AEB8CC',850,'left');
 drawTextFit(String(title||'').toUpperCase(),W*.06,H*.132,W*.80,25*s,'#FFFFFF',950,'left');
 if(subtitle)drawTextFit(String(subtitle).toUpperCase(),W*.06,H*.192,W*.77,8*s,'#AEB8CC',800,'left');
 drawText(wallClock(),W*.94,H*.072,8*s,'#AEB8CC',750,'right');
};
drawScorebug=function(now){
 if(!graphicsEnabled||cleanOutput||!$('bugToggle')?.checked)return;
 const s=W/1280,x=28*s,y=24*s,w=350*s,h=68*s,left=205*s,right=w-left,half=h/2;
 ctx.save();rounded(x,y,w,h,7*s,'#172033');rounded(x,y,left,h,7*s,'#5868E8');
 ctx.fillStyle='rgba(255,255,255,.18)';ctx.fillRect(x+12*s,y+half,left-24*s,1*s);
 drawText(getTeamCode('home'),x+16*s,y+half*.5,14*s,'#FFFFFF',950,'left');
 drawText(String(scoreHome),x+left-16*s,y+half*.5,17*s,'#FFFFFF',1000,'right');
 drawText(getTeamCode('away'),x+16*s,y+half*1.5,14*s,'#FFFFFF',950,'left');
 drawText(String(scoreAway),x+left-16*s,y+half*1.5,17*s,'#FFFFFF',1000,'right');
 rounded(x+left+4*s,y+4*s,right-8*s,h-8*s,5*s,'#F8F9FC');
 drawText(broadcastClockText(),x+left+right/2,y+26*s,19*s,'#3547A7',1000,'center');
 const period=activePeriod==='ET'?'ДОП. ВРЕМЯ':activePeriod==='2'?'2-Й ТАЙМ':'1-Й ТАЙМ';
 drawText(period+(addedTimeLabel()?'  +'+addedTimeLabel():''),x+left+right/2,y+49*s,7*s,'#77819A',850,'center');
 if(value('penaltyMode')==='on'){rounded(x+w+7*s,y+6*s,73*s,25*s,5*s,'#F8F9FC');drawText('ПЕН '+penaltyHome+':'+penaltyAway,x+w+43*s,y+18*s,7*s,'#3547A7',950,'center')}
 ctx.restore();
};
drawEventBanner=function(now){
 if(!eventBanner)return;
 const age=now-eventBanner.at,duration=4200;if(age>=duration){eventBanner=null;return}
 const enter=Math.min(1,age/220),leave=Math.min(1,(duration-age)/500),s=W/1280,alpha=Math.min(enter,leave),e=matchEvents[matchEvents.length-1]||null;
 const x=28*s,y=H-108*s,w=Math.min(W*.55,690*s),h=72*s;
 ctx.save();ctx.globalAlpha=alpha;rounded(x,y,w,h,7*s,'#FFFFFF');ctx.fillStyle=eventBanner.color||'#5868E8';ctx.fillRect(x,y,4*s,h);
 drawTextFit(String(e?.type||eventBanner.title||'СОБЫТИЕ').toUpperCase(),x+18*s,y+21*s,w*.74,7.5*s,'#5868E8',900,'left');
 drawTextFit(String(e?.player||eventBanner.subtitle||'МАТЧЕВОЕ СОБЫТИЕ').toUpperCase(),x+18*s,y+47*s,w*.74,12*s,'#20283A',950,'left');
 drawText(eventMinute(e),x+w-15*s,y+36*s,10*s,'#20283A',950,'right');ctx.restore();
};
drawBrandStinger=function(now){
 const elapsed=Math.max(0,now-(stinger?.at||now)),p=Math.min(1,elapsed/360),alpha=Math.min(1,p*2.6,(1-p)*2.6);drawBackdrop(now);
 ctx.save();ctx.globalAlpha=Math.max(0,alpha);rounded(W*.37,H*.405,W*.26,H*.19,9*(W/1280),'#FFFFFF');
 drawText('SKORE',W*.5-5*(W/1280),H*.49,24*(W/1280),'#20283A',950,'right');
 drawText('STREAM',W*.5+5*(W/1280),H*.49,24*(W/1280),'#5868E8',950,'left');ctx.restore();
 if(p>=1){const next=stinger.next;stinger=null;scene=next;setStatus(stream?'КАМЕРА АКТИВНА':'СТУДИЯ ГОТОВА',!!stream)}
};


/* SKORESTREAM 0.19 — unified broadcast graphics package, 16:9 safe layout */
const SK19={
 bg:'#0B121C',bg2:'#111C2A',panel:'#F2F4F8',ink:'#182336',muted:'#A5B1C4',
 line:'#34445A',accent:'#7586FF',violet:'#A193F1',red:'#E4576A',
 field:'#17382F',fieldLine:'#D7E5DF'
};
function sk19Scale(){return Math.min(W/1280,H/720)}
function sk19Background(kicker,title,subtitle){
 const s=sk19Scale(),g=ctx.createLinearGradient(0,0,W,H);
 g.addColorStop(0,'#0A111B');g.addColorStop(.58,'#121E2D');g.addColorStop(1,'#0C1521');
 ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 ctx.fillStyle='#19263A';ctx.fillRect(0,0,W,H*.115);
 ctx.fillStyle=SK19.accent;ctx.fillRect(W*.055,H*.045,4*s,H*.84);
 ctx.strokeStyle='rgba(190,205,225,.12)';ctx.lineWidth=1*s;
 ctx.beginPath();ctx.moveTo(W*.055,H*.125);ctx.lineTo(W*.945,H*.125);ctx.stroke();
 drawTextFit('SKORESTREAM  /  '+String(kicker||'MATCH BROADCAST').toUpperCase(),W*.075,H*.064,W*.6,8*s,'#AEBBD0',900,'left');
 if(title)drawTextFit(String(title).toUpperCase(),W*.075,H*.205,W*.78,30*s,'#F3F6FB',950,'left');
 if(subtitle)drawTextFit(String(subtitle).toUpperCase(),W*.075,H*.255,W*.75,9*s,SK19.accent,850,'left');
 drawText(wallClock(),W*.945,H*.064,8*s,'#AEBBD0',800,'right');
}
function sk19Panel(x,y,w,h,fill=SK19.panel,border='#FFFFFF'){
 const s=sk19Scale();ctx.save();ctx.shadowColor='rgba(0,0,0,.24)';ctx.shadowBlur=15*s;ctx.shadowOffsetY=5*s;
 rounded(x,y,w,h,10*s,fill);ctx.shadowBlur=0;ctx.shadowOffsetY=0;
 ctx.strokeStyle=border;ctx.lineWidth=1*s;ctx.beginPath();ctx.roundRect(x,y,w,h,10*s);ctx.stroke();ctx.restore();
}
function sk19Chip(label,x,y,w,color=SK19.accent){
 const s=sk19Scale();rounded(x,y,w,24*s,5*s,color);
 drawTextFit(label,x+w/2,y+12*s,w-10*s,8*s,'#FFFFFF',900,'center');
}
function sk19Footer(left,right){
 const s=sk19Scale();ctx.fillStyle='rgba(255,255,255,.07)';ctx.fillRect(W*.055,H*.925,W*.89,1*s);
 drawTextFit(String(left||'').toUpperCase(),W*.06,H*.955,W*.65,7.5*s,'#9BAAC0',800,'left');
 drawTextFit(String(right||'SKORESTREAM · ОФИЦИАЛЬНАЯ ГРАФИКА').toUpperCase(),W*.94,H*.955,W*.55,7*s,'#8392A8',800,'right');
}
function sk19MetadataStrip(items,y){
 const s=sk19Scale(),x=W*.07,w=W*.86,h=57*s;
 sk19Panel(x,y,w,h,'#F2F4F8','#FFFFFF');
 const count=Math.max(1,items.length),segment=w/count;
 items.forEach((item,i)=>{
  const sx=x+i*segment;
  if(i) {ctx.strokeStyle='#DCE2EB';ctx.lineWidth=1*s;ctx.beginPath();ctx.moveTo(sx,y+11*s);ctx.lineTo(sx,y+h-11*s);ctx.stroke()}
  drawTextFit(String(item.label||'').toUpperCase(),sx+10*s,y+18*s,segment-20*s,6.5*s,'#7A879A',850,'center');
  drawTextFit(String(item.value||'—'),sx+10*s,y+39*s,segment-20*s,9*s,SK19.ink,900,'center');
 });
}
function sk19ClubCard(side,x,y,w,h,tag){
 const s=sk19Scale(),home=side==='home',name=value(side+'Name')||(home?'КОМАНДА ХОЗЯЕВ':'КОМАНДА ГОСТЕЙ'),code=getTeamCode(side);
 const accent=home?SK19.accent:SK19.violet,logo=Math.min(118*s,h*.43,w*.34);
 sk19Panel(x,y,w,h,'#F2F4F8','#FFFFFF');
 ctx.fillStyle=accent;ctx.fillRect(x+1*s,y+1*s,w-2*s,4*s);
 drawTextFit(tag|| (home?'ХОЗЯЕВА':'ГОСТИ'),x+18*s,y+27*s,w-36*s,7*s,'#78869A',900,'left');
 drawLogo(side+'Logo',x+(w-logo)/2,y+h*.16,logo,name,accent);
 drawTextFit(name.toUpperCase(),x+w/2,y+h*.72,w*.84,19*s,SK19.ink,950,'center');
 drawText(code,x+w/2,y+h*.84,9*s,accent,950,'center');
}
function sk19ScorePanel(x,y,w,h,subtitle){
 const s=sk19Scale();
 sk19Panel(x,y,w,h,'#192538','#35455B');
 drawTextFit(subtitle||'СЧЁТ МАТЧА',x+w/2,y+22*s,w-20*s,7*s,'#B3C0D4',850,'center');
 drawText(String(scoreHome),x+w*.28,y+h*.58,w*.25,39*s,'#FFFFFF',1000,'center');
 drawText(':',x+w*.5,y+h*.57,26*s,'#98A7BE',850,'center');
 drawText(String(scoreAway),x+w*.72,y+h*.58,w*.25,39*s,'#FFFFFF',1000,'center');
 drawText(getTeamCode('home'),x+w*.28,y+h-17*s,w*.25,7*s,'#B6C2D3',900,'center');
 drawText(getTeamCode('away'),x+w*.72,y+h-17*s,w*.25,7*s,'#B6C2D3',900,'center');
}
function sk19Matchday(now){
 const s=sk19Scale(),meta=getPreparationMeta();
 sk19Background('MATCHDAY','ДЕНЬ МАТЧА',(value('leagueName')||'ЧЕМПИОНАТ').toUpperCase());
 const cardY=H*.29,cardH=H*.49,cardW=W*.345,leftX=W*.075,rightX=W*.58;
 sk19ClubCard('home',leftX,cardY,cardW,cardH,'ХОЗЯЕВА');
 sk19ClubCard('away',rightX,cardY,cardW,cardH,'ГОСТИ');
 sk19Chip('VS',W*.455,H*.48,W*.09,SK19.accent);
 const date=meta.matchDate?new Date(meta.matchDate+'T12:00:00').toLocaleDateString('ru-RU',{day:'2-digit',month:'long',year:'numeric'}):'';
 sk19MetadataStrip([
  {label:'ТУРНИР',value:value('leagueName')||'ЧЕМПИОНАТ'},
  {label:'ДАТА И ВРЕМЯ',value:[date,meta.matchTime].filter(Boolean).join(' · ')||'—'},
  {label:'СТАДИОН',value:meta.matchVenue||'—'}
 ],H*.825);
 sk19Footer('ПРЕДМАТЧЕВАЯ ЗАСТАВКА','LIVE MATCH PRESENTATION');
}
function sk19ResultScene(kind){
 const s=sk19Scale(),isFinal=kind==='fulltime';
 sk19Background(isFinal?'FULL TIME':'HALF TIME',isFinal?'ФИНАЛЬНЫЙ СВИСТОК':'ПЕРЕРЫВ',isFinal?'МАТЧ ЗАВЕРШЁН':'ИТОГ ПЕРВОГО ТАЙМА');
 const x=W*.09,y=H*.30,w=W*.82,h=H*.48;
 sk19Panel(x,y,w,h,'#F2F4F8','#FFFFFF');
 const logo=Math.min(108*s,h*.42);
 drawLogo('homeLogo',x+w*.135,y+h*.12,logo,value('homeName'),'#7586FF');
 drawLogo('awayLogo',x+w*.745,y+h*.12,logo,value('awayName'),'#A193F1');
 drawTextFit((value('homeName')||'ХОЗЯЕВА').toUpperCase(),x+w*.25,y+h*.73,w*.27,13*s,SK19.ink,950,'center');
 drawTextFit((value('awayName')||'ГОСТИ').toUpperCase(),x+w*.75,y+h*.73,w*.27,13*s,SK19.ink,950,'center');
 drawTextFit(getTeamCode('home'),x+w*.25,y+h*.82,w*.25,8*s,SK19.accent,900,'center');
 drawTextFit(getTeamCode('away'),x+w*.75,y+h*.82,w*.25,8*s,SK19.violet,900,'center');
 const sx=x+w*.39,sy=y+h*.29,sw=w*.22,sh=h*.39;
 rounded(sx,sy,sw,sh,9*s,'#182539');
 drawText(String(scoreHome)+' : '+String(scoreAway),sx+sw/2,sy+sh/2,31*s,'#FFFFFF',1000,'center');
 drawText(isFinal?'ФИНАЛ':'ПЕРЕРЫВ',sx+sw/2,sy+sh*.82,7*s,SK19.accent,900,'center');
 sk19MetadataStrip([
  {label:'ТУРНИР',value:value('leagueName')||'ЧЕМПИОНАТ'},
  {label:'ИГРОВОЕ ВРЕМЯ',value:broadcastClockText()},
  {label:'СТАТУС',value:isFinal?'ЗАВЕРШЁН':'ПЕРЕРЫВ'}
 ],H*.825);
 sk19Footer(isFinal?'ИТОГОВЫЙ СЧЁТ':'ПЕРЕРЫВ МАТЧА','SKORESTREAM · MATCH BROADCAST');
}
function sk19DrawPitch(x,y,w,h,side){
 const s=sk19Scale(),players=parseSquad(side+'Squad').slice(0,11),points=getFormationPoints(side);
 const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'#1B4038');g.addColorStop(1,'#142E2A');
 rounded(x,y,w,h,9*s,g);
 ctx.save();ctx.beginPath();ctx.roundRect(x,y,w,h,9*s);ctx.clip();
 for(let i=0;i<8;i++){ctx.fillStyle=i%2?'rgba(255,255,255,.018)':'rgba(0,0,0,.035)';ctx.fillRect(x+i*w/8,y,w/8,h)}
 ctx.strokeStyle='rgba(229,240,235,.54)';ctx.lineWidth=1.2*s;
 const inset=Math.min(w,h)*.035;
 ctx.strokeRect(x+inset,y+inset,w-2*inset,h-2*inset);
 ctx.beginPath();ctx.moveTo(x+inset,y+h*.5);ctx.lineTo(x+w-inset,y+h*.5);ctx.stroke();
 ctx.beginPath();ctx.arc(x+w*.5,y+h*.5,Math.min(w,h)*.105,0,Math.PI*2);ctx.stroke();
 ctx.beginPath();ctx.arc(x+w*.5,y+inset,Math.min(w,h)*.115,0,Math.PI);ctx.stroke();
 ctx.beginPath();ctx.arc(x+w*.5,y+h-inset,Math.min(w,h)*.115,Math.PI,Math.PI*2);ctx.stroke();
 ctx.strokeRect(x+w*.28,y+inset,w*.44,h*.13);
 ctx.strokeRect(x+w*.28,y+h-inset-h*.13,w*.44,h*.13);
 ctx.restore();
 points.forEach((point,i)=>{
  const player=players[i],px=x+point.x*w,py=y+point.y*h,r=Math.max(11*s,Math.min(w,h)*.022);
  ctx.save();ctx.shadowColor='rgba(0,0,0,.28)';ctx.shadowBlur=5*s;
  ctx.beginPath();ctx.arc(px,py,r,0,Math.PI*2);ctx.fillStyle='#F4F6F8';ctx.fill();ctx.shadowBlur=0;
  ctx.beginPath();ctx.arc(px,py,r*.78,0,Math.PI*2);ctx.fillStyle=side==='home'?SK19.accent:SK19.violet;ctx.fill();
  drawText(player?.number||String(i+1),px,py,Math.max(7*s,r*.76),'#FFFFFF',950,'center');ctx.restore();
  if(player?.name){
   const label=player.name.split(' ').slice(-1)[0].toUpperCase(),tw=Math.min(w*.22,94*s),th=15*s;
   rounded(px-tw/2,py+r+2*s,tw,th,3*s,'rgba(8,18,26,.84)');
   drawTextFit(label,px,py+r+th/2+2*s,tw-5*s,6.5*s,'#F1F4F7',850,'center');
  }
 });
}
function sk19DrawBench(side,x,y,w,h){
 const s=sk19Scale(),subs=parseSquad(side+'Subs').slice(0,10),coach=value(side+'Coach')||'—',accent=side==='home'?SK19.accent:SK19.violet;
 sk19Panel(x,y,w,h,'#F2F4F8','#FFFFFF');
 drawText('ЗАПАСНЫЕ',x+16*s,y+21*s,w*.55,8*s,'#758296',900,'left');
 drawTextFit('10 МЕСТ',x+w-15*s,y+21*s,w*.35,7*s,accent,900,'right');
 ctx.strokeStyle='#DCE2EA';ctx.lineWidth=1*s;ctx.beginPath();ctx.moveTo(x+12*s,y+39*s);ctx.lineTo(x+w-12*s,y+39*s);ctx.stroke();
 if(!subs.length)drawText('СОСТАВ НЕ ЗАПОЛНЕН',x+w/2,y+h*.54,w-25*s,8*s,'#7B8799',800,'center');
 subs.forEach((p,i)=>{
  const yy=y+61*s+i*31*s;
  if(i%2===0)rounded(x+10*s,yy-10*s,w-20*s,24*s,4*s,'#E7EBF1');
  rounded(x+16*s,yy-8*s,28*s,18*s,4*s,accent);
  drawText(p.number||String(i+12),x+30*s,yy+1*s,8*s,'#FFFFFF',950,'center');
  drawTextFit(p.name,x+54*s,yy+1*s,w*.53,8*s,SK19.ink,850,'left');
  drawTextFit(p.position||'Игрок',x+w-14*s,yy+1*s,w*.27,6.5*s,'#738096',750,'right');
 });
 const coachY=y+h-24*s;
 ctx.strokeStyle='#DCE2EA';ctx.beginPath();ctx.moveTo(x+12*s,coachY-13*s);ctx.lineTo(x+w-12*s,coachY-13*s);ctx.stroke();
 drawTextFit('ТРЕНЕР · '+coach,x+15*s,coachY,w-30*s,7*s,SK19.ink,800,'left');
}
function sk19Lineup(side){
 const s=sk19Scale(),home=side==='home',name=value(side+'Name')||(home?'ХОЗЯЕВА':'ГОСТИ'),formation=value(side+'Formation')||'4-3-3';
 const x=W*.055,y=H*.285,pitchW=W*.615,pitchH=H*.61,bx=W*.695,bw=W*.25;
 sk19Background('TEAM LINEUP','СТАРТОВЫЙ СОСТАВ',name.toUpperCase()+' · '+formation);
 const logo=Math.min(52*s,H*.085);drawLogo(side+'Logo',W*.875,H*.145,logo,name,home?SK19.accent:SK19.violet);
 /* club identity is already established in the scene header */
 
 sk19DrawPitch(x,y,pitchW,pitchH,side);
 sk19DrawBench(side,bx,y,bw,pitchH);
 const starters=parseSquad(side+'Squad').length;
 sk19Footer('СТАРТОВЫЙ СОСТАВ · '+starters+'/11','SKORESTREAM · '+getTeamCode(side));
}
function sk19TeamLineups(){
 const s=sk19Scale();sk19Background('TEAM SHEET','СОСТАВЫ КОМАНД',(value('leagueName')||'ЧЕМПИОНАТ').toUpperCase());
 const pad=W*.055,gap=W*.025,w=(W-pad*2-gap)/2,y=H*.27,h=H*.62;
 ['home','away'].forEach(side=>{
  const x=side==='home'?pad:pad+w+gap,home=side==='home',accent=home?SK19.accent:SK19.violet,players=parseSquad(side+'Squad').slice(0,11),subs=parseSquad(side+'Subs').slice(0,5),name=value(side+'Name')||'КОМАНДА';
  sk19Panel(x,y,w,h,'#F1F3F7','#FFFFFF');
  const logo=60*s;drawLogo(side+'Logo',x+14*s,y+12*s,logo,name,accent);
  drawTextFit(name.toUpperCase(),x+88*s,y+30*s,w-175*s,14*s,SK19.ink,950,'left');
  drawText(value(side+'Formation')||'4-3-3',x+w-16*s,y+30*s,10*s,accent,950,'right');
  ctx.strokeStyle='#DDE3EB';ctx.beginPath();ctx.moveTo(x+14*s,y+85*s);ctx.lineTo(x+w-14*s,y+85*s);ctx.stroke();
  drawText('СТАРТОВЫЕ',x+17*s,y+104*s,w*.5,7*s,'#758296',900,'left');
  players.forEach((p,i)=>{
   const yy=y+116*s+i*23*s;
   if(i%2===0)rounded(x+12*s,yy-8*s,w-24*s,20*s,3*s,'#E7EBF1');
   drawText(p.number||String(i+1),x+25*s,yy+1*s,8*s,accent,950,'center');
   drawTextFit(p.name,x+47*s,yy+1*s,w*.66,8*s,SK19.ink,850,'left');
   drawTextFit(p.position||'',x+w-17*s,yy+1*s,w*.23,6*s,'#7C8798',750,'right');
  });
  const sy=y+h-72*s;ctx.strokeStyle='#DDE3EB';ctx.beginPath();ctx.moveTo(x+14*s,sy);ctx.lineTo(x+w-14*s,sy);ctx.stroke();
  drawTextFit('ЗАПАСНЫЕ · '+subs.map(p=>(p.number?'#'+p.number+' ':'')+p.name).join('  ·  ')||'НЕТ ДАННЫХ',x+17*s,sy+22*s,w-34*s,7*s,'#5E6A7E',800,'left');
  drawTextFit('ТРЕНЕР · '+(value(side+'Coach')||'—'),x+17*s,sy+52*s,w-34*s,7*s,SK19.ink,850,'left');
 });
 sk19Footer('ОФИЦИАЛЬНЫЕ СОСТАВЫ','MATCHDAY LINEUPS');
}
function sk19Officials(){
 const s=sk19Scale();sk19Background('MATCH OFFICIALS','СУДЕЙСКАЯ БРИГАДА','ОФИЦИАЛЬНЫЕ ПРЕДСТАВИТЕЛИ МАТЧА');
 const officials=[['ГЛАВНЫЙ СУДЬЯ',value('refMain')],['ПОМОЩНИК СУДЬИ №1',value('refAssistant1')],['ПОМОЩНИК СУДЬИ №2',value('refAssistant2')],['ЧЕТВЁРТЫЙ СУДЬЯ',value('refFourth')],['ИНСПЕКТОР МАТЧА',value('refInspector')]].filter(o=>o[1]);
 const x=W*.15,y=H*.31,w=W*.70,h=H*.56;sk19Panel(x,y,w,h,'#F2F4F8','#FFFFFF');
 sk19Chip('ОФИЦИАЛЬНЫЙ ПРОТОКОЛ',x+18*s,y+17*s,190*s,SK19.accent);
 if(!officials.length)drawText('СУДЕЙСКАЯ БРИГАДА НЕ ЗАПОЛНЕНА',W*.5,H*.59,11*s,'#7E899A',850,'center');
 officials.forEach((o,i)=>{
  const yy=y+68*s+i*75*s;
  if(i%2===0)rounded(x+13*s,yy-19*s,w-26*s,57*s,5*s,'#E6EAF0');
  drawText(String(i+1).padStart(2,'0'),x+31*s,yy+1*s,10*s,SK19.accent,950,'center');
  drawTextFit(o[0],x+60*s,yy-5*s,w*.36,7*s,'#7D899B',850,'left');
  drawTextFit(o[1],x+w-23*s,yy+4*s,w*.5,12*s,SK19.ink,900,'right');
 });
 sk19Footer(value('leagueName')||'МАТЧ','MATCH OFFICIALS');
}
function sk19Stats(){
 const s=sk19Scale();sk19Background('MATCH ANALYSIS','СТАТИСТИКА МАТЧА',(value('leagueName')||'МАТЧ').toUpperCase());
 const rows=[['ВЛАДЕНИЕ МЯЧОМ',Math.max(0,Math.min(100,Number(value('homePossession'))||50)),Math.max(0,100-(Number(value('homePossession'))||50))],['УДАРЫ',Number(value('homeShots'))||0,Number(value('awayShots'))||0],['УДАРЫ В СТВОР',Number(value('homeShotsTarget'))||0,Number(value('awayShotsTarget'))||0],['УГЛОВЫЕ',Number(value('homeCorners'))||0,Number(value('awayCorners'))||0],['ФОЛЫ',Number(value('homeFouls'))||0,Number(value('awayFouls'))||0],['ЖЁЛТЫЕ КАРТОЧКИ',Number(value('homeYellow'))||0,Number(value('awayYellow'))||0],['КРАСНЫЕ КАРТОЧКИ',Number(value('homeRed'))||0,Number(value('awayRed'))||0]];
 const x=W*.12,y=H*.295,w=W*.76,h=H*.58;sk19Panel(x,y,w,h,'#F2F4F8','#FFFFFF');
 drawTextFit(value('homeName')||'ХОЗЯЕВА',x+w*.22,y+26*s,w*.34,11*s,SK19.ink,950,'center');
 drawTextFit(value('awayName')||'ГОСТИ',x+w*.78,y+26*s,w*.34,11*s,SK19.ink,950,'center');
 const maxBar=w*.30;
 rows.forEach((r,i)=>{
  const yy=y+58*s+i*45*s,max=Math.max(1,Number(r[1])||0,Number(r[2])||0);
  drawTextFit(String(r[1])+(i===0?'%':''),x+w*.10,yy,55*s,12*s,SK19.ink,950,'right');
  drawTextFit(r[0],x+w*.5,yy,165*s,7*s,'#67748A',900,'center');
  drawTextFit(String(r[2])+(i===0?'%':''),x+w*.90,yy,55*s,12*s,SK19.ink,950,'left');
  rounded(x+w*.17,yy+13*s,maxBar,8*s,4*s,'#DDE3EC');rounded(x+w*.17,yy+13*s,maxBar*(Math.max(0,r[1])/max),8*s,4*s,SK19.accent);
  rounded(x+w*.53,yy+13*s,maxBar,8*s,4*s,'#DDE3EC');rounded(x+w*.53,yy+13*s,maxBar*(Math.max(0,r[2])/max),8*s,4*s,SK19.violet);
 });
 sk19Footer('СТАТИСТИКА МАТЧА','MATCH DATA');
}
function sk19Standings(){
 const s=sk19Scale();sk19Background('LEAGUE TABLE','ТАБЛИЦА ЧЕМПИОНАТА',(value('leagueName')||'ТУРНИР').toUpperCase());
 const rows=value('standingsData').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(x=>x.split(';').map(y=>y.trim()));
 const x=W*.07,y=H*.29,w=W*.86,h=H*.59;sk19Panel(x,y,w,h,'#F2F4F8','#FFFFFF');
 const cols=[.045,.39,.61,.68,.75,.82,.92],heads=['#','КОМАНДА','И','В','Н','П','ОЧКИ'];
 heads.forEach((a,i)=>drawText(a,x+w*cols[i],y+23*s,7*s,'#758296',900,i===1?'left':'center'));
 rows.slice(0,10).forEach((r,i)=>{
  const yy=y+49*s+i*36*s;
  if(i%2===0)rounded(x+11*s,yy-13*s,w-22*s,30*s,4*s,'#E6EAF0');
  const vals=[String(i+1),r[0]||'—',r[1]||'—',r[2]||'—',r[3]||'—',r[4]||'—',r[5]||'—'];
  vals.forEach((v,j)=>drawTextFit(v,x+w*cols[j],yy,j===1?w*.31:40*s,j===1?9*s:8*s,j===0&&i===0?SK19.accent:SK19.ink,j===0?950:850,j===1?'left':'center'));
  if(i===0){ctx.fillStyle=SK19.accent;ctx.fillRect(x+12*s,yy-10*s,3*s,20*s)}
 });
 if(!rows.length)drawText('ДОБАВЬТЕ ТАБЛИЦУ ЧЕМПИОНАТА В РАЗДЕЛЕ «ДАННЫЕ»',W/2,y+h*.52,w*.8,9*s,'#748095',850,'center');
 sk19Footer('ТУРНИРНАЯ ТАБЛИЦА','LEAGUE STANDINGS');
}
function sk19SeasonStats(){
 const s=sk19Scale(),all=Object.values(currentSeasonStats());
 sk19Background('SEASON LEADERS','ЛИДЕРЫ СЕЗОНА',currentSeasonName().toUpperCase());
 const goals=all.slice().sort((a,b)=>(b.goals||0)-(a.goals||0)).filter(p=>(p.goals||0)>0).slice(0,8);
 const assists=all.slice().sort((a,b)=>(b.assists||0)-(a.assists||0)).filter(p=>(p.assists||0)>0).slice(0,8);
 [[goals,W*.07,'БОМБАРДИРЫ','goals',SK19.accent],[assists,W*.515,'ГОЛЕВЫЕ ПЕРЕДАЧИ','assists',SK19.violet]].forEach(([list,x,title,key,color])=>{
  const y=H*.31,w=W*.415,h=H*.55;sk19Panel(x,y,w,h,'#F2F4F8','#FFFFFF');
  drawTextFit(title,x+18*s,y+24*s,w-36*s,9*s,SK19.ink,950,'left');
  list.forEach((p,i)=>{
   const yy=y+69*s+i*43*s;
   if(i%2===0)rounded(x+12*s,yy-12*s,w-24*s,29*s,4*s,'#E6EAF0');
   drawText(String(i+1).padStart(2,'0'),x+26*s,yy,8*s,color,950,'center');
   drawTextFit(p.name,x+52*s,yy-2*s,w*.55,9*s,SK19.ink,900,'left');
   drawTextFit(p.team||'',x+52*s,yy+11*s,w*.55,6.5*s,'#798599',750,'left');
   rounded(x+w-60*s,yy-12*s,38*s,26*s,5*s,color);
   drawText(String(p[key]||0),x+w-41*s,yy+1*s,11*s,'#FFFFFF',950,'center');
  });
  if(!list.length)drawText('ПОКАЗАТЕЛИ ПОКА НЕ ЗАПИСАНЫ',x+w/2,y+h*.5,w-30*s,8*s,'#788498',800,'center');
 });
 sk19Footer('ГОЛЫ · ГОЛЕВЫЕ ПЕРЕДАЧИ','SEASON DATA');
}
function sk19PlayerProfile(){
 const s=sk19Scale(),home=value('playerTeam')!=='away',side=home?'home':'away';
 const name=value('playerName')||'ИМЯ ИГРОКА',number=value('playerNumber')||squadNumber(side,name)||'—';
 const position=value('playerPosition')||'ИГРОВАЯ ПОЗИЦИЯ',team=value(side+'Name')||'КОМАНДА';
 const events=matchEvents.filter(e=>String(e.player||'').trim().toLocaleLowerCase('ru-RU')===name.trim().toLocaleLowerCase('ru-RU'));
 const goals=events.filter(e=>e.type==='ГОЛ').length,assists=matchEvents.filter(e=>String(e.assist||'').trim().toLocaleLowerCase('ru-RU')===name.trim().toLocaleLowerCase('ru-RU')).length;
 sk19Background('PLAYER PROFILE','ИГРОК МАТЧА',team.toUpperCase());
 const x=W*.13,y=H*.30,w=W*.74,h=H*.56;sk19Panel(x,y,w,h,'#F2F4F8','#FFFFFF');
 const photo=imageFromData(savedState.playerPortrait),px=x+w*.07,py=y+h*.12,pw=w*.31,ph=h*.76;
 if(photo){ctx.save();ctx.beginPath();ctx.roundRect(px,py,pw,ph,9*s);ctx.clip();fitImage(photo,px,py,pw,ph,false);ctx.restore()}
 else{rounded(px,py,pw,ph,9*s,'#DDE3EE');drawLogo(side+'Logo',px+(pw-Math.min(pw*.52,110*s))/2,py+ph*.16,Math.min(pw*.52,110*s),team,home?SK19.accent:SK19.violet);drawText(number,px+pw/2,py+ph*.79,30*s,SK19.ink,950,'center')}
 drawTextFit(team.toUpperCase(),x+w*.48,y+h*.25,w*.42,8*s,home?SK19.accent:SK19.violet,900,'left');
 drawTextFit(name.toUpperCase(),x+w*.48,y+h*.42,w*.43,28*s,SK19.ink,950,'left');
 drawTextFit('№ '+number+'  ·  '+position.toUpperCase(),x+w*.48,y+h*.53,w*.43,9*s,'#647189',850,'left');
 const statY=y+h*.68,boxW=w*.19;
 [['ГОЛЫ',goals],['ПЕРЕДАЧИ',assists]].forEach(([label,n],i)=>{
  const xx=x+w*(.48+i*.22);rounded(xx,statY,boxW,62*s,6*s,i? '#E9E7F7':'#E6E9FF');
  drawText(label,xx+boxW/2,statY+17*s,6.5*s,'#6B7590',850,'center');
  drawText(String(n),xx+boxW/2,statY+43*s,20*s,i?SK19.violet:SK19.accent,950,'center');
 });
 sk19Footer(value('leagueName')||'МАТЧ','PLAYER OF THE MATCH');
}
function sk19Event(kind,now){
 const s=sk19Scale();
 const typeMap={goalGraphic:'ГОЛ',substitutionGraphic:'ЗАМЕНА',yellowCardGraphic:'ЖЁЛТАЯ КАРТОЧКА',redCardGraphic:'КРАСНАЯ КАРТОЧКА'};
 const wanted=typeMap[kind],e=latestMatchEvent(wanted)||matchEvents[matchEvents.length-1]||null,side=e?.side||value('eventTeam')||'home';
 sk19Background('MATCH EVENT',wanted||'СОБЫТИЕ МАТЧА',value(side+'Name')||getTeamCode(side));
 const x=W*.14,y=H*.32,w=W*.72,h=H*.54;sk19Panel(x,y,w,h,'#F2F4F8','#FFFFFF');
 const yellow=kind==='yellowCardGraphic',red=kind==='redCardGraphic',color=yellow?'#D6A43C':red?'#D94C60':SK19.accent;
 const eventTitle=wanted||'СОБЫТИЕ МАТЧА';
 if(yellow||red){
  rounded(x+w*.08,y+h*.17,w*.19,h*.65,10*s,color);
  rounded(x+w*.155,y+h*.17,w*.04,h*.65,4*s,'rgba(255,255,255,.16)');
 }else{
  sk19Chip(kind==='goalGraphic'?'GOAL':kind==='substitutionGraphic'?'SUBSTITUTION':'MATCH EVENT',x+w*.08,y+h*.18,w*.28,color);
 }
 drawTextFit(eventTitle,x+w*.35,y+h*.24,w*.56,19*s,SK19.ink,950,'left');
 drawTextFit(e?.player||'ИГРОК НЕ УКАЗАН',x+w*.35,y+h*.45,w*.56,14*s,SK19.ink,900,'left');
 const detail=kind==='substitutionGraphic'?(e?.out?'УХОДИТ · '+e.out:'ЗАМЕНА ИГРОКА'):e?.assist?'ПЕРЕДАЧА · '+e.assist:'КОМАНДА · '+getTeamCode(side);
 drawTextFit(detail,x+w*.35,y+h*.57,w*.56,9*s,'#657187',800,'left');
 sk19Chip('МИНУТА · '+eventMinute(e),x+w*.35,y+h*.72,w*.25,SK19.accent);
 sk19Footer(value('leagueName')||'МАТЧ','LIVE MATCH EVENT');
}
function sk19Penalty(){
 const s=sk19Scale();sk19Background('PENALTY SHOOTOUT','СЕРИЯ ПЕНАЛЬТИ','РЕШАЮЩИЙ МОМЕНТ МАТЧА');
 const x=W*.12,y=H*.32,w=W*.76,h=H*.52;sk19Panel(x,y,w,h,'#F2F4F8','#FFFFFF');
 const logo=Math.min(100*s,h*.38);
 drawLogo('homeLogo',x+w*.12,y+h*.13,logo,value('homeName'),'#7586FF');
 drawLogo('awayLogo',x+w*.76,y+h*.13,logo,value('awayName'),'#A193F1');
 drawTextFit(value('homeName')||'ХОЗЯЕВА',x+w*.25,y+h*.56,w*.28,12*s,SK19.ink,950,'center');
 drawTextFit(value('awayName')||'ГОСТИ',x+w*.75,y+h*.56,w*.28,12*s,SK19.ink,950,'center');
 rounded(W*.405,y+h*.29,W*.19,h*.38,8*s,'#192538');
 drawText(penaltyHome+' : '+penaltyAway,W*.5,y+h*.48,28*s,'#FFFFFF',1000,'center');
 drawText('ТУР '+penaltyRound,W*.5,y+h*.59,8*s,SK19.accent,900,'center');
 sk19Footer('СЕРИЯ ПЕНАЛЬТИ · РЕЗУЛЬТАТ','PENALTY SHOOTOUT');
}
function sk19Stinger(now){
 const p=Math.min(1,Math.max(0,(now-(stinger?.at||now))/280)),alpha=Math.min(1,p*3,(1-p)*3),s=sk19Scale();
 sk19Background('LIVE','ПЕРЕХОД','SKORESTREAM MATCH PRESENTATION');
 ctx.save();ctx.globalAlpha=Math.max(0,alpha);
 rounded(W*.33,H*.40,W*.34,H*.20,9*s,'#F2F4F8');
 drawText('SKORE',W*.5-5*s,H*.50,25*s,SK19.ink,950,'right');
 drawText('STREAM',W*.5+5*s,H*.50,25*s,SK19.accent,950,'left');
 ctx.restore();
 if(p>=1){const next=stinger.next;stinger=null;scene=next;setStatus(stream?'КАМЕРА АКТИВНА':'СТУДИЯ ГОТОВА',!!stream)}
}
/* Replace the old template-fixed coordinate drawings with responsive 16:9 compositions. */
drawMatchday=sk19Matchday;
drawHalftime=function(){sk19ResultScene('halftime')};
drawFulltime=function(){sk19ResultScene('fulltime')};
drawFormationPitch=function(x,y,w,h,side,scale){sk19DrawPitch(x,y,w,h,side)};
drawLineup=function(side){sk19Lineup(side)};
drawTeamLineups=sk19TeamLineups;
drawOfficials=sk19Officials;
drawStats=sk19Stats;
drawStandings=sk19Standings;
drawSeasonStats=sk19SeasonStats;
drawPlayerProfile=sk19PlayerProfile;
drawGraphicsEvent=sk19Event;
drawPenaltyShootout=sk19Penalty;
drawBrandStinger=sk19Stinger;

setupCollapsiblePanels();safeLoad();setupCollapsiblePanels();safeLoad();sceneQueueNormalize();renderSceneQueue();restoreFields();setupTeamEditor();setCanvasProfile();updateScore();updateClock();updateMomentList();updateReplayActionButtons();renderMatchEvents();updatePlayerStatsUI();syncAwayPossession();refreshMediaDevices();setStatus('СТУДИЯ ГОТОВА',false);render(performance.now());


/* SKORESTREAM 0.18 — persistent monitor wall, production state and graceful orientation */
function updateStudioMonitors(){
 const sceneName=graphicSceneLabels[scene]||({live:'КАМЕРА / ЛОКАЛЬНЫЙ ВЫХОД',stinger:'ПЕРЕХОД'}[scene]||String(scene||'').toUpperCase());
 const previewName=graphicSceneLabels[previewScene]||String(previewScene||'').toUpperCase();
 const p=$('programSceneMonitor'),v=$('previewSceneMonitor'),status=$('programMonitorStatus'),feed=$('programFeedStatus');
 if(p)p.textContent=sceneName;
 if(v)v.textContent=previewName;
 if(status){status.textContent=recorder&&recorder.state==='recording'?'RECORDING':scene==='live'?(stream?'CAMERA':'STANDBY'):'ON AIR';status.classList.toggle('is-on-air',scene!=='live')}
 if(feed)feed.textContent=stream?'СИГНАЛ '+(cameraVideo.videoWidth||0)+'×'+(cameraVideo.videoHeight||0):'КАМЕРА НЕ ПОДКЛЮЧЕНА · ЛОКАЛЬНЫЙ ВЫХОД';
 const notice=$('orientationNotice');
 if(notice)notice.hidden=!(broadcastMode&&(window.innerHeight>window.innerWidth));
}
function updateBroadcastOrientation(){
 const portrait=window.innerHeight>window.innerWidth;
 document.body.classList.toggle('portrait-live-fallback',!!broadcastMode&&portrait);
 const notice=$('orientationNotice');if(notice)notice.hidden=!(broadcastMode&&portrait);
}
function drawStudioStandby(now){
 const s=W/1280,meta=getPreparationMeta();drawBackdrop(now);
 ctx.fillStyle='rgba(10,16,27,.56)';ctx.fillRect(0,0,W,H);
 ctx.fillStyle='#7586FF';ctx.fillRect(W*.055,H*.14,4*s,H*.69);
 drawText('SKORESTREAM  /  MATCH BROADCAST',W*.075,H*.18,9*s,'#AEB9D8',900,'left');
 drawTextFit('ПРОГРАММА ГОТОВА',W*.075,H*.30,W*.70,36*s,'#F4F6FB',950,'left');
 drawText('ЛОКАЛЬНЫЙ ВЫХОД · 16:9',W*.075,H*.365,W*.52,10*s,'#AEB9D8',800,'left');
 const y=H*.46,h=H*.31,boxW=W*.34,left=W*.075,right=W*.585;
 rounded(left,y,boxW,h,9*s,'rgba(248,250,255,.97)');rounded(right,y,boxW,h,9*s,'rgba(248,250,255,.97)');
 const logo=Math.min(88*s,H*.18);
 drawLogo('homeLogo',left+(boxW-logo)/2,y+12*s,logo,value('homeName'),'#7586FF');
 drawLogo('awayLogo',right+(boxW-logo)/2,y+12*s,logo,value('awayName'),'#8E81E6');
 drawTextFit(value('homeName')||'ХОЗЯЕВА',left+boxW/2,y+h*.78,boxW*.85,14*s,'#20283A',950,'center');
 drawTextFit(value('awayName')||'ГОСТИ',right+boxW/2,y+h*.78,boxW*.85,14*s,'#20283A',950,'center');
 rounded(W*.455,y+h*.32,W*.09,H*.10,6*s,'#7586FF');drawText('VS',W*.5,y+h*.37,14*s,'#FFFFFF',950,'center');
 const details=[meta.matchDate?new Date(meta.matchDate+'T12:00:00').toLocaleDateString('ru-RU'):'',meta.matchTime||'',meta.matchVenue||''].filter(Boolean).join(' · ');
 drawTextFit((value('leagueName')||'ЧЕМПИОНАТ').toUpperCase(),W*.075,H*.86,W*.84,9*s,'#D9DFED',900,'left');
 drawTextFit(details||'ПОДКЛЮЧИТЕ КАМЕРУ ДЛЯ ВИДЕОСИГНАЛА',W*.075,H*.91,W*.84,8*s,'#AEB9D8',800,'left');
 ctx.save();ctx.fillStyle='#F05265';ctx.beginPath();ctx.arc(W*.91,H*.18,4*s,0,Math.PI*2);ctx.fill();drawText('NO CAMERA',W*.94,H*.18,8*s,'#F3B1BA',900,'right');ctx.restore();
}
window.addEventListener('resize',()=>{updateBroadcastOrientation();updateStudioMonitors()},{passive:true});
window.addEventListener('orientationchange',()=>{setTimeout(()=>{updateBroadcastOrientation();updateStudioMonitors()},120)},{passive:true});
if(screen.orientation&&screen.orientation.addEventListener)screen.orientation.addEventListener('change',()=>{updateBroadcastOrientation();updateStudioMonitors()});
