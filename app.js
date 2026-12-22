(() => {
"use strict";
const $ = (id) => document.getElementById(id);
const data = Array.isArray(window.CLUB_GUESS_DATA) ? window.CLUB_GUESS_DATA : [];
const STORAGE_KEY = "clubGuessSave_v3";
const DEFAULT_SAVE = { nickname: "Игрок", best: 0, games: 0, total: 0 };
let save = loadSave();
let settings = { mode: "bots", rounds: 10, difficulty: "easy" };
let match = null;
let timerId = null;
let onlineSession = { code: null, uid: null, hostUid: null, room: null, unsubscribe: null };

function loadSave() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return { ...DEFAULT_SAVE, ...saved };
  } catch { return { ...DEFAULT_SAVE }; }
}
function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(save)); } catch {}
}
function normalize(value) {
  return String(value || "").toLocaleLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ё/g, "е")
    .replace(/[^a-zа-я0-9]+/gi, " ")
    .trim().replace(/\s+/g, " ");
}
const MANUAL_RUSSIAN = {
  "cristiano ronaldo":["криштиану роналду","роналду"],
  "lionel messi":["лионель месси","месси"],
  "neymar":["неймар"],
  "luis suarez":["луис суарес","суарес"],
  "kylian mbappe":["килиан мбаппе","мбаппе"],
  "erling haaland":["эрлинг холанд","холанд","хааланд"],
  "mohamed salah":["мохамед салах","салах"],
  "kevin de bruyne":["кевин де брёйне","де брюйне"],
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
  "rodri":["родри"]
};
function transliterateToRussian(value) {
  let s = normalize(value);
  const pairs = [
    ["shch","щ"],["sch","щ"],["zh","ж"],["kh","х"],["ch","ч"],["sh","ш"],
    ["ts","ц"],["yu","ю"],["ya","я"],["yo","ё"],["jo","йо"],["ye","е"],
    ["ph","ф"],["th","т"],["qu","кв"],["ck","к"],["ee","и"],["oo","у"],
    ["ow","ау"],["ou","ау"],["a","а"],["b","б"],["c","к"],["d","д"],
    ["e","е"],["f","ф"],["g","г"],["h","х"],["i","и"],["j","дж"],
    ["k","к"],["l","л"],["m","м"],["n","н"],["o","о"],["p","п"],
    ["q","к"],["r","р"],["s","с"],["t","т"],["u","у"],["v","в"],
    ["w","в"],["x","кс"],["y","й"],["z","з"]
  ];
  let output = "";
  for (let i=0;i<s.length;) {
    if (s[i] === " ") { output += " "; i++; continue; }
    let found = false;
    for (const pair of pairs) {
      if (s.startsWith(pair[0],i)) {
        output += pair[1]; i += pair[0].length; found = true; break;
      }
    }
    if (!found) { output += s[i]; i++; }
  }
  return output.replace(/\s+/g," ").trim();
}
function titleCase(value) {
  return String(value || "").split(" ").map(part => part ? part[0].toLocaleUpperCase()+part.slice(1) : "").join(" ");
}
const playersByName = new Map();
const ambiguousPlayerKeys = new Set();
const surnameIndex = new Map();
data.forEach(player => {
  const manual = MANUAL_RUSSIAN[normalize(player.name)] || [];
  const generated = transliterateToRussian(player.name);
  player.russianName = manual[0] || titleCase(generated);
  const keys = [player.name, ...(player.aliases || []), generated, player.russianName, ...manual];
  keys.forEach(key => {
    const normalized = normalize(key);
    if (!normalized || ambiguousPlayerKeys.has(normalized)) return;
    if (playersByName.has(normalized) && playersByName.get(normalized) !== player) {
      playersByName.delete(normalized);
      ambiguousPlayerKeys.add(normalized);
    } else {
      playersByName.set(normalized, player);
    }
  });
  const parts = normalize(player.name).split(" ");
  const surname = parts[parts.length-1];
  if (surname && surname.length>3) {
    if (!surnameIndex.has(surname)) surnameIndex.set(surname,[]);
    if (!surnameIndex.get(surname).includes(player)) surnameIndex.get(surname).push(player);
  }
  player.searchFields = [...new Set(keys.map(normalize).filter(Boolean))];
});
function resolvePlayer(value) {
  const key = normalize(value);
  if (!key) return null;
  if (playersByName.has(key)) return playersByName.get(key);
  const canonical = data.filter(player => normalize(player.name) === key);
  if (canonical.length === 1) return canonical[0];
  const matches = surnameIndex.get(key) || [];
  return matches.length === 1 ? matches[0] : null;
}
function searchPlayers(value,limit=7) {
  const key = normalize(value);
  if (key.length<2) return [];
  const found = [];
  for (const player of data) {
    let score = 0;
    for (const field of player.searchFields || []) {
      if (field === key) score = Math.max(score,100);
      else if (field.startsWith(key)) score = Math.max(score,80);
      else if (field.split(" ").some(word=>word.startsWith(key))) score = Math.max(score,60);
      else if (field.includes(key)) score = Math.max(score,30);
    }
    if (score) found.push({player,score});
  }
  found.sort((a,b)=>b.score-a.score || a.player.name.localeCompare(b.player.name));
  return found.slice(0,limit).map(item=>item.player);
}
const teams = Array.isArray(window.CLUB_GUESS_TEAMS) ? window.CLUB_GUESS_TEAMS : [];
const teamsByName = new Map();
teams.forEach(team=>{
  [team.name,team.short,team.code].filter(Boolean).forEach(name=>{
    const key=normalize(name);
    if (key && !teamsByName.has(key)) teamsByName.set(key,team);
  });
});
const TEAM_ALIASES = {
  "inter milan":"internazionale","inter":"internazionale","ajax":"ajax amsterdam",
  "porto":"fc porto","athletic bilbao":"athletic club","union berlin":"1 fc union berlin",
  "koln":"fc cologne","1 fc koln":"fc cologne","man city":"manchester city",
  "man united":"manchester united","spurs":"tottenham hotspur","psg":"paris saint germain",
  "atletico":"atletico madrid","bayern":"bayern munich"
};
function getTeamByClubName(club) {
  const key = normalize(club);
  if (teamsByName.has(key)) return teamsByName.get(key);
  const alias = TEAM_ALIASES[key];
  return alias ? teamsByName.get(alias) || null : null;
}
const allClubs = [...new Set(data.flatMap(p=>p.clubs || []))].filter(Boolean).sort();
function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function initials(club) {
  const words = club.replace(/[^a-zA-Z0-9 ]/g, "").split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 2).map(w => w[0]).join("").toUpperCase();
}
function showScreen(name) {
  ["homeScreen", "gameScreen", "resultScreen"].forEach(id => $(id).hidden = id !== name);
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function refreshHome() {
  $("profileName").textContent = save.nickname;
  $("profileButton").textContent = save.nickname.trim().charAt(0).toUpperCase() || "И";
  $("bestScore").textContent = save.best;
  $("gamesPlayed").textContent = save.games;
  $("totalPoints").textContent = save.total;
  $("nicknameInput").value = save.nickname;
  const status = window.CLUB_GUESS_DATA_STATUS;
  if (status && status.updatedByLeague) {
    const dates = Object.values(status.updatedByLeague).filter(Boolean).map(value => value.slice(0,10)).sort();
    if (dates.length) {
      const first = dates[0].split("-").reverse().join(".");
      const last = dates[dates.length-1].split("-").reverse().join(".");
      $("dataUpdatedLabel").textContent = first === last ? "СОСТАВЫ: " + first : "СОСТАВЫ: " + first + "–" + last;
    }
  }
}
function setOnlineStatus(message,isError=false) {
  $("onlineStatus").textContent=message;
  $("onlineStatus").classList.toggle("error-text",Boolean(isError));
}
function renderOnlineRoom(room) {
  onlineSession.room=room;
  if (!room) {
    $("onlineLobby").hidden=true;
    $("onlineControls").hidden=!(window.CLUB_GUESS_ONLINE && window.CLUB_GUESS_ONLINE.enabled);
    setOnlineStatus("Комната закрыта или больше не существует.",true);
    onlineSession.code=null;
    return;
  }
  const players=Object.values(room.players||{});
  $("onlineRoomCodeDisplay").textContent=room.code||onlineSession.code||"--------";
  $("onlineRoomCode").value=room.code||onlineSession.code||"";
  $("onlinePlayerCount").textContent=players.length+" / "+Number(room.maxPlayers||4);
  $("onlinePlayers").innerHTML=players.map(player=>{
    const host=player.uid===room.hostUid;
    const team=Number(room.maxPlayers)===8 ? " · Команда "+(player.team==="B" ? "B" : "A") : "";
    return '<div class="online-player"><span class="online-player-avatar">'+escapeHtml((player.nickname||"И").slice(0,1).toUpperCase())+'</span><span class="online-player-name">'+escapeHtml(player.nickname||"Игрок")+(host ? ' <b class="host-tag">ХОСТ</b>' : '')+'<small>'+ (player.online===false ? "Не в сети" : "В комнате") + escapeHtml(team) +'</small></span><span class="online-player-check">✓</span></div>';
  }).join("");
  $("onlineLobby").hidden=false;
  $("onlineControls").hidden=true;
  const host=onlineSession.uid===room.hostUid;
  setOnlineStatus(host
    ? "Комната создана. Отправь код друзьям. Ты — организатор."
    : "Ты в комнате. Ожидай остальных участников.");
}
function watchOnlineRoom(code) {
  if (onlineSession.unsubscribe) onlineSession.unsubscribe();
  const api=window.CLUB_GUESS_ONLINE;
  onlineSession.unsubscribe=api.watchRoom(code,room=>{
    if (room) renderOnlineRoom(room);
    else renderOnlineRoom(null);
  },error=>{
    setOnlineStatus("Ошибка чтения комнаты: "+(error.message||"проверь правила базы данных."),true);
  });
}
async function createOnlineRoom() {
  const api=window.CLUB_GUESS_ONLINE;
  if (!api || !api.enabled) {
    setOnlineStatus("Сначала подключи Firebase Web App config.",true);
    return;
  }
  $("createOnlineRoom").disabled=true;
  setOnlineStatus("Создаю приватную комнату…");
  try {
    const result=await api.createRoom({
      nickname:save.nickname,
      maxPlayers:Number($("onlineMaxPlayers").value||4)
    });
    onlineSession.code=result.code;
    onlineSession.uid=result.uid;
    onlineSession.hostUid=result.hostUid;
    $("onlineRoomCode").value=result.code;
    watchOnlineRoom(result.code);
    setOnlineStatus("Комната создана. Код можно отправить друзьям.");
  } catch(error) {
    setOnlineStatus(error.message||"Не удалось создать комнату.",true);
  } finally {
    $("createOnlineRoom").disabled=false;
  }
}
async function joinOnlineRoom() {
  const api=window.CLUB_GUESS_ONLINE;
  if (!api || !api.enabled) {
    setOnlineStatus("Сначала подключи Firebase Web App config.",true);
    return;
  }
  $("joinOnlineRoom").disabled=true;
  setOnlineStatus("Ищу комнату…");
  try {
    const result=await api.joinRoom({
      code:$("onlineRoomCode").value,
      nickname:save.nickname
    });
    onlineSession.code=result.code;
    onlineSession.uid=result.uid;
    onlineSession.hostUid=result.hostUid;
    watchOnlineRoom(result.code);
    setOnlineStatus("Подключено к комнате.");
  } catch(error) {
    setOnlineStatus(error.message||"Не удалось войти в комнату.",true);
  } finally {
    $("joinOnlineRoom").disabled=false;
  }
}
async function leaveOnlineRoom() {
  const api=window.CLUB_GUESS_ONLINE;
  if (!api || !onlineSession.code) return;
  $("leaveOnlineRoom").disabled=true;
  try {
    if (onlineSession.unsubscribe) onlineSession.unsubscribe();
    await api.leaveRoom({
      code:onlineSession.code,
      uid:onlineSession.uid,
      hostUid:onlineSession.hostUid
    });
    onlineSession={code:null,uid:null,hostUid:null,room:null,unsubscribe:null};
    $("onlineLobby").hidden=true;
    $("onlineControls").hidden=false;
    setOnlineStatus("Ты покинул комнату. Можно создать новую или войти по коду.");
  } catch(error) {
    setOnlineStatus(error.message||"Не удалось покинуть комнату.",true);
  } finally {
    $("leaveOnlineRoom").disabled=false;
  }
}
async function copyOnlineRoomCode() {
  const code=onlineSession.code||$("onlineRoomCodeDisplay").textContent;
  if (!code || code==="--------") return;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(code);
      setOnlineStatus("Код комнаты скопирован: "+code);
    } else {
      window.prompt("Скопируй код комнаты:",code);
    }
  } catch {
    window.prompt("Скопируй код комнаты:",code);
  }
}
function setMode(mode) {
  settings.mode = mode;
  document.querySelectorAll("[data-mode]").forEach(b => b.classList.toggle("selected", b.dataset.mode === mode));
}
function setRounds(rounds) {
  settings.rounds = Number(rounds);
  document.querySelectorAll("[data-rounds]").forEach(b => b.classList.toggle("on", Number(b.dataset.rounds) === settings.rounds));
}
function setDifficulty(difficulty) {
  settings.difficulty = difficulty;
  document.querySelectorAll("[data-difficulty]").forEach(b => b.classList.toggle("on", b.dataset.difficulty === difficulty));
}
function startMatch() {
  if (data.length < 10 || allClubs.length < 3) {
    alert("Не удалось загрузить базу игроков. Обнови страницу.");
    return;
  }
  stopTimer();
  const botList = settings.mode === "teams" ? [
    { name:"Партнёр 1",initial:"П",team:"home" },
    { name:"Партнёр 2",initial:"П",team:"home" },
    { name:"Партнёр 3",initial:"П",team:"home" },
    { name:"Соперник 1",initial:"С",team:"away" },
    { name:"Соперник 2",initial:"С",team:"away" },
    { name:"Соперник 3",initial:"С",team:"away" },
    { name:"Соперник 4",initial:"С",team:"away" }
  ].map(bot=>({...bot,score:0,level:settings.difficulty})) :
  settings.mode === "bots" ? [
    {name:"GoalMachine",score:0,level:settings.difficulty,initial:"G"},
    {name:"TikiTaka",score:0,level:settings.difficulty,initial:"T"},
    {name:"Counter",score:0,level:settings.difficulty,initial:"C"}
  ] : [];
  const duration = settings.difficulty === "easy" ? 25 : settings.difficulty === "hard" ? 10 : 15;
  match = {
    round:1,totalRounds:settings.rounds,seconds:duration,roundDuration:duration,
    me:0,bots:botList,clubs:[],guessed:new Set(),roundScore:0,roundGuesses:[],
    ended:false,correctAnswers:0,totalAnswers:0,choiceCorrectPlayer:null,choiceAnswered:false
  };
  match.bots.forEach((bot,index)=>{
    if (settings.difficulty === "easy") bot.level = index % 3 === 2 ? "normal" : "easy";
    else if (settings.difficulty === "hard") bot.level = index % 3 === 1 ? "normal" : "hard";
    else bot.level = "normal";
  });
  const labels = {
    bots:"ПРОТИВ ИИ",solo:"ТРЕНИРОВКА",teams:"КОМАНДНЫЙ МАТЧ 4×4",choice:"ВЫБОР ИЗ 4"
  };
  $("modeTag").textContent = labels[settings.mode] || labels.bots;
  showScreen("gameScreen");
  beginRound();
}
function pickClubs() {
  // Select clubs from pairs/triples with several valid answers where possible.
  for (let attempt = 0; attempt < 120; attempt++) {
    const clubs = shuffle(allClubs).slice(0, 3);
    const candidates = data.filter(p => p.clubs.some(c => clubs.includes(c)));
    if (candidates.length >= 5) return clubs;
  }
  return shuffle(allClubs).slice(0, 3);
}
function imageFallbacks(root) {
  if (!root) return;
  root.querySelectorAll("img[data-fallback]").forEach(img=>{
    img.addEventListener("error",()=>{
      img.hidden=true;
      if (img.nextElementSibling) img.nextElementSibling.hidden=false;
    },{once:true});
  });
}
function renderClubTile(club,index) {
  const team=getTeamByClubName(club);
  const color=/^[0-9a-f]{6}$/i.test(team?.color||"") ? "#"+team.color : "#26384f";
  const logo=team?.logo||"";
  let badge="";
  if (logo) {
    badge='<img class="club-logo" data-fallback src="'+escapeHtml(logo)+'" alt="" loading="eager"><span class="club-badge fallback-badge" hidden>'+escapeHtml(initials(club))+'</span>';
  } else {
    badge='<span class="club-badge">'+escapeHtml(initials(club))+'</span>';
  }
  return '<article class="club" style="--club-color:'+color+'"><span class="club-index">КЛУБ 0'+(index+1)+'</span><span class="club-emblem">'+badge+'</span><b class="club-name">'+escapeHtml(club)+'</b></article>';
}
function showSuggestions(query) {
  const panel=$("playerSuggestions");
  if (!match || match.ended || settings.mode==="choice" || normalize(query).length<2) {
    panel.hidden=true; panel.innerHTML=""; return;
  }
  const key=normalize(query);
  const found=searchPlayers(query,8).filter(player=>!match.guessed.has(player.name));
  if (!found.length) {
    panel.innerHTML='<div class="suggestion-empty">Ничего не найдено. Попробуй другую часть имени.</div>';
    panel.hidden=false; return;
  }
  panel.innerHTML=found.map(player=>{
    const index=data.indexOf(player);
    const team=getTeamByClubName(player.currentClub||"");
    const logo=player.currentClubLogo || team?.logo || "";
    const emblem=logo
      ? '<img data-fallback src="'+escapeHtml(logo)+'" alt="" loading="lazy"><span class="suggestion-fallback" hidden>'+escapeHtml(initials(player.currentClub||""))+'</span>'
      : '<span class="suggestion-fallback">'+escapeHtml(initials(player.currentClub||""))+'</span>';
    const detail=[player.currentClub,player.position ? positionRu(player.position) : ""].filter(Boolean).join(" · ") || "Футболист";
    return '<button type="button" class="player-suggestion" data-player-index="'+index+'"><span class="suggestion-emblem">'+emblem+'</span><span class="suggestion-copy"><strong>'+escapeHtml(player.russianName||player.name)+'</strong><small>'+escapeHtml(player.name)+' · '+escapeHtml(detail)+'</small></span><span class="suggestion-arrow">↗</span></button>';
  }).join("");
  panel.hidden=false;
  imageFallbacks(panel);
}
function positionRu(position) {
  return ({Goalkeeper:"Вратарь",Defender:"Защитник",Midfielder:"Полузащитник",Forward:"Нападающий"})[position] || position || "";
}
function buildChoiceOptions() {
  const valid=data.filter(player=>player.clubs.some(club=>match.clubs.includes(club)));
  const invalid=data.filter(player=>!player.clubs.some(club=>match.clubs.includes(club)));
  if (!valid.length || invalid.length<3) {
    $("choicePrompt").textContent="Не удалось подготовить варианты. Попробуй следующий раунд.";
    $("choiceOptions").innerHTML="";
    return;
  }
  const answer=valid[Math.floor(Math.random()*valid.length)];
  match.choiceCorrectPlayer=answer;
  const options=shuffle([answer,...shuffle(invalid).slice(0,3)]);
  $("choicePrompt").textContent="Кто из этих футболистов выступал хотя бы за один из показанных клубов?";
  $("choiceOptions").innerHTML=options.map((player,index)=>{
    const subtitle=[player.name,positionRu(player.position)].filter(Boolean).join(" · ");
    return '<button type="button" class="choice-player" data-choice-index="'+data.indexOf(player)+'"><span class="choice-player-number">0'+(index+1)+'</span><span class="choice-player-name">'+escapeHtml(player.russianName||player.name)+'</span><small>'+escapeHtml(subtitle)+'</small></button>';
  }).join("");
}
function beginRound() {
  stopTimer();
  match.roundDuration=settings.difficulty==="easy" ? 25 : settings.difficulty==="hard" ? 10 : 15;
  match.seconds=match.roundDuration;
  match.clubs=pickClubs();
  match.guessed=new Set();
  match.roundScore=0;
  match.roundGuesses=[];
  match.ended=false;
  match.choiceCorrectPlayer=null;
  match.choiceAnswered=false;
  $("roundNumber").textContent="РАУНД "+match.round+" / "+match.totalRounds;
  $("timerValue").textContent=String(match.roundDuration);
  $("timer").classList.remove("warning");
  $("progressBar").style.width=((match.round-1)/match.totalRounds*100)+"%";
  $("clubs").innerHTML=match.clubs.map(renderClubTile).join("");
  imageFallbacks($("clubs"));
  $("answerInput").value="";
  $("answerInput").disabled=false;
  $("answerButton").disabled=false;
  $("nextButton").disabled=true;
  $("nextButton").textContent=match.round===match.totalRounds ? "Итоги матча →" : "Следующий раунд →";
  $("feedback").className="feedback";
  $("feedback").textContent="За одного совпавшего клуба — 1 очко, за два — 2, за три — 3.";
  $("guesses").innerHTML="";
  $("playerSuggestions").hidden=true;
  $("playerSuggestions").innerHTML="";
  $("freeAnswerPanel").hidden=settings.mode==="choice";
  $("choicePanel").hidden=settings.mode!=="choice";
  if (settings.mode==="choice") buildChoiceOptions();
  $("roundHint").textContent=settings.mode==="choice"
    ? "Просто нажми на одного из четырёх игроков."
    : "Введи первые буквы имени по-русски или по-английски и выбери игрока.";
  $("leaderStatus").textContent=settings.mode==="choice" ? "ВЫБОР ИЗ 4" : "ИГРА ИДЁТ";
  renderScoreboard();
  startTimer();
  if (settings.mode!=="choice") $("answerInput").focus({preventScroll:true});
}
function startTimer() {
  timerId=window.setInterval(()=>{
    if (!match || match.ended) return;
    match.seconds-=1;
    $("timerValue").textContent=String(Math.max(0,match.seconds));
    const elapsed=match.roundDuration-match.seconds;
    $("progressBar").style.width=((match.round-1+elapsed/match.roundDuration)/match.totalRounds*100)+"%";
    if (match.seconds<=5) $("timer").classList.add("warning");
    if (match.seconds<=0) endRound();
  },1000);
}
function stopTimer() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}
function submitAnswer(event,selectedPlayer=null) {
  if (event) event.preventDefault();
  if (!match || match.ended) return;
  const raw=$("answerInput").value.trim();
  if (!selectedPlayer && !raw) return;
  let player=selectedPlayer || resolvePlayer(raw);
  if (!player && raw) {
    const suggestions=searchPlayers(raw,2).filter(item=>!match.guessed.has(item.name));
    if (suggestions.length===1) player=suggestions[0];
  }
  if (!player) {
    $("feedback").className="feedback bad";
    $("feedback").textContent="Выбери футболиста из списка подсказок. Можно искать по-русски.";
    showSuggestions(raw);
    $("answerInput").select();
    return;
  }
  if (match.guessed.has(player.name)) {
    $("feedback").className="feedback bad";
    $("feedback").textContent="Ты уже называл этого футболиста в текущем раунде.";
    $("answerInput").select();
    return;
  }
  const matches=player.clubs.filter(club=>match.clubs.includes(club));
  if (!matches.length) {
    $("feedback").className="feedback bad";
    $("feedback").textContent=(player.russianName||player.name)+": в базе нет выступлений за эти клубы. Попробуй другого игрока.";
    $("answerInput").select();
    return;
  }
  const points=matches.length;
  match.guessed.add(player.name);
  match.me+=points;
  match.roundScore+=points;
  match.roundGuesses.push({name:player.name,points,clubs:matches});
  $("feedback").className="feedback good";
  $("feedback").textContent="Верно! "+(player.russianName||player.name)+" — "+matches.length+" из 3 клубов: +"+points+" "+pointsWord(points)+".";
  $("guesses").insertAdjacentHTML("beforeend",'<span class="guess-chip">✓ '+escapeHtml(player.russianName||player.name)+' · +'+points+'</span>');
  $("answerInput").value="";
  $("playerSuggestions").hidden=true;
  $("playerSuggestions").innerHTML="";
  renderScoreboard();
  $("answerInput").focus({preventScroll:true});
}
function submitChoice(player) {
  if (!match || match.ended || match.choiceAnswered) return;
  match.choiceAnswered=true;
  match.totalAnswers+=1;
  const matches=player.clubs.filter(club=>match.clubs.includes(club));
  if (matches.length) {
    const points=matches.length;
    match.me+=points;
    match.roundScore+=points;
    match.correctAnswers+=1;
    match.guessed.add(player.name);
    match.roundGuesses.push({name:player.name,points,clubs:matches});
    $("feedback").className="feedback good";
    $("feedback").textContent="Верно! "+(player.russianName||player.name)+" — +"+points+" "+pointsWord(points)+".";
    $("guesses").insertAdjacentHTML("beforeend",'<span class="guess-chip">✓ '+escapeHtml(player.russianName||player.name)+' · +'+points+'</span>');
  } else {
    $("feedback").className="feedback bad";
    $("feedback").textContent="Не угадал. Правильный ответ: "+(match.choiceCorrectPlayer.russianName||match.choiceCorrectPlayer.name)+".";
  }
  document.querySelectorAll(".choice-player").forEach(button=>{
    button.disabled=true;
    const candidate=data[Number(button.dataset.choiceIndex)];
    if (candidate===match.choiceCorrectPlayer) button.classList.add("correct");
    else if (candidate===player) button.classList.add("incorrect");
  });
  endRound();
}
function pointsWord(n) {
  return n === 1 ? "очко" : n < 5 ? "очка" : "очков";
}
function settleBots() {
  if (!match.bots.length) return;
  const candidates = data.map(player => ({
    player,
    points: player.clubs.filter(club => match.clubs.includes(club)).length
  })).filter(item => item.points > 0);
  match.bots.forEach(bot => {
    const probability = bot.level === "easy" ? 0.54 : bot.level === "hard" ? 0.91 : 0.73;
    if (Math.random() > probability || !candidates.length) return;
    const pool = bot.level === "easy" ? candidates.filter(c => c.points === 1) :
      bot.level === "hard" ? candidates.filter(c => c.points >= 2) : candidates;
    const selected = (pool.length ? pool : candidates)[Math.floor(Math.random() * (pool.length ? pool : candidates).length)];
    bot.score += selected.points;
  });
}
function endRound() {
  if (!match || match.ended) return;
  match.ended=true;
  stopTimer();
  settleBots();
  $("answerInput").disabled=true;
  $("answerButton").disabled=true;
  $("nextButton").disabled=false;
  $("leaderStatus").textContent="РАУНД ЗАВЕРШЁН";
  $("playerSuggestions").hidden=true;
  document.querySelectorAll(".choice-player").forEach(button=>button.disabled=true);
  if (settings.mode==="choice" && !match.choiceAnswered) {
    const correct=match.choiceCorrectPlayer;
    const points=correct ? correct.clubs.filter(club=>match.clubs.includes(club)).length : 0;
    $("feedback").className="feedback";
    $("feedback").textContent="Время вышло. Правильный ответ: "+(correct?.russianName||correct?.name||"не найден")+(points ? " (+"+points+")" : "")+".";
  } else if (settings.mode!=="choice") {
    const possible=data.map(player=>({
      name:player.russianName||player.name,
      points:player.clubs.filter(club=>match.clubs.includes(club)).length
    })).filter(player=>player.points>0).sort((a,b)=>b.points-a.points).slice(0,7);
    if (match.roundGuesses.length) {
      $("feedback").textContent+=" Ещё варианты: "+possible.slice(0,3).map(player=>player.name).join(", ")+".";
    } else if (match.seconds<=0) {
      $("feedback").textContent="Время вышло. Например, подходили: "+possible.slice(0,4).map(player=>player.name+" (+"+player.points+")").join(", ")+".";
    }
  }
  $("roundHint").textContent=match.roundGuesses.length
    ? "За раунд набрано: "+match.roundScore+" "+pointsWord(match.roundScore)+"."
    : "В этом раунде очков нет. Попробуй следующий!";
  $("progressBar").style.width=(match.round/match.totalRounds*100)+"%";
  renderScoreboard();
}
function renderScoreboard() {
  if (!match) return;
  if (settings.mode==="teams") {
    const partners=match.bots.filter(bot=>bot.team==="home");
    const rivals=match.bots.filter(bot=>bot.team==="away");
    const home=match.me+partners.reduce((sum,bot)=>sum+bot.score,0);
    const away=rivals.reduce((sum,bot)=>sum+bot.score,0);
    $("scoreRows").innerHTML=
      '<div class="score-row me"><span class="score-avatar">4×4</span><span class="score-name">ТВОЯ КОМАНДА <small>Ты + 3 партнёра</small></span><strong class="score-points">'+home+'</strong></div>'+
      '<div class="score-row"><span class="score-avatar">AI</span><span class="score-name">КОМАНДА СОПЕРНИКОВ <small>4 виртуальных игрока</small></span><strong class="score-points">'+away+'</strong></div>';
    return;
  }
  if (settings.mode==="choice") {
    $("scoreRows").innerHTML='<div class="score-row me"><span class="score-avatar">'+escapeHtml((save.nickname[0]||"И").toUpperCase())+'</span><span class="score-name">'+escapeHtml(save.nickname)+' <small>Правильных ответов: '+match.correctAnswers+'/'+match.totalAnswers+'</small></span><strong class="score-points">'+match.me+'</strong></div>';
    return;
  }
  const players=[{name:save.nickname,score:match.me,initial:(save.nickname[0]||"И").toUpperCase(),me:true},...match.bots];
  players.sort((a,b)=>b.score-a.score);
  $("scoreRows").innerHTML=players.map(player=>
    '<div class="score-row '+(player.me?"me":"")+'"><span class="score-avatar">'+escapeHtml(player.initial)+'</span><span class="score-name">'+escapeHtml(player.name)+(player.me?" (ты)":"")+'</span><strong class="score-points">'+player.score+'</strong></div>'
  ).join("");
}
function nextRound() {
  if (!match || !match.ended) return;
  if (match.round >= match.totalRounds) {
    finishMatch();
    return;
  }
  match.round += 1;
  beginRound();
}
function finishMatch() {
  stopTimer();
  let ranking=[];
  let teamResult=null;
  if (settings.mode==="teams") {
    const partners=match.bots.filter(bot=>bot.team==="home");
    const rivals=match.bots.filter(bot=>bot.team==="away");
    const homeScore=match.me+partners.reduce((sum,bot)=>sum+bot.score,0);
    const awayScore=rivals.reduce((sum,bot)=>sum+bot.score,0);
    teamResult={homeScore,awayScore};
    ranking=[
      {name:"ТВОЯ КОМАНДА · 4 ИГРОКА",score:homeScore,me:true},
      {name:"КОМАНДА СОПЕРНИКОВ · 4 ИГРОКА",score:awayScore,me:false}
    ].sort((a,b)=>b.score-a.score);
  } else if (settings.mode==="choice") {
    ranking=[{name:save.nickname,score:match.me,me:true}];
  } else {
    ranking=[{name:save.nickname,score:match.me,me:true},...match.bots.map(bot=>({name:bot.name,score:bot.score}))].sort((a,b)=>b.score-a.score);
  }
  save.games+=1;
  save.total+=match.me;
  save.best=Math.max(save.best,match.me);
  persist();
  refreshHome();
  $("finalScore").textContent=match.me;
  const place=ranking.findIndex(player=>player.me)+1;
  if (settings.mode==="teams" && teamResult) {
    $("resultTitle").textContent=teamResult.homeScore>teamResult.awayScore ? "Командная победа!" :
      teamResult.homeScore===teamResult.awayScore ? "Ничья!" : "Команда уступила";
    $("resultSubtitle").textContent="4×4 · Счёт команд: "+teamResult.homeScore+" : "+teamResult.awayScore+". Твой личный результат — "+match.me+".";
  } else if (settings.mode==="choice") {
    $("resultTitle").textContent="Серия завершена";
    $("resultSubtitle").textContent="Правильных выборов: "+match.correctAnswers+" из "+match.totalAnswers+". Всего раундов: "+match.totalRounds+".";
  } else {
    $("resultTitle").textContent=settings.mode==="solo" ? "Тренировка завершена" : place===1 ? "Ты выиграл матч!" : "Матч завершён";
    $("resultSubtitle").textContent=settings.mode==="solo" ? "Продолжай улучшать личный результат." : "Твоё место: "+place+" из "+ranking.length+".";
  }
  $("finalTable").innerHTML=ranking.map((player,index)=>
    '<div class="final-line '+(player.me?"winner":"")+'"><span class="place">'+(index+1)+'</span><span class="who">'+escapeHtml(player.name)+(player.me && settings.mode!=="teams" ? " · ты" : "")+'</span><strong>'+player.score+'</strong></div>'
  ).join("");
  showScreen("resultScreen");
}
function leaveGame() {
  if (!match) return showScreen("homeScreen");
  if (confirm("Выйти из матча? Текущий результат не будет сохранён.")) {
    stopTimer(); match = null; showScreen("homeScreen");
  }
}
function editProfile() {
  $("nicknameInput").value = save.nickname;
  $("profileDialog").showModal();
}
function saveProfile(event) {
  event.preventDefault();
  const name = $("nicknameInput").value.trim().replace(/\s+/g, " ");
  if (name.length < 2) {
    $("nicknameInput").setCustomValidity("Никнейм должен содержать минимум 2 символа.");
    $("nicknameInput").reportValidity();
    return;
  }
  $("nicknameInput").setCustomValidity("");
  save.nickname = name.slice(0, 18);
  persist();
  refreshHome();
  $("profileDialog").close();
  if (match) renderScoreboard();
}
$("startButton").addEventListener("click", startMatch);
$("homeBrand").addEventListener("click", () => { if (!match || confirm("Вернуться в меню? Текущий матч завершится.")) { stopTimer(); match = null; showScreen("homeScreen"); } });
$("modeChoices").addEventListener("click", e => { const b = e.target.closest("[data-mode]"); if (b) setMode(b.dataset.mode); });
$("roundChoices").addEventListener("click", e => { const b = e.target.closest("[data-rounds]"); if (b) setRounds(b.dataset.rounds); });
$("difficultyChoices").addEventListener("click", e => { const b = e.target.closest("[data-difficulty]"); if (b) setDifficulty(b.dataset.difficulty); });
$("answerForm").addEventListener("submit", submitAnswer);
$("answerInput").addEventListener("input", e => showSuggestions(e.target.value));
$("playerSuggestions").addEventListener("click", e => {
  const button = e.target.closest("[data-player-index]");
  if (!button) return;
  const player = data[Number(button.dataset.playerIndex)];
  if (player) {
    $("answerInput").value = player.russianName || player.name;
    submitAnswer(null, player);
  }
});
$("choiceOptions").addEventListener("click", e => {
  const button = e.target.closest("[data-choice-index]");
  if (!button || !match || match.ended) return;
  const player = data[Number(button.dataset.choiceIndex)];
  if (player) submitChoice(player);
});
$("nextButton").addEventListener("click", nextRound);
$("exitButton").addEventListener("click", leaveGame);
$("againButton").addEventListener("click", startMatch);
$("menuButton").addEventListener("click", () => { match = null; showScreen("homeScreen"); });
$("profileButton").addEventListener("click", editProfile);
$("saveProfile").addEventListener("click", saveProfile);
$("profileDialog").addEventListener("click", e => { if (e.target === $("profileDialog")) $("profileDialog").close(); });
$("profileDialog").querySelector(".dialog-close").addEventListener("click", () => $("profileDialog").close());
$("createOnlineRoom").addEventListener("click",createOnlineRoom);
$("joinOnlineRoom").addEventListener("click",joinOnlineRoom);
$("leaveOnlineRoom").addEventListener("click",leaveOnlineRoom);
$("copyOnlineRoomCode").addEventListener("click",copyOnlineRoomCode);
$("onlineRoomCode").addEventListener("input",event=>{
  event.target.value=event.target.value.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,8);
});
window.addEventListener("club-guess-online-ready",event=>{
  const detail=event.detail||{};
  $("onlineControls").hidden=!detail.configured;
  setOnlineStatus(detail.message||"Состояние онлайн-комнат неизвестно.",!detail.configured);
});
document.addEventListener("visibilitychange", () => {
  // Timers pause when the app is backgrounded to avoid unfairly consuming the round.
  if (!match || match.ended) return;
  if (document.hidden) {
    stopTimer();
    $("feedback").textContent = "Игра поставлена на паузу, пока вкладка неактивна.";
  } else if (timerId === null) {
    startTimer();
  }
});
refreshHome();
if ("serviceWorker" in navigator && location.protocol === "https:" && location.hostname === "lolokhoev.github.io") {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
})();