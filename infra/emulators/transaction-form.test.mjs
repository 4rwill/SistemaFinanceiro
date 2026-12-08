import assert from 'node:assert/strict';

let observer, write = async () => {}, writes = 0;
const alerts = [], notices = [];
const originalError = console.error;
console.error = () => {};
class Element {
  value = ''; textContent = ''; innerHTML = ''; style = {}; dataset = {};
  checked = false; disabled = false; min = ''; max = ''; listeners = new Map(); attributes = new Map();
  classList = {
    items: new Set(), add(v) { this.items.add(v); }, remove(v) { this.items.delete(v); },
    contains(v) { return this.items.has(v); },
    toggle(v, on) { if (on) this.add(v); else this.remove(v); },
  };
  setAttribute(key, value) { this.attributes.set(key, value); }
  getAttribute(key) { return this.attributes.get(key); }
  removeAttribute(key) { this.attributes.delete(key); }
  addEventListener(type, listener) {
    const previous = this.listeners.get(type);
    this.listeners.set(type, (...args) => { previous?.(...args); listener(...args); });
  }
  focus() { document.activeElement = this; }
  appendChild() {}
  querySelectorAll() { return controls; }
}
const elements = new Map();
const el = id => {
  if (!elements.has(id)) elements.set(id, new Element());
  return elements.get(id);
};
const controls = ['trans-desc', 'trans-val', 'trans-date', 'trans-save', 'cancel'].map(el);
el('trans-save').textContent = 'Salvar';
globalThis.document = {
  getElementById: el, createElement: () => new Element(),
  querySelectorAll: () => [], querySelector: () => null,
};
globalThis.localStorage = { getItem: () => null };
globalThis.alert = message => alerts.push(message);
let mobile = false;
const viewportListeners = new Map();
globalThis.window = { refreshActiveViews() {}, matchMedia: () => ({ matches: mobile }), visualViewport: {
  scale: 1, height: 800, offsetTop: 0,
  addEventListener(event, handler) { viewportListeners.set(event, handler); },
}, SIP_FIREBASE: {
  db: {}, auth: {}, provider: {}, doc: () => ({}),
  onAuthStateChanged: (_auth, callback) => { observer = callback; return () => {}; },
  setDoc: async (...args) => { writes++; return write(...args); },
} };
const model = await import('../../js/model.js');
const form = await import('../../js/transactions.js');
el('trans-modal-overlay').style.setProperty = (name, value) => { el('trans-modal-overlay').style[name] = value; };
document.documentElement = { clientHeight: 800 };
model.setModelHooks({ showToast: result => notices.push(result), updateCalculations() {} });
model.startAuthObserver(async () => {});
await observer({ uid: 'client-a' }); model.setSessionAccess(true);
const month = model.MONTHS[0]; el('month-select').value = month;

// Mobile: abrir não força o teclado. Ao reduzir a área visível, rola só os campos.
mobile = true;
const trigger = el('quick-add');
trigger.focus();
form.openTransactionModal('variable');
assert.equal(document.activeElement, el('trans-modal-title'));
const fields = el('trans-fields');
const valueInput = el('trans-val');
fields.contains = node => node === valueInput;
fields.getBoundingClientRect = () => ({ top: 60, bottom: 360 });
valueInput.matches = () => true;
valueInput.getBoundingClientRect = () => ({ top: 390, bottom: 434 });
valueInput.focus();
window.visualViewport.height = 420;
viewportListeners.get('resize')();
assert.equal(fields.scrollTop, 86);
assert.equal(el('trans-modal-overlay').style['--transaction-viewport-height'], '420px');
assert(el('trans-modal-overlay').classList.contains('keyboard-open'));
assert.equal(el('trans-category-toggle').getAttribute('aria-expanded'), 'true');
form.toggleTransactionCategory();
assert.equal(el('trans-category-toggle').getAttribute('aria-expanded'), 'false');
form.closeTransactionModal();
assert.equal(document.activeElement, trigger);
mobile = false;
window.visualViewport.height = 800;

// Não persiste campos inválidos e indica/foca o primeiro erro.
form.openTransactionModal('income');
el('trans-desc').value = '   '; el('trans-val').value = '0,00';
await form.saveTransactionForm();
assert.equal(writes, 0);
assert.equal(document.activeElement, el('trans-desc'));
assert.equal(el('trans-desc').getAttribute('aria-invalid'), 'true');
assert.match(el('trans-desc-error').textContent, /descrição/);
assert.match(el('trans-val-error').textContent, /maior que zero/);
assert.equal(el('trans-feedback').dataset.state, 'validation');
el('trans-desc').value = 'Receita de teste';
el('trans-desc').listeners.get('input')();
assert.equal(el('trans-desc').getAttribute('aria-invalid'), undefined);
assert.equal(el('trans-desc-error').textContent, '');
await form.saveTransactionForm();
assert.equal(document.activeElement, el('trans-val'));
assert.equal(alerts.length, 0);

// Latência: desabilita controles, protege contra clique duplo e não fecha o modal.
el('trans-val').value = '100,00';
el('trans-val').listeners.get('input')();
assert.equal(el('trans-feedback').textContent, '');
let resolve;
write = () => new Promise(done => { resolve = done; });
const first = form.saveTransactionForm();
assert.equal(el('trans-save').textContent, 'Salvando…');
assert(controls.every(control => control.disabled));
assert.equal(el('trans-fields').getAttribute('aria-busy'), 'true');
assert.equal(el('trans-feedback').dataset.state, 'saving');
assert.equal(notices.length, 0);
await form.saveTransactionForm();
form.closeTransactionModal();
form.openTransactionModal('variable');
assert.equal(writes, 1);
assert.equal(model.getMonths()[month].income.length, 1);
assert.equal(el('trans-desc').value, 'Receita de teste');
assert(el('trans-modal-overlay').classList.contains('open'));
resolve(); await first;
assert.equal(notices[0].storage, 'cloud');
assert.equal(el('trans-save').textContent, 'Salvar');
assert(controls.every(control => !control.disabled));
assert.equal(el('trans-fields').getAttribute('aria-busy'), undefined);
assert(!el('trans-modal-overlay').classList.contains('open'));

// Erro de rede: sem alerta bloqueante, dados preservados e retry disponível.
form.openTransactionModal('income');
el('trans-desc').value = 'Outra receita'; el('trans-val').value = '50,00';
write = async () => { throw Object.assign(Error('Rede indisponível'), { code: 'unavailable' }); };
await form.saveTransactionForm();
assert.equal(model.getMonths()[month].income.length, 1);
assert(el('trans-modal-overlay').classList.contains('open'));
assert.equal(el('trans-desc').value, 'Outra receita');
assert.equal(el('trans-val').value, '50,00');
assert.equal(el('trans-feedback').dataset.state, 'error');
assert.match(el('trans-feedback').textContent, /conexão/);
assert.equal(alerts.length, 0);
assert.equal(el('trans-save').disabled, false);
write = async () => {};
await form.saveTransactionForm();
assert.equal(model.getMonths()[month].income.length, 2);

// A data define o período do gasto, inclusive ao criar e mover um lançamento.
const sourceYear = model.selectedYear;
const dateInput = el('trans-date');
form.openTransactionModal('variable');
el('trans-desc').value = 'Despesa de teste'; el('trans-val').value = '10,00'; dateInput.value = '';
const beforeDate = writes;
await form.saveTransactionForm();
assert.equal(writes, beforeDate);
assert.equal(document.activeElement, dateInput);
assert.equal(dateInput.getAttribute('aria-invalid'), 'true');
dateInput.value = `${sourceYear}-02-30`;
await form.saveTransactionForm();
assert.equal(writes, beforeDate);
dateInput.value = `${sourceYear}-02-01`;
dateInput.oninput();
assert.equal(el('trans-period').textContent, `Período: fevereiro de ${sourceYear}`);
assert.equal(el('month-select').value, 'janeiro');
await form.saveTransactionForm(true);
assert.equal(writes, beforeDate + 1);
assert.equal(el('month-select').value, 'fevereiro');
assert.equal(dateInput.value, `${sourceYear}-02-01`);
assert.equal(el('trans-period').textContent, `Período: fevereiro de ${sourceYear}`);
assert.equal(model.getMonths().janeiro.variable.length, 0);
const saved = model.getMonths().fevereiro.variable[0];
assert.equal(saved.desc, 'Despesa de teste');

const targetYear = sourceYear + 3;
model.db.cards = [{ id: 'card', name: 'Teste', closing: 20 }];
form.openTransactionModal('variable', saved.id);
dateInput.value = `${targetYear}-12-22`;
dateInput.onchange();
el('trans-method').value = 'card';
el('trans-card-kind').value = 'installments';
el('trans-installment-count').value = '2';
assert.equal(el('trans-period').textContent, `Período: dezembro de ${targetYear}`);

write = async () => { throw Object.assign(Error('Rede indisponível'), { code: 'unavailable' }); };
await form.saveTransactionForm();
assert.equal(dateInput.value, `${targetYear}-12-22`);
assert.equal(model.selectedYear, sourceYear);
assert.equal(model.db.years[targetYear], undefined);
assert.equal(model.getMonths().fevereiro.variable[0].id, saved.id);

write = async () => {};
await form.saveTransactionForm();
assert.equal(model.selectedYear, targetYear);
assert.equal(el('month-select').value, 'dezembro');
assert.equal(el('year-select').value, targetYear);
assert.equal(model.db.years[sourceYear].months.fevereiro.variable.length, 0);
const [moved] = model.getMonths().dezembro.variable;
assert.equal(moved.id, saved.id);
assert.deepEqual(moved.installments.map(({ year, month, val }) => [year, month, val]), [[targetYear + 1, 0, 5], [targetYear + 1, 1, 5]]);

model.setSelectedYear(sourceYear);
el('month-select').value = month;
form.openTransactionModal('income');
assert.equal(el('trans-date-error').textContent, '');
assert.equal(el('trans-feedback').textContent, '');

// Sessão nova pode usar o formulário; a confirmação antiga não altera o novo envio.
el('trans-desc').value = 'Sessão antiga'; el('trans-val').value = '15,00';
write = () => new Promise(done => { resolve = done; });
const oldSave = form.saveTransactionForm();
const finishOld = resolve;
await observer({ uid: 'client-b' }); model.resetMemory(); model.setSessionAccess(true);
form.openTransactionModal('income');
el('trans-desc').value = 'Sessão nova'; el('trans-val').value = '20,00';
const newSave = form.saveTransactionForm();
const finishNew = resolve;
finishOld(); await oldSave;
assert.equal(el('trans-save').textContent, 'Salvando…');
assert.equal(el('trans-save').disabled, true);
assert.equal(el('trans-desc').value, 'Sessão nova');
assert(el('trans-modal-overlay').classList.contains('open'));
finishNew(); await newSave;
assert.equal(el('trans-save').disabled, false);
assert.equal(model.getMonths()[month].income.length, 1);

model.beginDemo();
form.openTransactionModal('income');
el('trans-desc').value = 'Receita demonstrativa'; el('trans-val').value = '25,00';
const beforeDemo = writes;
await form.saveTransactionForm();
assert.equal(writes, beforeDemo);
assert.equal(notices.at(-1).storage, 'memory');
assert.equal(el('trans-feedback').textContent, '');
console.error = originalError;
console.log('PASS: validação/foco, envio duplo, controles pendentes, erro inline, retry, datas, sessão e demonstração.');
