/* SKORESTREAM graphics template runtime · 17 bundled SVG masters */
(function () {
  'use strict';
  let templates = null;
  let loadPromise = null;
  const cache = new Map();

  async function load() {
    if (templates) return templates;
    if (loadPromise) return loadPromise;
    loadPromise = (async () => {
      if (!('DecompressionStream' in window)) throw new Error('GZIP decompression is unavailable');
      const response = await fetch('./graphics/templates.json.gz', { cache: 'force-cache' });
      if (!response.ok) throw new Error('Graphics templates could not be loaded');
      const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
      templates = await new Response(stream).json();
      // Локализация встроенных SVG-шаблонов: вся экранная графика студии на русском.
      const dictionary = {
        'MATCHDAY':'ДЕНЬ МАТЧА','MATCH DAY':'ДЕНЬ МАТЧА','PRE-MATCH':'ПЕРЕД МАТЧЕМ',
        'STARTING XI':'СТАРТОВЫЙ СОСТАВ','HOME XI':'СОСТАВ ХОЗЯЕВ','AWAY XI':'СОСТАВ ГОСТЕЙ',
        'HALF-TIME':'ПЕРЕРЫВ','FULL-TIME':'ФИНАЛЬНЫЙ СВИСТОК','MATCH EVENT':'СОБЫТИЕ МАТЧА',
        'GOAL':'ГОЛ','GOAL!':'ГОЛ!','SUBSTITUTION':'ЗАМЕНА','PLAYER OUT':'УХОДИТ','PLAYER IN':'ВЫХОДИТ',
        'YELLOW CARD':'ЖЁЛТАЯ КАРТОЧКА','RED CARD':'КРАСНАЯ КАРТОЧКА','PLAYER OF THE MATCH':'ИГРОК МАТЧА',
        'PLAYER SPOTLIGHT':'ИГРОК МАТЧА','GOALS':'ГОЛЫ','ASSISTS':'ПЕРЕДАЧИ','RATING':'ОЦЕНКА',
        'MATCH STATISTICS':'СТАТИСТИКА МАТЧА','LEAGUE STANDINGS':'ТАБЛИЦА ЧЕМПИОНАТА',
        'MATCH TIME':'ВРЕМЯ МАТЧА','ADDED TIME':'ДОБАВЛЕННОЕ ВРЕМЯ','MINUTE':'МИНУТА',
        'ASSIST':'ПЕРЕДАЧА','MATCH DECIDER':'РЕШАЮЩИЙ МОМЕНТ','PENALTY SHOOTOUT':'СЕРИЯ ПЕНАЛЬТИ',
        'OFFICIAL MATCH GRAPHICS':'ОФИЦИАЛЬНАЯ ГРАФИКА МАТЧА','SKORESTREAM':'SKORESTREAM'
      };
      for (const [file, source] of Object.entries(templates)) {
        let localized = source;
        for (const [from, to] of Object.entries(dictionary)) {
          localized = localized.replaceAll('>' + from + '<', '>' + to + '<');
        }
        templates[file] = localized;
      }
      return templates;
    })().catch(error => {
      loadPromise = null;
      console.warn('SKORESTREAM graphics templates:', error);
      return null;
    });
    return loadPromise;
  }

  function buildImage(file, replacements) {
    const source = templates && templates[file];
    if (!source) return null;
    const values = replacements || {};
    const key = file + '|' + JSON.stringify(values);
    const previous = cache.get(file);
    if (previous && previous.key === key) return previous.image.complete && previous.image.naturalWidth ? previous.image : null;

    try {
      const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
      if (doc.querySelector('parsererror')) throw new Error('Invalid SVG template: ' + file);
      const textNodes = [...doc.querySelectorAll('text')];
      Object.entries(values).forEach(([index, value]) => {
        const node = textNodes[Number(index)];
        if (node) node.textContent = String(value == null ? '' : value);
      });
      if (file === '15_replay_pip_frame.svg') {
        const videoWindow = [...doc.querySelectorAll('rect')].find(node =>
          node.getAttribute('x') === '26' && node.getAttribute('y') === '26' &&
          node.getAttribute('width') === '848' && node.getAttribute('height') === '476'
        );
        if (videoWindow) videoWindow.setAttribute('fill', 'none');
      }
      const svg = new XMLSerializer().serializeToString(doc.documentElement);
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => URL.revokeObjectURL(url);
      image.onerror = () => {
        URL.revokeObjectURL(url);
        cache.delete(file);
      };
      image.src = url;
      cache.set(file, { key, image });
      return null;
    } catch (error) {
      console.warn('SKORESTREAM template render:', file, error);
      return null;
    }
  }

  function draw(ctx, file, replacements, x, y, width, height) {
    if (!templates) return false;
    const image = buildImage(file, replacements);
    if (!image) return false;
    const w = width == null ? image.naturalWidth : width;
    const h = height == null ? image.naturalHeight : height;
    ctx.drawImage(image, x || 0, y || 0, w, h);
    return true;
  }

  async function getImage(file, replacements) {
    const loaded = await load();
    if (!loaded || !loaded[file]) return null;
    const key = file + '|' + JSON.stringify(replacements || {});
    let image = buildImage(file, replacements || {});
    if (image) return image;
    await new Promise(resolve => {
      const started = Date.now();
      const timer = setInterval(() => {
        const entry = cache.get(file);
        if (entry && entry.key === key && entry.image.complete && entry.image.naturalWidth) {
          clearInterval(timer); image = entry.image; resolve();
        } else if (Date.now() - started > 8000) {
          clearInterval(timer); resolve();
        }
      }, 30);
    });
    return image;
  }

  window.SKORE_GFX = {
    load,
    draw,
    getImage,
    get count() { return templates ? Object.keys(templates).length : 0; }
  };
  load();
})();