export const LANE_COUNT = 4;
export const QUARTER_TURN = Math.PI / 2;

export function wrapLane(value) {
  return ((value % LANE_COUNT) + LANE_COUNT) % LANE_COUNT;
}

export function nearestLane(angle) {
  return wrapLane(Math.round(angle / QUARTER_TURN));
}

export function hashSeed(value) {
  const text = String(value);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createRng(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function getModeTarget(mode) {
  if (mode === 'levels') return 8;
  if (mode === 'daily') return 12;
  if (mode === 'sprint') return 45;
  return Infinity;
}

export function getDailyKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}
