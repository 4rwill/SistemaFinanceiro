import assert from 'node:assert/strict';
let observer, failure = false;
globalThis.window = { refreshActiveViews() {}, SIP_FIREBASE: {
  db: {}, auth: {}, doc: () => ({}),
  setDoc: async () => { if (failure) throw Object.assign(Error('Falha'), { code: 'unavailable' }); },
  onAuthStateChanged: (_auth, callback) => { observer = callback; },
} };
class Element {
  textContent = ''; hidden = true; disabled = false; isConnected = true;
  classList = { add() {}, remove() {} };
  focus() { document.activeElement = this; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
}
const nodes = new Map();
const el = id => { if (!nodes.has(id)) nodes.set(id, new Element()); return nodes.get(id); };
globalThis.document = { getElementById: el, querySelector: () => el('fallback'), querySelectorAll: () => [], activeElement: el('opener') };
const model = await import('../../js/model.js');
const service = await import('../../js/deletion-service.js');
const ui = await import('../../js/deletion-controller.js');
model.startAuthObserver(async () => {}); await observer({ uid: 'test' }); model.setSessionAccess(true);
model.getMonths().janeiro.income = [{ id: 1, desc: 'Um', val: 10 }, { id: 2, desc: '<b>Dois</b>', val: 20 }, { id: 3, desc: 'Três', val: 30 }];
const year = model.selectedYear;
const target = service.captureDeletion('janeiro', 'income', 1);
// A identidade capturada continua válida após reordenação, filtro ou mudança de ano.
model.getMonths().janeiro.income.reverse(); model.setSelectedYear(year + 1);
await service.deleteTransaction(target);
assert.deepEqual(model.db.years[year].months.janeiro.income.map(x => x.id), [3, 1]);
await service.restoreTransaction(target);
assert.equal(model.db.years[year].months.janeiro.income.filter(x => x.id === 2).length, 1);
await assert.rejects(service.restoreTransaction(target), /já existe/);
model.setSelectedYear(year);
// Edição posterior à confirmação é detectada.
const changed = service.captureDeletion('janeiro', 'income', 0);
model.getMonths().janeiro.income[0].val = 99;
await assert.rejects(service.deleteTransaction(changed), /alterado/);
const fresh = service.captureDeletion('janeiro', 'income', 0);
failure = true;
const before = structuredClone(model.db);
await assert.rejects(service.deleteTransaction(fresh)); assert.deepEqual(model.db, before);
failure = false; await service.deleteTransaction(fresh);
failure = true; const deleted = structuredClone(model.db);
await assert.rejects(service.restoreTransaction(fresh)); assert.deepEqual(model.db, deleted);
failure = false; await service.restoreTransaction(fresh);

// Modal seguro: descrição literal, cancelamento, foco e falha inline.
ui.requestDeletion('janeiro', 'income', 0);
assert.equal(el('delete-description').textContent, model.getMonths().janeiro.income[0].desc);
assert.equal(document.activeElement, el('delete-cancel'));
el('delete-cancel').onclick(); assert.equal(document.activeElement, el('opener'));
ui.requestDeletion('janeiro', 'income', 0);
failure = true; await ui.confirmDeletion();
assert.match(el('delete-feedback').textContent, /Não foi possível excluir/);
failure = false; const count = model.getMonths().janeiro.income.length;
await ui.confirmDeletion(); assert.equal(model.getMonths().janeiro.income.length, count - 1);
assert.equal(el('delete-undo').hidden, false);
failure = true; await ui.undoDeletion();
assert.equal(model.getMonths().janeiro.income.length, count - 1);
assert.match(el('delete-undo-message').textContent, /Não foi possível restaurar/);
failure = false; await ui.undoDeletion(); assert.equal(model.getMonths().janeiro.income.length, count);
assert.equal(el('delete-undo').hidden, true);
const realNow = Date.now;
let now = realNow();
Date.now = () => now;
ui.requestDeletion('janeiro', 'income', 0); await ui.confirmDeletion();
now += 8000;
await ui.undoDeletion(); Date.now = realNow;
assert.equal(model.getMonths().janeiro.income.length, count - 1);
assert.equal(el('delete-undo').hidden, true);
ui.requestDeletion('janeiro', 'income', 0); await ui.confirmDeletion();
model.resetMemory(); model.setSessionAccess(true);
assert.equal(el('delete-undo').hidden, true);
await ui.undoDeletion(); assert.equal(model.getMonths().janeiro.income.length, 0);
await assert.rejects(service.restoreTransaction(target), /sessão mudou/);
console.log('PASS: identidade, período, conflito, rollback, cancelamento, foco, retry, expiração e sessão.');
