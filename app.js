'use strict';

const { drought, streak, consecutive, turnover } = calculations;
const byId = id => document.getElementById(id);
const select = byId('machine');
const rows = byId('rows');
const summary = byId('summary');
const copyStatus = byId('copy-status');
const editable = ['denominator', 'border', 'rate', 'spins', 'count'];
const targets = [5, 10, 15];
const sessions = machines.map(machine => ({
  values: { denominator: machine.denominator, border: machine.border, rate: machine.rate, spins: null, count: null },
  rows: [null],
  maximum: null,
}));
let session = sessions[0];

function fieldNumber(field) {
  return field.validity.valid && Number.isFinite(field.valueAsNumber) ? field.valueAsNumber : null;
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
  byId('expected').textContent = amount(totals.expected, '円/千円', 0, true);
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

function appendRow(value, index) {
  const label = document.createElement('label');
  label.className = 'entry';
  label.textContent = `${index + 1} 千円目`;
  const field = document.createElement('input');
  field.type = 'number';
  field.inputMode = 'numeric';
  field.min = '0';
  field.max = String(Number.MAX_SAFE_INTEGER);
  field.step = '1';
  field.placeholder = '回転数';
  field.value = value ?? '';
  field.addEventListener('input', () => {
    session.rows[index] = fieldNumber(field);
    render();
  });
  label.append(field);
  rows.append(label);
  return field;
}

function loadMachine() {
  session = sessions[Number(select.value)];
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
  const index = session.rows.push(null) - 1;
  const field = appendRow(null, index);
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
    `期待値の目安 ${read('expected')}（等価交換前提）`,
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

loadMachine();
