import * as THREE from 'three';
import './style.css';
import './hub.css';
import './hub.js';
import { createRng, getDailyKey, getModeTarget, hashSeed, nearestLane, wrapLane, QUARTER_TURN } from './game-logic.js';

const $ = (selector) => document.querySelector(selector);
const canvas = $('#game-canvas');
const homeScreen = $('#home-screen');
const gameScreen = $('#game-screen');
const pauseScreen = $('#pause-screen');
const resultScreen = $('#result-screen');
const toast = $('#toast');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05070d);
scene.fog = new THREE.FogExp2(0x05070d, 0.009);

const camera = new THREE.PerspectiveCamera(66, window.innerWidth / window.innerHeight, 0.1, 180);
camera.position.set(0, 0, 8);
camera.lookAt(0, 0, -13);

scene.add(new THREE.AmbientLight(0x829bb5, 1.25));
const cyanLight = new THREE.PointLight(0x4bddea, 24, 38, 2);
cyanLight.position.set(-2, 2, 3);
scene.add(cyanLight);
const blueLight = new THREE.PointLight(0x3e68ff, 18, 54, 2);
blueLight.position.set(3, -2, -24);
scene.add(blueLight);

const corridor = new THREE.Group();
scene.add(corridor);
const wallMaterial = new THREE.MeshBasicMaterial({
  color: 0x153144,
  transparent: true,
  opacity: 0.12,
  side: THREE.DoubleSide,
  depthWrite: false
});
const tunnelLength = 126;
const tunnelCenter = -50;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(6.2, tunnelLength), wallMaterial);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, -3.1, tunnelCenter);
corridor.add(floor);
const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(6.2, tunnelLength), wallMaterial.clone());
ceiling.material.opacity = 0.055;
ceiling.rotation.x = Math.PI / 2;
ceiling.position.set(0, 3.1, tunnelCenter);
corridor.add(ceiling);
for (const x of [-3.1, 3.1]) {
  const side = new THREE.Mesh(new THREE.PlaneGeometry(tunnelLength, 6.2), wallMaterial.clone());
  side.material.opacity = 0.075;
  side.rotation.y = Math.PI / 2;
  side.position.set(x, 0, tunnelCenter);
  corridor.add(side);
}
const railMaterial = new THREE.MeshBasicMaterial({ color: 0x2a8299, transparent: true, opacity: 0.53 });
for (const x of [-3.1, 3.1]) {
  for (const y of [-3.1, 3.1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, tunnelLength), railMaterial);
    rail.position.set(x, y, tunnelCenter);
    corridor.add(rail);
  }
}
const crossMaterial = new THREE.MeshBasicMaterial({ color: 0x24526a, transparent: true, opacity: 0.2 });
for (let z = 10; z >= -110; z -= 10) {
  const horizontal = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.018, 0.018), crossMaterial);
  horizontal.position.set(0, 3.06, z);
  corridor.add(horizontal);
  const lower = horizontal.clone();
  lower.position.y = -3.06;
  corridor.add(lower);
  const vertical = new THREE.Mesh(new THREE.BoxGeometry(0.018, 6.2, 0.018), crossMaterial);
  vertical.position.set(-3.06, 0, z);
  corridor.add(vertical);
  const right = vertical.clone();
  right.position.x = 3.06;
  corridor.add(right);
}

const starPositions = [];
for (let i = 0; i < 420; i += 1) {
  starPositions.push((Math.random() - 0.5) * 32, (Math.random() - 0.5) * 32, -Math.random() * 124 + 12);
}
const starGeometry = new THREE.BufferGeometry();
starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
scene.add(new THREE.Points(
  starGeometry,
  new THREE.PointsMaterial({ color: 0x89b2ca, size: 0.045, transparent: true, opacity: 0.62, sizeAttenuation: true })
));

const laneRadius = 2.56;
const laneAngles = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
const player = new THREE.Group();
const playerCore = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.31, 2),
  new THREE.MeshStandardMaterial({ color: 0xe7fbff, emissive: 0x2dbbce, emissiveIntensity: 1.55, metalness: 0.35, roughness: 0.18 })
);
player.add(playerCore);
const playerHalo = new THREE.Mesh(
  new THREE.TorusGeometry(0.49, 0.025, 8, 48),
  new THREE.MeshBasicMaterial({ color: 0x64eff5, transparent: true, opacity: 0.9 })
);
playerHalo.rotation.x = Math.PI / 2;
player.add(playerHalo);

const playerLight = new THREE.PointLight(0x51e6f0, 7, 7, 2);
player.add(playerLight);
const trailDots = [];
for (let i = 0; i < 8; i += 1) {
  const size = 0.075 - i * 0.005;
  const dot = new THREE.Mesh(
    new THREE.IcosahedronGeometry(size, 0),
    new THREE.MeshBasicMaterial({ color: 0x51e6f0, transparent: true, opacity: 0.26 * (1 - i / 9) })
  );
  dot.position.set(0, 0, 0.18 + i * 0.15);
  player.add(dot);
  trailDots.push(dot);
}
scene.add(player);

const gateRing = new THREE.TorusGeometry(2.57, 0.022, 7, 64);
const gateRingMaterial = new THREE.MeshBasicMaterial({ color: 0x3c9eaf, transparent: true, opacity: 0.72 });
const obstacleMaterial = new THREE.MeshStandardMaterial({
  color: 0xff5478,
  emissive: 0x8f1237,
  emissiveIntensity: 1.15,
  metalness: 0.16,
  roughness: 0.28
});
const edgeMaterial = new THREE.LineBasicMaterial({ color: 0xffb3c4, transparent: true, opacity: 0.8 });
const safeMaterial = new THREE.MeshBasicMaterial({ color: 0x62e5ee, transparent: true, opacity: 0.95 });

const coreSkinPalette = {
  'core-axiom': { color: 0xe7fbff, emissive: 0x2dbbce, power: 1.55 },
  'core-prism': { color: 0xe8e0ff, emissive: 0x927eff, power: 1.9 },
  'core-volt': { color: 0xf0ffdb, emissive: 0x9fe947, power: 1.7 },
  'core-ember': { color: 0xffe1d6, emissive: 0xff744e, power: 1.85 }
};
const auraSkinPalette = {
  'aura-aqua': 0x64eff5,
  'aura-violet': 0xa18cff,
  'aura-solar': 0xffca76
};
const trailSkinPalette = {
  'trail-ion': 0x51e6f0,
  'trail-orbit': 0xa18cff,
  'trail-pulse': 0xff946f
};
function applyEquippedCosmetics(equipment = {}) {
  const core = coreSkinPalette[equipment.core] || coreSkinPalette['core-axiom'];
  const aura = auraSkinPalette[equipment.aura] || auraSkinPalette['aura-aqua'];
  const trail = trailSkinPalette[equipment.trail] || trailSkinPalette['trail-ion'];
  playerCore.material.color.setHex(core.color);
  playerCore.material.emissive.setHex(core.emissive);
  playerCore.material.emissiveIntensity = core.power;
  playerHalo.material.color.setHex(aura);
  playerLight.color.setHex(trail);
  trailDots.forEach((dot, index) => {
    dot.material.color.setHex(trail);
    dot.material.opacity = 0.26 * (1 - index / trailDots.length);
  });
  gateRingMaterial.color.setHex(aura);
  safeMaterial.color.setHex(aura);
}
window.addEventListener('axiom:cosmetic-change', (event) => {
  applyEquippedCosmetics(event.detail || {});
});
if (typeof window.AXIOM_GET_EQUIPMENT === 'function') {
  applyEquippedCosmetics(window.AXIOM_GET_EQUIPMENT());
}


let gates = [];
let lane = 0;
let currentAngle = 0;
let targetAngle = 0;
let score = 0;
let best = readNumber('axiom-best', 0);
let level = readNumber('axiom-level', 1);
let speed = 7.3;
let elapsed = 0;
let remaining = 45;
let playing = false;
let paused = false;
let mode = 'survival';
let runTarget = Infinity;
let sequence = 0;
let rng = Math.random;
let dailyKey = getDailyKey();
let successfulLevel = false;
let warningShownFor = -1;
let toastTimeout = 0;
let soundEnabled = false;
let audioContext = null;
let dialDragging = false;
let lastDialAngle = 0;
let dialAccumulator = 0;
let lastFrame = 0;

function readNumber(key, fallback) {
  try {
    const value = Number(localStorage.getItem(key));
    return Number.isFinite(value) && value >= 0 ? value : fallback;
  } catch {
    return fallback;
  }
}

function writeValue(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Local storage is optional; the game remains playable without it.
  }
}

function setScreen(active) {
  for (const screen of [homeScreen, gameScreen, pauseScreen, resultScreen]) {
    screen.classList.toggle('active', screen === active);
  }
}

function updateHome() {
  $('#best-value').textContent = String(best);
  $('#level-label').textContent = 'ОТКРЫТ УРОВЕНЬ ' + String(level).padStart(2, '0');
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('visible');
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove('visible'), 900);
}

function playTone(frequency = 480, duration = 0.055, volume = 0.035) {
  if (!soundEnabled) return;
  try {
    audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch {
    // Audio is optional on devices where Web Audio is unavailable.
  }
}

function setLane(nextLane, showFeedback = true) {
  if (!playing || paused) return;
  const active = gates[0];
  const inverted = mode === 'chaos' && active && active.controlInverted && active.z > -5 && active.z < 1;
  const direction = nextLane > 0 ? 1 : -1;
  lane = wrapLane(lane + (inverted ? -direction : direction));
  targetAngle = laneAngles[lane];
  $('#face-label').textContent = 'ГРАНЬ ' + String(lane + 1).padStart(2, '0') + ' / 04';
  $('#twist-pad').setAttribute('aria-valuenow', String(lane));
  $('#dial-needle').style.transform = 'rotate(' + (lane * 90) + 'deg)';
  if (showFeedback) playTone(420 + lane * 65, 0.045, 0.025);
  if (navigator.vibrate && readNumber('axiom-vibration', 1) === 1) navigator.vibrate(8);
}

function lanePosition(index) {
  const angle = laneAngles[index];
  return { x: Math.cos(angle) * laneRadius, y: Math.sin(angle) * laneRadius };
}

function createGate(z, index) {
  const group = new THREE.Group();
  group.position.z = z;
  const ring = new THREE.Mesh(gateRing, gateRingMaterial);
  group.add(ring);

  const safeLane = Math.floor(rng() * 4);
  const blocked = [];
  for (let i = 0; i < 4; i += 1) {
    if (i === safeLane) continue;
    const pos = lanePosition(i);
    const obstacle = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.22, 0.52), obstacleMaterial);
    obstacle.position.set(pos.x, pos.y, 0);
    obstacle.rotation.z = laneAngles[i] + Math.PI / 2;
    group.add(obstacle);
    const outline = new THREE.LineSegments(new THREE.EdgesGeometry(obstacle.geometry), edgeMaterial);
    outline.position.copy(obstacle.position);
    outline.rotation.copy(obstacle.rotation);
    group.add(outline);
    blocked.push(i);
  }

  const safePos = lanePosition(safeLane);
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 12), safeMaterial);
  marker.position.set(safePos.x, safePos.y, 0.04);
  group.add(marker);

  const controlInverted = mode === 'chaos' && index % 2 === 1;
  scene.add(group);
  return { group, z, safeLane, blocked, controlInverted, checked: false, index };
}

function clearGates() {
  for (const gate of gates) scene.remove(gate.group);
  gates = [];
}

function seedGates() {
  clearGates();
  for (let i = 0; i < 8; i += 1) gates.push(createGate(-16 - i * 12, i));
}

function updateHud() {
  $('#score-value').textContent = String(score);
  $('#run-subtitle').textContent = mode === 'levels'
    ? 'УРОВЕНЬ ' + String(level).padStart(2, '0') + ' · ' + score + '/' + runTarget
    : mode === 'daily'
      ? 'DAILY · ' + score + '/' + runTarget
      : mode === 'sprint'
        ? 'SPRINT · ' + score + ' ВОРОТ'
        : 'ВОРОТА ' + String(score + 1).padStart(2, '0');
  $('#timer-label').textContent = mode === 'sprint'
    ? 'ОСТАЛОСЬ ' + Math.max(0, Math.ceil(remaining)) + ' СЕК'
    : mode === 'levels' || mode === 'daily'
      ? 'ПРОЙДЕНО ' + score + ' / ' + runTarget
      : mode === 'chaos'
        ? 'ГРАВИТАЦИЯ НЕСТАБИЛЬНА'
        : 'БЕСКОНЕЧНЫЙ РЕЖИМ';
}

function startGame(nextMode = mode) {
  mode = nextMode;
  if (mode === 'levels') level = Math.max(1, level);
  score = 0;
  elapsed = 0;
  remaining = 45;
  lane = 0;
  currentAngle = laneAngles[0];
  targetAngle = laneAngles[0];
  sequence = 0;
  warningShownFor = -1;
  successfulLevel = false;
  speed = mode === 'levels' ? 7.3 + Math.min(level - 1, 10) * 0.28 : 7.3;

  const seed = mode === 'daily'
    ? hashSeed(getDailyKey())
    : (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  rng = createRng(seed);
  runTarget = getModeTarget(mode);

  player.visible = true;
  player.position.set(laneRadius, 0, 1.8);
  player.rotation.set(0, 0, 0);
  camera.position.set(0, 0, 8);
  camera.lookAt(0, 0, -13);
  seedGates();
  $('#mode-label').textContent = mode.toUpperCase();
  $('#face-label').textContent = 'ГРАНЬ 01 / 04';
  $('#dial-needle').style.transform = 'rotate(0deg)';
  $('#twist-pad').setAttribute('aria-valuenow', '0');
  $('#warning-label').classList.remove('visible');
  updateHud();
  playing = true;
  paused = false;
  setScreen(gameScreen);
}

function finishRun(success, message) {
  if (!playing && !paused) return;
  playing = false;
  paused = false;
  successfulLevel = Boolean(success && mode === 'levels');

  const recordKey = 'axiom-best-' + mode;
  const modeBest = readNumber(recordKey, 0);
  if (score > modeBest) writeValue(recordKey, score);
  if (score > best) {
    best = score;
    writeValue('axiom-best', best);
  }
  const completedLevel = level;
  if (successfulLevel && level < 12) {
    level += 1;
    writeValue('axiom-level', level);
  }
  if (mode === 'daily') {
    const key = 'axiom-daily-' + dailyKey;
    if (score > readNumber(key, 0)) writeValue(key, score);
  }


  const reward = Math.max(8, score * 3 + (success ? 15 : 5));
  const shardBalance = readNumber('axiom-shards', 0) + reward;
  writeValue('axiom-shards', shardBalance);
  writeValue('axiom-runs', readNumber('axiom-runs', 0) + 1);
  writeValue('axiom-total-gates', readNumber('axiom-total-gates', 0) + score);

  $('#result-kicker').textContent = success ? 'RUN COMPLETE' : 'RUN TERMINATED';
  $('#result-title').innerHTML = success
    ? 'ГРАНИЦА<br><em>ПРЕОДОЛЕНА</em>'
    : 'ПРОСТРАНСТВО<br><em>СЛОМАЛОСЬ</em>';
  $('#result-description').textContent = message || (success ? 'Маршрут пройден.' : 'Ты столкнулся с закрытой гранью. Попробуй ещё раз.');
  $('#result-description').textContent += '  ·  +' + reward + ' SHARDS';
  $('#final-score').textContent = String(score);
  $('#best-result').textContent = 'ЛУЧШИЙ РЕЗУЛЬТАТ: ' + Math.max(best, modeBest);
  $('#next-level-button').hidden = !successfulLevel || completedLevel >= 12;
  $('#retry-button').hidden = successfulLevel && completedLevel < 12;
  $('#retry-button').querySelector('span').textContent = 'ЕЩЁ РАЗ';
  updateHome();
  setScreen(resultScreen);
  window.dispatchEvent(new CustomEvent('axiom:run-finished', { detail: { score, mode, reward, success } }));
  playTone(success ? 680 : 150, 0.18, 0.045);
  if (navigator.vibrate && readNumber('axiom-vibration', 1) === 1) navigator.vibrate(success ? [15, 30, 45] : [45, 50, 90]);
}

function spawnNextGate() {
  const farthest = gates.length ? gates[gates.length - 1].z : -16;
  gates.push(createGate(farthest - 12, sequence++));
}

function updateGame(delta) {
  if (!playing || paused) return;
  elapsed += delta;
  if (mode === 'sprint') {
    remaining = Math.max(0, 45 - elapsed);
    if (remaining <= 0) {
      finishRun(true, 'Время закончилось. Результат зафиксирован.');
      return;
    }
  }

  speed = Math.min((mode === 'levels' ? 7.3 + Math.min(level - 1, 10) * 0.28 : 7.3) + score * 0.13, 13.2);
  currentAngle += Math.atan2(Math.sin(targetAngle - currentAngle), Math.cos(targetAngle - currentAngle)) * Math.min(1, delta * 10);
  const playerX = Math.cos(currentAngle) * laneRadius;
  const playerY = Math.sin(currentAngle) * laneRadius;
  player.position.set(playerX, playerY, 1.8);
  player.rotation.z += delta * 1.35;
  playerCore.rotation.x += delta * 0.85;
  playerCore.rotation.y += delta * 1.2;
  playerHalo.rotation.z += delta * 0.55;
  camera.position.x += (playerX * 0.045 - camera.position.x) * Math.min(1, delta * 2);
  camera.position.y += (playerY * 0.045 - camera.position.y) * Math.min(1, delta * 2);
  camera.position.z = 8;
  camera.lookAt(0, 0, -13);
  cyanLight.position.set(playerX * 0.35, playerY * 0.35, 3);

  let warning = false;
  for (let i = 0; i < gates.length; i += 1) {
    const gate = gates[i];
    const previousZ = gate.z;
    gate.z += speed * delta;
    gate.group.position.z = gate.z;

    if (mode === 'chaos' && gate.controlInverted && gate.z > -5 && gate.z < 2) {
      warning = true;
      if (warningShownFor !== gate.index) {
        warningShownFor = gate.index;
        showToast('ПОВОРОТ ИНВЕРТИРОВАН');
      }
    }

    if (!gate.checked && previousZ < 1.8 && gate.z >= 1.8) {
      gate.checked = true;
      if (gate.blocked.includes(lane)) {
        finishRun(false, 'Неверная грань. Следующие ворота уже близко.');
        return;
      }
      score += 1;
      playTone(560 + Math.min(score, 10) * 22, 0.05, 0.02);
      updateHud();
      if ((mode === 'levels' || mode === 'daily') && score >= runTarget) {
        finishRun(true, mode === 'daily' ? 'Ежедневное испытание пройдено.' : 'Уровень пройден. Следующий этап открыт.');
        return;
      }
    }
  }
  $('#warning-label').classList.toggle('visible', warning);

  for (let i = gates.length - 1; i >= 0; i -= 1) {
    if (gates[i].z > 7) {
      scene.remove(gates[i].group);
      gates.splice(i, 1);
    }
  }
  while (gates.length < 8) spawnNextGate();
  updateHud();
}

function pauseGame() {
  if (!playing) return;
  paused = true;
  setScreen(pauseScreen);
}

function resumeGame() {
  if (!paused) return;
  paused = false;
  setScreen(gameScreen);
}

function returnHome() {
  playing = false;
  paused = false;
  $('#warning-label').classList.remove('visible');
  setScreen(homeScreen);
  updateHome();
}

const modeButtons = Array.from(document.querySelectorAll('[data-mode]'));
let selectedMode = 'survival';
for (const button of modeButtons) {
  button.addEventListener('click', () => {
    selectedMode = button.dataset.mode;
    for (const item of modeButtons) item.classList.toggle('selected', item === button);
  });
}
$('#play-button').addEventListener('click', () => startGame(selectedMode));
$('#daily-button').addEventListener('click', () => {
  dailyKey = getDailyKey();
  startGame('daily');
});
$('#exit-button').addEventListener('click', returnHome);
$('#pause-button').addEventListener('click', pauseGame);
$('#resume-button').addEventListener('click', resumeGame);
$('#pause-menu-button').addEventListener('click', returnHome);
$('#retry-button').addEventListener('click', () => startGame(mode));
$('#next-level-button').addEventListener('click', () => startGame('levels'));
$('#result-menu-button').addEventListener('click', returnHome);

let pointerAngle = 0;
function getDialAngle(event) {
  const bounds = $('#twist-pad').getBoundingClientRect();
  return Math.atan2(event.clientY - bounds.top - bounds.height / 2, event.clientX - bounds.left - bounds.width / 2);
}

$('#twist-pad').addEventListener('pointerdown', (event) => {
  if (!playing || paused) return;
  event.preventDefault();
  dialDragging = true;
  pointerAngle = getDialAngle(event);
  dialAccumulator = 0;
  $('#twist-pad').setPointerCapture(event.pointerId);
});
$('#twist-pad').addEventListener('pointermove', (event) => {
  if (!dialDragging || !playing || paused) return;
  event.preventDefault();
  const angle = getDialAngle(event);
  const change = Math.atan2(Math.sin(angle - pointerAngle), Math.cos(angle - pointerAngle));
  dialAccumulator += change;
  pointerAngle = angle;
  while (dialAccumulator >= QUARTER_TURN) {
    setLane(1);
    dialAccumulator -= QUARTER_TURN;
  }
  while (dialAccumulator <= -QUARTER_TURN) {
    setLane(-1);
    dialAccumulator += QUARTER_TURN;
  }
});
function stopDial() {
  dialDragging = false;
  dialAccumulator = 0;
}
$('#twist-pad').addEventListener('pointerup', stopDial);
$('#twist-pad').addEventListener('pointercancel', stopDial);
$('#twist-pad').addEventListener('lostpointercapture', stopDial);

window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft' || event.key.toLowerCase() === 'a') {
    event.preventDefault();
    setLane(-1);
  } else if (event.key === 'ArrowRight' || event.key.toLowerCase() === 'd') {
    event.preventDefault();
    setLane(1);
  } else if (event.key === 'Escape' || event.key === ' ') {
    event.preventDefault();
    if (playing) pauseGame();
    else if (paused) resumeGame();
  }
});

$('#sound-button').addEventListener('click', async () => {
  soundEnabled = !soundEnabled;
  writeValue('axiom-sound', soundEnabled ? 1 : 0);
  $('#sound-button').textContent = soundEnabled ? '♫' : '◖';
  $('#sound-button').setAttribute('aria-label', soundEnabled ? 'Звук включён' : 'Звук выключен');
  if (soundEnabled) {
    playTone(600, 0.08, 0.025);
    showToast('ЗВУК ВКЛЮЧЁН');
  } else {
    showToast('ЗВУК ВЫКЛЮЧЕН');
  }
});

function resize() {
  const width = Math.max(1, window.innerWidth);
  const height = Math.max(1, window.innerHeight);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
}
window.addEventListener('resize', resize);

player.position.set(laneRadius, 0, 1.8);
soundEnabled = readNumber('axiom-sound', 0) === 1;
$('#sound-button').textContent = soundEnabled ? '♫' : '◖';
$('#sound-button').setAttribute('aria-label', soundEnabled ? 'Звук включён' : 'Звук выключен');
updateHome();
const clock = new THREE.Clock();

function animate(now) {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.04);
  lastFrame = now;
  if (playing && !paused) updateGame(delta);
  if (!playing) {
    playerCore.rotation.y += delta * 0.24;
    playerHalo.rotation.z += delta * 0.16;
    player.rotation.z += delta * 0.08;
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
