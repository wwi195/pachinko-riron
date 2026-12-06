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

  // 過去 hits 回の大当たりのうち連チャンが chains 回。
  // 当たりの並びを2状態で数える：RUSH中の当たりは継続率 rate% で連チャン、外れればRUSH終了。
  // 連チャンでない当たり（初当たり・チャージ・RUSH非突入）は突入率 entry% でRUSHに入る。
  // 履歴の最初の当たりの前の状態は、長く打ったときの割合（定常分布）とする。
  // 平均以上なら「chains 回以上」、平均未満なら「chains 回以下」になる確率を返す。
  function chainHistory(rate, entry, hits, chains) {
    const valid = value => Number.isFinite(value) && value >= 0 && value <= 100;
    if (!valid(rate) || !valid(entry) || !Number.isSafeInteger(hits) || hits < 1) return null;
    const p = rate / 100;
    const e = entry / 100;
    const denominator = 1 - p + e * p;
    const inRush = denominator > 0 ? e / denominator : 1;
    const expected = hits * inRush * p;
    if (!Number.isSafeInteger(chains) || chains < 0 || chains > hits) return { expected, tail: null, atLeast: null };
    // rush[k], normal[k]: 次の当たりの前にRUSH中／通常で、ここまでの連チャンが k 回の確率。
    let rush = new Float64Array(hits + 1);
    let normal = new Float64Array(hits + 1);
    rush[0] = inRush;
    normal[0] = 1 - inRush;
    for (let hit = 0; hit < hits; hit++) {
      const nextRush = new Float64Array(hits + 1);
      const nextNormal = new Float64Array(hits + 1);
      for (let k = 0; k <= hit; k++) {
        if (k + 1 <= hits) nextRush[k + 1] += rush[k] * p;
        const fresh = rush[k] * (1 - p) + normal[k];
        nextRush[k] += fresh * e;
        nextNormal[k] += fresh * (1 - e);
      }
      rush = nextRush;
      normal = nextNormal;
    }
    const atLeast = chains >= expected;
    let tail = 0;
    for (let k = 0; k <= hits; k++) if (atLeast ? k >= chains : k <= chains) tail += rush[k] + normal[k];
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
