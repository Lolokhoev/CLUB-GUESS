/* SKORESTREAM graphics template runtime · 17 bundled SVG masters */
(function () {
  'use strict';
  let templates = null;
  let loadPromise = null;
  const cache = new Map();
  function retintSvgPalette(markup) {
    return markup.replace(/#[0-9a-f]{6}(?:[0-9a-f]{2})?/gi, color => {
      const raw=color.slice(1),hex=raw.slice(0,6),alpha=raw.length===8?raw.slice(6):'';
      const r=parseInt(hex.slice(0,2),16),g=parseInt(hex.slice(2,4),16),b=parseInt(hex.slice(4,6),16);
      const max=Math.max(r,g,b)/255,min=Math.min(r,g,b)/255,d=max-min;
      let h=0,s=0,l=(max+min)/2;
      if(d){s=d/(1-Math.abs(2*l-1));if(max===r/255)h=((g-b)/255/d)%6*60;else if(max===g/255)h=((b-r)/255/d+2)*60;else h=((r-g)/255/d+4)*60;if(h<0)h+=360;}
      if(!(h>=72&&h<=168&&s>=.13&&g>r*1.08&&g>b*1.08))return color;
      h=246;s=Math.min(.62,Math.max(.22,s));
      const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
      let rr=0,gg=0,bb=0;
      if(h<60){rr=c;gg=x;}else if(h<120){rr=x;gg=c;}else if(h<180){gg=c;bb=x;}else if(h<240){gg=x;bb=c;}else if(h<300){rr=x;bb=c;}else{rr=c;bb=x;}
      return '#'+[rr,gg,bb].map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join('')+alpha;
    });
  }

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
        templates[file] = retintSvgPalette(localized);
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