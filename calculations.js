'use strict';

const calculations = (() => {
  function drought(denominator, spins) {
    if (!Number.isFinite(denominator) || denominator < 1 || !Number.isSafeInteger(spins) || spins < 0) return null;
    if (spins === 0) return 1;
    return Math.exp(spins * Math.log1p(-1 / denominator));
  }

  function streak(rate, count) {
    if (!Number.isFinite(rate) || rate < 0 || rate > 100 || !Number.isSafeInteger(count) || count < 1) return null;
    return (rate / 100) ** (count - 1);
  }

  function consecutive(rate, previous, next) {
    const first = streak(rate, previous);
    const second = streak(rate, next);
    return first === null || second === null ? null : first * second;
  }

  // 過去 hits 回の大当たりのうち連チャンが chains 回。各当たりが継続率 rate% で連チャンになるとみなす（二項分布の目安）。
  // 平均以上なら「chains 回以上」、平均未満なら「chains 回以下」になる確率を返す。
  function chainHistory(rate, hits, chains) {
    if (!Number.isFinite(rate) || rate < 0 || rate > 100 || !Number.isSafeInteger(hits) || hits < 1) return null;
    const p = rate / 100;
    const expected = hits * p;
    if (!Number.isSafeInteger(chains) || chains < 0 || chains > hits) return { expected, tail: null, atLeast: null };
    const logChoose = (n, k) => { let total = 0; for (let i = 1; i <= k; i++) total += Math.log(n - k + i) - Math.log(i); return total; };
    const pmf = k => {
      if (p === 0) return k === 0 ? 1 : 0;
      if (p === 1) return k === hits ? 1 : 0;
      return Math.exp(logChoose(hits, k) + k * Math.log(p) + (hits - k) * Math.log1p(-p));
    };
    const atLeast = chains >= expected;
    let tail = 0;
    if (atLeast) for (let k = chains; k <= hits; k++) tail += pmf(k);
    else for (let k = 0; k <= chains; k++) tail += pmf(k);
    return { expected, tail: Math.min(tail, 1), atLeast };
  }

  // rows: [{ yen, spins }]。yen=その行で使った金額（円）、spins=その金額で回った回数。
  function turnover(rows, border) {
    const valid = rows.filter(row => row && Number.isFinite(row.yen) && row.yen > 0
      && Number.isSafeInteger(row.spins) && row.spins >= 0);
    const sum = (values, key) => values.reduce((total, row) => total + row[key], 0);
    const investment = sum(valid, 'yen');
    const totalSpins = sum(valid, 'spins');
    const last = valid.slice(-3);
    const lastYen = sum(last, 'yen');
    const average = investment > 0 ? totalSpins / (investment / 1000) : null;
    const hasBorder = average !== null && Number.isFinite(border) && border > 0;
    const difference = hasBorder ? average - border : null;
    return {
      investment,
      totalSpins,
      average,
      recent: lastYen > 0 ? sum(last, 'spins') / (lastYen / 1000) : null,
      difference,
      expected: hasBorder ? 1000 * (average / border - 1) : null,
      stop: hasBorder && average <= border - 2,
    };
  }

  return { drought, streak, consecutive, chainHistory, turnover };
})();

if (typeof module !== 'undefined') module.exports = calculations;
