import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';

// ------------------------------------------------------------
// INGUSh ESCAPE: Malsag — fictional story in a culturally grounded
// mountain Ingush environment. Three.js low-poly mobile prototype.
// ------------------------------------------------------------
const root = document.querySelector('#game');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9aa9a8);
scene.fog = new THREE.FogExp2(0x9aa9a8, 0.0065);

const camera = new THREE.PerspectiveCamera(64, innerWidth / innerHeight, 0.1, 320);
camera.position.set(0, 2.2, 8);

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
root.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xdce9e8, 0x554537, 2.0));
const sun = new THREE.DirectionalLight(0xffdfb1, 2.1);
sun.position.set(-34, 55, 24);
scene.add(sun);

const mat = (color, roughness = 1, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const mats = {
  ground: mat(0x827b69), path: mat(0x9b8b70), stone: mat(0x827f75), paleStone: mat(0xa49b88),
  darkStone: mat(0x494941), roof: mat(0x514b43), wood: mat(0x574431), darkWood: mat(0x2d2923),
  iron: mat(0x4b514d, 0.72, { metalness: 0.65 }), cloth: mat(0x37332f), dustyCloth: mat(0x51463b),
  trousers: mat(0x514b41), skin: mat(0x956f55), mud: mat(0x302b25), rope: mat(0x9a8663),
  straw: mat(0x887344), water: mat(0x344c50), black: mat(0x1e211f), pale: mat(0xd5c8ae),
  greenery: mat(0x435644)
};
const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
const world = new THREE.Group();
scene.add(world);
const colliders = [];
const interactables = [];

function box(parent, x, y, z, sx, sy, sz, material, cast = false) {
  const mesh = new THREE.Mesh(boxGeometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = cast;
  parent.add(mesh);
  return mesh;
}
function addCollider(x, z, w, d) {
  const collider = { x, z, w, d, active: true };
  colliders.push(collider);
  return collider;
}
function addPath(x, z, sx, sz, tone = mats.path) {
  box(world, x, -0.02, z, sx, 0.06, sz, tone);
}
function lowWall(x, z, length, rotation = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotation;
  world.add(g);
  for (let i = 0; i <= length; i += 0.85) {
    box(g, i - length / 2, 0.48, 0, 0.72, 0.92, 0.72, mats.stone);
  }
  box(g, 0, 0.92, 0, length, 0.18, 0.9, mats.paleStone);
  addCollider(x, z, length, 0.9);
}
function mountain(x, z, radius, height, color) {
  const geometry = new THREE.ConeGeometry(radius, height, 6, 1);
  const mesh = new THREE.Mesh(geometry, mat(color));
  mesh.position.set(x, height / 2 - 1.5, z);
  mesh.rotation.y = (x + z) * 0.013;
  scene.add(mesh);
}
function createTower(x, z, height, width = 4.4) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  world.add(g);
  const base = width * 0.56;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(base * 0.72, base, height, 4, 1, false), mats.stone);
  shaft.rotation.y = Math.PI / 4;
  shaft.position.y = height / 2;
  g.add(shaft);
  // Narrow defensive openings on the visible faces; no European battlements.
  const slitY = [height * 0.28, height * 0.48, height * 0.68, height * 0.84];
  for (let i = 0; i < slitY.length; i++) {
    const slit = box(g, 0, slitY[i], base * 0.72 + 0.025, 0.16, 0.62, 0.045, mats.darkStone);
    slit.position.x = (i % 2 === 0 ? -0.42 : 0.42);
    slit.position.z = base * 0.58 + 0.05;
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(base * 0.78, Math.max(1.3, width * 0.58), 4), mats.darkStone);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = height + Math.max(1.3, width * 0.58) / 2;
  g.add(roof);
  addCollider(x, z, width, width);
  return g;
}
function createStoneHouse(x, z, w, d, h = 3.2) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  world.add(g);
  box(g, 0, h / 2, 0, w, h, d, mats.stone);
  box(g, 0, h + 0.12, 0, w + 0.25, 0.24, d + 0.25, mats.darkStone);
  box(g, 0, 0.8, d / 2 + 0.03, 0.9, 1.6, 0.07, mats.darkWood);
  for (const wx of [-w * 0.28, w * 0.28]) {
    box(g, wx, 2.0, d / 2 + 0.04, 0.42, 0.5, 0.06, mats.darkStone);
  }
  addCollider(x, z, w, d);
  return g;
}
function createPine(x, z, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  world.add(g);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * scale, 0.16 * scale, 1.2 * scale, 6), mats.wood);
  trunk.position.y = 0.6 * scale;
  g.add(trunk);
  for (let i = 0; i < 3; i++) {
    const crown = new THREE.Mesh(new THREE.ConeGeometry((0.72 - i * 0.1) * scale, 1.35 * scale, 7), mats.greenery);
    crown.position.y = (1.45 + i * 0.52) * scale;
    g.add(crown);
  }
}

// Broad mountain slopes frame the valley.
box(world, 0, -0.55, -18, 180, 0.8, 180, mats.ground);
mountain(-78, -47, 42, 60, 0x6d7f7e);
mountain(-48, -73, 34, 48, 0x71817e);
mountain(-13, -92, 30, 42, 0x798985);
mountain(28, -85, 38, 57, 0x687a78);
mountain(65, -48, 42, 61, 0x73827e);
mountain(92, -6, 38, 48, 0x6a7c7b);
mountain(-90, 8, 42, 52, 0x7d8981);

// Prison room: the player starts inside a stone chamber in a tower.
box(world, 0, -0.05, 0, 10.2, 0.3, 10.2, mats.darkStone);
box(world, 0, 1.8, 5, 10, 3.6, 0.42, mats.stone);
box(world, -5, 1.8, 0, 0.42, 3.6, 10, mats.stone);
box(world, 5, 1.8, 0, 0.42, 3.6, 10, mats.stone);
box(world, -3.2, 1.8, -5, 3.6, 3.6, 0.42, mats.stone);
box(world, 3.2, 1.8, -5, 3.6, 3.6, 0.42, mats.stone);
box(world, 0, 3.1, -5, 2.8, 1.0, 0.42, mats.stone);
addCollider(0, 5, 10, 0.42);
addCollider(-5, 0, 0.42, 10);
addCollider(5, 0, 0.42, 10);
addCollider(-3.2, -5, 3.6, 0.42);
addCollider(3.2, -5, 3.6, 0.42);
const doorCollider = addCollider(0, -5, 2.8, 0.45);

const door = new THREE.Group();
door.position.set(0, 0, -4.78);
world.add(door);
for (let i = 0; i < 5; i++) box(door, -1.05 + i * 0.52, 1.25, 0, 0.48, 2.5, 0.18, mats.darkWood);
box(door, 0, 0.42, -0.14, 2.35, 0.17, 0.24, mats.wood);
box(door, 0, 2.08, -0.14, 2.35, 0.17, 0.24, mats.wood);
const bolt = box(door, 0.72, 1.6, 0.18, 1.15, 0.12, 0.12, mats.iron);
const doorTarget = new THREE.Group();
doorTarget.position.set(0, 0, -5.2);
world.add(doorTarget);
interactables.push({ object: doorTarget, type: 'door' });

// Simple props in the locked room.
const strawBundle = new THREE.Group();
strawBundle.position.set(-3.45, 0, 1.85);
world.add(strawBundle);
for (let i = 0; i < 7; i++) {
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.05, 5), mats.straw);
  straw.position.set((i - 3) * 0.12, 0.25, (i % 2) * 0.13);
  straw.rotation.z = (i - 3) * 0.07;
  strawBundle.add(straw);
}
box(world, 3.2, 0.35, 1.6, 0.8, 0.7, 0.8, mats.paleStone);
const clayPot = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 7), mat(0x79624d));
clayPot.position.set(3.15, 0.52, 1.55);
clayPot.scale.set(0.86, 1.12, 0.86);
world.add(clayPot);
box(world, -2.55, 0.32, -1.3, 1.8, 0.48, 0.65, mats.wood);
box(world, -2.55, 0.58, -1.3, 1.92, 0.09, 0.72, mats.darkWood);

// Pickup models and markers.
function makeMarker(color = 0xe7c17d) {
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 20), material);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  return ring;
}
function addPickup(id, title, x, z, icon, model) {
  const group = new THREE.Group();
  group.position.set(x, 0.12, z);
  world.add(group);
  model(group);
  const marker = makeMarker();
  group.add(marker);
  interactables.push({ object: group, type: 'item', id, title, marker });
  return group;
}
const itemModels = {
  hook: g => {
    const metal = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.055, 6, 12, Math.PI * 1.55), mats.iron);
    metal.rotation.x = Math.PI / 2;
    metal.rotation.z = Math.PI * 0.25;
    metal.position.y = 0.18;
    g.add(metal);
  },
  wedge: g => {
    const wedge = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.24, 0.5, 3), mats.wood);
    wedge.rotation.z = Math.PI / 2;
    wedge.position.y = 0.16;
    g.add(wedge);
  },
  rope: g => {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 6, 18), mats.rope);
    coil.rotation.x = Math.PI / 2;
    coil.position.y = 0.15;
    g.add(coil);
    const tail = box(g, 0.23, 0.12, 0.08, 0.48, 0.07, 0.07, mats.rope);
    tail.rotation.y = 0.4;
  }
};
const pickups = {
  hook: addPickup('hook', 'Железный крюк', -3.05, 1.8, '⌁', itemModels.hook),
  wedge: addPickup('wedge', 'Деревянный клин', -2.55, -1.1, '◢', itemModels.wedge),
};
const inventory = { hook: false, wedge: false, rope: false };
let doorOpen = false;
let finished = false;

function createMalsag() {
  const player = new THREE.Group();
  const avatar = new THREE.Group();
  player.add(avatar);

  const skin = mats.skin;
  const coat = new THREE.Group();
  avatar.add(coat);

  // A boy's worn everyday beshmet-inspired outfit: high collar, long wool coat,
  // broad trousers and leather footwear. Torn edges and dust are visual details.
  const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.36, 0.94, 9), mats.dustyCloth);
  tunic.position.y = 0.98;
  coat.add(tunic);
  const frontPanel = box(coat, 0, 1.02, 0.31, 0.12, 0.78, 0.035, mats.cloth);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.18, 9), mats.cloth);
  collar.position.y = 1.53;
  coat.add(collar);

  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.045, 5, 16), mats.rope);
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 0.64;
  coat.add(sash);

  const leftSleeve = new THREE.Group();
  leftSleeve.position.set(-0.31, 1.32, 0);
  coat.add(leftSleeve);
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.13, 0.68, 7), mats.dustyCloth);
  armL.rotation.z = -0.34;
  armL.position.set(-0.05, -0.28, 0);
  leftSleeve.add(armL);
  const rightSleeve = new THREE.Group();
  rightSleeve.position.set(0.31, 1.32, 0);
  coat.add(rightSleeve);
  const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.13, 0.68, 7), mats.dustyCloth);
  armR.rotation.z = 0.34;
  armR.position.set(0.05, -0.28, 0);
  rightSleeve.add(armR);

  // Irregular worn patches; intentionally subtle, not graphic damage.
  const dirt1 = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), mats.mud);
  dirt1.scale.set(1.1, 0.5, 0.2); dirt1.position.set(-0.14, 1.06, 0.3); coat.add(dirt1);
  const dirt2 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), mats.mud);
  dirt2.scale.set(1.3, 0.5, 0.2); dirt2.position.set(0.18, 0.78, 0.29); coat.add(dirt2);
  const tearMat = mat(0x201e1a);
  for (const p of [[-0.18, 0.52, 0.31], [0.2, 0.47, 0.29], [-0.39, 1.02, 0.04]]) {
    const tear = box(coat, p[0], p[1], p[2], 0.11, 0.18, 0.025, tearMat);
    tear.rotation.z = -0.28;
  }
  // Ragged coat hem.
  for (let i = 0; i < 5; i++) {
    const flap = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.23, 3), mats.dustyCloth);
    flap.position.set(-0.28 + i * 0.14, 0.42 + (i % 2) * 0.06, 0.18);
    flap.rotation.x = Math.PI;
    coat.add(flap);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.225, 9, 8), skin);
  head.position.y = 1.75;
  avatar.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.225, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.48), mats.black);
  hair.position.y = 1.81;
  avatar.add(hair);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.14, 8), mats.darkWood);
  cap.position.y = 1.94;
  avatar.add(cap);

  const legL = new THREE.Group(); legL.position.set(-0.16, 0.5, 0); avatar.add(legL);
  const legMeshL = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.68, 7), mats.trousers);
  legMeshL.position.y = -0.18; legL.add(legMeshL);
  const bootL = box(legL, 0, -0.54, 0.08, 0.25, 0.2, 0.38, mats.darkWood);

  const legR = new THREE.Group(); legR.position.set(0.16, 0.5, 0); avatar.add(legR);
  const legMeshR = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.68, 7), mats.trousers);
  legMeshR.position.y = -0.18; legR.add(legMeshR);
  const bootR = box(legR, 0, -0.54, 0.08, 0.25, 0.2, 0.38, mats.darkWood);

  player.add(new THREE.Group());
  scene.add(player);
  player.position.set(0, 0, 1.45);
  return { player, avatar, legL, legR, leftSleeve, rightSleeve, coat };
}
const character = createMalsag();
const player = character.player;
const avatar = character.avatar;

// Yard and mountain route beyond the room.
addPath(0, -24, 4.6, 36);
addPath(-3.1, -10.5, 3.5, 3.2, mats.paleStone);
// A small timber stack in the yard hides the rope needed for the ravine descent.
box(world, 4.4, 0.28, -14.1, 0.9, 0.56, 0.72, mats.wood);
box(world, 4.45, 0.61, -14.1, 0.8, 0.08, 0.65, mats.darkWood);
pickups.rope = addPickup('rope', 'Верёвка', 3.35, -13.1, '◎', itemModels.rope);
createStoneHouse(-12, -14, 7, 6, 3.1);
createStoneHouse(12, -23, 8, 6, 3.3);
createStoneHouse(-11, -34, 7, 6, 3.0);
createTower(-22, -19, 17, 4.2);
createTower(22, -30, 22, 4.6);
createTower(9, -53, 19, 4.1);
createTower(-36, -44, 24, 4.8);
lowWall(-8, -17, 10, 0.12);
lowWall(8, -29, 9, -0.1);
for (let i = 0; i < 19; i++) {
  const x = (i % 2 === 0 ? -1 : 1) * (15 + (i % 5) * 3);
  const z = -9 - i * 2.35;
  createPine(x, z, 0.7 + (i % 4) * 0.12);
}

// Ravine exit: use the rope at the marked descent point.
// A watchman patrols the courtyard after the door opens. This is a fictional gameplay character.
const guard = new THREE.Group();
guard.visible = false;
world.add(guard);
const guardBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.05, 8), mats.darkWood);
guardBody.position.y = 0.92; guard.add(guardBody);
const guardHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 7), mats.skin);
guardHead.position.y = 1.62; guard.add(guardHead);
const guardHat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.16, 8), mats.black);
guardHat.position.y = 1.81; guard.add(guardHat);
const guardLegA = box(guard, -0.14, 0.28, 0, 0.2, 0.55, 0.22, mats.trousers);
const guardLegB = box(guard, 0.14, 0.28, 0, 0.2, 0.55, 0.22, mats.trousers);
guard.position.set(-5.4, 0, -18);
const ravine = new THREE.Group();
ravine.position.set(0, 0, -48);
world.add(ravine);
box(ravine, 0, -0.18, -5, 23, 0.15, 15, mats.darkStone);
for (const x of [-3.6, 3.6]) {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 2.5, 6), mats.wood);
  post.position.set(x, 1.1, 0);
  ravine.add(post);
}
const ropeAnchor = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.08, 6, 12), mats.iron);
ropeAnchor.position.set(0, 1.0, 0);
ravine.add(ropeAnchor);
const descentMarker = makeMarker(0x9fc1ae);
descentMarker.position.set(0, 0.1, 0);
ravine.add(descentMarker);
const escapeTarget = new THREE.Group();
escapeTarget.position.set(0, 0, -47.8);
world.add(escapeTarget);
interactables.push({ object: escapeTarget, type: 'escape' });

let yaw = 0, pitch = -0.07, firstPerson = false, running = false, crouching = false, moveX = 0, moveY = 0;
let stamina = 100, alertLevel = 0, guardDirection = 1, guardClock = 0, caughtCooldown = 0;
const staminaBar = document.querySelector('#staminaFill');
const alertHud = document.querySelector('#alertHud');
const keys = {};
const objective = document.querySelector('#objective');
const dialogueToast = document.querySelector('#toast');

function showToast(message) {
  dialogueToast.textContent = message;
  dialogueToast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => dialogueToast.classList.remove('show'), 2200);
}
function hasCellTools() {
  return inventory.hook && inventory.wedge;
}
function updateStatus() {
  staminaBar.style.width = stamina + '%';
  staminaBar.parentElement.classList.toggle('low', stamina < 25);
  alertHud.classList.toggle('active', alertLevel > 0.2);
  alertHud.style.opacity = String(Math.min(1, alertLevel));
}
function setObjective() {
  if (finished) objective.textContent = 'Малсаг выбрался из ущелья';
  else if (!hasCellTools()) {
    const count = Number(inventory.hook) + Number(inventory.wedge);
    objective.textContent = 'Найти крюк и клин в комнате · ' + count + '/2';
  } else if (!doorOpen) objective.textContent = 'Открыть запертый засов';
  else if (!inventory.rope) objective.textContent = 'Обыскать двор и найти верёвку';
  else objective.textContent = 'Найти спуск у края ущелья';
}
function updateInventory() {
  for (const id of ['hook', 'wedge', 'rope']) {
    const slot = document.querySelector('#slot-' + id);
    slot.classList.toggle('found', inventory[id]);
  }
}
function closestTarget() {
  let best = null;
  let bestDistance = 3.8;
  for (const item of interactables) {
    if (!item.object.visible) continue;
    const pos = item.object.getWorldPosition(new THREE.Vector3());
    const distance = pos.distanceTo(player.position);
    if (distance < bestDistance) {
      best = item;
      bestDistance = distance;
    }
  }
  return best;
}
function pickItem(item) {
  if (inventory[item.id]) return;
  inventory[item.id] = true;
  item.object.visible = false;
  updateInventory();
  setObjective();
  showToast('Найдено: ' + item.title);
}
function interact() {
  if (finished) return;
  const target = closestTarget();
  if (!target) {
    showToast('Осмотрись. Здесь могут быть полезные вещи.');
    return;
  }
  if (target.type === 'item') {
    pickItem(target);
    return;
  }
  if (target.type === 'door') {
    if (doorOpen) {
      showToast('Дверь уже открыта');
      return;
    }
    if (!hasCellTools()) {
      showToast('Нужны железный крюк и деревянный клин');
      return;
    }
    doorOpen = true;
    door.visible = false;
    doorCollider.active = false;
    setObjective();
    showToast('Засов поддался. Выходи во двор.');
    return;
  }
  if (target.type === 'escape') {
    if (!doorOpen) {
      showToast('Сначала выберись из каменной комнаты');
      return;
    }
    if (!inventory.rope) {
      showToast('Для спуска нужна крепкая верёвка');
      return;
    }
    finished = true;
    document.querySelector('#finish').style.display = 'grid';
    setObjective();
  }
}
document.querySelector('#actionBtn').addEventListener('click', interact);
document.querySelector('#cameraBtn').addEventListener('click', () => {
  firstPerson = !firstPerson;
  avatar.visible = !firstPerson;
  showToast(firstPerson ? 'Вид от первого лица' : 'Вид от третьего лица');
});
document.querySelector('#runBtn').addEventListener('pointerdown', () => { running = true; });
document.querySelector('#crouchBtn').addEventListener('pointerdown', () => { crouching = true; });
['pointerup', 'pointercancel', 'pointerleave'].forEach(eventName => document.querySelector('#crouchBtn').addEventListener(eventName, () => { crouching = false; }));
['pointerup', 'pointercancel', 'pointerleave'].forEach(eventName => {
  document.querySelector('#runBtn').addEventListener(eventName, () => { running = false; });
});

// Virtual joystick.
const stick = document.querySelector('#stick');
const knob = document.querySelector('#knob');
let stickPointer = null;
function setStick(event) {
  const rect = stick.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = event.clientX - cx;
  let dy = event.clientY - cy;
  const max = 40;
  const length = Math.hypot(dx, dy);
  if (length > max) { dx = dx / length * max; dy = dy / length * max; }
  moveX = dx / max;
  moveY = dy / max;
  knob.style.transform = 'translate(calc(-50% + ' + dx + 'px),calc(-50% + ' + dy + 'px))';
}
stick.addEventListener('pointerdown', event => {
  stickPointer = event.pointerId;
  stick.setPointerCapture(event.pointerId);
  setStick(event);
});
stick.addEventListener('pointermove', event => {
  if (event.pointerId === stickPointer) setStick(event);
});
function releaseStick() {
  stickPointer = null;
  moveX = 0;
  moveY = 0;
  knob.style.transform = 'translate(-50%,-50%)';
}
stick.addEventListener('pointerup', releaseStick);
stick.addEventListener('pointercancel', releaseStick);

// Drag on the open right side rotates the camera.
let lookPointer = null, lastX = 0, lastY = 0;
renderer.domElement.addEventListener('pointerdown', event => {
  if (event.clientX < innerWidth * 0.35) return;
  lookPointer = event.pointerId;
  lastX = event.clientX;
  lastY = event.clientY;
  renderer.domElement.setPointerCapture(event.pointerId);
});
renderer.domElement.addEventListener('pointermove', event => {
  if (event.pointerId !== lookPointer) return;
  const dx = event.clientX - lastX;
  const dy = event.clientY - lastY;
  lastX = event.clientX;
  lastY = event.clientY;
  yaw -= dx * 0.0044;
  pitch = THREE.MathUtils.clamp(pitch - dy * 0.0028, -0.62, 0.42);
});
renderer.domElement.addEventListener('pointerup', () => { lookPointer = null; });
renderer.domElement.addEventListener('pointercancel', () => { lookPointer = null; });

addEventListener('keydown', event => {
  keys[event.code] = true;
  if (event.code === 'KeyE') interact();
  if (event.code === 'KeyV') {
    firstPerson = !firstPerson;
    avatar.visible = !firstPerson;
  }
  if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') running = true;
  if (event.code === 'ControlLeft' || event.code === 'ControlRight') crouching = true;
});
addEventListener('keyup', event => {
  keys[event.code] = false;
  if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') running = false;
  if (event.code === 'ControlLeft' || event.code === 'ControlRight') crouching = false;
});

function blocked(x, z) {
  for (const c of colliders) {
    if (!c.active) continue;
    if (Math.abs(x - c.x) < c.w / 2 + 0.34 && Math.abs(z - c.z) < c.d / 2 + 0.34) return true;
  }
  return false;
}
function update(delta) {
  if (finished) return;
  let x = moveX + (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  let z = moveY + (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
  const length = Math.hypot(x, z);
  if (length > 1) { x /= length; z /= length; }
  const moving = length > 0.08;
  const wantsRun = (running || keys.ShiftLeft || keys.ShiftRight) && !crouching && stamina > 1;
  if (wantsRun && moving) stamina = Math.max(0, stamina - 25 * delta);
  else stamina = Math.min(100, stamina + 16 * delta);
  const speed = (crouching ? 1.65 : wantsRun ? 6.8 : 3.8) * delta;
  avatar.scale.y = THREE.MathUtils.lerp(avatar.scale.y, crouching ? 0.76 : 1, 1 - Math.pow(0.001, delta));
  updateStatus();
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const dx = (right.x * x + forward.x * (-z)) * speed;
  const dz = (right.z * x + forward.z * (-z)) * speed;
  const nx = player.position.x + dx;
  const nz = player.position.z + dz;
  if (!blocked(nx, player.position.z)) player.position.x = nx;
  if (!blocked(player.position.x, nz)) player.position.z = nz;
  if (moving) {
    player.rotation.y = Math.atan2(dx, dz);
    const swing = Math.sin(performance.now() * (running ? 0.014 : 0.009)) * (running ? 0.48 : 0.26);
    character.legL.rotation.x = swing;
    character.legR.rotation.x = -swing;
    character.leftSleeve.rotation.x = -swing * 0.55;
    character.rightSleeve.rotation.x = swing * 0.55;
    character.coat.rotation.z = Math.sin(performance.now() * 0.006) * 0.025;
  } else {
    character.legL.rotation.x *= 0.78;
    character.legR.rotation.x *= 0.78;
    character.leftSleeve.rotation.x *= 0.78;
    character.rightSleeve.rotation.x *= 0.78;
    character.coat.rotation.z *= 0.8;
  }

  const focus = new THREE.Vector3(player.position.x, firstPerson ? 1.58 : 1.38, player.position.z);
  const distance = firstPerson ? 0 : 5.0;
  const desired = new THREE.Vector3(
    focus.x + Math.sin(yaw) * distance,
    focus.y + (firstPerson ? 0.02 : 1.05 + pitch * 3.4),
    focus.z + Math.cos(yaw) * distance
  );
  camera.position.lerp(desired, 1 - Math.pow(0.0007, delta));
  const lookAt = new THREE.Vector3(
    player.position.x - Math.sin(yaw) * 7,
    (firstPerson ? 1.6 : 1.35) + pitch * 6,
    player.position.z - Math.cos(yaw) * 7
  );
  camera.lookAt(lookAt);

  for (const item of interactables) {
    if (item.type === 'item' && item.object.visible && item.marker) {
      const pulse = 1 + Math.sin(performance.now() * 0.004) * 0.1;
      item.marker.scale.setScalar(pulse);
    }
  }
  descentMarker.scale.setScalar(1 + Math.sin(performance.now() * 0.003) * 0.12);
  if (doorOpen && !finished) {
    guard.visible = true;
    guardClock += delta;
    const oldZ = guard.position.z;
    guard.position.z = -18 - Math.sin(guardClock * 0.48) * 8.5;
    guard.rotation.y = guard.position.z < oldZ ? Math.PI : 0;
    const dxGuard = player.position.x - guard.position.x;
    const dzGuard = player.position.z - guard.position.z;
    const guardDistance = Math.hypot(dxGuard, dzGuard);
    const facing = guard.position.z < oldZ ? -1 : 1;
    const inSight = guardDistance < (crouching ? 2.8 : 7.2) && (Math.abs(dxGuard) < (crouching ? 1.7 : 3.4)) && dzGuard * facing > -1.5;
    if (inSight && caughtCooldown <= 0) alertLevel = Math.min(1, alertLevel + delta * (crouching ? 0.28 : 0.9));
    else alertLevel = Math.max(0, alertLevel - delta * 0.42);
    if (caughtCooldown > 0) caughtCooldown -= delta;
    if (alertLevel >= 1) {
      player.position.set(0, 0, -7.2);
      stamina = Math.max(35, stamina);
      alertLevel = 0;
      caughtCooldown = 3.2;
      showToast('Сторож заметил Малсага. Нужно двигаться тише.');
    }
  }

}
let lastFrame = performance.now();
function animate(now) {
  const delta = Math.min((now - lastFrame) / 1000, 0.04);
  lastFrame = now;
  update(delta);
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(animate);

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.2));
}
addEventListener('resize', resize);

async function enterGameFullscreen() {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    }
  } catch (error) {
    // The browser may reject fullscreen; gameplay remains available.
  }
  try {
    if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape');
  } catch (error) {
    // Some mobile browsers only permit orientation lock in supported fullscreen contexts.
  }
}
document.querySelector('#startBtn').addEventListener('click', async () => {
  await enterGameFullscreen();
  document.querySelector('#start').style.display = 'none';
  showToast('Малсаг должен найти выход');
});
function syncOrientationHint() {
  const hint = document.querySelector('#rotateHint');
  hint.style.display = innerHeight > innerWidth ? 'grid' : 'none';
}
addEventListener('resize', syncOrientationHint);
screen.orientation?.addEventListener?.('change', syncOrientationHint);
syncOrientationHint();
document.querySelector('#restartBtn').addEventListener('click', () => location.reload());

updateInventory();
setObjective();
