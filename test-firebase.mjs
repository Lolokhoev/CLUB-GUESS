import { readFileSync } from "node:fs";

const fail = message => {
  console.error("FIREBASE TEST FAILED:", message);
  process.exit(1);
};
const configText = readFileSync(new URL("./firebase-config.js", import.meta.url), "utf8");
const onlineText = readFileSync(new URL("./firebase-online.js", import.meta.url), "utf8");
const rules = JSON.parse(readFileSync(new URL("./database.rules.json", import.meta.url), "utf8"));

if (!configText.includes("CLUB_GUESS_FIREBASE_CONFIG")) fail("Firebase Web App config placeholder is missing.");
if (!onlineText.includes("signInAnonymously")) fail("Anonymous sign-in integration is missing.");
if (!onlineText.includes("watchRoom") || !onlineText.includes("createRoom") || !onlineText.includes("joinRoom")) fail("Room lobby methods are incomplete.");
if (!onlineText.includes("crypto.getRandomValues")) fail("Room codes must use secure random bytes.");
if (rules.rules[".read"] !== false || rules.rules[".write"] !== false) fail("Root database access must remain closed.");
const roomRules = rules.rules.rooms && rules.rules.rooms.$code;
if (!roomRules || !String(roomRules[".read"]).includes("auth != null")) fail("Rooms must require an authenticated user to read.");
if (!String(roomRules[".write"]).includes("auth.uid")) fail("Room-level writes must be restricted to the host.");
const playerRules = roomRules.players && roomRules.players.$uid;
if (!playerRules || !String(playerRules[".write"]).includes("auth.uid === $uid")) fail("Players must only be able to edit their own participant record.");
if (!String(playerRules[".validate"]).includes("nickname")) fail("Participant validation must check the nickname.");
console.log("PASS: Firebase config placeholder, anonymous authentication, room methods and database security rules.");
