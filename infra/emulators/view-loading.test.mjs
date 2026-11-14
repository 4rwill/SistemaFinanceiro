import assert from 'node:assert/strict';

let requests = 0;
let resolveRequest;
const retry = { focus() {} };
const goals = { innerHTML: '', classList: { contains: () => true }, querySelector: () => retry };
const grid = { innerHTML: '' };
globalThis.document = {
  getElementById: id => id === 'view-goals' ? goals : id === 'goals-container' ? grid : {
    classList: { contains: () => false },
  },
};
globalThis.localStorage = { getItem: () => null };
globalThis.window = { SIP_FIREBASE: {} };
globalThis.fetch = () => {
  requests++;
  return new Promise(resolve => { resolveRequest = resolve; });
};
const { refreshActiveViews } = await import('../../js/navigation.js');
const request = refreshActiveViews();
assert.equal(refreshActiveViews(), request);
assert.equal(requests, 1);
assert.match(goals.innerHTML, /Carregando/);
resolveRequest({ ok: false });
const logError = console.error;
try {
  console.error = () => {};
  await request;
} finally {
  console.error = logError;
}
assert.match(goals.innerHTML, /Não foi possível carregar/);
assert.equal(grid.innerHTML, '');
const retryRequest = retry.onclick();
assert.equal(refreshActiveViews(), retryRequest);
assert.equal(requests, 2);
resolveRequest({ ok: true, text: async () => '<div id="goals-container"></div>' });
await retryRequest;
assert.match(grid.innerHTML, /Nenhuma meta cadastrada/);
refreshActiveViews();
assert.equal(requests, 2);
console.log('PASS: carregamento compartilhado, falha distinta do estado vazio e recuperação sem refetch.');
