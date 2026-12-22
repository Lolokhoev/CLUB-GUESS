import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require("./teams.js");
require("./roster.js");
require("./data.js");

const fail = message => {
  console.error("ROSTER TEST FAILED:", message);
  process.exit(1);
};
const teams = globalThis.CLUB_GUESS_TEAMS;
const roster = globalThis.CLUB_GUESS_ROSTER;
const players = globalThis.CLUB_GUESS_DATA;
const status = globalThis.CLUB_GUESS_DATA_STATUS;

if (!Array.isArray(teams) || teams.length < 140) fail("Expected at least 140 current club records.");
if (!Array.isArray(roster) || roster.length < 4500) fail("Current squad feed is missing or unexpectedly small.");
if (!Array.isArray(players) || players.length < 4500) fail("Current players were not merged into the game database.");

const teamIds = new Set();
const teamNames = new Set();
for (const team of teams) {
  if (!team.id || !team.name) fail("A club record is missing its id or name.");
  if (teamIds.has(String(team.id))) fail("Duplicate team id: " + team.id);
  teamIds.add(String(team.id));
  teamNames.add(team.name);
  if (!/^https:\/\//.test(team.logo || "")) fail("Missing HTTPS crest URL for " + team.name + ".");
  if (!/^[0-9a-f]{6}$/i.test(team.color || "")) fail("Invalid primary color for " + team.name + ".");
}

const playerIds = new Set();
for (const row of roster) {
  if (!Array.isArray(row) || row.length < 8) fail("Malformed current squad row.");
  const [id, name, teamId, position, shirt, age, nationality, appearances] = row;
  if (!id || !name) fail("A current squad row has no player id or name.");
  if (playerIds.has(String(id))) fail("Duplicate player id in the combined squad feed: " + id);
  playerIds.add(String(id));
  if (!teamIds.has(String(teamId))) fail("Player " + name + " references missing team " + teamId + ".");
  if (typeof position !== "string" || typeof shirt !== "string") fail("Invalid position or shirt number for " + name + ".");
  if (!Number.isFinite(Number(age)) || !Number.isFinite(Number(appearances))) fail("Invalid player numbers for " + name + ".");
}
const dataStatus = status && status.updatedByLeague || {};
const dates = Object.values(dataStatus).filter(Boolean).map(value => value.slice(0,10));
if (!dates.length) fail("Missing source update dates.");
if (dates.some(date => date < "2026-12-20" || date > "2026-12-22")) fail("Squad update date outside the requested 20–22 December 2026 window.");
const summary = globalThis.CLUB_GUESS_DATA_SUMMARY;
if (!summary || summary.totalPlayers !== players.length) fail("The merged player database summary is missing or inconsistent.");
if (summary.addedFromCurrentSquads < 3000) fail("Current registered players were not merged into the game dataset.");
console.log("PASS: " + teams.length + " club crests, " + roster.length + " registered player records, " + players.length + " total game players.");
console.log("Current squad timestamps: " + dates.sort().join(", "));
