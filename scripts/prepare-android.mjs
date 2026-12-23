import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const androidRoot = path.resolve('android');
const variablesPath = path.join(androidRoot, 'variables.gradle');
const appGradlePath = path.join(androidRoot, 'app', 'build.gradle');
const manifestPath = path.join(androidRoot, 'app', 'src', 'main', 'AndroidManifest.xml');

let variables = await readFile(variablesPath, 'utf8');
variables = variables
  .replace(/minSdkVersion\s*=\s*\d+/, 'minSdkVersion = 26')
  .replace(/compileSdkVersion\s*=\s*\d+/, 'compileSdkVersion = 36')
  .replace(/targetSdkVersion\s*=\s*\d+/, 'targetSdkVersion = 36');
await writeFile(variablesPath, variables, 'utf8');

let gradle = await readFile(appGradlePath, 'utf8');
gradle = gradle
  .replace(/applicationId\s*=?\s*["'][^"']+["']/, 'applicationId "com.parkshift.puzzle"')
  .replace(/versionCode\s*=?\s*\d+/, 'versionCode 1')
  .replace(/versionName\s*=?\s*["'][^"']+["']/, 'versionName "1.0.0"');
if (!gradle.includes('com.parkshift.puzzle')) {
  throw new Error('Could not set Android applicationId in android/app/build.gradle');
}
await writeFile(appGradlePath, gradle, 'utf8');

let manifest = await readFile(manifestPath, 'utf8');
manifest = manifest.replace(/<activity([^>]*android:name="\.MainActivity"[^>]*)>/, (match, attributes) => {
  if (attributes.includes('android:screenOrientation')) return match;
  return '<activity' + attributes + ' android:screenOrientation="portrait">';
});
await writeFile(manifestPath, manifest, 'utf8');

console.log('Android configured: com.parkshift.puzzle, version 0.1.0, portrait, API 26-36.');
