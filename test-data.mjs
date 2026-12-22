import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require("./data.js");
require("./names-ru.js");
require("./game-logic.js");

const players = globalThis.CLUB_GUESS_DATA;
const fail = message => { console.error("DATA TEST FAILED:", message); process.exit(1); };
const normalize = value => String(value).toLocaleLowerCase()
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/ё/g, "е").replace(/[^a-zа-я0-9]+/gi, " ")
  .trim().replace(/\s+/g, " ");

if (!Array.isArray(players) || players.length < 50) fail("Player dataset is missing or unexpectedly small.");

const canonicalNames = new Set();
const aliasOwners = new Map();
const clubs = new Set();

for (const player of players) {
  if (!player || typeof player.name !== "string" || !player.name.trim()) fail("A player has no valid name.");
  if (!Array.isArray(player.clubs) || player.clubs.length === 0) fail("No clubs listed for " + player.name + ".");
  if (!Array.isArray(player.aliases)) fail("Aliases must be an array for " + player.name + ".");
  const canonical = normalize(player.name);
  if (canonicalNames.has(canonical)) fail("Duplicate canonical player: " + player.name);
  canonicalNames.add(canonical);
  for (const club of player.clubs) {
    if (typeof club !== "string" || !club.trim()) fail("Invalid club for " + player.name + ".");
    clubs.add(club);
  }
  for (const rawAlias of [player.name, ...player.aliases]) {
    const alias = normalize(rawAlias);
    if (!alias) fail("Empty alias for " + player.name + ".");
    const existing = aliasOwners.get(alias);
    if (existing && existing !== player.name) {
      fail("Ambiguous alias '" + rawAlias + "' belongs to both " + existing + " and " + player.name + ".");
    }
    aliasOwners.set(alias, player.name);
  }
}
for (const mustExist of ["Lionel Messi", "Cristiano Ronaldo", "Kylian Mbappé", "Florian Wirtz", "Ivan Perišić"]) {
  if (!players.some(player => normalize(player.name) === normalize(mustExist))) fail("Missing key player: " + mustExist);
}
const kane = players.find(player => normalize(player.name) === normalize("Harry Kane"));
if (!kane || !kane.clubs.some(club => normalize(club) === normalize("Tottenham Hotspur"))) fail("Harry Kane must include Tottenham Hotspur in his career.");
if (!kane.clubs.some(club => normalize(club) === normalize("Bayern Munich"))) fail("Harry Kane must include Bayern Munich in his career.");
for (const [name, club] of [["Paolo Maldini","AC Milan"],["Xavi","Barcelona"],["Andrés Iniesta","Barcelona"],["Steven Gerrard","Liverpool"],["Paul Scholes","Manchester United"],["Ryan Giggs","Manchester United"],["Francesco Totti","Roma"],["Oliver Kahn","Bayern Munich"],["Alessandro Nesta","AC Milan"],["Bastian Schweinsteiger","Bayern Munich"],["Roberto Baggio","Juventus"]]) {
  const legend=players.find(player=>normalize(player.name)===normalize(name));
  if(!legend || !legend.clubs.some(item=>normalize(item)===normalize(club))) fail(name+" must include "+club+" in the career database.");
}
const wirtz = players.find(player => normalize(player.name) === normalize("Florian Wirtz"));
if (!wirtz || !wirtz.clubs.some(club => normalize(club) === normalize("Bayer Leverkusen"))) fail("Florian Wirtz must include Bayer Leverkusen in his career clubs.");
if (!wirtz.clubs.some(club => normalize(club) === normalize("Liverpool"))) fail("Florian Wirtz must include Liverpool in his career clubs.");
const perisic = players.find(player => normalize(player.name) === normalize("Ivan Perišić"));
if (!perisic || !perisic.aliases.some(alias => normalize(alias) === normalize("перешич"))) fail("Ivan Perišić must be searchable by the user's requested Russian spelling.");
if (!perisic.aliases.some(alias => normalize(alias) === normalize("перишич"))) fail("Ivan Perišić must retain the standard Russian spelling as an alternate search alias.");
const wirtzScore = globalThis.CLUB_GUESS_RULES.scorePlayer(wirtz.clubs,["Bayer 04 Leverkusen","Liverpool","Real Madrid"]);
if (wirtzScore.points !== 2) fail("Florian Wirtz must match Bayer Leverkusen and Liverpool in a real round.");
const russianNames = globalThis.CLUB_GUESS_RU_NAMES || {};
if (russianNames[normalize("Ivan Perišić")]?.[0] !== "иван перешич") fail("Ivan Perišić must display with the requested Russian spelling Иван Перешич.");
if (russianNames[normalize("Florian Wirtz")]?.[0] !== "флориан вирц") fail("Florian Wirtz must display with the Russian name Флориан Вирц.");

const assertCareer = (name, expectedClubs) => {
  const player=players.find(item=>normalize(item.name)===normalize(name));
  if(!player) fail("Missing career record: "+name);
  for(const club of expectedClubs) {
    if(!player.clubs.some(item=>normalize(item)===normalize(club))) {
      fail(name+" is missing career club "+club+".");
    }
  }
  return player;
};
const fati=assertCareer("Ansu Fati",["Barcelona","Brighton & Hove Albion","AS Monaco"]);
const loftus=assertCareer("Ruben Loftus-Cheek",["Chelsea","Crystal Palace","Fulham","AC Milan"]);
assertCareer("Harry Kane",["Leyton Orient","Millwall","Norwich City","Leicester City","Tottenham Hotspur","Bayern Munich"]);
assertCareer("Zinédine Zidane",["AS Cannes","Bordeaux","Juventus","Real Madrid"]);
assertCareer("Andrea Pirlo",["Brescia","Inter Milan","Reggina","AC Milan","Juventus","New York City"]);
assertCareer("Thierry Henry",["Monaco","Juventus","Arsenal","Barcelona","New York Red Bulls"]);
assertCareer("Mohamed Salah",["Basel","Chelsea","Fiorentina","Roma","Liverpool"]);
assertCareer("Kevin De Bruyne",["Genk","Chelsea","Werder Bremen","Wolfsburg","Manchester City","Napoli"]);
assertCareer("Achraf Hakimi",["Real Madrid","Borussia Dortmund","Inter Milan","Paris Saint-Germain"]);
assertCareer("Luka Modrić",["Dinamo Zagreb","Zrinjski Mostar","Inter Zaprešić","Tottenham Hotspur","Real Madrid","AC Milan"]);
assertCareer("Robert Lewandowski",["Lech Poznań","Borussia Dortmund","Bayern Munich","Barcelona"]);
assertCareer("Ivan Rakitić",["Basel","Schalke 04","Sevilla","Barcelona","Hajduk Split"]);
assertCareer("Yaya Touré",["Barcelona","Manchester City","Olympiacos"]);
assertCareer("Kolo Touré",["Arsenal","Manchester City","Liverpool","Celtic"]);
assertCareer("Samuel Eto'o",["Real Madrid","Barcelona","Inter Milan","Chelsea"]);
assertCareer("Alex Sandro",["Athletico Paranaense","Santos","FC Porto","Juventus","Flamengo"]);
const wirtzSenior=players.find(player=>normalize(player.name)===normalize("Florian Wirtz"));
if(!wirtzSenior || wirtzSenior.clubs.some(club=>normalize(club)==="fc cologne")) fail("Florian Wirtz's youth-only Cologne academy must not be listed as a senior first-team club.");
if(!fati.aliases.some(alias=>normalize(alias)==="фати")) fail("Ansu Fati must be searchable by the Russian surname Фати.");
if(!loftus.aliases.some(alias=>normalize(alias)==="лофтус чик")) fail("Ruben Loftus-Cheek must be searchable by Лофтус Чик.");
const ruNames=globalThis.CLUB_GUESS_RU_NAMES||{};
if(ruNames[normalize("Ansu Fati")]?.[0]!=="ансу фати") fail("Ansu Fati Russian display name is missing.");
if(ruNames[normalize("Ruben Loftus-Cheek")]?.[0]!=="рубен лофтус-чик") fail("Ruben Loftus-Cheek Russian display name is missing.");
const fatiScore=globalThis.CLUB_GUESS_RULES.scorePlayer(fati.clubs,["Barcelona","Monaco","Brighton"]);
if(fatiScore.points!==3) fail("Ansu Fati must match Barcelona, Monaco and Brighton.");
const loftusScore=globalThis.CLUB_GUESS_RULES.scorePlayer(loftus.clubs,["Chelsea","Milan","Crystal Palace"]);
if(loftusScore.points!==3) fail("Loftus-Cheek must match Chelsea, AC Milan and Crystal Palace.");
assertCareer("Kaká",["São Paulo","AC Milan","Real Madrid","Orlando City"]);
assertCareer("Zlatan Ibrahimović",["Malmö FF","Ajax","Juventus","Inter Milan","Barcelona","AC Milan","Paris Saint-Germain","Manchester United","LA Galaxy"]);
assertCareer("Luis Suárez",["Groningen","Ajax","Liverpool","Barcelona","Atlético Madrid","Inter Miami"]);
assertCareer("Ángel Di María",["Rosario Central","Real Madrid","Manchester United","Paris Saint-Germain","Juventus","Benfica"]);
assertCareer("Didier Drogba",["Le Mans","Guingamp","Marseille","Chelsea","Shanghai Shenhua","Galatasaray","Montreal Impact","Phoenix Rising"]);
assertCareer("Ronaldinho",["Grêmio","Paris Saint-Germain","Barcelona","AC Milan","Flamengo","Atlético Mineiro","Querétaro","Fluminense"]);
assertCareer("Alessandro Nesta",["Lazio","AC Milan","Montreal Impact"]);
assertCareer("Roberto Baggio",["Vicenza","Fiorentina","Juventus","AC Milan","Bologna","Inter Milan","Brescia"]);
assertCareer("Mario Götze",["Borussia Dortmund","Bayern Munich","PSV","Eintracht Frankfurt"]);
assertCareer("Ivan Perišić",["Hajduk Split","KSV Roeselare","Club Brugge","Borussia Dortmund","Wolfsburg","Inter Milan","Bayern Munich","Tottenham Hotspur","PSV"]);
assertCareer("Erling Haaland",["Bryne","Molde","Red Bull Salzburg","Borussia Dortmund","Manchester City"]);
assertCareer("Samir Nasri",["Marseille","Arsenal","Manchester City","Sevilla","Antalyaspor","West Ham","Anderlecht"]);
assertCareer("Emmanuel Adebayor",["Metz","Monaco","Arsenal","Manchester City","Tottenham Hotspur","Real Madrid","Crystal Palace"]);
assertCareer("N'Golo Kanté",["Boulogne","Caen","Leicester City","Chelsea","Al Ittihad"]);
assertCareer("Mason Mount",["Vitesse","Derby County","Chelsea","Manchester United"]);
assertCareer("Marco Asensio",["Mallorca","Espanyol","Real Madrid","Paris Saint-Germain","Aston Villa","Fenerbahçe"]);
assertCareer("Clarence Seedorf",["Ajax","Sampdoria","Real Madrid","Inter Milan","AC Milan","Deportivo La Coruña","Botafogo"]);
assertCareer("Fabio Cannavaro",["Napoli","Parma","Inter Milan","Juventus","Real Madrid","Al-Ahli (Dubai)"]);
assertCareer("Christian Vieri",["Prato","Torino","Pisa","Ravenna","Venezia","Atalanta","Juventus","Atlético Madrid","Lazio","Inter Milan","AC Milan","Monaco","Sampdoria","Fiorentina"]);
assertCareer("Denzel Dumfries",["Sparta Rotterdam","SC Heerenveen","PSV","Inter Milan","Real Madrid"]);
assertCareer("Nicolas Anelka",["Paris Saint-Germain","Arsenal","Real Madrid","Liverpool","Manchester City","Fenerbahçe","Chelsea","Bolton Wanderers","Shanghai Shenhua","Juventus","Mumbai City","West Bromwich Albion"]);
assertCareer("Roberto Carlos",["União São João","Palmeiras","Inter Milan","Real Madrid","Fenerbahçe","Corinthians","Anzhi Makhachkala"]);
assertCareer("Marc Overmars",["Go Ahead Eagles","Willem II","Ajax","Arsenal","Barcelona"]);
assertCareer("Alessandro Del Piero",["Padova","Juventus","Sydney FC","Delhi Dynamos"]);
assertCareer("Leonardo Bonucci",["Treviso","Pisa","Bari","Juventus","AC Milan","Union Berlin","Fenerbahçe"]);
assertCareer("Andrea Barzagli",["Chievo Verona","Palermo","Wolfsburg","Juventus"]);
assertCareer("Claudio Marchisio",["Juventus","Empoli","Zenit"]);
assertCareer("Fernando Llorente",["Athletic Club","Juventus","Sevilla","Swansea City","Tottenham Hotspur","Napoli","Udinese","Eibar"]);
assertCareer("Jérôme Boateng",["Hertha BSC","Hamburger SV","Manchester City","Bayern Munich","Lyon","Salernitana"]);
assertCareer("Mario Mandžukić",["Marsonia","NK Zagreb","Dinamo Zagreb","Wolfsburg","Bayern Munich","Atlético Madrid","Juventus","Al-Duhail","AC Milan"]);
assertCareer("Arturo Vidal",["Colo-Colo","Bayer Leverkusen","Juventus","Bayern Munich","Barcelona","Inter Milan","Flamengo","Athletico Paranaense"]);
assertCareer("Pierre-Emerick Aubameyang",["Dijon","Lille","Monaco","Saint-Étienne","Borussia Dortmund","Arsenal","Barcelona","Chelsea","Marseille","Al-Qadsiah","Deportivo La Coruña"]);
assertCareer("Olivier Giroud",["Grenoble","Istres","Tours","Montpellier","Arsenal","Chelsea","AC Milan","LAFC","Lille"]);
console.log("PASS: " + players.length + " players, " + clubs.size + " clubs, career fixes and Russian names verified.");
