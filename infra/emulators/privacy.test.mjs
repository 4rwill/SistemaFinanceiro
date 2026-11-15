import assert from 'node:assert/strict';
import * as privacy from '../../js/privacy.js';

const saved = new Map([['privacyMode', 'false']]);
globalThis.localStorage = {
  getItem: key => saved.get(key),
  setItem: (key, value) => saved.set(key, value),
};

privacy.loadPrivacyPreference('account:alice');
assert.equal(privacy.isPrivacyMode, true, 'Preferência antiga sem dono não revela dados de uma conta');
assert.equal(privacy.formatBRL(321.09), 'R$ •••••');
privacy.togglePrivacyPreference();
assert.equal(saved.get('privacyMode:account:alice'), 'false');
assert.match(privacy.formatBRL(321.09), /321,09/);

privacy.loadPrivacyPreference();
assert.equal(privacy.isPrivacyMode, true);
privacy.loadPrivacyPreference('account:bob');
assert.equal(privacy.isPrivacyMode, true);
privacy.loadPrivacyPreference('demo');
assert.equal(privacy.isPrivacyMode, true);
privacy.togglePrivacyPreference();
privacy.loadPrivacyPreference('demo');
assert.equal(privacy.isPrivacyMode, false);
privacy.loadPrivacyPreference('account:bob');
assert.equal(privacy.isPrivacyMode, true);

let accepted = false;
globalThis.confirm = message => {
  assert.match(message, /inclui os valores reais/);
  return accepted;
};
assert.equal(privacy.confirmUnmaskedExport('backup JSON'), false);
accepted = true;
assert.equal(privacy.confirmUnmaskedExport('relatório PDF'), true);
assert.match(privacy.formatCurrency(321.09), /321,09/);
assert.equal(privacy.formatBRL(321.09), 'R$ •••••', 'A exportação não muda a formatação da tela');
assert.equal(privacy.formatPercent(42), '•••%');
privacy.loadPrivacyPreference('account:alice');
assert.equal(privacy.isPrivacyMode, false, 'A conta recupera sua preferência');

globalThis.localStorage = {
  getItem() { throw new Error('Armazenamento indisponível'); },
  setItem() { throw new Error('Armazenamento indisponível'); },
};
privacy.loadPrivacyPreference('demo');
assert.equal(privacy.isPrivacyMode, true);
privacy.togglePrivacyPreference();
assert.equal(privacy.isPrivacyMode, false);
console.log('PASS: preferência por conta e demonstração, exportação isolada e funcionamento sem armazenamento.');
