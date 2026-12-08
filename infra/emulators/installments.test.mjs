import assert from 'node:assert/strict';
import { buildInstallments, installmentSchedule, MAX_INSTALLMENTS } from '../../js/installments.js';
import { cardInvoiceBalance, cardInvoiceDetails, hasInstallmentPayments, hasSettledInstallmentCycle, installmentYears, monthlySummary } from '../../js/finance.js';
import { paymentAgenda } from '../../js/payment-agenda.js';

const card = { id: 'c', name: 'Teste', closing: 20, dueDay: 5, limit: 1000 };
assert.deepEqual(buildInstallments(100, 3, '2026-12-21', card), [
  { year: 2027, month: 0, number: 1, val: 33.34 },
  { year: 2027, month: 1, number: 2, val: 33.33 },
  { year: 2027, month: 2, number: 3, val: 33.33 },
]);
assert.equal(buildInstallments(600, 3, '2026-12-19', card)[0].month, 11);
assert.equal(buildInstallments(600, 3, '2026-12-20', card)[0].month, 11);
assert.equal(buildInstallments(600, 3, '2028-02-29', { ...card, closing: 31 })[0].month, 1);
for (const count of [0, 1, 2.5, MAX_INSTALLMENTS + 1, Infinity]) {
  assert.equal(buildInstallments(100, count, '2026-12-21', card), null);
}
assert.equal(buildInstallments(.02, 3, '2026-12-21', card), null);
assert.equal(buildInstallments(30, 3, '2026-02-29', card), null);
assert.equal(buildInstallments(30, 3, '9999-12-21', card), null);

const date = '2026-12-22';
const parts = buildInstallments(600, 3, date, card);
const purchase = { id: 7, date, val: 600, method: card.id, installments: parts };
const december = { variable: [purchase] };
const january = { variable: [] };
const later = { id: 8, date: '2027-02-21', val: 300, method: card.id, installments: buildInstallments(300, 3, '2027-02-21', card) };
const data = { cards: [card], years: { 2026: { months: { dezembro: december } }, 2027: { months: { janeiro: january, fevereiro: { variable: [later] } } } } };
assert.equal(monthlySummary(data, 2026, 10).creditOutstanding, 0);
assert.equal(monthlySummary(data, 2026, 11).projectedBalance, 0);
assert.equal(monthlySummary(data, 2027, 0).creditOutstanding, 600);
assert.equal(monthlySummary(data, 2027, 0).invoicesPending, 0);
assert.equal(monthlySummary(data, 2027, 1).invoicesPending, 200);
const dueInJanuary = { ...data, cards: [{ ...card, dueDay: 25 }] };
assert.equal(monthlySummary(dueInJanuary, 2027, 0).projectedBalance, -200);
assert.equal(cardInvoiceBalance(data, card, 2026, 11).total, 0);
const detail = cardInvoiceDetails(data, card, 2027, 0);
assert.equal(detail.purchaseRows.length, 1);
assert.equal(detail.purchaseRows[0].date, date);
assert.deepEqual(detail.purchaseRows[0].installment, { number: 1, total: 3, schedule: parts });
assert.equal(detail.debt, 600);
assert.equal(detail.available, 400);
assert.equal(detail.next.purchases[0].installment.number, 2);
assert.equal(detail.next.purchases[0].val, 200);
assert.equal(cardInvoiceDetails(data, card, 2027, 2).purchases, 300);
assert.deepEqual([...installmentYears(data)], [2027]);
const payday = (month, val) => ({ val, date: '2027-01-01', method: 'debit', invoicePayment: { cardId: card.id, year: 2027, month } });
assert.equal(hasInstallmentPayments(data, purchase), false);
january.variable.push(payday(0, 70));
assert.equal(hasInstallmentPayments(data, purchase), true);
assert.equal(hasSettledInstallmentCycle(data, purchase, card), false);
assert.equal(cardInvoiceBalance(data, card, 2027, 0).total, 130);
assert.equal(cardInvoiceDetails(data, card, 2027, 0).available, 470);
assert.equal(monthlySummary(data, 2027, 0).projectedBalance, -70);
assert.equal(monthlySummary(data, 2027, 1).projectedBalance, -200);
january.variable.push(payday(0, 130), payday(1, 200));
assert.equal(hasSettledInstallmentCycle(data, purchase, card), true);
assert.equal(cardInvoiceBalance(data, card, 2027, 0).total, 0);
assert.equal(cardInvoiceBalance(data, card, 2027, 1).total, 0);
assert.equal(cardInvoiceDetails(data, card, 2027, 0).available, 800);
assert.equal(cardInvoiceBalance(data, { ...card, closing: 31 }, 2027, 2).total, 300, 'O fechamento alterado mantém o plano emitido');
assert.deepEqual(paymentAgenda(data, new Date(2027, 2, 15)).dated.map(item => [item.month, item.value]), [[2, 300]]);
const imported = JSON.parse(JSON.stringify(data));
assert.deepEqual(installmentSchedule(imported.years[2026].months.dezembro.variable[0]), parts);
assert.deepEqual(installmentSchedule({ ...purchase, val: 601 }), []);
assert.equal(cardInvoiceBalance(imported, card, 2027, 2).total, 300);
console.log('PASS: parcelas em centavos, calendário, dívida sem antecipação, pagamentos, limite, agenda e backup.');
