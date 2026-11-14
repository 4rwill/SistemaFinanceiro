import assert from 'node:assert/strict';

const storage = new Map();
const elements = new Map();
const element = id => {
  if (!elements.has(id)) elements.set(id, {});
  return elements.get(id);
};
globalThis.document = { getElementById: element };
globalThis.window = { SIP_FIREBASE: {} };
globalThis.localStorage = {
  getItem: key => storage.get(key),
  setItem: (key, value) => storage.set(key, value),
};
const model = await import('../../js/model.js');
const { startOnboarding, renderOnboarding, setOnboardingVisible } = await import('../../js/onboarding.js');

assert.equal(renderOnboarding(), false);
assert.equal(element('first-steps-reopen').hidden, true);
model.setSessionAccess(true);
startOnboarding('new');
assert.equal(renderOnboarding(), true);
assert.equal(element('first-steps-meter').value, 0);
model.db.years[2020] = { months: { janeiro: { income: [{ val: 10 }], fixed: [{ val: 5 }] } } };
model.db.cards = [{ id: 'test' }];
renderOnboarding();
assert.equal(element('first-steps-meter').value, 3);
assert.equal(element('first-steps-expense-done').hidden, false);
setOnboardingVisible(false);
assert.equal(renderOnboarding(), false);
assert.equal(element('first-steps-reopen').hidden, false);

model.setSessionAccess(false);
model.beginDemo();
assert.equal(renderOnboarding(), false);
assert.equal(element('first-steps-reopen').hidden, true);
setOnboardingVisible(true);
assert.equal(storage.size, 1);
assert.equal([...storage.values()][0], 'hidden');

model.resetMemory();
model.setSessionAccess(true);
model.db.goals = [{ id: 'existing-goal' }];
startOnboarding('existing');
assert.equal(renderOnboarding(), false);
assert.equal(element('first-steps-reopen').hidden, false);
setOnboardingVisible(true);
assert.equal(renderOnboarding(), true);

model.resetMemory();
model.setSessionAccess(true);
startOnboarding('new');
assert.equal(renderOnboarding(), false);
setOnboardingVisible(true);
assert.equal(renderOnboarding(), true);
console.log('PASS: progresso por registros, conta antiga, dispensa, reabertura e isolamento de sessão.');
