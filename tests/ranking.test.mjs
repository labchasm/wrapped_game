import test from "node:test";
import assert from "node:assert/strict";
import { topPercent, rankScore } from "../lib/game.js";

test("상위 %: 첫 참여자부터 기존 올림 방식으로 표시", () => {
  for (const [rank, count, expected] of [[1,1,100],[1,2,50],[1,3,34],[1,5,20],[1,29,4],[1,30,4],[30,30,100],[12,1000,2],[1,1000,1]]) assert.equal(topPercent(rank, count), expected);
  for (let count = 30; count <= 1000; count++) {
    for (let rank = 1; rank <= count; rank++) assert.equal(topPercent(rank, count), Math.max(1, Math.ceil(rank / count * 100)));
  }
});
test("유효하지 않은 순위는 미표시", () => {
  for (const [rank, count] of [[null, 1], [1, 0], [0, 1], [2, 1], [NaN, 3], [1, Infinity], [1.1, 5]]) assert.equal(topPercent(rank, count), null);
});
test("랭킹 점수 기존 규칙 유지", () => {
  assert.equal(rankScore(0, 0), 0);
  assert.equal(rankScore(0, 5), 0);
  assert.equal(rankScore(5, 5), 5);
  assert.equal(rankScore(3, 5), 1.8);
});
