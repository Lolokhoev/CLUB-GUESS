import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const webRoot = path.join(root,"www");
const shotsDir = path.join(root,"store","screenshots");
await mkdir(shotsDir,{recursive:true});

const types={
  ".html":"text/html; charset=utf-8",
  ".js":"text/javascript; charset=utf-8",
  ".css":"text/css; charset=utf-8",
  ".json":"application/json",
  ".webmanifest":"application/manifest+json",
  ".svg":"image/svg+xml",
  ".png":"image/png",
  ".jpg":"image/jpeg",
  ".webp":"image/webp"
};
const server=createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,"http://127.0.0.1");
    const pathname=decodeURIComponent(url.pathname==="/" ? "/index.html" : url.pathname);
    const target=path.resolve(webRoot,"."+pathname);
    if(!target.startsWith(webRoot+path.sep) && target!==path.join(webRoot,"index.html")) {
      res.writeHead(403);res.end("Forbidden");return;
    }
    const body=await readFile(target);
    res.writeHead(200,{"content-type":types[path.extname(target)]||"application/octet-stream"});
    res.end(body);
  } catch {
    res.writeHead(404);res.end("Not found");
  }
});
await new Promise(resolve=>server.listen(4173,"127.0.0.1",resolve));

let browser;
try {
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext({
    viewport:{width:720,height:1280},
    deviceScaleFactor:1.5,
    isMobile:true,
    hasTouch:true,
    locale:"ru-RU"
  });
  const page=await context.newPage();
  const pageErrors=[];
  page.on("pageerror",error=>pageErrors.push(error.message));
  await page.goto("http://127.0.0.1:4173/",{waitUntil:"networkidle",timeout:60000});
  if(!(await page.locator("#homeScreen").isVisible())) throw new Error("Home screen did not open.");
  const playerCount=await page.evaluate(()=>window.CLUB_GUESS_DEBUG.data.length);
  if(playerCount<4500) throw new Error("Player data is incomplete: "+playerCount);
  await page.screenshot({path:path.join(shotsDir,"01-home.png")});

  await page.locator("#openPlayButton").click();
  await page.screenshot({path:path.join(shotsDir,"02-match-setup.png")});

  await page.locator("#launchMatchButton").click();
  if(!(await page.locator("#gameScreen").isVisible())) throw new Error("Game screen did not open.");
  await page.waitForTimeout(800);
  await page.screenshot({path:path.join(shotsDir,"03-round-three-clubs.png")});

  const validPlayer=await page.evaluate(()=>{
    const debug=window.CLUB_GUESS_DEBUG;
    const match=debug.getMatch();
    const candidate=debug.data.find(player=>debug.scorePlayer(player,match.clubs).points>0);
    return candidate ? {name:candidate.name,russianName:candidate.russianName} : null;
  });
  if(!validPlayer) throw new Error("No valid answer found for the current round.");
  await page.locator("#answerInput").fill(validPlayer.russianName||validPlayer.name);
  await page.waitForTimeout(350);
  if(!(await page.locator(".player-suggestion").count())) throw new Error("Player autocomplete returned no suggestion.");
  await page.screenshot({path:path.join(shotsDir,"04-player-search.png")});
  await page.locator(".player-suggestion").first().click();
  const submitted=await page.evaluate(()=>window.CLUB_GUESS_DEBUG.getMatch().answerSubmitted);
  const answerPoints=await page.evaluate(()=>window.CLUB_GUESS_DEBUG.getMatch().answerPoints);
  if(!submitted) throw new Error("Answer was not locked after selection.");
  if(![1,2,3].includes(answerPoints)) throw new Error("A correct single answer must award 1, 2 or 3 points.");
  const inputDisabled=await page.locator("#answerInput").isDisabled();
  if(!inputDisabled) throw new Error("A second attempt is still available after the first answer.");
  await page.screenshot({path:path.join(shotsDir,"05-answer-feedback.png")});
  await page.evaluate(()=>{const match=window.CLUB_GUESS_DEBUG.getMatch();match.round=match.totalRounds;});
  await page.locator("#nextButton").click();
  if(!(await page.locator("#resultScreen").isVisible())) throw new Error("Result screen did not open.");
  await page.screenshot({path:path.join(shotsDir,"06-result.png")});

  await page.locator("#menuButton").click();
  await page.locator('.nav-item[data-nav="statsScreen"]').click();
  if(!(await page.locator("#statsScreen").isVisible())) throw new Error("Stats navigation failed.");
  await page.screenshot({path:path.join(shotsDir,"07-statistics.png")});

  await page.locator('.nav-item[data-nav="settingsScreen"]').click();
  await page.locator('[data-theme-choice="light"]').click();
  await page.waitForTimeout(350);
  const theme=await page.evaluate(()=>document.body.dataset.theme);
  if(theme!=="light") throw new Error("Light theme did not activate.");
  await page.screenshot({path:path.join(shotsDir,"08-light-theme-settings.png")});

  await page.locator('[data-theme-choice="dark"]').click();
  await page.waitForTimeout(350);
  const darkTheme=await page.evaluate(()=>document.body.dataset.theme);
  if(darkTheme!=="dark") throw new Error("Dark theme did not activate.");

  await page.locator("#homeBrand").click();
  await page.locator("#openPlayButton").click();
  await page.locator('[data-mode="choice"]').click();
  await page.locator("#launchMatchButton").click();
  if(await page.locator("#choiceOptions .choice-player").count()!==4) throw new Error("Four-choice mode must show exactly four players.");
  await page.screenshot({path:path.join(shotsDir,"09-four-choice-mode.png")});
  await page.locator("#choiceOptions .choice-player").first().click();
  const choiceLocked=await page.evaluate(()=>window.CLUB_GUESS_DEBUG.getMatch().answerSubmitted);
  if(!choiceLocked || !(await page.locator("#nextButton").isEnabled())) throw new Error("Four-choice answer did not consume the attempt.");

  page.once("dialog",dialog=>dialog.accept());
  await page.locator("#exitButton").click();
  if(pageErrors.length) throw new Error("Browser errors: "+pageErrors.join(" | "));
  console.log("PASS: home, setup, game, autocomplete, single-answer scoring/lockout, choice mode, results, stats and both themes.");
  console.log("Screenshots saved to store/screenshots.");
} finally {
  if(browser) await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
