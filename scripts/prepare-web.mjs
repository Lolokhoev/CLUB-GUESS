import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";

const root = process.cwd();
const webDir = path.join(root, "www");
await mkdir(webDir, { recursive: true });

const staticFiles = [
  "index.html",
  "styles.css",
  "app.js",
  "game-logic.js",
  "data.js",
  "names-ru.js",
  "roster.js",
  "manifest.webmanifest",
  "icon.svg",
  "privacy-policy.html",
  "sw.js"
];
for (const file of staticFiles) {
  await copyFile(path.join(root, file), path.join(webDir, file));
}

const teamSource = await readFile(path.join(root, "teams.js"), "utf8");
const context = { window: {} };
vm.runInNewContext(teamSource, context);
const teams = context.window.CLUB_GUESS_TEAMS || [];
const dataStatus = context.window.CLUB_GUESS_DATA_STATUS || {};
const crestDir = path.join(webDir, "assets", "crests");
await mkdir(crestDir, { recursive: true });

let cursor = 0;
let saved = 0;
const workers = Array.from({ length: 10 }, async () => {
  while (cursor < teams.length) {
    const index = cursor++;
    const team = teams[index];
    if (!team.logo || !/^https:\/\//i.test(team.logo)) continue;
    try {
      const response = await fetch(team.logo, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const contentType = response.headers.get("content-type") || "";
      if (!contentType.startsWith("image/")) throw new Error("Not an image");
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length < 100 || bytes.length > 2_000_000) throw new Error("Unexpected image size");
      const extension = contentType.includes("svg") ? "svg" : contentType.includes("webp") ? "webp" : "png";
      const file = path.join(crestDir, String(team.id) + "." + extension);
      await writeFile(file, bytes);
      team.logo = "./assets/crests/" + team.id + "." + extension;
      saved++;
    } catch (error) {
      console.warn("Crest not bundled for " + team.name + ": " + error.message);
      team.logo = "";
    }
  }
});
await Promise.all(workers);

const teamsOutput = "window.CLUB_GUESS_TEAMS = " + JSON.stringify(teams) + ";\n" +
  "window.CLUB_GUESS_DATA_STATUS = " + JSON.stringify(dataStatus) + ";\n";
await writeFile(path.join(webDir, "teams.js"), teamsOutput, "utf8");

const { default: sharp } = await import("sharp");
const iconSvg = await readFile(path.join(root, "icon.svg"));
await sharp(iconSvg).resize(512, 512).png().toFile(path.join(webDir, "icon-512.png"));

const manifestPath = path.join(webDir, "manifest.webmanifest");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
manifest.icons = [
  { src: "./icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
  { src: "./icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }
];
await writeFile(manifestPath, JSON.stringify(manifest, null, 2), "utf8");

console.log("Prepared web assets: " + teams.length + " clubs, " + saved + " bundled crests.");
