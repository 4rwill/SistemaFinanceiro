import assert from 'node:assert/strict';
let observer, writes = 0, fail = false;
const elements = new Map();
const el = id => {
  if (!elements.has(id)) elements.set(id, { value: '', innerText: '', innerHTML: '', style: {} });
  return elements.get(id);
};
globalThis.document = {
  querySelectorAll: () => [],
  getElementById: id => ['mainChart', 'catChart'].includes(id) ? null : el(id),
};
globalThis.localStorage = { getItem: () => 'false' };
globalThis.alert = () => {};
globalThis.confirm = () => true;
globalThis.window = { refreshActiveViews() {}, SIP_FIREBASE: {
  auth: {}, db: {}, doc: () => ({}),
  setDoc: async () => { if (fail) throw Object.assign(Error('Falha'), { code: 'unavailable' }); writes++; },
  onAuthStateChanged: (_auth, handler) => { observer = handler; },
} };
const model = await import('../../js/model.js');
const view = await import('../../js/view.js');
const navigation = await import('../../js/navigation.js');
const { payInvoice } = await import('../../js/cards-controller.js');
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
console.log('PASS: painel/mensal coerentes, quitação recalculada, sem pagamento duplicado e rollback de fatura.');
