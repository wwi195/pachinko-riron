'use strict';

const { drought, streak, chainHistory, turnover } = calculations;
const byId = id => document.getElementById(id);
const select = byId('machine');
const rows = byId('rows');
const summary = byId('summary');
const copyStatus = byId('copy-status');
const editable = ['denominator', 'border', 'rate', 'entry', 'spins', 'hits', 'chains'];
// 連チャンが m 回続く＝(m+1)連。
const targets = [3, 5, 10, 15];
const exchanges = [
  { key: '4.3', label: '4.3円', sub: '23個' },
  { key: '4.0', label: '等価', sub: '25個' },
  { key: '3.5', label: '3.5円', sub: '28個' },
  { key: '3.3', label: '3.3円', sub: '30個' },
  { key: '1.0', label: '1円', sub: '100個' },
];
const sessions = machines.map(machine => ({
  machine,
  exchange: '4.0',
  values: { denominator: machine.denominator, border: machine.borders['4.0'] ?? null, rate: machine.rate, entry: machine.entry?.charge ?? null, charge: 'charge', spins: null, hits: null, chains: null, lastHit: '' },
  rows: [{ kind: 'cash', yen: 1000, spins: null }],
  hits: [],
  maximum: null,
}));
let session = sessions[0];

function fieldNumber(field) {
  return field.validity.valid && Number.isFinite(field.valueAsNumber) ? field.valueAsNumber : null;
}

const STEP = 500;
// 持ち玉で回すときの玉の値段（貸玉）。4円パチは1玉4円、1円パチは1玉1円。
const rental = () => (session.exchange === '1.0' ? 1 : 4);
// 今の回し方：最後に「この後」を選んだ大当たりで決まる。なければ現金。
function playMode() {
  for (let i = session.hits.length - 1; i >= 0; i--) if (session.hits[i].after) return session.hits[i].after;
  return 'cash';
}
// 500円ぶん（4円なら125玉）ずつ動かす。
const stepFor = kind => (kind === 'balls' ? STEP / rental() : STEP);
const unitFor = kind => (kind === 'balls' ? '玉' : '円');
const newRow = () => (playMode() === 'balls' ? { kind: 'balls', balls: 1000 / rental(), spins: null } : { kind: 'cash', yen: 1000, spins: null });
// 回転率の計算用：持ち玉の行は貸玉の金額に直す（現金は減らないので総投資には入れない）。
function rateRows() {
  return session.rows.map(r => (r.kind === 'balls' ? { yen: r.balls === null ? null : r.balls * rental(), spins: r.spins } : r));
}
function usedBalls() {
  return session.rows.filter(r => r.kind === 'balls' && Number.isFinite(r.balls) && r.balls > 0 && Number.isSafeInteger(r.spins)).reduce((t, r) => t + r.balls, 0);
}
function stepper(input, onChange, step = () => STEP) {
  input.inputMode = 'numeric';
  input.min = '1';
  input.step = 'any';
  input.addEventListener('input', onChange);
  const box = document.createElement('div');
  box.className = 'stepper';
  const make = (label, delta, name) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.setAttribute('aria-label', name);
    button.addEventListener('click', () => {
      const current = fieldNumber(input) ?? 0;
      const size = step();
      input.value = Math.max(Math.min(current, size), current + delta * size);
      onChange();
    });
    return button;
  };
  input.replaceWith(box);
  box.append(make('−', -1, '1段減らす'), input, make('＋', 1, '1段増やす'));
  return box;
}

function amount(value, unit, digits = 0, signed = false) {
  if (value === null) return '—';
  const formatted = value.toLocaleString('ja-JP', {
    maximumFractionDigits: digits,
    signDisplay: signed ? 'exceptZero' : 'auto',
  });
  return `${formatted} ${unit}`;
}

function probability(value, unit) {
  if (value === null) return '—';
  if (value === 0) return '0%（発生確率ゼロ）';
  const percent = value * 100;
  const percentText = percent < 0.0001 ? percent.toExponential(2) : percent.toLocaleString('ja-JP', { maximumFractionDigits: 4 });
  const frequency = 1 / value;
  const frequencyText = frequency >= 1e7 ? frequency.toExponential(2) : Math.round(frequency).toLocaleString('ja-JP');
  return Number.isFinite(frequency)
    ? `${percentText}%（約${frequencyText}${unit}に1${unit}）`
    : `${percentText}%（極めてまれ）`;
}

function render() {
  const { denominator, border, rate, entry, charge, spins, hits, chains, lastHit } = session.values;
  const totals = turnover(rateRows(), border);
  const cash = turnover(session.rows.filter(r => r.kind !== 'balls'), border);
  byId('investment').textContent = amount(cash.investment, '円');
  const balls = usedBalls();
  byId('balls-used-box').hidden = balls === 0;
  byId('balls-used').textContent = amount(balls, '玉');
  byId('add').textContent = playMode() === 'balls' ? `＋ 次の${(1000 / rental()).toLocaleString('ja-JP')}玉（持ち玉）` : '＋ 次の千円';
  byId('play-mode').textContent = playMode() === 'balls' ? '今は持ち玉で回し中（現金は減りません）' : '';
  byId('meter-unit').textContent = playMode() === 'balls' ? 'この間に使った持ち玉 (玉)' : 'この間に使った金額 (円)';
  byId('total-spins').textContent = amount(totals.totalSpins, '回');
  byId('average').textContent = amount(totals.average, '回/千円', 2);
  byId('recent').textContent = amount(totals.recent, '回/千円', 2);
  byId('difference').textContent = amount(totals.difference, '回/千円', 2, true);
  const expected = byId('expected');
  expected.textContent = amount(totals.expected, '円/千円', 0, true);
  if (totals.expected !== null) {
    // 回転率÷ボーダー を機械割の目安として表示する。
    const ratio = document.createElement('small');
    ratio.className = 'ratio';
    ratio.textContent = ` (${(100 + totals.expected / 10).toLocaleString('ja-JP', { maximumFractionDigits: 1 })}%)`;
    expected.append(ratio);
  }
  byId('stop').hidden = !totals.stop;
  byId('max-spins').textContent = amount(session.maximum, '回');
  byId('my-hits-sum').textContent = hitSummary() ?? '—';
  byId('drought').textContent = probability(drought(denominator, spins), '人');
  const history = chainHistory(rate, entry, hits, chains);
  byId('chain-expected').textContent = history
    ? `${hits}回中 平均 ${history.expected.toLocaleString('ja-JP', { maximumFractionDigits: 1 })} 回くらい`
    : hits !== null && entry === null ? '突入率を入れると出ます' : '—';
  byId('chain-label').textContent = history?.atLeast === null || !history
    ? 'この連チャン数になる確率'
    : `${hits}回中 連チャン${chains}回${history.atLeast ? '以上' : '以下'}になる確率`;
  byId('chain-prob').textContent = probability(history?.tail ?? null, '回');
  const lastNote = byId('last-note');
  lastNote.hidden = !lastHit || !Number.isFinite(rate);
  if (!lastNote.hidden) {
    const percent = rate.toLocaleString('ja-JP', { maximumFractionDigits: 1 });
    lastNote.textContent = lastHit === 'chain'
      ? `直近は連チャン。RUSH中なら、次も連チャンする確率は継続率どおり ${percent}%（ここまでの連チャンには左右されません）。`
      : `直近は単発。次の当たりが連チャンになるには、まず突入率${entry === null ? '' : ` ${entry.toLocaleString('ja-JP', { maximumFractionDigits: 1 })}%`}でRUSHに入る必要があります（単発が続いても上がりません）。`;
  }
  for (const target of targets) {
    byId(`target-${target}`).cells[1].textContent = probability(streak(rate, target + 1), '回');
  }
  for (const button of byId('last-hit').children) button.setAttribute('aria-pressed', String(button.dataset.value === lastHit));
  for (const button of byId('charge').children) button.setAttribute('aria-pressed', String(button.dataset.value === charge));
}

function appendRow(row, index) {
  const entry = document.createElement('div');
  entry.className = 'entry';
  const number = document.createElement('span');
  number.textContent = `${index + 1}行目`;
  const kind = row.kind === 'balls' ? 'balls' : 'cash';
  const key = kind === 'balls' ? 'balls' : 'yen';
  if (kind === 'balls') entry.classList.add('balls');
  const yen = document.createElement('input');
  yen.type = 'number';
  yen.inputMode = 'numeric';
  yen.setAttribute('aria-label', `${index + 1}行目の${kind === 'balls' ? '持ち玉（玉）' : '金額（円）'}`);
  yen.value = row[key] ?? '';
  const spins = document.createElement('input');
  spins.type = 'number';
  spins.inputMode = 'numeric';
  spins.min = '0';
  spins.max = String(Number.MAX_SAFE_INTEGER);
  spins.step = '1';
  spins.placeholder = '回転数';
  spins.setAttribute('aria-label', `${index + 1}行目の回転数`);
  spins.value = row.spins ?? '';
  const yenBox = document.createElement('div');
  yenBox.append(yen);
  stepper(yen, () => { session.rows[index][key] = fieldNumber(yen); render(); }, () => stepFor(kind));
  spins.addEventListener('input', () => { session.rows[index].spins = fieldNumber(spins); render(); });
  const yenUnit = document.createElement('span');
  yenUnit.textContent = `${unitFor(kind)}で`;
  const spinUnit = document.createElement('span');
  spinUnit.textContent = '回';
  entry.append(number, yenBox.firstChild, yenUnit, spins, spinUnit);
  rows.append(entry);
  return spins;
}

const hitBox = byId('my-hits');
const after = [['cash', '現金'], ['balls', '持ち玉']];
function renderHits() {
  hitBox.replaceChildren();
  session.hits.forEach((hit, index) => {
    const card = document.createElement('div');
    card.className = 'hit';
    const head = document.createElement('div');
    head.className = 'hit-head';
    const title = document.createElement('span');
    title.textContent = `${index + 1}回目`;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'hit-remove';
    remove.textContent = '削除';
    remove.setAttribute('aria-label', `${index + 1}回目の大当たりを削除`);
    remove.addEventListener('click', () => { session.hits.splice(index, 1); renderHits(); render(); renderMeter(); });
    head.append(title, remove);
    const numberField = (label, key, placeholder) => {
      const wrap = document.createElement('label');
      wrap.className = 'field';
      wrap.textContent = label;
      const input = document.createElement('input');
      input.type = 'number';
      input.inputMode = 'numeric';
      input.min = '0';
      input.step = '1';
      input.placeholder = placeholder;
      input.value = hit[key] ?? '';
      input.addEventListener('input', () => { hit[key] = fieldNumber(input); render(); });
      wrap.append(input);
      return wrap;
    };
    const pair = document.createElement('div');
    pair.className = 'paired';
    pair.append(numberField('何回転で当たった', 'spins', '例 245'), numberField('獲得出玉 (発・任意)', 'balls', '例 1500'));
    const choose = document.createElement('div');
    choose.className = 'field';
    choose.textContent = 'この後';
    const tabs = document.createElement('div');
    tabs.className = 'tabs two';
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', `${index + 1}回目の後の回し方`);
    for (const [value, label] of after) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = `${label}で回した`;
      button.setAttribute('aria-pressed', String(hit.after === value));
      button.addEventListener('click', () => {
        hit.after = hit.after === value ? null : value;
        for (const other of tabs.children) other.setAttribute('aria-pressed', String(other === button && hit.after === value));
        render();
        renderMeter();
      });
      tabs.append(button);
    }
    choose.append(tabs);
    card.append(head, pair, choose);
    hitBox.append(card);
  });
}

function hitSummary() {
  const hits = session.hits;
  if (!hits.length) return null;
  const spins = hits.map(h => h.spins).filter(v => v !== null);
  const balls = hits.map(h => h.balls).filter(v => v !== null);
  const parts = [`${hits.length}回`];
  if (spins.length) parts.push(`平均 ${(spins.reduce((a, b) => a + b, 0) / spins.length).toLocaleString('ja-JP', { maximumFractionDigits: 0 })}回転で当たり`);
  if (balls.length) parts.push(`出玉計 ${balls.reduce((a, b) => a + b, 0).toLocaleString('ja-JP')}発`);
  return parts.join(' ／ ');
}

byId('hit-add').addEventListener('click', () => {
  session.hits.push({ spins: null, balls: null, after: null });
  renderHits();
  render();
  const inputs = hitBox.lastElementChild.querySelectorAll('input');
  inputs[0].focus();
});

const exchangeBox = byId('exchange');
for (const { key, label, sub } of exchanges) {
  const tab = document.createElement('button');
  tab.type = 'button';
  tab.dataset.key = key;
  tab.innerHTML = `${label}<small>${sub}</small>`;
  tab.addEventListener('click', () => {
    session.exchange = key;
    session.values.border = session.machine.borders[key] ?? null;
    byId('border').value = session.values.border ?? '';
    renderExchange();
    render();
  });
  exchangeBox.append(tab);
}

function renderExchange() {
  for (const tab of exchangeBox.children) {
    const key = tab.dataset.key;
    tab.setAttribute('aria-pressed', String(key === session.exchange));
    tab.classList.toggle('missing', session.machine.borders[key] === undefined);
  }
}

function loadMachine() {
  session = sessions[Number(select.value)];
  renderExchange();
  for (const id of editable) byId(id).value = session.values[id] ?? '';
  rows.replaceChildren();
  session.rows.forEach(appendRow);
  rows.scrollTop = rows.scrollHeight;
  renderHits();
  summary.hidden = true;
  copyStatus.hidden = true;
  render();
}

machines.forEach((machine, index) => select.add(new Option(machine.name, index)));
for (const target of targets) {
  const row = byId('probabilities').insertRow();
  row.id = `target-${target}`;
  const label = document.createElement('th');
  label.scope = 'row';
  label.textContent = `${target}回（${target + 1}連以上）`;
  row.append(label);
  row.insertCell();
}
for (const button of byId('charge').children) button.addEventListener('click', () => {
  session.values.charge = button.dataset.value;
  const preset = session.machine.entry?.[button.dataset.value];
  if (preset !== undefined) {
    session.values.entry = preset;
    byId('entry').value = preset;
  }
  render();
});
for (const button of byId('last-hit').children) button.addEventListener('click', () => {
  session.values.lastHit = button.dataset.value;
  render();
});
for (const id of editable) {
  const field = byId(id);
  field.addEventListener('input', () => {
    session.values[id] = fieldNumber(field);
    render();
  });
}
// 入力途中の桁や修正前の値を最大値として確定しない。
byId('spins').addEventListener('change', () => {
  const spins = session.values.spins;
  if (spins !== null) session.maximum = Math.max(session.maximum ?? 0, spins);
  render();
});
select.addEventListener('change', loadMachine);
byId('add').addEventListener('click', () => {
  const row = newRow();
  const index = session.rows.push(row) - 1;
  const field = appendRow(row, index);
  field.focus({ preventScroll: true });
  rows.scrollTop = rows.scrollHeight;
});

byId('finish').addEventListener('click', async () => {
  const machine = select.selectedOptions[0].textContent;
  const date = new Date().toLocaleString('ja-JP');
  const { spins, hits, chains, lastHit } = session.values;
  const largest = spins === null ? session.maximum : Math.max(spins, session.maximum ?? 0);
  const read = id => byId(id).textContent;
  const store = byId('store').value.trim();
  const unit = byId('unit').value.trim();
  const place = [store, unit && `${unit}番台`].filter(Boolean).join(' ');
  const myHits = session.hits.map((h, i) => {
    const bits = [`${i + 1}回目 ${h.spins === null ? '—' : `${h.spins}回転`}`];
    if (h.balls !== null) bits.push(`${h.balls.toLocaleString('ja-JP')}発`);
    if (h.after) bits.push(`この後 ${h.after === 'balls' ? '持ち玉' : '現金'}`);
    return '・' + bits.join(' ');
  });
  const record = [
    `実戦記録｜${machine}`,
    ...(place ? [place] : []),
    date,
    `総投資 ${read('investment')}${usedBalls() ? `＋持ち玉 ${read('balls-used')}` : ''} ／ 総回転 ${read('total-spins')}`,
    `平均回転率 ${read('average')} ／ ボーダー差 ${read('difference')}`,
    `期待値の目安 ${read('expected')}（換金率 ${exchanges.find(e => e.key === session.exchange).label}・ボーダー ${amount(session.values.border, '回/千円', 1)}）`,
    `最大ハマり ${amount(largest, '回')} ／ 連チャン ${hits === null ? '—' : `${chains ?? '—'}/${hits}回`}${lastHit ? `（直近 ${lastHit === 'chain' ? '連チャン' : '単発'}）` : ''}`,
    ...(myHits.length ? [`自分の大当たり ${hitSummary()}`, ...myHits] : []),
  ].join('\n');
  copyStatus.hidden = false;
  summary.hidden = true;
  try {
    await navigator.clipboard.writeText(record);
    copyStatus.textContent = '実戦記録をコピーしました。';
  } catch {
    copyStatus.textContent = '下の記録を選択してコピーしてください。';
    summary.value = record;
    summary.hidden = false;
    summary.focus();
    summary.select();
  }
});

function meterValues() {
  const start = fieldNumber(byId('meter-start'));
  const now = fieldNumber(byId('meter-now'));
  const yen = fieldNumber(byId('meter-yen'));
  const ok = start !== null && now !== null && yen !== null && yen > 0 && now >= start;
  return { start, now, yen, ok };
}

function renderMeter() {
  const { start, now, yen, ok } = meterValues();
  const preview = byId('meter-preview');
  if (ok) {
    const spins = now - start;
    const kind = playMode();
    const asYen = kind === 'balls' ? yen * rental() : yen;
    preview.textContent = `${spins}回 ÷ ${yen.toLocaleString('ja-JP')}${unitFor(kind)} → 千円あたり ${(spins / (asYen / 1000)).toLocaleString('ja-JP', { maximumFractionDigits: 2 })} 回`;
  } else if (start !== null && now !== null && now < start) {
    preview.textContent = '今の回転数がスタートより小さいです（大当たりで0に戻った？）';
  } else {
    preview.textContent = '—';
  }
  byId('meter-add').disabled = !ok;
}

for (const id of ['meter-start', 'meter-now']) byId(id).addEventListener('input', renderMeter);
stepper(byId('meter-yen'), renderMeter, () => stepFor(playMode()));
byId('meter-add').addEventListener('click', () => {
  const { start, now, yen, ok } = meterValues();
  if (!ok) return;
  const blank = session.rows.length === 1 && session.rows[0].spins === null;
  const row = playMode() === 'balls' ? { kind: 'balls', balls: yen, spins: now - start } : { kind: 'cash', yen, spins: now - start };
  if (blank) session.rows[0] = row; else session.rows.push(row);
  rows.replaceChildren();
  session.rows.forEach(appendRow);
  rows.scrollTop = rows.scrollHeight;
  byId('meter-start').value = now;
  byId('meter-now').value = '';
  byId('meter-yen').value = playMode() === 'balls' ? 1000 / rental() : 1000;
  renderMeter();
  render();
});

// 2つの入れ方は片方だけ開く（開くともう片方は閉じる）。両方閉じることもできる。
const modes = document.querySelectorAll('details.mode');
for (const mode of modes) mode.addEventListener('toggle', () => {
  if (mode.open) for (const other of modes) if (other !== mode) other.open = false;
});

// 誤タップで消さないよう、3秒以内にもう一度押したときだけ消す。
const reset = byId('reset');
let resetTimer = null;
reset.addEventListener('click', () => {
  if (!resetTimer) {
    reset.textContent = 'もう一度押すとリセット';
    reset.classList.add('armed');
    resetTimer = setTimeout(() => {
      resetTimer = null;
      reset.textContent = '金額と回転数をリセット';
      reset.classList.remove('armed');
    }, 3000);
    return;
  }
  clearTimeout(resetTimer);
  resetTimer = null;
  session.rows = [newRow()];
  rows.replaceChildren();
  session.rows.forEach(appendRow);
  byId('meter-start').value = '';
  byId('meter-now').value = '';
  byId('meter-yen').value = 1000;
  renderMeter();
  render();
  reset.textContent = 'リセットしました';
  reset.classList.remove('armed');
  setTimeout(() => { if (!resetTimer) reset.textContent = '金額と回転数をリセット'; }, 1500);
});

loadMachine();
renderMeter();

// 連チャン・ハマりの開閉を覚えておく（使う人だけ開いたままにできる）
document.querySelectorAll('details.fold').forEach((d) => {
  const key = 'riron-' + d.id;
  try { if (localStorage.getItem(key) === 'open') d.open = true; } catch (e) {}
  d.addEventListener('toggle', () => {
    try { localStorage.setItem(key, d.open ? 'open' : 'closed'); } catch (e) {}
  });
});
