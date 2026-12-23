const app = document.querySelector('#app');
const homeScreen = document.querySelector('#home-screen');
const hub = document.createElement('div');
hub.id = 'axiom-hub';
hub.innerHTML = [
  '<div class="hub-backdrop"></div>',
  '<header class="hub-header">',
    '<div class="hub-brand"><span class="hub-brand-mark">A</span><span><b>AXIOM</b><small>FIELD SHIFT</small></span></div>',
    '<div class="hub-header-actions"><div class="hub-wallet"><span class="wallet-crystal">◆</span><strong id="hub-shards">0</strong><small>SHARDS</small></div><button class="hub-icon-button" type="button" data-action="settings" aria-label="Настройки">⚙</button></div>',
  '</header>',
  '<div class="hub-scroll">',
    '<section class="hub-page active" data-page="game">',
      '<div class="hub-eyebrow"><span></span> СИСТЕМА АКТИВНА <i>•</i> СЕЗОН 01</div>',
      '<div class="hub-hero">',
        '<div class="hub-hero-copy"><div class="hub-kicker">ПРОСТРАНСТВО ЖДЁТ</div><h1>ИЗМЕНИ<br><em>ГРАВИТАЦИЮ.</em></h1><p>Одна механика. Четыре грани. Каждый проход — новая траектория.</p><button class="hub-primary" type="button" data-action="quick-play"><span>НАЧАТЬ ЗАБЕГ</span><b>↗</b></button></div>',
        '<div class="hub-artifact-stage" aria-hidden="true"><div class="artifact-orbit orbit-one"></div><div class="artifact-orbit orbit-two"></div><div class="artifact-orbit orbit-three"></div><div class="artifact-core"><i></i><b>A</b></div><span class="artifact-coordinate">0° / 90° / 180° / 270°</span><span class="artifact-caption">AXIOM CORE · 001</span></div>',
      '</div>',
      '<div class="hub-section-heading"><div><small>СЕГОДНЯ</small><h2>ТВОЙ ПРОГРЕСС</h2></div><button class="hub-inline-link" type="button" data-tab="profile">ПОДРОБНЕЕ ↗</button></div>',
      '<div class="hub-stat-grid"><article class="hub-stat"><span>РЕКОРД</span><strong id="hub-best">0</strong><small>ЛУЧШИЙ РЕЗУЛЬТАТ</small></article><article class="hub-stat"><span>ПРОХОЖДЕНИЯ</span><strong id="hub-runs">0</strong><small>ВСЕ ЗАБЕГИ</small></article><article class="hub-stat"><span>УРОВЕНЬ</span><strong id="hub-level">01</strong><small id="hub-rank">НОВИЧОК</small></article></div>',
      '<button class="hub-daily-card" type="button" data-action="daily"><span class="daily-icon">✳</span><span class="daily-copy"><small>ЕЖЕДНЕВНОЕ ИСПЫТАНИЕ</small><b>12 ВОРОТ. ОДНА ПОПЫТКА ЗА РАЗ.</b><em id="hub-daily-status">МАРШРУТ ДОСТУПЕН</em></span><span class="daily-arrow">↗</span></button>',
      '<div class="hub-section-heading hub-section-bottom"><div><small>БЫСТРЫЙ ДОСТУП</small><h2>РЕЖИМЫ</h2></div><button class="hub-inline-link" type="button" data-tab="modes">ВСЕ РЕЖИМЫ ↗</button></div>',
      '<div class="hub-quick-modes"><button class="hub-quick-mode" type="button" data-mode="survival"><span class="mode-glyph glyph-orbit"><i></i></span><span><b>SURVIVAL</b><small>Побей рекорд</small></span><i>↗</i></button><button class="hub-quick-mode" type="button" data-mode="levels"><span class="mode-glyph glyph-cube"><i></i></span><span><b>LEVELS</b><small>Пройди этапы</small></span><i>↗</i></button></div>',
    '</section>',
    '<section class="hub-page" data-page="modes">',
      '<div class="hub-page-heading"><div class="hub-eyebrow"><span></span> ВЫБЕРИ ПРАВИЛА</div><h1>РЕЖИМЫ<em>.</em></h1><p>Одна механика — пять способов проверить себя.</p></div>',
      '<div class="hub-mode-list">',
        '<button class="hub-mode-row" type="button" data-mode="survival"><span class="mode-glyph glyph-orbit"><i></i></span><span class="mode-row-copy"><b>SURVIVAL</b><small>Бесконечный забег. Скорость растёт с каждым пройденным кольцом.</small><em>РЕКОРД <strong id="mode-best-survival">0</strong></em></span><span class="mode-row-arrow">↗</span></button>',
        '<button class="hub-mode-row" type="button" data-mode="levels"><span class="mode-glyph glyph-cube"><i></i></span><span class="mode-row-copy"><b>LEVELS</b><small>Короткие этапы с растущей сложностью и новыми комбинациями ворот.</small><em>ОТКРЫТ <strong id="mode-level">01</strong></em></span><span class="mode-row-arrow">↗</span></button>',
        '<button class="hub-mode-row" type="button" data-mode="sprint"><span class="mode-glyph glyph-surge"><i></i></span><span class="mode-row-copy"><b>SPRINT</b><small>45 секунд на максимальный результат. Ни секунды на раздумья.</small><em>РЕКОРД <strong id="mode-best-sprint">0</strong></em></span><span class="mode-row-arrow">↗</span></button>',
        '<button class="hub-mode-row" type="button" data-mode="chaos"><span class="mode-glyph glyph-chaos"><i></i></span><span class="mode-row-copy"><b>CHAOS</b><small>Инверсия направления. Привычные движения перестают быть очевидными.</small><em>РЕКОРД <strong id="mode-best-chaos">0</strong></em></span><span class="mode-row-arrow">↗</span></button>',
        '<button class="hub-mode-row daily-mode-row" type="button" data-action="daily"><span class="mode-glyph glyph-daily"><i>✳</i></span><span class="mode-row-copy"><b>DAILY</b><small>Одинаковая последовательность ворот для всех в течение дня.</small><em>СЕГОДНЯ <strong id="mode-best-daily">0 / 12</strong></em></span><span class="mode-row-arrow">↗</span></button>',
      '</div>',
      '<div class="hub-note"><span>i</span> Рекорды и прогресс сохраняются локально на этом устройстве.</div>',
    '</section>',
    '<section class="hub-page" data-page="inventory">',
      '<div class="hub-page-heading"><div class="hub-eyebrow"><span></span> ТВОЯ КОЛЛЕКЦИЯ</div><h1>ИНВЕНТАРЬ<em>.</em></h1><p>Настрой внешний вид ядра. Новые предметы открываются за Shards, которые ты получаешь за забеги.</p></div>',
      '<div class="inventory-showcase"><div class="showcase-orbit"></div><div class="showcase-core" id="showcase-core"><i></i><b>A</b></div><div class="showcase-label"><small>СЕЙЧАС ЭКИПИРОВАНО</small><strong id="showcase-name">AXIOM CORE</strong></div><div class="showcase-wallet"><span>◆</span><b id="inventory-shards">0</b><small>SHARDS</small></div></div>',
      '<div class="inventory-tabs"><button class="inventory-tab active" type="button" data-category="core">ЯДРА <span>04</span></button><button class="inventory-tab" type="button" data-category="aura">АУРЫ <span>03</span></button><button class="inventory-tab" type="button" data-category="trail">СЛЕДЫ <span>03</span></button></div>',
      '<div class="inventory-grid" id="inventory-grid"></div>',
      '<div class="hub-note"><span>◆</span> Покупки и экипировка сохраняются на устройстве. Платежей и реальных денег нет.</div>',
    '</section>',
    '<section class="hub-page" data-page="profile">',
      '<div class="hub-page-heading"><div class="hub-eyebrow"><span></span> ЛИЧНЫЕ ДАННЫЕ</div><h1>ПРОФИЛЬ<em>.</em></h1><p>Твой путь через четыре грани пространства.</p></div>',
      '<div class="profile-card"><div class="profile-emblem"><span>A</span><i></i></div><div class="profile-main"><small>ПИЛОТ ПРОСТРАНСТВА</small><h2 id="profile-rank">НОВИЧОК</h2><span id="profile-level">УРОВЕНЬ 01</span></div><div class="profile-xp"><b id="profile-xp">0</b><small>XP</small></div><div class="xp-track"><i id="profile-xp-bar"></i></div><div class="xp-meta"><span>ПРОГРЕСС ДО СЛЕДУЮЩЕГО УРОВНЯ</span><b id="profile-next">0 / 50</b></div></div>',
      '<div class="hub-section-heading"><div><small>СТАТИСТИКА</small><h2>ТВОИ РЕЗУЛЬТАТЫ</h2></div></div>',
      '<div class="profile-stats"><article><small>ВСЕ ЗАБЕГИ</small><b id="profile-runs">0</b></article><article><small>ВОРОТ ПРОЙДЕНО</small><b id="profile-gates">0</b></article><article><small>ЛУЧШИЙ РЕКОРД</small><b id="profile-best">0</b></article><article><small>СОБРАНО SHARDS</small><b id="profile-shards">0</b></article></div>',
      '<div class="hub-section-heading"><div><small>ЦЕЛИ</small><h2>ДОСТИЖЕНИЯ</h2></div></div>',
      '<div class="achievement-list" id="achievement-list"></div>',
      '<button class="hub-settings-wide" type="button" data-action="settings"><span>⚙</span><span><b>НАСТРОЙКИ ИГРЫ</b><small>Звук, вибрация и предпочтения</small></span><i>↗</i></button>',
      '<div class="profile-foot">AXIOM · FIELD SHIFT <span>LOCAL PROFILE / 01</span></div>',
    '</section>',
  '</div>',
  '<nav class="hub-nav" aria-label="Основная навигация"><button class="hub-nav-item active" type="button" data-tab="game"><span class="nav-glyph nav-home">⌂</span><small>ИГРА</small></button><button class="hub-nav-item" type="button" data-tab="modes"><span class="nav-glyph nav-modes">◈</span><small>РЕЖИМЫ</small></button><button class="hub-nav-item" type="button" data-tab="inventory"><span class="nav-glyph nav-inventory">⬡</span><small>ИНВЕНТАРЬ</small></button><button class="hub-nav-item" type="button" data-tab="profile"><span class="nav-glyph nav-profile">◎</span><small>ПРОФИЛЬ</small></button></nav>',
  '<div class="hub-settings-overlay" id="hub-settings-overlay"><div class="hub-settings-sheet"><div class="settings-grab"></div><div class="settings-heading"><div><small>ПЕРСОНАЛИЗАЦИЯ</small><h2>НАСТРОЙКИ</h2></div><button type="button" data-action="close-settings">×</button></div><div class="setting-row"><span><b>ЗВУК</b><small>Звуковые сигналы игры</small></span><button class="setting-switch" id="setting-sound" type="button" data-action="toggle-sound"><i></i></button></div><div class="setting-row"><span><b>ВИБРАЦИЯ</b><small>Тактильный отклик при управлении</small></span><button class="setting-switch" id="setting-vibration" type="button" data-action="toggle-vibration"><i></i></button></div><div class="setting-row"><span><b>СВЕТОВЫЕ ЭФФЕКТЫ</b><small>Анимации и свечение интерфейса</small></span><button class="setting-switch is-on" id="setting-effects" type="button" data-action="toggle-effects"><i></i></button></div><button class="settings-done" type="button" data-action="close-settings">ГОТОВО</button></div></div>',
  '<div class="hub-toast" id="hub-toast" role="status" aria-live="polite"></div>'
].join('');
app.appendChild(hub);

const $ = (selector) => hub.querySelector(selector);
const number = (key, fallback = 0) => {
  try {
    const value = Number(localStorage.getItem(key));
    return Number.isFinite(value) && value >= 0 ? value : fallback;
  } catch { return fallback; }
};
const save = (key, value) => {
  try { localStorage.setItem(key, String(value)); } catch {}
};
const readObject = (key, fallback) => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    return value && typeof value === 'object' ? value : fallback;
  } catch { return fallback; }
};
const defaultEquipment = { core: 'core-axiom', aura: 'aura-aqua', trail: 'trail-ion' };
const items = [
  { id: 'core-axiom', category: 'core', name: 'AXIOM CORE', detail: 'Базовое ядро', cost: 0, shape: 'orb', color: '#62e5ee', owned: true },
  { id: 'core-prism', category: 'core', name: 'PRISM', detail: 'Преломлённый свет', cost: 120, shape: 'prism', color: '#9a91ff' },
  { id: 'core-volt', category: 'core', name: 'VOLT', detail: 'Импульс энергии', cost: 220, shape: 'cube', color: '#c4f16b' },
  { id: 'core-ember', category: 'core', name: 'EMBER', detail: 'Тепловое ядро', cost: 300, shape: 'orb', color: '#ff946f' },
  { id: 'aura-aqua', category: 'aura', name: 'AQUA HALO', detail: 'Световое кольцо', cost: 0, shape: 'ring', color: '#62e5ee', owned: true },
  { id: 'aura-violet', category: 'aura', name: 'VIOLET HALO', detail: 'Ионное свечение', cost: 150, shape: 'ring', color: '#a18cff' },
  { id: 'aura-solar', category: 'aura', name: 'SOLAR HALO', detail: 'Тёплый спектр', cost: 210, shape: 'ring', color: '#ffca76' },
  { id: 'trail-ion', category: 'trail', name: 'ION TRAIL', detail: 'Тонкий след', cost: 0, shape: 'trail', color: '#62e5ee', owned: true },
  { id: 'trail-orbit', category: 'trail', name: 'ORBIT', detail: 'Орбитальный след', cost: 180, shape: 'trail', color: '#a18cff' },
  { id: 'trail-pulse', category: 'trail', name: 'PULSE', detail: 'Импульсный след', cost: 260, shape: 'trail', color: '#ff946f' }
];
let category = 'core';
let currentTab = 'game';
let toastTimer = 0;
const dailyKey = new Date().getFullYear() + '-' + String(new Date().getMonth() + 1).padStart(2, '0') + '-' + String(new Date().getDate()).padStart(2, '0');

function ownedItems() {
  const values = readObject('axiom-owned-items', null);
  return Array.isArray(values) ? values : ['core-axiom', 'aura-aqua', 'trail-ion'];
}
function equipment() {
  return Object.assign({}, defaultEquipment, readObject('axiom-equipment', {}));
}
function shards() { return number('axiom-shards', 0); }
function showToast(message) {
  const node = $('#hub-toast');
  node.textContent = message;
  node.classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => node.classList.remove('visible'), 1900);
}
function emitEquipment() {
  window.dispatchEvent(new CustomEvent('axiom:cosmetic-change', { detail: equipment() }));
}
window.AXIOM_GET_EQUIPMENT = equipment;

function setTab(tab) {
  currentTab = tab;
  hub.querySelectorAll('.hub-page').forEach((page) => page.classList.toggle('active', page.dataset.page === tab));
  hub.querySelectorAll('.hub-nav-item').forEach((button) => button.classList.toggle('active', button.dataset.tab === tab));
  if (tab === 'game') renderHome();
  if (tab === 'modes') renderModes();
  if (tab === 'inventory') renderInventory();
  if (tab === 'profile') renderProfile();
  $('.hub-scroll').scrollTop = 0;
}
function renderHeader() {
  $('#hub-shards').textContent = String(shards());
  $('#inventory-shards').textContent = String(shards());
}
function rankFor(level) {
  if (level >= 20) return 'АРХИТЕКТОР';
  if (level >= 12) return 'СИНГУЛЯРНОСТЬ';
  if (level >= 7) return 'НАВИГАТОР';
  if (level >= 3) return 'ИССЛЕДОВАТЕЛЬ';
  return 'НОВИЧОК';
}
function renderHome() {
  const best = number('axiom-best', 0);
  const runs = number('axiom-runs', 0);
  const xp = number('axiom-total-gates', 0);
  const level = Math.floor(xp / 50) + 1;
  $('#hub-best').textContent = String(best);
  $('#hub-runs').textContent = String(runs);
  $('#hub-level').textContent = String(level).padStart(2, '0');
  $('#hub-rank').textContent = rankFor(level);
  const today = number('axiom-daily-' + dailyKey, 0);
  $('#hub-daily-status').textContent = today >= 12 ? 'ИСПЫТАНИЕ ПРОЙДЕНО' : 'МАРШРУТ ДОСТУПЕН';
  renderHeader();
}
function renderModes() {
  $('#mode-best-survival').textContent = String(number('axiom-best-survival', 0));
  $('#mode-best-sprint').textContent = String(number('axiom-best-sprint', 0));
  $('#mode-best-chaos').textContent = String(number('axiom-best-chaos', 0));
  $('#mode-level').textContent = String(number('axiom-level', 1)).padStart(2, '0');
  $('#mode-best-daily').textContent = String(number('axiom-daily-' + dailyKey, 0)) + ' / 12';
}
function shapeMarkup(shape, color) {
  if (shape === 'cube') return '<span class="item-shape shape-cube" style="--item-color:' + color + '"><i class="cube-front"></i><i class="cube-side"></i><i class="cube-top"></i></span>';
  if (shape === 'prism') return '<span class="item-shape shape-prism" style="--item-color:' + color + '"><i></i></span>';
  if (shape === 'ring') return '<span class="item-shape shape-ring" style="--item-color:' + color + '"><i></i></span>';
  if (shape === 'trail') return '<span class="item-shape shape-trail" style="--item-color:' + color + '"><i></i><b></b><em></em></span>';
  return '<span class="item-shape shape-orb" style="--item-color:' + color + '"><i></i></span>';
}
function renderInventory() {
  renderHeader();
  const equipped = equipment();
  const current = items.find((item) => item.id === equipped[category]) || items[0];
  $('#showcase-name').textContent = current.name;
  $('#showcase-core').innerHTML = shapeMarkup(current.shape, current.color);
  $('#showcase-core').className = 'showcase-core preview-' + current.shape;
  hub.querySelectorAll('.inventory-tab').forEach((button) => button.classList.toggle('active', button.dataset.category === category));
  const owned = ownedItems();
  $('#inventory-grid').innerHTML = items.filter((item) => item.category === category).map((item) => {
    const isOwned = Boolean(item.owned || owned.includes(item.id));
    const isEquipped = equipped[category] === item.id;
    const label = isEquipped ? 'ЭКИПИРОВАНО' : isOwned ? 'ЭКИПИРОВАТЬ' : '◆ ' + item.cost;
    return '<button class="inventory-item' + (isEquipped ? ' equipped' : '') + '" type="button" data-item-id="' + item.id + '" data-owned="' + (isOwned ? 'true' : 'false') + '"><span class="item-preview">' + shapeMarkup(item.shape, item.color) + '<small>' + (isOwned ? (isEquipped ? 'ACTIVE' : 'OWNED') : 'LOCKED') + '</small></span><span class="item-info"><b>' + item.name + '</b><small>' + item.detail + '</small></span><span class="item-action">' + label + '</span></button>';
  }).join('');
}
function renderProfile() {
  const gates = number('axiom-total-gates', 0);
  const level = Math.floor(gates / 50) + 1;
  const progress = gates % 50;
  const best = number('axiom-best', 0);
  $('#profile-rank').textContent = rankFor(level);
  $('#profile-level').textContent = 'УРОВЕНЬ ' + String(level).padStart(2, '0');
  $('#profile-xp').textContent = String(gates);
  $('#profile-xp-bar').style.width = (progress / 50 * 100) + '%';
  $('#profile-next').textContent = progress + ' / 50';
  $('#profile-runs').textContent = String(number('axiom-runs', 0));
  $('#profile-gates').textContent = String(gates);
  $('#profile-best').textContent = String(best);
  $('#profile-shards').textContent = String(shards());
  const achievements = [
    { title: 'ПЕРВЫЙ ШАГ', detail: 'Заверши первый забег', done: number('axiom-runs', 0) >= 1, icon: '◈' },
    { title: 'НАБИРАТЕЛЬ СКОРОСТИ', detail: 'Пройди 50 ворот суммарно', done: gates >= 50, icon: '↗' },
    { title: 'СТАБИЛЬНАЯ ОРБИТА', detail: 'Набери 10 очков за один забег', done: best >= 10, icon: '◎' },
    { title: 'СОБИРАТЕЛЬ', detail: 'Накопи 300 Shards', done: shards() >= 300, icon: '◆' }
  ];
  $('#achievement-list').innerHTML = achievements.map((item) => '<div class="achievement-row' + (item.done ? ' unlocked' : '') + '"><span class="achievement-icon">' + item.icon + '</span><span><b>' + item.title + '</b><small>' + item.detail + '</small></span><strong>' + (item.done ? '✓' : '—') + '</strong></div>').join('');
  renderHeader();
}
function launchMode(mode) {
  const button = document.querySelector('.mode-card[data-mode="' + mode + '"]');
  if (button) button.click();
  const homePlay = document.querySelector('#play-button');
  if (homePlay) homePlay.click();
}
function launchDaily() {
  const button = document.querySelector('#daily-button');
  if (button) button.click();
}
function openSettings() {
  $('#setting-vibration').classList.toggle('is-on', number('axiom-vibration', 1) === 1);
  $('#setting-effects').classList.toggle('is-on', number('axiom-effects', 1) === 1);
  const sound = document.querySelector('#sound-button');
  const soundOn = sound && sound.getAttribute('aria-label') === 'Звук включён';
  $('#setting-sound').classList.toggle('is-on', Boolean(soundOn));
  $('#hub-settings-overlay').classList.add('visible');
}
function closeSettings() { $('#hub-settings-overlay').classList.remove('visible'); }
function buyOrEquip(id) {
  const item = items.find((entry) => entry.id === id);
  if (!item) return;
  const owned = ownedItems();
  const current = equipment();
  if (item.owned || owned.includes(id)) {
    current[item.category] = id;
    save('axiom-equipment', JSON.stringify(current));
    emitEquipment();
    renderInventory();
    showToast(item.name + ' · ЭКИПИРОВАНО');
    return;
  }
  if (shards() < item.cost) {
    showToast('НУЖНО ЕЩЁ ' + (item.cost - shards()) + ' SHARDS');
    return;
  }
  save('axiom-shards', shards() - item.cost);
  owned.push(id);
  save('axiom-owned-items', JSON.stringify(owned));
  current[item.category] = id;
  save('axiom-equipment', JSON.stringify(current));
  emitEquipment();
  renderInventory();
  showToast(item.name + ' · ОТКРЫТО');
}
hub.addEventListener('click', (event) => {
  const tabButton = event.target.closest('[data-tab]');
  if (tabButton) { setTab(tabButton.dataset.tab); return; }
  const categoryButton = event.target.closest('[data-category]');
  if (categoryButton) { category = categoryButton.dataset.category; renderInventory(); return; }
  const itemButton = event.target.closest('[data-item-id]');
  if (itemButton) { buyOrEquip(itemButton.dataset.itemId); return; }
  const modeButton = event.target.closest('[data-mode]');
  if (modeButton) { launchMode(modeButton.dataset.mode); return; }
  const actionButton = event.target.closest('[data-action]');
  if (!actionButton) return;
  switch (actionButton.dataset.action) {
    case 'quick-play': launchMode('survival'); break;
    case 'daily': launchDaily(); break;
    case 'settings': openSettings(); break;
    case 'close-settings': closeSettings(); break;
    case 'toggle-vibration': {
      const next = number('axiom-vibration', 1) === 1 ? 0 : 1;
      save('axiom-vibration', next);
      $('#setting-vibration').classList.toggle('is-on', next === 1);
      showToast(next ? 'ВИБРАЦИЯ ВКЛЮЧЕНА' : 'ВИБРАЦИЯ ВЫКЛЮЧЕНА');
      break;
    }
    case 'toggle-effects': {
      const next = number('axiom-effects', 1) === 1 ? 0 : 1;
      save('axiom-effects', next);
      $('#setting-effects').classList.toggle('is-on', next === 1);
      document.body.classList.toggle('reduced-effects', next === 0);
      showToast(next ? 'ЭФФЕКТЫ ВКЛЮЧЕНЫ' : 'ЭФФЕКТЫ УМЕНЬШЕНЫ');
      break;
    }
    case 'toggle-sound': {
      const sound = document.querySelector('#sound-button');
      if (sound) sound.click();
      window.setTimeout(openSettings, 50);
      break;
    }
  }
});
$('#hub-settings-overlay').addEventListener('click', (event) => {
  if (event.target.id === 'hub-settings-overlay') closeSettings();
});
window.addEventListener('axiom:run-finished', (event) => {
  const detail = event.detail || {};
  renderHome();
  renderModes();
  renderProfile();
  showToast('+' + String(detail.reward || 0) + ' SHARDS · ЗАБЕГ ЗАВЕРШЁН');
});
window.addEventListener('storage', () => {
  renderHome();
  if (currentTab === 'inventory') renderInventory();
  if (currentTab === 'profile') renderProfile();
});
const syncHub = () => {
  const visible = Boolean(homeScreen && homeScreen.classList.contains('active'));
  hub.classList.toggle('is-visible', visible);
  document.body.classList.toggle('hub-open', visible);
  if (visible) {
    renderHome();
    if (currentTab === 'modes') renderModes();
    if (currentTab === 'inventory') renderInventory();
    if (currentTab === 'profile') renderProfile();
  }
};
new MutationObserver(syncHub).observe(homeScreen, { attributes: true, attributeFilter: ['class'] });
syncHub();
document.body.classList.toggle('reduced-effects', number('axiom-effects', 1) === 0);
renderHome();
renderInventory();
