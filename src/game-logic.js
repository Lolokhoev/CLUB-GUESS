export const BOARD_SIZE = 6;
const palette = {
  target: "#ff9b72", blue: "#82b8f5", mint: "#75cdb7",
  lilac: "#b3a0f4", yellow: "#f3ca70", pink: "#ee9fbc", teal: "#73c7d2"
};
function car(id, name, axis, row, col, len, color, target = false) {
  return { id, name, axis, row, col, len, color: palette[color] || color, target };
}
export const LEVELS = [
  { name: "Первый выезд", hint: "Сдвинь синюю машину вверх — она перекрывает проезд.", cars: [
    car("target","Твоя машина","h",2,0,2,"target",true), car("blue","Синяя машина","v",1,3,2,"blue")
  ]},
  { name: "Два препятствия", hint: "Освободи обе полосы: синюю машину подними, зелёную опусти.", cars: [
    car("target","Твоя машина","h",2,0,2,"target",true), car("blue","Синяя машина","v",1,3,2,"blue"), car("mint","Зелёная машина","v",2,5,2,"mint")
  ]},
  { name: "Свободный верх", hint: "Передвинь фиолетовую машину вправо, затем освободи синюю.", cars: [
    car("target","Твоя машина","h",2,0,2,"target",true), car("blue","Синяя машина","v",1,2,2,"blue"), car("mint","Зелёная машина","v",2,4,2,"mint"), car("lilac","Фиолетовая машина","h",0,1,2,"lilac")
  ]},
  { name: "Нижний ряд", hint: "Передвинь фиолетовую машину вправо, а жёлтую — влево.", cars: [
    car("target","Твоя машина","h",2,0,2,"target",true), car("blue","Синяя машина","v",1,2,2,"blue"), car("mint","Зелёная машина","v",2,4,2,"mint"), car("lilac","Фиолетовая машина","h",0,1,2,"lilac"), car("yellow","Жёлтая машина","h",4,4,2,"yellow")
  ]},
  { name: "Плотный поток", hint: "Не спеши: сначала освободи верхний и нижний ряды.", cars: [
    car("target","Твоя машина","h",2,0,2,"target",true), car("blue","Синяя машина","v",1,2,2,"blue"), car("mint","Зелёная машина","v",2,4,2,"mint"), car("lilac","Фиолетовая машина","h",0,1,2,"lilac"), car("yellow","Жёлтая машина","h",4,4,2,"yellow"), car("pink","Розовая машина","v",3,0,2,"pink"), car("teal","Бирюзовая машина","h",5,0,2,"teal")
  ]},
  { name: "Встречное движение", hint: "Передвинь бирюзовую машину вправо, чтобы поднять синюю.", cars: [
    car("target","Твоя машина","h",2,0,2,"target",true), car("blue","Синяя машина","v",1,3,2,"blue"), car("mint","Зелёная машина","v",2,5,2,"mint"), car("teal","Бирюзовая машина","h",0,2,2,"teal"), car("yellow","Жёлтая машина","h",4,4,2,"yellow"), car("pink","Розовая машина","v",3,0,2,"pink")
  ]},
  { name: "Узкий коридор", hint: "Двигай машины только вдоль их полос. Начни с верхней.", cars: [
    car("target","Твоя машина","h",2,1,2,"target",true), car("blue","Синяя машина","v",1,3,2,"blue"), car("mint","Зелёная машина","v",2,5,2,"mint"), car("lilac","Фиолетовая машина","h",0,2,2,"lilac"), car("yellow","Жёлтая машина","h",4,4,2,"yellow"), car("pink","Розовая машина","v",3,0,2,"pink")
  ]},
  { name: "Двойная блокировка", hint: "Сдвинь машины, которые мешают вертикальным автомобилям менять ряд.", cars: [
    car("target","Твоя машина","h",2,0,2,"target",true), car("blue","Синяя машина","v",1,2,2,"blue"), car("mint","Зелёная машина","v",2,4,2,"mint"), car("lilac","Фиолетовая машина","h",0,1,2,"lilac"), car("yellow","Жёлтая машина","h",4,4,2,"yellow"), car("pink","Розовая машина","v",0,5,2,"pink"), car("teal","Бирюзовая машина","h",5,0,2,"teal")
  ]},
  { name: "Последний поворот", hint: "Проверь, какие машины блокируют ход синей и зелёной.", cars: [
    car("target","Твоя машина","h",2,0,2,"target",true), car("blue","Синяя машина","v",1,3,2,"blue"), car("mint","Зелёная машина","v",2,5,2,"mint"), car("lilac","Фиолетовая машина","h",0,2,2,"lilac"), car("yellow","Жёлтая машина","h",4,4,2,"yellow"), car("pink","Розовая машина","v",3,0,2,"pink"), car("teal","Бирюзовая машина","h",5,1,2,"teal")
  ]},
  { name: "Большой затор", hint: "Освободи обе вертикальные машины, затем выезжай.", cars: [
    car("target","Твоя машина","h",2,1,2,"target",true), car("blue","Синяя машина","v",1,3,2,"blue"), car("mint","Зелёная машина","v",2,5,2,"mint"), car("lilac","Фиолетовая машина","h",0,2,2,"lilac"), car("yellow","Жёлтая машина","h",4,4,2,"yellow"), car("pink","Розовая машина","v",3,0,2,"pink"), car("teal","Бирюзовая машина","h",5,1,2,"teal")
  ]}
];
export function getLevel(index) {
  const source = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, index))];
  return { name: source.name, hint: source.hint, cars: source.cars.map((item) => ({ ...item })) };
}
export function isBoardValid(cars) {
  const occupied = new Set();
  for (const item of cars) {
    if (!item || (item.axis !== "h" && item.axis !== "v") || item.len < 2) return false;
    if (item.axis === "h") {
      if (item.row < 0 || item.row >= BOARD_SIZE || item.col < 0 || item.col + item.len > BOARD_SIZE) return false;
    } else if (item.col < 0 || item.col >= BOARD_SIZE || item.row < 0 || item.row + item.len > BOARD_SIZE) return false;
    for (let offset = 0; offset < item.len; offset += 1) {
      const row = item.row + (item.axis === "v" ? offset : 0);
      const col = item.col + (item.axis === "h" ? offset : 0);
      const key = row + ":" + col;
      if (occupied.has(key)) return false;
      occupied.add(key);
    }
  }
  return cars.filter((item) => item.target).length === 1;
}
function occupancy(cars) {
  const map = new Map();
  cars.forEach((item, index) => {
    for (let offset = 0; offset < item.len; offset += 1) {
      const row = item.row + (item.axis === "v" ? offset : 0);
      const col = item.col + (item.axis === "h" ? offset : 0);
      map.set(row + ":" + col, index);
    }
  });
  return map;
}
export function canExit(cars) {
  const targetIndex = cars.findIndex((item) => item.target);
  if (targetIndex < 0) return false;
  const target = cars[targetIndex];
  if (target.axis !== "h") return false;
  const map = occupancy(cars);
  for (let col = target.col + target.len; col < BOARD_SIZE; col += 1) {
    const blocker = map.get(target.row + ":" + col);
    if (blocker !== undefined && blocker !== targetIndex) return false;
  }
  return true;
}
export function getLegalMoves(cars) {
  const map = occupancy(cars);
  const moves = [];
  cars.forEach((item, index) => {
    for (const direction of [-1, 1]) {
      for (let distance = 1; distance < BOARD_SIZE; distance += 1) {
        const row = item.row + (item.axis === "v" ? direction * distance : 0);
        const col = item.col + (item.axis === "h" ? direction * distance : 0);
        if (row < 0 || col < 0 || (item.axis === "h" && col + item.len > BOARD_SIZE) || (item.axis === "v" && row + item.len > BOARD_SIZE)) break;
        let blocked = false;
        for (let offset = 0; offset < item.len; offset += 1) {
          const cellRow = row + (item.axis === "v" ? offset : 0);
          const cellCol = col + (item.axis === "h" ? offset : 0);
          const owner = map.get(cellRow + ":" + cellCol);
          if (owner !== undefined && owner !== index) { blocked = true; break; }
        }
        if (blocked) break;
        const next = cars.map((carItem, carIndex) => carIndex === index ? { ...carItem, row, col } : { ...carItem });
        moves.push({ index, delta: direction * distance, row, col, cars: next });
      }
    }
  });
  return moves;
}
export function solvePuzzle(cars, limit = 50000) {
  const start = cars.map((item) => ({ ...item }));
  if (!isBoardValid(start)) return null;
  const queue = [{ cars: start, first: null, depth: 0 }];
  const seen = new Set([stateKey(start)]);
  let cursor = 0;
  while (cursor < queue.length && seen.size <= limit) {
    const current = queue[cursor++];
    if (canExit(current.cars)) return { moves: current.depth, first: current.first };
    for (const move of getLegalMoves(current.cars)) {
      const key = stateKey(move.cars);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({
        cars: move.cars,
        first: current.first || { index: move.index, delta: move.delta, row: move.row, col: move.col },
        depth: current.depth + 1
      });
    }
  }
  return null;
}
function stateKey(cars) {
  return cars.map((item) => item.axis === "h" ? item.col : item.row).join(",");
}
export function moveCar(cars, index, delta) {
  const current = cars[index];
  if (!current || !Number.isInteger(delta) || delta === 0) return null;
  const row = current.row + (current.axis === "v" ? delta : 0);
  const col = current.col + (current.axis === "h" ? delta : 0);
  const next = cars.map((item, itemIndex) => itemIndex === index ? { ...item, row, col } : { ...item });
  return isBoardValid(next) ? next : null;
}
