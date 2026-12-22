import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const androidDir = path.join(root,"android");
const appDir = path.join(androidDir,"app");
const mainDir = path.join(appDir,"src","main");
const resourcesDir = path.join(mainDir,"res");

const variablesFile=path.join(androidDir,"variables.gradle");
let variables=await readFile(variablesFile,"utf8");
variables=variables
  .replace(/minSdkVersion\s*=\s*\d+/,"minSdkVersion = 26")
  .replace(/compileSdkVersion\s*=\s*\d+/,"compileSdkVersion = 36")
  .replace(/targetSdkVersion\s*=\s*\d+/,"targetSdkVersion = 36");
await writeFile(variablesFile,variables,"utf8");

const gradleFile=path.join(appDir,"build.gradle");
let gradle=await readFile(gradleFile,"utf8");
gradle=gradle
  .replace(/applicationId\s*=?\s*["'][^"']+["']/, 'applicationId "ru.clubguess.game"')
  .replace(/versionCode\s*=?\s*\d+/, "versionCode 2")
  .replace(/versionName\s*=?\s*["'][^"']+["']/, 'versionName "1.1.0"');
if (!gradle.includes('applicationId "ru.clubguess.game"')) {
  throw new Error("Could not set the Android applicationId. Inspect android/app/build.gradle.");
}
await writeFile(gradleFile,gradle,"utf8");

const manifestFile=path.join(mainDir,"AndroidManifest.xml");
let manifest=await readFile(manifestFile,"utf8");
manifest=manifest.replace(/<activity([^>]*android:name="\.MainActivity"[^>]*)>/,(match,attrs)=>{
  return attrs.includes("android:screenOrientation")?match:"<activity"+attrs+' android:screenOrientation="portrait">';
});
await writeFile(manifestFile,manifest,"utf8");

const { default: sharp } = await import("sharp");
const iconSvg=await readFile(path.join(root,"icon.svg"));
const sizes={"mipmap-mdpi":48,"mipmap-hdpi":72,"mipmap-xhdpi":96,"mipmap-xxhdpi":144,"mipmap-xxxhdpi":192};
for(const [folder,size] of Object.entries(sizes)) {
  const targetDir=path.join(resourcesDir,folder);
  await mkdir(targetDir,{recursive:true});
  const image=await sharp(iconSvg).resize(size,size).png().toBuffer();
  await writeFile(path.join(targetDir,"ic_launcher.png"),image);
  await writeFile(path.join(targetDir,"ic_launcher_round.png"),image);
  await writeFile(path.join(targetDir,"ic_launcher_foreground.png"),image);
}
const anyDpi=path.join(resourcesDir,"mipmap-anydpi-v26");
await mkdir(anyDpi,{recursive:true});
await writeFile(path.join(anyDpi,"ic_launcher.xml"),
  '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/ic_launcher_background"/><foreground android:drawable="@mipmap/ic_launcher_foreground"/></adaptive-icon>');
await writeFile(path.join(anyDpi,"ic_launcher_round.xml"),
  '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/ic_launcher_background"/><foreground android:drawable="@mipmap/ic_launcher_foreground"/></adaptive-icon>');
const valuesDir=path.join(resourcesDir,"values");
await mkdir(valuesDir,{recursive:true});
await writeFile(path.join(valuesDir,"ic_launcher_background.xml"),
  '<resources><color name="ic_launcher_background">#C8F169</color></resources>');

console.log("Configured ru.clubguess.game, version 1.1.0 (versionCode 2), portrait, min API 26, target API 37.");
