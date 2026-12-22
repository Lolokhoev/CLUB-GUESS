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
console.log("PASS: " + players.length + " players, " + clubs.size + " clubs, career fixes and Russian names verified.");
