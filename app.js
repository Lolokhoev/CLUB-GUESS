(() => {
"use strict";
const $ = id => document.getElementById(id);
const SAVE_KEY = "clubGuessSave_v4";
const OLD_SAVE_KEY = "clubGuessSave_v3";
const THEME_KEY = "clubGuessTheme";
const DEFAULT_SAVE = {
  nickname:"Игрок",best:0,games:0,total:0,history:[],
  daily:{lastCompleted:"",streak:0,bestStreak:0,bestScore:0,completed:0}
};
const DIFFICULTY_SECONDS = { easy:25,normal:15,hard:10 };
const MODE_LABELS = {
  bots:"ПРОТИВ ИИ",
  daily:"ЗАДАНИЕ ДНЯ",
  solo:"ТРЕНИРОВКА",
  teams:"КОМАНДНЫЙ МАТЧ 4×4",
  choice:"ВЫБОР ИЗ 4"
};
const MODE_NAMES = {
  bots:"Против ИИ",
  daily:"Задание дня",
  solo:"Тренировка",
  teams:"Командный 4×4",
  choice:"Варианты ответа"
};
const MANUAL_RUSSIAN = {
  "cristiano ronaldo":["криштиану роналду","роналду","роналдо","криштиану"],
  "lionel messi":["лионель месси","месси"],
  "neymar":["неймар"],
  "luis suarez":["луис суарес","суарес"],
  "kylian mbappe":["килиан мбаппе","мбаппе"],
  "erling haaland":["эрлинг холанд","холанд","хааланд"],
  "mohamed salah":["мохамед салах","салах"],
  "kevin de bruyne":["кевин де брёйне","де брюйне","де брёйне"],
  "vinicius junior":["винисиус жуниор","винисиус"],
  "jude bellingham":["джуд беллингем","беллингем"],
  "lamine yamal":["ламин ямаль","ямаль"],
  "robert lewandowski":["роберт левандовски","левандовски"],
  "sadio mane":["садьо мане","мане"],
  "harry kane":["харри кейн","кейн"],
  "bukayo saka":["букайо сака","сака"],
  "cole palmer":["коул палмер","палмер"],
  "son heung min":["сон хын мин","сон"],
  "virgil van dijk":["вирджил ван дейк","ван дейк"],
  "bruno fernandes":["бруну фернандеш","бруно фернандеш"],
  "luka modric":["лука модрич","модрич"],
  "toni kroos":["тони кроос","кроос"],
  "karim benzema":["карим бензема","бензема"],
  "sergio ramos":["серхио рамос","рамос"],
  "zlatan ibrahimovic":["златан ибрагимович","ибрагимович"],
  "thierry henry":["тьерри анри","анри"],
  "ronaldinho":["роналдиньо"],
  "gareth bale":["гарет бейл","бэйл"],
  "eden hazard":["эдэн азар","азар"],
  "paulo dybala":["пауло дыбала","дыбала"],
  "andriy shevchenko":["андрей шевченко","шевченко"],
  "david beckham":["дэвид бэкхем","бэкхем"],
  "xabi alonso":["чаби алонсо"],
  "sergio aguero":["серхио агуэро","агуэро"],
  "andres iniesta":["андрес иньеста","иньеста"],
  "pedri":["педри"],
  "gavi":["гави"],
  "rodri":["родри"],
  "frank lampard":["фрэнк лэмпард","лэмпард"],
  "steven gerrard":["стивен джеррард","джеррард"],
  "wayne rooney":["уэйн руни","руни"],
  "paul pogba":["поль погба","погба"],
  "sergio busquets":["серхио бускетс","бускетс"],
  "ronaldo nazario":["роналдо назарио","зубастик"],
  "kaka":["кака"],
  "dani alves":["дани алвес","алвес"],
  "carlos tevez":["карлос тевес","тевес"]
};
const EXTRA_RUSSIAN = window.CLUB_GUESS_RU_NAMES || {};

function loadSave() {
  try {
    const current=JSON.parse(localStorage.getItem(SAVE_KEY)||"null");
    if (current && typeof current==="object") {
      const loaded={...DEFAULT_SAVE,...current,history:Array.isArray(current.history)?current.history:[]};
      loaded.daily={...DEFAULT_SAVE.daily,...(current.daily||{})};
      return loaded;
    }
    const old=JSON.parse(localStorage.getItem(OLD_SAVE_KEY)||"null");
    if (old && typeof old==="object") {
      const migrated={...DEFAULT_SAVE,...old,history:Array.isArray(old.history)?old.history:[]};
      migrated.daily={...DEFAULT_SAVE.daily,...(old.daily||{})};
      localStorage.setItem(SAVE_KEY,JSON.stringify(migrated));
      return migrated;
    }
  } catch {}
  return {...DEFAULT_SAVE};
}
let save=loadSave();
let settings={mode:"bots",rounds:10,difficulty:"normal"};
let match=null;
let timerId=null;
let selectedTheme="dark";

function persist() {
  try { localStorage.setItem(SAVE_KEY,JSON.stringify(save)); } catch {}
}
function normalize(value) {
  return String(value||"").toLocaleLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/ё/g,"е")
    .replace(/[^a-zа-я0-9]+/gi," ")
    .trim().replace(/\s+/g," ");
}
function transliterateToRussian(value) {
  const source=normalize(value);
  const pairs=[
    ["shch","щ"],["sch","щ"],["zh","ж"],["kh","х"],["ch","ч"],["sh","ш"],
    ["ts","ц"],["yu","ю"],["ya","я"],["yo","ё"],["jo","йо"],["ye","е"],
    ["ph","ф"],["th","т"],["qu","кв"],["ck","к"],["ee","и"],["oo","у"],
    ["ow","ау"],["ou","ау"],["a","а"],["b","б"],["c","к"],["d","д"],
    ["e","е"],["f","ф"],["g","г"],["h","х"],["i","и"],["j","дж"],
    ["k","к"],["l","л"],["m","м"],["n","н"],["o","о"],["p","п"],
    ["q","к"],["r","р"],["s","с"],["t","т"],["u","у"],["v","в"],
    ["w","в"],["x","кс"],["y","й"],["z","з"]
  ];
  let output="";
  for(let i=0;i<source.length;) {
    if(source[i]===" "){output+=" ";i++;continue;}
    let found=false;
    for(const [from,to] of pairs) {
      if(source.startsWith(from,i)){output+=to;i+=from.length;found=true;break;}
    }
    if(!found){output+=source[i];i++;}
  }
  return output.replace(/\s+/g," ").trim();
}
function titleCase(value) {
  return String(value||"").split(" ").map(part=>part?part[0].toLocaleUpperCase()+part.slice(1):"").join(" ");
}

const data=Array.isArray(window.CLUB_GUESS_DATA)?window.CLUB_GUESS_DATA:[];
const teams=Array.isArray(window.CLUB_GUESS_TEAMS)?window.CLUB_GUESS_TEAMS:[];
const playerSearch=[];
const playerIndex=new Map();
const surnameIndex=new Map();
const ambiguousKeys=new Set();
for(const player of data) {
  const manual=MANUAL_RUSSIAN[normalize(player.name)]||EXTRA_RUSSIAN[normalize(player.name)]||[];
  const generated=transliterateToRussian(player.name);
  player.russianName=manual[0]||titleCase(generated);
  const keys=[player.name,...(player.aliases||[]),generated,player.russianName,...manual]
    .map(normalize).filter(Boolean);
  player.searchFields=[...new Set(keys)];
  for(const key of player.searchFields) {
    if(ambiguousKeys.has(key)) continue;
    if(playerIndex.has(key) && playerIndex.get(key)!==player) {
      playerIndex.delete(key);
      ambiguousKeys.add(key);
    } else {
      playerIndex.set(key,player);
    }
  }
  const nameParts=normalize(player.name).split(" ");
  const surname=nameParts[nameParts.length-1];
  if(surname && surname.length>3) {
    if(!surnameIndex.has(surname)) surnameIndex.set(surname,[]);
    if(!surnameIndex.get(surname).includes(player)) surnameIndex.get(surname).push(player);
  }
  playerSearch.push(player);
}
function resolvePlayer(value) {
  const key=normalize(value);
  if(!key) return null;
  if(playerIndex.has(key)) return playerIndex.get(key);
  const exact=playerSearch.filter(player=>normalize(player.name)===key);
  if(exact.length===1) return exact[0];
  const bySurname=surnameIndex.get(key)||[];
  return bySurname.length===1?bySurname[0]:null;
}
function searchPlayers(value,limit=8) {
  const key=normalize(value);
  if(key.length<2) return [];
  const found=[];
  for(const player of playerSearch) {
    let score=0;
    for(const field of player.searchFields||[]) {
      if(field===key) score=Math.max(score,100);
      else if(field.startsWith(key)) score=Math.max(score,85);
      else if(field.split(" ").some(word=>word.startsWith(key))) score=Math.max(score,65);
      else if(field.includes(key)) score=Math.max(score,35);
    }
    if(score) found.push({player,score});
  }
  found.sort((a,b)=>b.score-a.score || Number(b.player.appearances||0)-Number(a.player.appearances||0) || a.player.name.localeCompare(b.player.name));
  return found.slice(0,limit).map(item=>item.player);
}

const teamsByName=new Map();
teams.forEach(team=>{
  [team.name,team.short,team.code].filter(Boolean).forEach(name=>{
    const key=normalize(name);
    if(key && !teamsByName.has(key)) teamsByName.set(key,team);
  });
});
const TEAM_ALIASES={
  "inter milan":"internazionale","inter":"internazionale",
  "ajax":"ajax amsterdam","porto":"fc porto",
  "athletic bilbao":"athletic club","union berlin":"1 fc union berlin",
  "koln":"fc cologne","1 fc koln":"fc cologne",
  "man city":"manchester city","man united":"manchester united",
  "man utd":"manchester united","psg":"paris saint germain",
  "atletico":"atletico madrid","bayern":"bayern munich"
};
function getTeamByClubName(club) {
  const key=normalize(club);
  if(teamsByName.has(key)) return teamsByName.get(key);
  const alias=TEAM_ALIASES[key];
  return alias?teamsByName.get(alias)||null:null;
}
const allClubs=[...new Set(data.flatMap(player=>Array.isArray(player.clubs)?player.clubs:[]).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
const scorePlayer=(player,displayed)=>window.CLUB_GUESS_RULES.scorePlayer(player.clubs,displayed);
function shuffle(items,random=Math.random) {
  const result=[...items];
  for(let i=result.length-1;i>0;i--) {
    const j=Math.floor(random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}
function dateKey(offset=0) {
  const date=new Date();
  date.setDate(date.getDate()+offset);
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
}
function seededRandom(seed) {
  let state=(Number(seed)>>>0)||1;
  return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
}
function escapeHtml(value) {
  return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function initials(value) {
  const words=String(value||"").replace(/[^a-zA-Zа-яА-Я0-9 ]/g,"").split(/\s+/).filter(Boolean);
  return words.length===1?words[0].slice(0,3).toUpperCase():words.slice(0,2).map(word=>word[0]).join("").toUpperCase();
}
function safeColor(value,fallback="26384f") {
  return /^[0-9a-f]{6}$/i.test(String(value||""))?"#"+value:"#"+fallback;
}
function imageFallbacks(root) {
  if(!root) return;
  root.querySelectorAll("img[data-fallback]").forEach(img=>{
    img.addEventListener("error",()=>{
      img.hidden=true;
      if(img.nextElementSibling) img.nextElementSibling.hidden=false;
    },{once:true});
  });
}
function modeName(mode) { return MODE_NAMES[mode]||"Матч"; }
function difficultyName(difficulty) { return ({easy:"Лёгкая",normal:"Средняя",hard:"Сложная"})[difficulty]||"Средняя"; }
function roundSeconds() { return DIFFICULTY_SECONDS[settings.difficulty]||15; }

function showScreen(screenId) {
  const screens=["homeScreen","playScreen","gameScreen","resultScreen","statsScreen","profileScreen","settingsScreen"];
  screens.forEach(id=>$(id).hidden=id!==screenId);
  document.body.classList.toggle("game-active",screenId==="gameScreen"||screenId==="resultScreen");
  document.querySelectorAll("[data-nav]").forEach(button=>button.classList.toggle("active",button.dataset.nav===screenId));
  window.scrollTo({top:0,behavior:"smooth"});
  if(screenId==="statsScreen") renderStats();
  if(screenId==="profileScreen") renderProfile();
}
function setTheme(theme) {
  selectedTheme=theme==="light"?"light":"dark";
  document.body.dataset.theme=selectedTheme;
  document.documentElement.dataset.theme=selectedTheme;
  try { localStorage.setItem(THEME_KEY,selectedTheme); } catch {}
  const icon=selectedTheme==="dark"?"☼":"☾";
  $("themeTopIcon").textContent=icon;
  document.querySelectorAll("[data-theme-choice]").forEach(button=>button.classList.toggle("selected",button.dataset.themeChoice===selectedTheme));
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta) meta.content=selectedTheme==="dark"?"#101722":"#f4f6f8";
}
function loadTheme() {
  try {
    const saved=localStorage.getItem(THEME_KEY);
    setTheme(saved==="light"?"light":"dark");
  } catch { setTheme("dark"); }
}
function refreshHome() {
  $("profileName").textContent=save.nickname;
  $("avatarLetter").textContent=(save.nickname.trim()[0]||"И").toLocaleUpperCase();
  $("bestScore").textContent=save.best;
  $("gamesPlayed").textContent=save.games;
  $("totalPoints").textContent=save.total;
  const status=window.CLUB_GUESS_DATA_STATUS;
  if(status?.updatedByLeague) {
    const days=Object.values(status.updatedByLeague).filter(Boolean).map(value=>value.slice(0,10)).sort();
    if(days.length) {
      const from=days[0].split("-").reverse().join(".");
      const to=days[days.length-1].split("-").reverse().join(".");
      $("dataUpdatedLabel").textContent=from===to?from:from+"–"+to;
    }
  }
  const daily=save.daily||DEFAULT_SAVE.daily;
  const dailyStatus=$("dailyStatus");
  if(dailyStatus) dailyStatus.textContent=daily.lastCompleted===dateKey()
    ? "Сегодня выполнено · серия "+(daily.streak||0)+" дн."
    : "5 раундов · серия "+(daily.streak||0)+" дн.";
  renderHistory("homeHistory",5);
}
function renderProfile() {
  $("profileNameLarge").textContent=save.nickname;
  $("profileAvatarLarge").textContent=(save.nickname.trim()[0]||"И").toLocaleUpperCase();
  $("nicknameInput").value=save.nickname;
}
function setMode(mode) {
  settings.mode=mode;
  document.querySelectorAll("[data-mode]").forEach(button=>button.classList.toggle("selected",button.dataset.mode===mode));
}
function setRounds(rounds) {
  settings.rounds=[5,10,15].includes(Number(rounds))?Number(rounds):10;
  document.querySelectorAll("[data-rounds]").forEach(button=>button.classList.toggle("on",Number(button.dataset.rounds)===settings.rounds));
}
function setDifficulty(difficulty) {
  settings.difficulty=DIFFICULTY_SECONDS[difficulty]?difficulty:"normal";
  document.querySelectorAll("[data-difficulty]").forEach(button=>button.classList.toggle("on",button.dataset.difficulty===settings.difficulty));
}
function pickClubs(random=Math.random) {
  // Build most rounds around a real career: at least two of the three clubs
  // belong to one eligible player, so 2- and 3-point answers are common.
  const eligible=data.filter(player=>{
    const career=[...new Set((player.clubs||[]).filter(Boolean))];
    return career.length>=2;
  });
  if(!eligible.length) return shuffle(allClubs,random).slice(0,3);
  const featured=eligible[Math.floor(random()*eligible.length)];
  const career=[...new Set((featured.clubs||[]).filter(Boolean))];
  const careerClubs=shuffle(career,random);
  if(careerClubs.length>=3 && random()<0.72) return careerClubs.slice(0,3);
  const matching=careerClubs.slice(0,2);
  const distractors=allClubs.filter(club=>!matching.some(item=>scorePlayer({clubs:[item]},[club]).points>0));
  const extra=shuffle(distractors.length?distractors:allClubs.filter(club=>!matching.includes(club)),random)[0];
  return shuffle([...matching,extra].filter(Boolean),random).slice(0,3);
}
function clubTile(club,index) {
  const team=getTeamByClubName(club);
  const logo=team?.logo||"";
  const color=safeColor(team?.color,"2d425c");
  let emblem=logo
    ? '<img class="club-logo" data-fallback src="'+escapeHtml(logo)+'" alt="" loading="eager"><span class="club-badge" hidden>'+escapeHtml(initials(club))+'</span>'
    : '<span class="club-badge">'+escapeHtml(initials(club))+'</span>';
  return '<article class="club" style="--club-color:'+color+'"><span class="club-index">КЛУБ 0'+(index+1)+'</span><span class="club-emblem">'+emblem+'</span><b class="club-name">'+escapeHtml(club)+'</b></article>';
}
function positionRu(position) {
  return ({Goalkeeper:"Вратарь",Defender:"Защитник",Midfielder:"Полузащитник",Forward:"Нападающий"})[position]||position||"";
}
function suggestionMarkup(player,index) {
  const team=getTeamByClubName(player.currentClub||"");
  const logo=player.currentClubLogo||team?.logo||"";
  const emblem=logo
    ? '<img data-fallback src="'+escapeHtml(logo)+'" alt="" loading="lazy"><span class="suggestion-fallback" hidden>'+escapeHtml(initials(player.currentClub||""))+'</span>'
    : '<span class="suggestion-fallback">'+escapeHtml(initials(player.currentClub||""))+'</span>';
  const detail=[player.currentClub,positionRu(player.position)].filter(Boolean).join(" · ")||"Футболист";
  return '<button type="button" class="player-suggestion" data-player-index="'+index+'"><span class="suggestion-emblem">'+emblem+'</span><span class="suggestion-copy"><strong>'+escapeHtml(player.russianName||player.name)+'</strong><small>'+escapeHtml(player.name)+' · '+escapeHtml(detail)+'</small></span><span class="suggestion-arrow">↗</span></button>';
}
function showSuggestions(query) {
  const panel=$("playerSuggestions");
  if(!match||match.ended||match.answerSubmitted||settings.mode==="choice"||normalize(query).length<2) {
    panel.hidden=true;
    panel.innerHTML="";
    return;
  }
  const found=searchPlayers(query,8);
  if(!found.length) {
    panel.innerHTML='<div class="suggestion-empty">Ничего не найдено. Попробуй другую часть имени.</div>';
    panel.hidden=false;
    return;
  }
  panel.innerHTML=found.map(player=>suggestionMarkup(player,data.indexOf(player))).join("");
  panel.hidden=false;
  imageFallbacks(panel);
}
function buildChoiceOptions() {
  const valid=data.filter(player=>scorePlayer(player,match.clubs).points>0);
  const invalid=data.filter(player=>scorePlayer(player,match.clubs).points===0);
  if(!valid.length||invalid.length<3) {
    $("choicePrompt").textContent="Не удалось подготовить варианты. Попробуй следующий раунд.";
    $("choiceOptions").innerHTML="";
    return;
  }
  const random=match.random||Math.random;
  const correct=valid[Math.floor(random()*valid.length)];
  match.choiceCorrectPlayer=correct;
  match.hintPlayer=correct;
  const choices=shuffle([correct,...shuffle(invalid,random).slice(0,3)],random);
  $("choicePrompt").textContent="Выбери одного футболиста, который выступал хотя бы за один из показанных клубов.";
  $("choiceOptions").innerHTML=choices.map((player,index)=>
    '<button type="button" class="choice-player" data-choice-index="'+data.indexOf(player)+'"><span class="choice-player-number">0'+(index+1)+'</span><span class="choice-player-name">'+escapeHtml(player.russianName||player.name)+'</span><small>'+escapeHtml(player.name+' · '+positionRu(player.position))+'</small></button>'
  ).join("");
}
function startMatch() {
  if(data.length<10||allClubs.length<3) {
    alert("Не удалось загрузить базу игроков. Обнови приложение.");
    return;
  }
  stopTimer();
  let bots=[];
  if(settings.mode==="bots") {
    bots=[
      {name:"GoalMachine",initial:"G",score:0,level:settings.difficulty},
      {name:"TikiTaka",initial:"T",score:0,level:settings.difficulty},
      {name:"Counter",initial:"C",score:0,level:settings.difficulty}
    ];
  } else if(settings.mode==="teams") {
    bots=[
      {name:"Партнёр 1",initial:"П",team:"home",score:0,level:settings.difficulty},
      {name:"Партнёр 2",initial:"П",team:"home",score:0,level:settings.difficulty},
      {name:"Партнёр 3",initial:"П",team:"home",score:0,level:settings.difficulty},
      {name:"Соперник 1",initial:"С",team:"away",score:0,level:settings.difficulty},
      {name:"Соперник 2",initial:"С",team:"away",score:0,level:settings.difficulty},
      {name:"Соперник 3",initial:"С",team:"away",score:0,level:settings.difficulty},
      {name:"Соперник 4",initial:"С",team:"away",score:0,level:settings.difficulty}
    ];
  }
  match={
    round:1,totalRounds:settings.rounds,seconds:roundSeconds(),roundDuration:roundSeconds(),
    me:0,bots,clubs:[],ended:false,answerSubmitted:false,answerPlayer:null,
    answerCorrect:false,answerPoints:0,answerMatches:[],choiceCorrectPlayer:null,
    correctAnswers:0,totalAnswers:0,wrongGuesses:0,guessedPlayers:new Set(),
    hintsUsed:0,usedHints:[false,false,false],hintPlayer:null,
    random:settings.mode==="daily"?seededRandom(Number(dateKey().replace(/-/g,""))):Math.random,
    dailyDate:settings.mode==="daily"?dateKey():""
  };
  $("modeTag").textContent=MODE_LABELS[settings.mode]||MODE_LABELS.bots;
  showScreen("gameScreen");
  beginRound();
}
function beginRound() {
  stopTimer();
  match.seconds=roundSeconds();
  match.roundDuration=match.seconds;
  match.clubs=pickClubs(match.random||Math.random);
  match.ended=false;
  match.answerSubmitted=false;
  match.answerPlayer=null;
  match.answerCorrect=false;
  match.answerPoints=0;
  match.answerMatches=[];
  match.choiceCorrectPlayer=null;
  match.hintsUsed=0;
  match.usedHints=[false,false,false];
  match.wrongGuesses=0;
  match.guessedPlayers=new Set();
  match.hintPlayer=null;
  $("roundNumber").textContent="РАУНД "+match.round+" / "+match.totalRounds;
  $("attemptStatus").textContent="Попыток: 0";
  $("timerValue").textContent=String(match.roundDuration);
  $("timer").classList.remove("warning");
  $("progressBar").style.width=((match.round-1)/match.totalRounds*100)+"%";
  $("clubs").innerHTML=match.clubs.map(clubTile).join("");
  imageFallbacks($("clubs"));
  $("answerInput").value="";
  $("answerInput").disabled=false;
  $("answerButton").disabled=false;
  $("nextButton").disabled=true;
  $("nextButton").textContent=match.round===match.totalRounds?"Завершить матч →":"Следующий раунд →";
  $("feedback").className="feedback";
  $("answerPanel").classList.remove("answer-correct");
  $("feedback").textContent="Пробуй угадать. Ошибки не отнимают очки — время продолжает идти.";
  $("answerReveal").hidden=true;
  $("answerReveal").textContent="";
  $("hintOutput").hidden=true;
  $("hintOutput").textContent="";
  document.querySelectorAll("[data-hint]").forEach(button=>{button.disabled=false;button.classList.remove("used");});
  $("playerSuggestions").hidden=true;
  $("playerSuggestions").innerHTML="";
  $("freeAnswerPanel").hidden=settings.mode==="choice";
  $("choicePanel").hidden=settings.mode!=="choice";
  if(settings.mode==="choice") buildChoiceOptions();
  $("roundHint").textContent="Подсказки снижают награду на 1 очко каждая.";
  $("leaderStatus").textContent="ОЖИДАЕТ ОТВЕТ";
  if(!match.hintPlayer) match.hintPlayer=findExampleAnswer()?.player||null;
  renderScoreboard();
  startTimer();
  if(settings.mode!=="choice") $("answerInput").focus({preventScroll:true});
}
function startTimer() {
  stopTimer();
  timerId=window.setInterval(()=>{
    if(!match||match.ended||match.answerSubmitted) return;
    match.seconds-=1;
    $("timerValue").textContent=String(Math.max(0,match.seconds));
    const elapsed=match.roundDuration-match.seconds;
    $("progressBar").style.width=((match.round-1+elapsed/match.roundDuration)/match.totalRounds*100)+"%";
    if(match.seconds<=5) $("timer").classList.add("warning");
    if(match.seconds<=0) endRound(true);
  },1000);
}
function stopTimer() {
  if(timerId!==null) {
    clearInterval(timerId);
    timerId=null;
  }
}
function lockAnswerControls() {
  $("answerInput").disabled=true;
  $("answerButton").disabled=true;
  $("playerSuggestions").hidden=true;
  $("playerSuggestions").innerHTML="";
  document.querySelectorAll(".choice-player").forEach(button=>button.disabled=true);
  document.querySelectorAll(".hint-button").forEach(button=>button.disabled=true);
}
function revealHint(index) {
  if(!match||match.ended||match.answerSubmitted||!Number.isInteger(index)||index<0||index>2||match.usedHints[index]) return;
  const player=match.hintPlayer||findExampleAnswer()?.player;
  if(!player) return;
  const full=String(player.russianName||player.name||"").trim();
  const parts=full.split(/\s+/).filter(Boolean);
  const clean=part=>part.replace(/[^a-zа-яё0-9]/gi,"");
  let message="";
  if(index===0) {
    const first=clean(parts[0]||full);
    message=first?"Имя начинается на «"+first[0].toLocaleUpperCase()+"».":"Имя игрока указано в одном слове.";
  } else if(index===1) {
    if(parts.length>1) {
      const surname=clean(parts[parts.length-1]);
      message=surname?"Фамилия начинается на «"+surname[0].toLocaleUpperCase()+"».":"Не удалось определить первую букву фамилии.";
    } else {
      message="В записи этого игрока указано одно имя без фамилии.";
    }
  } else {
    const lengths=parts.map(clean).map(part=>part.length);
    message=lengths.length>1
      ?"Длина имени и фамилии: "+lengths[0]+" + "+lengths[lengths.length-1]+" букв."
      :"В имени игрока "+(lengths[0]||clean(full).length)+" букв.";
  }
  match.usedHints[index]=true;
  match.hintsUsed=Math.min(3,Number(match.hintsUsed||0)+1);
  const output=$("hintOutput");
  output.hidden=false;
  output.textContent=message+" Минус "+match.hintsUsed+" очк. к награде.";
  const button=document.querySelector('[data-hint="'+index+'"]');
  if(button){button.disabled=true;button.classList.add("used");}
  const possible=match.hintPlayer?scorePlayer(match.hintPlayer,match.clubs).points:3;
  const remaining=Math.max(0,possible-match.hintsUsed);
  $("roundHint").textContent="Подсказок: "+match.hintsUsed+". За этого игрока теперь до "+remaining+" "+pointsWord(remaining)+".";
}
function careerInfoMarkup(player,matches=[]) {
  const career=Array.isArray(player?.clubs)?player.clubs:[];
  const matched=new Set((matches||[]).map(window.CLUB_GUESS_RULES.normalizeClub));
  const chips=career.slice(0,12).map(club=>
    '<span class="career-chip '+(matched.has(window.CLUB_GUESS_RULES.normalizeClub(club))?"matched":"")+'">'+escapeHtml(club)+'</span>'
  ).join("");
  return career.length?'<div class="career-info"><b>Клубы, указанные в базе</b><div class="career-chips">'+chips+'</div></div>':"";
}
function setAnswerFeedback(player,correct,points,matches,basePoints=points,hints=0) {
  const name=player?.russianName||player?.name||"Игрок";
  if(correct) {
    $("answerPanel").classList.remove("answer-correct");
    void $("answerPanel").offsetWidth;
    $("answerPanel").classList.add("answer-correct");
    const hintNote=hints?" С учётом "+hints+" подсказок.":"";
    $("feedback").className="feedback good";
    $("feedback").textContent="Верно! "+name+" представлял "+basePoints+" из 3 клубов."+hintNote+" Начислено "+points+" "+pointsWord(points)+".";
    $("answerReveal").innerHTML="<b>"+escapeHtml(name)+"</b> — совпали: "+matches.map(escapeHtml).join(", ")+".";
    $("answerReveal").innerHTML+=careerInfoMarkup(player,matches);
    if(points===0&&basePoints>0) $("answerReveal").innerHTML+='<p class="hint-zero-note">Ответ верный, но подсказки полностью снизили награду.</p>';
    $("answerReveal").hidden=false;
  } else {
    $("feedback").className="feedback bad";
    $("feedback").textContent="Неверно. "+name+" не выступал ни за один из трёх показанных клубов.";
    const solution=findExampleAnswer();
    $("answerReveal").innerHTML=solution
      ? "Подходящий ответ: <b>"+escapeHtml(solution.player.russianName||solution.player.name)+"</b> — "+solution.points+" "+pointsWord(solution.points)+"."+careerInfoMarkup(solution.player,solution.matches)
      : "В базе нет другого подтверждённого ответа для этой комбинации клубов.";
    $("answerReveal").hidden=false;
  }
}
function submitAnswer(event,selectedPlayer=null) {
  if(event) event.preventDefault();
  if(!match||match.ended||match.answerSubmitted) return;
  const raw=$("answerInput").value.trim();
  if(!selectedPlayer&&!raw) return;
  let player=selectedPlayer||resolvePlayer(raw);
  if(!player&&raw) {
    const candidates=searchPlayers(raw,2);
    if(candidates.length===1) player=candidates[0];
  }
  if(!player) {
    $("feedback").className="feedback bad";
    $("feedback").textContent="Не нашёл такого игрока. Выбери имя из списка подсказок.";
    showSuggestions(raw);
    $("answerInput").select();
    return;
  }
  const key=normalize(player.name);
  if(match.guessedPlayers.has(key)) {
    $("feedback").className="feedback";
    $("feedback").textContent="Ты уже пробовал этого игрока. Назови другого.";
    $("answerInput").value="";
    $("playerSuggestions").hidden=true;
    $("answerInput").focus({preventScroll:true});
    return;
  }
  match.guessedPlayers.add(key);
  const result=window.CLUB_GUESS_RULES.submitGuess(match,player.clubs,match.clubs);
  if(!result.accepted) return;
  match.totalAnswers+=1;
  $("attemptStatus").textContent="Попыток: "+match.totalAnswers;
  $("answerInput").value="";
  $("playerSuggestions").hidden=true;
  $("playerSuggestions").innerHTML="";
  if(!result.correct) {
    $("feedback").className="feedback bad";
    $("feedback").textContent="Не угадал. Попробуй ещё — время ещё есть.";
    $("answerReveal").hidden=true;
    $("roundHint").textContent="Ошибочных ответов: "+match.wrongGuesses+". Очки не теряются.";
    $("leaderStatus").textContent="ЕСТЬ ЕЩЁ ПОПЫТКИ";
    $("answerInput").focus({preventScroll:true});
    renderScoreboard();
    const wrap=document.querySelector(".input-wrap");
    if(wrap){wrap.classList.remove("wrong-shake");void wrap.offsetWidth;wrap.classList.add("wrong-shake");}
    return;
  }
  match.answerPlayer=player.name;
  match.answerCorrect=true;
  match.answerPoints=result.points;
  match.answerMatches=result.matches;
  match.correctAnswers+=1;
  if(result.points>0) match.me+=result.points;
  setAnswerFeedback(player,true,result.points,result.matches,result.basePoints,result.hintsUsed);
  lockAnswerControls();
  $("leaderStatus").textContent="ВЕРНО · +"+result.points;
  $("roundHint").textContent="Правильно! Следующий раунд начнётся автоматически.";
  $("nextButton").disabled=false;
  $("nextButton").textContent="Дальше сейчас →";
  renderScoreboard();
  endRound(false,true);
}
function submitChoice(player,button=null) {
  if(!match||match.ended||match.answerSubmitted||!player) return;
  const key=normalize(player.name);
  if(match.guessedPlayers.has(key)) return;
  match.guessedPlayers.add(key);
  const result=window.CLUB_GUESS_RULES.submitGuess(match,player.clubs,match.clubs);
  if(!result.accepted) return;
  match.totalAnswers+=1;
  $("attemptStatus").textContent="Попыток: "+match.totalAnswers;
  if(!result.correct) {
    if(button) {
      button.disabled=true;
      button.classList.add("incorrect","wrong-shake");
    }
    $("feedback").className="feedback bad";
    $("feedback").textContent="Не тот игрок. Выбери другой вариант — время ещё идёт.";
    $("answerReveal").hidden=true;
    $("roundHint").textContent="Ошибочных ответов: "+match.wrongGuesses+". Попытки продолжаются.";
    $("leaderStatus").textContent="ЕСТЬ ЕЩЁ ПОПЫТКИ";
    renderScoreboard();
    return;
  }
  match.answerPlayer=player.name;
  match.answerCorrect=true;
  match.answerPoints=result.points;
  match.answerMatches=result.matches;
  match.correctAnswers+=1;
  if(result.points>0) match.me+=result.points;
  setAnswerFeedback(player,true,result.points,result.matches,result.basePoints,result.hintsUsed);
  document.querySelectorAll(".choice-player").forEach(candidateButton=>{
    candidateButton.disabled=true;
    const candidate=data[Number(candidateButton.dataset.choiceIndex)];
    if(candidate===player) candidateButton.classList.add("correct");
  });
  $("leaderStatus").textContent="ВЕРНО · +"+result.points;
  $("roundHint").textContent="Правильно! Следующий раунд начнётся автоматически.";
  $("nextButton").disabled=false;
  $("nextButton").textContent="Дальше сейчас →";
  renderScoreboard();
  endRound(false,true);
}
function findExampleAnswer() {
  let best=null;
  for(const player of data) {
    const result=scorePlayer(player,match.clubs);
    if(result.points>0&&(!best||result.points>best.points)) best={player,points:result.points,matches:result.matches};
    if(best?.points===3) break;
  }
  return best;
}
function pointsWord(number) {
  return number===1?"очко":number>=2&&number<=4?"очка":"очков";
}
function settleBots() {
  if(!match.bots.length) return;
  const candidates=data.map(player=>({player,points:scorePlayer(player,match.clubs).points})).filter(item=>item.points>0);
  const chance=({easy:.43,normal:.66,hard:.84})[settings.difficulty]||.66;
  match.bots.forEach(bot=>{
    if(Math.random()>chance||!candidates.length) return;
    let pool=candidates;
    if(bot.level==="easy") pool=candidates.filter(item=>item.points===1);
    else if(bot.level==="hard") pool=candidates.filter(item=>item.points>=2);
    if(!pool.length) pool=candidates;
    const selected=pool[Math.floor(Math.random()*pool.length)];
    bot.score+=selected.points;
  });
}
function scheduleAutoAdvance(delay=1100) {
  if(!match) return;
  const activeMatch=match;
  window.setTimeout(()=>{
    if(match===activeMatch&&match.ended&&!match.finished) nextRound();
  },delay);
}
function endRound(timeout=false,fromAnswer=false) {
  if(!match||match.ended) return;
  match.ended=true;
  stopTimer();
  settleBots();
  lockAnswerControls();
  $("nextButton").disabled=false;
  $("nextButton").textContent="Продолжить →";
  $("leaderStatus").textContent="РАУНД ЗАВЕРШЁН";
  if(timeout&&!match.answerSubmitted) {
    const solution=settings.mode==="choice"?match.choiceCorrectPlayer:null;
    const example=solution?{player:solution,points:scorePlayer(solution,match.clubs).points}:findExampleAnswer();
    $("feedback").className="feedback";
    $("feedback").textContent="Время вышло. Раунд завершён.";
    $("answerReveal").innerHTML=example
      ? "Например, подходил <b>"+escapeHtml(example.player.russianName||example.player.name)+"</b> — "+example.points+" "+pointsWord(example.points)+"."
      : "Для этой комбинации пока нет подходящего игрока в базе.";
    $("answerReveal").hidden=false;
    $("roundHint").textContent="Время закончилось. Ошибок: "+match.wrongGuesses+". Следующий раунд начнётся автоматически.";
  } else if(!match.answerSubmitted) {
    $("feedback").textContent="Раунд завершён.";
  }
  $("progressBar").style.width=((match.round/match.totalRounds)*100)+"%";
  renderScoreboard();
  if(timeout||fromAnswer) scheduleAutoAdvance(timeout?1800:1100);
}
function renderScoreboard() {
  if(!match) return;
  if(settings.mode==="teams") {
    const home=match.me+match.bots.filter(bot=>bot.team==="home").reduce((sum,bot)=>sum+bot.score,0);
    const away=match.bots.filter(bot=>bot.team==="away").reduce((sum,bot)=>sum+bot.score,0);
    $("scoreRows").innerHTML=
      '<div class="score-row me"><span class="score-avatar">4×4</span><span class="score-name">ТВОЯ КОМАНДА<small>Ты + 3 партнёра</small></span><strong class="score-points">'+home+'</strong></div>'+
      '<div class="score-row"><span class="score-avatar">AI</span><span class="score-name">СОПЕРНИКИ<small>4 виртуальных игрока</small></span><strong class="score-points">'+away+'</strong></div>';
    return;
  }
  if(settings.mode==="choice"||settings.mode==="solo"||settings.mode==="daily") {
    $("scoreRows").innerHTML=
      '<div class="score-row me"><span class="score-avatar">'+escapeHtml((save.nickname[0]||"И").toUpperCase())+'</span><span class="score-name">'+escapeHtml(save.nickname)+'<small>'+(match.answerSubmitted?(match.answerCorrect?"Верный ответ":"Попытка использована"):"Ожидает ответ")+'</small></span><strong class="score-points">'+match.me+'</strong></div>';
    return;
  }
  const players=[{name:save.nickname,score:match.me,initial:(save.nickname[0]||"И").toUpperCase(),me:true},...match.bots].sort((a,b)=>b.score-a.score);
  $("scoreRows").innerHTML=players.map(player=>
    '<div class="score-row '+(player.me?"me":"")+'"><span class="score-avatar">'+escapeHtml(player.initial)+'</span><span class="score-name">'+escapeHtml(player.name)+(player.me?" · ты":"")+'</span><strong class="score-points">'+player.score+'</strong></div>'
  ).join("");
}
function nextRound() {
  if(!match||!match.ended||match.finished) return;
  if(match.round>=match.totalRounds) {
    finishMatch();
    return;
  }
  match.round+=1;
  beginRound();
}
function finishMatch() {
  if(!match||match.finished) return;
  match.finished=true;
  stopTimer();
  let ranking=[];
  let teamResult=null;
  if(settings.mode==="teams") {
    const homeScore=match.me+match.bots.filter(bot=>bot.team==="home").reduce((sum,bot)=>sum+bot.score,0);
    const awayScore=match.bots.filter(bot=>bot.team==="away").reduce((sum,bot)=>sum+bot.score,0);
    teamResult={homeScore,awayScore};
    ranking=[
      {name:"ТВОЯ КОМАНДА · 4 ИГРОКА",score:homeScore,me:true},
      {name:"КОМАНДА СОПЕРНИКОВ · 4 ИГРОКА",score:awayScore,me:false}
    ].sort((a,b)=>b.score-a.score);
  } else if(settings.mode==="choice"||settings.mode==="solo"||settings.mode==="daily") {
    ranking=[{name:save.nickname,score:match.me,me:true}];
  } else {
    ranking=[{name:save.nickname,score:match.me,me:true},...match.bots.map(bot=>({name:bot.name,score:bot.score}))].sort((a,b)=>b.score-a.score);
  }
  save.games+=1;
  save.total+=match.me;
  save.best=Math.max(save.best,match.me);
  const summary={
    id:Date.now(),
    date:new Date().toISOString(),
    points:match.me,
    rounds:match.totalRounds,
    mode:settings.mode,
    difficulty:settings.difficulty,
    correct:match.correctAnswers
  };
  save.history.unshift(summary);
  save.history=save.history.slice(0,50);
  if(settings.mode==="daily") {
    const today=dateKey();
    if(save.daily.lastCompleted!==today) {
      save.daily.streak=save.daily.lastCompleted===dateKey(-1)?Number(save.daily.streak||0)+1:1;
      save.daily.lastCompleted=today;
      save.daily.completed=Number(save.daily.completed||0)+1;
    }
    save.daily.bestStreak=Math.max(Number(save.daily.bestStreak||0),Number(save.daily.streak||0));
    save.daily.bestScore=Math.max(Number(save.daily.bestScore||0),match.me);
  }
  persist();
  refreshHome();
  renderStats();
  $("finalScore").textContent=match.me;
  const place=ranking.findIndex(player=>player.me)+1;
  if(settings.mode==="teams"&&teamResult) {
    $("resultTitle").textContent=teamResult.homeScore>teamResult.awayScore?"Командная победа!":teamResult.homeScore===teamResult.awayScore?"Ничья!":"Команда уступила";
    $("resultSubtitle").textContent="Счёт команд: "+teamResult.homeScore+" : "+teamResult.awayScore+". Твой личный результат — "+match.me+".";
  } else if(settings.mode==="solo") {
    $("resultTitle").textContent="Тренировка завершена";
    $("resultSubtitle").textContent=match.correctAnswers+" верных ответов из "+match.totalRounds+".";
  } else if(settings.mode==="daily") {
    $("resultTitle").textContent="Задание дня выполнено";
    $("resultSubtitle").textContent="Верных ответов: "+match.correctAnswers+" из "+match.totalRounds+". Серия: "+(save.daily.streak||0)+" дн.";
  } else if(settings.mode==="choice") {
    $("resultTitle").textContent="Матч завершён";
    $("resultSubtitle").textContent=match.correctAnswers+" верных ответов из "+match.totalRounds+".";
  } else {
    $("resultTitle").textContent=place===1?"Ты выиграл матч!":"Матч завершён";
    $("resultSubtitle").textContent="Твоё место: "+place+" из "+ranking.length+".";
  }
  $("finalTable").innerHTML=ranking.map((player,index)=>
    '<div class="final-line '+(player.me?"winner":"")+'"><span class="place">'+(index+1)+'</span><span class="who">'+escapeHtml(player.name)+(player.me&&settings.mode!=="teams"?" · ты":"")+'</span><strong>'+player.score+'</strong></div>'
  ).join("");
  showScreen("resultScreen");
}
function formatDate(value) {
  try {
    return new Intl.DateTimeFormat("ru-RU",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"}).format(new Date(value));
  } catch { return ""; }
}
function historyRow(item) {
  const icon=({bots:"⚔",solo:"◎",teams:"♟",choice:"▦"})[item.mode]||"⚽";
  return '<article class="history-row"><span class="history-mode-icon">'+icon+'</span><div class="history-row-main"><b>'+escapeHtml(modeName(item.mode))+'</b><small>'+escapeHtml(formatDate(item.date))+' · '+escapeHtml(difficultyName(item.difficulty))+' · '+item.rounds+' раундов</small></div><div class="history-points">'+item.points+'<small>очков</small></div></article>';
}
function renderHistory(containerId,limit=0) {
  const container=$(containerId);
  if(!container) return;
  const rows=Array.isArray(save.history)?save.history:[];
  const visible=limit?rows.slice(0,limit):rows;
  container.innerHTML=visible.length?visible.map(historyRow).join(""):'<div class="empty-state">Здесь появятся результаты твоих матчей.</div>';
}
function renderStats() {
  $("bestScoreStats").textContent=save.best;
  $("gamesPlayedStats").textContent=save.games;
  $("totalPointsStats").textContent=save.total;
  $("dailyStreak").textContent=save.daily.streak||0;
  $("dailyBestStreak").textContent=save.daily.bestStreak||0;
  $("dailyBestScore").textContent=save.daily.bestScore||0;
  $("dailyCompleted").textContent=save.daily.completed||0;
  renderHistory("statsHistory");
}
function startDailyChallenge() {
  settings.mode="daily";
  settings.rounds=5;
  settings.difficulty="normal";
  startMatch();
}
function saveProfile(event) {
  if(event) event.preventDefault();
  const nickname=$("nicknameInput").value.trim().replace(/\s+/g," ");
  if(nickname.length<2) {
    $("nicknameInput").setCustomValidity("Никнейм должен содержать минимум 2 символа.");
    $("nicknameInput").reportValidity();
    return;
  }
  $("nicknameInput").setCustomValidity("");
  save.nickname=nickname.slice(0,18);
  persist();
  refreshHome();
  renderProfile();
  if(match) renderScoreboard();
  $("saveProfile").textContent="Сохранено ✓";
  window.setTimeout(()=>{if($("saveProfile")) $("saveProfile").innerHTML='Сохранить профиль <span>→</span>';},1300);
}
function clearHistory() {
  if(!save.history.length) return;
  if(!confirm("Очистить историю сыгранных матчей? Общая статистика останется.")) return;
  save.history=[];
  persist();
  renderStats();
  renderHistory("homeHistory",5);
}
function resetStatistics() {
  if(!confirm("Сбросить все матчи, очки и личный рекорд на этом устройстве?")) return;
  save={...DEFAULT_SAVE,nickname:save.nickname};
  persist();
  refreshHome();
  renderStats();
}
function leaveGame() {
  if(!match) {showScreen("homeScreen");return;}
  if(confirm("Выйти из матча? Незавершённый результат не сохранится.")) {
    stopTimer();
    match=null;
    showScreen("homeScreen");
  }
}

$("startButton").addEventListener("click",()=>{if(settings.mode==="daily") settings.mode="bots";startMatch();});
$("dailyButton").addEventListener("click",startDailyChallenge);
document.querySelectorAll("[data-hint]").forEach(button=>button.addEventListener("click",()=>revealHint(Number(button.dataset.hint))));
$("launchMatchButton").addEventListener("click",startMatch);
$("openPlayButton").addEventListener("click",()=>showScreen("playScreen"));
$("homeBrand").addEventListener("click",()=>showScreen("homeScreen"));
$("profileButton").addEventListener("click",()=>showScreen("profileScreen"));
$("themeToggleTop").addEventListener("click",()=>setTheme(selectedTheme==="dark"?"light":"dark"));
document.querySelectorAll("[data-nav]").forEach(button=>button.addEventListener("click",()=>showScreen(button.dataset.nav)));
document.querySelectorAll("[data-mode]").forEach(button=>button.addEventListener("click",()=>setMode(button.dataset.mode)));
document.querySelectorAll("[data-rounds]").forEach(button=>button.addEventListener("click",()=>setRounds(button.dataset.rounds)));
document.querySelectorAll("[data-difficulty]").forEach(button=>button.addEventListener("click",()=>setDifficulty(button.dataset.difficulty)));
document.querySelectorAll("[data-theme-choice]").forEach(button=>button.addEventListener("click",()=>setTheme(button.dataset.themeChoice)));
$("answerForm").addEventListener("submit",event=>submitAnswer(event));
$("answerInput").addEventListener("input",event=>showSuggestions(event.target.value));
$("playerSuggestions").addEventListener("click",event=>{
  const button=event.target.closest("[data-player-index]");
  if(!button) return;
  const player=data[Number(button.dataset.playerIndex)];
  if(player) {
    $("answerInput").value=player.russianName||player.name;
    submitAnswer(null,player);
  }
});
$("choiceOptions").addEventListener("click",event=>{
  const button=event.target.closest("[data-choice-index]");
  if(!button||!match||match.ended||button.disabled) return;
  const player=data[Number(button.dataset.choiceIndex)];
  if(player) submitChoice(player,button);
});
$("clearAnswer").addEventListener("click",()=>{
  $("answerInput").value="";
  $("playerSuggestions").hidden=true;
  $("feedback").textContent="Введи первые буквы имени и выбери футболиста.";
  $("answerInput").focus();
});
$("nextButton").addEventListener("click",nextRound);
$("exitButton").addEventListener("click",leaveGame);
$("againButton").addEventListener("click",startMatch);
$("menuButton").addEventListener("click",()=>showScreen("homeScreen"));
$("saveProfile").addEventListener("click",saveProfile);
$("nicknameInput").addEventListener("keydown",event=>{if(event.key==="Enter") saveProfile(event);});
$("clearHistoryButton").addEventListener("click",clearHistory);
document.addEventListener("visibilitychange",()=>{
  if(!match||match.ended||match.answerSubmitted) return;
  if(document.hidden) {
    stopTimer();
    $("feedback").textContent="Пауза: вернись в игру, чтобы продолжить.";
  } else if(timerId===null) {
    startTimer();
  }
});

loadTheme();
refreshHome();
renderStats();
renderProfile();
showScreen("homeScreen");
if("serviceWorker" in navigator && location.protocol==="https:" && location.hostname==="lolokhoev.github.io") {
  window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
window.CLUB_GUESS_DEBUG={
  data,
  searchPlayers,
  scorePlayer,
  getMatch:()=>match,
  getSave:()=>save
};
})();