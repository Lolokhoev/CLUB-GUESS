import "./style.css";
import {
  LEVELS,
  getLevel,
  canExit,
  getLegalMoves,
  solvePuzzle,
  moveCar
} from "./game-logic.js";

const $ = (selector) => document.querySelector(selector);
const homeScreen = $("#home-screen");
const levelsScreen = $("#levels-screen");
const gameScreen = $("#game-screen");
const resultScreen = $("#result-screen");
const boardElement = $("#board");
const hintText = $("#hint-text");

const state = {
  level: 0,
  cars: [],
  selected: 0,
  moves: 0,
  history: [],
  completed: [],
  bestMoves: {},
  hint: null,
  dragging: null
};

function loadProgress() {
  try {
    const data = JSON.parse(localStorage.getItem("parkshift-progress") || "{}");
    state.level = Math.max(0, Math.min(LEVELS.length - 1, Number(data.level) || 0));
    state.completed = Array.isArray(data.completed) ? data.completed : [];
    state.bestMoves = data.bestMoves && typeof data.bestMoves === "object" ? data.bestMoves : {};
  } catch {
    state.level = 0;
    state.completed = [];
    state.bestMoves = {};
  }
}
function saveProgress() {
  try {
    localStorage.setItem("parkshift-progress", JSON.stringify({
      level: state.level,
      completed: state.completed,
      bestMoves: state.bestMoves
    }));
  } catch {
    // The puzzle remains playable if local storage is unavailable.
  }
}
function showScreen(screen) {
  [homeScreen, levelsScreen, gameScreen, resultScreen].forEach((item) => {
    item.classList.toggle("active", item === screen);
  });
}
function updateHome() {
  $("#home-level").textContent = String(state.level + 1).padStart(2, "0");
  $("#home-completed").textContent = String(state.completed.length);
  const records = Object.values(state.bestMoves).map(Number).filter(Number.isFinite);
  $("#home-best").textContent = records.length ? String(Math.min(...records)) : "—";
}
function renderLevels() {
  $("#levels-grid").innerHTML = LEVELS.map((item, index) => {
    const unlocked = index === 0 || state.completed.includes(index - 1);
    const done = state.completed.includes(index);
    const active = index === state.level;
    return '<button class="level-tile' + (done ? " done" : "") + (active ? " current" : "") + '" data-level="' + index + '" ' + (unlocked ? "" : "disabled") + ' type="button">' +
      '<span class="level-tile-number">' + String(index + 1).padStart(2, "0") + '</span>' +
      '<span class="level-tile-status">' + (done ? "✓" : unlocked ? "↗" : "•") + '</span>' +
      '<small>' + (done ? "ПРОЙДЕН" : unlocked ? "ОТКРЫТ" : "ЗАКРЫТ") + '</small></button>';
  }).join("");
}
function startLevel(index) {
  state.level = Math.max(0, Math.min(LEVELS.length - 1, index));
  const level = getLevel(state.level);
  state.cars = level.cars;
  state.moves = 0;
  state.history = [];
  state.selected = 0;
  state.hint = null;
  state.dragging = null;
  const opening = solvePuzzle(state.cars);
  if (opening && opening.first) {
    state.selected = opening.first.index;
    const openingCar = state.cars[state.selected];
    const openingDirection = opening.first.delta < 0
      ? (openingCar.axis === "h" ? "влево" : "вверх")
      : (openingCar.axis === "h" ? "вправо" : "вниз");
    hintText.textContent = "Начни с: сдвинь " + openingCar.name.toLowerCase() + " " + openingDirection + ".";
  } else {
    hintText.textContent = "Проезд свободен. Выбери оранжевую машину и выезжай.";
  }
  $("#level-name").textContent = level.name;
  $("#move-count").textContent = "0";
  $("#level-progress").textContent = "УРОВЕНЬ " + (state.level + 1) + " ИЗ " + LEVELS.length;
  showScreen(gameScreen);
  renderBoard();
  saveProgress();
}
function renderBoard() {
  boardElement.innerHTML = "";
  for (let row = 0; row < 6; row += 1) {
    for (let col = 0; col < 6; col += 1) {
      const cell = document.createElement("span");
      cell.className = "board-cell";
      cell.style.gridRow = String(row + 1);
      cell.style.gridColumn = String(col + 1);
      boardElement.appendChild(cell);
    }
  }
  const exit = document.createElement("div");
  exit.className = "exit-lane";
  exit.innerHTML = "<span>ВЫЕЗД</span><b>→</b>";
  boardElement.appendChild(exit);

  state.cars.forEach((car, index) => {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "car" + (car.target ? " car-target" : "") +
      (state.selected === index ? " is-selected" : "") +
      (state.hint && state.hint.index === index ? " is-hinted" : "") +
      (car.axis === "v" ? " car-vertical" : " car-horizontal");
    element.dataset.index = String(index);
    element.setAttribute("aria-label", car.name);
    element.style.setProperty("--car-color", car.color);
    element.style.left = (car.col / 6 * 100) + "%";
    element.style.top = (car.row / 6 * 100) + "%";
    element.style.width = (car.axis === "h" ? car.len / 6 * 100 : 100 / 6) + "%";
    element.style.height = (car.axis === "v" ? car.len / 6 * 100 : 100 / 6) + "%";
    element.innerHTML = '<span class="car-gloss"></span><span class="car-window"></span><span class="car-light car-light-front"></span><span class="car-light car-light-back"></span><span class="car-wheel wheel-a"></span><span class="car-wheel wheel-b"></span>' +
      (car.target ? '<span class="car-label">ТЫ</span>' : "");
    boardElement.appendChild(element);
  });
  $("#move-count").textContent = String(state.moves);
  $("#undo-button").disabled = state.history.length === 0;
  updateMoveControls();
}
function updateMoveControls() {
  const selected = state.cars[state.selected];
  const negative = $("#move-negative");
  const positive = $("#move-positive");
  if (!selected) return;
  const axis = selected.axis === "h" ? "по горизонтали" : "по вертикали";
  $("#selected-name").textContent = selected.name + " · " + axis;
  negative.textContent = selected.axis === "h" ? "←" : "↑";
  positive.textContent = selected.axis === "h" ? "→" : "↓";
  const moves = getLegalMoves(state.cars).filter((move) => move.index === state.selected);
  negative.disabled = !moves.some((move) => move.delta < 0);
  const exitReady = selected.target && canExit(state.cars);
  positive.classList.toggle("exit-ready", Boolean(exitReady));
  if (exitReady) positive.textContent = "ВЫЕХАТЬ →";
  positive.disabled = !moves.some((move) => move.delta > 0) && !exitReady;
}
function chooseCar(index) {
  if (!Number.isInteger(index) || !state.cars[index]) return;
  state.selected = index;
  state.hint = null;
  hintText.textContent = "Потяни машину или используй стрелки.";
  renderBoard();
}
function storeHistory() {
  state.history.push({ cars: state.cars.map((car) => ({ ...car })), moves: state.moves });
  if (state.history.length > 30) state.history.shift();
}
function commitMove(nextCars, index) {
  if (!nextCars) return false;
  const before = state.cars.map((car) => car.row + ":" + car.col).join("|");
  const after = nextCars.map((car) => car.row + ":" + car.col).join("|");
  if (before === after) return false;
  storeHistory();
  state.cars = nextCars;
  state.selected = index;
  state.moves += 1;
  state.hint = null;
  hintText.textContent = "Хорошо. Продолжай освобождать проезд.";
  renderBoard();
  if (canExit(state.cars)) { state.selected = state.cars.findIndex((car) => car.target); hintText.textContent = "Проезд свободен. Нажми «ВЫЕХАТЬ →»."; renderBoard(); }
  return true;
}
function moveSelected(direction) {
  const car = state.cars[state.selected];
  if (!car) return;
  if (car.target && direction > 0 && canExit(state.cars)) {
    finishLevel();
    return;
  }
  const nextCars = moveCar(state.cars, state.selected, direction);
  if (!nextCars) return;
  commitMove(nextCars, state.selected);
}
function getCellSize() {
  return boardElement.getBoundingClientRect().width / 6;
}
function onCarPointerDown(event) {
  const element = event.target.closest(".car");
  if (!element) return;
  const index = Number(element.dataset.index);
  boardElement.setPointerCapture?.(event.pointerId);
  chooseCar(index);
  const car = state.cars[index];
  state.dragging = {
    index,
    startX: event.clientX,
    startY: event.clientY,
    pointerId: event.pointerId
  };
}
function onCarPointerUp(event) {
  const drag = state.dragging;
  if (!drag) return;
  state.dragging = null;
  const car = state.cars[drag.index];
  if (!car) return;
  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  const axisDelta = car.axis === "h" ? dx : dy;
  const cell = getCellSize();
  if (Math.abs(axisDelta) < Math.max(14, cell * 0.22)) return;
  const steps = Math.max(1, Math.round(Math.abs(axisDelta) / cell));
  const direction = axisDelta > 0 ? 1 : -1;
  let nextCars = state.cars;
  let moved = 0;
  for (let step = 0; step < steps; step += 1) {
    if (car.target && direction > 0 && canExit(nextCars)) {
      finishLevel();
      return;
    }
    const candidate = moveCar(nextCars, drag.index, direction);
    if (!candidate) break;
    nextCars = candidate;
    moved += 1;
  }
  if (moved > 0) commitMove(nextCars, drag.index);
}
function undoMove() {
  const previous = state.history.pop();
  if (!previous) return;
  state.cars = previous.cars;
  state.moves = previous.moves;
  state.hint = null;
  hintText.textContent = "Ход отменён.";
  renderBoard();
}
function showHint() {
  const answer = solvePuzzle(state.cars);
  if (!answer) {
    hintText.textContent = "Подсказка пока недоступна для этого поля.";
    return;
  }
  if (!answer.first) {
    hintText.textContent = "Проезд уже свободен — пора выезжать!";
    state.selected = state.cars.findIndex((car) => car.target);
    renderBoard();
    return;
  }
  const action = answer.first;
  const car = state.cars[action.index];
  state.selected = action.index;
  state.hint = action;
  const direction = action.delta < 0
    ? (car.axis === "h" ? "влево" : "вверх")
    : (car.axis === "h" ? "вправо" : "вниз");
  hintText.textContent = "Подсказка: сдвинь " + car.name.toLowerCase() + " " + direction + ".";
  renderBoard();
}
function finishLevel() {
  const index = state.level;
  const previous = state.bestMoves[index];
  state.bestMoves[index] = previous ? Math.min(Number(previous), state.moves) : state.moves;
  if (!state.completed.includes(index)) state.completed.push(index);
  state.completed.sort((a, b) => a - b);
  const next = index === LEVELS.length - 1 ? 0 : index + 1;
  state.level = next;
  saveProgress();
  $("#result-level").textContent = "УРОВЕНЬ " + String(index + 1).padStart(2, "0") + " ПРОЙДЕН";
  $("#result-moves").textContent = String(state.moves);
  $("#result-best").textContent = "ЛУЧШЕЕ: " + String(state.bestMoves[index]);
  $("#next-button").textContent = index === LEVELS.length - 1 ? "СЫГРАТЬ ЕЩЁ РАЗ" : "СЛЕДУЮЩИЙ УРОВЕНЬ";
  $("#next-button").dataset.next = String(next);
  showScreen(resultScreen);
  updateHome();
  renderLevels();
}
function openMenu() {
  updateHome();
  showScreen(homeScreen);
}
function openLevels() {
  renderLevels();
  showScreen(levelsScreen);
}

$("#play-button").addEventListener("click", () => startLevel(state.level));
$("#levels-button").addEventListener("click", openLevels);
$("#back-home").addEventListener("click", openMenu);
$("#levels-back").addEventListener("click", openMenu);
$("#game-back").addEventListener("click", openMenu);
$("#next-button").addEventListener("click", (event) => startLevel(Number(event.currentTarget.dataset.next)));
$("#retry-button").addEventListener("click", () => startLevel(state.level));
$("#move-negative").addEventListener("click", () => moveSelected(-1));
$("#move-positive").addEventListener("click", () => moveSelected(1));
$("#undo-button").addEventListener("click", undoMove);
$("#hint-button").addEventListener("click", showHint);
$("#levels-grid").addEventListener("click", (event) => {
  const tile = event.target.closest("[data-level]");
  if (tile && !tile.disabled) startLevel(Number(tile.dataset.level));
});
boardElement.addEventListener("pointerdown", onCarPointerDown);
boardElement.addEventListener("pointerup", onCarPointerUp);
boardElement.addEventListener("pointercancel", () => { state.dragging = null; });
document.addEventListener("keydown", (event) => {
  if (!gameScreen.classList.contains("active")) return;
  if (event.key === "Escape") openMenu();
  if (event.key === "ArrowLeft" || event.key === "ArrowUp") moveSelected(-1);
  if (event.key === "ArrowRight" || event.key === "ArrowDown") moveSelected(1);
});

loadProgress();
updateHome();
renderLevels();

const invalidLevel = LEVELS.findIndex((level) => !solvePuzzle(level.cars));
if (invalidLevel >= 0) console.error("Unsolvable PARKSHIFT level:", invalidLevel + 1);
