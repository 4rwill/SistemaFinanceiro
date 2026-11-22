import assert from 'node:assert/strict';
import { cardInvoiceDueDate, dueDateInMonth, formatDueDate, isCalendarDate, isCalendarDay } from '../../js/due-dates.js';

assert.equal(dueDateInMonth(2027, 1, 29), '2027-02-28');
assert.equal(dueDateInMonth(2028, 1, 31), '2028-02-29');
assert.equal(dueDateInMonth(2028, 3, 31), '2028-04-30');
assert.equal(dueDateInMonth(2028, 11, undefined), null);
assert.equal(isCalendarDate('2028-02-29'), true);
assert.equal(isCalendarDate('2027-02-29'), false);
assert.equal(isCalendarDate('2027-13-01'), false);
assert.equal(isCalendarDate('2028-04-31'), false);
assert.equal(isCalendarDay('2.5'), false);
assert.equal(cardInvoiceDueDate({ closing: 20 }, 2028, 11), null);
assert.equal(cardInvoiceDueDate({ closing: 20, dueDay: 20 }, 2028, 11), '2029-01-20');
assert.equal(cardInvoiceDueDate({ closing: 25, dueDay: 5 }, 2028, 11), '2029-01-05');
assert.equal(cardInvoiceDueDate({ closing: 20, dueDay: 31 }, 2028, 1), '2028-02-29');
assert.equal(formatDueDate('2028-03-01'), '01/03/2028');
console.log('PASS: vencimentos opcionais, calendário, fechamento e virada de ano.');
