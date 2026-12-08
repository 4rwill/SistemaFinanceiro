import assert from 'node:assert/strict';
const elements = new Map();
const element = id => {
  if (!elements.has(id)) elements.set(id, { value: '', innerText: '', style: {}, hidden: false,
    innerHTML: '', setAttribute() {}, classList: { contains: () => id === 'view-dashboard' } });
  return elements.get(id);
};
let chartConfig, destroyed = 0;
globalThis.document = { getElementById: id => id === 'catChart' ? null : element(id), querySelectorAll: () => [] };
element('mainChart').getContext = () => ({});
const yearOptions = [];
element('year-select').appendChild = option => yearOptions.push(Number(option.value));
document.createElement = () => ({});
globalThis.Chart = class { constructor(_ctx, config) { chartConfig = config; } destroy() { destroyed++; } };
globalThis.localStorage = { getItem: () => 'false', setItem() {} };
globalThis.window = { SIP_FIREBASE: {}, refreshActiveViews: () => view.renderDashboard() };
globalThis.fetch = async () => ({ ok: true, text: async () => '<section>Dashboard</section>' });
const model = await import('../../js/model.js');
const view = await import('../../js/view.js');
const { loadPrivacyPreference } = await import('../../js/privacy.js');
const navigation = await import('../../js/navigation.js');
loadPrivacyPreference('account:test');
model.setSelectedYear(2026);
model.db.cards = [{ id: 'card', closing: 20 }];
model.getMonths().dezembro.income = [{ val: 1000 }];
model.getMonths().dezembro.fixed = [{ val: 200, paid: true }, { val: 50 }];
model.getMonths().dezembro.variable = [{ val: 80, method: 'card', date: '2026-12-10' }, { val: 400, method: 'card', date: '2026-12-21' }];
element('month-select').value = 'dezembro';
view.renderDashboard(); navigation.updateCalculations();
for (const [kpi, monthly] of [['total-balance','balance'], ['total-inc','inc'], ['total-exp','exp'], ['committed-balance','committed-balance']]) {
  assert.equal(element('kpi-' + kpi).innerText, element('m-' + monthly).innerText);
}
assert.equal(element('kpi-total-balance').innerText, view.formatBRL(800));
assert.equal(element('kpi-committed-balance').innerText, view.formatBRL(670));
assert.equal(element('dashboard-period').innerText, 'Dezembro de 2026');
assert.equal(chartConfig.data.datasets[1].data[11], 1000);
assert.match(chartConfig.options.plugins.tooltip.callbacks.label({dataset:{label:'Entradas'},raw:1000}), /1\.000/);
element('month-select').value = 'janeiro';
view.renderDashboard();
assert.equal(element('kpi-total-inc').innerText, view.formatBRL(0));
assert.equal(element('annual-income').innerText, view.formatBRL(1000));
assert.equal(element('annual-expenses').innerText, view.formatBRL(200));
assert.equal(element('annual-result').innerText, view.formatBRL(800));
assert.equal(element('annual-savings-rate').innerText, '80%');
element('month-select').value = 'dezembro';
view.togglePrivacyMode();
assert.equal(element('dashboard-chart-content').hidden, true);
assert.equal(window.mainChartInst, null);
assert.ok(destroyed > 0);
for (const id of ['total-balance','total-inc','total-exp','committed-balance','previous-balance','fixed-pending','invoices-pending']) {
  assert.equal(element('kpi-' + id).innerText, 'R$ •••••');
}
assert.match(chartConfig.options.plugins.tooltip.callbacks.label({dataset:{label:'Entradas'},raw:1000}), /•••••/);
for (const id of ['annual-income', 'annual-expenses', 'annual-result']) {
  assert.equal(element(id).innerText, 'R$ •••••');
}
assert.equal(element('annual-savings-rate').innerText, '•••%');
navigation.populateYearSelector();
assert.ok(yearOptions.includes(new Date().getFullYear() + 1), 'O painel oferece o próximo ano mesmo vazio');
element('year-select').value = '2027';
navigation.handleYearChange(); await new Promise(resolve => setImmediate(resolve));
assert.equal(element('month-select').value, 'dezembro', 'Troca de ano preserva mês');
view.togglePrivacyMode();
assert.equal(element('kpi-total-inc').innerText, view.formatBRL(0));
assert.equal(element('kpi-total-balance').innerText, view.formatBRL(800), 'Ano seguinte carrega saldo anterior');
assert.equal(element('dashboard-period').innerText, 'Dezembro de 2027');
assert.equal(element('annual-income').innerText, view.formatBRL(0));
assert.equal(element('annual-result').innerText, view.formatBRL(0));
assert.equal(element('annual-savings-rate').innerText, '—');
await view.setupUI();
assert.equal(model.selectedYear, new Date().getFullYear(), 'Abertura da conta retorna ao ano atual');
assert.equal(element('month-select').value, model.MONTHS[new Date().getMonth()], 'Primeiro acesso usa mês atual');
console.log('PASS: resumo por período, caixa mensal, compromissos, virada de ano, mês vazio e privacidade do gráfico.');
