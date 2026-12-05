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

  return { drought, streak, consecutive, turnover };
})();

if (typeof module !== 'undefined') module.exports = calculations;
