import assert from 'node:assert/strict';
import { paymentAgenda } from '../../js/payment-agenda.js';

const data = {
  cards: [
    { id: 'card', name: 'Cartão', closing: 25, dueDay: 5 },
    { id: 'legacy', name: 'Legado', closing: 25 },
  ],
  years: {
    2026: { months: { dezembro: {
      fixed: [
        { id: 1, desc: 'Atrasada', dueDay: 4, val: 120 },
        { id: 2, desc: 'Paga', dueDay: 12, val: 100, paid: true },
        { id: 3, desc: 'Sem dia', val: 99 },
        { id: 4, desc: 'Hoje', dueDay: 28, val: 80 },
      ],
      variable: [
        { method: 'card', date: '2026-12-12', val: 50 },
        { method: 'card', date: '2026-12-18', val: 40 },
        { method: 'card', date: '2026-12-27', val: 25 },
        { method: 'legacy', date: '2026-12-18', val: 20 },
        { method: 'debit', date: '2026-12-18', val: 35 },
      ],
    } } },
    2027: { months: { janeiro: {
      fixed: [
        { id: 6, desc: 'No limite', dueDay: 27, val: 30 },
        { id: 7, desc: 'Fora da janela', dueDay: 28, val: 100 },
      ],
      variable: [{ val: 40, invoicePayment: { cardId: 'card', year: 2026, month: 11 } }],
    } } },
  },
};

const now = new Date(2026, 11, 28, 23, 30);
const agenda = paymentAgenda(data, now);
assert.equal(agenda.through, '2027-01-27');
assert.deepEqual(agenda.dated.map(item => [item.id, item.dueDate, item.value, item.status]), [
  [1, '2026-12-04', 120, 'Vencido'],
  [4, '2026-12-28', 80, 'Vence hoje'],
  ['card', '2027-01-05', 50, 'A vencer'],
  [6, '2027-01-27', 30, 'A vencer'],
]);
assert.deepEqual(agenda.undated.map(item => item.id), [3, 'legacy']);
data.years[2027].months.janeiro.variable[0].val = 90;
data.years[2026].months.dezembro.fixed[0].paid = true;
assert.deepEqual(paymentAgenda(data, now).dated.map(item => item.id), [4, 6]);
assert.deepEqual(paymentAgenda({}, now).dated, []);
console.log('PASS: agenda, horizonte local, atrasos, hoje, pagamentos, sem data e virada de ano.');
