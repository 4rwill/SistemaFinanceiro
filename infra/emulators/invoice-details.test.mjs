import assert from 'node:assert/strict';
import { cardInvoice, cardInvoiceBalance, cardInvoiceDetails, monthlySummary } from '../../js/finance.js';

const card = { id: 'card', name: 'Casa', closing: 20, limit: 1000 };
const purchase = (id, date, val) => ({ id, method: card.id, date, val });
const payment = (id, val, year, month) => ({ id, method: 'debit', val, invoicePayment: { cardId: card.id, year, month } });
const legacy = (id, name) => ({ id, method: 'debit', val: 10, desc: `Pagamento Fatura ${name}`, cat: 'Cartão de Crédito' });
const december = [
  purchase('at-close', '2026-12-20', 120.01),
  purchase('after-close', '2026-12-21', 200.02),
  purchase('missing-date', null, 30),
  purchase('bad-date', '2026-12-00', 11),
  purchase('other-month', '2026-11-06', 7),
  payment('partial-dec', 20.01, '2026', '11'),
  legacy('legacy', 'Casa'),
  legacy('renamed', 'Nome anterior'),
  legacy('ambiguous', 'Duplicado'),
  payment('invalid-period', 50, 2026, null),
  { id: 'ordinary-debit', method: 'debit', val: 80, cat: 'Cartão de Crédito', desc: 'Tarifa bancária' },
];
const january = [
  purchase('new-year', '2027-01-20', 50.03),
  purchase('after-january', '2027-01-21', 40.04),
  payment('partial-later', 25, 2026, 11),
];
const data = {
  cards: [card, { id: 'a', name: 'Duplicado' }, { id: 'b', name: 'Duplicado' }],
  years: { 2026: { months: { dezembro: { variable: december } } }, 2027: { months: { janeiro: { variable: january } } } },
};
const ids = rows => rows.map(item => item.id);

const current = cardInvoiceDetails(data, card, 2026, 11);
assert.deepEqual(ids(current.purchaseRows), ['at-close']);
assert.deepEqual(current.paymentRows.map(row => [row.item.id, row.year, row.month]), [
  ['partial-dec', 2026, 11], ['legacy', 2026, 11], ['partial-later', 2027, 0],
]);
assert.deepEqual(cardInvoiceBalance(data, card, 2026, 11), { purchases: 120.01, payments: 55.01, total: 65 });
assert.deepEqual(cardInvoice(data, card, 2026, 11), { purchases: 120.01, payments: 55.01, total: 65, available: 661.98 });
assert.deepEqual([current.purchases, current.payments, current.total, current.debt, current.available], [120.01, 55.01, 65, 338.02, 661.98]);
assert.equal(current.debt, monthlySummary(data, 2026, 11).creditOutstanding);
assert.deepEqual(ids(current.undatedPurchases.map(row => row.item)), ['missing-date', 'bad-date', 'other-month']);
assert.deepEqual(ids(current.unlinkedPayments), ['renamed', 'ambiguous', 'invalid-period']);
assert.equal(current.closingDate, '2026-12-20');
assert.equal(current.cycleStartDate, '2026-11-21');
assert.equal(current.next.year, 2027);
assert.equal(current.next.month, 0);
assert.deepEqual(ids(current.next.purchases), ['after-close', 'new-year']);

const next = cardInvoiceDetails(data, card, 2027, 0);
assert.equal(next.cycleStartDate, '2026-12-21');
assert.deepEqual(ids(next.purchaseRows), ids(current.next.purchases));
assert.deepEqual(ids(next.next.purchases), ['after-january']);
assert.deepEqual([next.purchases, next.payments, next.total, next.debt, next.available], [250.05, 0, 250.05, 403.09, 596.91]);
december.push(payment('last-payment', current.total, 2026, 11));
assert.equal(cardInvoiceDetails(data, card, 2026, 11).total, 0);
assert.equal(cardInvoiceDetails(data, card, 2027, 0).total, 250.05);

const shortMonth = cardInvoiceDetails({}, { ...card, closing: 31 }, 2027, 1);
assert.equal(shortMonth.closingDate, '2027-02-28');
assert.equal(shortMonth.cycleStartDate, '2027-02-01');
assert.deepEqual(shortMonth.purchaseRows, []);
assert.deepEqual(shortMonth.paymentRows, []);
assert.equal(shortMonth.total, 0);
console.log('PASS: fechamento inclusive, virada do ano, próxima fatura, quitação, débito acumulado, limite e registros sem vínculo.');
