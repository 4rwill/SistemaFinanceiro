import assert from 'node:assert/strict';

// Exercita o modelo e os handlers reais, com gravações controladas e dados fictícios.
let observer, writeError = null, deferredWrite = null, writes = [], cloudData = null;
let fromCache = false;
const notifications = [], messages = [], loggedErrors = [];
const originalError = console.error;
console.error = (...args) => loggedErrors.push(args);
globalThis.alert = text => messages.push(text);
globalThis.confirm = () => true;
globalThis.localStorage = { getItem: () => null };
let reloads = 0;
globalThis.location = { reload: () => reloads++ };
class Element {
  value = ''; checked = false; style = {}; innerHTML = ''; children = [];
  textContent = ''; dataset = {}; disabled = false; attributes = new Map();
  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) { this.attributes.delete(name); }
  getAttribute(name) { return this.attributes.get(name); }
  addEventListener() {}
  querySelector() { return null; }
  querySelectorAll() { return []; }
  focus() {}
  classList = {
    values: new Set(),
    add(value) { this.values.add(value); },
    remove(value) { this.values.delete(value); },
    contains(value) { return this.values.has(value); },
  };
  appendChild(child) { this.children.push(child); }
}
const elements = new Map();
const element = id => {
  if (!elements.has(id)) elements.set(id, new Element());
  return elements.get(id);
};
const checks = new Map();
let paymentOptions = [];
globalThis.document = {
  getElementById: element,
  createElement: () => new Element(),
  querySelectorAll: selector => {
    if (selector === '.month-check input') return [...checks.values()];
    if (selector === 'input[name="trans-method"]') return paymentOptions;
    return [];
  },
  querySelector: selector => {
    if (selector === 'input[name="trans-method"]:checked') return paymentOptions.find(input => input.checked);
    if (selector === 'input[value="debit"]') return paymentOptions.find(input => input.value === 'debit');
    const month = selector.match(/value="([a-z]+)"/);
    return selector.startsWith('.month-check') ? checks.get(month?.[1]) : null;
  },
};
globalThis.window = {
  refreshActiveViews() {},
  SIP_FIREBASE: {
    db: {}, auth: {}, provider: {},
    doc: (_db, collection, uid) => ({ collection, uid }),
    getDoc: async () => ({
      exists: () => cloudData !== null,
      data: () => structuredClone(cloudData),
      metadata: { fromCache },
    }),
    setDoc: async (ref, data) => {
      writes.push({ ref, data: structuredClone(data) });
      if (deferredWrite) return deferredWrite;
      if (writeError) throw writeError;
    },
    onAuthStateChanged: (_auth, callback) => { observer = callback; return () => {}; },
  },
};
const model = await import('../../js/model.js');
const { saveChanges, resetSystem } = await import('../../js/save-controller.js');
const transactions = await import('../../js/transactions.js');
const cards = await import('../../js/cards-controller.js');
const goals = await import('../../js/goals-controller.js');
const navigation = await import('../../js/navigation.js');
model.MONTHS.forEach(month => checks.set(month, Object.assign(new Element(), { value: month })));
const month = model.MONTHS[0];
element('month-select').value = month;
model.setModelHooks({ showToast: result => notifications.push(result), updateCalculations() {} });
model.startAuthObserver(async () => {});
await observer({ uid: 'client-a' });

let ran = false;
await assert.rejects(model.saveData(() => { ran = true; }), { code: 'app/access-denied' });
assert.equal(ran, false);
assert.equal(writes.length, 0);
model.setSessionAccess(true);
const identity = model.db;
const baseline = structuredClone(model.db);
writeError = Object.assign(new Error('Gravação indisponível'), { code: 'unavailable' });
await assert.rejects(model.saveData(db => db.goals.push({ id: 1, name: 'Falha' })), { code: 'unavailable' });
assert.equal(model.db, identity);
assert.deepEqual(model.db, baseline);
assert.equal(notifications.length, 0);
writeError = null;
assert.deepEqual(await model.saveData(db => db.goals.push({ id: 2, name: 'Confirmado' })), { storage: 'cloud' });
assert.deepEqual(writes.at(-1).data.goals.map(g => g.id), [2], 'Próximo save não carrega a alteração que falhou');
assert.equal(writes.at(-1).ref.uid, 'client-a');
assert.equal(notifications.at(-1).storage, 'cloud');

// Erro de renderização posterior não deve desfazer dados já confirmados.
model.setModelHooks({ showToast() { throw Error('Render indisponível'); } });
assert.deepEqual(await model.saveData(db => db.goals.push({ id: 3 })), { storage: 'cloud' });
assert.deepEqual(model.db.goals.map(g => g.id), [2, 3]);
model.setModelHooks({ showToast: result => notifications.push(result) });

// Segunda operação não pode alterar o snapshot pendente.
let release;
deferredWrite = new Promise(resolve => { release = resolve; });
const pending = model.saveData(db => db.cards.push({ id: 'pending' }));
await assert.rejects(model.saveData(db => db.cards.push({ id: 'duplicate' })), { code: 'app/save-in-progress' });
assert.deepEqual(model.db.cards.map(c => c.id), ['pending']);
release(); await pending; deferredWrite = null;

// Resposta antiga, inclusive uma rejeição, não restaura ou notifica a sessão nova.
let rejectOld;
deferredWrite = new Promise((_resolve, reject) => { rejectOld = reject; });
const stale = saveChanges(db => db.cards.push({ id: 'old-session' }));
await observer({ uid: 'client-b' });
model.resetMemory(); model.setSessionAccess(true);
const beforeStale = structuredClone(model.db);
const noticeCount = notifications.length, messageCount = messages.length;
rejectOld(writeError = Object.assign(Error('Falha antiga'), { code: 'permission-denied' }));
assert.equal(await stale, null);
assert.deepEqual(model.db, beforeStale);
assert.equal(notifications.length, noticeCount);
assert.equal(messages.length, messageCount);
deferredWrite = null; writeError = null;
await model.saveData();
assert.equal(writes.at(-1).ref.uid, 'client-b');

// Mesmo uma gravação antiga confirmada não fecha/notifica o fluxo da sessão nova.
deferredWrite = new Promise(resolve => { release = resolve; });
const staleSuccess = saveChanges(db => db.cards.push({ id: 'previous-session' }));
await observer({ uid: 'client-c' });
model.resetMemory(); model.setSessionAccess(true);
const newSession = structuredClone(model.db);
release();
assert.equal(await staleSuccess, null);
assert.deepEqual(model.db, newSession);
assert.equal(notifications.length, noticeCount + 1);
deferredWrite = null;

// Formulários reais: falha preserva entrada e modal, retry cria somente um registro.
writeError = Object.assign(Error('Falha simulada'), { code: 'permission-denied' });
transactions.openTransactionModal('income');
element('trans-desc').value = 'Receita de teste'; element('trans-val').value = '100,00';
await transactions.saveTransactionForm();
assert.equal(model.getMonths()[month].income.length, 0);
assert(element('trans-modal-overlay').classList.contains('open'));
assert.equal(element('trans-desc').value, 'Receita de teste');
assert.match(element('trans-feedback').textContent, /acesso mudou/);
writeError = null;
await transactions.saveTransactionForm();
assert.equal(model.getMonths()[month].income.length, 1);
assert(!element('trans-modal-overlay').classList.contains('open'));

// A sequência mantém data e cartão só após confirmação e limpa o restante.
const debit = Object.assign(new Element(), { value: 'debit', parentElement: new Element() });
const credit = Object.assign(new Element(), { value: 'test-card', parentElement: new Element() });
paymentOptions = [debit, credit];
transactions.openTransactionModal('variable');
debit.checked = false; credit.checked = true;
const customDate = element('trans-date').min.replace(/01$/, '12');
element('trans-date').value = customDate;
element('trans-desc').value = 'Compra de teste';
element('trans-val').value = '50,00';
element('trans-cat').value = 'TESTE';
writeError = Error('Falha simulada');
await transactions.saveTransactionForm(true);
assert.equal(element('trans-desc').value, 'Compra de teste');
assert.equal(element('trans-cat').value, 'TESTE');
writeError = null;
await transactions.saveTransactionForm(true);
assert(element('trans-modal-overlay').classList.contains('open'));
assert.equal(element('trans-date').value, customDate);
assert(credit.checked);
for (const id of ['trans-desc', 'trans-val', 'trans-cat']) assert.equal(element(id).value, '');
const savedPurchase = model.getMonths()[month].variable.pop();
assert.equal(savedPurchase.method, credit.value);
assert.equal(savedPurchase.date, customDate);
assert.equal(Object.hasOwn(savedPurchase, 'dueDate'), false);

// Compra parcelada tem um único registro. Falha e clique duplo não duplicam o plano.
const installmentCard = { id: credit.value, name: 'Cartão parcelado', closing: 20, limit: 1000 };
model.db.cards.push(installmentCard);
transactions.openTransactionModal('variable');
debit.checked = false; credit.checked = true;
element('trans-card-kind').value = 'installments';
element('trans-installment-count').value = '3';
element('trans-date').value = customDate;
element('trans-desc').value = 'Notebook';
element('trans-val').value = '100,00';
const beforeInstallments = structuredClone(model.db);
writeError = Error('Falha simulada');
await transactions.saveTransactionForm();
assert.deepEqual(model.db, beforeInstallments);
assert.equal(element('trans-installment-count').value, '3');
writeError = null;
let finishInstallmentWrite;
deferredWrite = new Promise(resolve => { finishInstallmentWrite = resolve; });
const savingInstallment = transactions.saveTransactionForm();
await transactions.saveTransactionForm();
assert.equal(model.getMonths()[month].variable.length, 1);
finishInstallmentWrite(); await savingInstallment; deferredWrite = null;
const savedInstallments = model.getMonths()[month].variable[0];
assert.equal(savedInstallments.val, 100);
assert.deepEqual(savedInstallments.installments.map(part => part.val), [33.34, 33.33, 33.33]);
const { captureDeletion, deleteTransaction, restoreTransaction } = await import('../../js/deletion-service.js');
const target = captureDeletion(month, 'variable', 0);
const paidCycle = savedInstallments.installments[0];
model.getMonths()[month].variable.push({ method: 'debit', val: 1,
  invoicePayment: { cardId: installmentCard.id, year: paidCycle.year, month: paidCycle.month } });
await assert.rejects(deleteTransaction(target), /pagamento/);
model.getMonths()[month].variable.pop();
await deleteTransaction(target);
assert.equal(model.getMonths()[month].variable.length, 0);
await restoreTransaction(target);
assert.deepEqual(model.getMonths()[month].variable[0], savedInstallments);
transactions.openTransactionModal('variable', savedInstallments.id);
debit.checked = false; credit.checked = true;
element('trans-card-kind').value = 'single';
element('trans-date').value = customDate;
element('trans-val').value = '120,00';
await transactions.saveTransactionForm();
assert.equal(model.getMonths()[month].variable[0].val, 120);
assert.equal(Object.hasOwn(model.getMonths()[month].variable[0], 'installments'), false);
model.getMonths()[month].variable.length = 0;
model.db.cards = model.db.cards.filter(item => item.id !== installmentCard.id);
paymentOptions = [];

// Edição e replicação de fixas: rollback abrange todos os meses.
transactions.openTransactionModal('fixed');
assert.equal(element('field-months').open, false);
assert.equal(element('trans-recurrence-summary').textContent, 'Somente neste mês');
model.getMonths()[month].fixed = [{ id: 10, desc: 'Aluguel', val: 100, cat: 'CONTAS', paid: false }];
transactions.openTransactionModal('fixed', 10);
element('trans-desc').value = 'Aluguel editado'; element('trans-val').value = '200,00';
element('trans-due-day').value = '31';
checks.get(model.MONTHS[1]).checked = true;
const fixedBefore = structuredClone(model.db);
writeError = Error('Falha simulada');
await transactions.saveTransactionForm();
assert.deepEqual(model.db, fixedBefore);
assert.equal(element('trans-desc').value, 'Aluguel editado');
await transactions.toggleStatus(month, 0);
assert.equal(model.getMonths()[month].fixed[0].paid, false);
await transactions.delRow(month, 'income', 0);
await (await import('../../js/deletion-controller.js')).confirmDeletion();
assert.equal(model.getMonths()[month].income.length, 1);
writeError = null;
await transactions.saveTransactionForm();
assert.equal(model.getMonths()[month].fixed[0].val, 200);
assert.equal(model.getMonths()[model.MONTHS[1]].fixed.length, 1);
assert.equal(model.getMonths()[model.MONTHS[1]].fixed[0].dueDay, 31);
transactions.openTransactionModal('fixed', 10);
assert.equal(element('field-months').open, true);
assert.equal(element('trans-recurrence-summary').textContent, '2 meses selecionados');
transactions.closeTransactionModal();

cards.openCardModal();
element('card-name').value = 'Cartão de teste'; element('card-limit').value = '500,00';
element('card-closing').value = '25';
element('card-due-day').value = '32';
await cards.saveCardForm();
assert.equal(model.db.cards.length, 0);
assert.equal(element('card-due-day').getAttribute('aria-invalid'), 'true');
element('card-due-day').value = '5';
writeError = Error('Falha simulada');
await cards.saveCardForm();
assert.equal(model.db.cards.length, 0);
assert(element('card-modal-overlay').classList.contains('open'));
assert.equal(element('card-name').value, 'Cartão de teste');
writeError = null; await cards.saveCardForm();
assert.equal(model.db.cards.length, 1);
assert.equal(model.db.cards[0].dueDay, 5);
assert.equal(model.db.cards[0].closing, '25');
const cardId = model.db.cards[0].id;
writeError = Error('Falha simulada');
await cards.deleteCard(cardId);
assert.equal(model.db.cards.length, 1);
const variableCount = model.getMonths()[month].variable.length;
await cards.payInvoice(cardId, 50);
assert.equal(model.getMonths()[month].variable.length, variableCount);

goals.openGoalModal();
element('goal-name').value = 'Meta de teste'; element('goal-target').value = '500,00'; element('goal-current').value = '100,00';
await goals.saveGoalForm();
assert.equal(model.db.goals.length, 0);
assert(element('goal-modal-overlay').classList.contains('open'));
assert.equal(element('goal-name').value, 'Meta de teste');
writeError = null; await goals.saveGoalForm();
assert.equal(model.db.goals.length, 1);
writeError = Error('Falha simulada');
await goals.deleteGoal(model.db.goals[0].id);
assert.equal(model.db.goals.length, 1);
const beforeReset = structuredClone(model.db);
await resetSystem();
assert.equal(reloads, 0);
assert.deepEqual(model.db, beforeReset);

// FileReader controlado: a importação real não anuncia sucesso em falha.
let importFinished;
globalThis.FileReader = class {
  readAsText(file) { importFinished = this.onload({ target: { result: file.text } }); }
};
const importInput = { value: 'backup.json', files: [{ text: JSON.stringify({ years: {}, goals: [{ id: 99 }], cards: [] }) }] };
const beforeImport = structuredClone(model.db);
const importMessages = messages.length;
navigation.handleImport(importInput); await importFinished;
assert.deepEqual(model.db, beforeImport);
assert.equal(importInput.value, '');
assert.equal(messages.length, importMessages + 1);
assert(!messages.at(-1).includes('sucesso'));

// Inicialização: falha ao criar/migrar documento propaga ao controle de acesso.
cloudData = null;
fromCache = true;
const writesBeforeCacheMiss = writes.length;
await assert.rejects(model.loadDataCloud(), /confirmar os dados da conta/);
assert.equal(writes.length, writesBeforeCacheMiss);
fromCache = false;
await assert.rejects(model.loadDataCloud(), /Falha simulada/);
cloudData = { months: Object.fromEntries(model.MONTHS.map(m => [m, { fixed: [], variable: [], income: [] }])) };
await assert.rejects(model.loadDataCloud(), /Falha simulada/);

// Demonstração não faz writes e comunica armazenamento em memória, inclusive importação.
writeError = null;
model.beginDemo();
const demoWrites = writes.length;
assert.deepEqual(await model.saveData(db => db.goals.push({ id: 100 })), { storage: 'memory' });
assert.equal(writes.length, demoWrites);
assert.equal(notifications.at(-1).storage, 'memory');
navigation.handleImport(importInput); await importFinished;
assert.equal(writes.length, demoWrites);
assert.match(messages.at(-1), /demonstração/);
assert(!messages.at(-1).includes('salvos na nuvem com sucesso'));
const backup = {
  years: { 2028: { months: { fevereiro: {
    fixed: [{ desc: 'Com vencimento', dueDay: 31 }, { desc: 'Legado' }],
    variable: [{ date: '2028-02-29', dueDate: '2028-03-05' }, {
      id: 81, method: 'card-imported', date: '2028-02-20', val: 100,
      installments: [{ year: 2028, month: 1, number: 1, val: 50 }, { year: 2028, month: 2, number: 2, val: 50 }],
    }], income: [],
  } } } },
  cards: [{ closing: '25', dueDay: 5 }, { closing: '20' }], goals: [],
};
navigation.handleImport({ value: 'backup.json', files: [{ text: JSON.stringify(backup) }] });
await importFinished;
assert.deepEqual(JSON.parse(JSON.stringify(model.db)), backup);
const { showToast } = await import('../../js/view.js');
showToast({ storage: 'memory' });
assert.match(element('toast').innerHTML, /não salvo na nuvem/);
console.error = originalError;
console.log('PASS: rollback, retry, concorrência, sessão, handlers de formulários/exclusões/fatura, importação, reset, inicialização e demonstração.');
