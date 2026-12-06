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
const r = (yen, spins) => ({ yen, spins });

test('回転率、直近3行、期待値と警告の境界（千円ずつ）', () => {
  const result = turnover([r(1000, 20), r(1000, 0), r(1000, 20), r(1000, 20), r(1000, null)], 17);
  assert.equal(result.investment, 4000);
  assert.equal(result.totalSpins, 60);
  assert.equal(result.average, 15);
  close(result.recent, 40 / 3);
  assert.equal(result.difference, -2);
  close(result.expected, 1000 * (15 / 17 - 1));
  assert.equal(result.stop, true);
  assert.equal(turnover([r(1000, 16)], 17).stop, false);
  assert.equal(turnover([r(1000, 16)], null).expected, null);
  assert.equal(turnover([], 17).average, null);
});

test('金額をまとめて入力（3000円で30回など）', () => {
  const result = turnover([r(3000, 30), r(500, 9)], 17);
  assert.equal(result.investment, 3500);
  assert.equal(result.totalSpins, 39);
  close(result.average, 39 / 3.5);
  assert.equal(turnover([r(0, 10)], 17).average, null);
});

test('連チャン履歴（継続率75%・突入率）', () => {
  const { chainHistory } = require('../calculations.js');
  // 突入率100%なら、RUSH中の割合は1、連チャンの平均は 10×0.75。
  close(chainHistory(75, 100, 10, 5).expected, 7.5);
  // 突入率50%：RUSH中 = 0.5/(1−0.75+0.375) = 0.8、平均 10×0.8×0.75 = 6。
  close(chainHistory(75, 50, 10, 5).expected, 6);
  // 1回だけなら、連チャンの確率は RUSH中×継続率。
  close(chainHistory(75, 50, 1, 1).tail, 0.6);
  // 2回とも連チャン：0.8×0.75×0.75。
  close(chainHistory(75, 50, 2, 2).tail, 0.45);
  // 0回以上＝全体の確率は1（突入率0%なら平均0）。
  close(chainHistory(60, 0, 8, 0).tail, 1);
  assert.equal(chainHistory(75, 50, 10, null).tail, null);
  assert.equal(chainHistory(75, 50, 10, 11).tail, null);
  assert.equal(chainHistory(75, null, 10, 5), null);
});
