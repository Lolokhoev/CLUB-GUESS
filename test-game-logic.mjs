import { readFileSync } from "node:fs";
import vm from "node:vm";

const context = { window: {} };
vm.runInNewContext(readFileSync(new URL("./game-logic.js", import.meta.url), "utf8"), context);
const rules=context.window.CLUB_GUESS_RULES;
const score=rules.scorePlayer;
const submit=rules.submitGuess;
const fail=message=>{console.error("GAME RULES TEST FAILED:",message);process.exit(1);};

const career=["Sporting CP","Manchester United","Real Madrid","Juventus","Al Nassr"];
let result=score(career,["Manchester United","Real Madrid","Juventus"]);
if(result.points!==3||result.matches.length!==3) fail("Three matching clubs must score 3.");
result=score(career,["Manchester United","Real Madrid","Chelsea"]);
if(result.points!==2) fail("Two matching clubs must score 2.");
result=score(career,["Manchester United","Chelsea","Arsenal"]);
if(result.points!==1) fail("One matching club must score 1.");
result=score(career,["Chelsea","Arsenal","Liverpool"]);
if(result.points!==0) fail("No matching clubs must score 0.");
result=score(career,["Manchester United","Manchester United","Juventus"]);
if(result.points!==2) fail("A club shown twice must only score once.");
result=score(["Манчестер Юнайтед"],["Манчестер Юнайтед","Реал Мадрид","Ювентус"]);
if(result.points!==1) fail("Russian club names must score correctly.");
result=score(["Bayer Leverkusen"],["Bayer 04 Leverkusen","Liverpool","Real Madrid"]);
if(result.points!==1) fail("Bayer 04 Leverkusen alias must match.");
result=score(["AS Monaco","Barcelona","Brighton & Hove Albion"],["Monaco","Barcelona","Brighton"]);
if(result.points!==3) fail("Monaco and Brighton aliases must match Ansu Fati's clubs.");

const hinted={answerSubmitted:false,hintsUsed:1};
result=submit(hinted,career,["Manchester United","Real Madrid","Juventus"]);
if(!result.correct||result.basePoints!==3||result.points!==2) fail("One hint must reduce a three-point answer to two points.");
const hintedTwo={answerSubmitted:false,hintsUsed:2};
result=submit(hintedTwo,career,["Manchester United","Real Madrid","Chelsea"]);
if(!result.correct||result.basePoints!==2||result.points!==0) fail("Two hints must reduce a two-point answer to zero points.");
const threeHints={answerSubmitted:false,hintsUsed:3};
result=submit(threeHints,["Manchester United"],["Manchester United","Real Madrid","Juventus"]);
if(!result.correct||result.points!==0) fail("Three hints must never produce a negative score.");

const round={answerSubmitted:false,hintsUsed:0};
const wrong=submit(round,["Chelsea"],["Manchester United","Real Madrid","Juventus"]);
if(!wrong.accepted||wrong.correct||round.answerSubmitted||round.wrongGuesses!==1) fail("Wrong guess must not finish the round.");
const retry=submit(round,career,["Manchester United","Real Madrid","Juventus"]);
if(!retry.accepted||!retry.correct||retry.points!==3||!round.answerSubmitted) fail("A correct guess after a mistake must be accepted.");
const afterCorrect=submit(round,career,["Manchester United","Real Madrid","Juventus"]);
if(afterCorrect.accepted) fail("Further guesses must be blocked after a correct answer.");

const kane=["Leyton Orient","Millwall","Norwich City","Leicester City","Tottenham Hotspur","Bayern Munich"];
if(score(kane,["Tottenham Hotspur","Bayern Munich","Chelsea"]).points!==2) fail("Harry Kane career record must include Tottenham and Bayern.");
const loftus=["Chelsea","Crystal Palace","Fulham","AC Milan"];
if(score(loftus,["Chelsea","Fulham","AC Milan"]).points!==3) fail("Loftus-Cheek career record must match Chelsea, Fulham and Milan.");

console.log("PASS: retries stay open after errors, correct answers lock the round, hints and club aliases score correctly.");
