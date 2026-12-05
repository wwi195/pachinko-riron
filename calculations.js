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

  function turnover(rows, border) {
    const spins = rows.filter(value => Number.isSafeInteger(value) && value >= 0);
    const sum = values => values.reduce((total, value) => total + value, 0);
    const totalSpins = sum(spins);
    const last = spins.slice(-3);
    const average = spins.length ? totalSpins / spins.length : null;
    const hasBorder = average !== null && Number.isFinite(border) && border > 0;
    const difference = hasBorder ? average - border : null;
    return {
      investment: spins.length * 1000,
      totalSpins,
      average,
      recent: last.length ? sum(last) / last.length : null,
      difference,
      expected: hasBorder ? 1000 * (average / border - 1) : null,
      stop: hasBorder && average <= border - 2,
    };
  }

  return { drought, streak, consecutive, turnover };
})();

if (typeof module !== 'undefined') module.exports = calculations;
