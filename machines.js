'use strict';

// 参照元は ../pachinko-simulator-analysis-260901/。
// entry は連チャンでない当たりからRUSHに入る割合(%)。charge=チャージも当たりに数えるとき、plain=数えないとき。
// borders は換金率ごとのボーダー（回/千円）。キーは '4.3'(4.3円貸23個) '4.0'(等価25個) '3.5'(28個) '3.3'(30個) '1.0'(1円貸100個)。
// 2026-12-06 オーナー提供の値：牙狼12、e東京喰種W、e東京喰種MW。名前に △ がある機種は未確認（等価ボーダーのみ engine.js の BORDER_TABLES 先頭列）。
// 大海5の 18.6 は blog.md の「開発の裏側」にも記載。ボーダーは参照元の試算値。
// 通常時はチャージを除く当たり。単一の継続率を置けない場合は null（手入力）。
// STの継続率は、指定回数内に1回以上当たる確率。画面用に百分率を小数第2位に丸める。
const machines = (() => {
  const stPercent = (hit, spins) => Number((100 * (1 - (1 - hit) ** spins)).toFixed(2));
  return [
    { name: 'その他（手入力）', entry: null, denominator: null, borders: {}, rate: null },
    // machines/ghoul.js: P_ZUGAR、P_RUSH と RUSH_ST_COUNT。
    { name: 'e東京喰種W', entry: { charge: 25.5, plain: 50 }, denominator: 399.9, borders: { '4.3': 15.5, '4.0': 16.7, '3.5': 17.5, '3.3': 18.1, '1.0': 13.4 }, rate: stPercent(1 / 95.3, 130) },
    // machines/ghouldeka.js: P_ZUGAR、P_RUSH と RUSH_BLOCK_SIZE（上乗せの抽選は別）。
    { name: 'e東京喰種MW(超デカ超一撃ver.)', entry: { charge: 17.5, plain: 50 }, denominator: 999.9, borders: { '4.3': 27.9, '4.0': 30.1, '3.5': 31.8, '3.3': 32.8, '1.0': 24.1 }, rate: stPercent(1 / 7.7, 5) },
    // machines/garo.js: 図柄揃いは P_HW + P_SW。魔戒CHANCEの継続境界は P_LT_VICTORY。
    { name: '牙狼12', entry: { charge: 20, plain: 25 }, denominator: 874.8 / 2, borders: { '4.3': 16.0, '4.0': 17.2, '3.5': 18.1, '3.3': 18.7 }, rate: 76 },
    // machines/bancho99.js: P_TOTAL、頂RUSHの P_TOTAL × ST_INIT（144回の対決抽選）。
    { name: '△押忍!番長 漢の頂99ver.', denominator: 99.9, borders: { '4.0': 16.8 }, rate: stPercent(1 / 99.9, 144) },
    // machines/boukyousei.js: P_ZUGAR = 0.96 / 399.8。RUSH_ST_COUNT + RUSH_RESERVE_COUNT = 14。
    // 出玉なしの当選でもリセットするため、次の出玉あり当選までの継続率は q×0.8/(1−q×0.2)。
    // q は P_RUSH_CHANCE で14回以内に当たる確率。
    { name: '△e北斗の拳11暴凶星', denominator: Number((399.8 / 0.96).toFixed(4)), borders: { '4.0': 16.9 },
      rate: (() => {
        const q = 1 - (1 - 1 / 10.7) ** 14;
        return Number((100 * q * 0.8 / (1 - q * 0.2)).toFixed(2));
      })() },
    // machines/gundamseed.js: P_ZUGAR、両tier共通の P_RUSH_CHANCE と RUSH_ST_COUNT。
    { name: '△eフィーバーガンダムSEEDクライマックス', denominator: 399.9, borders: { '4.0': 16.6 }, rate: stPercent(1 / 95.6, 130) },
    // machines/kinniku.js: P_HIT。複数ストックと0個時の再セットを含むため単一の連チャン率は空欄。
    { name: '△eフィーバーキン肉マン', denominator: 399.9, borders: { '4.0': 15.4 }, rate: null },
    // machines/lycoris.js: P_HIT、P_LT_HIT と LT_ST_COUNT。
    { name: '△eリコリス・リコイル', denominator: 259.7, borders: { '4.0': 16.3 }, rate: stPercent(1 / 97.1, 132) },
    // machines/oumi5sp.js: P_NORMAL。確変・時短100回・時短200回で条件が異なるため継続率は空欄。
    { name: '△大海5スペシャル', denominator: 319.6, borders: { '4.0': 18.6 }, rate: null },
    // machines/sao.js: P_NORMAL_HIT。SRとWoUで回数が異なり複数当たりもあるため継続率は空欄。
    { name: '△ソードアート・オンライン', denominator: 199.9, borders: { '4.0': 19 }, rate: null },
  ];
})();
