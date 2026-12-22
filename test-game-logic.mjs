import { readFileSync } from "node:fs";
import vm from "node:vm";

const context = { window: {} };
vm.runInNewContext(readFileSync(new URL("./game-logic.js", import.meta.url), "utf8"), context);
const rules=context.window.CLUB_GUESS_RULES;
const score=rules.scorePlayer;
const fail=message=>{console.error("GAME RULES TEST FAILED:",message);process.exit(1);};

const career=["Sporting CP","Manchester United","Real Madrid","Juventus","Al Nassr"];
let result=score(career,["Manchester United","Real Madrid","Juventus"]);
if(result.points!==3||result.matches.length!==3) fail("Cristiano Ronaldo's three-club answer must score 3.");
result=score(career,["Manchester United","Real Madrid","Chelsea"]);
if(result.points!==2||result.matches.length!==2) fail("Two matching clubs must score 2.");
result=score(career,["Manchester United","Chelsea","Arsenal"]);
if(result.points!==1||result.matches.length!==1) fail("One matching club must score 1.");
result=score(career,["Chelsea","Arsenal","Liverpool"]);
if(result.points!==0||result.matches.length!==0) fail("No matching clubs must score 0.");
result=score(career,["Manchester United","Manchester United","Juventus"]);
if(result.points!==2||result.matches.length!==2) fail("A club shown twice must only score once.");
result=score(["Манчестер Юнайтед"],["Манчестер Юнайтед","Реал Мадрид","Ювентус"]);
if(result.points!==1) fail("Russian club names must score correctly.");
result=score(["Bayer Leverkusen"],["Bayer 04 Leverkusen","Liverpool","Real Madrid"]);
if(result.points!==1) fail("Bayer 04 Leverkusen must normalize to Bayer Leverkusen.");
const hintedThree={answerSubmitted:false,hintsUsed:1};
result=rules.submitOneAnswer(hintedThree,career,["Manchester United","Real Madrid","Juventus"]);
if(result.basePoints!==3||result.points!==2) fail("One hint must reduce a three-point answer to two points.");
const hintedTwo={answerSubmitted:false,hintsUsed:2};
result=rules.submitOneAnswer(hintedTwo,career,["Manchester United","Real Madrid","Chelsea"]);
if(result.basePoints!==2||result.points!==0) fail("Two hints must reduce a two-point answer to zero points.");
const threeHints={answerSubmitted:false,hintsUsed:3};
result=rules.submitOneAnswer(threeHints,["Manchester United"],["Manchester United","Real Madrid","Juventus"]);
if(result.basePoints!==1||result.points!==0) fail("Three hints must never produce a negative score.");
const noHints={answerSubmitted:false,hintsUsed:0};
result=rules.submitOneAnswer(noHints,career,["Manchester United","Real Madrid","Juventus"]);
if(result.points!==3||result.hintsUsed!==0) fail("No hints must preserve the full score.");
result=score(["Манчестер Юнайтед"],["Манчестер Юнайтед","Реал Мадрид","Ювентус"]);
if(result.points!==1) fail("Russian club names must score correctly.");

const round={answerSubmitted:false};
const first=rules.submitOneAnswer(round,career,["Manchester United","Real Madrid","Juventus"]);
const second=rules.submitOneAnswer(round,career,["Manchester United","Real Madrid","Juventus"]);
if(!first.accepted||first.points!==3) fail("First answer must be accepted and scored.");
if(second.accepted||second.points!==0) fail("Second answer in the same round must be rejected.");

const wrongRound={answerSubmitted:false};
const wrong=rules.submitOneAnswer(wrongRound,career,["Chelsea","Arsenal","Liverpool"]);
const retry=rules.submitOneAnswer(wrongRound,career,["Manchester United","Real Madrid","Juventus"]);
if(!wrong.accepted||wrong.points!==0) fail("Wrong answer must consume the only attempt.");
if(retry.accepted) fail("Wrong answer must not allow a retry.");

console.log("PASS: one answer per round; scoring is 0, 1, 2 or 3 points.");
