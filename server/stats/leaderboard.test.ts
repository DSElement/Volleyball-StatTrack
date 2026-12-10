import { test } from "node:test";
import assert from "node:assert/strict";
import { buildLeaderboard, type PlayerMatch } from "./leaderboard.ts";

const m = (playerId: number, name: string, won: boolean, teamScore: number): PlayerMatch => ({ playerId, name, won, teamScore });

const rows = [
  m(1, "Ana", true, 15), m(2, "Bob", false, 10),
  m(1, "Ana", false, 12), m(2, "Bob", true, 15),
  m(1, "Ana", true, 15), m(3, "Cip", true, 15),
  m(2, "Bob", false, 9),
];

test("win rate: sorted, min matches filters", () => {
  const board = buildLeaderboard(rows, "winRate", "desc", 1);
  assert.deepEqual(board.map((p) => [p.rank, p.name]), [[1, "Cip"], [2, "Ana"], [3, "Bob"]]);
  assert.deepEqual(buildLeaderboard(rows, "winRate", "desc", 3).map((p) => p.name), ["Ana", "Bob"]);
});

test("ascending order reverses the ranking", () => {
  const board = buildLeaderboard(rows, "winRate", "asc", 1);
  assert.deepEqual(board.map((p) => [p.rank, p.name]), [[1, "Bob"], [2, "Ana"], [3, "Cip"]]);
});

test("ties share a rank and the next rank skips", () => {
  const board = buildLeaderboard(rows, "played", "desc", 1);
  assert.deepEqual(board.map((p) => [p.rank, p.name]), [[1, "Ana"], [1, "Bob"], [3, "Cip"]]);
});

test("team points, current and longest streaks", () => {
  const streakRows = [true, true, false, false, false, true].map((won) => m(1, "Ana", won, 15));
  const [ana] = buildLeaderboard(streakRows, "longestWinStreak", "desc", 1);
  assert.equal(ana.teamPoints, 90);
  assert.equal(ana.streak, "W1");
  assert.equal(ana.longestWinStreak, 2);
  assert.equal(ana.longestLossStreak, 3);
});
