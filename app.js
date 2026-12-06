'use strict';

const { drought, streak, consecutive, turnover } = calculations;
const byId = id => document.getElementById(id);
const select = byId('machine');
const rows = byId('rows');
const summary = byId('summary');
const copyStatus = byId('copy-status');
const editable = ['denominator', 'border', 'rate', 'spins', 'count'];
const targets = [5, 10, 15];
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
  values: { denominator: machine.denominator, border: machine.borders['4.0'] ?? null, rate: machine.rate, spins: null, count: null },
  rows: [{ yen: 1000, spins: null }],
  maximum: null,
}));
let session = sessions[0];

function fieldNumber(field) {
  return field.validity.valid && Number.isFinite(field.valueAsNumber) ? field.valueAsNumber : null;
}

const STEP = 500;
// 金額は＋/−で500円ずつ動かせる。数字を直接打ち込むこともできる。
function stepper(input, onChange) {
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
      input.value = Math.max(Math.min(current, STEP), current + delta);
      onChange();
    });
    return button;
  };
  input.replaceWith(box);
  box.append(make('−', -STEP, '500円減らす'), input, make('＋', STEP, '500円増やす'));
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
  const { denominator, border, rate, spins, count } = session.values;
  const totals = turnover(session.rows, border);
  byId('investment').textContent = amount(totals.investment, '円');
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
  byId('drought').textContent = probability(drought(denominator, spins), '人');
  byId('streak-label').textContent = count >= 1 ? `${count}連以上が起きる確率` : '直前と同じ連数以上';
  byId('streak').textContent = probability(streak(rate, count), '回');

  for (const target of targets) {
    const [, next, both] = byId(`target-${target}`).cells;
    next.textContent = probability(streak(rate, target), '回');
    both.textContent = probability(consecutive(rate, count, target), '回');
  }
}

function appendRow(row, index) {
  const entry = document.createElement('div');
  entry.className = 'entry';
  const number = document.createElement('span');
  number.textContent = `${index + 1}行目`;
  const yen = document.createElement('input');
  yen.type = 'number';
  yen.inputMode = 'numeric';
  yen.min = '500';
  yen.step = '500';
  yen.setAttribute('aria-label', `${index + 1}行目の金額（円）`);
  yen.value = row.yen ?? '';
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
  stepper(yen, () => { session.rows[index].yen = fieldNumber(yen); render(); });
  spins.addEventListener('input', () => { session.rows[index].spins = fieldNumber(spins); render(); });
  const yenUnit = document.createElement('span');
  yenUnit.textContent = '円で';
  const spinUnit = document.createElement('span');
  spinUnit.textContent = '回';
  entry.append(number, yenBox.firstChild, yenUnit, spins, spinUnit);
  rows.append(entry);
  return spins;
}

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
  label.textContent = `${target}連以上`;
  row.append(label);
  row.insertCell();
  row.insertCell();
}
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
  const row = { yen: 1000, spins: null };
  const index = session.rows.push(row) - 1;
  const field = appendRow(row, index);
  field.focus({ preventScroll: true });
  rows.scrollTop = rows.scrollHeight;
});

byId('finish').addEventListener('click', async () => {
  const machine = select.selectedOptions[0].textContent;
  const date = new Date().toLocaleString('ja-JP');
  const { spins, count } = session.values;
  const largest = spins === null ? session.maximum : Math.max(spins, session.maximum ?? 0);
  const read = id => byId(id).textContent;
  const record = [
    `実戦記録｜${machine}`,
    date,
    `総投資 ${read('investment')} ／ 総回転 ${read('total-spins')}`,
    `平均回転率 ${read('average')} ／ ボーダー差 ${read('difference')}`,
    `期待値の目安 ${read('expected')}（換金率 ${exchanges.find(e => e.key === session.exchange).label}・ボーダー ${amount(session.values.border, '回/千円', 1)}）`,
    `最大ハマり ${amount(largest, '回')} ／ 最終連チャン数 ${amount(count, '連')}`,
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
    preview.textContent = `${spins}回 ÷ ${yen.toLocaleString('ja-JP')}円 → 千円あたり ${(spins / (yen / 1000)).toLocaleString('ja-JP', { maximumFractionDigits: 2 })} 回`;
  } else if (start !== null && now !== null && now < start) {
    preview.textContent = '今の回転数がスタートより小さいです（大当たりで0に戻った？）';
  } else {
    preview.textContent = '—';
  }
  byId('meter-add').disabled = !ok;
}

for (const id of ['meter-start', 'meter-now']) byId(id).addEventListener('input', renderMeter);
stepper(byId('meter-yen'), renderMeter);
byId('meter-add').addEventListener('click', () => {
  const { start, now, yen, ok } = meterValues();
  if (!ok) return;
  const blank = session.rows.length === 1 && session.rows[0].spins === null;
  const row = { yen, spins: now - start };
  if (blank) session.rows[0] = row; else session.rows.push(row);
  rows.replaceChildren();
  session.rows.forEach(appendRow);
  rows.scrollTop = rows.scrollHeight;
  byId('meter-start').value = now;
  byId('meter-now').value = '';
  byId('meter-yen').value = 1000;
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
  session.rows = [{ yen: 1000, spins: null }];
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
