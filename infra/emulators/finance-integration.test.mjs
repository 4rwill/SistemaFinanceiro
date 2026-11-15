import assert from 'node:assert/strict';
let observer, writes = 0, fail = false;
const elements = new Map();
const el = id => {
  if (!elements.has(id)) elements.set(id, { value: '', innerText: '', innerHTML: '', style: {}, setAttribute() {} });
  return elements.get(id);
};
globalThis.document = {
  querySelectorAll: () => [],
  getElementById: id => ['mainChart', 'catChart', 'delete-modal-overlay'].includes(id) ? null : el(id),
};
globalThis.localStorage = { getItem: () => 'false', setItem() {} };
globalThis.alert = () => {};
globalThis.confirm = () => true;
globalThis.window = { refreshActiveViews() {}, SIP_FIREBASE: {
  auth: {}, db: {}, doc: () => ({}),
  setDoc: async () => { if (fail) throw Object.assign(Error('Falha'), { code: 'unavailable' }); writes++; },
  onAuthStateChanged: (_auth, handler) => { observer = handler; },
} };
const model = await import('../../js/model.js');
const view = await import('../../js/view.js');
const { loadPrivacyPreference } = await import('../../js/privacy.js');
const navigation = await import('../../js/navigation.js');
loadPrivacyPreference('account:test');
const { payInvoice, payInvoiceForPeriod } = await import('../../js/cards-controller.js');
const { markFixedPaid } = await import('../../js/transactions.js');
model.startAuthObserver(async () => {}); await observer({ uid: 'fictitious' }); model.setSessionAccess(true);
model.setSelectedYear(2026);
model.db.cards = [{ id: 'card', name: 'Teste', closing: 20, limit: 1000 }];
model.getMonths().janeiro.income = [{ val: 1000 }];
model.getMonths().janeiro.variable = [{ val: 100, method: 'card', date: '2026-01-10' }];
el('month-select').value = 'janeiro';
await payInvoice('card', 999);
assert.equal(writes, 1);
const payment = model.getMonths().janeiro.variable[1];
assert.equal(payment.val, 100, 'Pagamento recalcula a fatura em vez de aceitar valor obsoleto do HTML');
assert.deepEqual(payment.invoicePayment, { cardId: 'card', year: 2026, month: 0 });
assert.match(payment.date, /^2026-01-/);
await payInvoice('card', 100);
assert.equal(writes, 1, 'Fatura quitada não gera segundo débito');
// Dashboard e gestão mensal devem mostrar os mesmos saldos no período de corte.
const now = new Date(); model.setSelectedYear(now.getFullYear());
const month = model.MONTHS[now.getMonth()]; el('month-select').value = month;
view.renderDashboard(); navigation.updateCalculations();
assert.equal(el('kpi-total-balance').innerText, el('m-balance').innerText);
assert.equal(el('kpi-committed-balance').innerText, el('m-committed-balance').innerText);
// Rejeição do Firestore não marca a fatura como quitada.
model.setSelectedYear(2026); el('month-select').value = 'fevereiro';
model.getMonths().fevereiro.variable = [{ val: 50, method: 'card', date: '2026-02-10' }];
fail = true; const previousError = console.error; console.error = () => {};
await payInvoice('card', 50); console.error = previousError;
assert.equal(model.getMonths().fevereiro.variable.length, 1);
assert.equal(writes, 1);
fail = false;
model.getMonths().dezembro.variable = [{ val: 75, method: 'card', date: '2026-12-26' }];
await payInvoiceForPeriod('card', 2027, 0);
assert.equal(model.selectedYear, 2026);
assert.equal(el('month-select').value, 'fevereiro');
assert.deepEqual(model.db.years[2027].months.janeiro.variable[0].invoicePayment, { cardId: 'card', year: 2027, month: 0 });
await payInvoiceForPeriod('card', 2027, 0);
assert.equal(model.db.years[2027].months.janeiro.variable.length, 1);
model.db.years[2027].months.janeiro.fixed = [{ id: 17, val: 60, paid: false }];
await markFixedPaid(2027, 0, 17);
await markFixedPaid(2027, 0, 17);
assert.equal(model.db.years[2027].months.janeiro.fixed[0].paid, true);
assert.equal(writes, 3);

const agenda = el('payment-agenda-list');
Object.assign(agenda, { contains: () => false, querySelector: () => null, querySelectorAll: () => [] });
model.setSelectedYear(now.getFullYear());
el('month-select').value = month;
model.getMonths()[month].fixed.push({ id: 18, desc: 'Internet', val: 123.45, paid: false, dueDay: now.getDate() });
window.refreshActiveViews = view.renderDashboard;
view.renderDashboard();
assert.match(agenda.innerHTML, /123,45/);
view.togglePrivacyMode();
assert.match(agenda.innerHTML, /R\$ •••••/);
assert.match(agenda.innerHTML, /Vence hoje/);
assert.doesNotMatch(agenda.innerHTML, /123,45/);
await markFixedPaid(now.getFullYear(), now.getMonth(), 18);
assert.doesNotMatch(agenda.innerHTML, /Internet/);
assert.equal(writes, 4);
console.log('PASS: saldos, quitação sem duplicidade, rollback e atualização da agenda em modo privacidade.');
