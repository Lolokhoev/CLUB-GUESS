import test from "node:test";
import assert from "node:assert/strict";
import { LEVELS, getLevel, isBoardValid, canExit, getLegalMoves, solvePuzzle, moveCar } from "../src/game-logic.js";

test("all PARKSHIFT levels are valid and solvable", () => {
  assert.ok(LEVELS.length >= 10);
  LEVELS.forEach((level, index) => {
    assert.equal(isBoardValid(level.cars), true, "level " + (index + 1) + " should have no overlapping cars");
    assert.ok(solvePuzzle(level.cars), "level " + (index + 1) + " should be solvable");
  });
});
test("getLevel returns an independent copy", () => {
  const first = getLevel(0);
  first.cars[0].col = 4;
  assert.equal(getLevel(0).cars[0].col, 0);
});
test("legal moves keep every car inside the board without overlaps", () => {
  for (const move of getLegalMoves(getLevel(0).cars)) assert.equal(isBoardValid(move.cars), true);
});
test("a car cannot move outside the board or jump through another car", () => {
  assert.equal(moveCar(getLevel(0).cars, 1, -2), null);
  const crossing = [
    { id: "target", target: true, axis: "h", row: 0, col: 0, len: 2 },
    { id: "wall", axis: "v", row: 0, col: 2, len: 2 }
  ];
  assert.equal(moveCar(crossing, 0, 3), null);
});
test("the target can exit only when the row to the right is clear", () => {
  const cars = getLevel(0).cars;
  assert.equal(canExit(cars), false);
  const clearMove = getLegalMoves(cars).find((move) => move.index === 1 && move.row === 0);
  assert.ok(clearMove);
  assert.equal(canExit(clearMove.cars), true);
});
test("solver finds a solution and reports its first move", () => {
  const result = solvePuzzle(getLevel(2).cars);
  assert.ok(result);
  assert.ok(result.moves > 0);
  assert.ok(result.first);
  assert.ok(Number.isInteger(result.first.index));
});
