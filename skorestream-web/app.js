'use strict';
const $=id=>document.getElementById(id);
const canvas=$('outputCanvas'),ctx=canvas.getContext('2d',{alpha:false}),cameraVideo=$('cameraVideo'),replayVideo=$('replayVideo');
let W=1280,H=720;
let stream=null,facing='environment',recorder=null,recordChunks=[],recordStartedAt=0,lastRecording=null;
let scene='live',stinger=null,scoreHome=0,scoreAway=0,clockSeconds=0,clockRunning=false,clockAnchor=0,clockFrame=0;
let eventBanner=null,scorePulse={home:0,away:0},moments=[],queueIndex=0,queuePlaying=false,replayObjectUrl=null,replayStopAt=0,lastDraw=0;
let graphicsEnabled=true,cleanOutput=false,activePeriod='1',installPrompt=null;
function log(message){const row=document.createElement('div');row.className='log-row';const time=document.createElement('span');time.textContent=clockText();const p=document.createElement('p');p.textContent=message;row.append(time,p);$('eventLog').prepend(row);while($('eventLog').children.length>30)$('eventLog').lastElementChild.remove()}
function clockText(){return String(Math.floor(clockSeconds/60)).padStart(2,'0')+':'+String(clockSeconds%60).padStart(2,'0')}
function setStatus(label,live){$('statusText').textContent=label;$('statusLed').classList.toggle('live',!!live);$('programName').textContent=scene==='replay'?'REPLAY':scene==='stinger'?'TRANSITION':'LIVE';$('liveChip').textContent=live?'ON AIR':'STANDBY';$('liveChip').classList.toggle('on',!!live);$('onAirBadge').textContent=live?'ON AIR':'STANDBY';$('onAirBadge').classList.toggle('live',!!live);$('footerState').textContent=stream?'CAMERA CONNECTED':'NO CAMERA SOURCE'}
function getAccent(){return $('skin').value==='red'?'#ff6377':$('skin').value==='blue'?'#5598ff':'#4ce0ca'}
function rounded(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
function drawText(value,x,y,size,color,weight,align){ctx.font=(weight||700)+' '+size+'px system-ui,sans-serif';ctx.fillStyle=color||'#fff';ctx.textAlign=align||'left';ctx.textBaseline='middle';ctx.fillText(String(value),x,y)}
function drawCover(video){if(video.readyState<2)return;const sw=video.videoWidth,sh=video.videoHeight;if(!sw||!sh)return;const scale=Math.max(W/sw,H/sh),dw=sw*scale,dh=sh*scale;ctx.drawImage(video,(W-dw)/2,(H-dh)/2,dw,dh)}
function drawLiveOverlay(now){
 if(!graphicsEnabled||cleanOutput)return;
 const accent=getAccent(),barY=H-170;
 ctx.save();ctx.fillStyle='rgba(4,15,28,.76)';rounded(70,62,340,66,14);ctx.fillStyle=accent;rounded(70,62,7,66,3);
 drawText('SKORE',96,94,25,'#f4f8ff',950);drawText('STREAM',196,94,25,accent,950);
 ctx.fillStyle='rgba(4,15,28,.75)';rounded(W-510,62,440,66,14);drawText($('leagueName').value.toUpperCase().slice(0,38),W-290,88,17,'#f4f8ff',850,'center');drawText(activePeriod==='ET'?'EXTRA TIME':activePeriod==='2'?'SECOND HALF':'FIRST HALF',W-290,111,10,'#9cb6ca',800,'center');
 const grad=ctx.createLinearGradient(0,barY,0,H);grad.addColorStop(0,'rgba(5,17,31,.91)');grad.addColorStop(1,'rgba(3,10,19,.97)');ctx.fillStyle=grad;rounded(70,barY,W-140,128,18);ctx.fillStyle=accent;rounded(70,barY,9,128,4);
 const homeAge=Math.min(1,(now-scorePulse.home)/500),awayAge=Math.min(1,(now-scorePulse.away)/500);
 const homeScale=scorePulse.home?1+Math.max(0,1-homeAge)*.16:1,awayScale=scorePulse.away?1+Math.max(0,1-awayAge)*.16:1;
 ctx.save();ctx.translate(W/2-360,barY+53);ctx.scale(homeScale,homeScale);drawText($('homeName').value.toUpperCase().slice(0,18),0,0,34,'#f4f8ff',900,'center');ctx.restore();
 ctx.save();ctx.translate(W/2+360,barY+53);ctx.scale(awayScale,awayScale);drawText($('awayName').value.toUpperCase().slice(0,18),0,0,34,'#f4f8ff',900,'center');ctx.restore();
 drawText(String(scoreHome).padStart(2,'0'),W/2-125,barY+58,74,'#fff',950,'center');drawText(':',W/2,barY+55,52,accent,800,'center');drawText(String(scoreAway).padStart(2,'0'),W/2+125,barY+58,74,'#fff',950,'center');drawText(clockText(),W/2,barY+106,17,'#9fb6ca',850,'center');drawText('LIVE',W-145,barY+40,13,accent,950,'center');ctx.restore();
 if(eventBanner){const age=now-eventBanner.at,duration=4200;if(age<duration){const entry=Math.min(1,age/380),exit=Math.min(1,(duration-age)/600),alpha=Math.min(entry,exit),y=barY-110-(1-entry)*28;ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle='rgba(4,18,31,.9)';rounded(70,y,W-140,77,13);ctx.fillStyle=eventBanner.color||accent;rounded(70,y,7,77,4);drawText(eventBanner.title,108,y+28,25,'#fff',950);drawText(eventBanner.subtitle,108,y+55,14,'#adc2d5',750);ctx.restore()}else eventBanner=null}
}
function drawStinger(now){
 const p=Math.min(1,(now-stinger.at)/1050),ease=p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;
 ctx.fillStyle='#061321';ctx.fillRect(0,0,W,H);const grad=ctx.createLinearGradient(0,0,W,H);grad.addColorStop(0,'#0c2942');grad.addColorStop(.52,'#103a50');grad.addColorStop(1,'#071323');ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
 for(let i=0;i<7;i++){const x=((i*360+ease*2400)%2600)-350;ctx.fillStyle=i%2?'rgba(75,145,255,.16)':'rgba(76,224,202,.13)';ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+190,0);ctx.lineTo(x-180,H);ctx.lineTo(x-370,H);ctx.closePath();ctx.fill()}
 drawText('SKORE',W/2-125,H/2-18,96,'#f5fbff',1000,'center');drawText('STREAM',W/2+170,H/2-18,96,getAccent(),1000,'center');ctx.fillStyle=getAccent();ctx.globalAlpha=Math.min(1,p*2);ctx.fillRect(W*.34,H*.61,W*.32*ease,5);ctx.globalAlpha=1;drawText(stinger.label||$('leagueName').value.toUpperCase(),W/2,H*.68,22,'#bbd0e2',850,'center');
 if(p>=1){const next=stinger.next;stinger=null;scene=next;setStatus(stream?'КАМЕРА АКТИВНА':'СТУДИЯ ГОТОВА',!!stream)}
}
function render(now){if(!lastDraw||now-lastDraw>=1000/Math.max(15,Number($('fps').value)||30)){lastDraw=now;ctx.fillStyle='#02060b';ctx.fillRect(0,0,W,H);
 if(scene==='stinger'&&stinger)drawStinger(now);
 else if(scene==='replay'&&replayVideo.readyState>=2){drawCover(replayVideo);ctx.fillStyle='rgba(227,53,75,.94)';rounded(70,62,215,58,12);drawText('REPLAY',177,91,24,'#fff',950,'center')}
 else if(stream&&cameraVideo.readyState>=2){drawCover(cameraVideo);drawLiveOverlay(now)}
 else{ctx.fillStyle='#081727';ctx.fillRect(0,0,W,H);ctx.strokeStyle='#19364e';ctx.lineWidth=2;for(let x=0;x<W;x+=120){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}for(let y=0;y<H;y+=120){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}drawText('SKORESTREAM',W/2,H/2-24,62,'#d7e9f8',950,'center');drawText('LIVE PRODUCTION STUDIO',W/2,H/2+40,20,getAccent(),850,'center')}}
 requestAnimationFrame(render)}
function startStinger(next,label){scene='stinger';stinger={at:performance.now(),next:next,label:label||$('leagueName').value.toUpperCase()};$('programName').textContent='TRANSITION';log('Переход: '+(label||next).toUpperCase())}
function setScene(next){scene=next;setStatus(stream?(next==='replay'?'ПОВТОР В ЭФИРЕ':'КАМЕРА АКТИВНА'):'СТУДИЯ ГОТОВА',!!stream)}
function updateScore(){$('homeScore').textContent=String(scoreHome).padStart(2,'0');$('awayScore').textContent=String(scoreAway).padStart(2,'0')}
function updateClock(){if(clockRunning)clockSeconds=clockFrame+Math.floor((performance.now()-clockAnchor)/1000);$('matchClock').textContent=clockText();$('frameClock').textContent=wallClock()}
setInterval(updateClock,200);
function adjustScore(side,delta){if(side==='home'){scoreHome=Math.max(0,Math.min(99,scoreHome+delta));scorePulse.home=performance.now()}else{scoreAway=Math.max(0,Math.min(99,scoreAway+delta));scorePulse.away=performance.now()}updateScore();const name=$(side==='home'?'homeName':'awayName').value;log((delta>0?'Гол: ':'Коррекция счёта: ')+name);if(delta>0)showEvent('ГОЛ',name,getAccent())}
function showEvent(title,subtitle,color){eventBanner={title,subtitle,at:performance.now(),color:color||getAccent()}}
function updateMomentList(){const list=$('replayList');list.replaceChildren();$('replayCount').textContent=moments.length+' MOMENTS';$('saveMomentBtn').disabled=!(recorder&&recorder.state==='recording');$('replayBtn').disabled=!moments.length;$('playQueueBtn').disabled=!moments.length;if(!moments.length){const empty=document.createElement('div');empty.className='empty-list';empty.textContent='Моменты матча появятся здесь после начала записи.';list.append(empty);return}moments.slice().reverse().forEach(m=>{const row=document.createElement('div');row.className='moment-row';const play=document.createElement('button');play.textContent='▶';play.title='Показать повтор';play.onclick=()=>playMoment(m);const label=document.createElement('span');label.textContent=m.label;const time=document.createElement('small');time.textContent=m.clock;row.append(play,label,time);list.append(row)})}
function availableRecording(){return !!(lastRecording||recordChunks.length)}
async function startCamera(){
 const [width,height]=$('resolution').value.split('x').map(Number);
 W=width;H=height;canvas.width=W;canvas.height=H;
 stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:width},height:{ideal:height},frameRate:{ideal:Number($('fps').value)}},audio:{echoCancellation:true,noiseSuppression:true}});
 cameraVideo.srcObject=stream;await cameraVideo.play();$('frameEmpty').style.display='none';
 $('cameraBtn').textContent='ВЫКЛЮЧИТЬ КАМЕРУ';$('flipBtn').disabled=false;$('recordBtn').disabled=false;
 $('cameraInfo').textContent='Источник: '+cameraVideo.videoWidth+'×'+cameraVideo.videoHeight;
 $('sourceResolution').textContent=width+'×'+height;$('fpsMetric').textContent=$('fps').value;
 setStatus('КАМЕРА АКТИВНА',true);log('Камера подключена · выход '+width+'×'+height);
}
function stopCamera(){if(recorder&&recorder.state==='recording'){alert('Сначала останови запись.');return}if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;cameraVideo.srcObject=null;$('frameEmpty').style.display='flex';$('cameraBtn').textContent='ВКЛЮЧИТЬ КАМЕРУ';$('flipBtn').disabled=true;$('recordBtn').disabled=true;$('cameraInfo').textContent='Источник: не подключён';setStatus('СТУДИЯ ГОТОВА',false)}
$('cameraBtn').onclick=async()=>{try{if(stream)stopCamera();else await startCamera()}catch(e){alert('Камера недоступна: '+e.message+' Проверь HTTPS и разрешение браузера.')}};
$('flipBtn').onclick=async()=>{if(!stream)return;if(recorder&&recorder.state==='recording'){alert('Останови запись перед переключением камеры.');return}facing=facing==='environment'?'user':'environment';stream.getTracks().forEach(t=>t.stop());stream=null;cameraVideo.srcObject=null;try{await startCamera()}catch(e){alert('Не удалось переключить камеру: '+e.message)}};
$('homePlus').onclick=()=>adjustScore('home',1);$('homeMinus').onclick=()=>adjustScore('home',-1);$('awayPlus').onclick=()=>adjustScore('away',1);$('awayMinus').onclick=()=>adjustScore('away',-1);
$('clockStart').onclick=()=>{if(clockRunning){clockFrame=clockSeconds;clockRunning=false;$('clockStart').textContent='ПРОДОЛЖИТЬ'}else{clockAnchor=performance.now();clockRunning=true;$('clockStart').textContent='ПАУЗА'}};
$('clockReset').onclick=()=>{clockRunning=false;clockSeconds=0;clockFrame=0;$('clockStart').textContent='СТАРТ';updateClock();log('Таймер сброшен')};
document.querySelectorAll('.period-button').forEach(button=>button.addEventListener('click',()=>{activePeriod=button.dataset.period;document.querySelectorAll('.period-button').forEach(b=>b.classList.toggle('active',b===button));log('Период: '+button.textContent)}));
$('goalEvent').onclick=()=>{showEvent('ГОЛ',$('homeName').value+' / '+$('awayName').value,getAccent());saveMoment('ГОЛ');log('Событие: гол')};
$('yellowEvent').onclick=()=>{showEvent('ЖЁЛТАЯ КАРТОЧКА','DISCIPLINARY EVENT','#ffcf61');saveMoment('ЖЁЛТАЯ КАРТОЧКА');log('Событие: жёлтая карточка')};
$('redEvent').onclick=()=>{showEvent('КРАСНАЯ КАРТОЧКА','DISCIPLINARY EVENT','#ff536c');saveMoment('КРАСНАЯ КАРТОЧКА');log('Событие: красная карточка')};
$('subEvent').onclick=()=>{showEvent('ЗАМЕНА','SUBSTITUTION','#5598ff');saveMoment('ЗАМЕНА');log('Событие: замена')};
$('lowerThirdBtn').onclick=()=>{const v=$('lowerThirdText').value.trim();if(v){showEvent(v,'LIVE UPDATE',getAccent());log('Плашка: '+v)}};
$('graphicsToggle').onclick=()=>{graphicsEnabled=!graphicsEnabled;$('graphicsToggle').textContent='ГРАФИКА: '+(graphicsEnabled?'ON':'OFF');log('Графика '+(graphicsEnabled?'включена':'выключена'))};
$('liveScene').onclick=()=>{setScene('live');document.querySelectorAll('.scene-button').forEach(b=>b.classList.remove('active'));$('liveScene').classList.add('active')};
$('stingerScene').onclick=()=>{startStinger('live','LIVE MATCH');document.querySelectorAll('.scene-button').forEach(b=>b.classList.remove('active'));$('stingerScene').classList.add('active')};
$('hideGraphics').onclick=()=>{cleanOutput=!cleanOutput;document.querySelectorAll('.scene-button').forEach(b=>b.classList.remove('active'));$('hideGraphics').classList.toggle('active',cleanOutput);log(cleanOutput?'Чистый видеосигнал':'Графика возвращена')};
$('showIntroBtn').onclick=()=>startStinger('live','WELCOME TO '+$('leagueName').value.toUpperCase());
$('introAgain').onclick=()=>{$('introScreen').classList.remove('dismissed')};$('clearLog').onclick=()=>$('eventLog').replaceChildren();
function recorderMime(){return ['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||''}
$('recordBtn').onclick=()=>{if(!stream)return;if(recorder&&recorder.state==='recording'){recorder.stop();$('recordBtn').classList.remove('recording');$('recordBtn').innerHTML='<span class="record-dot"></span> REC';return}if(!window.MediaRecorder||!canvas.captureStream){alert('Запись видео не поддерживается этим браузером. Открой SKORESTREAM в актуальном Chrome.');return}recordChunks=[];moments=[];lastRecording=null;recordStartedAt=performance.now();updateMomentList();const output=canvas.captureStream(Number($('fps').value)||30);stream.getAudioTracks().forEach(t=>output.addTrack(t));const mime=recorderMime();try{recorder=new MediaRecorder(output,mime?{mimeType:mime,videoBitsPerSecond:6500000}:undefined)}catch(e){alert('Запись не поддерживается: '+e.message);return}
recorder.ondataavailable=e=>{if(e.data&&e.data.size){recordChunks.push(e.data);$('downloadBtn').disabled=false;$('saveMomentBtn').disabled=false;$('recordInfo').textContent='REC · '+Math.floor((performance.now()-recordStartedAt)/1000)+' СЕК.'}};
recorder.onstop=()=>{lastRecording=new Blob(recordChunks,{type:recorder.mimeType||'video/webm'});$('recordInfo').textContent='Файл готов · '+(lastRecording.size/1048576).toFixed(1)+' МБ';$('recordBtn').disabled=false;$('saveMomentBtn').disabled=!stream;output.getTracks().forEach(t=>t.stop());log('Запись завершена')};
recorder.start(1000);$('recordBtn').classList.add('recording');$('recordBtn').innerHTML='<span class="record-dot"></span> STOP';$('recordInfo').textContent='REC · 00 СЕК.';log('Запись программы начата')};
function saveMoment(label){if(!recorder||recorder.state!=='recording'){log('Для сохранения повтора сначала начни запись');return}moments.push({id:Date.now()+Math.random(),label:label||'ВАЖНЫЙ МОМЕНТ',seconds:(performance.now()-recordStartedAt)/1000,clock:clockText()});updateMomentList();log('Сохранён момент: '+(label||'ВАЖНЫЙ МОМЕНТ'))}
$('saveMomentBtn').onclick=()=>saveMoment('ВАЖНЫЙ МОМЕНТ');
function buildRecordingBlob(){return lastRecording||new Blob(recordChunks,{type:recorder?.mimeType||'video/webm'})}
function playMoment(moment,fromQueue=false){const blob=buildRecordingBlob();if(!blob||blob.size<12000){alert('Недостаточно данных для повтора.');return}if(replayObjectUrl)URL.revokeObjectURL(replayObjectUrl);replayObjectUrl=URL.createObjectURL(blob);replayVideo.src=replayObjectUrl;replayVideo.load();if(!fromQueue)queuePlaying=false;replayVideo.onloadedmetadata=async()=>{const start=Math.max(0,moment.seconds-10),end=Math.min(replayVideo.duration,moment.seconds+5);replayStopAt=end;try{replayVideo.currentTime=start;await replayVideo.play();startStinger('replay','INSTANT REPLAY');setStatus('ПОВТОР В ЭФИРЕ',true)}catch(e){alert('Не удалось воспроизвести повтор: '+e.message)}};replayVideo.ontimeupdate=()=>{if(replayStopAt&&replayVideo.currentTime>=replayStopAt){replayVideo.pause();replayStopAt=0;startStinger('live','BACK TO LIVE');setStatus('КАМЕРА АКТИВНА',!!stream);if(queuePlaying)playNextMoment()}}}
$('replayBtn').onclick=()=>{if(!moments.length){alert('Сначала сохрани момент матча.');return}playMoment(moments[moments.length-1])};
function playNextMoment(){if(queueIndex>=moments.length){queuePlaying=false;return}const m=moments[queueIndex++];setTimeout(()=>playMoment(m,true),1300)}
$('playQueueBtn').onclick=()=>{if(!moments.length)return;queueIndex=0;queuePlaying=true;playNextMoment();log('Подборка: '+moments.length+' моментов')};
$('downloadBtn').onclick=()=>{const blob=buildRecordingBlob();if(!blob||!blob.size){alert('Сначала начни запись.');return}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='skorestream-match.webm';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)};
async function enterStudio(){$('introScreen').classList.add('dismissed');try{if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();if(screen.orientation?.lock)await screen.orientation.lock('landscape')}catch(e){log('Браузер не разрешил автоматическую ориентацию — поверни телефон вручную')}}
$('enterStudio').onclick=enterStudio;
$('fullscreenBtn').onclick=async()=>{try{if(!document.fullscreenElement){await document.documentElement.requestFullscreen();if(screen.orientation?.lock)await screen.orientation.lock('landscape')}else await document.exitFullscreen()}catch(e){log('Полноэкранный режим недоступен в этом браузере')}};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('installBtn').hidden=false});
$('installBtn').onclick=async()=>{if(installPrompt){installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$('installBtn').hidden=true}else alert('Открой меню Chrome и выбери «Добавить на главный экран».')};
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&recorder&&recorder.state==='recording')log('Внимание: браузер свёрнут, Android может приостановить запись')});
async function refreshVideoConfig(){
 if(recorder&&recorder.state==='recording'){alert('Останови запись перед изменением формата видео.');return}
 const [width,height]=$('resolution').value.split('x').map(Number);
 const wasActive=!!stream;
 if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;cameraVideo.srcObject=null}
 W=width;H=height;canvas.width=W;canvas.height=H;
 $('sourceResolution').textContent=width+'×'+height;$('fpsMetric').textContent=$('fps').value;
 if(wasActive){try{await startCamera()}catch(e){alert('Не удалось применить настройки камеры: '+e.message)}}
}
$('resolution').addEventListener('change',refreshVideoConfig);
$('fps').addEventListener('change',refreshVideoConfig);
$('graphicsToggle').textContent='ГРАФИКА: ON';updateScore();updateMomentList();setStatus('СТУДИЯ ГОТОВА',false);render(performance.now());
