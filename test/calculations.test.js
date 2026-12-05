const test = require('node:test');
const assert = require('node:assert/strict');
const { drought, streak, consecutive, turnover } = require('../calculations.js');

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} ≠ ${expected}`);
}

test('1/319.7で1000回ハマる確率', () => close(drought(319.7, 1000), 0.043594048401173355));
test('75%で30連以上の確率', () => close(streak(75, 30), 0.00023810945356001964));
test('30連以上と5連以上が続く確率', () => close(consecutive(75, 30, 5), 0.00007533931929047496));
test('境界値と無効入力', () => {
  assert.equal(drought(1, 0), 1);
  assert.equal(drought(1, 1), 0);
  assert.equal(drought(null, 0), null);
  assert.equal(streak(0, 1), 1);
  assert.equal(streak(100, 50), 1);
  assert.equal(streak(75, 0), null);
  assert.equal(streak(null, 2), null);
});
test('回転率、直近3千円、期待値と警告の境界', () => {
  const result = turnover([20, 0, 20, 20, null], 17);
  assert.equal(result.investment, 4000);
  assert.equal(result.totalSpins, 60);
  assert.equal(result.average, 15);
  close(result.recent, 40 / 3);
  assert.equal(result.difference, -2);
  close(result.expected, 1000 * (15 / 17 - 1));
  assert.equal(result.stop, true);
  assert.equal(turnover([16], 17).stop, false);
  assert.equal(turnover([16], null).expected, null);
  assert.equal(turnover([], 17).average, null);
});
