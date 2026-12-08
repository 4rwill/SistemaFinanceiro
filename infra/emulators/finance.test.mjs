import assert from 'node:assert/strict';
import { monthlyTotals, monthlySummary, annualSummary, cardInvoice } from '../../js/finance.js';
const data = { years: {
  2025: { months: { dezembro: { income: [{ val: 500 }], variable: [{ val: 100, method: 'c', date: '2025-12-21' }] } } },
  2026: { months: { janeiro: {
    income: [{ val: 1000 }], fixed: [{ val: 200, paid: true }, { val: 50, paid: false }],
    variable: [{ val: 40 }, { val: 60, method: 'c', date: '2026-01-10' }, { val: 20, method: 'c', date: '2026-01-21' }],
  } } },
}, cards: [{ id: 'c', name: 'Teste', closing: 20, limit: 1000 }] };
const card = data.cards[0];
let summary = monthlySummary(data, 2026, 0);
assert.equal(summary.previousBalance, 500);
assert.equal(summary.income, 1000);
assert.equal(summary.cashExpenses, 240);
assert.equal(summary.balance, 1260);
assert.equal(summary.creditOutstanding, 180);
assert.equal(summary.invoicesPending, 160);
assert.equal(summary.projectedBalance, 1050);
assert.deepEqual(cardInvoice(data, card, 2026, 0), { purchases: 160, payments: 0, total: 160, available: 820 });
const jan = data.years[2026].months.janeiro;
jan.variable.push({ val: 160, method: 'debit', invoicePayment: { cardId: 'c', year: 2026, month: 0 } });
summary = monthlySummary(data, 2026, 0);
assert.equal(summary.balance, 1100);
assert.equal(summary.creditOutstanding, 20);
assert.equal(summary.projectedBalance, 1050, 'Quitar não conta novamente a compra no comprometido');
assert.equal(cardInvoice(data, card, 2026, 0).total, 0);
assert.equal(cardInvoice(data, card, 2026, 0).available, 980);
assert.equal(annualSummary(data, 2026, new Date(2026, 0, 15)).balance, summary.balance);
assert.equal(annualSummary(data, 2026, new Date(2026, 0, 15)).projectedBalance, summary.projectedBalance);
assert.equal(annualSummary(data, 2026, new Date(2026, 0, 15)).cashExpenses, 400);
assert.equal(monthlySummary(data, 2026, 1).previousBalance, summary.balance);
assert.equal(annualSummary(data, 2027, new Date(2026, 0, 1)).income, 0);
assert.equal(annualSummary(data, 2025, new Date(2026, 0, 1)).income, 500);
// Legado com strings, campos ausentes e pagamentos sem metadados.
jan.variable.pop();
jan.variable.push({ val: '160', desc: 'Pagamento Fatura Teste', cat: 'Cartão de Crédito', method: 'debit' });
assert.equal(cardInvoice(data, card, 2026, 0).total, 0);
assert.equal(monthlySummary(data, 2026, 0).projectedBalance, 1050);
assert.deepEqual(monthlyTotals({ variable: [{ val: '0.10' }, { val: .2 }, { val: 'invalido' }] }),
  { income: 0, cashExpenses: .3, fixedPending: 0, creditPurchases: 0 });
assert.equal(monthlySummary({ years: {} }, 2026, 0).balance, 0);
// Cartão removido não faz a compra virar saída de caixa.
assert.equal(monthlyTotals({ variable: [{ val: 70, method: 'removed-card' }] }).cashExpenses, 0);
console.log('PASS: caixa, compromissos, anos, fechamento, quitação, legado, centavos e dados incompletos.');
