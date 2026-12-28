'use strict';
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
(() => {
  const STORAGE_KEY = 'skorestream-league-broadcast-v4';
  const EXTRA_KEY = 'skorestream-match-preparation-v1';
  const $ = id => document.getElementById(id);
  const fields = [
    'leagueName','homeName','awayName','orgName','homeSquad','awaySquad',
    'homeSubs','awaySubs','homeCoach','awayCoach','refMain','refAssistant1',
    'refAssistant2','refFourth','refInspector','bugStyle','skin'
  ];
  const imageFields = [
    ['homeLogoFile','homeLogo','homeLogoPreview','homeLogoStatus','H'],
    ['awayLogoFile','awayLogo','awayLogoPreview','awayLogoStatus','A'],
    ['orgLogoFile','orgLogo','orgLogoPreview','orgLogoStatus','S']
  ];
  let state = {};
  let extra = {};

  function readStored() {
    try {
      state = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (!state || typeof state !== 'object' || Array.isArray(state)) state = {};
    } catch { state = {}; }
    try {
      extra = JSON.parse(localStorage.getItem(EXTRA_KEY) || '{}');
      if (!extra || typeof extra !== 'object' || Array.isArray(extra)) extra = {};
    } catch { extra = {}; }
  }

  function setStatus(message, bad = false) {
    const label = $('saveState');
    if (!label) return;
    label.lastChild.textContent = ' ' + message;
    label.style.color = bad ? '#ff8795' : '';
  }

  function previewImage(id, data, fallback) {
    const box = $(id);
    if (!box) return;
    box.replaceChildren();
    if (data) {
      const img = document.createElement('img');
      img.alt = 'Загруженное изображение';
      img.src = data;
      box.append(img);
    } else {
      box.textContent = fallback;
    }
  }

  function restore() {
    fields.forEach(id => {
      if ($(id) && state[id] !== undefined) $(id).value = state[id];
    });
    $('matchDate').value = extra.matchDate || '';
    $('matchTime').value = extra.matchTime || '';
    $('matchVenue').value = extra.matchVenue || '';
    $('bugEnabled').checked = state.bugEnabled !== false;
    $('orgBug').checked = state.orgBug !== false;
    $('leagueBug').checked = state.leagueBug !== false;
    previewImage('homeLogoPreview', state.homeLogo, 'H');
    previewImage('awayLogoPreview', state.awayLogo, 'A');
    previewImage('orgLogoPreview', state.orgLogo, 'S');
    if (state.homeLogo) $('homeLogoStatus').textContent = 'ЭМБЛЕМА ДОБАВЛЕНА';
    if (state.awayLogo) $('awayLogoStatus').textContent = 'ЭМБЛЕМА ДОБАВЛЕНА';
    if (state.orgLogo && $('orgLogoStatus')) $('orgLogoStatus').textContent = 'ЛОГОТИП ДОБАВЛЕН';
    updateSummary();
  }

  function collect() {
    fields.forEach(id => { if ($(id)) state[id] = $(id).value.trim(); });
    state.bugEnabled = $('bugEnabled').checked;
    state.orgBug = $('orgBug').checked;
    state.leagueBug = $('leagueBug').checked;
    extra = {
      ...extra,
      matchDate: $('matchDate').value,
      matchTime: $('matchTime').value,
      matchVenue: $('matchVenue').value.trim(),
      updatedAt: new Date().toISOString()
    };
  }

  function save(showMessage = true) {
    collect();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      localStorage.setItem(EXTRA_KEY, JSON.stringify(extra));
      setStatus('СОХРАНЕНО');
      updateSummary();
      return true;
    } catch (error) {
      setStatus('НЕДОСТАТОЧНО ПАМЯТИ', true);
      if (showMessage) alert('Не удалось сохранить данные. Уменьши размер изображений и попробуй снова.');
      return false;
    }
  }

  function updateSummary() {
    const home = $('homeName').value.trim() || 'ХОЗЯЕВА';
    const away = $('awayName').value.trim() || 'ГОСТИ';
    $('summaryMatch').textContent = home.toUpperCase() + ' — ' + away.toUpperCase();
    $('summaryLeague').textContent = $('leagueName').value.trim() || 'Турнир не указан';
    const date = $('matchDate').value;
    $('summaryDate').textContent = date ? new Date(date + 'T12:00:00').toLocaleDateString('ru-RU') : 'Дата не указана';
    $('summaryVenue').textContent = $('matchVenue').value.trim() || 'Место не указано';
    $('homeSquadTitle').textContent = (home || 'ХОЗЯЕВА').toUpperCase() + ' · ОСНОВНОЙ СОСТАВ';
    $('awaySquadTitle').textContent = (away || 'ГОСТИ').toUpperCase() + ' · ОСНОВНОЙ СОСТАВ';
  }

  function activateStep(name) {
    document.querySelectorAll('.step-button').forEach(button => {
      const active = button.dataset.step === name;
      button.classList.toggle('active', active);
      button.setAttribute('aria-current', active ? 'step' : 'false');
    });
    document.querySelectorAll('.step-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === 'step-' + name);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    save(false);
  }

  function resizeImage(file, maxSize = 800) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Canvas недоступен');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.86));
        } catch (error) { reject(error); }
        finally { URL.revokeObjectURL(url); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Не удалось прочитать изображение')); };
      img.src = url;
    });
  }

  imageFields.forEach(([inputId, key, previewId, statusId, fallback]) => {
    $(inputId).addEventListener('change', async event => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        alert('Выбери файл изображения.');
        event.target.value = '';
        return;
      }
      try {
        state[key] = await resizeImage(file);
        previewImage(previewId, state[key], fallback);
        if (statusId && $(statusId)) $(statusId).textContent = key === 'orgLogo' ? 'ЛОГОТИП ДОБАВЛЕН' : 'ЭМБЛЕМА ДОБАВЛЕНА';
        save();
      } catch (error) {
        alert(error.message || 'Ошибка загрузки изображения');
      }
    });
  });

  document.querySelectorAll('[data-step]').forEach(button => {
    button.addEventListener('click', () => activateStep(button.dataset.step));
  });
  document.querySelectorAll('.next-step').forEach(button => {
    button.addEventListener('click', () => activateStep(button.dataset.next));
  });
  document.querySelectorAll('.prev-step').forEach(button => {
    button.addEventListener('click', () => activateStep(button.dataset.prev));
  });

  fields.concat(['matchDate','matchTime','matchVenue']).forEach(id => {
    $(id)?.addEventListener('input', () => {
      updateSummary();
      save(false);
    });
    $(id)?.addEventListener('change', () => save(false));
  });
  ['bugEnabled','orgBug','leagueBug'].forEach(id => $(id).addEventListener('change', () => save(false)));

  $('saveData').addEventListener('click', () => save(true));
  $('openStudio').addEventListener('click', () => {
    if (save(true)) window.location.href = './index.html';
  });

  $('exportData').addEventListener('click', () => {
    if (!save(false)) return;
    const bundle = { schema: 1, app: 'SKORESTREAM', exportedAt: new Date().toISOString(), state, extra };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'skorestream-match.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  });

  $('importData').addEventListener('change', async event => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try {
      const bundle = JSON.parse(await file.text());
      if (bundle.app !== 'SKORESTREAM' || !bundle.state || typeof bundle.state !== 'object') {
        throw new Error('Это не файл данных SKORESTREAM.');
      }
      state = bundle.state;
      extra = bundle.extra && typeof bundle.extra === 'object' ? bundle.extra : {};
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      localStorage.setItem(EXTRA_KEY, JSON.stringify(extra));
      restore();
      setStatus('ИМПОРТИРОВАНО');
      alert('Данные матча импортированы.');
    } catch (error) {
      alert(error.message || 'Не удалось импортировать файл.');
    } finally {
      event.target.value = '';
    }
  });

  $('resetData').addEventListener('click', () => {
    if (!confirm('Сбросить данные подготовки матча на этом устройстве?')) return;
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(EXTRA_KEY);
    state = {};
    extra = {};
    document.querySelectorAll('input:not([type=file]), textarea, select').forEach(input => {
      if (input.type === 'checkbox') input.checked = true;
      else if (input.tagName === 'SELECT') input.selectedIndex = 0;
      else input.value = '';
    });
    ['homeLogoPreview','awayLogoPreview','orgLogoPreview'].forEach((id, index) => {
      previewImage(id, '', ['H','A','S'][index]);
    });
    $('homeLogoStatus').textContent = 'ЭМБЛЕМА НЕ ДОБАВЛЕНА';
    $('awayLogoStatus').textContent = 'ЭМБЛЕМА НЕ ДОБАВЛЕНА';
    $('orgLogoStatus').textContent = 'НЕ ДОБАВЛЕН';
    updateSummary();
    setStatus('ОЧИЩЕНО');
  });

  readStored();
  restore();
  setStatus('ЛОКАЛЬНО');
})();