export const BOARD_SIZE = 6;
const palette = {
  target: "#ff9b72", blue: "#82b8f5", mint: "#75cdb7",
  lilac: "#b3a0f4", yellow: "#f3ca70", pink: "#ee9fbc", teal: "#73c7d2"
};
function car(id, name, axis, row, col, len, color, target = false) {
  return { id, name, axis, row, col, len, color: palette[color] || color, target };
}
function buildPuzzle(targetCol, blockers, extras = []) {
  const cars = [car("target","Твоя машина","h",2,targetCol,2,"target",true)];
  const colors = ["blue","mint","lilac","pink"];
  const names = ["Синяя машина","Зелёная машина","Фиолетовая машина","Розовая машина"];
  blockers.forEach((col, index) => {
    cars.push(car("blocker-" + index,names[index % names.length],"v",1,col,2,colors[index % colors.length]));
  });
  const spans = [...new Set(blockers.map((col) => Math.floor(col / 2) * 2))].sort((a,b) => a - b);
  spans.forEach((col, index) => {
    cars.push(car("top-" + index,"Верхняя машина " + (index + 1),"h",0,col,2,"teal"));
    cars.push(car("bottom-" + index,"Нижняя машина " + (index + 1),"h",3,col,2,"yellow"));
  });
  extras.forEach((item) => cars.push(car(item.id,item.name,item.axis,item.row,item.col,item.len || 2,item.color)));
  return cars;
}
export const LEVELS = [
  {
    name: "Первый выезд",
    hint: "Сдвинь синюю машину вверх или вниз — она перекрывает проезд.",
    cars: [car("target","Твоя машина","h",2,0,2,"target",true), car("blue","Синяя машина","v",1,3,2,"blue")]
  },
  {
    name: "Два препятствия",
    hint: "Освободи обе полосы, чтобы открыть путь к выезду.",
    cars: [car("target","Твоя машина","h",2,0,2,"target",true), car("blue","Синяя машина","v",1,3,2,"blue"), car("mint","Зелёная машина","v",2,5,2,"mint")]
  },
  {
    name: "Свободный верх",
    hint: "Первые машины мешают друг другу менять ряд. Найди свободное место.",
    cars: buildPuzzle(0,[2,4])
  },
  {
    name: "Три препятствия",
    hint: "Освободи верхние и нижние полосы, затем сдвинь вертикальные машины.",
    cars: buildPuzzle(0,[2,4,5])
  },
  {
    name: "Полная парковка",
    hint: "На поле четыре машины перекрывают выезд. Двигай их по очереди.",
    cars: buildPuzzle(0,[2,3,4,5])
  },
  {
    name: "Смещённый выезд",
    hint: "Твоя машина стоит не у края. Сначала освободи весь коридор справа.",
    cars: buildPuzzle(1,[3,4,5])
  },
  {
    name: "Плотный поток",
    hint: "Дополнительные машины мешают манёврам. Освобождай пространство постепенно.",
    cars: buildPuzzle(0,[2,3,4,5],[
      {id:"extra-pink",name:"Розовая машина",axis:"v",row:3,col:0,color:"pink"},
      {id:"extra-teal",name:"Бирюзовая машина",axis:"h",row:5,col:0,color:"teal"}
    ])
  },
  {
    name: "Сложный манёвр",
    hint: "Некоторые машины нужно сдвинуть прежде, чем освободятся главные препятствия.",
    cars: buildPuzzle(1,[3,4,5],[
      {id:"extra-pink",name:"Розовая машина",axis:"v",row:3,col:0,color:"pink"},
      {id:"extra-teal",name:"Бирюзовая машина",axis:"h",row:5,col:0,color:"teal"},
      {id:"extra-yellow",name:"Жёлтая машина",axis:"h",row:1,col:0,color:"yellow"}
    ])
  },
  {
    name: "Большая пробка",
    hint: "Не пытайся двигать всё сразу. Смотри, какие машины открывают путь другим.",
    cars: buildPuzzle(0,[2,4,5],[
      {id:"extra-pink",name:"Розовая машина",axis:"v",row:3,col:0,color:"pink"},
      {id:"extra-teal",name:"Бирюзовая машина",axis:"h",row:5,col:0,color:"teal"},
      {id:"extra-yellow",name:"Жёлтая машина",axis:"h",row:1,col:0,color:"yellow"}
    ])
  },
  {
    name: "Финальный выезд",
    hint: "Последняя парковка. Используй подсказку, если застрянешь.",
    cars: buildPuzzle(1,[3,4,5],[
      {id:"extra-pink",name:"Розовая машина",axis:"v",row:3,col:0,color:"pink"},
      {id:"extra-teal",name:"Бирюзовая машина",axis:"h",row:5,col:0,color:"teal"},
      {id:"extra-blue",name:"Голубая машина",axis:"v",row:3,col:1,color:"blue"}
    ])
  }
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
        const checkRow = item.axis === "v"
          ? item.row + (direction > 0 ? item.len - 1 + distance : -distance)
          : item.row;
        const checkCol = item.axis === "h"
          ? item.col + (direction > 0 ? item.len - 1 + distance : -distance)
          : item.col;
        const owner = map.get(checkRow + ":" + checkCol);
        if (owner !== undefined && owner !== index) break;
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
  const direction = Math.sign(delta);
  let next = cars.map((item) => ({ ...item }));
  for (let step = 0; step < Math.abs(delta); step += 1) {
    const item = next[index];
    const row = item.row + (item.axis === "v" ? direction : 0);
    const col = item.col + (item.axis === "h" ? direction : 0);
    const candidate = next.map((carItem, carIndex) => carIndex === index ? { ...carItem, row, col } : { ...carItem });
    if (!isBoardValid(candidate)) return null;
    next = candidate;
  }
  return next;
}
